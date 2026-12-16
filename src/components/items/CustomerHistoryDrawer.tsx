import { useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Loader2,
  Receipt,
  RotateCcw,
  X,
} from 'lucide-react';
import { useOutletId } from '../../hooks/useBillingData';
import { useAppSelector } from '../../store/hooks';
import { orderService, type OrderRecord } from '../../services/order';
import { displayOrderBillNo } from '../../utils/orderDisplay';
import { PICKUP_LABEL } from '../../utils/orderLabels';
import { Button } from '../button/Button';

interface CustomerHistoryDrawerProps {
  open: boolean;
  phone: string;
  customerName?: string;
  onClose: () => void;
  /** Reorder items from a past order into the current cart. */
  onReorder?: (orderId: string) => void | Promise<void>;
}

const TYPE_LABEL: Record<string, string> = {
  dine_in: 'Dine In',
  delivery: 'Delivery',
  takeaway: PICKUP_LABEL,
};

const METHOD_LABEL: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  other: 'Other',
};

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function toIsoDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatComingSince(iso?: string | null) {
  if (!iso) return '—';
  const raw = iso.includes('T') ? iso : iso.replace(' ', 'T');
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)))
    : new Date(raw);
  if (Number.isNaN(d.getTime())) return '—';
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function formatOrderDate(iso?: string | null) {
  if (!iso) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return `${iso} 00:00:00`;
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function paymentLabel(order: OrderRecord) {
  const payments = order.payments || [];
  if (!payments.length) {
    if (order.payment_status === 'paid' || order.status === 'paid') return 'Paid';
    if (order.payment_status === 'partial') return 'Partial';
    return '—';
  }
  return [...new Set(payments.map((p) => METHOD_LABEL[p.method] || 'Other'))].join(' + ');
}

function itemsLabel(order: OrderRecord) {
  const lines = (order.items || []).filter((i) => i.status !== 'cancelled');
  if (!lines.length) {
    const kotLines = (order.kots || []).flatMap((k) => k.items || []);
    if (!kotLines.length) return '—';
    return kotLines
      .map((i) => (i.variant_name ? `${i.name} (${i.variant_name})` : i.name))
      .join(', ');
  }
  return lines
    .map((i) => (i.variant_name ? `${i.name} (${i.variant_name})` : i.name))
    .join(', ');
}

function orderTypeLabel(order: OrderRecord) {
  const base = TYPE_LABEL[order.order_type] || order.order_type;
  return `${base} [ biller ]`;
}

export function CustomerHistoryDrawer({
  open,
  phone,
  customerName,
  onClose,
  onReorder,
}: CustomerHistoryDrawerProps) {
  const outletId = useOutletId();
  const outletName =
    useAppSelector((s) => s.auth.user?.outlet?.name || s.auth.stationOutlet?.name) || '—';
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  const mobile = phone.trim();
  const enabled = open && mobile.replace(/\D/g, '').length >= 3;

  const range = useMemo(() => {
    const to = new Date();
    const from = new Date();
    from.setMonth(from.getMonth() - 1);
    return { from_date: toIsoDate(from), to_date: toIsoDate(to) };
  }, [open]);

  const { data: orders = [], isFetching, isError } = useQuery({
    queryKey: ['customer-history', outletId, mobile, range.from_date, range.to_date],
    enabled,
    queryFn: async () => {
      const res = await orderService.list(
        {
          customer_mobile: mobile,
          from_date: range.from_date,
          to_date: range.to_date,
          limit: 25,
          offset: 0,
        },
        outletId,
      );
      const rows = ((res.data ?? []) as OrderRecord[]).filter(
        (o) => o.status !== 'cancelled' && o.status !== 'held',
      );

      const enriched = await Promise.all(
        rows.map(async (o) => {
          if ((o.items && o.items.length > 0) || (o.kots && o.kots.length > 0)) return o;
          try {
            const detail = await orderService.details(o.id, outletId);
            return (detail.data ?? o) as OrderRecord;
          } catch {
            return o;
          }
        }),
      );
      return enriched;
    },
  });

  const stats = useMemo(() => {
    if (!orders.length) {
      return {
        maxOrdered: '—',
        averageBill: '—',
        comingSince: '—',
        visits: '0 times',
      };
    }

    const totals = orders.map((o) => Number(o.total) || 0);
    const avg = totals.reduce((s, n) => s + n, 0) / totals.length;

    const itemCounts = new Map<string, number>();
    for (const o of orders) {
      for (const i of o.items || []) {
        if (i.status === 'cancelled') continue;
        const key = i.variant_name ? `${i.name} (${i.variant_name})` : i.name;
        itemCounts.set(key, (itemCounts.get(key) || 0) + Number(i.quantity) || 0);
      }
    }
    let maxOrdered = '—';
    let maxQty = 0;
    for (const [name, qty] of itemCounts) {
      if (qty > maxQty) {
        maxQty = qty;
        maxOrdered = name;
      }
    }

    const dates = orders
      .map((o) => o.created_at || o.business_date)
      .filter(Boolean)
      .sort();
    const earliest = dates[0] || null;

    return {
      maxOrdered,
      averageBill: `${avg.toFixed(2)} (₹)`,
      comingSince: formatComingSince(earliest),
      visits: `${orders.length} time${orders.length === 1 ? '' : 's'}`,
    };
  }, [orders]);

  const handleReorder = async (orderId: string) => {
    if (!onReorder) return;
    setReorderingId(orderId);
    try {
      await onReorder(orderId);
    } finally {
      setReorderingId(null);
    }
  };

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px] z-40"
        onClick={onClose}
        aria-hidden
      />
      <aside
        className="fixed top-0 right-0 h-full w-full sm:max-w-[640px] lg:max-w-[720px] bg-white shadow-2xl z-50 flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-history-title"
      >
        <div className="flex items-start sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-gray-200 shrink-0">
          <div className="min-w-0 flex-1 pr-2">
            <h2
              id="customer-history-title"
              className="text-base sm:text-lg font-bold text-gray-900 truncate"
            >
              Customer History
            </h2>
            {customerName?.trim() ? (
              <p className="text-xs text-gray-500 mt-0.5 truncate">{customerName.trim()}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-md hover:bg-gray-100 shrink-0 cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 overscroll-contain">
          {!enabled ? (
            <p className="text-center text-gray-500 py-12 text-[13px]">
              Enter a mobile number (at least 3 digits) to view customer history.
            </p>
          ) : isFetching ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-gray-500">
              <Loader2 className="w-6 h-6 animate-spin text-[#7B1125]" />
              <p className="text-[13px]">Loading customer history…</p>
            </div>
          ) : isError ? (
            <p className="text-center text-red-600 py-12 text-[13px]">
              Could not load customer history.
            </p>
          ) : (
            <>
              <div className="flex justify-end mb-4">
                <p className="text-[12px] text-gray-600">
                  <span className="text-gray-500">Mobile:</span>{' '}
                  <span className="font-medium text-gray-900">{mobile}</span>
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 mb-6">
                <StatRow
                  icon={<ClipboardList className="w-4 h-4" />}
                  label="Max ordered:"
                  value={stats.maxOrdered}
                />
                <StatRow
                  icon={<CalendarDays className="w-4 h-4" />}
                  label="Coming since:"
                  value={stats.comingSince}
                />
                <StatRow
                  icon={<Receipt className="w-4 h-4" />}
                  label="Average bill:"
                  value={stats.averageBill}
                />
                <StatRow
                  icon={<CheckSquare className="w-4 h-4" />}
                  label="Visits did:"
                  value={stats.visits}
                />
              </div>

              <div className="mb-3">
                <p className="text-[13px] font-semibold text-gray-800">
                  Below are the past orders within one month (upto 25 orders):
                </p>
                <p className="text-[11px] text-gray-500 mt-1">
                  Terms: Only available items will be appeared on billing screen once you reorder.
                </p>
              </div>

              {orders.length === 0 ? (
                <p className="text-center text-gray-500 py-10 text-[13px]">
                  No past orders found for this mobile in the last month.
                </p>
              ) : (
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wide">
                          <th className="px-2.5 py-2.5 whitespace-nowrap">Order No.</th>
                          <th className="px-2.5 py-2.5 whitespace-nowrap">Order Date</th>
                          <th className="px-2.5 py-2.5 whitespace-nowrap">Order Type</th>
                          <th className="px-2.5 py-2.5 whitespace-nowrap">Payment Type</th>
                          <th className="px-2.5 py-2.5">Items Ordered</th>
                          <th className="px-2.5 py-2.5 whitespace-nowrap">Restaurant</th>
                          <th className="px-2.5 py-2.5 whitespace-nowrap text-right">Amount</th>
                          {onReorder ? (
                            <th className="px-2.5 py-2.5 whitespace-nowrap text-right">Action</th>
                          ) : null}
                        </tr>
                      </thead>
                      <tbody>
                        {orders.map((order) => (
                          <tr
                            key={order.id}
                            className="border-b border-gray-100 last:border-b-0 text-[12px] text-gray-800"
                          >
                            <td className="px-2.5 py-2.5 whitespace-nowrap font-medium tabular-nums">
                              {displayOrderBillNo(order)}
                            </td>
                            <td className="px-2.5 py-2.5 whitespace-nowrap text-gray-600 tabular-nums">
                              {formatOrderDate(order.created_at || order.business_date)}
                            </td>
                            <td className="px-2.5 py-2.5 whitespace-nowrap">
                              {orderTypeLabel(order)}
                            </td>
                            <td className="px-2.5 py-2.5 whitespace-nowrap">
                              {paymentLabel(order)}
                            </td>
                            <td className="px-2.5 py-2.5 max-w-[220px]">
                              <span className="line-clamp-2" title={itemsLabel(order)}>
                                {itemsLabel(order)}
                              </span>
                            </td>
                            <td className="px-2.5 py-2.5 whitespace-nowrap text-gray-600">
                              {outletName}
                            </td>
                            <td className="px-2.5 py-2.5 whitespace-nowrap text-right tabular-nums font-medium">
                              {Number(order.total || 0).toFixed(2)}
                            </td>
                            {onReorder ? (
                              <td className="px-2.5 py-2.5 whitespace-nowrap text-right">
                                <Button
                                  variant="outline"
                                  size="xs"
                                  leftIcon={
                                    reorderingId === order.id ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <RotateCcw className="w-3 h-3" />
                                    )
                                  }
                                  disabled={reorderingId === order.id}
                                  onClick={() => void handleReorder(order.id)}
                                  className="!h-7 !px-2 !text-[10px] border-[#7B1125]/30 text-[#7B1125] hover:bg-[#FAF0F1]"
                                >
                                  Reorder
                                </Button>
                              </td>
                            ) : null}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </>
  );
}

function StatRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2.5 min-w-0">
      <span className="mt-0.5 text-gray-400 shrink-0">{icon}</span>
      <p className="text-[13px] text-gray-700 min-w-0">
        <span className="text-gray-500">{label}</span>{' '}
        <span className="font-semibold text-gray-900 break-words">{value}</span>
      </p>
    </div>
  );
}
