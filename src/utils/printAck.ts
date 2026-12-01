import { getSocket } from '../services/socket';

/**
 * Must stay in sync with backend PRINT_JOB_TIMEOUT_MS.
 * Long enough for a real print; bridge/socket errors fail instantly (failover).
 */
export const PRINT_ACK_TIMEOUT_MS = 12_000;
export const PRINT_ACK_TIMEOUT_SEC = Math.round(PRINT_ACK_TIMEOUT_MS / 1000);

export type PrintJobMeta = {
  request_id: string;
  status?: string;
  expires_in_sec?: number;
  message?: string | null;
};

/** Tell the server this print job succeeded or failed (updates print_jobs + print:result). */
export function ackPrintJob(args: {
  outletId?: string;
  deviceId?: string | null;
  requestId: string;
  type: 'kot' | 'bill';
  success: boolean;
  message?: string;
  /** Local fail before HTTP relay — no toast / no print_failed flash. */
  silent?: boolean;
}): void {
  const socket = getSocket({
    outletId: args.outletId,
    deviceId: args.deviceId || undefined,
  });
  const event = args.type === 'kot' ? 'kot:print-ack' : 'bill:print-ack';
  socket.emit(event, {
    request_id: args.requestId,
    device_id: args.deviceId || undefined,
    success: args.success,
    message: args.message,
    silent: args.silent === true,
  });
}

/** Race a print promise against the ack window. */
export async function withPrintTimeout<T>(
  work: Promise<T>,
  timeoutMs = PRINT_ACK_TIMEOUT_MS,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      work,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              `Print not confirmed in ${PRINT_ACK_TIMEOUT_SEC}s — check print bridge / printer / wake this PC`,
            ),
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function firstPrintRequestId(
  print?: {
    request_id?: string;
    stations?: { request_id?: string }[];
  } | null,
): string | null {
  if (print?.request_id) return String(print.request_id);
  const fromStation = print?.stations?.find((s) => s.request_id)?.request_id;
  return fromStation ? String(fromStation) : null;
}
