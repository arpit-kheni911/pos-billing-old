import { Eye, Printer, X, UserCog } from 'lucide-react';
import type { Order, OrderStatus } from './orderMockData';

interface OrderTableProps {
  orders: Order[];
  onViewDetails: (order: Order) => void;
  /** Order no. / Grand Total → open billing cart for edit / settle. */
  onOpenBilling?: (order: Order) => void;
  onPrint: (order: Order) => void;
  onCancel: (order: Order) => void;
  onReassignCaptain?: (order: Order) => void;
}

// Brand Logo SVGs
function ZomatoIcon() {
  return (
    <div className="w-[18px] h-[18px] bg-[#E23744] rounded flex items-center justify-center text-white font-black text-[10px] select-none shrink-0" title="Zomato">
      z
    </div>
  );
}

function SwiggyIcon() {
  return (
    <div className="w-[18px] h-[18px] bg-[#FC8019] rounded flex items-center justify-center text-white font-black text-[9px] select-none shrink-0" title="Swiggy">
      S
    </div>
  );
}

// Map order status to style configurations
const STATUS_COLORS: Record<OrderStatus, {
  rowBg: string;
  dotBg: string;
  badgeBg: string;
  badgeText: string;
  totalColor: string;
}> = {
  Saved: {
    rowBg: 'bg-[#F3F4F6] hover:bg-[#E5E7EB]',
    dotBg: 'bg-gray-400',
    badgeBg: 'bg-gray-150',
    badgeText: 'text-gray-700',
    totalColor: 'text-blue-700 underline font-bold',
  },
  Printed: {
    rowBg: 'bg-[#9BECB3] hover:bg-[#8CDFA4]',
    dotBg: 'bg-[#22C55E]',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800 border border-emerald-300',
    totalColor: 'text-blue-700 underline font-bold',
  },
  Cancelled: {
    rowBg: 'bg-[#FEB2B2] hover:bg-[#FCA5A5]',
    dotBg: 'bg-[#EF4444]',
    badgeBg: 'bg-red-100',
    badgeText: 'text-red-800 border border-red-300',
    totalColor: 'text-red-700 font-bold',
  },
  Paid: {
    rowBg: 'bg-[#FEEBC8] hover:bg-[#FBD38D]',
    dotBg: 'bg-[#F97316]',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-800 border border-amber-300',
    totalColor: 'text-gray-900 font-bold',
  },
};

