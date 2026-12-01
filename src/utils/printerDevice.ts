import type { PrintBridgeDevice } from '../services/printBridge';
import type { PrinterConnectionType, SavePrinterPayload } from '../services/printer';

const KIND_LABEL: Record<string, string> = {
  network: 'LAN',
  wifi: 'Wi‑Fi',
  usb: 'USB',
  bluetooth: 'Bluetooth',
  local: 'Local',
};

export function linkKindLabel(kind?: string, connectionType?: PrinterConnectionType): string {
  if (kind && KIND_LABEL[kind]) return KIND_LABEL[kind];
  if (connectionType === 'network') return 'LAN';
  if (connectionType === 'usb') return 'USB';
  if (connectionType === 'bluetooth') return 'Bluetooth';
  return connectionType || 'Printer';
}

/** Dropdown label: name, type, IP or USB. */
export function deviceDropdownLabel(device: {
  name: string;
  kind?: string;
  connection_type?: PrinterConnectionType;
  host?: string;
  port?: number;
  queue?: string;
}): string {
  const type = linkKindLabel(device.kind, device.connection_type);
  const isUsb =
    device.kind === 'usb' || device.connection_type === 'usb';
  const isBluetooth =
    device.kind === 'bluetooth' || device.connection_type === 'bluetooth';
  const endpoint = isUsb
    ? 'USB'
    : isBluetooth
      ? 'Bluetooth'
      : device.host
        ? device.port
          ? `${device.host}:${device.port}`
          : device.host
        : device.queue || '—';
  return `${device.name}, ${type}, ${endpoint}`;
}

function isDirectDevice(device: PrintBridgeDevice): boolean {
  return (
    device.kind === 'usb' ||
    device.kind === 'bluetooth' ||
    device.kind === 'local' ||
    device.connection_type === 'usb' ||
    device.connection_type === 'bluetooth'
  );
}

export function applySystemDeviceToForm(
  device: PrintBridgeDevice,
  prev: SavePrinterPayload,
): SavePrinterPayload {
  const direct = isDirectDevice(device);
  return {
    ...prev,
    name: prev.name.trim() || device.name,
    connection_type: device.connection_type,
    direct_print: true,
    connection_config: {
      ...prev.connection_config,
      device_id: device.id,
      device_name: device.name,
      queue: device.queue || device.name,
      uri: device.uri,
      kind: device.kind,
      protocol: device.protocol,
      // USB/BT must print via OS queue — never store LAN IP for them.
      host: direct ? undefined : device.host,
      port: direct ? undefined : device.port ?? 9100,
    },
  };
}

export function formDeviceSelectValue(form: SavePrinterPayload): string {
  if (form.connection_config.device_id) return form.connection_config.device_id;
  if (form.connection_config.queue) return `system:${form.connection_config.queue}`;
  if (form.connection_config.host) {
    return `network:${form.connection_config.host}:${form.connection_config.port || 9100}`;
  }
  return '';
}

export function printerTargetSummary(form: SavePrinterPayload): string {
  const cfg = form.connection_config;
  const kind = linkKindLabel(cfg.kind, form.connection_type);
  const target = cfg.device_name || cfg.queue || cfg.host || 'Not selected';
  const suffix =
    cfg.kind === 'usb' || cfg.kind === 'bluetooth'
      ? ''
      : cfg.host && cfg.port
        ? ` · ${cfg.host}:${cfg.port}`
        : '';
  return `${kind} · ${target}${suffix}`;
}

/** Build bridge print payload — USB uses queue only, LAN uses host:9100. */
export function buildBridgePrintPayload(
  printer: SavePrinterPayload | { connection_type: PrinterConnectionType; connection_config: SavePrinterPayload['connection_config'] },
  dataBase64: string,
) {
  const cfg = printer.connection_config;
  const direct =
    cfg.kind === 'usb' ||
    cfg.kind === 'bluetooth' ||
    cfg.kind === 'local' ||
    printer.connection_type === 'usb' ||
    printer.connection_type === 'bluetooth';

  const queue =
    cfg.queue ||
    (cfg.device_id?.startsWith('system:') ? cfg.device_id.slice('system:'.length) : undefined);

  return {
    device_id: cfg.device_id,
    queue: direct ? queue : cfg.queue,
    uri: cfg.uri,
    host: direct ? undefined : cfg.host?.trim(),
    port: direct ? undefined : cfg.port || 9100,
    connection_type:
      printer.connection_type === 'browser' ? undefined : printer.connection_type,
    kind: cfg.kind,
    data_base64: dataBase64,
  };
}
