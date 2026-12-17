import type { OrderRecord, OrderItemRecord } from '../services/order';
import type { PrinterRecord } from '../services/printer';
import {
  isDesktopNativePrint,
  printBridgeService,
  PrintBridgeError,
} from '../services/printBridge';
import {
  charsPerLine,
  EscPosWriter,
  formatPrintDateTime,
  itemDisplayName,
  kotColumnWidths,
  billColumnWidths,
  padBillColumns,
  padKotColumns,
  centerPad,
  wrapText,
  specialNoteText,
  uint8ToBase64,
  type PaperWidth,
} from './escpos';
import { buildBridgePrintPayload } from './printerDevice';
import { formatGstRate, splitGst } from './gst';
import {
  isKotPrinterForOrder,
  missingKotPrinterMessage,
} from './printerRouting';
import {
  canvasToEscPosRaster,
  ensureBillFontsReady,
  renderReceiptLinesToCanvas,
  type RasterReceiptLine,
  type RasterTextSize,
} from './billRaster';
import { PICKUP_LABEL } from './orderLabels';

export interface PrintOutlet {
  name?: string;
  code?: string;
  address?: string | null;
  phone?: string | null;
  phones?: string[];
  manager_phone?: string | null;
  owner_mobile?: string | null;
  direct_number?: string | null;
  gst_no?: string | null;
  fssai_lic_no?: string | null;
  tin_no?: string | null;
}

export interface PrintKotOptions {
  billerName?: string;
  /** Label for the user who punched the KOT (Biller for local, Captain for captain app). */
  operatorLabel?: 'Biller' | 'Captain';
  duplicate?: boolean;
  /** Active outlet printers — used to find a network KOT printer when default is Browser. */
  allPrinters?: PrinterRecord[];
  /**
   * Order type for printer pool: takeaway → kot-pickup only;
   * otherwise → kot / both. Never cross pools.
   */
  orderType?: string | null;
  /** Backend print_jobs.request_id — desktop engine skips a second print of the same request. */
  requestId?: string | null;
}

export interface PrintBillOptions {
  cashierName?: string;
  /** Reprint from Orders / Live list — print "Duplicate" at the top. */
  duplicate?: boolean;
  /** Backend print_jobs.request_id — desktop engine skips a second print of the same request. */
  requestId?: string | null;
}

const money = (n: number | string) => Number(n || 0).toFixed(2);

const ORDER_TYPE_LABEL: Record<string, string> = {
  dine_in: 'Dine In',
  delivery: 'Delivery',
  takeaway: PICKUP_LABEL,
};

