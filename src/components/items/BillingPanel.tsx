import { useState, useMemo, useEffect, useRef } from 'react';
import {
  User,
  Users,
  ConciergeBell,
  Plus,
  Minus,
  X,
  XCircle,
  ChevronUp,
  FilePenLine,
  UtensilsCrossed,
  Check,
  ChevronLeft,
  Loader2,
  Split,
  PauseCircle,
} from 'lucide-react';
import type { Item } from './ItemCard';
import { Button } from '../button/Button';
import { CustomerDetails } from './CustomerDetails';
import type { CustomerDraft } from './CustomerDetails';
import { FormDrawer } from '../form-drawer/FormDrawer';
import { Dialog, DialogCancelButton, DialogPrimaryButton } from '../dialog';
import type { OrderRecord, PaymentMethod, CaptainRecord } from '../../services/order';
import { PICKUP_LABEL } from '../../utils/orderLabels';
import { useAppSelector } from '../../store/hooks';
import { useActiveSpecialNotes } from '../../hooks/useActiveSpecialNotes';
import {
  PAYMENT_TYPE_MASTER_CODE,
  paymentIcon,
  paymentOptionsFromMasters,
  type PaymentOption,
} from '../../utils/paymentMethods';

export interface CartLineAddon {
  addon_item_id: string;
  name: string;
  price: number;
  quantity: number;
}

/** KOT print / kitchen lifecycle mirrored from backend kots.status */
export type CartKotStatus =
  | 'new'
  | 'printed'
  | 'print_failed'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'cancelled';

export interface CartItem {
  lineId: string;
  item: Item;
  quantity: number;
  variantId?: string | null;
  variantName?: string | null;
  unitPrice: number;
  addons: CartLineAddon[];
  addonsTotal: number;
  /** Per-line GST % from menu item tax_codes (0 = no GST). */
  taxPercent?: number;
  orderItemId?: string | null;
  status?: 'new' | 'sent';
  kotId?: string | null;
  /** From linked KOT — drives green KOT vs unsuccessful badge. */
  kotStatus?: CartKotStatus | null;
  /** Per-item kitchen / special note (printed on KOT). */
  notes?: string | null;
}

export interface GstSlabTotal {
  percent: number;
  tax: number;
  cgst: number;
  sgst: number;
  cgstPercent: number;
  sgstPercent: number;
}

export interface BillingTotals {
  subtotal: number;
  discount: number;
  areaDiscount: number;
  areaDiscountPercent: number;
  manualDiscount: number;
  tax: number;
  /** Half of combined GST (CGST). */
  cgst: number;
  /** Half of combined GST (SGST). */
  sgst: number;
  cgstPercent: number;
  sgstPercent: number;
  /** Item-wise GST grouped by rate (for summary). */
  gstSlabs: GstSlabTotal[];
  /** Weighted average rate stored on order.tax_percent. */
  effectiveTaxPercent: number;
  /** Optional service tax amount. */
  serviceTax: number;
  serviceTaxPercent: number;
  delivery: number;
  roundOff: number;
  /** Nearest-rupee auto value (for Auto reset hint). */
  autoRoundOff?: number;
  roundOffIsManual?: boolean;
  total: number;
  totalQty: number;
}

const MAX_QTY = 9999;

function QuantityInput({
  quantity,
  maxQuantity,
  onCommit,
}: {
  quantity: number;
  maxQuantity?: number;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState(String(quantity));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) setDraft(String(quantity));
  }, [quantity]);

  const commit = (raw: string) => {
    const parsed = parseInt(raw.replace(/\D/g, ''), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setDraft(String(quantity));
      return;
    }
    let next = Math.min(MAX_QTY, parsed);
    if (typeof maxQuantity === 'number') next = Math.min(next, maxQuantity);
    onCommit(next);
    setDraft(String(next));
  };

  return (
    <input
      type="number"
      inputMode="numeric"
      min={1}
      max={maxQuantity ?? MAX_QTY}
      step={1}
      value={draft}
      aria-label="Quantity"
      title="Type quantity"
      onFocus={(e) => {
        focusedRef.current = true;
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
        setDraft(digits);
      }}
      onBlur={(e) => {
        focusedRef.current = false;
        commit(e.target.value);
      }}
      onKeyDown={(e) => {
        if (['e', 'E', '+', '-', '.'].includes(e.key)) {
          e.preventDefault();
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          (e.target as HTMLInputElement).blur();
        }
      }}
      className="w-12 h-6 px-1 text-center text-[11px] font-bold text-gray-850 bg-white border border-gray-300 rounded-md outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]/30 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none transition-colors"
    />
  );
}

interface BillingPanelProps {
  cartItems: CartItem[];
  onUpdateQuantity: (lineId: string, delta: number) => void;
  /** Absolute qty (pickup only). */
  onSetQuantity?: (lineId: string, quantity: number) => void;
  onRemoveItem: (lineId: string) => void;
  /** Update special note for a single cart line. */
  onUpdateItemNotes: (lineId: string, notes: string) => void;
  orderMode: 'dine_in' | 'delivery' | 'parcel';
  /** Area name for the current table/order (shown in the amber badge). */
  areaName?: string;
  setOrderMode: (mode: 'dine_in' | 'delivery' | 'parcel') => void;
  showParcelTab?: boolean;
  isPaid: boolean;
  setIsPaid: (paid: boolean) => void;
  onBackToItems?: () => void;

  currentOrder: OrderRecord | null;
  tableLabel?: string;

  discountType: 'flat' | 'percentage';
  discountValue: number;
  discountReason: string;
  onDiscountReasonChange: (reason: string) => void;
  discountAuthorizationPin?: string;
  onDiscountAuthorizationPinChange?: (pin: string) => void;
  twoFactorEnabled?: boolean;
  onDiscountChange: (type: 'flat' | 'percentage', value: number) => void;
  deliveryCharge: number;
  onDeliveryChange: (value: number) => void;
  taxIncluded: boolean;
  onTaxIncludedChange: (included: boolean) => void;
  /** Optional service tax rate (%). 0 = off. */
  serviceTaxPercent: number;
  onServiceTaxPercentChange: (value: number) => void;
  /** null = use auto round-off; number = user override. */
  roundOffManual: number | null;
  onRoundOffChange: (value: number) => void;
  onRoundOffAuto: () => void;
  totals: BillingTotals;

  busy: boolean;
  onSave: () => void | Promise<void>;
  onSaveEbill?: () => void | Promise<void>;
  onSaveSummary: (discountReason?: string, pin?: string) => Promise<boolean>;
  onSaveAndPrint: (method: PaymentMethod | null) => void;
  onFireKot: () => void;
  /**
   * When set, billing is editing an existing KOT from listing:
   * hide KOT fire, show Cancel KOT instead; Save appends to this ticket.
   */
  kotAppend?: { kotId: string; kotNo: number | string } | null;
  onCancelKot?: () => void;
  /** Settled bill opened from live-orders list — show Cancel Order. */
  settledEdit?: boolean;
  onCancelOrder?: () => void;
  /** After bill print — open settlement popup (optional cart amount prefill). */
  onOpenSettle?: (settlementAmount?: number) => void;
  /** Order-edit: apply settlement amount directly (no modal). */
  onUpdateSettlementDirect?: (
    amount: number,
    method: PaymentMethod,
  ) => void | Promise<void>;

  comment: string;
  onCommentChange: (value: string) => void;

  customer: CustomerDraft;
  onCustomerChange: (patch: Partial<CustomerDraft>) => void;
  onCustomerClear: () => void;
  onReorderHistory?: (orderId: string) => void | Promise<void>;

  captains: CaptainRecord[];
  selectedCaptainId: string | null;
  onAssignCaptain: (captainId: string | null) => void;

  isSplitParent?: boolean;
  splitChildren?: OrderRecord[];
  splitClosed?: boolean;
  onSplit?: () => void;
  onHold?: () => void;
  onPaySplitChild?: (child: OrderRecord, method: PaymentMethod) => void;
  onStartNewOrder?: () => void;

  /** Typed temporary-table name. Resolved when Save, Save·Print, KOT, or Save eBill runs. */
  tempTableDraft?: string;
  onTempTableDraftChange?: (value: string) => void;

