import { useState } from 'react';
import { Eye, Printer, Info, User, Phone, Clock, Receipt, Banknote, UserCog, BadgePercent, Package, QrCode } from 'lucide-react';
import { Dialog, DialogPrimaryButton } from '../dialog';
import { TABLE_STATUS_META, type TableViewItem } from './types';

export type MoveCardRole = 'none' | 'source' | 'dest-valid' | 'dest-invalid' | 'dimmed';

interface TableViewCardProps {
  table: TableViewItem;
  onView?: (table: TableViewItem) => void;
  onPrint?: (table: TableViewItem) => void;
  onSettle?: (table: TableViewItem) => void;
  /** When set, card click uses move-mode handler instead of opening the bill. */
  moveRole?: MoveCardRole;
  onMoveSelect?: (table: TableViewItem) => void;
}

function discountSource(table: TableViewItem) {
  const parts: string[] = [];
  if ((table.areaDiscountPercent || 0) > 0) {
    parts.push(`Area ${table.areaDiscountPercent}%`);
  }
  if ((table.discountValue || 0) > 0) {
    parts.push(
      table.discountType === 'percentage'
        ? `Order ${table.discountValue}%`
        : `Order ₹${table.discountValue}`,
    );
  }
  return parts.join(' + ') || 'Order discount';
}

