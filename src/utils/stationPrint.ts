import type { PrinterRecord } from '../services/printer';
import type { OrderRecord } from '../services/order';
import { printBill, printKot, printMoveSlip, PrintBridgeError } from './print';
import type { MoveSlipKind, MoveSlipLine } from './print';
import type { PrintOutlet } from './print';
import { printerService } from '../services/printer';
import { ackPrintJob } from './printAck';
import {
  isBillPrinterForOrder,
  isKotPrinterForOrder,
  missingBillPrinterMessage,
  missingKotPrinterMessage,
} from './printerRouting';

export type KotForStationPrint = {
  id: string;
  kot_code: string;
  kot_no?: number;
  seq_in_order: number;
  notes?: string | null;
  items?: {
    order_item_id?: string | null;
    name: string;
    variant_name?: string | null;
    addons_text?: string | null;
    notes?: string | null;
    quantity: number;
  }[];
};

function linkedStationIds(printer?: PrinterRecord | null): string[] {
  return (printer?.stations || []).map((s) => String(s.id));
}

/**
 * Local station may print when:
 * - printer has no station links (any PC can drive it), or
 * - this logged-in billing station is among the selected stations.
 */
export function canPrintOnLocalStation(
  printer: PrinterRecord | null | undefined,
  deviceId: string | null | undefined,
): boolean {
  const linked = linkedStationIds(printer);
  if (!linked.length) return true;
  if (!deviceId) return false;
  return linked.includes(String(deviceId));
}

function silentFailLocalJob(args: {
  requestId?: string | null;
  type: 'kot' | 'bill';
  outletId?: string;
  deviceId?: string | null;
  message: string;
}) {
  if (!args.requestId) return;
  ackPrintJob({
    outletId: args.outletId,
    deviceId: args.deviceId,
    requestId: args.requestId,
    type: args.type,
    success: false,
    silent: true,
    message: args.message,
  });
}

async function relayKotToOtherStations(args: {
  orderId: string;
  kotId: string;
  orderItemIds: string[];
  excludeDeviceIds: string[];
  outletId?: string;
  duplicate?: boolean;
}): Promise<void> {
  const res = await printerService.relayKot(
    {
      order_id: args.orderId,
      kot_id: args.kotId,
      order_item_ids: args.orderItemIds,
      exclude_device_ids: args.excludeDeviceIds,
      strategy: 'priority',
      duplicate: args.duplicate === true,
    },
    args.outletId,
  );
  const data = res?.data;
  if (!data?.queued) {
    throw new Error(
      data?.message ||
        'Could not relay KOT print to another billing station',
    );
  }
}

async function relayBillToOtherStations(args: {
  orderId: string;
  printerId?: string | null;
  excludeDeviceIds: string[];
  outletId?: string;
  duplicate?: boolean;
}): Promise<void> {
  const res = await printerService.relayBill(
    {
      order_id: args.orderId,
      printer_id: args.printerId,
      exclude_device_ids: args.excludeDeviceIds,
      strategy: 'priority',
      duplicate: args.duplicate === true,
    },
    args.outletId,
  );
  const data = res?.data;
  if (!data?.queued) {
    throw new Error(
      data?.message ||
        'Could not relay bill print to another billing station',
    );
  }
}

/**
 * Billing-user KOT print with station priority:
 * 1) If this station is selected (or none selected) → print locally
 * 2) On local failure → silent-close local job, relay chain to other stations
 * 3) If this station is not selected → relay to selected stations only
 */
