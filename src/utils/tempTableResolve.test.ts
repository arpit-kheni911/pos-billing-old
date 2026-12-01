import { describe, expect, it } from 'vitest';
import {
  TEMP_TABLE_ALREADY_OPEN,
  TEMP_TABLE_COPY_FAILED,
  isDashboardTempOrder,
  nextTempCopyLabel,
  resolveTempTableName,
  type TempResolveOrder,
  type TempResolveTable,
} from './tempTableResolve';

const tables: TempResolveTable[] = [
  { id: 't1', tableNo: 'T1' },
  { id: 't2', tableNo: 'Window' },
];

const bhavesh = (patch: Partial<TempResolveOrder> = {}): TempResolveOrder => ({
  id: 'order-1',
  label: 'Bhavesh',
  customerId: 'cust-1',
  phone: '9876543210',
  name: 'Bhavesh',
  ...patch,
});

describe('resolveTempTableName', () => {
  it('skips a blank name', () => {
    expect(
      resolveTempTableName({
        draft: '   ',
        tables,
        openTempOrders: [],
        customer: {},
      }).kind,
    ).toBe('skip');
  });

  it('selects a free real table and does not create a temporary name', () => {
    expect(
      resolveTempTableName({
        draft: 't1',
        tables,
        openTempOrders: [],
        customer: {},
      }),
    ).toEqual({ kind: 'real', tableId: 't1', tableNo: 'T1' });
  });

  it('stores a new temporary name when nothing matches', () => {
    expect(
      resolveTempTableName({
        draft: 'Window seat',
        tables,
        openTempOrders: [],
        customer: {},
      }),
    ).toEqual({ kind: 'temp', label: 'Window seat' });
  });

  it('joins a busy table that has no customer instead of making a copy', () => {
    expect(
      resolveTempTableName({
        draft: '06',
        tables: [{ id: 't06', tableNo: '06' }],
        tableOrders: [{ tableId: 't06', orderId: 'ord-06' }],
        openTempOrders: [],
        customer: { name: 'Walk in', phone: '9000000000' },
      }),
    ).toEqual({ kind: 'merge', orderId: 'ord-06', label: '06', tableId: 't06' });
  });

  it('joins a busy table when the customer is the same', () => {
    expect(
      resolveTempTableName({
        draft: '06',
        tables: [{ id: 't06', tableNo: '06' }],
        tableOrders: [{ tableId: 't06', orderId: 'ord-06', customerId: 'cust-1', phone: '9876543210', name: 'Bhavesh' }],
        openTempOrders: [],
        customer: { customerId: 'cust-1', phone: '9876543210', name: 'Bhavesh' },
      }),
    ).toEqual({ kind: 'merge', orderId: 'ord-06', label: '06', tableId: 't06' });
  });

  it('makes a copy when the busy table has a different customer', () => {
    expect(
      resolveTempTableName({
        draft: '06',
        tables: [{ id: 't06', tableNo: '06' }],
        tableOrders: [{ tableId: 't06', orderId: 'ord-06', customerId: 'cust-1', phone: '9876543210', name: 'Bhavesh' }],
        openTempOrders: [],
        customer: { customerId: 'cust-2', phone: '9111111111', name: 'Other' },
      }),
    ).toEqual({ kind: 'temp', label: '06 copy' });
  });

  it('joins 06 copy when that copy has no customer instead of making 06 copy 2', () => {
    expect(
      resolveTempTableName({
        draft: '06',
        tables: [{ id: 't06', tableNo: '06' }],
        tableOrders: [{ tableId: 't06', orderId: 'ord-06', customerId: 'cust-1', phone: '9876543210', name: 'Bhavesh' }],
        openTempOrders: [{ id: 'copy-1', label: '06 copy' }],
        customer: { customerId: 'cust-2', phone: '9111111111', name: 'Other' },
      }),
    ).toEqual({ kind: 'merge', orderId: 'copy-1', label: '06 copy' });
  });

  it('joins an existing copy when the customer matches', () => {
    expect(
      resolveTempTableName({
        draft: '06',
        tables: [{ id: 't06', tableNo: '06' }],
        tableOrders: [{ tableId: 't06', orderId: 'ord-06', customerId: 'cust-1', phone: '9876543210', name: 'Bhavesh' }],
        openTempOrders: [{ id: 'copy-1', label: '06 copy', customerId: 'cust-2', phone: '9111111111', name: 'Other' }],
        customer: { customerId: 'cust-2', phone: '9111111111', name: 'Other' },
      }),
    ).toEqual({ kind: 'merge', orderId: 'copy-1', label: '06 copy' });
  });

  it('makes the next copy when the existing copy has a different customer', () => {
    expect(
      resolveTempTableName({
        draft: '06',
        tables: [{ id: 't06', tableNo: '06' }],
        tableOrders: [{ tableId: 't06', orderId: 'ord-06', customerId: 'cust-1', phone: '9876543210', name: 'Bhavesh' }],
        openTempOrders: [{ id: 'copy-1', label: '06 copy', customerId: 'cust-3', phone: '9333333333', name: 'Third' }],
        customer: { customerId: 'cust-2', phone: '9111111111', name: 'Other' },
      }),
    ).toEqual({ kind: 'temp', label: '06 copy 2' });
  });

  it('joins a later copy that has no customer and skips a real table name', () => {
    expect(
      resolveTempTableName({
        draft: 'T1',
        tables: [...tables, { id: 'copy', tableNo: 'T1 copy' }],
        tableOrders: [{ tableId: 't1', orderId: 'busy-1', customerId: 'cust-1', phone: '9876543210', name: 'A' }],
        openTempOrders: [{ id: 'o2', label: 'T1 copy 2' }],
        customer: { customerId: 'cust-2', phone: '9111111111', name: 'B' },
      }),
    ).toEqual({ kind: 'merge', orderId: 'o2', label: 'T1 copy 2' });
  });

  it('merges when the open temporary table has the same customer', () => {
    expect(
      resolveTempTableName({
        draft: 'bhavesh',
        tables,
        openTempOrders: [bhavesh()],
        customer: { customerId: 'cust-1', phone: '9876543210', name: 'Bhavesh' },
      }),
    ).toEqual({ kind: 'merge', orderId: 'order-1', label: 'Bhavesh' });
  });

  it('merges on phone even when the customer ids differ', () => {
    expect(
      resolveTempTableName({
        draft: 'Bhavesh',
        tables,
        openTempOrders: [bhavesh({ customerId: 'cust-a' })],
        customer: { customerId: 'cust-b', phone: '98765 43210', name: 'Other' },
      }),
    ).toEqual({ kind: 'merge', orderId: 'order-1', label: 'Bhavesh' });
  });

  it('merges name-only customers when neither side has a phone', () => {
    expect(
      resolveTempTableName({
        draft: 'Bhavesh',
        tables,
        openTempOrders: [bhavesh({ customerId: null, phone: '', name: 'bhavesh' })],
        customer: { name: 'Bhavesh' },
      }),
    ).toEqual({ kind: 'merge', orderId: 'order-1', label: 'Bhavesh' });
  });

  it('merges a second entry into a temporary table that has no customer', () => {
    expect(
      resolveTempTableName({
        draft: 'Bhavesh',
        tables,
        openTempOrders: [bhavesh({ customerId: null, phone: null, name: null })],
        customer: { name: 'New guest', phone: '9000000000' },
      }),
    ).toEqual({ kind: 'merge', orderId: 'order-1', label: 'Bhavesh' });
  });

  it('creates a separate copy when the open temporary table has a different customer', () => {
    expect(
      resolveTempTableName({
        draft: 'Bhavesh',
        tables,
        openTempOrders: [bhavesh()],
        customer: { customerId: 'cust-2', phone: '9111111111', name: 'Other' },
      }),
    ).toEqual({ kind: 'temp', label: 'Bhavesh copy' });
  });

  it('joins Bhavesh copy when that copy has no customer', () => {
    expect(
      resolveTempTableName({
        draft: 'Bhavesh',
        tables,
        openTempOrders: [
          bhavesh(),
          { id: 'copy-1', label: 'Bhavesh copy' },
        ],
        customer: { customerId: 'cust-2', phone: '9111111111', name: 'Other' },
      }),
    ).toEqual({ kind: 'merge', orderId: 'copy-1', label: 'Bhavesh copy' });
  });

  it('does not merge two bills that are already saved', () => {
    expect(
      resolveTempTableName({
        draft: 'Bhavesh',
        currentOrderId: 'order-2',
        tables,
        openTempOrders: [bhavesh()],
        customer: { customerId: 'cust-1' },
      }),
    ).toEqual({ kind: 'blocked', message: TEMP_TABLE_ALREADY_OPEN });
  });

  it('keeps the current bill when the typed name is already that order', () => {
    expect(
      resolveTempTableName({
        draft: 'Bhavesh',
        currentOrderId: 'order-1',
        tables,
        openTempOrders: [bhavesh()],
        customer: { customerId: 'cust-1' },
      }),
    ).toEqual({ kind: 'skip' });
  });

  it('makes a copy of a busy table with a customer even if a blank temporary name matches', () => {
    expect(
      resolveTempTableName({
        draft: 'Window',
        tables,
        tableOrders: [{ tableId: 't2', orderId: 'ord-window', customerId: 'cust-9', phone: '9222222222', name: 'Seated' }],
        openTempOrders: [bhavesh({ id: 'order-9', label: 'Window', customerId: null, phone: null, name: null })],
        customer: { customerId: 'cust-2', phone: '9111111111', name: 'Other' },
      }),
    ).toEqual({ kind: 'temp', label: 'Window copy' });
  });
});