function TableSummaryPopup({
  table,
  onClose,
}: {
  table: TableViewItem;
  onClose: () => void;
}) {
  const statusStyle = TABLE_STATUS_META[table.status];
  const isOccupied = table.status !== 'blank';

  return (
    <Dialog
      open
      onClose={onClose}
      title={table.kind === 'parcel' ? table.name : `Table ${table.name}`}
      subtitle={statusStyle.label}
      size="sm"
      footer={<DialogPrimaryButton onClick={onClose}>Close</DialogPrimaryButton>}
    >
      <div className="space-y-3">
        {isOccupied ? (
          <>
            {table.elapsedMinutes !== undefined && (
              <div className="flex items-center gap-2.5 text-[12px]">
                <Clock className="w-4 h-4 text-[#7B1125] shrink-0" />
                <div>
                  <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                    Running Time
                  </span>
                  <span className="font-bold text-gray-800">{table.elapsedMinutes} Min</span>
                </div>
              </div>
            )}

            {table.isGuestQr && (
              <div className="flex items-center gap-2.5 rounded-lg border border-violet-100 bg-violet-50 p-2.5 text-[12px]">
                <QrCode className="w-4 h-4 text-violet-700 shrink-0" strokeWidth={2.2} />
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-violet-700">
                    Source
                  </span>
                  <span className="font-bold text-violet-900">QR guest order</span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2.5 text-[12px]">
              <User className="w-4 h-4 text-[#7B1125] shrink-0" />
              <div className="min-w-0">
                <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                  Customer
                </span>
                <span className="font-bold text-gray-800 truncate block">
                  {table.customerName || '—'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-[12px]">
              <Phone className="w-4 h-4 text-[#7B1125] shrink-0" />
              <div>
                <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                  Mobile
                </span>
                <span className="font-bold text-gray-800">{table.customerPhone || '—'}</span>
              </div>
            </div>

            {(table.discountAmount || 0) > 0 ? (
              <div className="flex items-center gap-2.5 rounded-lg border border-emerald-100 bg-emerald-50 p-2.5 text-[12px]">
                <BadgePercent className="w-4 h-4 text-emerald-600 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <span className="text-emerald-700 block font-semibold text-[10px] uppercase tracking-wider">
                    Bill Amount Details
                  </span>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-gray-600">Subtotal</span>
                    <span className="font-bold text-gray-800">
                      ₹{(table.subtotal || 0).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-emerald-800">
                      {discountSource(table)}
                    </span>
                    <span className="font-extrabold text-emerald-800">
                      − ₹
                      {(table.discountAmount || 0).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-emerald-200 pt-1.5">
                    <span className="font-bold text-gray-700">
                      {table.kind === 'parcel' ? 'Pickup Total' : 'Grand Total'}
                    </span>
                    <span className="font-black text-[#7B1125]">
                      ₹{(table.amount || 0).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 text-[12px]">
                <Receipt className="w-4 h-4 text-[#7B1125] shrink-0" />
                <div>
                  <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                    {table.kind === 'parcel' ? 'Pickup Total' : 'Grand Total'}
                  </span>
                  <span className="font-bold text-[#7B1125]">
                    ₹
                    {(table.amount ?? 0).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2.5 text-[12px]">
              <UserCog className="w-4 h-4 text-[#7B1125] shrink-0" />
              <div className="min-w-0">
                <span className="text-gray-500 block font-semibold text-[10px] uppercase tracking-wider">
                  Captain
                </span>
                <span className="font-bold text-gray-800 truncate block">
                  {table.captainName || 'No captain'}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-2.5 text-[12px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-gray-500 font-semibold">Status</span>
              <span className="font-bold text-emerald-700">Available</span>
            </div>
            {table.areaName && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-gray-500 font-semibold">Area</span>
                <span className="font-bold text-gray-800">{table.areaName}</span>
              </div>
            )}
            {table.capacity != null && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-gray-500 font-semibold">Capacity</span>
                <span className="font-bold text-gray-800">{table.capacity} persons</span>
              </div>
            )}
            {table.extraInfo && (
              <div className="flex items-start justify-between gap-3">
                <span className="text-gray-500 font-semibold shrink-0">Info</span>
                <span className="font-bold text-gray-800 text-right">{table.extraInfo}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}

function moveRingClass(role?: MoveCardRole) {
  if (role === 'source') return 'ring-2 ring-[#7B1125] ring-offset-2';
  if (role === 'dest-valid') return 'ring-2 ring-emerald-500 ring-offset-2';
  if (role === 'dest-invalid' || role === 'dimmed') return 'opacity-40 pointer-events-none';
  return '';
}

function TableInfoButton({
  label,
  onClick,
}: {
  label: string;
  onClick: (e: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      className="absolute top-1 right-1 z-20 flex h-7 w-7 shrink-0 items-center justify-center text-slate-400 hover:text-[#7B1125] active:scale-95 transition-colors cursor-pointer touch-manipulation sm:h-6 sm:w-6"
    >
      <Info className="h-3.5 w-3.5 sm:h-3 sm:w-3" strokeWidth={2.4} />
    </button>
  );
}

export function TableViewCard({
  table,
  onView,
  onPrint,
  onSettle,
  moveRole = 'none',
  onMoveSelect,
}: TableViewCardProps) {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const isActive = table.status !== 'blank';
  const statusStyle = TABLE_STATUS_META[table.status];
  const inMoveMode = moveRole !== 'none';
  const hasDiscount = (table.discountAmount || 0) > 0;
  const hasPartialPayment = table.paymentStatus === 'partial';
  const captainTitle = table.captainName
    ? `Captain: ${table.captainName}`
    : 'No captain';
  const summaryLabel =
    table.kind === 'parcel' ? 'Pickup summary' : 'Table summary';
  const customerName = table.customerName?.trim();
  const customerPhone = table.customerPhone?.trim();
  const customerLabel =
    table.kind === 'parcel'
      ? customerName && customerName !== table.name
        ? customerName
        : null
      : customerName || null;

  const handleCardClick = () => {
    if (inMoveMode) {
      if (moveRole === 'dest-invalid' || moveRole === 'dimmed') return;
      onMoveSelect?.(table);
      return;
    }
    onView?.(table);
  };

  const openSummary = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSummaryOpen(true);
  };

  if (!isActive) {
    return (
      <>
        <div
          role="button"
          tabIndex={0}
          onClick={handleCardClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleCardClick();
            }
          }}
          className={`group relative flex flex-col items-center justify-center w-[120px] min-h-[80px] h-auto rounded-xl border border-gray-200 bg-white hover:border-gray-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer text-center px-2.5 py-3 shrink-0 ${moveRingClass(moveRole)}`}
        >
          <TableInfoButton label={summaryLabel} onClick={openSummary} />
          <div className="flex w-full flex-col items-center justify-center gap-1">
            <span className="w-full truncate text-center text-sm font-bold tracking-tight text-gray-800 transition-colors group-hover:text-[#7B1125]">
              {table.name}
            </span>
            {/* Available label on empty table cards
            <div className="flex items-center justify-center gap-1">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gray-400 transition-colors group-hover:bg-[#7B1125]/50" />
              <span className="text-[10px] font-semibold text-gray-500 transition-colors group-hover:text-gray-600">
                Available
              </span>
            </div>
            */}
          </div>
        </div>
        {summaryOpen && (
          <TableSummaryPopup table={table} onClose={() => setSummaryOpen(false)} />
        )}
      </>
    );
  }

  return (
    <>
      <div
        onClick={handleCardClick}
        title={captainTitle}
        className={`group relative flex h-auto min-h-[132px] w-[120px] shrink-0 cursor-pointer flex-col items-center rounded-xl border px-2.5 pb-2 pt-2 text-center shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${statusStyle.borderClass} ${statusStyle.cardClass} ${moveRingClass(moveRole)}`}
      >
        <TableInfoButton label={summaryLabel} onClick={openSummary} />

        {table.kind === 'parcel' && (
          <span
            className="absolute left-1 top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-700"
            title="Pickup order"
          >
            <Package className="h-3.5 w-3.5" strokeWidth={2.2} />
          </span>
        )}
        {table.isGuestQr && table.kind !== 'parcel' && (
          <span
            className="absolute left-1 top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-violet-200 bg-violet-50 text-violet-700"
            title="QR guest order"
          >
            <QrCode className="h-3.5 w-3.5" strokeWidth={2.2} />
          </span>
        )}

        <div className="flex w-full min-w-0 flex-col items-center gap-1 pt-5">
          {table.elapsedMinutes !== undefined && (
            <span className="inline-flex max-w-[calc(100%-2rem)] shrink-0 items-center justify-center truncate rounded-full border border-[#FEE2E2] bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-bold leading-none text-red-800">
              {table.elapsedMinutes} Min
            </span>
          )}

          <span className="w-full shrink-0 truncate text-center text-[15px] font-black leading-5 text-gray-900">
            {table.name}
          </span>

          {customerLabel && (
            <span
              className="w-full shrink-0 truncate text-center text-[13px] font-bold leading-4 text-gray-800"
              title={`NAME: ${customerLabel}`}
            >
              {customerLabel}
            </span>
          )}

          {customerPhone && (
            <span
              className="w-full shrink-0 truncate text-center text-[12px] font-semibold leading-4 text-gray-600"
              title={customerPhone}
            >
              {customerPhone}
            </span>
          )}

          <span
            className={`w-full shrink-0 text-center text-[12px] font-bold leading-4 ${
              hasDiscount && Number(table.amount || 0) === 0
                ? 'text-emerald-800'
                : 'text-red-800'
            }`}
          >
            ₹
            {table.amount !== undefined
              ? table.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })
              : '0.00'}
          </span>

          {hasDiscount && (
            <span
              className="max-w-full shrink-0 truncate rounded bg-emerald-100 px-1.5 py-0.5 text-center text-[8px] font-bold leading-none text-emerald-800"
              title={`${discountSource(table)} · Discount −₹${(table.discountAmount || 0).toFixed(2)}`}
            >
              {table.discountType === 'percentage' &&
              (table.discountValue || 0) > 0
                ? `${table.discountValue}% · `
                : 'Disc · '}
              −₹{(table.discountAmount || 0).toFixed(2)}
            </span>
          )}

          {hasPartialPayment && (
            <span className="max-w-full shrink-0 truncate rounded bg-amber-100 px-1.5 py-0.5 text-center text-[8px] font-bold leading-none text-amber-800">
              Due ₹
              {(table.remainingAmount || 0).toLocaleString('en-IN', {
                minimumFractionDigits: 2,
              })}
            </span>
          )}
        </div>

        {!inMoveMode && isActive && (
          <div className="mt-2 flex w-full shrink-0 items-center justify-center gap-1.5">
            {table.status === 'printed' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSettle?.(table);
                }}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-emerald-300 bg-white text-emerald-700 transition-all hover:bg-emerald-50 hover:shadow-xs cursor-pointer"
                title="Settle payment"
              >
                <Banknote className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPrint?.(table);
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-500 transition-all hover:border-[#7B1125]/30 hover:bg-[#FAF0F1] hover:text-[#7B1125] hover:shadow-xs cursor-pointer"
                  title="Save & print bill"
                >
                  <Printer className="h-3.5 w-3.5" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onView?.(table);
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-500 transition-all hover:border-[#7B1125]/30 hover:bg-[#FAF0F1] hover:text-[#7B1125] hover:shadow-xs cursor-pointer"
                  title="View order"
                >
                  <Eye className="h-4 w-4" strokeWidth={2.2} />
                </button>
              </>
            )}
          </div>
        )}
        {inMoveMode && moveRole === 'source' && (
          <span className="mt-2 shrink-0 text-center text-[9px] font-extrabold uppercase text-[#7B1125]">
            Source
          </span>
        )}
        {inMoveMode && moveRole === 'dest-valid' && (
          <span className="mt-2 shrink-0 text-center text-[9px] font-extrabold uppercase text-emerald-700">
            {table.status === 'blank' ? 'Empty' : 'Merge'}
          </span>
        )}
      </div>
      {summaryOpen && (
        <TableSummaryPopup table={table} onClose={() => setSummaryOpen(false)} />
      )}
    </>
  );
}
