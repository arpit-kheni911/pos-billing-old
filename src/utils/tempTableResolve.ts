/** Max length of orders.temp_table_label. */
export const TEMP_TABLE_LABEL_MAX = 40;

export const TEMP_TABLE_ALREADY_OPEN = 'This temporary table is already open';
export const TEMP_TABLE_COPY_FAILED = 'Could not create a separate temporary table name';

export interface TempTableParty {
  customerId?: string | null;
  phone?: string | null;
  name?: string | null;
}

export interface TempResolveTable {
  id: string;
  tableNo: string;
}

export interface TempResolveOrder {
  id: string;
  label: string;
  customerId?: string | null;
  phone?: string | null;
  name?: string | null;
}

export type TempTableAssignment =
  | { kind: 'real'; tableId: string; tableNo: string }
  | { kind: 'temp'; label: string };

/** Open dine-in order already sitting on a real table. */
export interface TableOpenOrder {
  tableId: string;
  orderId: string;
  customerId?: string | null;
  phone?: string | null;
  name?: string | null;
}

export type TempTableDecision =
  | { kind: 'skip' }
  | TempTableAssignment
  | { kind: 'merge'; orderId: string; label: string; tableId?: string }
  | { kind: 'blocked'; message: string };

export function normalizeTableName(value: string): string {
  return value.trim().toLowerCase();
}

/** Digits only. Name-only customers store a NAME: prefix and count as no phone. */
export function partyPhoneKey(phone?: string | null): string {
  const raw = String(phone || '').trim();
  if (raw.toUpperCase().startsWith('NAME:')) return '';
  return raw.replace(/\D/g, '');
}

export function partyHasDetails(party: TempTableParty): boolean {
  return Boolean(
    String(party.customerId || '').trim() ||
      partyPhoneKey(party.phone) ||
      String(party.name || '').trim(),
  );
}

/**
 * Same party when ids match, or phones match, or neither has a phone and the
 * names match. A different id still matches when the phone is the same.
 */
export function sameTempTableParty(existing: TempTableParty, incoming: TempTableParty): boolean {
  const existingId = String(existing.customerId || '').trim();
  const incomingId = String(incoming.customerId || '').trim();
  if (existingId && incomingId && existingId === incomingId) return true;

  const existingPhone = partyPhoneKey(existing.phone);
  const incomingPhone = partyPhoneKey(incoming.phone);
  if (existingPhone && incomingPhone && existingPhone === incomingPhone) return true;

  const existingName = String(existing.name || '').trim().toLowerCase();
  const incomingName = String(incoming.name || '').trim().toLowerCase();
  if (!existingPhone && !incomingPhone && existingName && incomingName && existingName === incomingName) {
    return true;
  }
  return false;
}

export function toTempResolveOrder(order: {
  id: string;
  temp_table_label?: string | null;
  customer_id?: string | null;
  customer?: { id?: string; phone?: string | null; name?: string | null } | null;
}): TempResolveOrder | null {
  const label = String(order.temp_table_label || '').trim();
  if (!label) return null;
  return {
    id: order.id,
    label,
    customerId: order.customer_id || order.customer?.id || null,
    phone: order.customer?.phone || null,
    name: order.customer?.name || null,
  };
}

/** Dine-in order that belongs on the dashboard Other section. */
export function isDashboardTempOrder(order: {
  order_type?: string | null;
  table_id?: string | null;
  temp_table_label?: string | null;
  parent_order_id?: string | null;
  status?: string | null;
}): boolean {
  if (!String(order.temp_table_label || '').trim()) return false;
  if (order.table_id) return false;
  if (order.parent_order_id) return false;
  if (order.order_type && order.order_type !== 'dine_in') return false;
  const status = order.status || 'saved';
  return status === 'draft' || status === 'saved' || status === 'printed';
}

/**
 * `{name} copy`, then `{name} copy 2`, staying within 40 characters.
 * Real table numbers and other open temporary names are taken.
 */
/** `{name} copy`, then `{name} copy 2`, trimmed so the label stays within 40 characters. */
export function tempCopyCandidate(typedName: string, index: number): string | null {
  const root = typedName.trim();
  if (!root || index < 1) return null;
  const suffix = index === 1 ? ' copy' : ` copy ${index}`;
  let candidate = `${root}${suffix}`;
  if (candidate.length > TEMP_TABLE_LABEL_MAX) {
    const room = TEMP_TABLE_LABEL_MAX - suffix.length;
    if (room < 1) return null;
    const trimmedRoot = root.slice(0, room).trimEnd();
    if (!trimmedRoot) return null;
    candidate = `${trimmedRoot}${suffix}`;
    if (candidate.length > TEMP_TABLE_LABEL_MAX) return null;
  }
  return candidate;
}

