/**
 * Silent HTML print for non-ESC/POS printers (A4 / laser / "browser" type).
 * Replaces window.open + window.print, which popup blockers stop when the
 * print arrives over the socket with no user click.
 */
const { BrowserWindow } = require('electron');
const { PrintError } = require('./print-error.cjs');

const LOAD_TIMEOUT_MS = 10_000;

/**
 * @param {{ html: string, device_name?: string, paper_width_mm?: number }} job
 */
async function printHtmlSilent(job) {
  const html = String(job.html || '');
  if (!html.trim()) {
    throw new PrintError('Nothing to print', { code: 'CONFIG', phase: 'config' });
  }
  const deviceName = String(job.device_name || '').trim() || undefined;

  const win = new BrowserWindow({
    show: false,
    width: 420,
    height: 900,
    webPreferences: { javascript: false, sandbox: true, contextIsolation: true },
  });

  try {
    if (deviceName) {
      const printers = await win.webContents.getPrintersAsync();
      const match = printers.find(
        (p) => p.name === deviceName || p.name.toLowerCase() === deviceName.toLowerCase(),
      );
      if (!match) {
        throw new PrintError(
          `Printer "${deviceName}" is not installed on this PC. Available: ${printers.map((p) => p.name).join(', ') || 'none'}.`,
          { code: 'QUEUE_NOT_FOUND', phase: 'config' },
        );
      }
    }

    await Promise.race([
      win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`),
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new PrintError('Could not prepare the page for printing', { code: 'PRINT_FAILED', phase: 'config', retryable: true })),
          LOAD_TIMEOUT_MS,
        ),
      ),
    ]);

    const result = await new Promise((resolve) => {
      win.webContents.print(
        {
          silent: true,
          printBackground: true,
          deviceName,
          margins: { marginType: 'none' },
        },
        (success, failureReason) => resolve({ success, failureReason }),
      );
    });

    if (!result.success) {
      throw new PrintError(
        `Print failed on ${deviceName || 'the default printer'}: ${result.failureReason || 'unknown reason'}`,
        { code: 'PRINT_FAILED', phase: 'spool' },
      );
    }

    return {
      ok: true,
      printed: true,
      status: 'printed',
      method: 'silent-html',
      target: deviceName || 'default printer',
      bytes_sent: Buffer.byteLength(html),
      os_job_id: null,
      message: 'Printed',
    };
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}

module.exports = { printHtmlSilent };
