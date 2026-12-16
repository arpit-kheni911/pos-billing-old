/** Shared GST helpers for billing panel preview and bill print. */

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface GstSplit {
  /** Half of the combined GST rate (e.g. 2.5 when total is 5). */
  cgstPercent: number;
  sgstPercent: number;
  cgstAmount: number;
  sgstAmount: number;
}

export interface GstSlabBreakdown {
  /** Combined GST rate for this slab (e.g. 5). */
  percent: number;
  tax: number;
  cgst: number;
  sgst: number;
  cgstPercent: number;
  sgstPercent: number;
}

export interface MasterTaxRow {
  code?: string | null;
  name?: string | null;
  percentage?: number | null;
  values?: string | null;
  display_value?: string | null;
}

/**
 * Split a combined GST amount into CGST + SGST (equal halves).
 * Penny rounding ensures CGST + SGST === taxAmount.
 */
export function splitGst(taxPercent: number, taxAmount: number): GstSplit {
  const amount = round2(Number(taxAmount) || 0);
  const pct = Number(taxPercent) || 0;
  const halfPct = round2(pct / 2);
  if (amount <= 0) {
    return {
      cgstPercent: halfPct,
      sgstPercent: halfPct,
      cgstAmount: 0,
      sgstAmount: 0,
    };
  }
  const cgstAmount = round2(amount / 2);
  const sgstAmount = round2(amount - cgstAmount);
  return {
    cgstPercent: halfPct,
    sgstPercent: halfPct,
    cgstAmount,
    sgstAmount,
  };
}

/** Format rate for receipt labels, e.g. "2.5" or "2.50" → "2.5". */
export function formatGstRate(pct: number): string {
  const n = Number(pct) || 0;
  if (Number.isInteger(n)) return String(n);
  return String(round2(n));
}

/** Parse GST % from a GST_Slab master row (`values` is the usual source). */
export function masterSlabPercent(row: MasterTaxRow | undefined): number {
  if (!row) return 0;
  const candidates: unknown[] = [
    row.percentage,
    row.values,
    row.display_value,
    row.name,
    row.code,
  ];
  for (const raw of candidates) {
    if (raw == null || raw === '') continue;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return Math.min(100, Math.max(0, raw));
    }
    const m = String(raw).match(/(\d+(?:\.\d+)?)/);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n)) return Math.min(100, Math.max(0, n));
    }
  }
  return 0;
}

function findMaster(rows: MasterTaxRow[], codeOrName: string): MasterTaxRow | undefined {
  const key = String(codeOrName || '').trim().toLowerCase();
  if (!key) return undefined;
  return rows.find(
    (r) =>
      String(r.code || '').trim().toLowerCase() === key ||
      String(r.name || '').trim().toLowerCase() === key,
  );
}

/**
 * Resolve GST % from menu item `tax_codes` (GST_Slab masters).
 * No codes / only 0% slabs → 0.
 */
export function resolveItemGstPercent(input: {
  taxCodes?: string[] | null;
  gstSlabRows?: MasterTaxRow[];
}): number {
  const slabs = input.gstSlabRows || [];
  const codes = (input.taxCodes || []).map(String).filter(Boolean);
  let fromSlabs = 0;
  for (const code of codes) {
    fromSlabs = round2(fromSlabs + masterSlabPercent(findMaster(slabs, code)));
  }
  return Math.min(100, Math.max(0, fromSlabs));
}

export interface CartGstLineInput {
  lineTotal: number;
  taxPercent: number;
}

/**
 * Bill discount shared proportionally; each line applies its own GST %
 * (0% → no tax on that line).
 */
export function computePerItemGst(input: {
  lines: CartGstLineInput[];
  discountAmount: number;
  taxIncluded: boolean;
}): {
  tax: number;
  cgst: number;
  sgst: number;
  slabs: GstSlabBreakdown[];
  effectiveTaxPercent: number;
} {
  const lines = input.lines || [];
  const subtotal = round2(lines.reduce((s, l) => s + Math.max(0, Number(l.lineTotal) || 0), 0));
  let discount = round2(Math.max(0, Number(input.discountAmount) || 0));
  if (discount > subtotal) discount = subtotal;

  const shares = lines.map((line) => {
    const lineTotal = round2(Math.max(0, Number(line.lineTotal) || 0));
    if (subtotal <= 0 || discount <= 0) return 0;
    return round2((lineTotal / subtotal) * discount);
  });
  if (shares.length) {
    const allocated = round2(shares.slice(0, -1).reduce((s, n) => s + n, 0));
    shares[shares.length - 1] = round2(discount - allocated);
  }

  const byRate = new Map<number, number>();
  lines.forEach((line, idx) => {
    const lineTotal = round2(Math.max(0, Number(line.lineTotal) || 0));
    const pct = Math.max(0, Number(line.taxPercent) || 0);
    const taxable = round2(Math.max(0, lineTotal - (shares[idx] || 0)));
    let tax = 0;
    if (pct > 0 && taxable > 0) {
      if (input.taxIncluded) {
        tax = round2(taxable - taxable / (1 + pct / 100));
      } else {
        tax = round2((taxable * pct) / 100);
      }
    }
    if (tax > 0) {
      const key = round2(pct);
      byRate.set(key, round2((byRate.get(key) || 0) + tax));
    }
  });

  const slabs: GstSlabBreakdown[] = Array.from(byRate.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([percent, tax]) => {
      const split = splitGst(percent, tax);
      return {
        percent,
        tax,
        cgst: split.cgstAmount,
        sgst: split.sgstAmount,
        cgstPercent: split.cgstPercent,
        sgstPercent: split.sgstPercent,
      };
    });

  const tax = round2(slabs.reduce((s, x) => s + x.tax, 0));
  const cgst = round2(slabs.reduce((s, x) => s + x.cgst, 0));
  const sgst = round2(tax - cgst);
  const taxableBill = round2(subtotal - discount);
  const effectiveTaxPercent =
    !input.taxIncluded && taxableBill > 0 && tax > 0
      ? round2((tax / taxableBill) * 100)
      : slabs.length === 1
        ? slabs[0].percent
        : 0;

  return { tax, cgst, sgst, slabs, effectiveTaxPercent };
}