describe('nextTempCopyLabel', () => {
  it('returns null when every suffix is taken', () => {
    expect(nextTempCopyLabel('A', () => true)).toBeNull();
  });

  it('shortens the base so the copy suffix still fits in 40 characters', () => {
    const typed = 'B'.repeat(40);
    expect(nextTempCopyLabel(typed, () => false)).toBe(`${'B'.repeat(35)} copy`);
  });

  it('blocks when a copy label cannot be chosen', () => {
    expect(
      resolveTempTableName({
        draft: 'T1',
        tables: [
          { id: 't1', tableNo: 'T1' },
          ...Array.from({ length: 99 }, (_, index) => ({
            id: `c${index}`,
            tableNo: index === 0 ? 'T1 copy' : `T1 copy ${index + 1}`,
          })),
        ],
        tableOrders: [{ tableId: 't1', orderId: 'busy-1', customerId: 'cust-1', phone: '9876543210', name: 'A' }],
        openTempOrders: [],
        customer: { customerId: 'cust-2', phone: '9111111111', name: 'B' },
      }),
    ).toEqual({ kind: 'blocked', message: TEMP_TABLE_COPY_FAILED });
  });
});

describe('isDashboardTempOrder', () => {
  it('includes an open dine-in order that only has a temporary name', () => {
    expect(
      isDashboardTempOrder({
        order_type: 'dine_in',
        table_id: null,
        temp_table_label: 'Bhavesh',
        status: 'saved',
      }),
    ).toBe(true);
  });

  it('hides paid, cancelled, pickup, and real-table orders', () => {
    expect(
      isDashboardTempOrder({
        order_type: 'dine_in',
        temp_table_label: 'Bhavesh',
        status: 'paid',
      }),
    ).toBe(false);
    expect(
      isDashboardTempOrder({
        order_type: 'dine_in',
        temp_table_label: 'Bhavesh',
        status: 'cancelled',
      }),
    ).toBe(false);
    expect(
      isDashboardTempOrder({
        order_type: 'takeaway',
        temp_table_label: 'Bhavesh',
        status: 'saved',
      }),
    ).toBe(false);
    expect(
      isDashboardTempOrder({
        order_type: 'dine_in',
        table_id: 't1',
        temp_table_label: 'Bhavesh',
        status: 'saved',
      }),
    ).toBe(false);
  });
});