const RECEIPT_STYLES = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: Arial, Helvetica, sans-serif;
    color: #000;
    width: 280px;
    padding: 8px 10px;
    font-size: 12px;
    line-height: 1.3;
  }
  .center { text-align: center; }
  .right { text-align: right; }
  .bold { font-weight: 700; }
  .lg { font-size: 14px; }
  .xl { font-size: 15px; }
  .sm { font-size: 11px; }
  .row { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; }
  .row-top { align-items: flex-start; }
  hr { border: none; border-top: 1px solid #000; margin: 5px 0; }
  hr.thick { border-top-width: 2px; }
  hr.dashed { border-top-style: dashed; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; table-layout: fixed; }
  th, td {
    text-align: left;
    padding: 2px 2px;
    vertical-align: top;
    word-wrap: break-word;
    font-weight: 400;
  }
  th.item, td.item { width: 42%; text-align: left; padding-right: 4px; }
  th.note, td.note {
    width: 42%;
    text-align: center !important;
    vertical-align: top;
    padding-left: 4px;
    padding-right: 4px;
    white-space: normal;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  th.qty, td.qty {
    width: 14%;
    text-align: center !important;
    vertical-align: middle;
  }
  th.price, td.price { width: 22%; text-align: right; }
  th.amt, td.amt { width: 22%; text-align: right; }
  td.item-name { font-weight: 700; text-align: left; }
  td.qty-val { font-weight: 700; text-align: center !important; }
  th.qty { font-weight: 700; }
  .mod { font-size: 10px; font-style: italic; padding-left: 4px; }
  .customer-box {
    border: 1px solid #000;
    padding: 3px 5px;
    margin: 4px 0;
    font-size: 11px;
    text-align: left;
  }
  .kot-order-type,
  .kot-table-no {
    font-weight: 800;
    font-size: 12px;
    color: #000;
  }
  .muted { color: #333; }

  /* Thermal bill preview — mirrors canvas Helvetica (raster is source of truth) */
  .thermal-bill {
    font-family: Helvetica, Arial, "Nimbus Sans", "Noto Sans Gujarati", "Gujarati Sangam MN", "Nirmala UI", sans-serif !important;
    font-size: 12px;
    line-height: 1.12;
    color: #000;
    white-space: pre-wrap;
    margin: 0 auto;
  }
  .thermal-bill .tb-line {
    font-family: inherit !important;
    white-space: pre-wrap;
    margin: 0;
    padding: 0;
    font-weight: 400;
  }
  .thermal-bill .tb-center { text-align: center; white-space: pre-wrap; }
  .thermal-bill .tb-bold,
  .thermal-bill .tb-bold b,
  .thermal-bill b { font-weight: 700; }
  .thermal-bill .tb-tall {
    font-size: 17px;
    font-weight: 700;
    line-height: 1.15;
  }
  .thermal-bill .tb-small { font-size: 10px; letter-spacing: 0.04em; }
  .thermal-bill .tb-subtitle { letter-spacing: 0.04em; }
  .thermal-bill .tb-track { letter-spacing: 0.04em; }
  .thermal-bill .tb-rule {
    border: none;
    border-top: 1px solid #000;
    height: 0;
    margin: 4px 0;
    white-space: normal;
  }
  .thermal-bill .tb-rule-thick { border-top-width: 2px; }
  .thermal-bill .tb-dots {
    text-align: center;
    font-weight: 700;
    letter-spacing: 2px;
    color: #000;
    margin: 2px 0;
  }

  @media print { body { width: auto; } }
`;

function paperWidth(printer?: PrinterRecord | null): PaperWidth {
  const w = printer?.connection_config?.paper_width;
  return w === 58 ? 58 : 80;
}

function shouldUseBridge(printer?: PrinterRecord | null): boolean {
  if (!printer || printer.direct_print === false) return false;
  if (printer.connection_type === 'browser') return false;
  const cfg = printer.connection_config;
  return Boolean(
    cfg?.device_id ||
      cfg?.queue ||
      (cfg?.host?.trim() && cfg.port !== 631),
  );
}

function resolveBridgePrinter(printer?: PrinterRecord | null): PrinterRecord | null {
  if (!printer || !shouldUseBridge(printer)) return null;
  return printer;
}

/** Pick a bridge KOT printer only within the order's printer pool (pickup vs normal). */
export function resolveKotBridgePrinter(
  preferred?: PrinterRecord | null,
  allPrinters: PrinterRecord[] = [],
  orderType?: string | null,
): PrinterRecord {
  const preferredOk =
    preferred &&
    isKotPrinterForOrder(preferred, orderType) &&
    shouldUseBridge(preferred)
      ? preferred
      : null;
  if (preferredOk) return preferredOk;

  const bridgeKot = allPrinters.find(
    (p) =>
      p.is_active &&
      isKotPrinterForOrder(p, orderType) &&
      shouldUseBridge(p),
  );
  if (bridgeKot) return bridgeKot;

  throw new PrintBridgeError(buildKotSetupMessage(preferred, orderType), false);
}

function buildKotSetupMessage(
  printer?: PrinterRecord | null,
  orderType?: string | null,
): string {
  const inPool = printer ? isKotPrinterForOrder(printer, orderType) : false;
  if (!printer || !inPool) {
    return `${missingKotPrinterMessage(orderType)} Run on this PC: cd pos-print-bridge && npm start`;
  }
  if (!shouldUseBridge(printer)) {
    return (
      `Printer "${printer.name}" has no system device selected. Edit it → pick a printer from ` +
      '“Connected printer” dropdown → Save. Ensure pos-print-bridge is running on this PC.'
    );
  }
  return 'Start pos-print-bridge on this billing PC: cd pos-print-bridge && npm start';
}

async function assertBridgeOnline(): Promise<void> {
  await printBridgeService.status();
}

async function dispatchPrint(
  printer: PrinterRecord | null | undefined,
  title: string,
  htmlBody: string,
  escpos: Uint8Array,
  options?: { silent?: boolean; requestId?: string | null },
): Promise<void> {
  const requestId = options?.requestId || undefined;
  const bridgePrinter = resolveBridgePrinter(printer);
  if (bridgePrinter) {
    if (!isDesktopNativePrint()) await assertBridgeOnline();
    await printBridgeService.print({
      ...buildBridgePrintPayload(bridgePrinter, uint8ToBase64(escpos)),
      request_id: requestId,
      title,
    });
    return;
  }

  if (options?.silent) {
    throw new PrintBridgeError(buildKotSetupMessage(printer), false);
  }

  if (isDesktopNativePrint()) {
    await printBridgeService.printHtml({
      html: buildPrintDocument(title, htmlBody, printer),
      device_name: printer?.connection_config?.queue || undefined,
      request_id: requestId,
      title,
    });
    return;
  }

  openAndPrint(title, htmlBody, printer);
}

function openAndPrint(title: string, bodyHtml: string, printer?: PrinterRecord | null) {
  const win = window.open('', '_blank', 'width=380,height=640');
  if (!win) return;
  win.document.write(buildPrintDocument(title, bodyHtml, printer));
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
    win.close();
  }, 250);
}

function buildPrintDocument(
  title: string,
  bodyHtml: string,
  printer?: PrinterRecord | null,
): string {
  const width = printer?.connection_config?.paper_width || 80;
  const settings = printer?.print_settings || {};
  const itemFont = Number(settings.item_font_size || 12);
  const mainWidth = Number(settings.main_width || (width === 58 ? 220 : 280));
  const margins = [
    Number(settings.margin_top || 0),
    Number(settings.margin_right || 0),
    Number(settings.margin_bottom || 0),
    Number(settings.margin_left || 0),
  ];
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>${RECEIPT_STYLES}
      body {
        font-family: Helvetica, Arial, sans-serif !important;
        width: ${mainWidth}px;
        padding: ${margins[0]}px ${margins[1]}px ${margins[2]}px ${margins[3]}px;
      }
      /* Bill preview mirrors canvas Helvetica (raster print is source of truth) */
      .thermal-bill, .thermal-bill * {
        font-family: Helvetica, Arial, "Nimbus Sans", "Noto Sans Gujarati", "Gujarati Sangam MN", "Nirmala UI", sans-serif !important;
        font-size: ${Math.max(11, Math.min(13, itemFont))}px !important;
        line-height: 1.12 !important;
      }
      table, th, td { font-family: Helvetica, Arial, sans-serif !important; }
      table { font-size: ${itemFont}px; }
      @media print { @page { size: ${width}mm auto; margin: 2mm; } }
    </style></head><body>${bodyHtml}</body></html>`;
}

function uniquePhones(...values: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const s = String(v || '').trim();
    if (!s) continue;
    const key = s.replace(/\s+/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

interface BillBranding {
  name: string;
  address: string;
  phoneLine: string;
  gstNo: string;
  fssaiNo: string;
  footer: string;
}

function resolveBillBranding(
  outlet: PrintOutlet,
  printer?: PrinterRecord | null,
): BillBranding {
  const s = printer?.print_settings || {};
  const phones = uniquePhones(
    typeof s.phone === 'string' ? s.phone : undefined,
    typeof s.phone_line === 'string' ? s.phone_line : undefined,
    outlet.phone,
    ...(outlet.phones || []),
    outlet.manager_phone,
    outlet.owner_mobile,
    outlet.direct_number,
  );
  const phoneLine = phones.length ? `Mo. ${phones.join(' | ')}` : '';
  return {
    name: String(s.restaurant_name || outlet.name || 'Outlet').trim(),
    address: String(
      (typeof s.address === 'string' && s.address) || outlet.address || '',
    ).trim(),
    phoneLine,
    gstNo: String(
      (typeof s.gst_no === 'string' && s.gst_no) ||
        outlet.gst_no ||
        outlet.tin_no ||
        '',
    ).trim(),
    fssaiNo: String(
      (typeof s.fssai_lic_no === 'string' && s.fssai_lic_no) ||
        outlet.fssai_lic_no ||
        '',
    ).trim(),
    footer: String(s.customer_message || s.footer_text || '').trim(),
  };
}

function billDateParts(
  order: OrderRecord,
  printer?: PrinterRecord | null,
): { dateStr: string; timeStr: string } {
  const settings = printer?.print_settings || {};
  const dt = order.created_at ? new Date(order.created_at) : new Date();
  const full = formatPrintDateTime(
    dt,
    String(settings.date_format || 'DD/MM/YY'),
    (settings.time_format as '12h' | '24h') || '24h',
  );
  const space = full.lastIndexOf(' ');
  if (space <= 0) return { dateStr: full, timeStr: '' };
  return { dateStr: full.slice(0, space), timeStr: full.slice(space + 1) };
}

function orderTypeRightLabel(order: OrderRecord): string {
  if (order.order_type === 'dine_in') {
    const table = order.table?.table_no || order.temp_table_label;
    return table ? `Dine In: ${table}` : 'Dine In';
  }
  return ORDER_TYPE_LABEL[order.order_type] || order.order_type;
}

function unitPrice(oi: OrderItemRecord): number {
  const qty = Number(oi.quantity) || 0;
  if (qty > 0) return Number(oi.line_total) / qty;
  return Number(oi.unit_price) + Number(oi.addons_total || 0);
}

/** Stable key so the same dish from multiple KOTs merges on the bill. */
function billItemMergeKey(oi: OrderItemRecord): string {
  const mods = [...(oi.modifiers || [])]
    .map(
      (m) =>
        `${m.addon_item_id || m.name}:${m.quantity}:${Number(m.price) || 0}`,
    )
    .sort()
    .join('|');
  // Ignore kitchen / cancel notes — bill print never shows them, and same
  // dishes with different notes should still merge into one line.
  return [
    oi.item_id || oi.name || '',
    oi.variant_id || oi.variant_name || '',
    Number(oi.unit_price) || 0,
    Number(oi.addons_total) || 0,
    mods,
  ].join('::');
}

/**
 * Combine identical lines across KOTs into one row with summed qty / amount.
 * Bill print only — does not change order data in the DB.
 */
function combineBillItems(items: OrderItemRecord[]): OrderItemRecord[] {
  const map = new Map<string, OrderItemRecord>();
  for (const oi of items) {
    if (oi.status === 'cancelled') continue;
    const key = billItemMergeKey(oi);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        ...oi,
        quantity: Number(oi.quantity) || 0,
        line_total: Number(oi.line_total) || 0,
        modifiers: oi.modifiers ? [...oi.modifiers] : oi.modifiers,
      });
      continue;
    }
    existing.quantity =
      (Number(existing.quantity) || 0) + (Number(oi.quantity) || 0);
    existing.line_total =
      (Number(existing.line_total) || 0) + (Number(oi.line_total) || 0);
  }
  return [...map.values()];
}

function settingOn(
  settings: Record<string, unknown> | undefined,
  key: string,
  defaultOn = true,
): boolean {
  const v = settings?.[key];
  if (v === false || v === 'false' || v === 0 || v === '0') return false;
  if (v === true || v === 'true' || v === 1 || v === '1') return true;
  return defaultOn;
}

/**
 * Fill tax_amount from effective tax_percent when amount is missing.
 * Does not invent a default GST — 0 tax is valid (item-wise No GST).
 */
function orderWithPrintTax(order: OrderRecord): OrderRecord {
  const subtotal = Number(order.subtotal) || 0;
  const discount = Number(order.discount_amount) || 0;
  const taxable = Math.max(0, round2Money(subtotal - discount));
  const taxPercent = Number(order.tax_percent) || 0;
  let taxAmount = Number(order.tax_amount) || 0;

  if (taxAmount <= 0 && taxPercent > 0 && taxable > 0) {
    taxAmount = round2Money((taxable * taxPercent) / 100);
  }

  if (taxAmount === Number(order.tax_amount)) {
    return order;
  }

  const delivery = Number(order.delivery_charge) || 0;
  const service = Number(order.service_charge) || 0;
  const beforeRound = round2Money(taxable + taxAmount + delivery + service);
  const roundOff = round2Money(Math.round(beforeRound) - beforeRound);
  const total = round2Money(beforeRound + roundOff);

  return {
    ...order,
    tax_amount: taxAmount,
    round_off: Number(order.round_off) || roundOff,
    total: Number(order.total) > 0 ? Number(order.total) : total,
  };
}

function round2Money(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Round off for bill print — use stored value, or derive from totals
 * so Petpooja-style "Round off" always appears above Grand Total when needed.
 */
function resolveBillRoundOff(order: OrderRecord): number {
  const stored = Number(order.round_off);
  if (Number.isFinite(stored) && Math.abs(stored) >= 0.005) {
    return round2Money(stored);
  }

  const subtotal = Number(order.subtotal) || 0;
  const discount = Number(order.discount_amount) || 0;
  const tax = Number(order.tax_amount) || 0;
  const delivery = Number(order.delivery_charge) || 0;
  const service = Number(order.service_charge) || 0;
  const before = round2Money(
    Math.max(0, subtotal - discount) + tax + delivery + service,
  );
  const total = Number(order.total) || 0;
  if (total > 0) {
    const derived = round2Money(total - before);
    if (Math.abs(derived) >= 0.005 && Math.abs(derived) < 1) {
      return derived;
    }
  }
  const classic = round2Money(Math.round(before) - before);
  return Math.abs(classic) >= 0.005 ? classic : 0;
}

function formatRoundOffAmount(roundOff: number): string {
  const abs = money(Math.abs(roundOff));
  if (roundOff > 0) return `+${abs}`;
  if (roundOff < 0) return `-${abs}`;
  return abs;
}

function taxSplit(order: OrderRecord): { label: string; amount: number }[] {
  const taxAmt = Number(order.tax_amount) || 0;
  if (taxAmt <= 0) return [];
  const pct = Number(order.tax_percent) || 0;
  const gst = splitGst(pct, taxAmt);
  const half = formatGstRate(pct > 0 ? pct / 2 : 0);
  return [
    { label: pct > 0 ? `CGST ${half}%` : 'CGST', amount: gst.cgstAmount },
    { label: pct > 0 ? `SGST ${half}%` : 'SGST', amount: gst.sgstAmount },
  ];
}

/** Hide walk-in synthetic phones (`NAME:…`) from print / display. */
function customerDisplayPhone(phone?: string | null): string {
  const value = String(phone || '').trim();
  if (!value || value.startsWith('NAME:')) return '';
  return value;
}

function customerDisplayName(name?: string | null): string {
  return String(name || '').trim();
}

function customerLine(order: OrderRecord): string {
  const name = customerDisplayName(order.customer?.name);
  const phone = customerDisplayPhone(order.customer?.phone);
  if (!name && !phone) return '';
  if (name && phone) return `Name: ${name} (M: ${phone})`;
  if (name) return `Name: ${name}`;
  return `M: ${phone}`;
}

/** Bill token line: live KOT numbers joined, e.g. "51,78,89". */
function billTokenNumbers(order: OrderRecord): string {
  const numbers = (order.kots || [])
    .filter((kot) => kot.status !== 'cancelled')
    .map((kot) => Number(kot.kot_no))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  if (numbers.length) return numbers.join(',');
  // Fallback for orders without KOT numbers yet
  return String(order.order_no ?? '');
}

function parcelCustomerLines(order: OrderRecord): string[] {
  if (order.order_type !== 'takeaway') return [];
  const name = customerDisplayName(order.customer?.name);
  const phone = customerDisplayPhone(order.customer?.phone);
  const lines: string[] = [];
  if (name) lines.push(`Customer: ${name}`);
  if (phone) lines.push(`Mobile: ${phone}`);
  return lines;
}

/** Title Case for labels (Item, Special Note, Qty.) — each word capitalized. */
function toCamelCaseLabel(value: string): string {
  return String(value ?? '')
    .trim()
    .split(/(\s+)/)
    .map((part) => {
      if (!part || /^\s+$/.test(part)) return part;
      const m = part.match(/^([A-Za-z]+)(.*)$/);
      if (!m) return part;
      return m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() + m[2];
    })
    .join('');
}

const KOT_COL_HEADERS = {
  item: toCamelCaseLabel('Item'),
  note: toCamelCaseLabel('Special Note'),
  qty: toCamelCaseLabel('Qty.'),
} as const;

/** Skip printer header_text when it just repeats the shop name. */
function billExtraHeader(
  headerText: unknown,
  shopName: string,
): string {
  const raw = String(headerText || '').trim();
  if (!raw) return '';
  if (raw.toUpperCase() === shopName.trim().toUpperCase()) return '';
  return raw;
}

function itemModifierLines(
  oi: OrderItemRecord,
  printer?: PrinterRecord | null,
  options?: { includeSpecialNotes?: boolean },
): string[] {
  const settings = printer?.print_settings || {};
  const lines: string[] = [];
  if (settings.show_addons_separate !== false) {
    for (const m of oi.modifiers || []) {
      const price =
        settings.show_addon_price !== false
          ? ` - ${m.quantity || 1}x${money(m.price)} = ${money(
              Number(m.price || 0) * Number(m.quantity || 1),
            )}`
          : '';
      lines.push(`${m.name}${price}`);
    }
  }
  // Bills never print KOT / cancel / special notes — kitchen notes stay on KOT only.
  const includeNotes = options?.includeSpecialNotes !== false;
  if (
    includeNotes &&
    settings.show_special_notes !== false &&
    oi.notes?.trim()
  ) {
    lines.push(oi.notes.trim());
  }
  return lines;
}

export interface KotForPrint {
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
}

function kotMeta(
  kot: KotForPrint,
  order: OrderRecord,
  printer?: PrinterRecord | null,
  options?: PrintKotOptions,
) {
  const settings = printer?.print_settings || {};
  const dt = new Date();
  const dateTime = formatPrintDateTime(
    dt,
    String(settings.date_format || 'DD/MM/YY'),
    (settings.time_format as '12h' | '24h') || '24h',
  );
  // Printed KOT number must be the outlet KOT number, not its order sequence.
  // Fall back only for legacy records created before kot_no was stored.
  const kotNumber = kot.kot_no ?? kot.seq_in_order;
  const orderType = ORDER_TYPE_LABEL[order.order_type] || order.order_type;
  const tableNo = order.table?.table_no || order.temp_table_label;
  const showBiller = settings.show_captain_name !== false;
  const biller =
    options?.billerName ||
    [order.captain?.first_name, order.captain?.last_name].filter(Boolean).join(' ') ||
    'biller';
  const operatorLabel = options?.operatorLabel || 'Biller';

  return {
    settings,
    dt,
    dateTime,
    kotNumber,
    orderType,
    tableNo,
    showBiller,
    biller,
    operatorLabel,
  };
}

function buildKotHtml(
  kot: KotForPrint,
  order: OrderRecord,
  printer?: PrinterRecord | null,
  options?: PrintKotOptions,
): string {
  const {
    dateTime,
    kotNumber,
    orderType,
    tableNo,
    showBiller,
    biller,
    operatorLabel,
  } = kotMeta(kot, order, printer, options);
  const kotNote = kot.notes?.trim();

  const rows = (kot.items || [])
    .map((it) => {
      const name = itemDisplayName(it.name, it.variant_name);
      const note = specialNoteText(it.notes, it.addons_text);
      return `<tr>
        <td class="item item-name">${name}</td>
        <td class="note">${note}</td>
        <td class="qty qty-val">${it.quantity}</td>
      </tr>`;
    })
    .join('');

  const customerDetails = parcelCustomerLines(order);

  return `
    <div class="center sm">
      ${options?.duplicate ? '<div>Duplicate</div>' : ''}
      <div>${dateTime}</div>
      <div>KOT - ${kotNumber}</div>
      <div class="kot-order-type">${orderType}</div>
      ${tableNo ? `<div class="kot-table-no">Table No: ${tableNo}</div>` : ''}
    </div>
    <hr />
    ${customerDetails.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}
    ${showBiller ? `<div>${operatorLabel}: ${escapeHtml(biller)}</div>` : ''}
    ${customerDetails.length > 0 || showBiller ? '<hr />' : ''}
    <table>
      <thead>
        <tr>
          <th class="item">${KOT_COL_HEADERS.item}</th>
          <th class="note">${KOT_COL_HEADERS.note}</th>
          <th class="qty">${KOT_COL_HEADERS.qty}</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${
      kotNote
        ? `<hr /><div><strong>Note: ${escapeHtml(kotNote)}</strong></div>`
        : ''
    }`;
}

function buildKotEscPos(
  kot: KotForPrint,
  order: OrderRecord,
  printer?: PrinterRecord | null,
  options?: PrintKotOptions,
): Uint8Array {
  const pw = paperWidth(printer);
  const fullWidth = charsPerLine(pw);
  // Left/right gutter so text is not flush to the paper edge.
  const sideMargin = pw === 58 ? 1 : 2;
  const lineWidth = Math.max(24, fullWidth - sideMargin * 2);
  const [itemW, noteW, qtyW] = kotColumnWidths(lineWidth);
  const {
    settings,
    dateTime,
    kotNumber,
    orderType,
    tableNo,
    showBiller,
    biller,
    operatorLabel,
  } = kotMeta(kot, order, printer, options);

  const margin = ' '.repeat(sideMargin);
  const w = new EscPosWriter().init();
  const writeContentLine = (text: string) => {
    w.text(margin).text(text).line();
  };

  const customerDetails = parcelCustomerLines(order);

  w.align('center');
  if (options?.duplicate) w.line('Duplicate');
  w.line(dateTime);
  w.line(`KOT - ${kotNumber}`);
  // Dark bold + normal/small size (not double-height)
  w.bold(true);
  w.line(orderType);
  if (tableNo) w.line(`Table No: ${tableNo}`);
  w.bold(false);

  w.align('left');
  writeContentLine('-'.repeat(lineWidth));

  for (const detail of customerDetails) {
    for (const wrappedLine of wrapText(detail, lineWidth)) {
      writeContentLine(wrappedLine);
    }
  }
  if (showBiller) {
    writeContentLine(`${operatorLabel}: ${biller}`);
  }
  if (customerDetails.length > 0 || showBiller) {
    writeContentLine('-'.repeat(lineWidth));
  }

  // Header + rows use identical column widths.
  // Special Note wraps fully onto following lines (not truncated).
  writeContentLine(padKotColumns([KOT_COL_HEADERS.item, KOT_COL_HEADERS.note, KOT_COL_HEADERS.qty], [itemW, noteW, qtyW]));

  for (const it of kot.items || []) {
    const name = itemDisplayName(it.name, it.variant_name);
    const note = specialNoteText(it.notes, it.addons_text);
    const qty = String(it.quantity);
    const nameLines = wrapText(name, itemW);
    const noteLines = wrapText(note === '--' ? '--' : note, noteW);
    const rowCount = Math.max(nameLines.length, noteLines.length, 1);

    for (let i = 0; i < rowCount; i += 1) {
      const namePart = nameLines[i] || '';
      const notePart = noteLines[i] || '';
      const qtyPart = i === 0 ? qty : '';
      const namePad = Math.max(0, itemW - namePart.length);
      const noteCol = centerPad(notePart, noteW);
      const qtyCol = centerPad(qtyPart, qtyW);

      w.text(margin);
      if (namePart) {
        w.bold(true).text(namePart).bold(false);
      }
      w.text(`${' '.repeat(namePad)}${noteCol}`);
      if (qtyPart) {
        w.bold(true).text(qtyCol).bold(false);
      } else {
        w.text(qtyCol);
      }
      w.line();
    }
  }

  if (kot.notes?.trim()) {
    writeContentLine('-'.repeat(lineWidth));
    w.bold(settings.special_notes_bold !== false);
    for (const line of wrapText(`Note: ${kot.notes.trim()}`, lineWidth)) {
      writeContentLine(line);
    }
    w.bold(false);
  }

  if (settings.show_customer_notes !== false && order.notes?.trim()) {
    writeContentLine('-'.repeat(lineWidth));
    w.bold(settings.special_notes_bold !== false);
    writeContentLine(`Note: ${order.notes.trim()}`);
    w.bold(false);
  }

  if (settings.footer_text?.trim()) {
    writeContentLine('-'.repeat(lineWidth));
    w.align('center');
    w.bold(settings.show_footer_bold === true);
    w.line(settings.footer_text.trim());
    w.bold(false);
  }

  w.feed(4).cut();
  return w.toUint8Array();
}

function buildKotReceiptLines(
  kot: KotForPrint,
  order: OrderRecord,
  printer?: PrinterRecord | null,
  options?: PrintKotOptions,
): RasterReceiptLine[] {
  const pw = paperWidth(printer);
  const fullWidth = charsPerLine(pw);
  const sideMargin = pw === 58 ? 1 : 2;
  const lineWidth = Math.max(24, fullWidth - sideMargin * 2);
  const [itemW, noteW, qtyW] = kotColumnWidths(lineWidth);
  const {
    settings,
    dateTime,
    kotNumber,
    orderType,
    tableNo,
    showBiller,
    biller,
    operatorLabel,
  } = kotMeta(kot, order, printer, options);

  const lines: RasterReceiptLine[] = [];
  const C = (
    text: string,
    opts?: {
      bold?: boolean;
      lightBold?: boolean;
      regular?: boolean;
      size?: RasterTextSize;
    },
  ) => {
    lines.push({
      kind: 'text',
      text,
      align: 'center',
      bold: opts?.bold,
      lightBold: opts?.lightBold,
      regular: opts?.regular,
      size: opts?.size,
    });
  };
  const L = (
    text: string,
    opts?: {
      bold?: boolean;
      lightBold?: boolean;
      regular?: boolean;
      size?: RasterTextSize;
    },
  ) => {
    lines.push({
      kind: 'text',
      text,
      align: 'left',
      bold: opts?.bold,
      lightBold: opts?.lightBold,
      regular: opts?.regular,
      size: opts?.size,
    });
  };
  const sep = () => lines.push({ kind: 'sep' });
  const cols = (
    cells: {
      text: string;
      bold?: boolean;
      lightBold?: boolean;
      align?: 'left' | 'center' | 'right';
    }[],
  ) => {
    lines.push({
      kind: 'columns',
      widths: [itemW, noteW, qtyW],
      size: 'kotItem',
      cells,
    });
  };

  const customerDetails = parcelCustomerLines(order);

  if (options?.duplicate) C('Duplicate', { bold: true });
  // Date/time: 26px, weight 500 + letter-spacing
  C(dateTime, { size: 'kotItem', lightBold: true });
  // KOT - N: 26px, weight 500 + letter-spacing
  C(`KOT - ${kotNumber}`, { size: 'kotItem', lightBold: true });
  C(orderType, { bold: true, size: 'title' });
  if (tableNo) C(`Table No: ${tableNo}`, { bold: true, size: 'title' });
  sep();
  for (const detail of customerDetails) {
    // Same typography as Biller: 26px, weight 400 + letter-spacing.
    for (const wrappedLine of wrapText(detail, lineWidth)) {
      L(wrappedLine, { size: 'kotItem', regular: true });
    }
  }
  if (showBiller) {
    // Biller: 26px, weight 400 + letter-spacing
    L(`${operatorLabel}: ${biller}`, { size: 'kotItem', regular: true });
  }
  if (customerDetails.length > 0 || showBiller) {
    sep();
  }
  // Headers: 26px light bold 500 · Item name: 26px semibold 600
  cols([
    { text: KOT_COL_HEADERS.item, lightBold: true, align: 'left' },
    { text: KOT_COL_HEADERS.note, lightBold: true, align: 'center' },
    { text: KOT_COL_HEADERS.qty, lightBold: true, align: 'center' },
  ]);
  for (const it of kot.items || []) {
    const name = itemDisplayName(it.name, it.variant_name);
    const note = specialNoteText(it.notes, it.addons_text);
    const qty = String(it.quantity);
    const nameLines = wrapText(name, itemW);
    const noteLines = wrapText(note === '--' ? '--' : note, noteW);
    const rowCount = Math.max(nameLines.length, noteLines.length, 1);
    for (let i = 0; i < rowCount; i += 1) {
      cols([
        { text: nameLines[i] || '', bold: true, align: 'left' },
        { text: noteLines[i] || '', align: 'center' },
        { text: i === 0 ? qty : '', lightBold: true, align: 'center' },
      ]);
    }
  }
  if (kot.notes?.trim()) {
    sep();
    for (const line of wrapText(`Note: ${kot.notes.trim()}`, lineWidth)) {
      L(line, { bold: settings.special_notes_bold !== false });
    }
  }
  if (settings.show_customer_notes !== false && order.notes?.trim()) {
    sep();
    L(`Note: ${order.notes.trim()}`, {
      bold: settings.special_notes_bold !== false,
    });
  }
  if (settings.footer_text?.trim()) {
    sep();
    C(settings.footer_text.trim(), {
      bold: settings.show_footer_bold === true,
    });
  }
  return lines;
}

async function buildKotEscPosImage(
  kot: KotForPrint,
  order: OrderRecord,
  printer?: PrinterRecord | null,
  options?: PrintKotOptions,
): Promise<Uint8Array> {
  const lines = buildKotReceiptLines(kot, order, printer, options);
  await ensureBillFontsReady();
  const canvas = renderReceiptLinesToCanvas(lines, paperWidth(printer));
  return canvasToEscPosRaster(canvas);
}

/** Kitchen Order Ticket — canvas image via local bridge (PDF fonts). */
export async function printKot(
  kot: KotForPrint,
  order: OrderRecord,
  outlet: PrintOutlet = {},
  printer?: PrinterRecord | null,
  options?: PrintKotOptions,
): Promise<void> {
  void outlet;
  const target = resolveKotBridgePrinter(
    printer,
    options?.allPrinters ?? [],
    options?.orderType ?? order.order_type,
  );
  const html = buildKotHtml(kot, order, target, options);
  let escpos: Uint8Array;
  try {
    escpos = await buildKotEscPosImage(kot, order, target, options);
  } catch (err) {
    console.warn('[printKot] Image raster failed — text ESC/POS fallback', err);
    escpos = buildKotEscPos(kot, order, target, options);
  }
  await dispatchPrint(target, `KOT ${kot.kot_code}`, html, escpos, {
    silent: true,
    requestId: options?.requestId,
  });
}

export type MoveSlipKind = 'table' | 'kot' | 'items';

export interface MoveSlipLine {
  orderItemId: string;
  name: string;
  variantName?: string | null;
  notes?: string | null;
  quantity: number;
  kotNo?: string | number | null;
}

const MOVE_SLIP_TITLE: Record<MoveSlipKind, string> = {
  table: 'Table Transfer Status',
  kot: 'KOT Transfer Status',
  items: 'Item Transfer Status',
};

function moveSlipKotLabel(lines: MoveSlipLine[]): string {
  const kotNos = [
    ...new Set(
      lines
        .map((line) => (line.kotNo == null || line.kotNo === '' ? '' : String(line.kotNo)))
        .filter(Boolean),
    ),
  ];
  return kotNos.length ? kotNos.join(', ') : '';
}

/** Centered transfer note. Table/KOT slips omit item names. Item slips omit KOT numbers. */
function moveSlipBody(args: {
  kind: MoveSlipKind;
  fromTable: string;
  toTable: string;
  lines: MoveSlipLine[];
}): string[] {
  const from = `Table ${args.fromTable}`;
  const to = `Table ${args.toTable}`;
  const kotLabel = moveSlipKotLabel(args.lines);

  if (args.kind === 'items') {
    const names = args.lines.map((line) => itemDisplayName(line.name, line.variantName));
    return [from, 'Transferred To', to, ...names];
  }

  if (args.kind === 'kot') {
    return [kotLabel ? `KOT ${kotLabel}` : 'KOT', from, 'Transferred To', to];
  }

  return [from, 'Transferred To', to, ...(kotLabel ? [`KOT ${kotLabel}`] : [])];
}

function buildMoveSlipReceiptLines(args: {
  kind: MoveSlipKind;
  fromTable: string;
  toTable: string;
  lines: MoveSlipLine[];
}): RasterReceiptLine[] {
  const lines: RasterReceiptLine[] = [];
  const add = (text: string, bold = false) => {
    lines.push({
      kind: 'text',
      text,
      align: 'center',
      bold,
      size: 'title',
    });
  };

  add(MOVE_SLIP_TITLE[args.kind], true);
  lines.push({ kind: 'sep', thick: true });
  for (const text of moveSlipBody(args)) add(text, true);
  lines.push({ kind: 'sep', thick: true });
  return lines;
}

function buildMoveSlipEscPos(args: {
  kind: MoveSlipKind;
  fromTable: string;
  toTable: string;
  lines: MoveSlipLine[];
  printer?: PrinterRecord | null;
}): Uint8Array {
  const pw = paperWidth(args.printer);
  const lineWidth = Math.max(16, Math.floor(charsPerLine(pw) / 2));
  const w = new EscPosWriter().init().textSize(0x11);
  const write = (text: string) => {
    w.bold(true);
    for (const wrapped of wrapText(text, lineWidth)) w.line(wrapped);
    w.bold(false);
  };

  w.align('center');
  write(MOVE_SLIP_TITLE[args.kind]);
  w.line('='.repeat(lineWidth));
  for (const text of moveSlipBody(args)) write(text);
  w.line('='.repeat(lineWidth));
  w.textSize(0x00).feed(4).cut();
  return w.toUint8Array();
}

function buildMoveSlipHtml(args: {
  kind: MoveSlipKind;
  fromTable: string;
  toTable: string;
  lines: MoveSlipLine[];
}): string {
  const body = moveSlipBody(args)
    .map(
      (text) =>
        `<div class="center" style="font-size:18px;font-weight:700;">${escapeHtml(text)}</div>`,
    )
    .join('');
  return `
    <div class="center" style="font-size:20px;font-weight:800;">${escapeHtml(MOVE_SLIP_TITLE[args.kind])}</div>
    <hr class="thick" />
    ${body}
    <hr class="thick" />
  `;
}

async function buildMoveSlipEscPosImage(args: {
  kind: MoveSlipKind;
  fromTable: string;
  toTable: string;
  lines: MoveSlipLine[];
  printer?: PrinterRecord | null;
  billerName?: string;
}): Promise<Uint8Array> {
  const lines = buildMoveSlipReceiptLines(args);
  await ensureBillFontsReady();
  const canvas = renderReceiptLinesToCanvas(lines, paperWidth(args.printer));
  return canvasToEscPosRaster(canvas);
}

/** Kitchen slip for a table, KOT, or item move. Prints only the lines that moved. */
export async function printMoveSlip(args: {
  kind: MoveSlipKind;
  fromTable: string;
  toTable: string;
  lines: MoveSlipLine[];
  printer?: PrinterRecord | null;
  allPrinters?: PrinterRecord[];
  billerName?: string;
  orderType?: string | null;
}): Promise<void> {
  if (!args.lines.length) return;
  const target = resolveKotBridgePrinter(
    args.printer,
    args.allPrinters ?? [],
    args.orderType ?? 'dine_in',
  );
  const html = buildMoveSlipHtml(args);
  let escpos: Uint8Array;
  try {
    escpos = await buildMoveSlipEscPosImage({ ...args, printer: target });
  } catch (err) {
    console.warn('[printMoveSlip] Image raster failed — text ESC/POS fallback', err);
    escpos = buildMoveSlipEscPos({ ...args, printer: target });
  }
  await dispatchPrint(target, MOVE_SLIP_TITLE[args.kind], html, escpos, { silent: true });
}

function billCashierName(
  order: OrderRecord,
  options?: PrintBillOptions,
): string {
  if (options?.cashierName?.trim()) return options.cashierName.trim();
  const captain = [order.captain?.first_name, order.captain?.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
  return captain || 'Cashier';
}

/**
 * Shared bill layout for canvas image print, text ESC/POS fallback, and HTML preview.
 */
type BillReceiptLine = RasterReceiptLine;

function buildBillReceiptLines(
  orderInput: OrderRecord,
  outlet: PrintOutlet,
  printer?: PrinterRecord | null,
  options?: PrintBillOptions,
): { lines: BillReceiptLine[]; lineWidth: number; sideMargin: number } {
  const order = orderWithPrintTax(orderInput);
  const pw = paperWidth(printer);
  const fullWidth = charsPerLine(pw);
  const sideMargin = 0;
  const lineWidth = Math.max(24, fullWidth - sideMargin * 2);
  const [itemW, qtyW, priceW, amountW] = billColumnWidths(lineWidth);
  const settings = printer?.print_settings || {};
  const branding = resolveBillBranding(outlet, printer);
  const { dateStr, timeStr } = billDateParts(order, printer);
  const cashier = billCashierName(order, options);
  const typeRight = orderTypeRightLabel(order);
  const cust = customerLine(order);
  const items = combineBillItems(order.items || []);
  const totalQty = items.reduce((sum, oi) => sum + Number(oi.quantity || 0), 0);
  const taxes = taxSplit(order);
  const paid = order.payment_status === 'paid';
  const serviceCharge = Number(order.service_charge) || 0;
  const extraHeader = billExtraHeader(settings.header_text, branding.name);
  const lines: BillReceiptLine[] = [];

  const L = (
    text: string,
    opts?: { bold?: boolean; size?: RasterTextSize; font?: 'a' | 'b' },
  ) => {
    lines.push({
      kind: 'text',
      text,
      align: 'left',
      bold: opts?.bold,
      size: opts?.size,
      font: opts?.font,
    });
  };
  const C = (
    text: string,
    opts?: { bold?: boolean; size?: RasterTextSize; font?: 'a' | 'b' },
  ) => {
    lines.push({
      kind: 'text',
      text,
      align: 'center',
      bold: opts?.bold,
      size: opts?.size,
      font: opts?.font,
    });
  };
  const sep = (thick = false) => lines.push({ kind: 'sep', thick });
  const pair = (
    left: string,
    right: string,
    opts?: {
      leftBold?: boolean;
      rightBold?: boolean;
      rightLabel?: string;
      rightLabelBold?: boolean;
      size?: RasterTextSize;
      font?: 'a' | 'b';
      layout?: 'spread' | 'totals' | 'totalsSplit';
    },
  ) => {
    lines.push({
      kind: 'pair',
      left,
      right,
      rightLabel: opts?.rightLabel,
      leftBold: opts?.leftBold,
      rightBold: opts?.rightBold,
      rightLabelBold: opts?.rightLabelBold,
      size: opts?.size,
      font: opts?.font,
      layout: opts?.layout,
    });
  };
  /** Petpooja money rows — label + amount on the right side. */
  const moneyRow = (
    label: string,
    amount: string,
    opts?: {
      leftBold?: boolean;
      rightBold?: boolean;
      size?: RasterTextSize;
      font?: 'a' | 'b';
    },
  ) => pair(label, amount, { ...opts, layout: 'totals' });
  /** Total Qty left + money label/amount right (Petpooja first totals row). */
  const totalsSplitRow = (
    left: string,
    moneyLabel: string,
    amount: string,
  ) =>
    pair(left, amount, {
      layout: 'totalsSplit',
      rightLabel: moneyLabel,
    });
  const billCols = (
    cells: [string, string, string, string],
    opts?: { bold?: boolean },
  ) => {
    // Petpooja: Item left; Qty / Price / Amount right-aligned under headers.
    const bold = opts?.bold === true;
    lines.push({
      kind: 'columns',
      widths: [itemW, qtyW, priceW, amountW],
      size: 'item',
      bold,
      cells: [
        { text: cells[0], bold, align: 'left' },
        { text: cells[1], bold, align: 'right' },
        { text: cells[2], bold, align: 'right' },
        { text: cells[3], bold, align: 'right' },
      ],
    });
  };

  // —— Petpooja bill layout (raster canvas wraps via measureText) ——
  // List reprints (Orders tab) — "Duplicate" first, same pattern as KOT
  if (options?.duplicate) C('Duplicate', { bold: true });
  if (paid) C('PAID', { bold: true });

  if (settings.show_restaurant_name !== false) {
    C(branding.name, {
      bold: settings.restaurant_name_bold !== false,
      size: 'title',
    });
  }
  // Dynamic details as stored — no case conversion
  if (branding.address) C(branding.address, { size: 'subtitle' });
  if (branding.phoneLine) C(branding.phoneLine, { size: 'subtitle' });
  if (branding.gstNo) C(`GST NO. ${branding.gstNo}`, { size: 'subtitle' });
  if (extraHeader) C(extraHeader);

  sep();

  // Customer: plain left line (no box) — Petpooja-style
  if (cust) {
    L(cust);
    sep();
  }

  // Petpooja meta:
  // Date .............. Dine In: T (bold)
  // time .............. Bill No.: N
  // Cashier: name
  // Token No.: kot_no list (e.g. 51,78,89)
  const billNoLabel = `Bill No.: ${order.bill_no ?? order.order_no}`;
  const tokenNumbers = billTokenNumbers(order);
  pair(`Date: ${dateStr}`, typeRight, { rightBold: true });
  if (timeStr) {
    pair(timeStr, billNoLabel);
    L(`Cashier: ${cashier}`);
  } else {
    pair(`Cashier: ${cashier}`, billNoLabel);
  }
  // Same weight/size as Dine In (bold, body size)
  L(`Token No.: ${tokenNumbers}`, { bold: true });

  sep();
  // Petpooja: column header normal; Qty/Price/Amount right-aligned
  billCols(
    [
      toCamelCaseLabel('Item'),
      toCamelCaseLabel('Qty.'),
      toCamelCaseLabel('Price'),
      toCamelCaseLabel('Amount'),
    ],
    { bold: false },
  );
  sep();

  for (const oi of items) {
    const name = itemDisplayName(oi.name, oi.variant_name);
    // Item name as stored — no case conversion
    lines.push({
      kind: 'columns',
      widths: [itemW, qtyW, priceW, amountW],
      size: 'item',
      cells: [
        { text: name, bold: false, align: 'left' },
        { text: String(oi.quantity), bold: false, align: 'right' },
        { text: money(unitPrice(oi)), bold: false, align: 'right' },
        { text: money(oi.line_total), bold: false, align: 'right' },
      ],
    });
    for (const mod of itemModifierLines(oi, printer, { includeSpecialNotes: false })) {
      L(`  ${mod}`, { font: 'b' });
    }
  }

  sep();
  // Totals — Total Qty on LEFT; Sub Total / tax money stacked on RIGHT
  const showSubtotal = settingOn(settings, 'show_subtotal');
  if (showSubtotal) {
    totalsSplitRow(`Total Qty: ${totalQty}`, 'Sub Total', money(order.subtotal));
  } else {
    L(`Total Qty: ${totalQty}`);
  }
  if (settingOn(settings, 'show_discount') && Number(order.discount_amount) > 0) {
    const areaDiscountPercent = Number(order.area?.discount_percent || 0);
    const discountParts: string[] = [];
    if (areaDiscountPercent > 0) {
      discountParts.push(`Area ${areaDiscountPercent}%`);
    }
    if (Number(order.discount_value) > 0) {
      discountParts.push(
        order.discount_type === 'percentage'
          ? `${order.discount_value}%`
          : `₹${money(order.discount_value)}`,
      );
    }
    const dLabel = discountParts.length
      ? `Discount (${discountParts.join(' + ')})`
      : 'Discount';
    moneyRow(dLabel, money(order.discount_amount));
  }
  if (settingOn(settings, 'show_tax')) {
    for (const t of taxes) {
      moneyRow(t.label, money(t.amount));
    }
  }
  if (settingOn(settings, 'show_service_charge') && serviceCharge > 0) {
    moneyRow('Service Tax', money(serviceCharge));
  }
  if (settingOn(settings, 'show_delivery_charge') && Number(order.delivery_charge) > 0) {
    moneyRow('Delivery', money(order.delivery_charge));
  }

  sep();
  const roundOff = resolveBillRoundOff(order);
  if (settingOn(settings, 'show_round_off') && Math.abs(roundOff) >= 0.005) {
    moneyRow('Round off', formatRoundOffAmount(roundOff), { font: 'b' });
  }
  // Petpooja: one bold larger line on the right — "Grand Total ₹ N.NN"
  pair('', `Grand Total ₹ ${money(order.total)}`, {
    rightBold: true,
    size: 'grand',
  });
  sep(true);

  if (paid && order.payments?.length) {
    const methods = order.payments.map((p) => p.method).filter(Boolean).join(', ');
    if (methods) L(`Paid via ${methods}`);
  }

  if (branding.fssaiNo) {
    // FSSAI uses small size (26px), light bold
    C(`FSSAI Lic No. ${branding.fssaiNo}`, { bold: true, font: 'b' });
  }

  if (branding.footer) {
    // Short dark dashed divider under FSSAI
    lines.push({ kind: 'dots' });
    // Footer: normal weight (not bold), 24px, letter-spacing via raster
    C(branding.footer, {
      bold: false,
      size: 'normal',
    });
  }

  // Never print order / cancel / KOT notes on the customer bill.

  return { lines, lineWidth, sideMargin };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** HTML/PDF preview — same monospace lines as the thermal printer. */
function buildBillHtml(
  orderInput: OrderRecord,
  outlet: PrintOutlet,
  printer?: PrinterRecord | null,
  options?: PrintBillOptions,
): string {
  const { lines, lineWidth, sideMargin } = buildBillReceiptLines(
    orderInput,
    outlet,
    printer,
    options,
  );
  const ch = 7;
  const widthPx = (lineWidth + sideMargin * 2) * ch + 16;

  const body = lines
    .map((line) => {
      if (line.kind === 'sep') {
        const cls = line.thick ? 'tb-rule tb-rule-thick' : 'tb-rule';
        return `<hr class="${cls}" />`;
      }
      if (line.kind === 'dots') {
        return `<div class="tb-line tb-dots">${'• '.repeat(10).trim()}</div>`;
      }
      if (line.kind === 'box') {
        const inner = line.lines.map((t) => escapeHtml(t)).join('<br/>');
        return `<div class="tb-line" style="border:1px solid #000;padding:4px;margin:4px 0;">${inner}</div>`;
      }
      if (line.kind === 'pair') {
        const left = line.leftBold
          ? `<b>${escapeHtml(line.left)}</b>`
          : escapeHtml(line.left);
        const right = line.rightBold
          ? `<b>${escapeHtml(line.right)}</b>`
          : escapeHtml(line.right);
        const amountW = Math.max(8, Math.floor(lineWidth * 0.22));
        const labelW = Math.max(8, lineWidth - amountW - 1);
        if (line.layout === 'totals') {
          // Right-side money block (Petpooja)
          const labelPad = line.left.slice(0, labelW).padStart(labelW);
          const amountPad = line.right.slice(0, amountW).padStart(amountW);
          const labelHtml = line.leftBold
            ? `<b>${escapeHtml(labelPad)}</b>`
            : escapeHtml(labelPad);
          const amountHtml = line.rightBold
            ? `<b>${escapeHtml(amountPad)}</b>`
            : escapeHtml(amountPad);
          return `<div class="tb-line tb-track">${labelHtml} ${amountHtml}</div>`;
        }
        if (line.layout === 'totalsSplit') {
          // Total Qty left + Sub Total / amount right
          const moneyLabel = line.rightLabel || '';
          const leftMax = Math.max(8, Math.floor(lineWidth * 0.42));
          const moneyLabelW = Math.max(
            6,
            lineWidth - leftMax - amountW - 1,
          );
          const leftPad = line.left.slice(0, leftMax).padEnd(leftMax);
          const moneyLabelPad = moneyLabel
            .slice(0, moneyLabelW)
            .padStart(moneyLabelW);
          const amountPad = line.right.slice(0, amountW).padStart(amountW);
          const leftHtml = line.leftBold
            ? `<b>${escapeHtml(leftPad)}</b>`
            : escapeHtml(leftPad);
          const moneyLabelHtml = line.rightLabelBold
            ? `<b>${escapeHtml(moneyLabelPad)}</b>`
            : escapeHtml(moneyLabelPad);
          const amountHtml = line.rightBold
            ? `<b>${escapeHtml(amountPad)}</b>`
            : escapeHtml(amountPad);
          return `<div class="tb-line tb-track">${leftHtml}${moneyLabelHtml} ${amountHtml}</div>`;
        }
        const gap = Math.max(1, lineWidth - line.left.length - line.right.length);
        return `<div class="tb-line tb-track">${left}${' '.repeat(gap)}${right}</div>`;
      }
      if (line.kind === 'columns') {
        const padded = padBillColumns(
          [
            line.cells[0]?.text || '',
            line.cells[1]?.text || '',
            line.cells[2]?.text || '',
            line.cells[3]?.text || '',
          ],
          [
            line.widths[0] || 0,
            line.widths[1] || 0,
            line.widths[2] || 0,
            line.widths[3] || 0,
          ],
        );
        const cls = [
          'tb-line',
          line.bold ? 'tb-bold' : '',
          line.size === 'item' ? 'tb-tall' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return `<div class="${cls}">${escapeHtml(padded)}</div>`;
      }
      const isTall =
        line.size === 'title' || line.size === 'grand' || line.size === 'tall';
      const sizeCls = isTall
        ? 'tb-tall'
        : line.size === 'subtitle'
          ? 'tb-small tb-subtitle'
          : line.font === 'b'
            ? 'tb-small'
            : '';
      const cls = [
        'tb-line',
        line.align === 'center' ? 'tb-center' : '',
        line.bold ? 'tb-bold' : '',
        sizeCls,
        !isTall ? 'tb-track' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `<div class="${cls}">${escapeHtml(line.text)}</div>`;
    })
    .join('');

  return `<div class="thermal-bill" style="width:${widthPx}px">${body}</div>`;
}

function buildBillEscPos(
  orderInput: OrderRecord,
  outlet: PrintOutlet,
  printer?: PrinterRecord | null,
  options?: PrintBillOptions,
): Uint8Array {
  const { lines, lineWidth, sideMargin } = buildBillReceiptLines(
    orderInput,
    outlet,
    printer,
    options,
  );
  const margin = ' '.repeat(sideMargin);
  const w = new EscPosWriter().init();

  for (const line of lines) {
    if (line.kind === 'sep') {
      // Character separators (----- / =====)
      w.align('left');
      w.normalStyle();
      w.text(margin)
        .text((line.thick ? '=' : '-').repeat(lineWidth))
        .line();
      continue;
    }
    if (line.kind === 'dots') {
      w.align('center');
      w.normalStyle();
      w.bold(true);
      w.text('- '.repeat(10).trim()).line();
      w.bold(false);
      continue;
    }
    if (line.kind === 'box') {
      w.align('left');
      w.normalStyle();
      w.text(margin).text('-'.repeat(lineWidth)).line();
      for (const t of line.lines) {
        w.text(margin).text(t).line();
      }
      w.text(margin).text('-'.repeat(lineWidth)).line();
      continue;
    }
    if (line.kind === 'pair') {
      const rightText = line.right.replace(/₹/g, 'Rs');
      w.align('left');
      w.normalStyle();
      if (line.size === 'grand' || line.size === 'title' || line.size === 'tall') {
        w.textSize(0x01);
      }
      w.text(margin);
      if (line.layout === 'totals') {
        const amountW = Math.max(8, Math.floor(lineWidth * 0.22));
        const labelW = Math.max(8, lineWidth - amountW - 1);
        const labelPad = line.left.slice(0, labelW).padStart(labelW);
        const amountPad = rightText.slice(0, amountW).padStart(amountW);
        if (line.leftBold || line.size === 'grand') w.bold(true);
        w.text(labelPad);
        if (line.leftBold || line.size === 'grand') w.bold(false);
        w.text(' ');
        if ((line.rightBold || line.size === 'grand') && rightText) w.bold(true);
        w.text(amountPad);
        if ((line.rightBold || line.size === 'grand') && rightText) w.bold(false);
      } else if (line.layout === 'totalsSplit') {
        const amountW = Math.max(8, Math.floor(lineWidth * 0.22));
        const leftMax = Math.max(8, Math.floor(lineWidth * 0.42));
        const moneyLabel = (line.rightLabel || '').replace(/₹/g, 'Rs');
        const moneyLabelW = Math.max(6, lineWidth - leftMax - amountW - 1);
        const leftPad = line.left.slice(0, leftMax).padEnd(leftMax);
        const moneyLabelPad = moneyLabel.slice(0, moneyLabelW).padStart(moneyLabelW);
        const amountPad = rightText.slice(0, amountW).padStart(amountW);
        if (line.leftBold) w.bold(true);
        w.text(leftPad);
        if (line.leftBold) w.bold(false);
        if (line.rightLabelBold) w.bold(true);
        w.text(moneyLabelPad);
        if (line.rightLabelBold) w.bold(false);
        w.text(' ');
        if (line.rightBold && rightText) w.bold(true);
        w.text(amountPad);
        if (line.rightBold && rightText) w.bold(false);
      } else {
        const gap = Math.max(1, lineWidth - line.left.length - rightText.length);
        if (line.leftBold || line.size === 'grand') w.bold(true);
        w.text(line.left);
        if (line.leftBold || line.size === 'grand') w.bold(false);
        w.text(' '.repeat(gap));
        if ((line.rightBold || line.size === 'grand') && rightText) w.bold(true);
        w.text(rightText);
        if ((line.rightBold || line.size === 'grand') && rightText) w.bold(false);
      }
      w.line();
      w.normalStyle();
      continue;
    }
    if (line.kind === 'columns') {
      w.align('left');
      w.normalStyle();
      const padded = padBillColumns(
        [
          line.cells[0]?.text || '',
          line.cells[1]?.text || '',
          line.cells[2]?.text || '',
          line.cells[3]?.text || '',
        ],
        [
          line.widths[0] || 0,
          line.widths[1] || 0,
          line.widths[2] || 0,
          line.widths[3] || 0,
        ],
      );
      if (line.bold) w.bold(true);
      w.text(margin).text(padded).line();
      w.normalStyle();
      continue;
    }

    w.normalStyle();
    // Text fallback only (image path owns real sizes). Double-height via GS !
    if (
      line.size === 'title' ||
      line.size === 'grand' ||
      line.size === 'tall'
    ) {
      w.textSize(0x01);
    }
    if (line.bold || line.size === 'title' || line.size === 'grand') {
      w.bold(true);
    }

    if (line.align === 'center') {
      w.align('center');
      w.line(line.text);
    } else {
      w.align('left');
      w.text(margin).text(line.text).line();
    }
    w.normalStyle();
  }

  w.feed(4).cut();
  return w.toUint8Array();
}

/** Bill as canvas image (Arial) → ESC/POS GS v 0 for bridge printers. */
async function buildBillEscPosImage(
  orderInput: OrderRecord,
  outlet: PrintOutlet,
  printer?: PrinterRecord | null,
  options?: PrintBillOptions,
): Promise<Uint8Array> {
  const { lines } = buildBillReceiptLines(
    orderInput,
    outlet,
    printer,
    options,
  );
  // Load Noto Sans Gujarati before raster so footer message shapes correctly
  await ensureBillFontsReady();
  const canvas = renderReceiptLinesToCanvas(lines, paperWidth(printer));
  return canvasToEscPosRaster(canvas);
}

/** Customer bill — bridge: canvas image print; browser: HTML preview. */
export async function printBill(
  order: OrderRecord,
  outlet: PrintOutlet = {},
  printer?: PrinterRecord | null,
  options?: PrintBillOptions,
): Promise<void> {
  const body = buildBillHtml(order, outlet, printer, options);
  let escpos: Uint8Array;
  if (resolveBridgePrinter(printer)) {
    try {
      escpos = await buildBillEscPosImage(order, outlet, printer, options);
    } catch (err) {
      console.warn('[printBill] Image raster failed — text ESC/POS fallback', err);
      escpos = buildBillEscPos(order, outlet, printer, options);
    }
  } else {
    escpos = buildBillEscPos(order, outlet, printer, options);
  }
  await dispatchPrint(
    printer,
    `Bill ${order.bill_no ?? order.order_no}`,
    body,
    escpos,
    { requestId: options?.requestId },
  );
}

export { PrintBridgeError };
