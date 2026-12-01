/**
 * Native raw TCP print (LAN :9100 / :515). Electron main process only.
 * Sends in small pieces with backpressure so slow printers are never overrun,
 * and tags every failure with the phase it happened in so the engine knows
 * whether a retry is safe (nothing sent yet) or not (bytes may have printed).
 */
const net = require('node:net');
const { PrintError } = require('./print-error.cjs');

const CONNECT_TIMEOUT_MS = 5_000;
/** Idle limit while sending — resets whenever the printer accepts more data. */
const IDLE_TIMEOUT_MS = 15_000;
const CHUNK_BYTES = 4_096;
const STATUS_PROBE_TIMEOUT_MS = 700;
/** After the last byte, wait for the printer to close so the next job never overlaps. */
const CLOSE_WAIT_MS = 3_000;
const DLE_EOT_OFFLINE_CAUSE = Buffer.from([0x10, 0x04, 0x02]);

/** Upper bound for one job: base + time per 16 KB (long bills need longer). */
function totalTimeoutFor(bytes) {
  return 20_000 + Math.ceil(bytes / 16_384) * 1_000;
}

const CONNECT_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EHOSTDOWN',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'ENOTFOUND',
]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * ESC/POS DLE EOT 2 (offline cause). Fixed bits: bit1=1, bit4=1, bit0=0, bit7=0.
 * Printers that do not answer are treated as "unknown" and printing continues.
 * @param {net.Socket} socket
 * @returns {Promise<number | null>}
 */
function probeOfflineCause(socket) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      socket.off('data', onData);
      resolve(value);
    };
    const onData = (data) => {
      const byte = data?.[data.length - 1];
      if (typeof byte === 'number' && (byte & 0x93) === 0x12) finish(byte);
      else finish(null);
    };
    const timer = setTimeout(() => finish(null), STATUS_PROBE_TIMEOUT_MS);
    socket.on('data', onData);
    socket.write(DLE_EOT_OFFLINE_CAUSE, (err) => {
      if (err) finish(null);
    });
  });
}

function statusError(byte, target) {
  if (byte & 0x04) {
    return new PrintError(`Printer cover is open (${target}). Close the cover and print again.`, {
      code: 'COVER_OPEN',
      phase: 'status',
    });
  }
  if (byte & 0x20) {
    return new PrintError(`Printer is out of paper (${target}). Load a new roll and print again.`, {
      code: 'PAPER_OUT',
      phase: 'status',
    });
  }
  return null;
}

function validatePort(port) {
  if (port === 631) {
    throw new PrintError(
      'Port 631 is IPP/CUPS — use a LAN printer on port 9100 (raw ESC/POS).',
      { code: 'CONFIG', phase: 'config' },
    );
  }
  if (port !== 9100 && port !== 515) {
    throw new PrintError(
      `Port ${port} is not supported for raw thermal printing. Use LAN port 9100.`,
      { code: 'CONFIG', phase: 'config' },
    );
  }
}

/**
 * @param {string} host
 * @param {number} port
 * @param {Buffer} payload
 * @param {{ statusCheck?: boolean, chunkDelayMs?: number }} [options]
 */