  isAddingTable?: boolean;
  newTableNo?: string;
  onNewTableNoChange?: (val: string) => void;
  newTableAreaId?: string;
  onNewTableAreaIdChange?: (val: string) => void;
  areas?: { id: string; name: string }[];
  onCancelAddTable?: () => void;
}

export function BillingPanel({
  cartItems,
  onUpdateQuantity,
  onSetQuantity,
  onRemoveItem,
  onUpdateItemNotes,
  orderMode,
  setOrderMode,
  showParcelTab = false,
  isPaid,
  setIsPaid,
  onBackToItems,
  currentOrder,
  tableLabel,
  areaName,
  discountType,
  discountValue,
  discountReason,
  onDiscountReasonChange,
  discountAuthorizationPin = '',
  onDiscountAuthorizationPinChange,
  twoFactorEnabled = false,
  onDiscountChange,
  deliveryCharge,
  onDeliveryChange,
  taxIncluded,
  onTaxIncludedChange,
  serviceTaxPercent,
  onServiceTaxPercentChange,
  roundOffManual,
  onRoundOffChange,
  onRoundOffAuto,
  totals,
  busy,
  onSave,
  onSaveEbill,
  onSaveSummary,
  onSaveAndPrint,
  onFireKot,
  kotAppend = null,
  onCancelKot,
  settledEdit = false,
  onCancelOrder,
  onOpenSettle,
  onUpdateSettlementDirect,
  comment,
  onCommentChange,
  customer,
  onCustomerChange,
  onCustomerClear,
  onReorderHistory,
  captains,
  selectedCaptainId,
  onAssignCaptain,
  isSplitParent = false,
  splitChildren = [],
  splitClosed = false,
  onSplit,
  onHold,
  onPaySplitChild,
  onStartNewOrder,
  tempTableDraft = '',
  onTempTableDraftChange,
  isAddingTable = false,
  newTableNo = '',
  onNewTableNoChange,
  newTableAreaId = '',
  onNewTableAreaIdChange,
  areas = [],
  onCancelAddTable,
}: BillingPanelProps) {
  const paymentTypeMasters = useAppSelector(
    (s) => s.subMasters.byCode[PAYMENT_TYPE_MASTER_CODE] || [],
  );

  const paymentOptions = useMemo<PaymentOption[]>(
    () => paymentOptionsFromMasters(paymentTypeMasters),
    [paymentTypeMasters],
  );

  const [selectedPaymentId, setSelectedPaymentId] = useState<string>('');
  const [cartSettlementAmount, setCartSettlementAmount] = useState('');
  const settlementTouchedRef = useRef(false);
  /** User changed payment type manually — don't overwrite from order until order changes. */
  const paymentTouchedRef = useRef(false);
  const [activeTab, setActiveTab] = useState<'items' | 'customer' | 'waiter'>('items');
  const [showTables, setShowTables] = useState(false);
  const [isCommentDrawerOpen, setIsCommentDrawerOpen] = useState(false);
  const [isAssignDrawerOpen, setIsAssignDrawerOpen] = useState(false);
  const [itemNotesLineId, setItemNotesLineId] = useState<string | null>(null);
  const [itemNotesDraft, setItemNotesDraft] = useState('');
  const { data: activeSpecialNotes = [] } = useActiveSpecialNotes(
    Boolean(itemNotesLineId),
  );
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(false);
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [showDiscountReasonDialog, setShowDiscountReasonDialog] = useState(false);
  const [discountReasonDraft, setDiscountReasonDraft] = useState('');
  const [discountPinDraft, setDiscountPinDraft] = useState('');
  const [discountNeedsReason, setDiscountNeedsReason] = useState(false);
  const [saveAfterDiscountReason, setSaveAfterDiscountReason] = useState(false);
  const [showServiceTaxInput, setShowServiceTaxInput] = useState(false);
  const [showRoundOffInput, setShowRoundOffInput] = useState(false);
  const [summarySnapshot, setSummarySnapshot] = useState<{
    discountType: 'flat' | 'percentage';
    discountValue: number;
    discountReason: string;
    deliveryCharge: number;
    taxIncluded: boolean;
    serviceTaxPercent: number;
    roundOffManual: number | null;
  } | null>(null);

  useEffect(() => {
    paymentTouchedRef.current = false;
  }, [currentOrder?.id]);

  // Prefer the order's recorded payment method (e.g. UPI); fall back to first master (often Cash).
  // If a settled-edit save clears payments, keep the current selection instead of jumping to Cash.
  useEffect(() => {
    if (paymentOptions.length === 0) {
      if (selectedPaymentId) setSelectedPaymentId('');
      return;
    }

    const payments = currentOrder?.payments || [];
    if (payments.length > 0 && !paymentTouchedRef.current) {
      const primary = [...payments].sort(
        (a, b) => Number(b.amount || 0) - Number(a.amount || 0),
      )[0];
      const match = paymentOptions.find((p) => p.method === primary.method);
      if (match && selectedPaymentId !== match.id) {
        setSelectedPaymentId(match.id);
      }
      return;
    }

    if (!paymentOptions.some((p) => p.id === selectedPaymentId)) {
      setSelectedPaymentId(paymentOptions[0].id);
    }
  }, [
    paymentOptions,
    selectedPaymentId,
    currentOrder?.id,
    currentOrder?.payments,
  ]);

  const selectedPayment =
    paymentOptions.find((p) => p.id === selectedPaymentId)?.method ?? null;

  const amountDue = useMemo(() => {
    if (!currentOrder) return Math.max(0, totals.total);
    const total = Number(
      (currentOrder as { display_total?: number }).display_total ??
        currentOrder.total ??
        totals.total,
    );
    // Settled order edit: settlement field shows full bill total (replace payment).
    if (
      settledEdit &&
      (currentOrder.status === 'paid' || currentOrder.payment_status === 'paid')
    ) {
      return Math.max(0, totals.total > 0 ? totals.total : total);
    }
    const paid = Number(currentOrder.paid_amount || 0);
    const waived = Number(currentOrder.waived_off_amount || 0);
    // Signed waived: remaining = total − paid + waived
    return Math.max(0, total - paid + waived);
  }, [currentOrder, totals.total, settledEdit]);

  const hasUnsentItems =
    cartItems.some((line) => line.status === 'new') ||
    (currentOrder?.items || []).some((item) => item.status === 'new');

  const canSettle =
    Boolean(onOpenSettle || onUpdateSettlementDirect) &&
    Boolean(currentOrder?.id) &&
    (settledEdit
      ? // Order-edit: always allow changing settlement amount on settled bills.
        currentOrder?.status === 'printed' ||
        currentOrder?.status === 'paid' ||
        (currentOrder?.status === 'saved' && currentOrder?.bill_no != null) ||
        currentOrder?.payment_status === 'paid'
      : !hasUnsentItems &&
        currentOrder?.status === 'printed' &&
        currentOrder?.payment_status !== 'paid');

  useEffect(() => {
    settlementTouchedRef.current = false;
  }, [currentOrder?.id]);

  useEffect(() => {
    if (!canSettle) {
      setCartSettlementAmount('');
      settlementTouchedRef.current = false;
      return;
    }
    // Don't overwrite while the user is typing a custom settlement amount.
    if (settlementTouchedRef.current && settledEdit) return;
    setCartSettlementAmount(amountDue > 0 ? amountDue.toFixed(2) : '0');
  }, [canSettle, amountDue, currentOrder?.id, totals.total, settledEdit]);

  const paymentGridClass = useMemo(() => {
    const n = paymentOptions.length;
    if (n <= 1) return 'grid-cols-1';
    if (n === 2) return 'grid-cols-2';
    if (n === 3) return 'grid-cols-3';
    if (n === 4) return 'grid-cols-2 sm:grid-cols-4';
    return 'grid-cols-2 sm:grid-cols-3';
  }, [paymentOptions.length]);

  const tableNumber =
    orderMode === 'parcel'
      ? PICKUP_LABEL
      : orderMode === 'delivery'
        ? 'Delivery'
        : tableLabel || currentOrder?.table?.table_no || currentOrder?.temp_table_label || '—';
  const hasSelectedTable = Boolean(
    tableLabel || currentOrder?.table?.table_no || currentOrder?.temp_table_label || currentOrder?.table_id,
  );
  
  useEffect(() => {
    setShowTables(!hasSelectedTable);
  }, [hasSelectedTable]);

  const displayAreaName =
    areaName?.trim() ||
    currentOrder?.area?.name?.trim() ||
    (orderMode === 'parcel' ? PICKUP_LABEL : orderMode === 'delivery' ? 'Delivery' : '—');
  const empty = cartItems.length === 0;
  const isHeldOrder = currentOrder?.status === 'held';
  const isPrintedBill =
    currentOrder?.status === 'printed' && !kotAppend && !settledEdit;
  const allSplitChildrenPaid =
    splitChildren.length > 0 &&
    splitChildren.every((c) => c.status === 'paid' || c.payment_status === 'paid');
  const splitSettled = splitClosed || allSplitChildrenPaid;

  const openSummary = () => {
    setSummarySnapshot({
      discountType,
      discountValue,
      discountReason,
      deliveryCharge,
      taxIncluded,
      serviceTaxPercent,
      roundOffManual,
    });
    setIsSummaryExpanded(true);
  };

  const closeSummary = () => {
    if (summarySnapshot) {
      onDiscountChange(
        summarySnapshot.discountType,
        summarySnapshot.discountValue,
      );
      onDiscountReasonChange(summarySnapshot.discountReason);
      onDeliveryChange(summarySnapshot.deliveryCharge);
      onTaxIncludedChange(summarySnapshot.taxIncluded);
      onServiceTaxPercentChange(summarySnapshot.serviceTaxPercent);
      if (summarySnapshot.roundOffManual === null) {
        onRoundOffAuto();
      } else {
        onRoundOffChange(summarySnapshot.roundOffManual);
      }
    }
    setSummarySnapshot(null);
    setShowDiscountInput(false);
    setShowDiscountReasonDialog(false);
    setDiscountPinDraft('');
    onDiscountAuthorizationPinChange?.('');
    setDiscountNeedsReason(false);
    setSaveAfterDiscountReason(false);
    setShowServiceTaxInput(false);
    setShowRoundOffInput(false);
    setIsSummaryExpanded(false);
  };

  const persistSummary = async (reason?: string, pin?: string) => {
    const saved = await onSaveSummary(reason, pin);
    if (!saved) return;
    onDiscountAuthorizationPinChange?.('');
    setSummarySnapshot(null);
    setShowDiscountInput(false);
    setDiscountNeedsReason(false);
    setShowServiceTaxInput(false);
    setShowRoundOffInput(false);
    setIsSummaryExpanded(false);
  };

  const saveSummary = async () => {
    if (
      totals.manualDiscount > 0 &&
      (discountNeedsReason ||
        !discountReason.trim() ||
        (twoFactorEnabled && !discountAuthorizationPin))
    ) {
      setDiscountReasonDraft(twoFactorEnabled ? discountReason : '');
      setDiscountPinDraft('');
      setSaveAfterDiscountReason(true);
      setShowDiscountReasonDialog(true);
      return;
    }
    await persistSummary(discountReason, discountAuthorizationPin);
  };

  const requestDiscountReason = () => {
    if (totals.manualDiscount <= 0) {
      setShowDiscountInput(false);
      return;
    }
    if (twoFactorEnabled || discountNeedsReason || !discountReason.trim()) {
      setDiscountReasonDraft(twoFactorEnabled ? discountReason : '');
      setDiscountPinDraft('');
      setSaveAfterDiscountReason(false);
      setShowDiscountReasonDialog(true);
      return;
    }
    setShowDiscountInput(false);
  };

  const confirmDiscountReason = async () => {
    const reason = discountReasonDraft.trim();
    if (!reason) return;
    if (twoFactorEnabled && !/^\d{4}$/.test(discountPinDraft)) return;
    onDiscountReasonChange(reason);
    onDiscountAuthorizationPinChange?.(twoFactorEnabled ? discountPinDraft : '');
    setDiscountNeedsReason(false);
    setShowDiscountReasonDialog(false);
    setShowDiscountInput(false);
    if (saveAfterDiscountReason) {
      setSaveAfterDiscountReason(false);
      await persistSummary(reason, twoFactorEnabled ? discountPinDraft : undefined);
    }
  };

  return (
    <div className="w-full lg:w-[420px] xl:w-[460px] bg-white rounded-lg border border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col h-full overflow-hidden lg:shrink-0">
      {/* Dine In / Delivery Tabs */}
      <div className="flex shrink-0 h-11 border-b border-gray-200 bg-white">
        {onBackToItems && (
          <button
            type="button"
            onClick={onBackToItems}
            className="lg:hidden px-3 border-r border-gray-200 flex items-center justify-center text-[#7B1125] hover:bg-gray-50 shrink-0 cursor-pointer transition-colors"
            title="Back to Items"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setOrderMode('dine_in')}
          className={`flex-1 relative flex items-center justify-center text-[11px] font-medium transition-all duration-200 cursor-pointer ${
            orderMode === 'dine_in'
              ? 'bg-[#FAF0F1] text-[#7B1125] font-bold uppercase'
              : 'bg-white text-gray-650 hover:bg-gray-50 hover:text-gray-950'
          }`}
        >
          {orderMode === 'dine_in' && <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#7B1125]" />}
          <span>Dine In</span>
        </button>
        <button
          type="button"
          onClick={() => setOrderMode('delivery')}
          className={`flex-1 relative flex items-center justify-center text-[11px] font-medium transition-all duration-200 cursor-pointer ${
            orderMode === 'delivery'
              ? 'bg-[#FAF0F1] text-[#7B1125] font-bold uppercase'
              : 'bg-white text-gray-650 hover:bg-gray-50 hover:text-gray-950'
          }`}
        >
          {orderMode === 'delivery' && <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#7B1125]" />}
          <span>Delivery</span>
        </button>
        {showParcelTab && (
          <button
            type="button"
            onClick={() => setOrderMode('parcel')}
            className={`flex-1 relative flex items-center justify-center text-[11px] font-medium transition-all duration-200 cursor-pointer ${
              orderMode === 'parcel'
                ? 'bg-[#FAF0F1] text-[#7B1125] font-bold uppercase'
                : 'bg-white text-gray-650 hover:bg-gray-50 hover:text-gray-950'
            }`}
          >
            {orderMode === 'parcel' && <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#7B1125]" />}
            <span>{PICKUP_LABEL}</span>
          </button>
        )}
      </div>

      {/* Quick controls */}
      <div className="flex items-stretch h-11 border-b border-gray-200 shrink-0 bg-white">
        <button
          onClick={() => {
            setActiveTab('items');
            setShowTables((prev) => !prev);
          }}
          className={`w-11 h-full border-r border-gray-200 flex flex-col items-center justify-center transition-all shrink-0 select-none cursor-pointer ${
            activeTab === 'items' ? 'bg-white relative z-10' : 'hover:bg-gray-50'
          }`}
        >
          <UtensilsCrossed className={`w-3.5 h-3.5 ${activeTab === 'items' ? 'text-[#7B1125]' : 'text-gray-500'}`} />
          <span className={`text-[9px] font-bold leading-none mt-0.5 ${activeTab === 'items' ? 'text-[#7B1125]' : 'text-red-650'}`}>{tableNumber}</span>
        </button>

        <button
          onClick={() => setActiveTab('customer')}
          className={`w-11 h-full border-r border-gray-200 flex items-center justify-center transition-all shrink-0 cursor-pointer ${
            activeTab === 'customer' ? 'bg-white' : 'hover:bg-gray-50'
          }`}
          title="Customer Details"
        >
          <div className="relative">
            <User className={`w-4 h-4 ${activeTab === 'customer' ? 'text-[#7B1125]' : 'text-gray-600'}`} />
            {(currentOrder?.customer || customer.phone) && (
              <div className="absolute -bottom-1.5 -right-1.5 bg-emerald-500 text-white rounded-full p-0.5">
                <Check className="w-2 h-2" strokeWidth={4} />
              </div>
            )}
          </div>
        </button>

        <button
          onClick={() => setActiveTab('waiter')}
          className={`w-11 h-full border-r border-gray-200 flex items-center justify-center transition-all shrink-0 cursor-pointer ${
            activeTab === 'waiter' ? 'bg-white' : 'hover:bg-gray-50'
          }`}
          title="Person"
        >
          <Users className={`w-4 h-4 ${activeTab === 'waiter' ? 'text-[#7B1125]' : 'text-gray-500'}`} />
        </button>

        <button
          onClick={() => setIsCommentDrawerOpen(true)}
          className="w-11 h-full border-r border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors shrink-0 cursor-pointer"
          title="Notes"
        >
          <FilePenLine className={`w-4 h-4 ${comment ? 'text-[#7B1125]' : 'text-gray-500'}`} />
        </button>

        <button
          onClick={() => setIsAssignDrawerOpen(true)}
          className="w-11 h-full border-r border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors shrink-0 cursor-pointer"
          title="Assign Captain"
        >
          <div className="relative">
            <ConciergeBell className={`w-4 h-4 ${selectedCaptainId ? 'text-[#7B1125]' : 'text-gray-500'}`} />
            {selectedCaptainId && (
              <div className="absolute -bottom-1.5 -right-1.5 bg-emerald-500 text-white rounded-full p-0.5">
                <Check className="w-2 h-2" strokeWidth={4} />
              </div>
            )}
          </div>
        </button>

        <div className="flex-1 bg-white flex items-center px-2">
          {currentOrder && (
            <span className="text-[9px] font-bold text-gray-500 truncate">
              {currentOrder.bill_no != null
                ? `Bill ${currentOrder.bill_no}`
                : `Order ${currentOrder.order_no}`}
            </span>
          )}
        </div>

        <div
          className="min-w-[3rem] max-w-[5rem] h-full px-1.5 bg-amber-500 text-white text-[11px] font-bold flex items-center justify-center uppercase shrink-0 select-none"
          title={displayAreaName}
        >
          <span className="truncate w-full text-center leading-none">{displayAreaName}</span>
        </div>
      </div>

      {kotAppend && (
        <div className="px-3 py-1.5 bg-sky-50 border-b border-sky-200 text-[10px] font-bold text-sky-900 shrink-0">
          Editing KOT #{kotAppend.kotNo}
          <span className="font-semibold text-sky-700">
            {' '}
            · New items keep this KOT no. · KOT / Save·Print prints only new items
          </span>
        </div>
      )}

      {settledEdit && !kotAppend && (
        <div className="px-3 py-1.5 bg-amber-50 border-b border-amber-200 text-[10px] font-bold text-amber-900 shrink-0 flex items-center justify-between gap-2">
          <span>
            Order edit — save keeps this bill settled · edit items, KOT, or update
            settlement
          </span>
          {onCancelOrder && (
            <button
              type="button"
              onClick={onCancelOrder}
              disabled={busy}
              className="shrink-0 px-2 py-0.5 rounded-md border border-rose-600 text-rose-700 bg-white hover:bg-rose-50 text-[10px] font-extrabold cursor-pointer disabled:opacity-50"
            >
              Cancel Order
            </button>
          )}
        </div>
      )}

      {activeTab === 'customer' && (
        <div className="bg-white shrink-0">
          <CustomerDetails
            value={customer}
            onChange={onCustomerChange}
            onClear={onCustomerClear}
            onReorderHistory={onReorderHistory}
          />
        </div>
      )}

      {activeTab === 'waiter' && (
        <div className="bg-white shrink-0 p-3 border-b border-gray-200 flex items-center gap-3">
          <label className="text-[11px] font-bold text-gray-800">Please Enter No. of Person</label>
          <input
            type="text"
            className="w-12 h-7 px-2 border border-gray-200 rounded text-[11px] text-center font-bold focus:outline-none focus:border-[#7B1125]"
          />
        </div>
      )}

      {isHeldOrder && (
        <div className="px-3 py-1.5 bg-amber-50 border-b border-amber-200 flex items-center gap-1.5 shrink-0 select-none">
          <PauseCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span className="text-[10px] font-bold text-amber-800">
            {orderMode === 'dine_in'
              ? 'Bill on hold — select a table, then Save / KOT / Save·Print to put it back on that table.'
              : 'Bill on hold — Save / KOT / Save·Print to unhold and return it to the floor.'}
          </span>
        </div>
      )}

      {/* Add Table / Available Tables — dine-in only */}
      {orderMode === 'dine_in' && isAddingTable ? (
        <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 shrink-0">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              placeholder="Table No *"
              value={newTableNo}
              onChange={(e) => onNewTableNoChange?.(e.target.value)}
              className="flex-1 min-w-0 h-7 px-2 text-[11px] border border-gray-300 rounded focus:outline-none focus:border-[#7B1125] bg-white"
              autoFocus
            />
            <select
              value={newTableAreaId}
              onChange={(e) => onNewTableAreaIdChange?.(e.target.value)}
              className="w-28 h-7 px-1.5 text-[11px] border border-gray-300 rounded bg-white focus:outline-none focus:border-[#7B1125] cursor-pointer"
            >
              <option value="">No Area</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onCancelAddTable}
              className="w-7 h-7 flex items-center justify-center border border-gray-300 rounded text-gray-500 hover:bg-gray-100 shrink-0 cursor-pointer bg-white"
              title="Cancel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : orderMode === 'dine_in' && showTables ? (
        <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 shrink-0">
          <input
            value={tempTableDraft}
            onChange={(e) => onTempTableDraftChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault();
            }}
            maxLength={40}
            placeholder="Temp table"
            aria-label="Temporary table"
            className="w-full h-7 px-2 text-[11px] border border-gray-300 rounded focus:outline-none focus:border-[#7B1125] bg-white"
          />
        </div>
      ) : null}

      {/* Column headers */}
      <div className="px-3 py-1.5 bg-gray-100 border-b border-gray-200 grid grid-cols-[30px_1fr_84px_74px] gap-2 items-center text-[10px] font-bold text-gray-500 uppercase tracking-wider shrink-0 select-none">
        <div></div>
        <div className="text-left pl-1">Items</div>
        <div className="text-center">Qty.</div>
        <div className="text-right">Price</div>
      </div>

      {/* Cart list */}
      <div className="flex-1 overflow-y-auto divide-y divide-gray-100 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
        {isSplitParent && (splitChildren.length > 0 || splitSettled) ? (
          <div className="p-3 space-y-2">
            {splitSettled ? (
              <div className="p-4 rounded-lg border border-emerald-300 bg-emerald-50 text-center space-y-2">
                <p className="text-[12px] font-extrabold text-emerald-800">All split bills paid</p>
                <p className="text-[10px] text-emerald-700">
                  Table {tableNumber} is released and ready for the next order.
                </p>
                {onStartNewOrder && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={onStartNewOrder}
                    className="w-full mt-1 !text-[11px] cursor-pointer"
                  >
                    Start new order
                  </Button>
                )}
              </div>
            ) : (
              <>
                <p className="text-[10px] font-bold text-amber-700 uppercase tracking-wide">
                  Split bills — pay each bill to release the table
                </p>
                {splitChildren.map((child) => {
              const paid = child.status === 'paid' || child.payment_status === 'paid';
              const itemCount = (child.items ?? []).filter((i) => i.status !== 'cancelled').length;
              return (
                <div
                  key={child.id}
                  className={`p-3 rounded-lg border ${paid ? 'border-emerald-200 bg-emerald-50/40' : 'border-gray-200 bg-white'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[12px] font-extrabold text-gray-900">
                        {child.split_label || `Bill ${child.split_index}`}
                      </div>
                      <div className="text-[10px] text-gray-500 mt-0.5">
                        {itemCount} items ·{' '}
                        {child.bill_no != null ? child.bill_no : child.order_no}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[14px] font-black text-[#7B1125]">₹{Number(child.total).toFixed(0)}</div>
                      {paid && (
                        <span className="text-[9px] font-bold text-emerald-600 uppercase">Paid</span>
                      )}
                    </div>
                  </div>
                  {!paid && onPaySplitChild && (
                    <Button
                      variant="primary"
                      size="xs"
                      disabled={busy || (isPaid && !selectedPayment)}
                      onClick={() => onPaySplitChild(child, selectedPayment || 'cash')}
                      className="w-full mt-2 !text-[10px] cursor-pointer"
                    >
                      {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : isPaid ? 'Pay · Print' : 'Generate Bill · Print'}
                    </Button>
                  )}
                </div>
              );
            })}
              </>
            )}
          </div>
        ) : !empty ? (
          cartItems.map((line) => {
            const rowUnit = line.unitPrice + line.addonsTotal;
            const rowTotal = rowUnit * line.quantity;
            const sent = line.status === 'sent';
            const kotStatus = line.kotStatus || null;
            const kotPrinted =
              kotStatus === 'printed' ||
              kotStatus === 'preparing' ||
              kotStatus === 'ready' ||
              kotStatus === 'served';
            const kotFailed = kotStatus === 'print_failed';
            const kotPending = sent && !kotPrinted && !kotFailed;
            const itemNote = (line.notes || '').trim();
            return (
              <div key={line.lineId} className="px-3 py-1.5 grid grid-cols-[30px_1fr_84px_74px] gap-2 items-center hover:bg-gray-50/50 transition-colors group">
                <button
                  onClick={() => onRemoveItem(line.lineId)}
                  className="w-6 h-6 flex items-center justify-center transition-colors shrink-0 active:scale-90 text-red-500 hover:text-red-700 cursor-pointer"
                  title={
                    sent
                      ? 'Remove kitchen item — reason required now'
                      : 'Remove Item'
                  }
                >
                  <XCircle className="w-[17px] h-[17px] fill-red-50 stroke-red-500" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setItemNotesLineId(line.lineId);
                    setItemNotesDraft(line.notes || '');
                  }}
                  className="min-w-0 text-left pl-1 cursor-pointer rounded-md hover:bg-gray-100/80 active:bg-gray-100 py-0.5 -my-0.5 transition-colors"
                  title="Tap to add item note"
                >
                  <span className="text-[12px] font-semibold text-gray-800 break-words leading-tight flex items-start gap-1">
                    <span className="min-w-0 flex-1">
                      {line.item.name}
                      {kotPrinted && (
                        <span className="ml-1 text-[8px] text-emerald-600 font-bold uppercase">KOT</span>
                      )}
                      {kotFailed && (
                        <span
                          className="ml-1 text-[8px] text-red-600 font-bold uppercase"
                          title="KOT print unsuccessful — press KOT to retry"
                        >
                          UNSUCCESSFUL
                        </span>
                      )}
                      {kotPending && (
                        <span
                          className="ml-1 text-[8px] text-amber-600 font-bold uppercase"
                          title="KOT fired — waiting for print confirmation"
                        >
                          PRINTING
                        </span>
                      )}
                    </span>
                    <FilePenLine
                      className={`w-3 h-3 shrink-0 mt-0.5 ${
                        itemNote ? 'text-[#7B1125]' : 'text-gray-300'
                      }`}
                    />
                  </span>
                  {(line.variantName || line.addons.length > 0) && (
                    <span className="text-[9.5px] text-gray-400 leading-tight block">
                      {[line.variantName, ...line.addons.map((a) => (a.quantity > 1 ? `${a.name} x${a.quantity}` : a.name))]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  )}
                  {itemNote ? (
                    <span className="text-[9.5px] text-[#7B1125]/80 leading-tight block mt-0.5 line-clamp-2">
                      Note: {itemNote}
                    </span>
                  ) : null}
                </button>

                <div className="flex items-center justify-center gap-1">
                  <button
                    onClick={() => onUpdateQuantity(line.lineId, -1)}
                    className="w-5 h-5 flex items-center justify-center border border-gray-200 rounded-md bg-white text-gray-600 transition-colors active:scale-90 hover:bg-gray-50 cursor-pointer"
                    title={
                      sent
                        ? 'Reduce qty — reason asked on Save'
                        : 'Decrease quantity'
                    }
                  >
                    <Minus className="w-2.5 h-2.5" />
                  </button>
                  {onSetQuantity ? (
                    <QuantityInput
                      quantity={line.quantity}
                      maxQuantity={sent ? line.quantity : undefined}
                      onCommit={(next) => onSetQuantity(line.lineId, next)}
                    />
                  ) : (
                    <span className="w-10 text-center text-[11px] font-bold text-gray-850 select-none">{line.quantity}</span>
                  )}
                  <button
                    onClick={() => onUpdateQuantity(line.lineId, 1)}
                    disabled={sent}
                    className={`w-5 h-5 flex items-center justify-center border border-gray-200 rounded-md bg-white text-gray-600 transition-colors active:scale-90 ${sent ? 'opacity-40 cursor-not-allowed' : 'hover:bg-gray-50 cursor-pointer'}`}
                    title={sent ? 'Cannot increase after KOT' : 'Increase quantity'}
                  >
                    <Plus className="w-2.5 h-2.5" />
                  </button>
                </div>

                <div className="text-right flex flex-col justify-center">
                  <span className="text-[11.5px] font-bold text-gray-800">{rowTotal.toFixed(2)}</span>
                  <span className="text-[9.5px] text-gray-400 font-bold leading-none mt-0.5">{rowUnit.toFixed(2)}</span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center h-full min-h-[160px] p-6 text-center text-gray-400">
            <span className="text-[11px] font-medium">
              {isSplitParent ? 'All items assigned to split bills' : 'Cart is empty'}
            </span>
            <span className="text-[10px] text-gray-400 mt-0.5">
              {isSplitParent ? 'Use the bills above to settle payment' : 'Click item cards to add items'}
            </span>
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="relative shrink-0 border-t border-gray-200 bg-white">
        <div className="p-1.5 bg-gray-50/50 space-y-1.5">
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={openSummary}
                className="font-bold cursor-pointer !text-[8.5px] sm:!text-[9px] xl:!text-[9.5px] !px-2.5 rounded-md flex items-center gap-1"
                title="Show detailed billing summary"
              >
                <span>View more</span>
                <ChevronUp className="w-3 h-3 stroke-[2.5]" />
              </Button>

              {totals.discount > 0 && (
                <span
                  className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-[8.5px] font-extrabold text-emerald-700"
                  title={`Applied discount ₹${totals.discount.toFixed(2)}`}
                >
                  Discount −₹{totals.discount.toFixed(2)}
                </span>
              )}

              {activeTab !== 'customer' && (
                <div className="flex items-center gap-1 ml-0.5 select-none">
                  <input
                    id="its-paid"
                    type="checkbox"
                    checked={isPaid}
                    onChange={(e) => setIsPaid(e.target.checked)}
                    className="w-3.5 h-3.5 border-gray-300 rounded text-[#7B1125] focus:ring-[#7B1125] cursor-pointer"
                  />
                  <label htmlFor="its-paid" className="text-[9px] sm:text-[9.5px] text-gray-700 font-bold cursor-pointer whitespace-nowrap">
                    It's Paid
                  </label>
                </div>
              )}
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] text-gray-500 font-bold">Total:</span>
              <span className="text-[16px] font-black text-gray-900 tracking-tight">
                ₹
                {(isSplitParent
                  ? splitChildren
                      .filter((c) => c.status !== 'paid')
                      .reduce((s, c) => s + Number(c.total), 0)
                  : totals.total
                ).toFixed(0)}
              </span>
            </div>
          </div>

          {activeTab !== 'customer' && (
            paymentOptions.length > 0 ? (
              <div className={`grid ${paymentGridClass} gap-1 px-1`}>
                {paymentOptions.map((opt) => {
                  const active = selectedPaymentId === opt.id;
                  const Icon = paymentIcon(opt.method);
                  return (
                    <Button
                      key={opt.id}
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        paymentTouchedRef.current = true;
                        setSelectedPaymentId(opt.id);
                      }}
                      title={opt.name}
                      className={`w-full min-w-0 font-bold select-none cursor-pointer transition-all border rounded-md flex items-center justify-between gap-1 px-1.5 sm:px-2 !text-[8px] sm:!text-[8.5px] xl:!text-[9px] ${
                        active
                          ? '!bg-emerald-50 !border-emerald-500 !text-emerald-700'
                          : 'bg-white text-gray-500 border-gray-200 hover:text-gray-700'
                      }`}
                    >
                      <div className="flex items-center gap-1 min-w-0">
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-emerald-600' : 'text-gray-400'}`}
                        />
                        <span className="truncate">{opt.name}</span>
                      </div>
                      {active && <Check className="w-3 h-3 text-emerald-700 shrink-0" />}
                    </Button>
                  );
                })}
              </div>
            ) : (
              <p className="px-2 text-[10px] text-gray-400 font-medium">
                No payment types configured in masters (PAYMENT_TYPE).
              </p>
            )
          )}

          {canSettle && activeTab !== 'customer' && (
            <div className="mx-1 space-y-1.5 rounded-md border border-emerald-200 bg-emerald-50/80 px-2 py-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[9px] font-extrabold uppercase tracking-wide text-emerald-800">
                  Settlement
                </p>
                <p className="text-[10px] font-bold text-emerald-700">
                  {settledEdit ? 'Bill' : 'Due'} ₹
                  {amountDue.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                  })}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <label className="shrink-0 text-[9px] font-bold text-gray-600 whitespace-nowrap">
                  Amount
                </label>
                <div className="relative min-w-0 flex-1">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">
                    ₹
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={cartSettlementAmount}
                    onChange={(e) => {
                      settlementTouchedRef.current = true;
                      setCartSettlementAmount(e.target.value);
                    }}
                    disabled={busy}
                    className="w-full rounded-md border border-gray-200 bg-white py-1 pl-5 pr-2 text-[11px] font-bold text-gray-800 outline-none focus:border-[#7B1125] disabled:opacity-60"
                    placeholder="0.00"
                  />
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={
                    busy ||
                    (cartSettlementAmount.trim() !== '' &&
                      Number(cartSettlementAmount) < 0) ||
                    (settledEdit &&
                      !onUpdateSettlementDirect &&
                      !onOpenSettle)
                  }
                  onClick={() => {
                    const raw = cartSettlementAmount.trim();
                    const amount =
                      raw === ''
                        ? amountDue
                        : Math.max(0, Number(raw) || 0);
                    const method = selectedPayment || 'cash';
                    // Prefer in-cart settle (no popup). Modal only if parent wires onOpenSettle alone.
                    if (onUpdateSettlementDirect) {
                      void onUpdateSettlementDirect(amount, method);
                      return;
                    }
                    onOpenSettle?.(amount);
                  }}
                  className="shrink-0 !px-2.5 !text-[8.5px] xl:!text-[9px] cursor-pointer rounded-md"
                  title={
                    settledEdit
                      ? 'Update settlement amount on this bill'
                      : onUpdateSettlementDirect
                        ? 'Settle with selected payment type'
                        : 'Open settlement — cash return, multi pay & waive'
                  }
                >
                  {settledEdit ? 'Update Amount' : 'Settle & Save'}
                </Button>
              </div>
              {settledEdit && (
                <p className="text-[9px] text-emerald-800/80 font-medium">
                  Change amount above and tap Update Amount
                  {selectedPayment ? ` (${selectedPayment})` : ''}.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Action buttons */}
      <div className="border-t border-gray-200 p-1.5 bg-white shrink-0">
        {isSplitParent ? (
          splitSettled ? (
            <p className="text-center text-[9px] text-emerald-600 font-bold py-1">
              Table released — no further save needed.
            </p>
          ) : (
            <p className="text-center text-[9px] text-gray-500 font-medium py-1">
              Pay each split bill below. Table releases automatically when all are paid.
            </p>
          )
        ) : isPrintedBill ? (
          <div className="grid grid-cols-3 gap-1">
            <Button
              variant="primary"
              size="sm"
              disabled={busy || empty}
              onClick={onSave}
              className="w-full !px-0.5 !text-[8px] xl:!text-[9px] cursor-pointer rounded-md"
              title="Save this printed bill"
            >
              {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={busy || empty}
              onClick={() => onSaveEbill?.()}
              className="w-full !px-0.5 !text-[8px] xl:!text-[9px] cursor-pointer rounded-md"
              title="Re-save electronic bill (already printed)"
            >
              Save eBill
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={busy || !onCancelOrder}
              onClick={onCancelOrder}
              className="w-full !px-0.5 !text-[8px] xl:!text-[9px] cursor-pointer rounded-md border-rose-600 text-rose-700 hover:bg-rose-50"
              title="Cancel this bill"
            >
              Cancel
            </Button>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="grid grid-cols-3 gap-1">
              <Button
                variant="primary"
                size="sm"
                disabled={busy || empty}
                onClick={() => {
                  // Settled edit: Save also re-applies payment (reopen clears payments).
                  if (settledEdit && onUpdateSettlementDirect) {
                    const raw = cartSettlementAmount.trim();
                    const amount =
                      raw === ''
                        ? amountDue
                        : Math.max(0, Number(raw) || 0);
                    void onUpdateSettlementDirect(
                      amount,
                      selectedPayment || 'cash',
                    );
                    return;
                  }
                  void onSave();
                }}
                className="w-full !px-0.5 !text-[8px] xl:!text-[9px] cursor-pointer rounded-md flex items-center justify-center gap-1"
                title={
                  settledEdit
                    ? 'Save items and keep settlement with selected payment'
                    : 'Save current order'
                }
              >
                {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save'}
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || empty || (isPaid && !selectedPayment)}
                onClick={() => onSaveAndPrint(isPaid ? selectedPayment : null)}
                className="w-full !px-0.5 !text-[8px] xl:!text-[9px] cursor-pointer rounded-md"
                title="Save order, print bill, then settle"
              >
                {isPaid ? 'Pay·Print' : 'Save·Print'}
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || empty}
                onClick={onFireKot}
                className="w-full !px-0.5 !text-[8px] xl:!text-[9px] cursor-pointer !bg-slate-700 hover:!bg-slate-800 text-white border-0 rounded-md"
                title={
                  kotAppend
                    ? `Print new items on KOT #${kotAppend.kotNo}`
                    : 'Send new items to kitchen (KOT)'
                }
              >
                KOT
              </Button>
            </div>
            <div className={`grid gap-1 ${kotAppend ? 'grid-cols-4' : 'grid-cols-3'}`}>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || empty || !onSaveEbill}
                onClick={() => onSaveEbill?.()}
                className="w-full !px-0.5 !text-[8px] xl:!text-[9px] cursor-pointer rounded-md"
                title="Save electronic bill (counts as printed) and unlock settlement"
              >
                Save eBill
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busy || empty || !onHold || isHeldOrder}
                onClick={onHold}
                className={`w-full !px-0.5 !text-[8px] xl:!text-[9px] cursor-pointer rounded-md flex items-center justify-center gap-0.5 ${
                  isHeldOrder
                    ? 'border-amber-500 !bg-amber-100 !text-amber-800'
                    : 'border-amber-500 text-amber-700 hover:bg-amber-50'
                }`}
                title={
                  isHeldOrder
                    ? 'This bill is on hold — it stays in the Hold tab until paid'
                    : 'Park bill on hold and free the table'
                }
              >
                <PauseCircle className="w-3 h-3 shrink-0" />
                {isHeldOrder ? 'On Hold' : 'Hold'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busy || empty || !onSplit}
                onClick={onSplit}
                className="w-full !px-0.5 !text-[8px] xl:!text-[9px] cursor-pointer rounded-md flex items-center justify-center gap-0.5 border-[#7B1125] text-[#7B1125]"
                title="Split bill by items"
              >
                <Split className="w-3 h-3 shrink-0" />
                Split
              </Button>
              {kotAppend && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || !onCancelKot}
                  onClick={onCancelKot}
                  className="w-full !px-0.5 !text-[8px] xl:!text-[9px] cursor-pointer rounded-md border-rose-600 text-rose-700 hover:bg-rose-50"
                  title="Cancel this kitchen ticket"
                >
                  Cancel KOT
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <FormDrawer
        open={isCommentDrawerOpen}
        onClose={() => setIsCommentDrawerOpen(false)}
        title="Order Wise Comments"
        submitLabel="Save"
        onSubmit={() => setIsCommentDrawerOpen(false)}
      >
        <div className="flex flex-col gap-1.5 mt-2">
          <label className="text-[12px] font-bold text-gray-800">Comment:</label>
          <textarea
            value={comment}
            onChange={(e) => onCommentChange(e.target.value)}
            className="w-full min-h-[120px] p-2 border border-gray-300 rounded-md text-[12px] focus:outline-none focus:border-[#7B1125] resize-none"
          />
        </div>
      </FormDrawer>

      <FormDrawer
        open={!!itemNotesLineId}
        onClose={() => {
          setItemNotesLineId(null);
          setItemNotesDraft('');
        }}
        title="Item Note"
        subtitle={
          cartItems.find((l) => l.lineId === itemNotesLineId)?.item.name ||
          undefined
        }
        submitLabel="Save Note"
        onSubmit={() => {
          if (!itemNotesLineId) return;
          onUpdateItemNotes(itemNotesLineId, itemNotesDraft.trim());
          setItemNotesLineId(null);
          setItemNotesDraft('');
        }}
      >
        <div className="flex flex-col gap-1.5 mt-2">
          <label className="text-[12px] font-bold text-gray-800">
            Quick notes
          </label>
          {activeSpecialNotes.length === 0 ? (
            <p className="text-[11px] text-gray-400 mb-1">
              No special notes configured for this outlet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 mb-2 max-h-[140px] overflow-y-auto">
              {activeSpecialNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => {
                    setItemNotesDraft((prev) => {
                      const trimmed = prev.trim();
                      const next = trimmed
                        ? `${trimmed}, ${note.name}`
                        : note.name;
                      return next.slice(0, 255);
                    });
                  }}
                  className="px-2 py-1 rounded-md border border-gray-200 bg-gray-50 text-[11px] font-medium text-gray-700 hover:border-[#7B1125] hover:text-[#7B1125] hover:bg-[#7B1125]/5 cursor-pointer transition-colors"
                  title={`Add “${note.name}”`}
                >
                  {note.name}
                </button>
              ))}
            </div>
          )}
          <label className="text-[12px] font-bold text-gray-800">
            Special note for this item
          </label>
          <textarea
            value={itemNotesDraft}
            onChange={(e) => setItemNotesDraft(e.target.value.slice(0, 255))}
            maxLength={255}
            placeholder="Tap a quick note above, or type your own…"
            className="w-full min-h-[120px] p-2 border border-gray-300 rounded-md text-[12px] focus:outline-none focus:border-[#7B1125] resize-none"
            autoFocus
          />
          <p className="text-[11px] text-gray-400 text-right">
            {itemNotesDraft.trim().length}/255
          </p>
        </div>
      </FormDrawer>

      <FormDrawer
        open={isAssignDrawerOpen}
        onClose={() => setIsAssignDrawerOpen(false)}
        title="Assign Captain"
        submitLabel="Done"
        onSubmit={() => setIsAssignDrawerOpen(false)}
      >
        <div className="mt-2 flex flex-col gap-2">
          {captains.length === 0 ? (
            <p className="text-[12px] text-gray-500 px-1 py-4 text-center">No captains configured for this outlet.</p>
          ) : (
            <div className="border-y border-gray-200 sm:border sm:rounded-lg sm:overflow-hidden -mx-4 sm:mx-0 divide-y divide-gray-100">
              {selectedCaptainId && (
                <button
                  type="button"
                  onClick={() => {
                    onAssignCaptain(null);
                    setIsAssignDrawerOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-4 sm:px-3 py-2.5 hover:bg-gray-50 transition-colors cursor-pointer text-red-600"
                >
                  <span className="text-[12px] font-bold">Unassign captain</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {captains.map((c) => {
                const active = c.id === selectedCaptainId;
                return (
                  <label
                    key={c.id}
                    className="flex items-center justify-between px-4 sm:px-3 py-3 sm:py-2.5 cursor-pointer hover:bg-gray-50 transition-colors"
                    onClick={() => {
                      onAssignCaptain(c.id);
                      setIsAssignDrawerOpen(false);
                    }}
                  >
                    <div className="flex flex-col">
                      <span className="text-[12.5px] sm:text-[12px] font-medium text-gray-900">{c.name}</span>
                      {c.phone && <span className="text-[10px] text-gray-400">{c.phone}</span>}
                    </div>
                    <input
                      type="radio"
                      name="assign-captain"
                      readOnly
                      checked={active}
                      className="w-4 h-4 text-[#7B1125] focus:ring-[#7B1125] border-gray-300 cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </FormDrawer>

      {/* Billing summary modal */}
      <Dialog
        open={isSummaryExpanded}
        onClose={closeSummary}
        title="Billing Details Summary"
        size="sm"
        footer={
          <>
            <DialogCancelButton
              disabled={busy}
              onClick={closeSummary}
            >
              Close
            </DialogCancelButton>
            <DialogPrimaryButton
              disabled={busy || empty}
              onClick={() => void saveSummary()}
            >
              {busy ? (
                <Loader2 className="mx-auto h-4 w-4 animate-spin" />
              ) : (
                'Save Changes'
              )}
            </DialogPrimaryButton>
          </>
        }
      >
        <div className="space-y-3.5 text-[12px] text-gray-800 select-none">
              <div className="flex items-center justify-between font-bold py-1 border-b border-gray-100">
                <span className="text-gray-500">Sub Total ({totals.totalQty} items)</span>
                <span className="font-extrabold text-gray-900">₹{totals.subtotal.toFixed(2)}</span>
              </div>

              {totals.areaDiscount > 0 && (
                <div className="flex items-center justify-between border-b border-gray-100 py-1 font-bold text-emerald-700">
                  <span>
                    Area Discount ({totals.areaDiscountPercent.toFixed(2).replace(/\.?0+$/, '')}%)
                  </span>
                  <span className="font-extrabold">− ₹{totals.areaDiscount.toFixed(2)}</span>
                </div>
              )}

              <div className="flex items-center justify-between font-bold py-1 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <span className="text-gray-500">Manual Discount</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (showDiscountInput) {
                        requestDiscountReason();
                      } else {
                        setShowDiscountInput(true);
                      }
                    }}
                    className="text-sky-600 hover:text-sky-700 underline font-medium cursor-pointer"
                  >
                    {showDiscountInput ? 'Done' : 'Edit'}
                  </button>
                  {showDiscountInput && (
                    <div className="flex items-center gap-1">
                      <select
                        value={discountType}
                        onChange={(e) => {
                          setDiscountNeedsReason(true);
                          onDiscountAuthorizationPinChange?.('');
                          onDiscountChange(e.target.value as 'flat' | 'percentage', discountValue);
                        }}
                        className="h-6 px-1 border border-gray-300 rounded text-[10px] font-bold cursor-pointer"
                      >
                        <option value="flat">₹</option>
                        <option value="percentage">%</option>
                      </select>
                      <input
                        type="number"
                        value={discountValue || ''}
                        onChange={(e) => {
                          setDiscountNeedsReason(true);
                          onDiscountAuthorizationPinChange?.('');
                          onDiscountChange(discountType, Number(e.target.value));
                        }}
                        placeholder="0"
                        min={0}
                        max={discountType === 'percentage' ? 100 : totals.subtotal}
                        className="w-16 h-6 px-1.5 bg-white border border-gray-300 rounded text-[11px] text-gray-800 text-center font-bold focus:outline-none focus:border-[#7B1125]"
                      />
                    </div>
                  )}
                </div>
                <span className="font-extrabold text-emerald-700">
                  − ₹{totals.manualDiscount.toFixed(2)}
                </span>
              </div>

              {totals.discount > 0 && (
                <div className="flex items-center justify-between rounded-md bg-emerald-50 px-2 py-1.5 font-bold text-emerald-800">
                  <span>Total Discount Applied</span>
                  <span>− ₹{totals.discount.toFixed(2)}</span>
                </div>
              )}

              <div className="flex items-center justify-between font-bold py-1 border-b border-gray-100">
                <span className="text-gray-500">Delivery Charge</span>
                <input
                  type="number"
                  value={deliveryCharge || ''}
                  onChange={(e) => onDeliveryChange(Number(e.target.value))}
                  placeholder="0"
                  className="w-16 h-7 px-1.5 bg-white border border-gray-300 rounded text-[11.5px] text-gray-800 text-center font-bold focus:outline-none focus:border-[#7B1125]"
                />
              </div>

              <div className="space-y-1.5 border-b border-gray-100 py-1.5">
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span className="text-gray-500">GST (item-wise)</span>
                  <span className="font-extrabold text-gray-900">₹{totals.tax.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] text-gray-500 font-bold">On bill</span>
                  <div
                    className="flex rounded-md border border-gray-200 overflow-hidden text-[9.5px] font-extrabold"
                    role="group"
                    aria-label="GST on bill"
                  >
                    <button
                      type="button"
                      onClick={() => onTaxIncludedChange(false)}
                      className={`px-2.5 py-1 cursor-pointer transition-colors ${
                        !taxIncluded
                          ? 'bg-[#7B1125] text-white'
                          : 'bg-white text-gray-500 hover:bg-gray-50'
                      }`}
                      title="Add GST on the bill (grand total increases)"
                    >
                      Include GST
                    </button>
                    <button
                      type="button"
                      onClick={() => onTaxIncludedChange(true)}
                      className={`px-2.5 py-1 border-l border-gray-200 cursor-pointer transition-colors ${
                        taxIncluded
                          ? 'bg-[#7B1125] text-white'
                          : 'bg-white text-gray-500 hover:bg-gray-50'
                      }`}
                      title="Do not add GST on the bill (grand total stays on item prices)"
                    >
                      Exclude GST
                    </button>
                  </div>
                </div>
                <p className="text-[9px] text-gray-400 font-bold leading-snug">
                  {!taxIncluded
                    ? 'Include GST → GST is added → higher grand total.'
                    : 'Exclude GST → GST not added → grand total = item prices only.'}
                </p>
                {(totals.gstSlabs?.length
                  ? totals.gstSlabs
                  : [
                      {
                        percent: 0,
                        tax: 0,
                        cgst: 0,
                        sgst: 0,
                        cgstPercent: 0,
                        sgstPercent: 0,
                      },
                    ]
                ).map((slab) => (
                  <div key={`gst-slab-${slab.percent}`} className="space-y-0.5 pl-1">
                    <div className="flex items-center justify-between font-bold text-[11px]">
                      <span className="text-gray-500">
                        CGST
                        {slab.cgstPercent > 0 ? ` (${slab.cgstPercent}%)` : ''}
                      </span>
                      <span className="font-extrabold text-gray-900">₹{slab.cgst.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between font-bold text-[11px]">
                      <span className="text-gray-500">
                        SGST
                        {slab.sgstPercent > 0 ? ` (${slab.sgstPercent}%)` : ''}
                      </span>
                      <span className="font-extrabold text-gray-900">₹{slab.sgst.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between font-bold py-1 border-b border-gray-100">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-gray-500">Service Tax</span>
                  <button
                    type="button"
                    onClick={() => setShowServiceTaxInput(!showServiceTaxInput)}
                    className="text-sky-600 hover:text-sky-700 underline font-medium cursor-pointer"
                  >
                    {showServiceTaxInput ? 'Done' : 'Edit'}
                  </button>
                  {showServiceTaxInput && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        value={serviceTaxPercent || ''}
                        onChange={(e) => onServiceTaxPercentChange(Number(e.target.value) || 0)}
                        placeholder="0"
                        min={0}
                        max={100}
                        className="w-14 h-6 px-1.5 bg-white border border-gray-300 rounded text-[11px] text-gray-800 text-center font-bold focus:outline-none focus:border-[#7B1125]"
                      />
                      <span className="text-[10px] text-gray-500 font-bold">%</span>
                      <span className="text-[9px] text-gray-400 font-bold">(optional)</span>
                    </div>
                  )}
                </div>
                <span className="font-extrabold text-gray-900 shrink-0">
                  ₹{totals.serviceTax.toFixed(2)}
                  {serviceTaxPercent > 0 && (
                    <span className="text-[10px] text-gray-400 font-bold ml-1">({serviceTaxPercent}%)</span>
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between font-bold py-1 border-b border-gray-100">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-gray-500">Round Off</span>
                  <button
                    type="button"
                    onClick={() => setShowRoundOffInput(!showRoundOffInput)}
                    className="text-sky-600 hover:text-sky-700 underline font-medium cursor-pointer"
                  >
                    {showRoundOffInput ? 'Done' : 'Edit'}
                  </button>
                  {totals.roundOffIsManual ? (
                    <button
                      type="button"
                      onClick={() => {
                        onRoundOffAuto();
                        setShowRoundOffInput(false);
                      }}
                      className="text-[10px] text-gray-500 hover:text-gray-700 underline font-bold cursor-pointer"
                      title="Reset to nearest rupee"
                    >
                      Auto
                    </button>
                  ) : null}
                  {showRoundOffInput && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-gray-500 font-bold">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        value={totals.roundOff}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '' || raw === '-') {
                            onRoundOffChange(0);
                            return;
                          }
                          const next = Number(raw);
                          if (Number.isNaN(next)) return;
                          onRoundOffChange(Math.max(-100, Math.min(100, next)));
                        }}
                        className="w-16 h-6 px-1.5 bg-white border border-gray-300 rounded text-[11px] text-gray-800 text-center font-bold focus:outline-none focus:border-[#7B1125]"
                      />
                    </div>
                  )}
                </div>
                <span className="font-extrabold text-gray-900 shrink-0">
                  {totals.roundOff > 0 ? '+' : ''}
                  ₹{totals.roundOff.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center justify-between font-bold py-1 text-[14px]">
                <span className="text-gray-700">Grand Total</span>
                <span className="font-black text-[#7B1125]">₹{totals.total.toFixed(2)}</span>
              </div>

              <p className="text-[9px] text-gray-400 leading-snug">
                GST % comes from each item’s tax slab. Round off can be edited; Save Changes stores it on the bill.
              </p>
        </div>
      </Dialog>
      <Dialog
        open={showDiscountReasonDialog}
        onClose={() => {
          setShowDiscountReasonDialog(false);
          setSaveAfterDiscountReason(false);
          setDiscountPinDraft('');
        }}
        title="Discount Reason"
        size="sm"
        footer={
          <>
            <DialogCancelButton
              onClick={() => {
                setShowDiscountReasonDialog(false);
                setSaveAfterDiscountReason(false);
                setDiscountPinDraft('');
              }}
            >
              Cancel
            </DialogCancelButton>
            <DialogPrimaryButton
              disabled={
                !discountReasonDraft.trim() ||
                (twoFactorEnabled && !/^\d{4}$/.test(discountPinDraft))
              }
              onClick={() => void confirmDiscountReason()}
            >
              Confirm Discount
            </DialogPrimaryButton>
          </>
        }
      >
        <p className="text-[13px] text-gray-600 mb-3">
          Enter a reason for applying this manual discount.
        </p>
        <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
          Reason <span className="text-red-600">*</span>
        </label>
        <textarea
          value={discountReasonDraft}
          onChange={(event) => setDiscountReasonDraft(event.target.value)}
          rows={3}
          maxLength={255}
          placeholder="Why is this discount being applied?"
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-800 outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]/40 resize-none"
          autoFocus
        />
        <p className="mt-1 text-[11px] text-gray-400">
          {discountReasonDraft.trim().length}/255
        </p>
        {twoFactorEnabled && (
          <div className="mt-4">
            <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
              Outlet 2FA PIN <span className="text-red-600">*</span>
            </label>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={discountPinDraft}
              onChange={(event) =>
                setDiscountPinDraft(event.target.value.replace(/\D/g, '').slice(0, 4))
              }
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-800 outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]/40"
              aria-label="Outlet 2FA PIN"
            />
          </div>
        )}
      </Dialog>
    </div>
  );
}