export function nextTempCopyLabel(
  typedName: string,
  isTaken: (label: string) => boolean,
): string | null {
  if (!typedName.trim()) return null;
  for (let n = 1; n < 100; n += 1) {
    const candidate = tempCopyCandidate(typedName, n);
    if (!candidate) return null;
    if (!isTaken(candidate)) return candidate;
  }
  return null;
}

/** Join the open order when it has no customer, or the customer is the same. */
export function shouldJoinOpenOrder(existing: TempTableParty, incoming: TempTableParty): boolean {
  if (!partyHasDetails(existing)) return true;
  return sameTempTableParty(existing, incoming);
}

function partyOf(order: {
  customerId?: string | null;
  phone?: string | null;
  name?: string | null;
}): TempTableParty {
  return {
    customerId: order.customerId,
    phone: order.phone,
    name: order.name,
  };
}

export function resolveTempTableName(input: {
  draft: string;
  currentOrderId?: string | null;
  tables: TempResolveTable[];
  /** Open orders on real tables. A table in this list is busy. */
  tableOrders?: TableOpenOrder[];
  openTempOrders: TempResolveOrder[];
  customer: TempTableParty;
}): TempTableDecision {
  const draft = input.draft.trim();
  if (!draft) return { kind: 'skip' };

  const key = normalizeTableName(draft);
  const real = input.tables.find((table) => normalizeTableName(table.tableNo) === key);
  const tableOrder = real
    ? (input.tableOrders || []).find((order) => order.tableId === real.id)
    : undefined;

  if (real && !tableOrder) {
    return { kind: 'real', tableId: real.id, tableNo: real.tableNo };
  }

  const openCopy = (label: string) => {
    const normalized = normalizeTableName(label);
    return input.openTempOrders.find(
      (order) =>
        order.id !== input.currentOrderId && normalizeTableName(order.label) === normalized,
    );
  };

  /**
   * Next free `{name} copy`. An existing copy with no customer, or the same
   * customer, is reused instead of creating `{name} copy 2`.
   */
  const copyOrBlock = (): TempTableDecision => {
    for (let n = 1; n < 100; n += 1) {
      const candidate = tempCopyCandidate(draft, n);
      if (!candidate) break;
      const normalized = normalizeTableName(candidate);
      if (input.tables.some((table) => normalizeTableName(table.tableNo) === normalized)) {
        continue;
      }
      const existing = openCopy(candidate);
      if (!existing) return { kind: 'temp', label: candidate };
      if (input.currentOrderId) return { kind: 'blocked', message: TEMP_TABLE_ALREADY_OPEN };
      if (shouldJoinOpenOrder(partyOf(existing), input.customer)) {
        return { kind: 'merge', orderId: existing.id, label: existing.label };
      }
    }
    return { kind: 'blocked', message: TEMP_TABLE_COPY_FAILED };
  };

  const joinOrCopy = (
    orderId: string,
    label: string,
    existing: TempTableParty,
    tableId?: string,
  ): TempTableDecision => {
    if (orderId === input.currentOrderId) return { kind: 'skip' };
    if (input.currentOrderId) return { kind: 'blocked', message: TEMP_TABLE_ALREADY_OPEN };
    if (shouldJoinOpenOrder(existing, input.customer)) {
      return tableId
        ? { kind: 'merge', orderId, label, tableId }
        : { kind: 'merge', orderId, label };
    }
    return copyOrBlock();
  };

  if (real && tableOrder) {
    return joinOrCopy(tableOrder.orderId, real.tableNo, partyOf(tableOrder), real.id);
  }

  const matches = input.openTempOrders.filter((order) => normalizeTableName(order.label) === key);
  const others = matches.filter((order) => order.id !== input.currentOrderId);
  const self = matches.find((order) => order.id === input.currentOrderId);

  if (others.length === 0) {
    if (self) return { kind: 'skip' };
    return { kind: 'temp', label: draft.slice(0, TEMP_TABLE_LABEL_MAX) };
  }

  const target = others[0];
  return joinOrCopy(target.id, target.label, partyOf(target));
}
