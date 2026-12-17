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

export function filterOrdersBySearch(orders: Order[], searchQuery: string): Order[] {
  const query = searchQuery.trim().toLowerCase();
  if (!query) return orders;

  return orders.filter((order) => {
    const matchNo = order.orderNo.toLowerCase().includes(query);
    const matchName = (order.customerName || '').toLowerCase().includes(query);
    const matchPhone = (order.customerPhone || '').toLowerCase().includes(query);
    const matchPayment = order.paymentType.toLowerCase().includes(query);
    const matchSubType = order.subType.toLowerCase().includes(query);
    return matchNo || matchName || matchPhone || matchPayment || matchSubType;
  });
}
