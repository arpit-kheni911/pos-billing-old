import axios from 'axios';

const messageFromPayload = (payload: unknown): string | undefined => {
  if (!payload || typeof payload !== 'object') return undefined;
  const record = payload as Record<string, unknown>;
  const candidates = [record.message, record.error, record.detail, record.msg];
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (Array.isArray(value) && value.length) {
      const first = value[0];
      if (typeof first === 'string' && first.trim()) return first.trim();
      if (first && typeof first === 'object') {
        const nested = messageFromPayload(first);
        if (nested) return nested;
      }
    }
  }
  // express-validator / zod style: { errors: [{ msg }] }
  if (Array.isArray(record.errors) && record.errors.length) {
    return messageFromPayload(record.errors[0]);
  }
  return undefined;
};

function statusFallback(status: number): string {
  if (status === 400) return 'Please check the details and try again.';
  if (status === 401) return 'Your session has expired. Please log in again.';
  if (status === 403) return 'You do not have permission to do this.';
  if (status === 404) return 'We could not find what you were looking for.';
  if (status === 408) return 'The request took too long. Please try again.';
  if (status === 409) {
    return 'This conflicts with the current data. Refresh and try again.';
  }
  if (status === 422) return 'Some details look invalid. Please review and try again.';
  if (status === 429) return 'Too many attempts. Please wait a moment and try again.';
  if (status >= 500) {
    return 'The server is temporarily unavailable. Please try again shortly.';
  }
  return 'Something went wrong. Please try again.';
}

/** True when the text looks like a raw/technical failure, not cashier-facing copy. */
function looksTechnical(message: string): boolean {
  const m = message.trim();
  if (!m) return true;
  if (/^\d{3}(\s|:|-|$)/.test(m)) return true;
  if (/request failed with status code/i.test(m)) return true;
  if (/network error|err_network|failed to fetch|load failed/i.test(m)) return true;
  if (/timeout|timed out|econnaborted|econnrefused|enotfound|socket hang up/i.test(m)) {
    return true;
  }
  if (/jwt|token.*(expired|invalid)|unauthorized/i.test(m)) return true;
  if (/duplicate key|unique constraint|foreign key|violates|sequelize|prisma/i.test(m)) {
    return true;
  }
  if (/internal server error|unexpected token|syntaxerror|cannot read propert/i.test(m)) {
    return true;
  }
  if (/at\s+\S+\s+\(|SELECT |INSERT |UPDATE |DELETE |stack trace/i.test(m)) return true;
  if (/^error:\s/i.test(m) && m.length > 120) return true;
  return false;
}

/**
 * Map technical / backend wording into short cashier-friendly text.
 * Returns null when the original message is already fine to show.
 */
function humanizeMessage(message: string): string | null {
  const m = message.trim();
  if (!m) return null;
  const lower = m.toLowerCase();

  if (/network error|err_network|failed to fetch|load failed/.test(lower)) {
    return 'Unable to connect. Check your connection and try again.';
  }
  if (/timeout|timed out|econnaborted/.test(lower)) {
    return 'The request took too long. Please try again.';
  }
  if (/econnrefused|enotfound|socket hang up/.test(lower)) {
    return 'Unable to reach the server. Please try again in a moment.';
  }

  const statusMatch = m.match(/status code\s*(\d{3})/i) || m.match(/^(\d{3})\b/);
  if (statusMatch) return statusFallback(Number(statusMatch[1]));

  if (/jwt|token.*(expired|invalid)|unauthorized|session.*(expired|invalid)/.test(lower)) {
    return 'Your session has expired. Please log in again.';
  }
  if (/forbidden|permission|not allowed|access denied|unauthorized action/.test(lower)) {
    return 'You do not have permission to do this.';
  }
  if (/duplicate|already exists|unique constraint/.test(lower)) {
    return 'This already exists. Please use a different value.';
  }
  if (/foreign key|constraint|violates/.test(lower)) {
    return 'This action conflicts with related data. Please check and try again.';
  }
  if (/internal server error|unexpected token|syntaxerror|cannot read propert/.test(lower)) {
    return 'Something went wrong on the server. Please try again.';
  }
  if (/print.*(fail|error|unable)|printer.*(offline|not found|unavailable)/.test(lower)) {
    return 'Printing failed. Check the printer connection and try again.';
  }
  if (/settle.*(print|printed)/.test(lower)) {
    return 'Settle is only available after the bill is printed successfully.';
  }
  if (/menu is not ready|outlet.*(not ready|missing)/.test(lower)) {
    return 'Billing is still loading. Please wait a moment and try again.';
  }
  if (/no areas found/.test(lower)) {
    return 'No floor areas found. Create areas first, then try again.';
  }

  if (looksTechnical(m)) return null;
  return m;
}

/** Convert unknown request failures / toast args into safe, user-facing text. */
export function getToastErrorMessage(error: unknown, fallback: string): string {
  const safeFallback =
    fallback?.trim() || 'Something went wrong. Please try again.';

  if (typeof error === 'string') {
    return humanizeMessage(error) || safeFallback;
  }

  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const backendMessage = messageFromPayload(error.response?.data);
    if (backendMessage) {
      const friendly = humanizeMessage(backendMessage);
      if (friendly) return friendly;
    }
    if (typeof status === 'number') return statusFallback(status);
    if (!error.response) {
      return 'Unable to connect. Check your connection and try again.';
    }
    return safeFallback;
  }

  if (error instanceof Error) {
    const friendly = humanizeMessage(error.message);
    if (friendly) return friendly;
  }

  if (error && typeof error === 'object') {
    const fromPayload = messageFromPayload(error);
    if (fromPayload) {
      const friendly = humanizeMessage(fromPayload);
      if (friendly) return friendly;
    }
    const nested = (error as { response?: { data?: unknown } }).response?.data;
    const fromNested = messageFromPayload(nested);
    if (fromNested) {
      const friendly = humanizeMessage(fromNested);
      if (friendly) return friendly;
    }
  }

  return safeFallback;
}
