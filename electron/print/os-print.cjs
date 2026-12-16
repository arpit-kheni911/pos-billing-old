/**
 * Phase 2 — native USB / Bluetooth / OS-queue print (CUPS / Darwin USB / Windows spooler).
 * Ports pos-print-bridge print.ts + print-darwin.ts for Electron main (no HTTP).
 */
const { execFile, spawn } = require('node:child_process');
const { promisify } = require('node:util');
const { unlink, writeFile, access } = require('node:fs/promises');
const { constants } = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const {
  acceptQueuePrint,
  parseCupsSubmitJobId,
} = require('./os-queues.cjs');

const { join } = path;
const execFileAsync = promisify(execFile);
const PRINT_TIMEOUT_MS = 12_000;
const USB_BACKEND = '/usr/libexec/cups/backend/usb';

/** Packaged builds unpack .ps1 out of asar so PowerShell can execute it. */
function resolveWindowsRawPrintScript() {
  const local = join(__dirname, 'windows-raw-print.ps1');
  const unpacked = local.replace(`${path.sep}app.asar${path.sep}`, `${path.sep}app.asar.unpacked${path.sep}`);
  const resource = join(
    process.resourcesPath || '',
    'print',
    'windows-raw-print.ps1',
  );
  for (const candidate of [unpacked, resource, local]) {
    try {
      if (candidate && require('node:fs').existsSync(candidate)) return candidate;
    } catch {
      /* ignore */
    }
  }
  return local;
}

function decodePayload(job) {
  if (job.data_base64) return Buffer.from(job.data_base64, 'base64');
  if (job.text != null) return Buffer.from(String(job.text), 'utf8');
  throw new Error('Provide text or data_base64');
}

function resolveQueue(job) {
  const direct = String(job.queue || '').trim();
  if (direct) return direct;
  const deviceId = String(job.device_id || '');
  if (deviceId.startsWith('system:')) {
    return deviceId.slice('system:'.length).trim() || undefined;
  }
  return undefined;
}

function isUsbDeviceUri(uri) {
  return Boolean(uri && String(uri).toLowerCase().startsWith('usb://'));
}

function isUsbLike(job) {
  return (
    job.kind === 'usb' ||
    job.kind === 'bluetooth' ||
    job.kind === 'local' ||
    job.connection_type === 'usb' ||
    job.connection_type === 'bluetooth' ||
    isUsbDeviceUri(job.uri) ||
    Boolean(resolveQueue(job) && !job.host)
  );
}

function normalizeQueueName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '');
}

async function resolveCupsDeviceUri(queue) {
  try {
    const { stdout } = await execFileAsync('lpstat', ['-v'], { timeout: 8000 });
    const target = normalizeQueueName(queue);
    for (const line of stdout.split('\n')) {
      const match = line.match(/^device for (.+):\s*(.+)$/i);
      if (!match) continue;
      if (normalizeQueueName(match[1]) !== target) continue;
      return match[2].trim();
    }
  } catch {
    return null;
  }
  return null;
}

async function sendDarwinUsbBackendPrint(deviceUri, filePath, title = 'POS KOT') {
  await access(USB_BACKEND, constants.X_OK);
  const user = process.env.USER || 'pos';
  await execFileAsync(
    USB_BACKEND,
    [deviceUri, '1', user, title, '1', '', filePath],
    { timeout: PRINT_TIMEOUT_MS, maxBuffer: 1024 * 1024 },
  );
}

async function lpStdinRaw(queue, payload) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'lp',
      [
        '-d',
        queue,
        '-o',
        'raw',
        '-o',
        'document-format=application/octet-stream',
        '-o',
        'fit-to-page=false',
        '-t',
        'POS KOT',
        '-',
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.stdin.write(payload);
    child.stdin.end();
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `lp exited with code ${code}`));
    });
  });
}

