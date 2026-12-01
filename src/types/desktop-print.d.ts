/** Ambient types for POS Billing Desktop (Electron preload). */
export {};

export type DesktopPrintDevice = {
  id: string;
  name: string;
  kind: 'network' | 'wifi' | 'usb' | 'bluetooth' | 'local';
  connection_type: 'network' | 'usb' | 'bluetooth';
  host?: string;
  port?: number;
  queue?: string;
  uri?: string;
  protocol?: string;
  detail?: string;
  label: string;
  source?: 'system' | 'network-scan';
};

export type DesktopPrintStatus = {
  ok: boolean;
  version: string;
  platform: string;
  hostname: string;
  port: number;
  host: string;
  mode?: string;
  message?: string;
  packaged?: boolean;
};

export type DesktopPrintDiscoveryResult = {
  networks: string[];
  devices: DesktopPrintDevice[];
  source: string;
  warning?: string;
};

export type DesktopPrintRequest = {
  host?: string;
  port?: number;
  queue?: string;
  device_id?: string;
  uri?: string;
  connection_type?: 'network' | 'usb' | 'bluetooth';
  kind?: string;
  text?: string;
  data_base64?: string;
  /** Backend print_jobs.request_id — same id + printer never prints twice. */
  request_id?: string;
  title?: string;
  /** LAN only: ask the printer for cover/paper status first (default true). */
  status_check?: boolean;
  /** LAN only: pause between 4 KB pieces for slow printers. */
  chunk_delay_ms?: number;
};

export type DesktopHtmlPrintRequest = {
  html: string;
  /** Installed system printer name; omit for the default printer. */
  device_name?: string;
  request_id?: string;
  title?: string;
};

export type DesktopPrintErrorCode =
  | 'OFFLINE'
  | 'TIMEOUT'
  | 'PAPER_OUT'
  | 'COVER_OPEN'
  | 'QUEUE_NOT_FOUND'
  | 'NOT_CONFIRMED'
  | 'CONFIG'
  | 'CANCELLED'
  | 'INTERRUPTED'
  | 'PRINT_FAILED';

export type DesktopPrintResult = {
  ok: boolean;
  printed: boolean;
  status?: 'printed' | 'failed';
  method?: string;
  target?: string;
  bytes_sent: number;
  host?: string;
  port?: number;
  os_job_id?: string | null;
  message?: string;
  job_id?: string;
  /** True when this request already printed and was skipped. */
  duplicate?: boolean;
  attempts?: number;
  duration_ms?: number | null;
  queue_wait_ms?: number | null;
  error_code?: DesktopPrintErrorCode | null;
};

export type DesktopPrintJobStatus =
  | 'queued'
  | 'printing'
  | 'retrying'
  | 'printed'
  | 'failed'
  | 'cancelled'
  | 'interrupted';

export type DesktopPrintJob = {
  id: string;
  request_id: string | null;
  retry_of: string | null;
  title: string | null;
  kind: 'escpos' | 'html';
  target: string;
  target_key: string;
  status: DesktopPrintJobStatus;
  attempts: number;
  bytes: number;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  queue_wait_ms: number | null;
  duration_ms: number | null;
  method: string | null;
  os_job_id: string | null;
  error_code: DesktopPrintErrorCode | null;
  message: string | null;
};

export type DesktopUpdateStatus =
  | 'unsupported'
  | 'not-configured'
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export type DesktopUpdateState = {
  status: DesktopUpdateStatus;
  currentVersion: string;
  platform: string;
  /** auto = restart and install (Windows); manual-dmg = open the .dmg (unsigned macOS). */
  installMode: 'auto' | 'manual-dmg';
  version: string | null;
  releaseNotes: string | null;
  releaseDate: string | null;
  percent: number | null;
  transferred: number | null;
  total: number | null;
  bytesPerSecond: number | null;
  downloadedFile: string | null;
  message: string | null;
  lastCheckedAt: string | null;
  source: 'auto' | 'user';
};

declare global {
  interface Window {
    desktopUpdate?: {
      getState: () => Promise<DesktopUpdateState>;
      check: () => Promise<DesktopUpdateState>;
      download: () => Promise<DesktopUpdateState>;
      install: () => Promise<{ ok: boolean; message?: string | null }>;
      onState: (listener: (state: DesktopUpdateState) => void) => () => void;
    };
    desktopPrint?: {
      isDesktop: true;
      status: () => Promise<DesktopPrintStatus>;
      discover: () => Promise<DesktopPrintDiscoveryResult>;
      print: (payload: DesktopPrintRequest) => Promise<DesktopPrintResult>;
      printHtml: (payload: DesktopHtmlPrintRequest) => Promise<DesktopPrintResult>;
      queues: () => Promise<{ ok: boolean; queues: unknown[] }>;
      jobs: (limit?: number) => Promise<DesktopPrintJob[]>;
      retryJob: (jobId: string) => Promise<DesktopPrintResult>;
      cancelJob: (jobId: string) => Promise<{ ok: boolean; message?: string; job?: DesktopPrintJob }>;
      onJobUpdate: (listener: (job: DesktopPrintJob) => void) => () => void;
    };
  }
}