export async function printKotGroupsWithStationPriority(args: {
  groups: { printer: PrinterRecord; order_item_ids: string[] }[];
  kot: KotForStationPrint;
  order: OrderRecord;
  outlet: PrintOutlet;
  deviceId?: string | null;
  outletId?: string;
  fallbackPrinter?: PrinterRecord | null;
  allPrinters?: PrinterRecord[];
  billerName?: string;
  duplicate?: boolean;
  /** Local fireKot print_jobs.request_id — silent-closed before HTTP relay. */
  requestId?: string | null;
}): Promise<void> {
  const {
    groups,
    kot,
    order,
    outlet,
    deviceId,
    outletId,
    fallbackPrinter,
    allPrinters = [],
    billerName,
    duplicate,
    requestId,
  } = args;

  const kotOpts = {
    billerName,
    allPrinters,
    duplicate,
    orderType: order.order_type,
    requestId,
  };

  const poolFallback =
    fallbackPrinter && isKotPrinterForOrder(fallbackPrinter, order.order_type)
      ? fallbackPrinter
      : null;

  const poolGroups = (groups || []).filter(
    (g) => g?.printer && isKotPrinterForOrder(g.printer, order.order_type),
  );

  const effectiveGroups =
    poolGroups.length > 0
      ? poolGroups
      : poolFallback
        ? [
            {
              printer: poolFallback,
              order_item_ids: (kot.items || [])
                .map((i) => i.order_item_id)
                .filter((id): id is string => Boolean(id)),
            },
          ]
        : [];

  if (!effectiveGroups.length) {
    throw new Error(missingKotPrinterMessage(order.order_type));
  }

  for (const group of effectiveGroups) {
    const ids = new Set(group.order_item_ids.map(String));
    const subsetKot = {
      ...kot,
      items: (kot.items || []).filter(
        (item) => item.order_item_id && ids.has(String(item.order_item_id)),
      ),
    };
    if (!subsetKot.items?.length) continue;

    const localOk = canPrintOnLocalStation(group.printer, deviceId);

    if (localOk) {
      try {
        await printKot(subsetKot, order, outlet, group.printer, kotOpts);
        continue;
      } catch (error) {
        const linked = linkedStationIds(group.printer);
        if (!linked.length || !deviceId) throw error;
        const others = linked.filter((id) => id !== String(deviceId));
        if (!others.length) throw error;
        const localMsg =
          error instanceof PrintBridgeError || error instanceof Error
            ? error.message
            : 'Local KOT print failed';
        silentFailLocalJob({
          requestId,
          type: 'kot',
          outletId,
          deviceId,
          message: localMsg,
        });
        try {
          await relayKotToOtherStations({
            orderId: order.id,
            kotId: kot.id,
            orderItemIds: group.order_item_ids,
            excludeDeviceIds: [String(deviceId)],
            outletId,
            duplicate,
          });
          continue;
        } catch (relayErr) {
          const relayMsg =
            relayErr instanceof Error ? relayErr.message : 'Relay failed';
          throw new Error(`${localMsg}. Failover: ${relayMsg}`);
        }
      }
    }

    await relayKotToOtherStations({
      orderId: order.id,
      kotId: kot.id,
      orderItemIds: group.order_item_ids,
      excludeDeviceIds: deviceId ? [String(deviceId)] : [],
      outletId,
      duplicate,
    });
  }
}

/**
 * Billing-user bill print with station priority (same rules as KOT).
 */
export async function printBillWithStationPriority(args: {
  order: OrderRecord;
  outlet: PrintOutlet;
  printer?: PrinterRecord | null;
  deviceId?: string | null;
  outletId?: string;
  cashierName?: string;
  duplicate?: boolean;
  requestId?: string | null;
}): Promise<void> {
  const {
    order,
    outlet,
    printer,
    deviceId,
    outletId,
    cashierName,
    duplicate,
    requestId,
  } = args;

  if (!isBillPrinterForOrder(printer, order.order_type)) {
    throw new Error(missingBillPrinterMessage(order.order_type));
  }

  const localOk = canPrintOnLocalStation(printer, deviceId);

  if (localOk) {
    try {
      await printBill(order, outlet, printer, { cashierName, duplicate, requestId });
      return;
    } catch (error) {
      const linked = linkedStationIds(printer);
      if (!linked.length || !deviceId) throw error;
      const others = linked.filter((id) => id !== String(deviceId));
      if (!others.length) throw error;
      const localMsg =
        error instanceof PrintBridgeError || error instanceof Error
          ? error.message
          : 'Local bill print failed';
      silentFailLocalJob({
        requestId,
        type: 'bill',
        outletId,
        deviceId,
        message: localMsg,
      });
      try {
        await relayBillToOtherStations({
          orderId: order.id,
          printerId: printer?.id,
          excludeDeviceIds: [String(deviceId)],
          outletId,
          duplicate,
        });
        return;
      } catch (relayErr) {
        const relayMsg =
          relayErr instanceof Error ? relayErr.message : 'Relay failed';
        throw new Error(`${localMsg}. Failover: ${relayMsg}`);
      }
    }
  }

  await relayBillToOtherStations({
    orderId: order.id,
    printerId: printer?.id,
    excludeDeviceIds: deviceId ? [String(deviceId)] : [],
    outletId,
    duplicate,
  });
}

