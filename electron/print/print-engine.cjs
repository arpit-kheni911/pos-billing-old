/**
 * Desktop print engine (Electron main).
 * - One job at a time per printer; different printers print in parallel.
 * - Same request_id + printer never prints twice (in flight or already printed).
 * - Retries only when nothing reached the printer.
 * - Job history saved to disk; jobs interrupted by a crash are not re-sent.
 */
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { PrintError, toPrintError } = require('./print-error.cjs');

const MAX_HISTORY = 500;
const MAX_RETAINED_PAYLOADS = 50;
const DEDUPE_TTL_MS = 24 * 60 * 60 * 1000;
const RETRY_DELAYS_MS = [1_000, 2_500];
const PERSIST_DEBOUNCE_MS = 300;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveQueueName(payload) {
  const direct = String(payload.queue || '').trim();
  if (direct) return direct;
  const deviceId = String(payload.device_id || '');
  if (deviceId.startsWith('system:')) return deviceId.slice('system:'.length).trim();
  return '';
}

/** Stable key for the physical printer — jobs with the same key never overlap. */
function targetKeyFor(payload) {
  if (payload.html != null) {
    return `html:${String(payload.device_name || 'default').trim().toLowerCase()}`;
  }
  const host = String(payload.host || '').trim();
  const queue = resolveQueueName(payload);
  const usbLike =
    payload.kind === 'usb' ||
    payload.kind === 'bluetooth' ||
    payload.kind === 'local' ||
    payload.connection_type === 'usb' ||
    payload.connection_type === 'bluetooth';
  if (queue && (usbLike || !host)) return `queue:${queue.toLowerCase()}`;
  if (host) return `tcp:${host}:${Number(payload.port) || 9100}`;
  if (payload.device_id) return `id:${String(payload.device_id).trim()}`;
  return 'unknown';
}

function targetLabel(payload) {
  if (payload.html != null) return String(payload.device_name || 'default printer');
  const host = String(payload.host || '').trim();
  const queue = resolveQueueName(payload);
  if (queue && !host) return queue;
  if (host) return `${host}:${Number(payload.port) || 9100}`;
  return queue || String(payload.device_id || 'unknown');
}

function payloadBytes(payload) {
  if (payload.data_base64) return Math.floor((String(payload.data_base64).length * 3) / 4);
  if (payload.text != null) return Buffer.byteLength(String(payload.text));
  if (payload.html != null) return Buffer.byteLength(String(payload.html));
  return 0;
}

class PrintEngine {
  /**
   * @param {{ storePath: string, send: (payload: object) => Promise<object>, onUpdate?: (job: object) => void }} opts
   */
  constructor(opts) {
    this.storePath = opts.storePath;
    this.send = opts.send;
    this.onUpdate = opts.onUpdate || (() => {});
    /** @type {Map<string, object>} */
    this.jobs = new Map();
    /** @type {Map<string, object>} payloads kept for manual retry */
    this.payloads = new Map();
    /** @type {Map<string, Promise<object>>} */
    this.inflight = new Map();
    /** @type {Map<string, Promise<unknown>>} */
    this.lanes = new Map();
    this.persistTimer = null;
    this.load();
  }

