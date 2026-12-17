import type { OrderRecord } from '../services/order';
import { PICKUP_LABEL } from './orderLabels';
import type { Order, OrderStatus } from '../components/orders/OrderView/orderMockData';
import { displayOrderBillNo, formatOrderDateTime } from './orderDisplay';

const STATUS_MAP: Record<string, OrderStatus> = {
  draft: 'Saved',
  saved: 'Saved',
  printed: 'Printed',
  paid: 'Paid',
  cancelled: 'Cancelled',
};

const TYPE_MAP: Record<string, Order['orderType']> = {
  dine_in: 'Dine In',
  delivery: 'Delivery',
  takeaway: PICKUP_LABEL,
};

const ONLINE_PLATFORM_NAMES = ['swiggy', 'zomato', 'dunzo', 'ondc', 'magicpin'];

const isAggregatorArea = (order: OrderRecord): boolean => {
  if (order.area?.area_type === 'aggregator') return true;
  const areaName = (order.area?.name || '').toLowerCase();
  return ONLINE_PLATFORM_NAMES.some((name) => areaName.includes(name));
};

const METHOD_LABEL: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  other: 'Other',
};

const paymentLabel = (order: OrderRecord): string => {
  const payments = order.payments || [];
  if (!payments.length) {
    if (order.payment_status === 'partial') return 'Partial';
    if (order.status === 'paid' || order.payment_status === 'paid') return 'Paid';
    return 'Unpaid';
  }

  const parts = payments.map((p) => {
    const method = METHOD_LABEL[p.method] || 'Other';
    const ref = p.reference?.trim();
    if (ref && (p.method === 'other' || p.method === 'card' || p.method === 'upi')) {
      return `${method} [${ref}]`;
    }
    return method;
  });

  // Deduplicate while preserving order (e.g. Cash + Cash → Cash)
  const unique = [...new Set(parts)];
  const label = unique.join(' + ');
  const waived = Number(order.waived_off_amount || 0);
  const waiveSuffix = Math.abs(waived) > 0.005 ? ' · Waived' : '';
  if (order.payment_status === 'partial') return `Partial · ${label}${waiveSuffix}`;
  return `${label}${waiveSuffix}`;
};

/** Maps a backend OrderRecord onto the Order shape used by the orders/live views. */
export function mapOrderRecordToView(
  order: OrderRecord,
  options: { includeCancelledItems?: boolean } = {},
): Order {
  const captainName = order.captain
    ? [order.captain.first_name, order.captain.last_name].filter(Boolean).join(' ') || undefined
    : undefined;
  const isOnline = isAggregatorArea(order);
  const areaName = order.area?.name;
  const subType = order.table?.table_no || order.temp_table_label || areaName || (order.order_type === 'delivery' ? 'Delivery' : PICKUP_LABEL);

  return {
    id: order.id,
    captainName,
    captainId: order.captain_id ?? order.captain?.id ?? null,
    orderNo: displayOrderBillNo(order),
    orderCode: order.order_code,
    billCode: order.bill_code,
    businessDate: order.business_date || order.created_at?.slice(0, 10),
    orderType: TYPE_MAP[order.order_type] || 'Dine In',
    subType,
    section: isOnline ? 'Online' : areaName || undefined,
    customerPhone: (() => {
      const p = order.customer?.phone || '';
      return p.startsWith('NAME:') ? '' : p;
    })(),
    customerName: order.customer?.name || '',
    customerAddress: order.customer?.address || null,
    customerGstNo: (order.customer as { gst_no?: string | null } | null)?.gst_no || null,
    noOfPersons: order.no_of_persons ?? null,
    notes: order.notes || null,
    paymentType: paymentLabel(order),
    myAmount: Number(order.subtotal),
    tax: Number(order.tax_amount),
    taxPercent: Number(order.tax_percent || 0),
    taxIncluded: Boolean(order.tax_included),
    gstSlabs: Array.isArray(order.gst_slabs) ? order.gst_slabs : undefined,
    discount: Number(order.discount_amount),
    discountType: order.discount_type,
    discountValue: Number(order.discount_value || 0),
    discountReason: order.discount_reason || null,
    areaDiscountPercent: Number(order.area?.discount_percent || 0),
    deliveryCharge: Number(order.delivery_charge || 0),
    serviceCharge: Number(order.service_charge || 0),
    containerCharge: Number(order.container_charge || 0),
    roundOff: Number(order.round_off || 0),
    paidAmount: Number(order.paid_amount || 0),
    waivedOffAmount: Number(order.waived_off_amount || 0),
    payments: (order.payments || []).map((p) => ({
      method: METHOD_LABEL[p.method] || p.method,
      amount: Number(p.amount || 0),
      reference: p.reference,
    })),
    grandTotal: Number(order.total),
    created: formatOrderDateTime(order.created_at || order.business_date),
    status: STATUS_MAP[order.status] || 'Saved',
    biller: order.billing_user_name || 'Billing',
    items: (options.includeCancelledItems || order.status === 'cancelled'
      ? (order.items || [])
      : (order.items || []).filter((oi) => oi.status !== 'cancelled')
    ).map((oi) => ({
        id: oi.id,
        name: oi.variant_name ? `${oi.name} (${oi.variant_name})` : oi.name,
        qty: oi.quantity,
        price: Number(oi.unit_price) + Number(oi.addons_total),
        total: Number(oi.line_total),
        status: oi.status === 'cancelled' ? 'cancelled' : undefined,
        note: (oi.modifiers || []).map((m) => (m.quantity > 1 ? `${m.name} x${m.quantity}` : m.name)).join(', ') || oi.notes || undefined,
      })),
  };
}
