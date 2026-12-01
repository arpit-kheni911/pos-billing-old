/**
 * Print failure with a stable code for the UI / backend ack.
 * Codes: OFFLINE, TIMEOUT, PAPER_OUT, COVER_OPEN, QUEUE_NOT_FOUND,
 * NOT_CONFIRMED, CONFIG, CANCELLED, PRINT_FAILED.
 */
class PrintError extends Error {
  /**
   * @param {string} message
   * @param {{ code?: string, phase?: string, retryable?: boolean, bytesSent?: number, result?: object }} [info]
   */
  constructor(message, info = {}) {
    super(message);
    this.name = 'PrintError';
    this.code = info.code || 'PRINT_FAILED';
    /** config | connect | status | send | spool | confirm */
    this.phase = info.phase || 'send';
    /** True only when nothing reached the printer, so sending again cannot duplicate. */
    this.retryable = info.retryable === true;
    this.bytesSent = Number(info.bytesSent || 0);
    if (info.result) this.result = info.result;
  }
}

/** Map an OS-queue (USB / spooler) error message to a stable code. */
function codeForQueueMessage(message) {
  const lower = String(message || '').toLowerCase();
  if (lower.includes('not found') || lower.includes('no printers installed') || lower.includes('queue missing')) {
    return 'QUEUE_NOT_FOUND';
  }
  if (lower.includes('paused') || lower.includes('offline')) return 'OFFLINE';
  if (lower.includes('not confirmed') || lower.includes('not accepted')) return 'NOT_CONFIRMED';
  if (lower.includes('timed out') || lower.includes('timeout')) return 'TIMEOUT';
  return 'PRINT_FAILED';
}

/** Normalise any thrown value into a PrintError. */
function toPrintError(err) {
  if (err instanceof PrintError) return err;
  const message = err instanceof Error ? err.message : String(err || 'Print failed');
  const result = err && typeof err === 'object' && err.result ? err.result : undefined;
  return new PrintError(result?.message || message, {
    code: codeForQueueMessage(result?.message || message),
    phase: 'spool',
    result,
  });
}

module.exports = { PrintError, toPrintError, codeForQueueMessage };
