import { useEffect, useRef } from 'react';
import { getSocket } from '../services/socket';
import { orderService } from '../services/order';
import type { OrderRecord } from '../services/order';
import type { CartItem, CartKotStatus } from '../components/items/BillingPanel';

type SocketOrderPayload = {
  order_id?: string;
  table_id?: string | null;
  kot_id?: string;
  status?: string;
  kot_status?: string;
};

type PrintResultPayload = {
  request_id: string;
  type: 'kot' | 'bill';
  status: 'success' | 'failed' | 'expired';
  outlet_id: string;
  order_id?: string | null;
  kot_id?: string | null;
  kot_status?: string | null;
};

/**
 * Never flash PRINTING again after the cart already has printed / unsuccessful.
 * Stale HTTP refetch after local ack was resetting badges for several seconds.
 */
export function mergeKotStatus(
  current: CartKotStatus | null | undefined,
  incoming: CartKotStatus | null | undefined,
): CartKotStatus | null | undefined {
  if (incoming == null) return current ?? null;
  if (current == null) return incoming;
  if (incoming === 'new' && current !== 'new') return current;
  return incoming;
}

function mapPrintResultToKotStatus(
  status: PrintResultPayload['status'],
  kotStatus?: string | null,
): CartItem['kotStatus'] | null {
  if (kotStatus === 'printed' || kotStatus === 'print_failed' || kotStatus === 'new') {
    return kotStatus;
  }
  if (status === 'success') return 'printed';
  if (status === 'failed' || status === 'expired') return 'print_failed';
  return null;
}

/**
 * Keeps the open ItemsPage order in sync when captain or another billing
 * station saves items / punches KOT. Preserves local unsaved cart lines.
 *
 * Print badges update instantly from `print:result` / `kot:updated` (no HTTP wait).
 */
export function useCurrentOrderSocketSync(options: {
  outletId?: string;
  orderId?: string | null;
  /** Skip refetch while local save/KOT/pay is in flight. */
  pause?: boolean;
  onRemoteOrder: (order: OrderRecord, preserveLocalNew: CartItem[]) => void;
  /** Instant KOT badge update (printed / print_failed) without waiting for order fetch. */
  onKotStatus?: (kotId: string, status: NonNullable<CartItem['kotStatus']>) => void;
  getLocalCart: () => CartItem[];
}) {
  const {
    outletId,
    orderId,
    pause = false,
    onRemoteOrder,
    onKotStatus,
    getLocalCart,
  } = options;
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  const orderIdRef = useRef(orderId);
  orderIdRef.current = orderId;
  const onRemoteOrderRef = useRef(onRemoteOrder);
  onRemoteOrderRef.current = onRemoteOrder;
  const onKotStatusRef = useRef(onKotStatus);
  onKotStatusRef.current = onKotStatus;
  const getLocalCartRef = useRef(getLocalCart);
  getLocalCartRef.current = getLocalCart;
  const fetchingRef = useRef(false);
  const pendingRef = useRef(false);
  const runRefreshRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (!outletId || !orderId) return;

    const socket = getSocket(outletId);
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const fetchOrder = async () => {
      const activeId = orderIdRef.current;
      if (!activeId || fetchingRef.current) return;
      fetchingRef.current = true;
      try {
        const res = await orderService.details(activeId, outletId);
        const order = res?.data as OrderRecord | undefined;
        if (!order || String(order.id) !== String(orderIdRef.current)) return;
        const localNew = getLocalCartRef.current().filter(
          (line) => line.status === 'new' && !line.orderItemId,
        );
        onRemoteOrderRef.current(order, localNew);
      } catch {
        /* ignore transient fetch errors */
      } finally {
        fetchingRef.current = false;
      }
    };

    const scheduleFetch = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void fetchOrder();
      }, 120);
    };

    runRefreshRef.current = scheduleFetch;

    const applyKotStatus = (
      kotId: string | null | undefined,
      next: CartItem['kotStatus'] | null | undefined,
    ) => {
      if (!kotId || !next) return;
      if (!['printed', 'print_failed', 'new', 'preparing', 'ready', 'served'].includes(next)) {
        return;
      }
      // Caller merges against current cart so stale `new` cannot overwrite.
      onKotStatusRef.current?.(kotId, next as NonNullable<CartItem['kotStatus']>);
    };

    const onEvent = (payload?: SocketOrderPayload) => {
      const activeId = orderIdRef.current;
      if (!activeId) return;
      if (payload?.order_id && String(payload.order_id) !== String(activeId)) return;

      // Instant badge — do not wait for HTTP even when local save is in flight.
      const kotId = payload?.kot_id ? String(payload.kot_id) : null;
      const status = (payload?.kot_status || payload?.status) as
        | CartItem['kotStatus']
        | undefined;
      applyKotStatus(kotId, status);

      if (pauseRef.current) {
        pendingRef.current = true;
        return;
      }
      scheduleFetch();
    };

    const onPrintResult = (raw?: PrintResultPayload) => {
      if (!raw || raw.outlet_id !== outletId) return;
      if (raw.type !== 'kot' || !raw.kot_id) return;
      const activeId = orderIdRef.current;
      if (!activeId) return;
      if (raw.order_id && String(raw.order_id) !== String(activeId)) return;

      const next = mapPrintResultToKotStatus(raw.status, raw.kot_status);
      applyKotStatus(String(raw.kot_id), next);

      if (pauseRef.current) {
        pendingRef.current = true;
        return;
      }
      scheduleFetch();
    };

    socket.on('order:updated', onEvent);
    socket.on('kot:new', onEvent);
    socket.on('kot:updated', onEvent);
    socket.on('print:result', onPrintResult);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      socket.off('order:updated', onEvent);
      socket.off('kot:new', onEvent);
      socket.off('kot:updated', onEvent);
      socket.off('print:result', onPrintResult);
    };
  }, [outletId, orderId]);

  // Catch up after local save/KOT finishes if a remote event arrived while paused.
  useEffect(() => {
    if (pause || !pendingRef.current || !orderId) return;
    pendingRef.current = false;
    runRefreshRef.current();
  }, [pause, orderId]);
}

