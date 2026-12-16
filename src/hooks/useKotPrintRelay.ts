import { useEffect, useRef } from 'react';
import { useAppSelector } from '../store/hooks';
import { joinStationRoom } from '../services/socket';
import { printBill, printKot, PrintBridgeError } from '../utils/print';
import type { PrinterRecord } from '../services/printer';
import type { OrderRecord } from '../services/order';
import { usePrinters } from './usePrinters';

const PRINT_DEDUPE_STORAGE_PREFIX = 'pos-print-dedupe:';
const PRINT_DEDUPE_TTL_MS = 60_000;

function getTabOwnerId(): string {
  if (typeof window === 'undefined') return 'ssr';
  const key = 'pos-print-tab-id';
  try {
    let id = window.sessionStorage.getItem(key);
    if (!id) {
      id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(key, id);
    }
    return id;
  } catch {
    return `mem-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function readStorageClaim(requestId: string): { owner: string; at: number } | null {
  try {
    const raw = window.localStorage.getItem(
      `${PRINT_DEDUPE_STORAGE_PREFIX}${requestId}`,
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { owner?: string; at?: number };
    if (!parsed?.owner || !parsed?.at) return null;
    if (Date.now() - parsed.at > PRINT_DEDUPE_TTL_MS) return null;
    return { owner: parsed.owner, at: parsed.at };
  } catch {
    return null;
  }
}

function writeStorageClaim(requestId: string, owner: string) {
  try {
    window.localStorage.setItem(
      `${PRINT_DEDUPE_STORAGE_PREFIX}${requestId}`,
      JSON.stringify({ owner, at: Date.now() }),
    );
  } catch {
    /* ignore */
  }
}

/**
 * Cross-tab lock so only one billing tab prints a given request_id.
 * Prefer Web Locks API; fall back to localStorage owner claim.
 */
async function claimPrintRequest(requestId: string): Promise<boolean> {
  if (!requestId || typeof window === 'undefined') return true;
  const owner = getTabOwnerId();
  const existing = readStorageClaim(requestId);
  if (existing && existing.owner !== owner) return false;

  const locks = (
    typeof navigator !== 'undefined' ? navigator.locks : undefined
  ) as
    | {
        request: (
          name: string,
          options: { ifAvailable: boolean },
          callback: (lock: unknown) => void | Promise<void>,
        ) => Promise<void>;
      }
    | undefined;

  if (locks?.request) {
    let claimed = false;
    await locks.request(
      `pos-print-${requestId}`,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) return;
        const again = readStorageClaim(requestId);
        if (again && again.owner !== owner) return;
        writeStorageClaim(requestId, owner);
        claimed = true;
      },
    );
    return claimed;
  }

  writeStorageClaim(requestId, owner);
  const winner = readStorageClaim(requestId);
  return !winner || winner.owner === owner;
}

function prunePrintDedupeKeys() {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(PRINT_DEDUPE_STORAGE_PREFIX)) continue;
      try {
        const parsed = JSON.parse(
          window.localStorage.getItem(key) || '{}',
        ) as { at?: number };
        if (!parsed.at || now - parsed.at > PRINT_DEDUPE_TTL_MS) {
          window.localStorage.removeItem(key);
        }
      } catch {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    /* ignore */
  }
}

export type KotPrintRequestPayload = {
  request_id: string;
  source?: string;
  duplicate?: boolean;
  outlet_id: string;
  device_id: string;
  kot_id: string;
  kot_code: string;
  kot_no?: number;
  seq_in_order: number;
  order_id: string;
  order_item_ids: string[];
  groups?: {
    printer: PrinterRecord;
    order_item_ids: string[];
  }[];
  order: OrderRecord;
  kot: {
    id: string;
    kot_code: string;
    kot_no?: number;
    seq_in_order: number;
    notes?: string | null;
    captain?: {
      first_name?: string | null;
      last_name?: string | null;
      email?: string | null;
    } | null;
    items?: {
      order_item_id?: string | null;
      name: string;
      variant_name?: string | null;
      addons_text?: string | null;
      notes?: string | null;
      quantity: number;
    }[];
  };
};

export type BillPrintRequestPayload = {
  request_id: string;
  source?: string;
  duplicate?: boolean;
  outlet_id: string;
  device_id: string;
  order_id: string;
  printer: PrinterRecord;
  order: OrderRecord;
};

/**
 * Listens for captain / remote KOT and billing-station bill print jobs on this
 * station's socket room and prints via the local print bridge.
 */
export function useKotPrintRelay(enabled = true) {
  const outletId = useAppSelector(
    (s) => s.auth.user?.outletId ?? s.auth.stationOutlet?.id ?? undefined,
  );
  const deviceId = useAppSelector(
    (s) =>
      s.auth.stationDevice?.id ??
      s.auth.stationSession?.device_id ??
      s.auth.user?.device_id ??
      undefined,
  );
  const outletName = useAppSelector(
    (s) => s.auth.user?.outlet?.name ?? s.auth.stationOutlet?.name,
  );
  const stationBillerName = useAppSelector(
    (s) =>
      s.auth.stationSession?.billing_user_name?.trim() ||
      s.auth.user?.email?.split('@')[0] ||
      'biller',
  );
  const { data: printers = [] } = usePrinters(true);
  const printersRef = useRef(printers);
  printersRef.current = printers;

  const handledRef = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled || !outletId || !deviceId) {
      if (enabled && outletId && !deviceId) {
        console.warn(
          '[kot-print-relay] Skipped — billing station device_id missing. Re-login station.',
        );
      }
      return;
    }

    const socket = joinStationRoom(deviceId, outletId);
    console.info(
      `[kot-print-relay] Listening outlet=${outletId} device=${deviceId}`,
    );

    const onPrintRequest = async (raw: KotPrintRequestPayload) => {
      if (!raw || raw.device_id !== deviceId) return;
      if (raw.outlet_id && raw.outlet_id !== outletId) {
        console.warn(
          `[kot-print-relay] Ignored KOT for other outlet ${raw.outlet_id} (this station is ${outletId})`,
        );
        return;
      }
      console.info(
        `[kot-print-relay] Received ${raw.kot_code} request=${raw.request_id}`,
      );
      if (handledRef.current.has(raw.request_id)) return;
      if (!(await claimPrintRequest(raw.request_id))) {
        console.info(
          `[kot-print-relay] Skipped ${raw.kot_code} — another tab already claimed request=${raw.request_id}`,
        );
        return;
      }
      handledRef.current.add(raw.request_id);
      // Bound memory: keep last ~50 request ids
      if (handledRef.current.size > 50) {
        const first = handledRef.current.values().next().value;
        if (first) handledRef.current.delete(first);
      }
      prunePrintDedupeKeys();

      const printOutlet = { name: outletName || undefined };
      const allPrinters = printersRef.current;
      const kotBase = {
        kot_code: raw.kot_code,
        kot_no: raw.kot_no ?? raw.kot?.kot_no,
        seq_in_order: raw.seq_in_order ?? raw.kot?.seq_in_order ?? 1,
        notes: raw.kot?.notes ?? null,
        items: raw.kot?.items ?? [],
      };
      const punchingCaptain = raw.kot?.captain;
      const captainName =
        [punchingCaptain?.first_name, punchingCaptain?.last_name]
          .filter(Boolean)
          .join(' ')
          .trim() ||
        punchingCaptain?.email?.split('@')[0] ||
        [raw.order.captain?.first_name, raw.order.captain?.last_name]
          .filter(Boolean)
          .join(' ')
          .trim() ||
        'Captain';

      try {
        const isPickup = raw.order?.order_type === 'takeaway';
        const groups = raw.groups?.length
          ? raw.groups
          : [
              {
                printer: (() => {
                  return allPrinters.find(
                    (p) =>
                      p.is_active &&
                      (isPickup
                        ? p.printer_type === 'kot-pickup' && p.is_default_kot_pickup
                        : (p.printer_type === 'kot' || p.printer_type === 'both') &&
                          p.is_default_kot),
                  ) as PrinterRecord;
                })(),
                order_item_ids: raw.order_item_ids,
              },
            ];

        let printedAny = false;
        for (const group of groups) {
          if (!group?.order_item_ids?.length) continue;
          const printer = group.printer;
          if (
            !printer ||
            (isPickup
              ? printer.printer_type !== 'kot-pickup'
              : printer.printer_type !== 'kot' && printer.printer_type !== 'both')
          ) {
            continue;
          }
          const ids = new Set(group.order_item_ids.map(String));
          const subsetItems = (kotBase.items ?? []).filter(
            (item) => item.order_item_id && ids.has(String(item.order_item_id)),
          );
          if (!subsetItems.length) continue;

          await printKot(
            { ...kotBase, items: subsetItems },
            raw.order,
            printOutlet,
            printer,
            {
              billerName:
                raw.source === 'captain' ? captainName : stationBillerName,
              operatorLabel: raw.source === 'captain' ? 'Captain' : 'Biller',
              allPrinters,
              duplicate: raw.duplicate === true,
              orderType: raw.order?.order_type,
              requestId: raw.request_id,
            },
          );
          printedAny = true;
        }

        if (!printedAny) {
          throw new Error(
            isPickup
              ? 'No KOT Pickup printer configured for this parcel order'
              : 'No KOT printer configured for this order',
          );
        }

        socket.emit('kot:print-ack', {
          request_id: raw.request_id,
          device_id: deviceId,
          kot_id: raw.kot_id,
          success: true,
        });
        // Success toast: print:result listener (notifies the puncher)
      } catch (error) {
        const message =
          error instanceof PrintBridgeError || error instanceof Error
            ? error.message
            : 'KOT print failed';
        console.error('[kot-print-relay]', message);
        socket.emit('kot:print-ack', {
          request_id: raw.request_id,
          device_id: deviceId,
          kot_id: raw.kot_id,
          success: false,
          message,
        });
        // Error toast: print:result listener (outlet-wide / puncher)
      }
    };

    const onBillPrintRequest = async (raw: BillPrintRequestPayload) => {
      if (!raw || raw.device_id !== deviceId) return;
      if (raw.outlet_id && raw.outlet_id !== outletId) return;
      if (handledRef.current.has(raw.request_id)) return;
      if (!(await claimPrintRequest(raw.request_id))) {
        console.info(
          `[bill-print-relay] Skipped — another tab already claimed request=${raw.request_id}`,
        );
        return;
      }
      handledRef.current.add(raw.request_id);
      if (handledRef.current.size > 50) {
        const first = handledRef.current.values().next().value;
        if (first) handledRef.current.delete(first);
      }
      prunePrintDedupeKeys();

      const printOutlet = { name: outletName || undefined };
      try {
        const isPickupBill = raw.order?.order_type === 'takeaway';
        const printer = raw.printer;
        const typeOk = printer
          ? isPickupBill
            ? printer.printer_type === 'pickup-bill'
            : printer.printer_type === 'bill' || printer.printer_type === 'both'
          : false;
        if (!typeOk) {
          throw new Error(
            isPickupBill
              ? 'No Pickup Bill printer configured for this parcel order'
              : 'No bill printer configured for this order',
          );
        }
        await printBill(raw.order, printOutlet, printer, {
          cashierName: stationBillerName,
          duplicate: raw.duplicate === true,
          requestId: raw.request_id,
        });
        socket.emit('bill:print-ack', {
          request_id: raw.request_id,
          device_id: deviceId,
          order_id: raw.order_id,
          success: true,
        });
        // Success toast: print:result listener (notifies the puncher)
      } catch (error) {
        const message =
          error instanceof PrintBridgeError || error instanceof Error
            ? error.message
            : 'Bill print failed';
        console.error('[bill-print-relay]', message);
        socket.emit('bill:print-ack', {
          request_id: raw.request_id,
          device_id: deviceId,
          order_id: raw.order_id,
          success: false,
          message,
        });
        // Error toast: print:result listener (outlet-wide / puncher)
      }
    };

    socket.on('kot:print-request', onPrintRequest);
    socket.on('bill:print-request', onBillPrintRequest);
    return () => {
      socket.off('kot:print-request', onPrintRequest);
      socket.off('bill:print-request', onBillPrintRequest);
    };
  }, [enabled, outletId, deviceId, outletName, stationBillerName]);
}
