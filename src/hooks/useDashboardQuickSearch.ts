import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { orderService, type OrderRecord } from '../services/order';
import { useOutletId } from './useBillingData';

const normalize = (value: string) => value.trim().toLowerCase();

const matchesBill = (order: OrderRecord, q: string) => {
  if (!q) return false;
  if (order.bill_no != null && String(order.bill_no) === q) return true;
  if (String(order.order_no) === q) return true;
  if (order.bill_code && order.bill_code.toLowerCase() === q) return true;
  if (order.order_code && order.order_code.toLowerCase() === q) return true;
  return false;
};

/** KOT is "running" only while the order is still open and KOT is not cancelled. */
const isRunningKot = (
  kot: NonNullable<OrderRecord['kots']>[number],
  order: OrderRecord,
) => {
  const status = (kot.status || '').toLowerCase();
  if (status === 'cancelled') return false;
  if (['printed', 'paid', 'cancelled'].includes(order.status)) return false;
  return true;
};

const matchesKot = (
  kot: NonNullable<OrderRecord['kots']>[number],
  q: string,
) => {
  if (!q) return false;
  if (String(kot.kot_no) === q) return true;
  if (String(kot.seq_in_order) === q) return true;
  if (kot.kot_code && kot.kot_code.toLowerCase() === q) return true;
  // Allow matching trailing digits of kot_code (e.g. KOT-12 → 12)
  if (kot.kot_code && kot.kot_code.toLowerCase().endsWith(q)) return true;
  return false;
};

async function loadLiveOrders(
  queryClient: ReturnType<typeof useQueryClient>,
  outletId: string | undefined,
): Promise<OrderRecord[]> {
  const cached = queryClient.getQueryData<OrderRecord[]>(['live-orders', outletId]);
  if (cached?.length) return cached;
  const res = await orderService.live(outletId);
  const data = (res.data ?? []) as OrderRecord[];
  queryClient.setQueryData(['live-orders', outletId], data);
  return data;
}

async function loadOrderList(
  queryClient: ReturnType<typeof useQueryClient>,
  outletId: string | undefined,
): Promise<OrderRecord[]> {
  const key = ['order-list', outletId, { limit: 200 }] as const;
  const cached = queryClient.getQueryData<OrderRecord[]>(key);
  if (cached?.length) return cached;
  const res = await orderService.list({ limit: 200 }, outletId);
  const data = (res.data ?? []) as OrderRecord[];
  queryClient.setQueryData(key, data);
  return data;
}

export function useDashboardQuickSearch() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const outletId = useOutletId();
  const [billValue, setBillValue] = useState('');
  const [kotValue, setKotValue] = useState('');
  const [busy, setBusy] = useState<'bill' | 'kot' | null>(null);

  const searchBill = useCallback(
    async (raw?: string) => {
      const q = normalize(raw ?? billValue);
      if (!q) {
        toast.error('Enter a billing number');
        return;
      }
      setBusy('bill');
      try {
        const [live, listed] = await Promise.all([
          loadLiveOrders(queryClient, outletId),
          loadOrderList(queryClient, outletId),
        ]);
        const byId = new Map<string, OrderRecord>();
        [...live, ...listed].forEach((o) => byId.set(o.id, o));
        const order = [...byId.values()].find((o) => matchesBill(o, q));

        if (!order) {
          toast.error(`No bill found for "${q}"`);
          return;
        }
        if (order.status === 'cancelled') {
          toast.error('This bill is cancelled');
          return;
        }
        if (order.status === 'paid') {
          toast.error('This bill is already paid');
          return;
        }

        // Printed → open table home with settle modal (settlement amount editable).
        if (order.status === 'printed') {
          navigate('/dashboard', {
            state: {
              settleOrderId: order.id,
              settleBillNo: order.bill_no ?? order.order_no,
            },
          });
          toast.success(
            `Bill ${order.bill_no ?? order.order_no} — settle amount`,
          );
          setBillValue('');
          return;
        }

        // Open billing for the table / order (settlement available after print).
        navigate('/items', {
          state: {
            orderId: order.id,
            tableId: order.table_id ?? undefined,
            tableLabel: order.table?.table_no || order.temp_table_label,
          },
        });
        toast.success(`Opened bill ${order.bill_no ?? order.order_no}`);
        setBillValue('');
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Could not search bill',
        );
      } finally {
        setBusy(null);
      }
    },
    [billValue, navigate, outletId, queryClient],
  );

  const searchKot = useCallback(
    async (raw?: string) => {
      const q = normalize(raw ?? kotValue);
      if (!q) {
        toast.error('Enter a KOT number');
        return;
      }
      setBusy('kot');
      try {
        const live = await loadLiveOrders(queryClient, outletId);
        let match: {
          order: OrderRecord;
          kot: NonNullable<OrderRecord['kots']>[number];
        } | null = null;

        for (const order of live) {
          for (const kot of order.kots ?? []) {
            if (!isRunningKot(kot, order)) continue;
            if (!matchesKot(kot, q)) continue;
            match = { order, kot };
            break;
          }
          if (match) break;
        }

        if (!match) {
          toast.error('No running KOT found for that number');
          return;
        }

        navigate('/items', {
          state: {
            orderId: match.order.id,
            tableId: match.order.table_id ?? undefined,
            tableLabel: match.order.table?.table_no || match.order.temp_table_label,
          },
        });
        toast.success(
          `Opened running KOT ${match.kot.kot_no ?? match.kot.kot_code}`,
        );
        setKotValue('');
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Could not search KOT',
        );
      } finally {
        setBusy(null);
      }
    },
    [kotValue, navigate, outletId, queryClient],
  );

  return {
    billValue,
    setBillValue,
    kotValue,
    setKotValue,
    busy,
    searchBill,
    searchKot,
  };
}
