import { Printer, User, Phone, Calendar, Receipt } from 'lucide-react';
import type { Order } from './orderMockData';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from '../../dialog';

interface OrderDetailsModalProps {
  order: Order | null;
  open: boolean;
  onClose: () => void;
  onPrint?: (order: Order) => void;
}

const discountLabel = (order: Order) => {
  const parts: string[] = [];
  if ((order.areaDiscountPercent || 0) > 0) {
    parts.push(`Area ${order.areaDiscountPercent}%`);
  }
  if ((order.discountValue || 0) > 0) {
    parts.push(
      order.discountType === 'percentage'
        ? `Order ${order.discountValue}%`
        : `Order ₹${order.discountValue}`,
    );
  }
  return parts.length
    ? `Discount Applied (${parts.join(' + ')})`
    : 'Discount Applied';
};

export function OrderDetailsModal({ order, open, onClose, onPrint }: OrderDetailsModalProps) {
  return (
    <Dialog
      open={open && !!order}
      onClose={onClose}
      title={order ? `Order Details - #${order.orderNo}` : 'Order Details'}
      subtitle={order ? `Biller: ${order.biller} • Status: ${order.status}` : undefined}
      size="xl"
      footerClassName="!justify-between sm:!justify-between"
      footer={
        <>
          {onPrint && order ? (
            <DialogCancelButton
              leftIcon={<Printer className="w-4 h-4 text-gray-600" />}
              onClick={() => onPrint(order)}
            >
              Print Receipt
            </DialogCancelButton>
          ) : (
            <div className="hidden sm:block" />
          )}
          <DialogPrimaryButton onClick={onClose} className="px-6">
            Close
          </DialogPrimaryButton>
        </>
      }
    >
      {order && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3 rounded-lg border border-gray-200/60 text-[12px] select-none">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#7B1125]" />
              <div>
                <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                  Order Type
                </span>
                <span className="font-bold text-gray-800">
                  {order.orderType} ({order.subType}){' '}
                  {order.section ? `• ${order.section}` : ''}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#7B1125]" />
              <div>
                <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                  Date & Time
                </span>
                <span className="font-bold text-gray-800">{order.created}</span>
              </div>
            </div>

            {(order.customerName || order.customerPhone) && (
              <>
                <div className="col-span-2 h-px bg-gray-200 my-1" />
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-[#7B1125]" />
                  <div>
                    <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                      Customer Name
                    </span>
                    <span className="font-bold text-gray-800">
                      {order.customerName || 'Walk-in Guest'}
                    </span>
                  </div>
                </div>
                {order.customerPhone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#7B1125]" />
                    <div>
                      <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                        Customer Phone
                      </span>
                      <span className="font-bold text-gray-800">{order.customerPhone}</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div>
            <h3 className="text-[11.5px] font-bold text-gray-400 uppercase tracking-wider mb-2 select-none">
              Items Ordered
            </h3>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="bg-gray-50 px-3 py-1.5 border-b border-gray-200 grid grid-cols-[1fr_auto_auto_auto] gap-4 text-[10.5px] font-bold text-gray-500 uppercase select-none">
                <span>Item Name</span>
                <span className="text-center w-10">Qty</span>
                <span className="text-right w-16">Price</span>
                <span className="text-right w-20">Total</span>
              </div>
              <div className="divide-y divide-gray-100 bg-white">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className={`px-3 py-2.5 grid grid-cols-[1fr_auto_auto_auto] gap-4 items-start text-[12px] text-gray-800 ${
                      item.status === 'cancelled' ? 'bg-red-50/70' : ''
                    }`}
                  >
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-bold truncate ${
                            item.status === 'cancelled'
                              ? 'text-gray-500 line-through'
                              : 'text-gray-900'
                          }`}
                        >
                          {item.name}
                        </span>
                        {item.status === 'cancelled' && (
                          <span className="shrink-0 rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-red-700">
                            Cancelled
                          </span>
                        )}
                      </div>
                      {item.note && (
                        <span className="text-[10px] text-[#7B1125] font-semibold italic mt-0.5">
                          [{item.status === 'cancelled' ? 'Cancellation note' : 'Request'}: {item.note}]
                        </span>
                      )}
                    </div>
                    <span className="text-center font-bold w-10 text-gray-700">x{item.qty}</span>
                    <span className="text-right font-mono text-gray-600 w-16">
                      ₹{item.price.toFixed(2)}
                    </span>
                    <span className="text-right font-mono font-bold text-gray-900 w-20">
                      ₹{item.total.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg bg-gray-50/50 p-3.5 space-y-2 text-[12px] select-none">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span className="font-medium tabular-nums">
                ₹{order.myAmount.toFixed(2)}
              </span>
            </div>

            {order.tax > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>GST (Tax)</span>
                <span className="font-medium tabular-nums">₹{order.tax.toFixed(2)}</span>
              </div>
            )}

            {order.discount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>{discountLabel(order)}</span>
                <span className="tabular-nums">- ₹{order.discount.toFixed(2)}</span>
              </div>
            )}

            <div className="h-px bg-gray-200 my-1" />

            <div className="flex justify-between items-center text-[#7B1125] font-extrabold text-[14px]">
              <span>Grand Total</span>
              <span className="text-[16px] bg-[#7B1125]/5 px-2 py-0.5 rounded-md tabular-nums">
                ₹{order.grandTotal.toFixed(2)}
              </span>
            </div>

            <div className="flex justify-between text-[11px] text-gray-500 font-medium mt-1">
              <span>Payment Type</span>
              <span className="uppercase font-bold tracking-wide">{order.paymentType}</span>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
