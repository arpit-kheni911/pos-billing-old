import type { OrderType } from '../services/order';
import type { PrinterDefaults, PrinterRecord, PrinterType } from '../services/printer';

export function isParcelOrderType(
  orderType?: OrderType | string | null,
): boolean {
  return orderType === 'takeaway';
}

export function isBillOnlyPrinterType(type?: PrinterType | string | null): boolean {
  return type === 'bill' || type === 'pickup-bill';
}

export function isKotMappingPrinterType(type?: PrinterType | string | null): boolean {
  return type === 'kot' || type === 'both' || type === 'kot-pickup';
}

/** Routing pool: dine-in KOT vs pickup KOT. Items may be assigned to multiple printers. */
export function kotItemPool(type?: PrinterType | string | null): 'kot' | 'kot-pickup' | null {
  if (type === 'kot' || type === 'both') return 'kot';
  if (type === 'kot-pickup') return 'kot-pickup';
  return null;
}

/** Printer types allowed for KOT on this order (never cross pickup ↔ dine-in). */
export function kotPrinterTypesForOrder(
  orderType?: OrderType | string | null,
): PrinterType[] {
  return isParcelOrderType(orderType) ? ['kot-pickup'] : ['kot', 'both'];
}

/** Printer types allowed for bill on this order. */
export function billPrinterTypesForOrder(
  orderType?: OrderType | string | null,
): PrinterType[] {
  return isParcelOrderType(orderType) ? ['pickup-bill'] : ['bill', 'both'];
}

export function isKotPrinterForOrder(
  printer: PrinterRecord | null | undefined,
  orderType?: OrderType | string | null,
): boolean {
  if (!printer?.printer_type) return false;
  return kotPrinterTypesForOrder(orderType).includes(printer.printer_type);
}

export function isBillPrinterForOrder(
  printer: PrinterRecord | null | undefined,
  orderType?: OrderType | string | null,
): boolean {
  if (!printer?.printer_type) return false;
  return billPrinterTypesForOrder(orderType).includes(printer.printer_type);
}

export function missingKotPrinterMessage(
  orderType?: OrderType | string | null,
): string {
  return isParcelOrderType(orderType)
    ? 'No KOT Pickup printer configured. Open Operations → Printer Config, add type KOT Pickup and set as default.'
    : 'No KOT printer configured. Open Operations → Printer Config, add type KOT (or Bill + KOT) and set as default KOT.';
}

export function missingBillPrinterMessage(
  orderType?: OrderType | string | null,
): string {
  return isParcelOrderType(orderType)
    ? 'No Pickup Bill printer configured. Open Operations → Printer Config, add type Pickup Bill and set as default.'
    : 'No bill printer configured. Open Operations → Printer Config, add type Bill (or Bill + KOT) and set as default Bill.';
}

export function resolveKotDefaultPrinter(
  defaults: PrinterDefaults | undefined | null,
  orderType?: OrderType | string | null,
): PrinterRecord | null {
  if (isParcelOrderType(orderType)) {
    const p = defaults?.kot_pickup ?? null;
    return isKotPrinterForOrder(p, orderType) ? p : null;
  }
  const p = defaults?.kot ?? null;
  return isKotPrinterForOrder(p, orderType) ? p : null;
}

export function resolveBillDefaultPrinter(
  defaults: PrinterDefaults | undefined | null,
  orderType?: OrderType | string | null,
): PrinterRecord | null {
  if (isParcelOrderType(orderType)) {
    const p = defaults?.pickup_bill ?? null;
    return isBillPrinterForOrder(p, orderType) ? p : null;
  }
  const p = defaults?.bill ?? null;
  return isBillPrinterForOrder(p, orderType) ? p : null;
}

export function printerTypeLabel(type?: PrinterType | string | null): string {
  switch (type) {
    case 'kot':
      return 'KOT';
    case 'bill':
      return 'Bill';
    case 'both':
      return 'Bill + KOT';
    case 'kot-pickup':
      return 'KOT Pickup';
    case 'pickup-bill':
      return 'Pickup Bill';
    default:
      return String(type || 'Printer');
  }
}