  load() {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.storePath, 'utf8'));
      for (const job of raw.jobs || []) {
        if (!job?.id) continue;
        if (job.status === 'queued' || job.status === 'printing' || job.status === 'retrying') {
          job.status = 'interrupted';
          job.error_code = job.error_code || 'INTERRUPTED';
          job.message = 'App closed before this print finished — not sent again automatically. Reprint if needed.';
          job.finished_at = job.finished_at || new Date().toISOString();
        }
        this.jobs.set(job.id, job);
      }
      this.persistSoon();
    } catch (err) {
      console.error('[print-engine] could not load job history', err);
    }
  }

  persistSoon() {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.persistNow();
    }, PERSIST_DEBOUNCE_MS);
  }

  persistNow() {
    try {
      fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
      const jobs = this.list(MAX_HISTORY);
      const tmp = `${this.storePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ jobs }), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch (err) {
      console.error('[print-engine] could not save job history', err);
    }
  }

  list(limit = 100) {
    return [...this.jobs.values()]
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, limit);
  }

  trim() {
    if (this.jobs.size > MAX_HISTORY) {
      const keep = new Set(this.list(MAX_HISTORY).map((j) => j.id));
      for (const id of this.jobs.keys()) if (!keep.has(id)) this.jobs.delete(id);
    }
    while (this.payloads.size > MAX_RETAINED_PAYLOADS) {
      const oldest = this.payloads.keys().next().value;
      this.payloads.delete(oldest);
    }
  }

  update(job, patch) {
    Object.assign(job, patch);
    this.persistSoon();
    try {
      this.onUpdate({ ...job });
    } catch {
      /* ignore listener errors */
    }
  }

  findPrinted(dedupeKey) {
    const cutoff = Date.now() - DEDUPE_TTL_MS;
    for (const job of this.jobs.values()) {
      if (
        job.dedupe_key === dedupeKey &&
        job.status === 'printed' &&
        Date.parse(job.finished_at || job.created_at) >= cutoff
      ) {
        return job;
      }
    }
    return null;
  }

  /**
   * Queue a print and resolve with the final result (never throws).
   * @param {object} payload
   * @param {{ force?: boolean, retryOf?: string }} [options]
   */
  enqueue(payload, options = {}) {
    const body = payload || {};
    const targetKey = targetKeyFor(body);
    const requestId = body.request_id ? String(body.request_id) : null;
    const dedupeKey = requestId ? `${requestId}|${targetKey}` : null;

    if (dedupeKey && !options.force) {
      const running = this.inflight.get(dedupeKey);
      if (running) return running.then((result) => ({ ...result, duplicate: true }));
      const prior = this.findPrinted(dedupeKey);
      if (prior) {
        return Promise.resolve({
          ok: true,
          printed: true,
          status: 'printed',
          duplicate: true,
          method: prior.method,
          target: prior.target,
          bytes_sent: 0,
          job_id: prior.id,
          attempts: 0,
          duration_ms: 0,
          message: 'Already printed — duplicate request skipped',
        });
      }
    }

    const job = {
      id: `JOB-${randomUUID().slice(0, 8).toUpperCase()}`,
      request_id: requestId,
      dedupe_key: dedupeKey,
      retry_of: options.retryOf || null,
      title: body.title ? String(body.title) : null,
      kind: body.html != null ? 'html' : 'escpos',
      target: targetLabel(body),
      target_key: targetKey,
      status: 'queued',
      attempts: 0,
      bytes: payloadBytes(body),
      created_at: new Date().toISOString(),
      started_at: null,
      finished_at: null,
      queue_wait_ms: null,
      duration_ms: null,
      method: null,
      os_job_id: null,
      error_code: null,
      message: null,
    };
    this.jobs.set(job.id, job);
    this.payloads.set(job.id, body);
    this.trim();
    this.update(job, {});

    const promise = this.runInLane(targetKey, () => this.execute(job, body));
    if (dedupeKey) {
      this.inflight.set(dedupeKey, promise);
      promise.finally(() => {
        if (this.inflight.get(dedupeKey) === promise) this.inflight.delete(dedupeKey);
      });
    }
    return promise;
  }

  runInLane(targetKey, task) {
    const previous = this.lanes.get(targetKey) || Promise.resolve();
    const run = previous.catch(() => undefined).then(task);
    this.lanes.set(targetKey, run);
    run.finally(() => {
      if (this.lanes.get(targetKey) === run) this.lanes.delete(targetKey);
    });
    return run;
  }

  async execute(job, payload) {
    if (job.status === 'cancelled') {
      return this.failureResult(job, new PrintError('Print cancelled', { code: 'CANCELLED', phase: 'config' }));
    }

    const queuedAt = Date.parse(job.created_at);
    const startedAt = Date.now();
    this.update(job, {
      status: 'printing',
      started_at: new Date(startedAt).toISOString(),
      queue_wait_ms: startedAt - queuedAt,
    });

    for (let attempt = 0; ; attempt += 1) {
      this.update(job, { attempts: attempt + 1, status: 'printing' });
      try {
        const result = (await this.send(payload)) || {};
        if (result.printed === false || result.ok === false) {
          throw new PrintError(result.message || 'Print not confirmed by printer', {
            code: 'NOT_CONFIRMED',
            phase: 'confirm',
            result,
          });
        }
        const finished = Date.now();
        this.payloads.delete(job.id);
        this.update(job, {
          status: 'printed',
          finished_at: new Date(finished).toISOString(),
          duration_ms: finished - startedAt,
          method: result.method || null,
          os_job_id: result.os_job_id || null,
          error_code: null,
          message: result.message || 'Printed',
        });
        return {
          ...result,
          ok: true,
          printed: true,
          status: 'printed',
          duplicate: false,
          job_id: job.id,
          attempts: job.attempts,
          duration_ms: job.duration_ms,
          queue_wait_ms: job.queue_wait_ms,
          error_code: null,
        };
      } catch (err) {
        const printErr = toPrintError(err);
        if (printErr.retryable && attempt < RETRY_DELAYS_MS.length) {
          this.update(job, {
            status: 'retrying',
            error_code: printErr.code,
            message: `${printErr.message} — retrying`,
          });
          await sleep(RETRY_DELAYS_MS[attempt]);
          if (job.status === 'cancelled') {
            return this.failureResult(job, new PrintError('Print cancelled', { code: 'CANCELLED', phase: 'config' }));
          }
          continue;
        }
        const finished = Date.now();
        this.update(job, {
          status: 'failed',
          finished_at: new Date(finished).toISOString(),
          duration_ms: finished - startedAt,
          method: printErr.result?.method || null,
          error_code: printErr.code,
          message: printErr.message,
        });
        return this.failureResult(job, printErr);
      }
    }
  }

  failureResult(job, printErr) {
    if (job.status !== 'failed') {
      this.update(job, {
        status: printErr.code === 'CANCELLED' ? 'cancelled' : 'failed',
        finished_at: job.finished_at || new Date().toISOString(),
        error_code: printErr.code,
        message: printErr.message,
      });
    }
    const base = printErr.result || {};
    return {
      ...base,
      ok: false,
      printed: false,
      status: 'failed',
      duplicate: false,
      target: base.target || job.target,
      bytes_sent: Number(printErr.bytesSent || base.bytes_sent || 0),
      job_id: job.id,
      attempts: job.attempts,
      duration_ms: job.duration_ms,
      queue_wait_ms: job.queue_wait_ms,
      error_code: printErr.code,
      message: printErr.message,
    };
  }

  /** Manual reprint of a failed / interrupted job (bypasses duplicate check). */
  retry(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) {
      return Promise.resolve({ ok: false, printed: false, status: 'failed', bytes_sent: 0, error_code: 'CONFIG', message: `Job not found: ${jobId}` });
    }
    const payload = this.payloads.get(jobId);
    if (!payload) {
      return Promise.resolve({
        ok: false,
        printed: false,
        status: 'failed',
        bytes_sent: 0,
        job_id: jobId,
        error_code: 'CONFIG',
        message: 'This job can no longer be retried here — reprint it from the order or KOT screen.',
      });
    }
    return this.enqueue(payload, { force: true, retryOf: jobId });
  }

  /** Cancel a job that has not started yet. */
  cancel(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) return { ok: false, message: `Job not found: ${jobId}` };
    if (job.status !== 'queued' && job.status !== 'retrying') {
      return { ok: false, message: `Cannot cancel a job that is ${job.status}` };
    }
    this.update(job, {
      status: 'cancelled',
      finished_at: new Date().toISOString(),
      error_code: 'CANCELLED',
      message: 'Cancelled',
    });
    return { ok: true, job: { ...job } };
  }

  /** True while any printer still has queued or running work (used before app updates). */
  isBusy() {
    return this.lanes.size > 0;
  }

  flush() {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.persistNow();
  }
}

module.exports = { PrintEngine, targetKeyFor };