async function listCupsQueueNames() {
  try {
    const { stdout } = await execFileAsync('lpstat', ['-a'], { timeout: 8000 });
    return stdout
      .split('\n')
      .map((line) => line.trim().split(/\s+/)[0])
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function assertCupsQueueExists(queue) {
  const names = await listCupsQueueNames();
  if (!names.length) {
    throw new Error(
      `No printers installed on this Mac. Add the printer in System Settings → Printers, then Refresh in POS. (requested: ${queue})`,
    );
  }
  const match = names.find(
    (name) => name === queue || name.toLowerCase() === queue.toLowerCase(),
  );
  if (!match) {
    throw new Error(
      `Printer queue not found: "${queue}". Available: ${names.join(', ')}. Re-select in Printer Config and Save.`,
    );
  }
}

function withConfirm(base, confirm) {
  return {
    ...base,
    ok: confirm.printed,
    printed: confirm.printed,
    status: confirm.status,
    message: confirm.message,
    os_job_id: confirm.os_job_id ?? base.os_job_id ?? null,
    queue_jobs: confirm.queue_jobs,
    printer_state: confirm.printer_state,
  };
}

async function sendCupsQueuePrint(queue, payload, uri) {
  await assertCupsQueueExists(queue);

  const file = join(tmpdir(), `pos-desktop-print-${Date.now()}.raw`);
  await writeFile(file, payload);
  let osJobId = null;
  let method = 'cups-queue';

  try {
    let deviceUri = String(uri || '').trim() || null;
    if (!deviceUri) deviceUri = await resolveCupsDeviceUri(queue);

    if (process.platform === 'darwin' && isUsbDeviceUri(deviceUri)) {
      try {
        await sendDarwinUsbBackendPrint(deviceUri, file);
        return {
          ok: true,
          printed: true,
          status: 'printed',
          method: 'cups-usb-backend',
          target: queue,
          bytes_sent: payload.length,
          os_job_id: null,
          message: 'Printed via desktop native USB backend',
        };
      } catch {
        // fall back to lp
      }
    }

    try {
      const stdout = await lpStdinRaw(queue, payload);
      osJobId = parseCupsSubmitJobId(stdout);
    } catch (stdinError) {
      try {
        const { stdout } = await execFileAsync(
          'lp',
          [
            '-d',
            queue,
            '-o',
            'raw',
            '-o',
            'document-format=application/octet-stream',
            '-o',
            'fit-to-page=false',
            file,
          ],
          { timeout: PRINT_TIMEOUT_MS },
        );
        osJobId = parseCupsSubmitJobId(stdout || '');
      } catch (fileError) {
        const detail =
          fileError instanceof Error
            ? fileError.message
            : stdinError instanceof Error
              ? stdinError.message
              : String(fileError);
        throw new Error(`CUPS print failed for queue "${queue}": ${detail}`);
      }
    }
  } finally {
    await unlink(file).catch(() => undefined);
  }

  const confirm = await acceptQueuePrint({ queue, osJobId });
  const result = withConfirm(
    {
      method,
      target: queue,
      bytes_sent: payload.length,
      os_job_id: osJobId,
    },
    confirm,
  );
  if (!result.printed) {
    const err = new Error(result.message || 'Queue print not accepted');
    err.result = result;
    throw err;
  }
  return result;
}

async function sendWindowsQueuePrint(queue, payload) {
  const file = join(tmpdir(), `pos-desktop-print-${Date.now()}.raw`);
  await writeFile(file, payload);
  const script = resolveWindowsRawPrintScript();
  let osJobId = null;
  try {
    const { stdout } = await execFileAsync(
      'powershell',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        script,
        '-PrinterName',
        queue,
        '-FilePath',
        file,
      ],
      { timeout: PRINT_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024 },
    );
    try {
      const parsed = JSON.parse(stdout.trim() || '{}');
      osJobId = parsed.os_job_id ? String(parsed.os_job_id) : null;
    } catch {
      osJobId = null;
    }
  } finally {
    await unlink(file).catch(() => undefined);
  }

  const confirm = await acceptQueuePrint({ queue, osJobId });
  const result = withConfirm(
    {
      method: 'windows-queue',
      target: queue,
      bytes_sent: payload.length,
      os_job_id: osJobId,
    },
    confirm,
  );
  if (!result.printed) {
    const err = new Error(result.message || 'Windows queue print not accepted');
    err.result = result;
    throw err;
  }
  return result;
}

async function sendQueuePrint(queue, payload, uri) {
  if (process.platform === 'win32') return sendWindowsQueuePrint(queue, payload);
  return sendCupsQueuePrint(queue, payload, uri);
}

/**
 * Print via OS queue (USB / Bluetooth / installed printers).
 * @param {object} job
 */
async function printOsQueue(job) {
  const payload = decodePayload(job);
  const queue = resolveQueue(job);
  const uri = String(job.uri || '').trim() || undefined;

  if (!queue) {
    throw new Error(
      'USB / Bluetooth printer queue missing. Re-select the printer in Printer Config and Save.',
    );
  }
  return sendQueuePrint(queue, payload, uri);
}

module.exports = {
  printOsQueue,
  isUsbLike,
  resolveQueue,
  decodePayload,
};
