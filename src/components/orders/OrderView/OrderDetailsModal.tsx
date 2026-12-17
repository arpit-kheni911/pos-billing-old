import { Printer, User, Phone, Calendar, Receipt, MapPin, FileText, Users } from 'lucide-react';
import type { Order } from './orderMockData';
import { formatGstRate, splitGst } from '../../../utils/gst';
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

const taxRows = (order: Order): { label: string; amount: number }[] => {
  if (!(order.tax > 0)) return [];
  const slabs = (order.gstSlabs || []).filter(
    (s) => s.tax > 0 || s.cgst > 0 || s.sgst > 0,
  );
  if (slabs.length > 0) {
    const rows: { label: string; amount: number }[] = [];
    for (const slab of slabs) {
      const cgstPct = slab.cgstPercent || (slab.percent > 0 ? slab.percent / 2 : 0);
      const sgstPct = slab.sgstPercent || (slab.percent > 0 ? slab.percent / 2 : 0);
      rows.push(
        {
          label: cgstPct > 0 ? `CGST (${formatGstRate(cgstPct)}%)` : 'CGST',
          amount: slab.cgst,
        },
        {
          label: sgstPct > 0 ? `SGST (${formatGstRate(sgstPct)}%)` : 'SGST',
          amount: slab.sgst,
        },
      );
    }
    return rows;
  }
  const pct = Number(order.taxPercent || 0);
  const split = splitGst(pct, order.tax);
  return [
    {
      label: split.cgstPercent > 0 ? `CGST (${formatGstRate(split.cgstPercent)}%)` : 'CGST',
      amount: split.cgstAmount,
    },
    {
      label: split.sgstPercent > 0 ? `SGST (${formatGstRate(split.sgstPercent)}%)` : 'SGST',
      amount: split.sgstAmount,
    },
  ];
};

const formatSignedMoney = (value: number) => {
  const abs = Math.abs(value).toFixed(2);
  if (value > 0) return `+₹${abs}`;
  if (value < 0) return `-₹${abs}`;
  return `₹${abs}`;
};

export function OrderDetailsModal({ order, open, onClose, onPrint }: OrderDetailsModalProps) {
  const taxes = order ? taxRows(order) : [];
  const containerCharge = Number(order?.containerCharge || 0);
  const deliveryCharge = Number(order?.deliveryCharge || 0);
  const serviceCharge = Number(order?.serviceCharge || 0);
  const roundOff = Number(order?.roundOff || 0);
  const paidAmount = Number(order?.paidAmount || 0);
  const waivedOff = Number(order?.waivedOffAmount || 0);
  const balanceDue = order
    ? Math.max(0, Math.round((order.grandTotal - paidAmount + waivedOff) * 100) / 100)
    : 0;

  return (
    <Dialog
      open={open && !!order}
      onClose={onClose}
      title={order ? `Order Details - #${order.orderNo}` : 'Order Details'}
      subtitle={
        order
          ? `Biller: ${order.biller}${order.captainName ? ` • Captain: ${order.captainName}` : ''} • Status: ${order.status}`
          : undefined
      }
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

            {(order.noOfPersons || 0) > 0 && (
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#7B1125]" />
                <div>
                  <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                    Guests
                  </span>
                  <span className="font-bold text-gray-800">{order.noOfPersons}</span>
                </div>
              </div>
            )}

            {(order.customerName || order.customerPhone || order.customerAddress || order.customerGstNo) && (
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
                {order.customerAddress && (
                  <div className="col-span-2 flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#7B1125] mt-0.5 shrink-0" />
                    <div>
                      <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                        Address
                      </span>
                      <span className="font-semibold text-gray-800">{order.customerAddress}</span>
                    </div>
                  </div>
                )}
                {order.customerGstNo && (
                  <div className="col-span-2 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#7B1125]" />
                    <div>
                      <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                        Customer GSTIN
                      </span>
                      <span className="font-bold text-gray-800">{order.customerGstNo}</span>
                    </div>
                  </div>
                )}
              </>
            )}

            {order.notes && (
              <>
                <div className="col-span-2 h-px bg-gray-200 my-1" />
                <div className="col-span-2 flex items-start gap-2">
                  <FileText className="w-4 h-4 text-[#7B1125] mt-0.5 shrink-0" />
                  <div>
                    <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                      Order Note
                    </span>
                    <span className="font-semibold text-gray-800">{order.notes}</span>
                  </div>
                </div>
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

            {order.discount > 0 && (
              <div className="space-y-0.5 text-emerald-700 font-medium">
                <div className="flex justify-between">
                  <span>{discountLabel(order)}</span>
                  <span className="tabular-nums">- ₹{order.discount.toFixed(2)}</span>
                </div>
                {order.discountReason && (
                  <p className="text-[11px] text-emerald-700/80 font-normal">
                    Reason: {order.discountReason}
                  </p>
                )}
              </div>
            )}

            {taxes.map((t, idx) => (
              <div key={`${t.label}-${idx}`} className="flex justify-between text-gray-600">
                <span>
                  {t.label}
                  {order.taxIncluded ? ' (Included)' : ''}
                </span>
                <span className="font-medium tabular-nums">₹{t.amount.toFixed(2)}</span>
              </div>
            ))}

            {containerCharge > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Container Charge</span>
                <span className="font-medium tabular-nums">₹{containerCharge.toFixed(2)}</span>
              </div>
            )}

            {deliveryCharge > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Delivery Charge</span>
                <span className="font-medium tabular-nums">₹{deliveryCharge.toFixed(2)}</span>
              </div>
            )}

            {serviceCharge > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Service Tax</span>
                <span className="font-medium tabular-nums">₹{serviceCharge.toFixed(2)}</span>
              </div>
            )}

            {Math.abs(roundOff) >= 0.005 && (
              <div className="flex justify-between text-gray-600">
                <span>Round off</span>
                <span className="font-medium tabular-nums">{formatSignedMoney(roundOff)}</span>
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

            {paidAmount > 0 && (
              <div className="flex justify-between text-[11px] text-gray-600 font-medium">
                <span>Paid Amount</span>
                <span className="font-bold tabular-nums">₹{paidAmount.toFixed(2)}</span>
              </div>
            )}

            {Math.abs(waivedOff) >= 0.005 && (
              <div className="flex justify-between text-[11px] text-gray-600 font-medium">
                <span>Waived / Adjusted</span>
                <span className="font-bold tabular-nums">{formatSignedMoney(waivedOff)}</span>
              </div>
            )}

            {balanceDue > 0.01 && order.status !== 'Cancelled' && (
              <div className="flex justify-between text-[11px] text-amber-700 font-semibold">
                <span>Balance Due</span>
                <span className="font-bold tabular-nums">₹{balanceDue.toFixed(2)}</span>
              </div>
            )}

            {order.payments && order.payments.length > 1 && (
              <div className="pt-1 border-t border-gray-200/70 space-y-1">
                {order.payments.map((p, idx) => (
                  <div
                    key={`${p.method}-${idx}`}
                    className="flex justify-between text-[11px] text-gray-500"
                  >
                    <span>
                      {p.method}
                      {p.reference ? ` (${p.reference})` : ''}
                    </span>
                    <span className="tabular-nums">₹{p.amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
