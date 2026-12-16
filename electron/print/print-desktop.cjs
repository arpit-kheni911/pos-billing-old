/**
 * Unified native print: LAN TCP, OS USB/BT queue, or silent HTML.
 */
const { printNative, sendRawTcpPrint } = require('./lan-print.cjs');
const { printOsQueue, isUsbLike, resolveQueue } = require('./os-print.cjs');
const { PrintError } = require('./print-error.cjs');

/**
 * @param {object} job
 */
async function printDesktop(job) {
  const payload = job || {};

  if (payload.html != null) {
    const { printHtmlSilent } = require('./html-print.cjs');
    return printHtmlSilent(payload);
  }

  const host = String(payload.host || '').trim();
  const queue = resolveQueue(payload);

  if (isUsbLike(payload)) {
    return printOsQueue(payload);
  }

  if (queue && !host) {
    return printOsQueue(payload);
  }

  if (host) {
    return printNative(payload);
  }

  if (queue) {
    return printOsQueue(payload);
  }

  throw new PrintError(
    'No printer selected. Open Printer Config, pick the LAN or USB printer from Discover, and Save.',
    { code: 'CONFIG', phase: 'config' },
  );
}

module.exports = { printDesktop, printNative, sendRawTcpPrint, printOsQueue };
