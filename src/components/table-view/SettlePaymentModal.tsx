import { useEffect, useMemo, useState, type ComponentType } from 'react';
import {
  Banknote,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Loader2,
  Plus,
  Smartphone,
  Split,
  Trash2,
  WalletCards,
} from 'lucide-react';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from '../dialog';
import type { PaymentMethod } from '../../services/order';
import { formatSignedMoney, roundMoney } from '../../utils/settlement';
import type { TableViewItem } from './types';

type SettlementMode =
  | 'not_paid'
  | 'cash'
  | 'card'
  | 'due'
  | 'other'
  | 'upi'
  | 'part';

type PartLine = {
  id: string;
  method: PaymentMethod;
  amount: string;
  reference: string;
};

export type SettlementRequest = {
  payments: {
    method: PaymentMethod;
    amount: number;
    reference?: string;
  }[];
  settlementAmount: number;
  customerPaid?: number;
  changeAmount?: number;
  waivedOffAmount?: number;
  partial: boolean;
};

type Props = {
  open: boolean;
  table: TableViewItem | null;
  busy?: boolean;
  /** Prefill settlement amount (e.g. from cart input). */
  initialSettlementAmount?: number | null;
  onClose: () => void;
  onSettle: (request: SettlementRequest) => void;
};

const PAYMENT_TILES: {
  id: SettlementMode;
  label: string;
  icon: ComponentType<{ className?: string }>;
  disabled?: boolean;
}[] = [
  { id: 'not_paid', label: 'Not Paid', icon: CircleDollarSign },
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'due', label: 'Due', icon: Clock3, disabled: true },
  { id: 'other', label: 'Other', icon: WalletCards },
  { id: 'upi', label: 'UPI', icon: Smartphone },
  { id: 'part', label: 'Part / Multi', icon: Split },
];

const PART_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'cash', label: 'Cash' },
  { id: 'card', label: 'Card' },
  { id: 'upi', label: 'UPI' },
  { id: 'other', label: 'Other' },
];

const money = (value: number) =>
  value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const numeric = (value: string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const round2 = roundMoney;

const newPartLine = (method: PaymentMethod = 'cash', amount = ''): PartLine => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  method,
  amount,
  reference: '',
});