export function OrderTable({
  orders,
  onViewDetails,
  onOpenBilling,
  onPrint,
  onCancel,
  onReassignCaptain,
}: OrderTableProps) {
  const openBilling = onOpenBilling ?? onViewDetails;
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-white border border-gray-200 rounded-xl shadow-xs">
        <p className="text-gray-500 font-medium text-[13px]">No orders found matching the filter criteria.</p>
      </div>
    );
  }

  return (
    <>
      {/* Desktop & Tablet Table View (hidden on mobile, visible on md and up) */}
      <div className="hidden md:block w-full overflow-x-auto border border-gray-200 rounded-xl bg-white shadow-xs">
        <table className="w-full border-collapse text-left text-[12px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold select-none h-10">
              <th className="px-3 py-2 font-bold text-gray-700">Order No.</th>
              <th className="px-3 py-2 font-bold text-gray-700">Order Type</th>
              <th className="px-3 py-2 font-bold text-gray-700">Customer Phone</th>
              <th className="px-3 py-2 font-bold text-gray-700">Customer Name</th>
              <th className="px-3 py-2 font-bold text-gray-700">Payment Type</th>
              {/* <th className="px-3 py-2 font-bold text-gray-700">Captain</th> */}
              <th className="px-3 py-2 font-bold text-gray-700 text-right">My Amount (₹)</th>
              <th className="px-3 py-2 font-bold text-gray-700 text-right">Tax (₹)</th>
              <th className="px-3 py-2 font-bold text-gray-700 text-right">Discount (₹)</th>
              <th className="px-3 py-2 font-bold text-gray-700 text-right">Grand Total (₹)</th>
              <th className="px-3 py-2 font-bold text-gray-700">Created</th>
              <th className="px-3 py-2 font-bold text-gray-700 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-150">
            {orders.map((order) => {
              const styles = STATUS_COLORS[order.status];
              const isZomato = order.subType.toLowerCase() === 'zomato';
              const isSwiggy = order.subType.toLowerCase() === 'swiggy';

              return (
                <tr
                  key={order.id || order.orderNo}
                  className={`${styles.rowBg} text-gray-900 transition-colors h-[48px]`}
                >
                  {/* Order No. */}
                  <td className="px-3 py-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        order.status === 'Cancelled'
                          ? onViewDetails(order)
                          : openBilling(order)
                      }
                      title={
                        order.status === 'Cancelled'
                          ? 'View order details'
                          : 'Open in billing'
                      }
                      className="underline text-blue-700 hover:text-blue-900 font-bold cursor-pointer outline-none"
                    >
                      {order.orderNo}
                    </button>
                  </td>

                  {/* Order Type */}
                  <td className="px-3 py-2 leading-tight">
                    <div>
                      {order.orderType === 'Dine In' ? (
                        <>
                          Dine In ({order.subType})
                        </>
                      ) : (
                        <>
                          {order.orderType} ({order.subType})
                        </>
                      )}
                    </div>
                    {order.section && (
                      <div className="font-bold italic text-[10px] text-gray-700">
                        ({order.section})
                      </div>
                    )}
                  </td>

                  {/* Customer Phone (with brand logo if online) */}
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      {isZomato && <ZomatoIcon />}
                      {isSwiggy && <SwiggyIcon />}
                      <span>{order.customerPhone || ''}</span>
                    </div>
                  </td>

                  {/* Customer Name */}
                  <td className="px-3 py-2 font-medium truncate max-w-[120px]">
                    {order.customerName || ''}
                  </td>

                  {/* Payment Type */}
                  <td className="px-3 py-2 whitespace-nowrap">
                    {order.paymentType}
                  </td>

                  {/* Captain */}
                  {/* <td className="px-3 py-2 whitespace-nowrap">
                    <button
                      onClick={() => onReassignCaptain?.(order)}
                      disabled={order.status === 'Cancelled'}
                      title={order.captainName ? `Captain: ${order.captainName} (reassign)` : 'Assign captain'}
                      className={`inline-flex items-center gap-1 max-w-[120px] px-1.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${order.captainName ? 'border-[#7B1125]/30 text-[#7B1125] hover:bg-[#FAF0F1]' : 'border-gray-300 text-gray-500 hover:bg-gray-50'}`}
                    >
                      <UserCog className="w-3 h-3 shrink-0" />
                      <span className="truncate">{order.captainName || 'Assign'}</span>
                    </button>
                  </td> */}

                  {/* My Amount */}
                  <td className="px-3 py-2 text-right font-medium tabular-nums">
                    {order.myAmount.toFixed(2)}
                  </td>

                  {/* Tax */}
                  <td className="px-3 py-2 text-right font-medium tabular-nums">
                    {order.tax.toFixed(2)}
                  </td>

                  {/* Discount */}
                  <td
                    className={`px-3 py-2 text-right font-bold tabular-nums ${
                      order.discount > 0 ? 'text-emerald-700' : 'text-gray-500'
                    }`}
                    title={
                      order.discount > 0
                        ? `Applied discount ₹${order.discount.toFixed(2)}`
                        : 'No discount'
                    }
                  >
                    {order.discount > 0 ? `−${order.discount.toFixed(2)}` : '0.00'}
                  </td>

                  {/* Grand Total */}
                  <td className="px-3 py-2 text-right tabular-nums">
                    <button
                      type="button"
                      onClick={() =>
                        order.status === 'Cancelled'
                          ? onViewDetails(order)
                          : openBilling(order)
                      }
                      title={
                        order.status === 'Cancelled'
                          ? 'View order details'
                          : 'Open in billing'
                      }
                      className={`${styles.totalColor} cursor-pointer hover:opacity-80 outline-none`}
                    >
                      {order.grandTotal.toFixed(2)}
                    </button>
                  </td>

                  {/* Created */}
                  <td className="px-3 py-2 whitespace-nowrap text-gray-700">
                    {order.created}
                  </td>

                  {/* Actions */}
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => onViewDetails(order)}
                        title="View Details"
                        className="bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 shadow-xs rounded-md w-7 h-7 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onPrint(order)}
                        title="Print Bill"
                        className="bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 shadow-xs rounded-md w-7 h-7 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      {order.status !== 'Cancelled' && (
                        <button
                          onClick={() => onCancel(order)}
                          title="Cancel Order"
                          className="bg-white hover:bg-red-50 border border-gray-300 text-gray-700 hover:text-red-600 shadow-xs rounded-md w-7 h-7 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List View (visible on mobile, hidden on md and up) */}
      <div className="block md:hidden space-y-3.5">
        {orders.map((order) => {
          const styles = STATUS_COLORS[order.status];
          const isZomato = order.subType.toLowerCase() === 'zomato';
          const isSwiggy = order.subType.toLowerCase() === 'swiggy';

          return (
            <div
              key={order.id || order.orderNo}
              className={`rounded-xl border border-gray-200 p-4 shadow-sm transition-all ${styles.rowBg} text-gray-900 flex flex-col gap-2.5`}
            >
              {/* Card Header: Order No & Status Badge */}
              <div className="flex items-center justify-between border-b border-black/5 pb-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      order.status === 'Cancelled'
                        ? onViewDetails(order)
                        : openBilling(order)
                    }
                    title={
                      order.status === 'Cancelled'
                        ? 'View order details'
                        : 'Open in billing'
                    }
                    className="underline text-blue-800 hover:text-blue-900 font-extrabold text-[13px] text-left outline-none cursor-pointer"
                  >
                    #{order.orderNo}
                  </button>
                  <span className={`flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-white/70 shadow-2xs`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${styles.dotBg}`} />
                    {order.status}
                  </span>
                </div>
                <span className="text-[10px] text-gray-700 tabular-nums">{order.created}</span>
              </div>

              {/* Card Body: Details */}
              <div className="grid grid-cols-2 gap-y-2 text-[11.5px] leading-tight">
                <div>
                  <span className="text-gray-500 font-semibold block uppercase text-[9px] tracking-wider">Type</span>
                  <span className="font-bold">
                    {order.orderType}
                    {order.section ? ` (${order.section})` : ` (${order.subType})`}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 font-semibold block uppercase text-[9px] tracking-wider">Payment</span>
                  <span className="font-bold">{order.paymentType}</span>
                </div>

                <div className="col-span-2 border-t border-black/5 pt-1.5 mt-0.5 flex items-center justify-between">
                  <div>
                    <span className="text-gray-500 font-semibold block uppercase text-[9px] tracking-wider">Captain</span>
                    <span className="font-bold">{order.captainName || '—'}</span>
                  </div>
                  <button
                    onClick={() => onReassignCaptain?.(order)}
                    disabled={order.status === 'Cancelled'}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-gray-300 bg-white text-[11px] font-semibold text-gray-700 cursor-pointer disabled:opacity-50"
                  >
                    <UserCog className="w-3.5 h-3.5" />
                    {order.captainName ? 'Change' : 'Assign'}
                  </button>
                </div>

                {(order.customerName || order.customerPhone) && (
                  <div className="col-span-2 border-t border-black/5 pt-1.5 mt-0.5">
                    <span className="text-gray-500 font-semibold block uppercase text-[9px] tracking-wider">Customer</span>
                    <div className="flex items-center gap-1.5 font-bold">
                      {isZomato && <ZomatoIcon />}
                      {isSwiggy && <SwiggyIcon />}
                      <span>{order.customerName || 'Guest'}</span>
                      {order.customerPhone && (
                        <span className="text-gray-600 font-normal">({order.customerPhone})</span>
                      )}
                    </div>
                  </div>
                )}

                <div className="col-span-2 border-t border-black/5 pt-1.5 mt-0.5 flex justify-between items-center bg-white/30 p-2 rounded-lg">
                  <button
                    type="button"
                    onClick={() => openBilling(order)}
                    disabled={order.status === 'Cancelled'}
                    className="text-left cursor-pointer disabled:opacity-50"
                  >
                    <span className="text-gray-500 font-bold uppercase text-[9px] tracking-wider">Grand Total</span>
                    <span className="block font-black text-[14px] text-blue-800 underline mt-0.5 tabular-nums">
                      ₹{order.grandTotal.toFixed(2)}
                    </span>
                    {order.discount > 0 && (
                      <span className="mt-0.5 block text-[9px] font-bold text-emerald-700">
                        Discount applied −₹{order.discount.toFixed(2)}
                      </span>
                    )}
                  </button>
                  
                  {/* Action Buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onViewDetails(order)}
                      title="View Details"
                      className="bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 shadow-sm rounded-lg w-8 h-8 flex items-center justify-center cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onPrint(order)}
                      title="Print Bill"
                      className="bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 shadow-sm rounded-lg w-8 h-8 flex items-center justify-center cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    {order.status !== 'Cancelled' && (
                      <button
                        onClick={() => onCancel(order)}
                        title="Cancel Order"
                        className="bg-white hover:bg-red-50 border border-gray-300 text-gray-700 hover:text-red-600 shadow-sm rounded-lg w-8 h-8 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
