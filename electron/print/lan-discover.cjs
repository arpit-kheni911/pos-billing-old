/**
 * Phase 1 — native LAN printer discovery (TCP 9100 / 515).
 * No HTTP bridge. Runs in Electron main process only.
 */
const dns = require('node:dns');
const net = require('node:net');
const os = require('node:os');

const PRINT_PORTS = [9100, 515, 631];
const MAX_NETWORKS = 4;
const WORKERS = 64;
const CONNECT_TIMEOUT_MS = 350;

function normalizeIp(value) {
  if (!value) return null;
  const normalized = String(value).replace(/^::ffff:/, '').split('%')[0];
  return net.isIPv4(normalized) ? normalized : null;
}

function isPrivateIpv4(ip) {
  const parts = ip.split('.').map(Number);
  return (
    parts[0] === 10 ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168)
  );
}

function subnetKey(ip) {
  return ip.split('.').slice(0, 3).join('.');
}

function canConnect(host, port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (connected) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(connected);
    };
    socket.setTimeout(CONNECT_TIMEOUT_MS);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

async function mapWithConcurrency(values, worker) {
  const output = new Array(values.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(WORKERS, values.length || 1) }, async () => {
      while (cursor < values.length) {
        const index = cursor++;
        output[index] = await worker(values[index]);
      }
    }),
  );
  return output;
}

function protocolForPort(port) {
  if (port === 631) return 'ipp';
  if (port === 515) return 'lpd';
  return 'raw';
}

/**
 * Scan local private /24 networks for open raw print ports.
 * @returns {Promise<{ networks: string[], devices: object[], source: string, warning?: string }>}
 */
async function discoverLanPrinters() {
  let candidateIps = [];
  try {
    candidateIps = Object.values(os.networkInterfaces())
      .flat()
      .filter(Boolean)
      .map((entry) => normalizeIp(entry.address))
      .filter((ip) => Boolean(ip && isPrivateIpv4(ip)));
  } catch {
    return {
      networks: [],
      devices: [],
      source: 'desktop-native',
      warning: 'Could not read network interfaces',
    };
  }

  const networks = [...new Set(candidateIps.map(subnetKey))].slice(0, MAX_NETWORKS);
  const hosts = networks.flatMap((network) =>
    Array.from({ length: 254 }, (_, index) => `${network}.${index + 1}`),
  );

  const discovered = (
    await mapWithConcurrency(hosts, async (host) => {
      const checks = await Promise.all(
        PRINT_PORTS.map(async (port) => ({
          port,
          open: await canConnect(host, port),
        })),
      );
      const openPorts = checks.filter((c) => c.open).map((c) => c.port);
      if (!openPorts.length) return null;

      const preferredPort =
        openPorts.find((p) => p === 9100) ||
        openPorts.find((p) => p === 515) ||
        null;
      if (!preferredPort) return null;

      let hostname = '';
      try {
        hostname = (await dns.promises.reverse(host))[0] || '';
      } catch {
        // optional
      }

      const name = hostname || `Network printer ${host}`;
      return {
        id: `network:${host}:${preferredPort}`,
        name,
        kind: 'network',
        connection_type: 'network',
        host,
        port: preferredPort,
        protocol: protocolForPort(preferredPort),
        detail: `LAN ${host}:${preferredPort}`,
        label: `${name} (${host}:${preferredPort})`,
        source: 'network-scan',
        open_ports: openPorts,
      };
    })
  ).filter(Boolean);

  return {
    networks,
    devices: discovered,
    source: 'desktop-native',
    warning:
      discovered.length === 0
        ? 'No LAN printers found on port 9100.'
        : undefined,
  };
}

module.exports = { discoverLanPrinters };