export function SettlePaymentModal({
  open,
  table,
  busy,
  initialSettlementAmount,
  onClose,
  onSettle,
}: Props) {
  const [mode, setMode] = useState<SettlementMode>('cash');
  const [settlementInput, setSettlementInput] = useState('');
  const [customerPaidInput, setCustomerPaidInput] = useState('');
  const [reference, setReference] = useState('');
  const [partLines, setPartLines] = useState<PartLine[]>([newPartLine()]);
  const [waiveRemaining, setWaiveRemaining] = useState(true);

  useEffect(() => {
    if (!open) return;
    const remaining = Math.max(
      0,
      Number(table?.remainingAmount ?? table?.amount ?? 0),
    );
    const preset =
      initialSettlementAmount != null &&
      Number.isFinite(initialSettlementAmount) &&
      initialSettlementAmount >= 0
        ? round2(initialSettlementAmount)
        : remaining;
    setMode('cash');
    setSettlementInput(preset.toFixed(2));
    // Customer Paid always starts at 0 — cashier enters cash tendered.
    setCustomerPaidInput('0');
    setReference('');
    setPartLines([newPartLine('cash', remaining > 0 ? '' : '0')]);
    setWaiveRemaining(true);
  }, [
    open,
    table?.id,
    table?.remainingAmount,
    table?.amount,
    initialSettlementAmount,
  ]);

  const amountDue = Math.max(
    0,
    Number(table?.remainingAmount ?? table?.amount ?? 0),
  );
  const isComplimentary = amountDue <= 0;

  const partPayments = useMemo(
    () =>
      partLines
        .map((line) => ({
          method: line.method,
          amount: round2(numeric(line.amount)),
          reference: line.reference.trim() || undefined,
        }))
        .filter((line) => line.amount > 0),
    [partLines],
  );
  const partTotal = round2(
    partPayments.reduce((sum, line) => sum + line.amount, 0),
  );

  const settlementRaw =
    mode === 'part'
      ? partTotal
      : settlementInput.trim() === ''
        ? amountDue
        : numeric(settlementInput);
  const settlementAmount = round2(settlementRaw);
  const effectiveMethod: PaymentMethod =
    mode === 'cash' || mode === 'card' || mode === 'upi' || mode === 'other'
      ? mode
      : 'cash';
  const isCash = mode === 'cash';
  const customerPaid = isCash
    ? round2(
        customerPaidInput.trim() === ''
          ? 0
          : numeric(customerPaidInput),
      )
    : settlementAmount;
  // Cash tender vs settlement: more → return, less → remaining to collect.
  const changeAmount = isCash
    ? Math.max(0, round2(customerPaid - settlementAmount))
    : 0;
  const cashRemainingAmount = isCash
    ? Math.max(0, round2(settlementAmount - customerPaid))
    : 0;
  const remainingAfterPay = Math.max(0, round2(amountDue - settlementAmount));
  // Signed waived: settlement − due (+ over / − shortfall)
  const settlementDelta = round2(settlementAmount - amountDue);
  const waivedOffAmount =
    mode === 'not_paid' || isComplimentary
      ? 0
      : mode === 'part'
        ? waiveRemaining || settlementAmount + 0.001 >= amountDue
          ? settlementDelta
          : 0
        : settlementDelta;

  const validationError = useMemo(() => {
    if (mode === 'not_paid') return null;
    if (isComplimentary) return null;
    if (mode === 'part') {
      if (partLines.some((line) => numeric(line.amount) < 0)) {
        return 'Payment amounts must be ₹0 or more.';
      }
      if (partTotal < 0) return 'Settlement amount must be ₹0 or more.';
      if (partTotal <= 0 && !waiveRemaining) {
        return 'Add at least one payment amount.';
      }
      const cashLines = partLines.filter(
        (line) => line.method === 'cash' && numeric(line.amount) > 0,
      );
      if (cashLines.length > 1) {
        return 'Use one Cash line in multi-pay (combine cash amounts).';
      }
      return null;
    }
    if (settlementAmount < 0) {
      return 'Settlement amount must be ₹0 or more (negative not allowed).';
    }
    if (isCash && customerPaid < 0) {
      return 'Customer paid must be ₹0 or more.';
    }
    return null;
  }, [
    customerPaid,
    isCash,
    isComplimentary,
    mode,
    partLines,
    partTotal,
    settlementAmount,
    waiveRemaining,
  ]);

  const selectMode = (next: SettlementMode) => {
    if (next === 'due') return;
    setMode(next);
    setReference('');
    if (next === 'part') {
      setPartLines([newPartLine('cash', '')]);
      setWaiveRemaining(true);
      return;
    }
    const seed = amountDue.toFixed(2);
    setSettlementInput(seed);
    if (next === 'cash') setCustomerPaidInput('0');
  };

  const submit = () => {
    if (mode === 'not_paid') {
      onClose();
      return;
    }
    if (validationError) return;
    if (isComplimentary) {
      onSettle({
        payments: [
          {
            method: 'other',
            amount: 0,
            reference: 'Complimentary — full discount',
          },
        ],
        settlementAmount: 0,
        waivedOffAmount: 0,
        partial: false,
      });
      return;
    }

    const payments =
      mode === 'part'
        ? partPayments
        : [
            {
              method: effectiveMethod,
              amount: settlementAmount,
              ...(reference.trim() ? { reference: reference.trim() } : {}),
            },
          ];

    onSettle({
      payments:
        payments.length > 0
          ? payments
          : [
              {
                method: effectiveMethod,
                amount: 0,
                reference: 'Full waive',
              },
            ],
      settlementAmount,
      customerPaid,
      changeAmount,
      waivedOffAmount,
      partial:
        mode === 'part' &&
        !waiveRemaining &&
        remainingAfterPay > 0.005,
    });
  };

  return (
    <Dialog
      open={open && !!table}
      onClose={onClose}
      title={
        table
          ? `Settle & Save — ${table.name} [₹${money(amountDue)}]`
          : 'Settle & Save'
      }
      subtitle={
        table
          ? `${table.orderCode ? `Bill No.: ${table.orderCode}` : 'Printed bill'}${
              Number(table.paidAmount || 0) > 0.005
                ? ` · Already paid ₹${money(table.paidAmount || 0)}`
                : ''
            }`
          : undefined
      }
      size="xl"
      closeDisabled={busy}
      footer={
        <>
          <DialogCancelButton disabled={busy} onClick={onClose}>
            Cancel
          </DialogCancelButton>
          <DialogPrimaryButton
            disabled={
              busy ||
              !table?.orderId ||
              (mode !== 'not_paid' && Boolean(validationError))
            }
            onClick={submit}
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin mx-auto" />
            ) : isComplimentary ? (
              'Complete Complimentary Bill'
            ) : mode === 'not_paid' ? (
              'Save without payment'
            ) : mode === 'part' && !waiveRemaining && remainingAfterPay > 0 ? (
              'Save Part Payment'
            ) : (
              'Settle & Save'
            )}
          </DialogPrimaryButton>
        </>
      }
    >
      <div className="space-y-4">
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
            isComplimentary
              ? 'border-emerald-200 bg-emerald-50'
              : 'border-amber-200 bg-amber-50'
          }`}
        >
          <div>
            <p
              className={`text-[10px] font-bold uppercase tracking-wide ${
                isComplimentary ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {isComplimentary ? 'Complimentary Bill' : 'Amount Due'}
            </p>
            <p className="mt-0.5 text-[11px] text-gray-600">
              {isComplimentary
                ? 'No payment required — complete to release table.'
                : 'Waived = settlement − due (+ overpay, − shortfall). Amount must be ₹0+.'}
            </p>
          </div>
          <span className="text-[22px] font-black text-gray-900">
            ₹{money(amountDue)}
          </span>
        </div>

        <div className={isComplimentary ? 'hidden' : 'space-y-2'}>
          <p className="text-[11px] font-bold text-gray-700">Payment Type</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {PAYMENT_TILES.map((tile) => {
              const active = mode === tile.id;
              const Icon = tile.icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={busy || tile.disabled}
                  title={
                    tile.disabled
                      ? 'Due ledger is not configured yet'
                      : tile.id === 'part'
                        ? 'Split across Cash / Card / UPI / Other'
                        : tile.label
                  }
                  onClick={() => selectMode(tile.id)}
                  className={`relative flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 transition-all ${
                    tile.disabled
                      ? 'cursor-not-allowed border-gray-100 bg-gray-50 text-gray-300'
                      : active
                        ? 'cursor-pointer border-[#D90032] bg-[#FFF1F4] text-[#B0002A] shadow-sm'
                        : 'cursor-pointer border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-[10px] font-bold leading-tight text-center">
                    {tile.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {isComplimentary ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-[12px] text-emerald-800">
            Completing this bill marks it paid at ₹0.00 and releases the table.
          </div>
        ) : mode === 'not_paid' ? (
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-[12px] text-gray-600">
            No payment will be recorded. Table stays open for later settlement.
          </div>
        ) : mode === 'part' ? (
          <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[12px] font-bold text-gray-800">
                  Multi payment
                </p>
                <p className="text-[11px] text-gray-500">
                  Add Cash, Card, UPI or Other with different amounts.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setPartLines((prev) => [...prev, newPartLine('upi', '')])
                }
                className="inline-flex items-center gap-1 rounded-md border border-[#D90032] px-2.5 py-1.5 text-[11px] font-bold text-[#B0002A] hover:bg-[#FFF1F4]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add payment
              </button>
            </div>

            <div className="space-y-2">
              {partLines.map((line, index) => {
                const otherTotal = round2(
                  partLines.reduce((sum, row) => {
                    if (row.id === line.id) return sum;
                    return sum + numeric(row.amount);
                  }, 0),
                );
                const fillRemaining = Math.max(0, round2(amountDue - otherTotal));
                return (
                  <div
                    key={line.id}
                    className="rounded-md border border-gray-100 bg-gray-50/80 p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-gray-500">
                        Payment {index + 1}
                      </span>
                      <button
                        type="button"
                        disabled={busy || partLines.length <= 1}
                        onClick={() =>
                          setPartLines((prev) =>
                            prev.filter((row) => row.id !== line.id),
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-red-500 hover:bg-red-50 disabled:opacity-30"
                        title="Remove payment line"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-[140px_1fr]">
                      <select
                        value={line.method}
                        disabled={busy}
                        onChange={(e) => {
                          const method = e.target.value as PaymentMethod;
                          setPartLines((prev) =>
                            prev.map((row) =>
                              row.id === line.id ? { ...row, method } : row,
                            ),
                          );
                        }}
                        className="h-9 rounded-md border border-gray-300 bg-white px-2 text-[12px] font-semibold outline-none focus:border-[#D90032]"
                      >
                        {PART_METHODS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      <div className="relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[12px] text-gray-500">
                          ₹
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.amount}
                          disabled={busy}
                          placeholder="0.00"
                          onChange={(e) => {
                            const value = e.target.value;
                            setPartLines((prev) =>
                              prev.map((row) =>
                                row.id === line.id
                                  ? { ...row, amount: value }
                                  : row,
                              ),
                            );
                          }}
                          className="h-9 w-full rounded-md border border-gray-300 bg-white pl-6 pr-16 text-[12px] font-semibold outline-none focus:border-[#D90032]"
                        />
                        {fillRemaining > 0.005 && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setPartLines((prev) =>
                                prev.map((row) =>
                                  row.id === line.id
                                    ? {
                                        ...row,
                                        amount: fillRemaining.toFixed(2),
                                      }
                                    : row,
                                ),
                              )
                            }
                            className="absolute right-1 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-[9px] font-bold text-[#B0002A] hover:bg-[#FFF1F4]"
                            title={`Fill remaining ₹${money(fillRemaining)}`}
                          >
                            Fill
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={line.reference}
                      disabled={busy}
                      placeholder="Reference / note (optional)"
                      onChange={(e) => {
                        const value = e.target.value;
                        setPartLines((prev) =>
                          prev.map((row) =>
                            row.id === line.id
                              ? { ...row, reference: value }
                              : row,
                          ),
                        );
                      }}
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-2 text-[12px] outline-none focus:border-[#D90032]"
                    />
                  </div>
                );
              })}
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-md border border-gray-200 bg-white px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-gray-500">
                  Collecting
                </p>
                <p className="text-lg font-black text-gray-900">
                  ₹{money(partTotal)}
                </p>
              </div>
              <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-amber-700">
                  Remaining
                </p>
                <p className="text-lg font-black text-amber-800">
                  ₹{money(remainingAfterPay)}
                </p>
              </div>
              <div className="rounded-md border border-violet-200 bg-violet-50 px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-violet-700">
                  Waived Off
                </p>
                <p
                  className={`text-lg font-black ${
                    waivedOffAmount > 0.001
                      ? 'text-emerald-700'
                      : waivedOffAmount < -0.001
                        ? 'text-amber-800'
                        : 'text-violet-800'
                  }`}
                >
                  ₹{formatSignedMoney(waivedOffAmount)}
                </p>
              </div>
            </div>

            {remainingAfterPay > 0.005 && (
              <label className="flex items-start gap-2 rounded-md border border-violet-100 bg-violet-50/60 px-3 py-2.5 text-[12px] text-violet-900">
                <input
                  type="checkbox"
                  checked={waiveRemaining}
                  disabled={busy}
                  onChange={(e) => setWaiveRemaining(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-bold">
                    Apply waived {formatSignedMoney(settlementDelta)} and close bill
                  </span>
                  <span className="block text-[11px] text-violet-700">
                    {waiveRemaining
                      ? 'Shortfall (−) or overpay (+) saved on waived off.'
                      : 'Leave remaining due open (true part payment).'}
                  </span>
                </span>
              </label>
            )}
          </div>
        ) : (
          <div className="grid gap-3 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-[11px] font-bold text-gray-700">
                Settlement Amount
              </span>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
                  ₹
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={settlementInput}
                  disabled={busy}
                  onChange={(event) => {
                    setSettlementInput(event.target.value);
                  }}
                  className="h-10 w-full rounded-md border border-gray-300 pl-7 pr-3 text-sm font-semibold outline-none focus:border-[#D90032]"
                />
              </div>
              <p className="text-[10px] text-gray-500">
                vs due → waived (+ over / − shortfall). Amount ≥ ₹0.
              </p>
            </label>

            {isCash ? (
              <label className="space-y-1.5">
                <span className="text-[11px] font-bold text-gray-700">
                  Customer Paid
                </span>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={customerPaidInput}
                    disabled={busy}
                    placeholder="0"
                    onChange={(event) => setCustomerPaidInput(event.target.value)}
                    className="h-10 w-full rounded-md border border-gray-300 pl-7 pr-3 text-sm font-semibold outline-none focus:border-[#D90032]"
                  />
                </div>
                <p className="text-[10px] text-gray-500">
                  Enter cash received from customer
                </p>
              </label>
            ) : (
              <label className="space-y-1.5">
                <span className="text-[11px] font-bold text-gray-700">
                  Reference / Comments
                </span>
                <input
                  type="text"
                  value={reference}
                  disabled={busy}
                  onChange={(event) => setReference(event.target.value)}
                  placeholder="Optional transaction reference"
                  className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm outline-none focus:border-[#D90032]"
                />
              </label>
            )}

            {isCash && cashRemainingAmount > 0.001 && (
              <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase text-amber-700">
                  Remaining Amount
                </p>
                <p className="mt-0.5 text-lg font-black text-amber-800">
                  ₹{money(cashRemainingAmount)}
                </p>
                <p className="text-[10px] text-amber-700/80">
                  Still needed from customer (settlement − paid)
                </p>
              </div>
            )}

            {isCash && cashRemainingAmount <= 0.001 && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase text-emerald-700">
                  Return Amount
                </p>
                <p className="mt-0.5 text-lg font-black text-emerald-800">
                  ₹{money(changeAmount)}
                </p>
                <p className="text-[10px] text-emerald-700/80">
                  Give back to customer (paid − settlement)
                </p>
              </div>
            )}

            <div
              className={`rounded-md border border-violet-200 bg-violet-50 px-3 py-2.5 ${
                isCash ? '' : 'sm:col-span-2'
              }`}
            >
              <p className="text-[10px] font-bold uppercase text-violet-700">
                Waived Off (settlement − due)
              </p>
              <p
                className={`mt-0.5 text-lg font-black ${
                  waivedOffAmount > 0.001
                    ? 'text-emerald-700'
                    : waivedOffAmount < -0.001
                      ? 'text-amber-800'
                      : 'text-violet-800'
                }`}
              >
                ₹{formatSignedMoney(waivedOffAmount)}
              </p>
            </div>
          </div>
        )}

        {validationError && (
          <p className="text-[11px] font-semibold text-red-600">{validationError}</p>
        )}
      </div>
    </Dialog>
  );
}
