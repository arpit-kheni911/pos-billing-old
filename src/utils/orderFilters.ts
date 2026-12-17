import type { OrderRecord } from '../services/order';
import type { Order } from '../components/orders/OrderView/orderMockData';

export type OrderCategoryFilter = 'All' | 'Dine In' | 'Delivery' | 'Online';

const ONLINE_PLATFORM_NAMES = ['swiggy', 'zomato', 'dunzo', 'ondc', 'magicpin'];

/** True when the order came from an online aggregator (Swiggy, Zomato, etc.). */
export function isOnlineOrder(order: Order, record?: OrderRecord): boolean {
  if (order.section === 'Online') return true;

  const areaType = record?.area?.area_type;
  if (areaType === 'aggregator') return true;

  const subType = order.subType.toLowerCase();
  if (ONLINE_PLATFORM_NAMES.some((name) => subType.includes(name))) return true;

  const payment = order.paymentType.toLowerCase();
  if (ONLINE_PLATFORM_NAMES.some((name) => payment.includes(name))) return true;

  return false;
}

export function matchesOrderCategoryFilter(
  order: Order,
  filter: OrderCategoryFilter,
  record?: OrderRecord,
): boolean {
  if (filter === 'All') return true;

  if (filter === 'Dine In') {
    return record?.order_type === 'dine_in' || order.orderType === 'Dine In';
  }

  if (filter === 'Online') {
    return isOnlineOrder(order, record);
  }

  if (filter === 'Delivery') {
    const isDeliveryChannel =
      record?.order_type === 'delivery' ||
      record?.order_type === 'takeaway' ||
      order.orderType === 'Delivery' ||
      order.orderType === 'Pickup' ||
      order.orderType === 'Parcel';
    return isDeliveryChannel && !isOnlineOrder(order, record);
  }

  return true;
}

export function filterOrdersByCategory(
  orders: Order[],
  records: OrderRecord[],
  filter: OrderCategoryFilter,
): Order[] {
  if (filter === 'All') return orders;

  const recordById = new Map(records.map((record) => [record.id, record]));

  return orders.filter((order) => {
    const record = order.id ? recordById.get(order.id) : undefined;
    return matchesOrderCategoryFilter(order, filter, record);
  });
}

export function matchesOrderNumber(order: Order, query: string): boolean {
  return [order.orderNo, order.orderCode, order.billCode].some(
    (value) => value?.toLowerCase().includes(query),
  );
}

export function filterOrdersBySearch(orders: Order[], searchQuery: string): Order[] {
  const query = searchQuery.trim().toLowerCase();
  if (!query) return orders;

  return orders.filter((order) => {
    const matchNo = matchesOrderNumber(order, query);
    const matchName = (order.customerName || '').toLowerCase().includes(query);
    const matchPhone = (order.customerPhone || '').toLowerCase().includes(query);
    const matchPayment = order.paymentType.toLowerCase().includes(query);
    const matchSubType = order.subType.toLowerCase().includes(query);
    return matchNo || matchName || matchPhone || matchPayment || matchSubType;
  });
}

export type AdvancedOrderFilters = {
  from_date?: string;
  to_date?: string;
  order_no?: string;
  customer_name?: string;
  customer_mobile?: string;
  status?: string;
  payment_type?: string;
  amount_op?: string;
  amount_val?: string;
};

function matchesAmountRule(
  amount: number,
  op?: string,
  rawValue?: string,
): boolean {
  if (!op || rawValue == null || String(rawValue).trim() === '') return true;
  const value = Number(rawValue);
  if (!Number.isFinite(value)) return true;
  switch (op) {
    case '=':
      return Math.abs(amount - value) < 0.005;
    case '>':
      return amount > value;
    case '>=':
      return amount >= value;
    case '<':
      return amount < value;
    case '<=':
      return amount <= value;
    default:
      return true;
  }
}

/** Client-side advanced filters for the Orders list. */
export function filterOrdersByAdvanced(
  orders: Order[],
  filters: AdvancedOrderFilters,
): Order[] {
  const orderNo = filters.order_no?.trim().toLowerCase() || '';
  const customerName = filters.customer_name?.trim().toLowerCase() || '';
  const customerMobile = filters.customer_mobile?.trim().toLowerCase() || '';
  const status = filters.status?.trim() || '';
  const paymentType = filters.payment_type?.trim().toLowerCase() || '';
  const fromDate = filters.from_date?.trim() || '';
  const toDate = filters.to_date?.trim() || '';

  if (
    !orderNo &&
    !customerName &&
    !customerMobile &&
    !status &&
    !paymentType &&
    !fromDate &&
    !toDate &&
    !(filters.amount_op && filters.amount_val)
  ) {
    return orders;
  }

  return orders.filter((order) => {
    if (orderNo && !matchesOrderNumber(order, orderNo)) return false;
    if (customerName && !(order.customerName || '').toLowerCase().includes(customerName)) {
      return false;
    }
    if (
      customerMobile &&
      !(order.customerPhone || '').toLowerCase().includes(customerMobile)
    ) {
      return false;
    }
    if (status && order.status !== status) return false;
    if (paymentType) {
      const pay = (order.paymentType || '').toLowerCase();
      if (paymentType === 'unpaid') {
        if (pay !== 'unpaid' && pay !== '') return false;
      } else if (!pay.includes(paymentType)) {
        return false;
      }
    }
    if (fromDate || toDate) {
      const createdDay = order.businessDate?.slice(0, 10);
      if (!createdDay) return false;
      if (fromDate && createdDay < fromDate) return false;
      if (toDate && createdDay > toDate) return false;
    }
    if (!matchesAmountRule(order.grandTotal, filters.amount_op, filters.amount_val)) {
      return false;
    }
    return true;
  });
}

export function countAppliedAdvancedFilters(filters: AdvancedOrderFilters): number {
  return [
    filters.from_date,
    filters.to_date,
    filters.order_no,
    filters.customer_name,
    filters.customer_mobile,
    filters.status,
    filters.payment_type,
    filters.amount_val,
  ].filter((value) => Boolean(value?.trim())).length;
}