function sendRawTcpPrint(host, port, payload, options = {}) {
  const p = Number(port) || 9100;
  validatePort(p);
  const target = `${host}:${p}`;
  const statusCheck = options.statusCheck !== false;
  const chunkDelayMs = Math.max(0, Number(options.chunkDelayMs) || 0);

  return new Promise((resolve, reject) => {
    const socket = new net.Socket();
    let phase = 'connect';
    let settled = false;
    let bytesSent = 0;
    let closeTimer = null;
    /** Set once every byte is written; a reset while closing is still a success. */
    let sentResult = null;

    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(connectTimer);
      clearTimeout(totalTimer);
      clearTimeout(closeTimer);
      socket.destroy();
      if (error && sentResult) {
        resolve(sentResult);
        return;
      }
      if (error) {
        if (error instanceof PrintError) {
          if (!error.bytesSent) error.bytesSent = bytesSent;
          reject(error);
          return;
        }
        const sysCode = error && error.code;
        if (phase === 'connect') {
          reject(
            new PrintError(
              `Printer offline — could not connect to ${target}${sysCode ? ` (${sysCode})` : ''}. Check power, cable and IP address.`,
              { code: 'OFFLINE', phase: 'connect', retryable: !sysCode || CONNECT_ERROR_CODES.has(sysCode) },
            ),
          );
          return;
        }
        reject(
          new PrintError(
            `Printer stopped responding while printing (${target}). Check the printer before reprinting — part of the ticket may have printed.`,
            { code: 'TIMEOUT', phase, retryable: phase === 'status', bytesSent },
          ),
        );
        return;
      }
      resolve(result);
    };

    const connectTimer = setTimeout(() => {
      finish(
        new PrintError(
          `Printer offline — no answer from ${target} in ${CONNECT_TIMEOUT_MS / 1000}s. Check power, cable and IP address.`,
          { code: 'OFFLINE', phase: 'connect', retryable: true },
        ),
      );
    }, CONNECT_TIMEOUT_MS);

    const totalTimer = setTimeout(() => {
      finish(
        new PrintError(
          `Print took too long on ${target}. Check the printer before reprinting — part of the ticket may have printed.`,
          { code: 'TIMEOUT', phase: phase === 'connect' ? 'connect' : 'send', retryable: phase === 'connect', bytesSent },
        ),
      );
    }, totalTimeoutFor(payload.length));

    socket.setNoDelay(true);
    socket.once('error', (err) => finish(err));
    socket.once('timeout', () => finish(new Error('idle timeout')));

    socket.once('connect', async () => {
      clearTimeout(connectTimer);
      socket.setTimeout(IDLE_TIMEOUT_MS);
      try {
        if (statusCheck) {
          phase = 'status';
          const byte = await probeOfflineCause(socket);
          if (settled) return;
          const statusErr = byte == null ? null : statusError(byte, target);
          if (statusErr) {
            finish(statusErr);
            return;
          }
        }

        phase = 'send';
        for (let offset = 0; offset < payload.length; offset += CHUNK_BYTES) {
          if (settled) return;
          const chunk = payload.subarray(offset, offset + CHUNK_BYTES);
          const flushed = socket.write(chunk);
          bytesSent += chunk.length;
          if (!flushed) {
            await new Promise((resolveDrain) => socket.once('drain', resolveDrain));
          }
          if (chunkDelayMs) await sleep(chunkDelayMs);
        }
        if (settled) return;
        socket.end(() => {
          sentResult = {
            ok: true,
            printed: true,
            status: 'printed',
            method: 'raw-tcp',
            target,
            host,
            port: p,
            bytes_sent: payload.length,
            os_job_id: null,
            message: 'Printed',
          };
          closeTimer = setTimeout(() => finish(null, sentResult), CLOSE_WAIT_MS);
        });
        socket.once('close', () => {
          if (sentResult) finish(null, sentResult);
        });
      } catch (err) {
        finish(err);
      }
    });

    socket.connect(p, host);
  });
}

/**
 * @param {{ host?: string, port?: number, text?: string, data_base64?: string, status_check?: boolean, chunk_delay_ms?: number }} job
 */
async function printNative(job) {
  const host = String(job.host || '').trim();
  if (!host) {
    throw new PrintError(
      'LAN print requires host (IP:9100). Use USB/Bluetooth queue for local printers.',
      { code: 'CONFIG', phase: 'config' },
    );
  }

  let payload;
  if (job.data_base64) payload = Buffer.from(job.data_base64, 'base64');
  else if (job.text != null) payload = Buffer.from(String(job.text), 'utf8');
  else throw new PrintError('Provide text or data_base64', { code: 'CONFIG', phase: 'config' });

  const port = Number(job.port) || 9100;
  return sendRawTcpPrint(host, port, payload, {
    statusCheck: job.status_check,
    chunkDelayMs: job.chunk_delay_ms,
  });
}

module.exports = { printNative, sendRawTcpPrint };
