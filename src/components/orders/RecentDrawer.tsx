import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, RefreshCw, UtensilsCrossed } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLiveOrders, useOrderList } from '../../hooks/useOrders';
import type { OrderRecord } from '../../services/order';

interface RecentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type RecentTab = 'Dine In' | 'Delivery' | 'KOT';

const STATUS_META: Record<string, { label: string; dot: string; row: string }> = {
  draft: { label: 'Saved', dot: 'bg-gray-400', row: 'bg-gray-50 hover:bg-gray-100' },
  saved: { label: 'Saved', dot: 'bg-gray-400', row: 'bg-gray-50 hover:bg-gray-100' },
  printed: { label: 'Printed', dot: 'bg-[#A3E635]', row: 'bg-[#F7FEE7] hover:bg-[#ECFCCB]' },
  paid: { label: 'Paid', dot: 'bg-[#22D3EE]', row: 'bg-[#ECFEFF] hover:bg-[#CFFAFE]' },
  cancelled: { label: 'Cancelled', dot: 'bg-red-400', row: 'bg-red-50 hover:bg-red-100' },
};

const clock = (iso?: string) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

const money = (n: number | string) => `₹${Number(n || 0).toFixed(2)}`;

const orderTitle = (o: OrderRecord) =>
  o.table?.table_no || o.temp_table_label
    ? `Table ${o.table?.table_no || o.temp_table_label}`
    : o.customer?.name || 'Guest';

