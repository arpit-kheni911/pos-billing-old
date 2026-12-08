import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PauseCircle, PlayCircle, Clock, User } from 'lucide-react';
import { useHeldOrders, useCancelOrder } from '../hooks/useOrders';
import { Button } from '../components/button/Button';
import { KotChangeReasonDialog } from '../components/items/KotChangeReasonDialog';
import type { OrderRecord } from '../services/order';
import { useBillingTwoFactor } from '../hooks/useBillingTwoFactor';

function formatHeldTime(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function HeldOrderCard({ order, onOpen, onCancel, busy }: {
  order: OrderRecord;
  onOpen: (order: OrderRecord) => void;
  onCancel: (order: OrderRecord) => void;
  busy: boolean;
}) {
  const label = order.hold_label || String(order.order_no);
  const itemCount = order.item_count ?? order.items?.filter((i) => i.status !== 'cancelled').length ?? 0;

  return (
    <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/40 hover:bg-amber-50/70 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] font-extrabold text-gray-900 truncate">{label}</div>
          <div className="text-[10px] text-gray-500 mt-0.5 font-medium">{order.order_no}</div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[10px] text-gray-600">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-600" />
              {formatHeldTime(order.held_at)}
            </span>
            {order.customer?.phone && (
              <span className="inline-flex items-center gap-1">
                <User className="w-3 h-3" />
                {order.customer.name || order.customer.phone}
              </span>
            )}
            <span>{itemCount} items</span>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[16px] font-black text-[#7B1125]">₹{Number(order.total).toFixed(0)}</div>
          {Number(order.discount_amount || 0) > 0 && (
            <div className="text-[9px] font-bold text-emerald-700">
              Discount −₹{Number(order.discount_amount).toFixed(2)}
            </div>
          )}
          <span className="text-[9px] font-bold text-amber-700 uppercase">On Hold</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-3">
        <Button
          variant="primary"
          size="sm"
          disabled={busy}
          onClick={() => onOpen(order)}
          className="w-full !text-[10px] cursor-pointer flex items-center justify-center gap-1"
        >
          <PlayCircle className="w-3.5 h-3.5" />
          Open &amp; Bill
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => onCancel(order)}
          className="w-full !text-[10px] cursor-pointer text-red-600 border-red-200 hover:bg-red-50"
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

export function HoldPage() {
  const navigate = useNavigate();
  const { data: heldOrders = [], isLoading, refetch } = useHeldOrders();
  const cancelOrder = useCancelOrder();
  const { settings: twoFactorSettings } = useBillingTwoFactor();
  const requireTwoFactorPin = twoFactorSettings.data
    ? twoFactorSettings.data.enabled
    : true;
  const busy = cancelOrder.isPending;
  const [cancelTarget, setCancelTarget] = useState<OrderRecord | null>(null);

  // Opens the held bill for editing. Dine-in: select a table then Save/KOT/
  // Save·Print to unhold onto that table. Parcel/delivery unhold on those actions.
  const handleOpen = (order: OrderRecord) => {
    navigate('/items', { state: { orderId: order.id, fromHold: true } });
  };

  const handleCancelConfirm = async (reason: string, pin?: string) => {
    if (!cancelTarget) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      toast.error('Please enter a cancel reason');
      return;
    }
    try {
      await cancelOrder.mutateAsync({
        orderId: cancelTarget.id,
        reason: trimmed,
        twoFactorPin: pin,
      });
      toast.error(`Cancelled ${cancelTarget.order_no}`);
      setCancelTarget(null);
      refetch();
    } catch (err: unknown) {
      const axiosMsg =
        err &&
        typeof err === 'object' &&
        'response' in err &&
        (err as { response?: { data?: { message?: string } } }).response?.data
          ?.message;
      toast.error(
        typeof axiosMsg === 'string' ? axiosMsg : 'Could not cancel order',
      );
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-124px)] overflow-hidden">
      <div className="shrink-0 px-4 py-3 border-b border-gray-200 bg-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <PauseCircle className="w-5 h-5 text-[#7B1125]" />
          <div>
            <h1 className="text-[15px] font-extrabold text-gray-900">Hold Bills</h1>
            <p className="text-[10px] text-gray-500">
              Parked orders — open, pick a table, then Save / KOT to put the bill back.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-bold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">
          {heldOrders.length} on hold
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {isLoading ? (
          <p className="text-center text-[12px] text-gray-400 py-12">Loading held bills…</p>
        ) : heldOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400 gap-2">
            <PauseCircle className="w-10 h-10 text-gray-300" />
            <p className="text-[13px] font-bold text-gray-500">No bills on hold</p>
            <p className="text-[11px] max-w-xs">
              Use <strong>Hold</strong> on the billing screen to park an order and free the table.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-w-5xl">
            {heldOrders.map((order) => (
              <HeldOrderCard
                key={order.id}
                order={order}
                onOpen={handleOpen}
                onCancel={setCancelTarget}
                busy={busy}
              />
            ))}
          </div>
        )}
      </div>

      <KotChangeReasonDialog
        open={!!cancelTarget}
        title={
          cancelTarget
            ? `Cancel held order ${cancelTarget.order_no}`
            : 'Cancel held order'
        }
        message="Enter a reason to cancel this held bill. This action cannot be undone."
        reasonPlaceholder="Why is this held bill being cancelled?"
        confirmLabel="Cancel order"
        requirePin={requireTwoFactorPin}
        loading={busy}
        onConfirm={(reason, pin) => {
          void handleCancelConfirm(reason, pin);
        }}
        onCancel={() => {
          if (busy) return;
          setCancelTarget(null);
        }}
      />
    </div>
  );
}
