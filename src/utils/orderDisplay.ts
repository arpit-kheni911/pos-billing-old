import type { OrderRecord } from '../services/order';

/** Prefer bill_no once billed; otherwise order_no (6-digit). Never order_code/bill_code. */
export function displayOrderBillNo(order: Pick<OrderRecord, 'order_no' | 'bill_no'>): string {
  if (order.bill_no != null && order.bill_no !== undefined) {
    return String(order.bill_no);
  }
  return String(order.order_no ?? '');
}

/** Fiscal codes come from the backend. Older bills may only have numeric identifiers. */
export function displayFiscalDocumentNo(
  order: Pick<OrderRecord, 'bill_no' | 'bill_code' | 'order_no' | 'order_code'>,
): string {
  if (order.bill_no != null) return order.bill_code || String(order.bill_no);
  return order.order_code || String(order.order_no ?? '');
}

export function displayOrderNo(order: Pick<OrderRecord, 'order_no'>): string {
  return String(order.order_no ?? '');
}

export function displayBillNo(order: Pick<OrderRecord, 'bill_no'>): string | null {
  if (order.bill_no == null) return null;
  return String(order.bill_no);
}

/** Formats order created_at / business_date for Orders list & details. */
export function formatOrderDateTime(value?: string | null): string {
  if (!value) return '—';

  // Date-only (business_date): YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  // Normalize "YYYY-MM-DD HH:mm:ss" so Date can parse reliably
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
