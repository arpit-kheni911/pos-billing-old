const DEFAULT_BRIDGE_URL = 'http://127.0.0.1:9247';
/** Covers bridge send + quick accept check (no longer waits ~8s for spooler drain). */
const REQUEST_TIMEOUT_MS = 8_000;
const DISCOVERY_TIMEOUT_MS = 90_000;

export const PRINT_BRIDGE_URL =
  import.meta.env.VITE_PRINT_BRIDGE_URL?.trim() || DEFAULT_BRIDGE_URL;

/** True when running inside POS Billing Desktop (Electron preload). */
export function isDesktopNativePrint(): boolean {
  return typeof window !== 'undefined' && Boolean(window.desktopPrint?.isDesktop);
}

export interface PrintBridgeStatus {
  ok: boolean;
  version: string;
  platform: string;
  hostname: string;
  port: number;
  host: string;
}

export type PrintBridgeLinkKind = 'network' | 'wifi' | 'usb' | 'bluetooth' | 'local';

export interface PrintBridgeDevice {
  id: string;
  name: string;
  kind: PrintBridgeLinkKind;
  connection_type: 'network' | 'usb' | 'bluetooth';
  host?: string;
  port?: number;
  queue?: string;
  uri?: string;
  protocol?: string;
  detail?: string;
  label: string;
  source?: 'system' | 'network-scan';
}

export interface PrintBridgeDiscoveryResult {
  networks: string[];
  devices: PrintBridgeDevice[];
  source: 'local-bridge' | 'desktop-native' | string;
  warning?: string;
}

export interface PrintBridgePrintRequest {
  host?: string;
  port?: number;
  queue?: string;
  device_id?: string;
  uri?: string;
  connection_type?: 'network' | 'usb' | 'bluetooth';
  kind?: string;
  text?: string;
  data_base64?: string;
  request_id?: string;
  title?: string;
}

export interface PrintBridgePrintResult {
  ok: boolean;
  printed: boolean;
  status?: 'printed' | 'failed';
  method?: 'raw-tcp' | 'cups-queue' | 'cups-usb-backend' | 'windows-queue' | string;
  target?: string;
  bytes_sent: number;
  host?: string;
  port?: number;
  os_job_id?: string | null;
  queue_jobs?: number;
  printer_state?: string;
  message?: string;
  job_id?: string;
  duplicate?: boolean;
  attempts?: number;
  duration_ms?: number | null;
  error_code?: string | null;
}

export type PrintBridgeQueueState = 'online' | 'offline' | 'paused' | 'error' | 'unknown';

export interface PrintBridgeOsJob {
  os_job_id: string;
  queue: string;
  title?: string;
  state: string;
  size?: number;
  submitted_at?: string | null;
}

export interface PrintBridgeQueueInfo {
  name: string;
  state: PrintBridgeQueueState;
  detail?: string;
  pending_count: number;
  jobs: PrintBridgeOsJob[];
}

class PrintBridgeError extends Error {
  offline: boolean;
  printed: boolean;
  result?: PrintBridgePrintResult;
  /** Desktop engine code: OFFLINE, PAPER_OUT, COVER_OPEN, TIMEOUT, … */
  code?: string;

  constructor(
    message: string,
    offline = false,
    result?: PrintBridgePrintResult,
  ) {
    super(message);
    this.name = 'PrintBridgeError';
    this.offline = offline;
    this.printed = result?.printed === true;
    this.result = result;
    this.code = result?.error_code || undefined;
  }
}

function desktopFailure(
  result: PrintBridgePrintResult,
  fallbackMessage: string,
): PrintBridgeError {
  return new PrintBridgeError(result.message || fallbackMessage, false, {
    ...result,
    ok: false,
    printed: false,
    status: 'failed',
    bytes_sent: Number(result.bytes_sent || 0),
  });
}

