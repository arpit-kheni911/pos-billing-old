import { useState } from 'react';
import {
  BadgeCheck,
  Bike,
  Copy,
  MapPin,
  Phone,
  Utensils,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import type { OrderRecord } from '../../../services/order';
import { isOnlineOrder } from '../../../utils/orderFilters';
import type { Order } from './orderMockData';

export type OrderBoardQueue = 'foodready' | 'dispatch' | 'deliver';

export function orderBoardQueue(order: Order, record?: OrderRecord): OrderBoardQueue | null {
  if (order.status === 'Cancelled') return null;
  if (order.status === 'Paid' || record?.payment_status === 'paid') return 'deliver';

  const kots = (record?.kots || []).filter((kot) => kot.status !== 'cancelled');
  const ready =
    kots.length > 0 && kots.every((kot) => kot.status === 'ready' || kot.status === 'served');
  const moving =
    isOnlineOrder(order, record) ||
    order.orderType === 'Delivery' ||
    order.orderType === 'Pickup' ||
    order.orderType === 'Parcel';
  if (ready && moving) return 'dispatch';
  return 'foodready';
}

function platformOf(order: Order, record?: OrderRecord): 'Zomato' | 'Swiggy' | null {
  const blob = `${order.subType} ${order.paymentType} ${order.section || ''} ${record?.area?.name || ''}`.toLowerCase();
  if (blob.includes('zomato')) return 'Zomato';
  if (blob.includes('swiggy')) return 'Swiggy';
  return null;
}

function elapsedLabel(iso: string | undefined, now: number): string {
  if (!iso) return '--:--';
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T');
  const start = new Date(normalized).getTime();
  if (Number.isNaN(start)) return '--:--';
  const secs = Math.max(0, Math.floor((now - start) / 1000));
  const mm = Math.floor(secs / 60);
  const ss = secs % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function rupee(amount: number): string {
  const whole = Math.round(amount);
  if (Math.abs(amount - whole) < 0.005) return `₹ ${whole.toLocaleString('en-IN')}`;
  return `₹ ${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatPhone(phone?: string): string {
  const raw = (phone || '').trim();
  if (!raw || raw.startsWith('NAME:')) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return raw;
}

function externalRef(record: OrderRecord | undefined, billNo: string): string {
  const code = record?.order_code?.trim() || '';
  if (!code || code === billNo) return '';
  if (/^[0-9a-f-]{32,}$/i.test(code)) return '';
  return code;
}

function ZomatoMark() {
  return (
    <span
      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#E23744] text-[15px] font-black text-white"
      title="Zomato"
    >
      z
    </span>
  );
}

interface OrderLiveCardProps {
  order: Order;
  record?: OrderRecord;
  outletName: string;
  now: number;
  viewDetails: boolean;
  markingReady?: boolean;
  onFoodReady: (order: Order) => void;
  onSettle: (order: Order) => void;
  onInfo: (order: Order) => void;
  onDismiss: (order: Order) => void;
  onOutOfStock: () => void;
}

export function OrderLiveCard({
  order,
  record,
  outletName,
  now,
  viewDetails,
  markingReady,
  onFoodReady,
  onSettle,
  onInfo,
  onDismiss,
  onOutOfStock,
}: OrderLiveCardProps) {
  const [noteOpen, setNoteOpen] = useState(true);
  const paid = order.status === 'Paid' || record?.payment_status === 'paid';
  const cancelled = order.status === 'Cancelled';
  const online = isOnlineOrder(order, record);
  const platform = platformOf(order, record);
  const phone = formatPhone(order.customerPhone || record?.customer?.phone || '');
  const address = record?.customer?.address?.trim() || '';
  const note = record?.notes?.trim() || '';
  const reference = externalRef(record, order.orderNo);
  const kotNo = (record?.kots || []).find((kot) => kot.status !== 'cancelled')?.kot_no;
  const createdAt = record?.created_at || order.created;
  const elapsed = elapsedLabel(createdAt, now);
  const headerBg = cancelled ? 'bg-[#F3F4F6]' : paid ? 'bg-[#F8D4DC]' : 'bg-[#F8E4D0]';
  const moving =
    online || order.orderType === 'Delivery' || order.orderType === 'Pickup' || order.orderType === 'Parcel';

  const copyRef = async () => {
    const value = reference || order.orderNo;
    try {
      await navigator.clipboard.writeText(value);
      toast.success('Order number copied');
    } catch {
      toast.error('Could not copy order number');
    }
  };

  const callCustomer = () => {
    if (!phone) {
      toast.error('No customer phone on this order');
      return;
    }
    window.location.href = `tel:${phone}`;
  };

  return (
    <article className="flex w-full flex-col overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
      <header className={`${headerBg} px-3 pb-2.5 pt-2.5`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-bold leading-tight text-gray-900">
              {outletName || 'Outlet'}
            </h3>
            <p className="mt-1 text-[12.5px] font-semibold text-gray-800">
              KOT: {kotNo ?? '—'}
              <span className="mx-1.5 font-normal text-gray-400">|</span>
              BILL: {order.orderNo || '—'}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <div className="flex items-center gap-1.5">
              {platform === 'Zomato' ? (
                <ZomatoMark />
              ) : (
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F97316] text-white">
                  <MapPin className="h-3.5 w-3.5" />
                </span>
              )}
              <span className="text-[13px] font-semibold tabular-nums text-gray-800">{elapsed}</span>
            </div>
            <div className="text-right text-[11px] leading-tight text-gray-700">
              {paid ? <span className="font-semibold text-gray-800">Paid</span> : null}
              {reference ? <div className="font-medium tracking-tight">{reference}</div> : null}
            </div>
          </div>
        </div>
      </header>

      <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-3 py-2">
        <div className="flex min-w-0 items-start gap-1.5 text-[13px] text-gray-800">
          {paid && (order.customerName || address) ? (
            <>
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-500" />
              <div className="min-w-0">
                <div className="truncate font-semibold">{order.customerName || 'Customer'}</div>
                {address ? <div className="truncate text-[12px] text-gray-500">{address}</div> : null}
              </div>
            </>
          ) : order.orderType === 'Dine In' && !online ? (
            <>
              <Utensils className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-500" />
              <span className="font-semibold">Table {order.subType || '—'}</span>
            </>
          ) : moving && !paid ? (
            <>
              <Bike className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-600" />
              <span className="font-medium">Looking for rider</span>
            </>
          ) : (
            <>
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-500" />
              <span className="truncate font-semibold">
                {order.customerName || order.subType || order.orderType}
              </span>
            </>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end text-[12px] text-gray-600">
          {paid && phone ? <span className="font-medium text-gray-700">{phone}</span> : null}
          {paid ? (
            <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-gray-600">
              <BadgeCheck className="h-3.5 w-3.5" />
              Delivered
            </span>
          ) : cancelled ? (
            <span className="font-semibold text-red-600">Cancelled</span>
          ) : null}
        </div>
      </div>

      {phone ? (
        <button
          type="button"
          onClick={callCustomer}
          className="flex items-center gap-1.5 border-b border-gray-100 px-3 py-1.5 text-[12.5px] font-semibold text-[#2563EB] hover:bg-blue-50/60"
        >
          <Phone className="h-3.5 w-3.5" />
          Call Customer
        </button>
      ) : null}

      {viewDetails && order.items.length > 0 ? (
        <ul className="space-y-2 px-3 py-2.5">
          {order.items.map((item) => (
            <li key={item.id}>
              <div className="text-[13px] font-semibold text-gray-900">
                {item.qty} x {item.name}
              </div>
              {item.note ? (
                <div className="text-[11.5px] leading-snug text-gray-500">[{item.note}]</div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <div className="h-2" />
      )}

      {viewDetails && note && noteOpen ? (
        <div className="flex justify-end px-3 pb-2">
          <div className="flex max-w-[92%] items-start gap-2 rounded-md bg-[#2A2A2A] px-3 py-2 text-[12.5px] font-medium text-white shadow-md">
            <span className="leading-snug">{note}</span>
            <button
              type="button"
              aria-label="Dismiss note"
              onClick={() => setNoteOpen(false)}
              className="mt-0.5 shrink-0 text-white/80 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      <footer className="mt-auto border-t border-gray-100 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          {platform && phone ? (
            <button
              type="button"
              onClick={callCustomer}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-gray-600 hover:text-gray-900"
            >
              <Phone className="h-3.5 w-3.5" />
              Contact {platform}
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1.5">
            <span className="rounded-full border border-gray-200 px-2.5 py-0.5 text-[13px] font-semibold text-gray-800">
              {rupee(order.grandTotal)}
            </span>
            <button
              type="button"
              title="Copy order number"
              onClick={copyRef}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-2.5 flex items-end justify-between gap-2">
          {!paid && !cancelled ? (
            <div className="text-[11.5px] leading-tight text-gray-500">
              <div>Prepare In</div>
              <div className="font-semibold tabular-nums text-gray-700">{elapsed}</div>
            </div>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOutOfStock}
              className="px-1.5 text-[12px] font-semibold text-gray-500 hover:text-gray-800"
            >
              OOS
            </button>
            <button
              type="button"
              onClick={() => onInfo(order)}
              className="h-8 rounded-md border border-gray-300 bg-white px-3 text-[12.5px] font-semibold text-gray-700 hover:bg-gray-50"
            >
              Info
            </button>
            {paid ? (
              <>
                <button
                  type="button"
                  onClick={() => onSettle(order)}
                  className="h-8 rounded-md bg-[#DC2626] px-3.5 text-[12.5px] font-bold text-white hover:bg-[#B91C1C]"
                >
                  Settle
                </button>
                <button
                  type="button"
                  aria-label="Dismiss order"
                  title="Remove from this board"
                  onClick={() => onDismiss(order)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-gray-300 text-gray-500 hover:bg-gray-50"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </>
            ) : cancelled ? null : (
              <button
                type="button"
                disabled={markingReady}
                onClick={() => onFoodReady(order)}
                className="h-8 rounded-full bg-[#F59E0B] px-3.5 text-[12.5px] font-bold text-white hover:bg-[#D97706] disabled:opacity-60"
              >
                {markingReady ? 'Marking…' : 'Food Is Ready'}
              </button>
            )}
          </div>
        </div>
      </footer>
    </article>
  );
}