export function RecentDrawer({ isOpen, onClose }: RecentDrawerProps) {
  const [activeTab, setActiveTab] = useState<RecentTab>('Dine In');
  const navigate = useNavigate();

  // Only fetch while the drawer is open — this component is always mounted in
  // the layout, so unconditional polling would run on every page and starve the
  // DB connection pool (breaking other requests like the menu sidebar).
  const orderList = useOrderList({ limit: 200 }, { enabled: isOpen });
  const liveOrders = useLiveOrders({ enabled: isOpen });
  const isSyncing = orderList.isFetching || liveOrders.isFetching;

  const records = useMemo(() => orderList.data ?? [], [orderList.data]);
  const live = useMemo(() => liveOrders.data ?? [], [liveOrders.data]);

  const dineIn = useMemo(
    () => records.filter((o) => o.order_type === 'dine_in'),
    [records],
  );
  const delivery = useMemo(
    () => records.filter((o) => o.order_type === 'delivery' || o.order_type === 'takeaway'),
    [records],
  );

  const kots = useMemo(() => {
    const rows: { key: string; order: OrderRecord; kotCode: string; seq: number; items: number; status: string }[] = [];
    live.forEach((o) => {
      (o.kots || [])
        .filter((k) => k.status !== 'cancelled')
        .forEach((k) => {
          rows.push({
            key: k.id,
            order: o,
            kotCode: k.kot_code,
            seq: k.kot_no ?? k.seq_in_order,
            items: (k.items || []).reduce((sum, it) => sum + Number(it.quantity || 0), 0),
            status: k.status,
          });
        });
    });
    return rows;
  }, [live]);

  const handleSync = () => {
    orderList.refetch();
    liveOrders.refetch();
    toast.success('Recent orders synced');
  };

  // Resume order in the billing screen (only meaningful while still open).
  const openOrder = (o: OrderRecord) => {
    if (['paid', 'cancelled'].includes(o.status)) return;
    navigate('/items', { state: { orderId: o.id, tableId: o.table_id } });
    onClose();
  };

  const activeList = activeTab === 'Dine In' ? dineIn : activeTab === 'Delivery' ? delivery : [];

  const EmptyState = ({ label }: { label: string }) => (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-white min-h-0 select-none">
      <div className="w-20 h-20 rounded-full bg-gray-50 flex items-center justify-center mb-4">
        <UtensilsCrossed className="w-9 h-9 text-gray-300" />
      </div>
      <h3 className="text-gray-900 font-bold text-[15px] tracking-tight mb-1 text-center">
        No {label} orders
      </h3>
      <p className="text-gray-500 text-[12px] max-w-[260px] leading-relaxed text-center">
        New {label.toLowerCase()} orders for today will appear here.
      </p>
    </div>
  );

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/40 backdrop-blur-[1px] z-[100] transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
      />

      <div
        className={`fixed top-0 right-0 h-full w-full sm:w-[420px] bg-white shadow-2xl z-[101] flex flex-col transition-transform duration-300 ease-out transform ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 h-[64px] border-b border-gray-150 shrink-0">
          <h2 className="text-lg font-bold text-gray-900 tracking-tight">Recent</h2>
          <div className="flex items-center gap-1">
            <button
              onClick={handleSync}
              disabled={isSyncing}
              className={`p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer ${
                isSyncing ? 'opacity-60 cursor-not-allowed' : ''
              }`}
              title="Sync recent orders"
            >
              <RefreshCw className={`w-4.5 h-4.5 ${isSyncing ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-150 bg-white shrink-0 select-none">
          {(['Dine In', 'Delivery', 'KOT'] as const).map((tab) => {
            const count = tab === 'Dine In' ? dineIn.length : tab === 'Delivery' ? delivery.length : kots.length;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className="flex-1 py-3.5 text-center text-[13px] font-bold border-b-2 relative transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5"
                style={{
                  color: activeTab === tab ? '#7B1125' : '#4B5563',
                  borderColor: activeTab === tab ? '#7B1125' : 'transparent',
                }}
              >
                {tab}
                {count > 0 && (
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: activeTab === tab ? '#7B1125' : '#E5E7EB',
                      color: activeTab === tab ? '#fff' : '#4B5563',
                    }}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Contents */}
        {activeTab === 'KOT' ? (
          kots.length === 0 ? (
            <EmptyState label="KOT" />
          ) : (
            <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-white min-h-0 custom-scrollbar">
              {kots.map((k) => {
                const meta = STATUS_META[k.status] ?? STATUS_META.saved;
                return (
                  <button
                    key={k.key}
                    onClick={() => openOrder(k.order)}
                    className={`w-full text-left rounded-lg border border-gray-150 px-3 py-2.5 transition-colors cursor-pointer ${meta.row}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-bold text-gray-900">KOT #{k.seq}</span>
                      <span className="text-[10px] font-mono text-gray-500">{clock(k.order.created_at)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="text-[11px] font-medium text-gray-600">
                        {orderTitle(k.order)} · {k.kotCode}
                      </span>
                      <span className="text-[11px] font-semibold text-gray-700">{k.items} items</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : activeList.length === 0 ? (
          <EmptyState label={activeTab} />
        ) : (
          <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-white min-h-0 custom-scrollbar">
            {activeList
              .slice()
              .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
              .map((o) => {
                const meta = STATUS_META[o.status] ?? STATUS_META.saved;
                return (
                  <button
                    key={o.id}
                    onClick={() => openOrder(o)}
                    className={`w-full text-left rounded-lg border border-gray-150 px-3 py-2.5 transition-colors cursor-pointer ${meta.row}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
                        <span className="text-[13px] font-bold text-gray-900 truncate">
                          {o.bill_no != null ? String(o.bill_no) : String(o.order_no)}
                        </span>
                      </div>
                      <span className="text-[13px] font-bold text-gray-900">{money(o.total)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-[11px] font-medium text-gray-600 truncate">
                        {orderTitle(o)}
                        {o.customer?.phone ? ` · ${o.customer.phone}` : ''}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600 shrink-0 ml-2">
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-gray-400 mt-0.5">{clock(o.created_at)}</div>
                  </button>
                );
              })}
          </div>
        )}

        {/* Footer Legend */}
        <div className="p-5 border-t border-gray-150 bg-white shrink-0 select-none">
          <div className="flex items-center justify-center gap-6">
            <div className="flex items-center gap-2 text-[12px] font-medium text-gray-700">
              <span className="w-4 h-4 border border-gray-300 bg-gray-50 rounded" />
              <span>Saved</span>
            </div>
            <div className="flex items-center gap-2 text-[12px] font-medium text-gray-700">
              <span className="w-4 h-4 bg-[#A3E635] rounded" />
              <span>Printed</span>
            </div>
            <div className="flex items-center gap-2 text-[12px] font-medium text-gray-700">
              <span className="w-4 h-4 bg-[#22D3EE] rounded" />
              <span>Paid</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