async function bridgeFetch<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${PRINT_BRIDGE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.headers || {}),
      },
    });
    const payload = (await response.json().catch(() => ({}))) as T & {
      message?: string;
      printed?: boolean;
      ok?: boolean;
      status?: string;
    };
    if (!response.ok) {
      const printResult = payload as unknown as PrintBridgePrintResult;
      throw new PrintBridgeError(
        payload.message || `Bridge request failed (${response.status})`,
        false,
        printResult?.status || printResult?.printed === false
          ? {
              ok: false,
              printed: false,
              status: 'failed',
              bytes_sent: Number(printResult.bytes_sent || 0),
              message: payload.message,
              os_job_id: printResult.os_job_id,
              queue_jobs: printResult.queue_jobs,
              printer_state: printResult.printer_state,
              method: printResult.method,
              target: printResult.target,
            }
          : undefined,
      );
    }
    return payload;
  } catch (error) {
    if (error instanceof PrintBridgeError) throw error;
    throw new PrintBridgeError(
      'POS Print Bridge is not running. Run: cd pos-print-bridge && npm start on this billing PC — or use POS Billing Desktop for native LAN print.',
      true,
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export const printBridgeService = {
  url: PRINT_BRIDGE_URL,

  status: async (): Promise<PrintBridgeStatus> => {
    if (isDesktopNativePrint() && window.desktopPrint) {
      const s = await window.desktopPrint.status();
      return {
        ok: s.ok,
        version: s.version,
        platform: s.platform,
        hostname: s.hostname,
        port: s.port,
        host: s.host,
      };
    }
    return bridgeFetch<PrintBridgeStatus>('/status', undefined, 4000);
  },

  discover: async (): Promise<PrintBridgeDiscoveryResult> => {
    if (isDesktopNativePrint() && window.desktopPrint) {
      const res = await window.desktopPrint.discover();
      return {
        networks: res.networks || [],
        devices: (res.devices || []) as PrintBridgeDevice[],
        source: res.source || 'desktop-native',
        warning: res.warning,
      };
    }
    return bridgeFetch<PrintBridgeDiscoveryResult>(
      '/discover',
      undefined,
      DISCOVERY_TIMEOUT_MS,
    );
  },

  /** System printer queues + pending OS jobs. */
  queues: async () => {
    if (isDesktopNativePrint() && window.desktopPrint) {
      const res = await window.desktopPrint.queues();
      return {
        ok: true,
        queues: (res.queues || []) as PrintBridgeQueueInfo[],
      };
    }
    return bridgeFetch<{ ok: boolean; queues: PrintBridgeQueueInfo[] }>('/queues');
  },

  queue: (name: string) =>
    bridgeFetch<{ ok: boolean; queue: PrintBridgeQueueInfo }>(
      `/queues/${encodeURIComponent(name)}`,
    ),

  queueJobs: (name: string) =>
    bridgeFetch<{
      ok: boolean;
      queue: string;
      jobs: PrintBridgeOsJob[];
      pending_count: number;
    }>(`/queues/${encodeURIComponent(name)}/jobs`),

  cancelQueueJob: (name: string, jobId: string) =>
    bridgeFetch<{ ok: boolean; cancelled: boolean }>(
      `/queues/${encodeURIComponent(name)}/jobs/${encodeURIComponent(jobId)}`,
      { method: 'DELETE' },
    ),

  print: async (body: PrintBridgePrintRequest): Promise<PrintBridgePrintResult> => {
    if (isDesktopNativePrint() && window.desktopPrint) {
      const result = (await window.desktopPrint.print(body)) as PrintBridgePrintResult;
      if (result.printed !== true) {
        throw desktopFailure(result, 'Desktop native print failed');
      }
      return {
        ...result,
        printed: true,
        status: result.status || 'printed',
        ok: true,
        bytes_sent: Number(result.bytes_sent || 0),
      };
    }

    const result = await bridgeFetch<PrintBridgePrintResult>('/print', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    // Older bridges may omit `printed` — treat ok + no failure as printed.
    const printed =
      typeof result.printed === 'boolean' ? result.printed : result.ok !== false;
    if (!printed) {
      throw new PrintBridgeError(
        result.message || 'Print failed — not confirmed from printer queue',
        false,
        { ...result, ok: false, printed: false, status: 'failed' },
      );
    }
    return { ...result, printed: true, status: result.status || 'printed', ok: true };
  },

  /** Desktop only: silent print of an HTML receipt to an installed (A4 / laser) printer. */
  printHtml: async (body: {
    html: string;
    device_name?: string;
    request_id?: string;
    title?: string;
  }): Promise<PrintBridgePrintResult> => {
    if (!isDesktopNativePrint() || !window.desktopPrint) {
      throw new PrintBridgeError('Silent print needs POS Billing Desktop', false);
    }
    const result = (await window.desktopPrint.printHtml(body)) as PrintBridgePrintResult;
    if (result.printed !== true) {
      throw desktopFailure(result, 'Silent print failed');
    }
    return result;
  },
};

export { PrintBridgeError };
