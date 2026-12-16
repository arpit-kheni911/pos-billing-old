/**
 * Phase 2 — OS-installed printer discovery (USB / Bluetooth / system queues).
 * Ports pos-print-bridge discover-system.ts for Electron main (no HTTP).
 */
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);

const KIND_LABEL = {
  network: 'LAN',
  wifi: 'Wi‑Fi',
  usb: 'USB',
  bluetooth: 'Bluetooth',
  local: 'Local',
};

function deviceLabel(device) {
  const kind = KIND_LABEL[device.kind] || device.kind;
  const detail = device.detail || device.host || device.queue || '';
  return detail ? `${device.name} · ${kind} · ${detail}` : `${device.name} · ${kind}`;
}

function classifyUri(uri) {
  const lower = uri.toLowerCase();
  if (lower.startsWith('usb://') || lower.includes('/usb')) return 'usb';
  if (lower.startsWith('bluetooth://') || lower.includes('bluetooth')) return 'bluetooth';
  if (lower.startsWith('dnssd://') || lower.includes('ipps?') || lower.includes('_ipp._tcp')) {
    return 'wifi';
  }
  if (
    lower.startsWith('socket://') ||
    lower.startsWith('ipp://') ||
    lower.startsWith('ipps://') ||
    lower.startsWith('lpd://') ||
    lower.startsWith('http://') ||
    lower.startsWith('https://')
  ) {
    return 'network';
  }
  return 'local';
}

function connectionTypeForKind(kind) {
  if (kind === 'bluetooth') return 'bluetooth';
  if (kind === 'network' || kind === 'wifi') return 'network';
  return 'usb';
}

function parseHostPort(uri) {
  try {
    const normalized = uri.replace(/^socket:\/\//, 'tcp://');
    const url = new URL(normalized.includes('://') ? normalized : `socket://${normalized}`);
    return {
      host: url.hostname || undefined,
      port: url.port ? Number(url.port) : undefined,
      protocol: url.protocol.replace(':', '').replace('socket', 'raw'),
    };
  } catch {
    const ipMatch = uri.match(/(\d{1,3}(?:\.\d{1,3}){3})(?::(\d+))?/);
    if (!ipMatch) return {};
    return {
      host: ipMatch[1],
      port: ipMatch[2] ? Number(ipMatch[2]) : 9100,
      protocol: 'raw',
    };
  }
}

function classifyWindowsPort(portName, network) {
  const port = portName || '';
  if (/^IP_/i.test(port) || /\d{1,3}(?:\.\d{1,3}){3}/.test(port)) {
    return network ? 'wifi' : 'network';
  }
  if (/^WSD-/i.test(port)) return 'wifi';
  if (/^USB/i.test(port)) return 'usb';
  if (/BTH|Bluetooth/i.test(port)) return 'bluetooth';
  if (/^COM|^LPT/i.test(port)) return 'local';
  return network ? 'wifi' : 'local';
}

function parseWindowsPort(portName) {
  const ipInPort = portName.match(/(\d{1,3}(?:\.\d{1,3}){3})/);
  if (ipInPort) return { host: ipInPort[1], port: 9100 };
  const ipPrefix = portName.match(/^IP_(\d{1,3}(?:\.\d{1,3}){3})(?:_(\d+))?/i);
  if (ipPrefix) {
    return { host: ipPrefix[1], port: ipPrefix[2] ? Number(ipPrefix[2]) : 9100 };
  }
  return {};
}

async function discoverWindowsPrinters() {
  try {
    const script =
      'Get-CimInstance Win32_Printer | Select-Object Name,PortName,Network,Local | ConvertTo-Json -Compress';
    const result = await execFileAsync(
      'powershell',
      ['-NoProfile', '-Command', script],
      { timeout: 12000, maxBuffer: 4 * 1024 * 1024 },
    );
    const raw = (result.stdout || '').trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return rows
      .filter((row) => row.Name)
      .map((row) => {
        const portName = row.PortName || '';
        const kind = classifyWindowsPort(portName, row.Network);
        const { host, port } = parseWindowsPort(portName);
        return {
          id: `system:${row.Name}`,
          name: row.Name,
          kind,
          connection_type: connectionTypeForKind(kind),
          queue: row.Name,
          host,
          port,
          detail: host ? `${host}${port ? `:${port}` : ''}` : portName || 'Installed',
          label: '',
          source: 'system',
        };
      })
      .map((device) => ({ ...device, label: deviceLabel(device) }));
  } catch {
    return [];
  }
}

async function discoverCupsPrinters() {
  if (process.platform === 'win32') return discoverWindowsPrinters();

  let stdout = '';
  try {
    const result = await execFileAsync('lpstat', ['-v'], { timeout: 8000 });
    stdout = result.stdout || '';
  } catch {
    return [];
  }

  const devices = [];
  for (const line of stdout.split('\n')) {
    const match = line.match(/^device for ([^:]+):\s*(.+)$/i);
    if (!match) continue;
    const queue = match[1].trim();
    const uri = match[2].trim();
    const kind = classifyUri(uri);
    const { host, port, protocol } = parseHostPort(uri);
    const isDirect = kind === 'usb' || kind === 'bluetooth' || kind === 'local';
    const device = {
      id: `system:${queue}`,
      name: queue,
      kind,
      connection_type: connectionTypeForKind(kind),
      queue,
      uri,
      host: isDirect ? undefined : host,
      port: isDirect ? undefined : port,
      protocol,
      detail: isDirect
        ? kind === 'usb'
          ? 'USB connected'
          : kind === 'bluetooth'
            ? 'Bluetooth'
            : 'Installed'
        : host
          ? `${host}${port ? `:${port}` : ''}`
          : uri.split('://')[0],
      source: 'system',
    };
    device.label = deviceLabel(device);
    devices.push(device);
  }
  return devices;
}

async function discoverSystemPrinters() {
  const cups = await discoverCupsPrinters();
  if (cups.length) return cups;

  if (process.platform === 'darwin') {
    try {
      const result = await execFileAsync('lpstat', ['-a'], { timeout: 5000 });
      return (result.stdout || '')
        .split('\n')
        .map((line) => line.match(/^(\S+)\s/)?.[1])
        .filter(Boolean)
        .map((queue) => {
          const device = {
            id: `system:${queue}`,
            name: queue,
            kind: 'local',
            connection_type: 'usb',
            queue,
            detail: 'Installed',
            source: 'system',
          };
          device.label = deviceLabel(device);
          return device;
        });
    } catch {
      return [];
    }
  }
  return [];
}

module.exports = {
  discoverSystemPrinters,
  deviceLabel,
};