/**
 * Print a kitchen move slip on the KOT printers that own the moved lines.
 * Unassigned lines go to the default KOT printer so they are not dropped.
 * This station prints locally. A station-locked printer on another PC is skipped
 * with an error so the caller can warn without undoing the move.
 */
export async function printMoveSlipGroups(args: {
  kind: MoveSlipKind;
  fromTable: string;
  toTable: string;
  lines: MoveSlipLine[];
  groups: { printer: PrinterRecord; order_item_ids: string[] }[];
  fallbackPrinter?: PrinterRecord | null;
  allPrinters?: PrinterRecord[];
  deviceId?: string | null;
  billerName?: string;
  orderType?: string | null;
}): Promise<void> {
  const lines = args.lines.filter((line) => line.orderItemId);
  if (!lines.length) return;

  const byId = new Map(lines.map((line) => [String(line.orderItemId), line]));
  const assigned = new Set<string>();
  const jobs: { printer: PrinterRecord; lines: MoveSlipLine[] }[] = [];

  for (const group of args.groups || []) {
    if (!group?.printer || !isKotPrinterForOrder(group.printer, args.orderType)) continue;
    const subset = group.order_item_ids
      .map((id) => byId.get(String(id)))
      .filter((line): line is MoveSlipLine => Boolean(line));
    if (!subset.length) continue;
    subset.forEach((line) => assigned.add(String(line.orderItemId)));
    jobs.push({ printer: group.printer, lines: subset });
  }

  const leftover = lines.filter((line) => !assigned.has(String(line.orderItemId)));
  const fallback =
    args.fallbackPrinter && isKotPrinterForOrder(args.fallbackPrinter, args.orderType)
      ? args.fallbackPrinter
      : null;
  if (leftover.length && !fallback && jobs.length) {
    throw new Error(
      `Moved, but ${leftover.length} item(s) have no KOT printer. Set a default KOT printer.`,
    );
  }
  if (leftover.length && fallback) {
    const existing = jobs.find((job) => job.printer.id === fallback.id);
    if (existing) existing.lines.push(...leftover);
    else jobs.push({ printer: fallback, lines: leftover });
  } else if (!jobs.length && fallback) {
    jobs.push({ printer: fallback, lines });
  }

  if (!jobs.length) {
    throw new Error(missingKotPrinterMessage(args.orderType || 'dine_in'));
  }

  let printed = 0;
  for (const job of jobs) {
    if (!canPrintOnLocalStation(job.printer, args.deviceId)) {
      throw new Error(
        `Moved. Kitchen slip for "${job.printer.name}" must print from its linked billing station.`,
      );
    }
    await printMoveSlip({
      kind: args.kind,
      fromTable: args.fromTable,
      toTable: args.toTable,
      lines: job.lines,
      printer: job.printer,
      allPrinters: args.allPrinters,
      billerName: args.billerName,
      orderType: args.orderType,
    });
    printed += 1;
  }

  if (!printed) {
    throw new Error(missingKotPrinterMessage(args.orderType || 'dine_in'));
  }
}
