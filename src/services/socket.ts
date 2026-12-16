import { io, Socket } from 'socket.io-client';

/** Derive the socket origin from the API base (strip the /api/... suffix). */
function resolveSocketUrl(): string {
  const explicit = import.meta.env.VITE_SOCKET_URL as string | undefined;
  if (explicit) return explicit;
  const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
  try {
    return new URL(apiBase).origin;
  } catch {
    return window.location.origin;
  }
}

let socket: Socket | null = null;
let joinedOutletId: string | undefined;
let joinedDeviceId: string | undefined;

export type SocketJoinOptions = {
  outletId?: string;
  deviceId?: string;
};

function ensureRooms(outletId?: string, deviceId?: string) {
  if (!socket) return;
  if (outletId) {
    socket.emit('join-outlet', outletId);
    joinedOutletId = outletId;
  }
  if (deviceId) {
    socket.emit('join-station', { deviceId, outletId: outletId || joinedOutletId });
    joinedDeviceId = deviceId;
  }
}

/** Lazily connect (once) and join outlet + optional station room for print relay. */
export function getSocket(options?: string | SocketJoinOptions): Socket {
  const outletId =
    typeof options === 'string' ? options : options?.outletId;
  const deviceId =
    typeof options === 'string' ? undefined : options?.deviceId;

  if (!socket) {
    socket = io(resolveSocketUrl(), {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: {
        ...(outletId ? { outletId } : {}),
        ...(deviceId ? { deviceId } : {}),
      },
      autoConnect: true,
    });
    joinedOutletId = outletId;
    joinedDeviceId = deviceId;
    socket.on('connect', () => {
      // Re-join after reconnect (server restart drops rooms).
      ensureRooms(joinedOutletId, joinedDeviceId);
    });
  } else {
    const needOutlet = Boolean(outletId && outletId !== joinedOutletId);
    const needStation = Boolean(deviceId && deviceId !== joinedDeviceId);
    if (needOutlet || needStation) {
      ensureRooms(
        outletId || joinedOutletId,
        deviceId || joinedDeviceId,
      );
    }
  }
  return socket;
}

/** Ensure this billing PC is in its station room for captain KOT print relay. */
export function joinStationRoom(deviceId: string, outletId?: string): Socket {
  const s = getSocket({ outletId, deviceId });
  // Always re-assert rooms (idempotent) so a late deviceId still joins.
  ensureRooms(outletId || joinedOutletId, deviceId);
  return s;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
    joinedOutletId = undefined;
    joinedDeviceId = undefined;
  }
}