/** Map server order items → cart lines (excludes cancelled). */
export function cartItemsFromOrder(
  order: OrderRecord,
  previousCart?: CartItem[],
  taxPercentByItemId?: Map<string, number>,
): CartItem[] {
  const kotStatusById = new Map(
    (order.kots ?? []).map((k) => [String(k.id), k.status as CartItem['kotStatus']]),
  );
  const prevByKot = new Map<string, CartKotStatus>();
  const prevByItem = new Map<string, CartKotStatus>();
  const prevTaxByItem = new Map<string, number>();
  const prevNotesByItem = new Map<string, string>();
  for (const line of previousCart || []) {
    if (line.kotId && line.kotStatus) prevByKot.set(String(line.kotId), line.kotStatus);
    if (line.orderItemId && line.kotStatus) {
      prevByItem.set(String(line.orderItemId), line.kotStatus);
    }
    if (line.taxPercent != null) {
      prevTaxByItem.set(String(line.item.id), Number(line.taxPercent) || 0);
    }
    if (line.orderItemId && line.notes?.trim()) {
      prevNotesByItem.set(String(line.orderItemId), line.notes.trim());
    }
  }

  return (order.items ?? [])
    .filter((oi) => oi.status !== 'cancelled')
    .map((oi) => {
      const kotId = oi.kot_id ? String(oi.kot_id) : null;
      const serverStatus = kotId ? kotStatusById.get(kotId) || 'new' : null;
      const localStatus =
        (kotId ? prevByKot.get(kotId) : null) ||
        prevByItem.get(String(oi.id)) ||
        null;
      const itemId = String(oi.item_id || oi.id);
      const taxPercent =
        taxPercentByItemId?.get(itemId) ??
        prevTaxByItem.get(itemId) ??
        0;
      const serverNotes = (oi.notes || '').trim();
      const localNotes = prevNotesByItem.get(String(oi.id)) || '';
      return {
        lineId: oi.id,
        item: {
          id: oi.item_id || oi.id,
          name: oi.name,
          price: Number(oi.unit_price),
          categoryIds: [],
          taxPercent,
        },
        quantity: oi.quantity,
        variantId: oi.variant_id,
        variantName: oi.variant_name,
        unitPrice: Number(oi.unit_price),
        addons: (oi.modifiers ?? []).map((m) => ({
          addon_item_id: m.addon_item_id || '',
          name: m.name,
          price: Number(m.price),
          quantity: m.quantity,
        })),
        addonsTotal: Number(oi.addons_total),
        taxPercent,
        orderItemId: oi.id,
        status: (oi.status === 'sent' ? 'sent' : 'new') as 'new' | 'sent',
        kotId,
        kotStatus: mergeKotStatus(localStatus, serverStatus) ?? serverStatus,
        // Prefer server notes; keep unsaved local note if server empty.
        notes: serverNotes || localNotes || null,
      };
    });
}
