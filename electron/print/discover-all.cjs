/**
 * Phase 2 — merge OS printers (USB/BT) + LAN TCP scan.
 */
const { discoverLanPrinters } = require('./lan-discover.cjs');
const { discoverSystemPrinters } = require('./os-discover.cjs');

async function discoverAllPrinters() {
  const [systemDevices, lanResult] = await Promise.all([
    discoverSystemPrinters().catch(() => []),
    discoverLanPrinters().catch(() => ({
      networks: [],
      devices: [],
      source: 'desktop-native',
      warning: 'LAN discovery failed',
    })),
  ]);

  const merged = new Map();

  for (const device of systemDevices) {
    merged.set(device.id, {
      ...device,
      source: device.source || 'system',
    });
  }

  for (const device of lanResult.devices || []) {
    const hostKey = `network:${device.host}:${device.port}`;
    const duplicateByHost = [...merged.values()].some(
      (entry) => entry.host === device.host && entry.port === device.port,
    );
    if (!merged.has(device.id) && !merged.has(hostKey) && !duplicateByHost) {
      merged.set(device.id, device);
    }
  }

  const devices = [...merged.values()].sort((a, b) => {
    const rank = (device) => {
      if (device.source === 'system' && device.kind === 'usb') return 0;
      if (device.source === 'system' && device.kind === 'bluetooth') return 1;
      if (device.source === 'system') return 2;
      return 3;
    };
    const diff = rank(a) - rank(b);
    return diff !== 0 ? diff : String(a.name).localeCompare(String(b.name));
  });

  const warning =
    devices.length === 0
      ? lanResult.warning ||
        'No printers found. Install a USB printer in OS settings or ensure LAN :9100 is reachable.'
      : undefined;

  return {
    networks: lanResult.networks || [],
    devices,
    source: 'desktop-native',
    warning,
  };
}

module.exports = { discoverAllPrinters };
