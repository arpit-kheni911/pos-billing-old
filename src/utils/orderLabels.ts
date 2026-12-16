/** Customer-facing label for takeaway / parcel orders. */
export const PICKUP_LABEL = 'Pickup';

export function isPickupOrderType(orderType?: string | null): boolean {
  const value = String(orderType || '').toLowerCase();
  return value === 'takeaway' || value === 'parcel' || value === 'pickup';
}

export function orderTypeDisplayLabel(orderType?: string | null): string {
  if (isPickupOrderType(orderType)) return PICKUP_LABEL;
  if (orderType === 'delivery' || orderType === 'Delivery') return 'Delivery';
  if (orderType === 'dine_in' || orderType === 'Dine In') return 'Dine In';
  return orderType || '';
}

/** Pickup card title: customer / hold name, never a unique id. */
export function pickupDisplayName(order: {
  customer?: { name?: string | null } | null;
  hold_label?: string | null;
}): string {
  const name = order.customer?.name?.trim();
  if (name) return name;
  const hold = order.hold_label?.trim();
  if (hold) return hold;
  return PICKUP_LABEL;
}
