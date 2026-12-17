import { isAxiosError } from 'axios';
import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { CategoriesPanel } from '../components/items/CategoriesPanel';
import { ItemsGrid } from '../components/items/ItemsGrid';
import { BillingPanel } from '../components/items/BillingPanel';
import type { CartItem, BillingTotals } from '../components/items/BillingPanel';
import { EMPTY_CUSTOMER, type CustomerDraft } from '../components/items/CustomerDetails';
import { loadCustomerProfileExtras } from '../utils/customerProfile';
import type { Item } from '../components/items/ItemCard';
import { ItemOptionsModal } from '../components/items/ItemOptionsModal';
import type { ItemSelection } from '../components/items/ItemOptionsModal';
import { useDineInMenu, useCategories, useItems, useMenus } from '../hooks/useBillingData';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchSubMastersList } from '../store/slices/subMasterSlice';
import { computePerItemGst, resolveItemGstPercent, splitGst } from '../utils/gst';
import { printBillWithStationPriority, printKotGroupsWithStationPriority } from '../utils/stationPrint';
import { ackPrintJob, firstPrintRequestId, withPrintTimeout } from '../utils/printAck';
import { SplitBillModal } from '../components/items/SplitBillModal';
import { KotChangeReasonDialog } from '../components/items/KotChangeReasonDialog';
import {
  useSaveOrder,
  useFireKot,
  useGenerateBill,
  usePayOrder,
  useCaptains,
  useAssignCaptain,
  usePreviewSplit,
  useConfirmSplit,
  useHoldOrder,
  useLiveOrders,
  useUpdateKotStatus,
  useCancelOrder,
} from '../hooks/useOrders';
import { orderService } from '../services/order';
import { tableService } from '../services/table';
import type { OrderRecord, PaymentMethod, SaveOrderItem, SplitOrderPayload } from '../services/order';
import { useOutletId, useTables, useTableAreas } from '../hooks/useBillingData';
import { usePrinterDefaults, usePrinters, useResolveKotPrinters } from '../hooks/usePrinters';
import {
  resolveBillDefaultPrinter,
  resolveKotDefaultPrinter,
} from '../utils/printerRouting';
import {
  useCurrentOrderSocketSync,
  cartItemsFromOrder,
  mergeKotStatus,
} from '../hooks/useCurrentOrderSocketSync';
import {
  TEMP_TABLE_LABEL_MAX,
  isDashboardTempOrder,
  resolveTempTableName,
  toTempResolveOrder,
  type TempTableAssignment,
} from '../utils/tempTableResolve';

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const lineSignature = (itemId: string, variantId: string | null, addons: { addon_item_id: string; quantity: number }[]) =>
  `${itemId}|${variantId || ''}|${addons.map((a) => `${a.addon_item_id}:${a.quantity}`).sort().join(',')}`;
const newLineId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `l_${Date.now()}_${Math.random()}`;

export function ItemsPage() {
  const [activeCategoryId, setActiveCategoryId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [orderMode, setOrderMode] = useState<'dine_in' | 'delivery' | 'parcel'>('dine_in');
  const [showParcelTab, setShowParcelTab] = useState(false);
  const [isPaid, setIsPaid] = useState<boolean>(false);
  const [mobileView, setMobileView] = useState<'items' | 'billing'>('items');
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [optionItem, setOptionItem] = useState<Item | null>(null);

  // Order + billing state.
  const [currentOrder, setCurrentOrder] = useState<OrderRecord | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [tableLabel, setTableLabel] = useState<string | undefined>(undefined);
  /** Dine-in name with no outlet table. Cleared when a real table is chosen. */
  const [tempTableLabel, setTempTableLabel] = useState('');
  /** Name typed in the billing bar. Resolved on Save / Save·Print / KOT / Save eBill. */
  const [tempTableDraft, setTempTableDraft] = useState('');
  const [discountType, setDiscountType] = useState<'flat' | 'percentage'>('flat');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [discountReason, setDiscountReason] = useState('');
  const [deliveryCharge, setDeliveryCharge] = useState<number>(0);
  const [taxIncluded, setTaxIncluded] = useState<boolean>(false);
  const [comment, setComment] = useState('');
  const [serviceTaxPercent, setServiceTaxPercent] = useState<number>(0);
  /** null = auto nearest-rupee round-off; number = billing user override. */
  const [roundOffManual, setRoundOffManual] = useState<number | null>(null);
  const [customer, setCustomer] = useState<CustomerDraft>(EMPTY_CUSTOMER);
  const [splitModalOpen, setSplitModalOpen] = useState(false);
  const [splitChildren, setSplitChildren] = useState<OrderRecord[]>([]);
  const [splitClosed, setSplitClosed] = useState<boolean>(false);
  const [kotEditBusy, setKotEditBusy] = useState(false);
  /** Opened from Kot Listing — Save appends new lines to this KOT (no print). */
  const [kotAppend, setKotAppend] = useState<{
    kotId: string;
    kotNo: number | string;
  } | null>(null);
  const [cancelAppendKotOpen, setCancelAppendKotOpen] = useState(false);
  /** Opened from live-orders list when bill is Printed/Paid. */
  const [settledEdit, setSettledEdit] = useState(false);
  const [cancelOrderOpen, setCancelOrderOpen] = useState(false);
  /** When save needs a cancel reason after local KOT qty/remove edits. */
  const [pendingKotReasonSave, setPendingKotReasonSave] = useState<{
    kind:
      | 'save'
      | 'save-summary'
      | 'save-print'
      | 'fire-kot'
      | 'hold'
      | 'split'
      | 'assign-captain'
      | 'save-ebill'
      | 'remove-item';
    method?: PaymentMethod | null;
    captainId?: string | null;
    resolveSummary?: (ok: boolean) => void;
  } | null>(null);
  const pendingKotActionRef = useRef<
    ((reason?: string, pin?: string) => Promise<boolean>) | null
  >(null);
  
  const [isAddingTable, setIsAddingTable] = useState(false);
  const [newTableNo, setNewTableNo] = useState('');
  const [newTableAreaId, setNewTableAreaId] = useState('');
  const [isCreatingTable, setIsCreatingTable] = useState(false);
  /** Table created from the add-table bar before React state catches up. */
  const ensuredTableIdRef = useRef<string | null>(null);
  /** In-flight create so two side buttons share one table. */
  const creatingTablePromiseRef = useRef<Promise<string | null> | null>(null);
  /** Save / Save·Print / KOT / Save eBill share one resolve-then-save. */
  const sideActionLockRef = useRef(false);

  const location = useLocation();
  const navigate = useNavigate();
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const outlet = useAppSelector((s) => s.auth.user?.outlet);
  const stationOutlet = useAppSelector((s) => s.auth.stationOutlet);
  const authUser = useAppSelector((s) => s.auth.user);
  const stationDeviceId = useAppSelector(
    (s) =>
      s.auth.stationDevice?.id ??
      s.auth.stationSession?.device_id ??
      s.auth.user?.device_id ??
      null,
  );
  const billerName = authUser?.email?.split('@')[0] || 'biller';
  const outletForPrint = outlet || stationOutlet;
  const printOutlet = {
    name: outletForPrint?.name,
    code: outletForPrint?.code,
    address: outletForPrint?.address,
    manager_phone: outletForPrint?.manager_phone,
    owner_mobile: outletForPrint?.owner_mobile,
    direct_number: outletForPrint?.direct_number,
    gst_no: outletForPrint?.gst_no,
    fssai_lic_no: outletForPrint?.fssai_lic_no,
    tin_no: outletForPrint?.tin_no,
  };
  const initializedRef = useRef(false);
  const lastProcessedNewOrderRef = useRef<number | null>(null);
  const lastProcessedAppendKeyRef = useRef<string | null>(null);
  const lastProcessedOrderEditKeyRef = useRef<string | null>(null);
  const autoPrintOrderRef = useRef<string | null>(null);

  const { data: dineIn, isLoading: menuLoading } = useDineInMenu();
  const { data: menus = [] } = useMenus();

  const menuId = useMemo(() => {
    if (orderMode === 'parcel') {
      const parcelMenu = menus.find(m => m.menu_kind === 'parcel');
      if (parcelMenu) return parcelMenu.id;
    } else if (orderMode === 'delivery') {
      const deliveryMenu = menus.find(m => m.menu_kind === 'delivery');
      if (deliveryMenu) return deliveryMenu.id;
    }
    return dineIn?.menu?.id;
  }, [orderMode, menus, dineIn]);

  const { data: tables = [] } = useTables();
  const { data: areas = [] } = useTableAreas();

  const currentAreaId = useMemo(() => {
    if (currentOrder?.area?.id) return currentOrder.area.id;
    const tableId = selectedTableId || currentOrder?.table_id || undefined;
    if (!tableId) return undefined;
    const table = tables.find((t) => t.id === tableId);
    return table?.area_id || undefined;
  }, [currentOrder, selectedTableId, tables]);

  // Dine-in billing follows Offline area stock only. DineIn QR writes
  // menu_items.is_available for the guest QR menu and must not hide items here.
  const dineInOrdering = orderMode !== 'parcel' && orderMode !== 'delivery';
  const { data: categoryRecords = [] } = useCategories(
    menuId,
    true,
    !dineInOrdering,
    dineInOrdering ? currentAreaId : undefined,
  );
  const isSearching = searchQuery.trim() !== '';
  const { data: itemRecords = [], isLoading: itemsLoading } = useItems({
    menuId,
    categoryId: isSearching ? undefined : activeCategoryId || undefined,
    search: isSearching ? searchQuery.trim() : undefined,
    onlyAvailable: !dineInOrdering,
    respectAreaStock: dineInOrdering,
    areaId: currentAreaId,
  });
  /** Full menu item list for GST lookup when cart lines are outside the active category. */
  const { data: allMenuItems = [] } = useItems({
    menuId,
    onlyAvailable: false,
    activeOnly: false,
    limit: 500,
    areaId: currentAreaId,
  });
  const gstSlabRows = useAppSelector((s) => s.subMasters.byCode.GST_Slab || []);

  // Ensure GST_Slab masters are available to resolve item tax_codes → %.
  useEffect(() => {
    if (!outletId || gstSlabRows.length > 0) return;
    void dispatch(
      fetchSubMastersList({
        masterCode: 'GST_Slab',
        params: { pageSize: 100, pageIndex: 0, outlet_id: outletId },
        cache: true,
      }),
    );
  }, [dispatch, outletId, gstSlabRows.length]);

  const itemTaxByIdRef = useRef(new Map<string, number>());

  const saveOrder = useSaveOrder();
  const fireKot = useFireKot();
  const generateBill = useGenerateBill();
  const payOrder = usePayOrder();
  const previewSplit = usePreviewSplit();
  const confirmSplit = useConfirmSplit();
  const holdOrder = useHoldOrder();
  const updateKotStatus = useUpdateKotStatus();
  const cancelOrderMut = useCancelOrder();

  const { data: printerDefaults } = usePrinterDefaults();
  const { data: activePrinters = [] } = usePrinters(true);
  const effectiveOrderType =
    orderMode === 'parcel'
      ? 'takeaway'
      : orderMode === 'delivery'
        ? 'delivery'
        : currentOrder?.order_type || 'dine_in';
  const kotPrinter = resolveKotDefaultPrinter(printerDefaults, effectiveOrderType);
  const billPrinter = resolveBillDefaultPrinter(printerDefaults, effectiveOrderType);
  const resolveKotPrinters = useResolveKotPrinters();
  const { data: captains = [] } = useCaptains();
  const assignCaptain = useAssignCaptain();
  const { data: liveOrders = [] } = useLiveOrders();

  const currentAreaName = useMemo(() => {
    if (currentOrder?.area?.name) return currentOrder.area.name;
    const tableId = selectedTableId || currentOrder?.table_id || undefined;
    if (!tableId) return undefined;
    const table = tables.find((t) => t.id === tableId);
    if (!table) return undefined;
    if (table.area_name) return table.area_name;
    if (!table.area_id) return undefined;
    return areas.find((a) => a.id === table.area_id)?.name;
  }, [currentOrder, selectedTableId, tables, areas]);

  const currentAreaDiscountPercent = useMemo(() => {
    if (currentOrder?.area?.discount_percent != null) {
      return Math.max(0, Number(currentOrder.area.discount_percent) || 0);
    }
    const tableId = selectedTableId || currentOrder?.table_id || undefined;
    const table = tableId ? tables.find((entry) => entry.id === tableId) : undefined;
    if (table?.area_discount_percent != null) {
      return Math.max(0, Number(table.area_discount_percent) || 0);
    }
    const area = table?.area_id
      ? areas.find((entry) => entry.id === table.area_id)
      : undefined;
    return Math.max(0, Number(area?.discount_percent) || 0);
  }, [currentOrder, selectedTableId, tables, areas]);

  const busy =
    saveOrder.isPending ||
    fireKot.isPending ||
    generateBill.isPending ||
    payOrder.isPending ||
    assignCaptain.isPending ||
    previewSplit.isPending ||
    confirmSplit.isPending ||
    holdOrder.isPending ||
    resolveKotPrinters.isPending ||
    kotEditBusy ||
    isCreatingTable;

  useEffect(() => {
    if (!activeCategoryId && categoryRecords.length) {
      setActiveCategoryId(categoryRecords[0].id);
    }
  }, [categoryRecords, activeCategoryId]);

  const categoriesWithCounts = useMemo(
    () => categoryRecords.map((cat) => ({ id: cat.id, name: cat.name, count: cat.item_count ?? 0 })),
    [categoryRecords],
  );

  const taxPercentForRecord = useCallback(
    (rec: { tax_codes?: string[]; tax_ids?: string[] }) =>
      resolveItemGstPercent({
        taxCodes: rec.tax_codes || rec.tax_ids || [],
        gstSlabRows,
      }),
    [gstSlabRows],
  );

  const itemTaxById = useMemo(() => {
    const map = new Map<string, number>();
    for (const rec of allMenuItems) {
      map.set(String(rec.id), taxPercentForRecord(rec));
    }
    for (const rec of itemRecords) {
      map.set(String(rec.id), taxPercentForRecord(rec));
    }
    return map;
  }, [allMenuItems, itemRecords, taxPercentForRecord]);
  itemTaxByIdRef.current = itemTaxById;

  const filteredItems = useMemo<Item[]>(
    () =>
      itemRecords.map((rec) => {
        const taxCodes = rec.tax_codes || rec.tax_ids || [];
        const taxPercent = taxPercentForRecord(rec);
        return {
        id: rec.id,
        name: rec.name,
        price: Number(rec.price) || 0,
        categoryIds: [rec.category_id],
        shortCode: rec.short_code,
        onlineName: rec.online_display_name,
        description: rec.description,
        hasVariation: rec.has_variation,
        hasAddon: rec.has_addon,
          gstType: rec.gst_type,
          taxCodes,
          taxPercent,
        };
      }),
    [itemRecords, taxPercentForRecord],
  );

  const handleAddCategory = () => toast('Categories are managed from Menu Management.', { icon: 'ℹ️' });

  // ── Cart operations ───────────────────────────────────────────────────────
  const addLine = useCallback((item: Item, sel: ItemSelection) => {
    const taxPercent =
      item.taxPercent ??
      itemTaxById.get(String(item.id)) ??
      resolveItemGstPercent({ taxCodes: item.taxCodes || [], gstSlabRows });
    setRoundOffManual(null);
    setCartItems((prev) => {
      const sig = lineSignature(
        item.id,
        sel.variantId,
        sel.addons.map((a) => ({ addon_item_id: a.addon_item_id, quantity: a.quantity })),
      );
      const existing = prev.find(
        (l) =>
          l.status !== 'sent' &&
          lineSignature(l.item.id, l.variantId ?? null, l.addons.map((a) => ({ addon_item_id: a.addon_item_id, quantity: a.quantity }))) === sig,
      );
      if (existing) {
        return prev.map((l) => (l.lineId === existing.lineId ? { ...l, quantity: l.quantity + sel.quantity } : l));
      }
      return [
        ...prev,
        {
          lineId: newLineId(),
          item: { ...item, taxPercent },
          quantity: sel.quantity,
          variantId: sel.variantId,
          variantName: sel.variantName,
          unitPrice: sel.unitPrice,
          addons: sel.addons,
          addonsTotal: sel.addons.reduce((s, a) => s + a.price * a.quantity, 0),
          taxPercent,
          orderItemId: null,
          status: 'new',
          notes: null,
        },
      ];
    });
    // toast.success(`Added ${item.name}`);
  }, [gstSlabRows, itemTaxById]);

  // Backfill GST on cart lines loaded from an order once menu tax map is ready.
  useEffect(() => {
    if (!itemTaxById.size) return;
    setCartItems((prev) => {
      let changed = false;
      const next = prev.map((line) => {
        const resolved = itemTaxById.get(String(line.item.id));
        if (resolved == null) return line;
        if (line.taxPercent === resolved && line.item.taxPercent === resolved) return line;
        changed = true;
        return {
          ...line,
          taxPercent: resolved,
          item: { ...line.item, taxPercent: resolved },
        };
      });
      return changed ? next : prev;
    });
  }, [itemTaxById]);

  const handleSelectItem = (item: Item) => {
    if (currentOrder?.is_split_parent) {
      toast.error('Cannot add items to a split order');
      return;
    }
    setRoundOffManual(null);
    if (item.hasVariation || item.hasAddon) {
      setOptionItem(item);
      return;
    }
    addLine(item, { variantId: null, variantName: null, unitPrice: item.price, addons: [], quantity: 1 });
  };

  const handleUpdateQuantity = (lineId: string, delta: number) => {
    const line = cartItems.find((l) => l.lineId === lineId);
    if (!line) return;

    // After KOT: allow decrease locally; reason is collected on Save.
    if (line.status === 'sent' && delta > 0) return;

    setRoundOffManual(null);
    setCartItems((prev) =>
      prev
        .map((l) => (l.lineId === lineId ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    );
  };

  const handleSetQuantity = (lineId: string, quantity: number) => {
    const line = cartItems.find((l) => l.lineId === lineId);
    if (!line) return;

    const next = Math.floor(quantity);
    // After KOT: allow decrease locally; reason is collected on Save.
    if (line.status === 'sent' && next > line.quantity) return;

    setRoundOffManual(null);
    setCartItems((prev) =>
      prev
        .map((l) => (l.lineId === lineId ? { ...l, quantity: next } : l))
        .filter((l) => l.quantity > 0),
    );
  };

  const resetOrder = useCallback(() => {
    setCartItems([]);
    setCurrentOrder(null);
    setSelectedTableId(null);
    setTableLabel(undefined);
    setTempTableLabel('');
    setTempTableDraft('');
    setDiscountType('flat');
    setDiscountValue(0);
    setDiscountReason('');
    setDeliveryCharge(0);
    setTaxIncluded(false);
    setServiceTaxPercent(0);
    setRoundOffManual(null);
    setComment('');
    setIsPaid(false);
    setCustomer(EMPTY_CUSTOMER);
    setSplitChildren([]);
    setSplitModalOpen(false);
    setSplitClosed(false);
    setIsAddingTable(false);
    setNewTableNo('');
    setNewTableAreaId('');
    ensuredTableIdRef.current = null;
    setKotAppend(null);
    setCancelAppendKotOpen(false);
    setSettledEdit(false);
    setCancelOrderOpen(false);
  }, []);

  const handleCustomerChange = useCallback((patch: Partial<CustomerDraft>) => {
    setCustomer((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleCustomerClear = useCallback(() => {
    setCustomer(EMPTY_CUSTOMER);
  }, []);

  const handleReorderHistory = useCallback(
    async (orderId: string) => {
      try {
        const res = await orderService.details(orderId, outletId);
        const order = (res.data ?? res) as OrderRecord;
        const pastLines = (order.items || []).filter(
          (i) => i.status !== 'cancelled' && i.item_id,
        );
        if (!pastLines.length) {
          toast.error('No items found on that order');
          return;
        }

        const menuById = new Map<string, Item>();
        for (const rec of allMenuItems) {
          const taxCodes = rec.tax_codes || rec.tax_ids || [];
          menuById.set(String(rec.id), {
            id: rec.id,
            name: rec.name,
            price: Number(rec.price) || 0,
            categoryIds: [rec.category_id],
            shortCode: rec.short_code,
            onlineName: rec.online_display_name,
            description: rec.description,
            hasVariation: rec.has_variation,
            hasAddon: rec.has_addon,
            gstType: rec.gst_type,
            taxCodes,
            taxPercent: taxPercentForRecord(rec),
          });
        }

        let added = 0;
        for (const line of pastLines) {
          const menuItem = menuById.get(String(line.item_id));
          if (!menuItem) continue;
          addLine(menuItem, {
            variantId: line.variant_id,
            variantName: line.variant_name,
            unitPrice: Number(line.unit_price) || menuItem.price,
            addons: [],
            quantity: Math.max(1, Number(line.quantity) || 1),
          });
          added += 1;
        }

        if (!added) {
          toast.error('No available items from that order on the current menu');
          return;
        }
        toast.success(`Added ${added} item${added === 1 ? '' : 's'} from past order`);
        setMobileView('billing');
      } catch {
        toast.error('Could not reorder from history');
      }
    },
    [outletId, allMenuItems, taxPercentForRecord, addLine],
  );

  // ── Totals (local preview; server is authoritative on save) ───────────────
  const totals = useMemo<BillingTotals>(() => {
    const subtotal = round2(cartItems.reduce((s, l) => s + (l.unitPrice + l.addonsTotal) * l.quantity, 0));
    const areaDiscount = round2(
      (subtotal * Math.max(0, currentAreaDiscountPercent)) / 100,
    );
    const manualDiscount =
      discountType === 'percentage'
        ? round2((subtotal * Math.max(0, discountValue)) / 100)
        : round2(Math.max(0, discountValue));
    const discount = round2(Math.min(subtotal, areaDiscount + manualDiscount));
    const taxable = round2(subtotal - discount);
    let gst = computePerItemGst({
      lines: cartItems.map((l) => ({
        lineTotal: (l.unitPrice + l.addonsTotal) * l.quantity,
        taxPercent: Math.max(0, Number(l.taxPercent ?? l.item.taxPercent) || 0),
      })),
      discountAmount: discount,
      taxIncluded,
    });

    // While menu/masters are still loading, keep the saved order GST on screen.
    const storedTax = Number(currentOrder?.tax_amount) || 0;
    const storedPct = Number(currentOrder?.tax_percent) || 0;
    if (gst.tax <= 0 && storedTax > 0 && cartItems.length > 0) {
      const split = splitGst(storedPct, storedTax);
      gst = {
        tax: storedTax,
        cgst: split.cgstAmount,
        sgst: split.sgstAmount,
        slabs: [
          {
            percent: storedPct,
            tax: storedTax,
            cgst: split.cgstAmount,
            sgst: split.sgstAmount,
            cgstPercent: split.cgstPercent,
            sgstPercent: split.sgstPercent,
          },
        ],
        effectiveTaxPercent: storedPct,
      };
    }

    const serviceTax = serviceTaxPercent > 0 ? round2((taxable * serviceTaxPercent) / 100) : 0;
    const beforeRound = taxIncluded
      ? round2(taxable + deliveryCharge + serviceTax)
      : round2(taxable + gst.tax + deliveryCharge + serviceTax);
    const autoRoundOff = round2(Math.round(beforeRound) - beforeRound);
    const roundOff =
      roundOffManual !== null ? round2(roundOffManual) : autoRoundOff;
    const total = round2(beforeRound + roundOff);
    const primarySlab = gst.slabs.length === 1 ? gst.slabs[0] : null;
    return {
      subtotal,
      discount,
      areaDiscount,
      areaDiscountPercent: currentAreaDiscountPercent,
      manualDiscount: round2(Math.min(manualDiscount, Math.max(0, subtotal - areaDiscount))),
      tax: gst.tax,
      cgst: gst.cgst,
      sgst: gst.sgst,
      cgstPercent: primarySlab?.cgstPercent ?? 0,
      sgstPercent: primarySlab?.sgstPercent ?? 0,
      gstSlabs: gst.slabs,
      effectiveTaxPercent: gst.effectiveTaxPercent,
      serviceTax,
      serviceTaxPercent,
      delivery: round2(deliveryCharge),
      roundOff,
      autoRoundOff,
      roundOffIsManual: roundOffManual !== null,
      total,
      totalQty: cartItems.reduce((s, l) => s + l.quantity, 0),
    };
  }, [
    cartItems,
    discountType,
    discountValue,
    currentAreaDiscountPercent,
    deliveryCharge,
    taxIncluded,
    serviceTaxPercent,
    roundOffManual,
    currentOrder?.tax_amount,
    currentOrder?.tax_percent,
  ]);

  // ── Order actions ─────────────────────────────────────────────────────────
  const kotAppendRef = useRef(kotAppend);
  kotAppendRef.current = kotAppend;

  const syncCartFromOrder = useCallback((
    order: OrderRecord,
    options?: { preserveLocalNew?: CartItem[]; onlyKotId?: string | null },
  ) => {
    setCurrentOrder(order);
    setDiscountType(order.discount_type || 'flat');
    setDiscountValue(Math.max(0, Number(order.discount_value) || 0));
    setDiscountReason(order.discount_reason || '');
    setDeliveryCharge(Math.max(0, Number(order.delivery_charge) || 0));
    setComment(order.notes || '');
    setTaxIncluded(Boolean(order.tax_included));
    if (order.service_charge != null && Number(order.service_charge) > 0 && Number(order.subtotal) > 0) {
      const taxableBase = Math.max(0, Number(order.subtotal) - Number(order.discount_amount || 0));
      if (taxableBase > 0) {
        setServiceTaxPercent(round2((Number(order.service_charge) / taxableBase) * 100));
      }
    } else if (order.service_charge != null && Number(order.service_charge) === 0) {
      setServiceTaxPercent(0);
    }
    // Restore saved round-off so reopen matches the bill (auto or manual).
    if (order.round_off != null) {
      setRoundOffManual(round2(Number(order.round_off) || 0));
    } else {
      setRoundOffManual(null);
    }
    if (order.customer) {
      const rawPhone = order.customer.phone || '';
      const phone = rawPhone.startsWith('NAME:') ? '' : rawPhone;
      const extras = loadCustomerProfileExtras(outletId, phone);
      setCustomer((prev) => {
        const sameCustomer =
          (prev.customerId && prev.customerId === order.customer?.id) ||
          (phone && prev.phone.replace(/\D/g, '') === phone.replace(/\D/g, ''));
        return {
          ...EMPTY_CUSTOMER,
          ...(sameCustomer
            ? {
                dob: prev.dob,
                anniversary: prev.anniversary,
                allergens: prev.allergens,
                cookingPreference: prev.cookingPreference,
                doNotSendUpdate: prev.doNotSendUpdate,
                markAsFavorite: prev.markAsFavorite,
                tags: prev.tags,
                remark: prev.remark,
              }
            : extras),
          customerId: order.customer!.id,
          phone,
          name: order.customer!.name || '',
          email: order.customer!.email || '',
          address: order.customer!.address || '',
        };
      });
    }
    
    if (order.order_type === 'takeaway') {
      setShowParcelTab(true);
    }
    setOrderMode(order.order_type === 'takeaway' ? 'parcel' : order.order_type === 'delivery' ? 'delivery' : 'dine_in');
    if (order.table_id) {
      setSelectedTableId(order.table_id);
      setTempTableLabel('');
      setTableLabel(order.table?.table_no || undefined);
    } else if (order.temp_table_label) {
      setSelectedTableId(null);
      setTempTableLabel(order.temp_table_label);
      setTableLabel(order.temp_table_label);
    }

    if (order.is_split_parent) {
      setCartItems([]);
      const closed = order.status === 'paid' || order.split_status === 'closed';
      setSplitClosed(closed);
      if (closed) {
        setSplitChildren([]);
        return;
      }
      orderService
        .getSplits(order.id, outletId)
        .then((res) => {
          const children = (res?.data?.children ?? []) as OrderRecord[];
          setSplitChildren(children);
          const allPaid =
            children.length > 0 &&
            children.every((c) => c.status === 'paid' || c.payment_status === 'paid');
          if (allPaid || res?.data?.parent?.status === 'paid') {
            setSplitClosed(true);
          }
        })
        .catch(() => toast.error('Could not load split bills'));
      return;
    }
    setSplitChildren([]);
    setSplitClosed(false);
    const localNew = options?.preserveLocalNew ?? [];
    const onlyKotId =
      options?.onlyKotId !== undefined
        ? options.onlyKotId
          ? String(options.onlyKotId)
          : null
        : kotAppendRef.current?.kotId
          ? String(kotAppendRef.current.kotId)
          : null;
    // Merge with current cart so a stale server `new` cannot wipe printed/failed badges.
    // In kot-append mode, only this KOT's lines (+ unassigned new) appear in the cart.
    setCartItems((prev) => {
      let serverLines = cartItemsFromOrder(order, prev, itemTaxByIdRef.current);
      if (onlyKotId) {
        serverLines = serverLines.filter(
          (l) => !l.kotId || String(l.kotId) === onlyKotId,
        );
      }
      const filteredLocalNew = onlyKotId
        ? localNew.filter((l) => !l.kotId || String(l.kotId) === onlyKotId)
        : localNew;
      return [...serverLines, ...filteredLocalNew];
    });
  }, [outletId]);

  // Captain / other billing stations: refresh open bill instantly (keep unsaved local lines).
  const cartItemsRef = useRef(cartItems);
  cartItemsRef.current = cartItems;
  const [printBusy, setPrintBusy] = useState(false);
  /** KOT ids currently mid print — Save-Print must not print these again. */
  const printingKotIdsRef = useRef(new Set<string>());
  /** True while KOT button save→punch→print is running (blocks Save-Print duplicate). */
  const kotFireInFlightRef = useRef(false);
  const currentOrderRef = useRef(currentOrder);
  currentOrderRef.current = currentOrder;

  /** True if this KOT is already printing or already printed (skip duplicate). */
  const shouldSkipKotPrint = useCallback((kotId: string, kotStatus?: string | null) => {
    if (printingKotIdsRef.current.has(kotId)) return true;
    const status = String(kotStatus || '').toLowerCase();
    if (['printed', 'preparing', 'ready', 'served'].includes(status)) return true;
    const cartStatus = cartItemsRef.current.find((l) => l.kotId === kotId)?.kotStatus;
    if (cartStatus === 'printed') return true;
    return false;
  }, []);
  useCurrentOrderSocketSync({
    outletId,
    orderId: currentOrder?.id ?? null,
    // Pause full refetch while printing so badges are not reset mid-confirm.
    pause: busy || printBusy,
    getLocalCart: () => cartItemsRef.current,
    onRemoteOrder: (order, preserveLocalNew) => {
      syncCartFromOrder(order, { preserveLocalNew });
      if (order.table_id) {
        setSelectedTableId(order.table_id);
        setTempTableLabel('');
        if (order.table?.table_no) setTableLabel(order.table.table_no);
      } else if (order.temp_table_label) {
        setSelectedTableId(null);
        setTempTableLabel(order.temp_table_label);
        setTableLabel(order.temp_table_label);
      }
    },
    // Instant badge from socket print:result / kot:updated (no HTTP wait).
    onKotStatus: (kotId, status) => {
      setCartItems((prev) =>
        prev.map((line) => {
          if (line.kotId !== kotId) return line;
          const next = mergeKotStatus(line.kotStatus, status);
          return next === line.kotStatus ? line : { ...line, kotStatus: next };
        }),
      );
      setCurrentOrder((prev) => {
        if (!prev?.kots) return prev;
        return {
          ...prev,
          kots: prev.kots.map((k) => {
            if (k.id !== kotId) return k;
            const next = mergeKotStatus(k.status as CartItem['kotStatus'], status);
            return next === k.status ? k : { ...k, status: next as typeof k.status };
          }),
        };
      });
    },
  });

  // Load an existing order (from table view or Hold tab). Held bills open
  // WITHOUT resuming — they stay in the Hold tab until they are actually paid.
  useEffect(() => {
    const state = location.state as {
      orderId?: string;
      tableId?: string;
      tableLabel?: string;
      fromHold?: boolean;
      newOrder?: number;
      isAddingTable?: boolean;
      orderMode?: 'dine_in' | 'delivery' | 'parcel';
      pendingAction?: 'save-print';
      mode?: 'kot-append' | 'order-edit';
      targetKotId?: string;
      targetKotNo?: number | string;
      settledEdit?: boolean;
      fromOrderList?: boolean;
    } | null;

    if (state?.mode === 'order-edit' && state.orderId) {
      const editKey = `order-edit:${state.orderId}`;
      if (lastProcessedOrderEditKeyRef.current !== editKey) {
        lastProcessedOrderEditKeyRef.current = editKey;
        initializedRef.current = true;
        setKotAppend(null);
        kotAppendRef.current = null;
        if (state.tableId) setSelectedTableId(state.tableId);
        if (state.tableLabel) setTableLabel(state.tableLabel);
        setMobileView('billing');
        orderService
          .details(state.orderId, outletId)
          .then((res) => {
            if (!res?.data) return;
            const order = res.data as OrderRecord;
            // Settled-edit banner / Update Amount only for paid bills from Live Orders.
            // Save·Print (printed, unpaid) is normal billing — not edit mode.
            const settled =
              Boolean(state.settledEdit) ||
              order.status === 'paid' ||
              order.payment_status === 'paid';
            setSettledEdit(settled);
            syncCartFromOrder(order);
            if (order.status === 'cancelled') {
              toast.error('This order is cancelled');
              return;
            }
            toast.success(
              settled
                ? `Settled order #${order.bill_no ?? order.order_no} opened for edit`
                : `Order #${order.bill_no ?? order.order_no} opened`,
            );
          })
          .catch(() => toast.error('Could not load order'));
      }
      return;
    }

    if (
      state?.mode === 'kot-append' &&
      state.orderId &&
      state.targetKotId
    ) {
      const appendKey = `${state.orderId}:${state.targetKotId}`;
      if (lastProcessedAppendKeyRef.current !== appendKey) {
        lastProcessedAppendKeyRef.current = appendKey;
        initializedRef.current = true;
        const append = {
          kotId: state.targetKotId,
          kotNo: state.targetKotNo ?? '',
        };
        kotAppendRef.current = append;
        setKotAppend(append);
        setMobileView('billing');
        orderService
          .details(state.orderId, outletId)
          .then((res) => {
            if (!res?.data) return;
            const order = res.data as OrderRecord;
            syncCartFromOrder(order, { onlyKotId: append.kotId });
            toast.success(
              `Editing KOT #${state.targetKotNo ?? ''} — KOT / Save·Print prints new items only`,
            );
          })
          .catch(() => toast.error('Could not load order'));
      }
      return;
    }
    
    if (state?.newOrder && state.newOrder !== lastProcessedNewOrderRef.current) {
      lastProcessedNewOrderRef.current = state.newOrder;
      resetOrder();
      if (state.isAddingTable) {
        setIsAddingTable(true);
        setMobileView('billing');
      }
      if (state.orderMode) {
        setOrderMode(state.orderMode);
        if (state.orderMode === 'parcel') {
          setShowParcelTab(true);
          setSelectedTableId(null);
          setTableLabel(undefined);
          setTempTableLabel('');
        }
      } else {
        setShowParcelTab(false);
      }
      initializedRef.current = true;
      return;
    }

    if (initializedRef.current) return;
    if (!state) return;
    initializedRef.current = true;
    if (state.tableId) setSelectedTableId(state.tableId);
    if (state.tableLabel) setTableLabel(state.tableLabel);
    if (state.orderId) {
      // Table View / normal reopen — never enter settled edit mode.
      setSettledEdit(false);
      orderService
        .details(state.orderId, outletId)
        .then((res) => {
          if (!res?.data) return;
          const order = res.data as OrderRecord;
          syncCartFromOrder(order);
          if (order.status === 'held') {
            toast.success(
              order.order_type === 'dine_in' || !order.order_type
                ? 'Held bill opened — select a table, then Save / KOT / Save·Print to unhold'
                : 'Held bill opened — Save / KOT / Save·Print to unhold',
            );
          }
        })
        .catch(() => toast.error('Could not load order'));
    }
  }, [location.state, outletId, syncCartFromOrder, resetOrder]);

  const buildPayloadItems = useCallback(
    (items: CartItem[]): SaveOrderItem[] =>
      items.map((l) => ({
        order_item_id: l.orderItemId || undefined,
        item_id: l.item.id,
        variant_id: l.variantId || undefined,
        quantity: l.quantity,
        notes: l.notes?.trim() || undefined,
        addons: l.addons.map((a) => ({ addon_item_id: a.addon_item_id, quantity: a.quantity })),
      })),
    [],
  );

  const doSave = useCallback(
    async (
      itemsOverride?: CartItem[],
      options?: {
        cancelReason?: string;
        discountReason?: string;
        reasonPin?: string;
        tableId?: string;
        assignment?: TempTableAssignment;
        /** Append this cart onto an open temporary-table order. Keeps that bill's header. */
        mergeOrder?: OrderRecord;
      },
    ): Promise<OrderRecord | null> => {
      const mergeOrder = options?.mergeOrder;
      const items = itemsOverride ?? cartItems;
      const orderIdForSave = mergeOrder?.id || currentOrder?.id;
      const discountValueForSave = mergeOrder
        ? Number(mergeOrder.discount_value) || 0
        : discountValue;
      const discountReasonForSave = mergeOrder
        ? mergeOrder.discount_reason
        : options?.discountReason ?? discountReason;
      if (!items.length && !orderIdForSave) {
      toast.error('Cart is empty');
      return null;
    }
    const wasHeld = currentOrder?.status === 'held';
    const assignment = options?.assignment;
    let explicitTableId = '';
    let typedTemp = '';
    if (mergeOrder?.table_id) {
      explicitTableId = mergeOrder.table_id;
    } else if (mergeOrder) {
      typedTemp = String(mergeOrder.temp_table_label || '').trim();
    } else if (assignment?.kind === 'real') {
      explicitTableId = assignment.tableId;
    } else if (assignment?.kind === 'temp') {
      typedTemp = assignment.label.trim();
    } else {
      explicitTableId = options?.tableId || '';
      typedTemp = orderMode === 'dine_in' && !explicitTableId ? tempTableLabel.trim() : '';
    }
    const tableForSave =
      orderMode === 'parcel' || orderMode === 'delivery' || typedTemp
        ? null
        : explicitTableId || selectedTableId || currentOrder?.table_id || null;
    const activeTempLabel = typedTemp
      ? typedTemp
      : orderMode === 'dine_in' && !tableForSave
        ? String(currentOrder?.temp_table_label || '').trim()
        : '';
    const order:any = await saveOrder.mutateAsync({
      order_id: orderIdForSave,
        // UI "parcel" maps to API order_type "takeaway"
        order_type:
          orderMode === 'dine_in' ? 'dine_in' : orderMode === 'parcel' ? 'takeaway' : 'delivery',
        table_id:
          orderMode === 'parcel' || orderMode === 'delivery' || activeTempLabel
            ? null
            : tableForSave || undefined,
        temp_table_label:
          orderMode === 'parcel' || orderMode === 'delivery' ? null : activeTempLabel || null,
        area_id:
          orderMode === 'parcel' || orderMode === 'delivery' ? null : undefined,
      customer_id: customer.customerId || undefined,
      customer: (() => {
        const phone = customer.phone.trim();
        const name = customer.name.trim();
        const address = customer.address.trim();
        const email = customer.email.trim();
        // Always send draft contact fields so name/phone/address/email persist on save.
        if (!phone && !name && !address && !email) return undefined;
        return {
          phone: phone || undefined,
          name: name || undefined,
          address: address || undefined,
          email: email || undefined,
        };
      })(),
      discount_type: mergeOrder ? mergeOrder.discount_type : discountType,
      discount_value: mergeOrder ? Number(mergeOrder.discount_value) || 0 : discountValue,
      discount_reason:
        discountValueForSave > 0 ? discountReasonForSave || undefined : null,
      two_factor_pin: options?.reasonPin,
      delivery_charge: mergeOrder ? Number(mergeOrder.delivery_charge) || 0 : deliveryCharge,
        tax_percent: mergeOrder ? Number(mergeOrder.tax_percent) || 0 : totals.effectiveTaxPercent,
        tax_included: mergeOrder ? Boolean(mergeOrder.tax_included) : taxIncluded,
        service_charge: mergeOrder ? Number(mergeOrder.service_charge) || 0 : totals.serviceTax,
        round_off: mergeOrder ? Number(mergeOrder.round_off) || 0 : totals.roundOff,
      notes: mergeOrder ? mergeOrder.notes || undefined : comment || undefined,
        cancel_reason: options?.cancelReason,
        target_kot_id: kotAppend?.kotId,
        reopen_settled:
          settledEdit ||
          currentOrder?.status === 'paid' ||
          currentOrder?.payment_status === 'paid',
        items: buildPayloadItems(items),
    });
      if (order.status === 'cancelled') {
        resetOrder();
        return order;
      }
    syncCartFromOrder(order);
      if (order.discount_reason == null) {
        setDiscountReason(
          discountValueForSave > 0 ? discountReasonForSave || '' : '',
        );
      }
    if (wasHeld && order.status !== 'held') {
      const tableNo =
        order.table?.table_no || order.temp_table_label || tableLabel || selectedTableId;
      toast.success(
        tableNo
          ? `Bill unheld — assigned to table ${tableNo}`
          : 'Bill unheld — back on floor',
      );
    }
    // Order-edit of a settled bill must stay settled in the UI after save.
    if (order.status === 'paid' || order.payment_status === 'paid') {
      setSettledEdit(true);
      setIsPaid(true);
    } else if (order.status === 'printed' && settledEdit) {
      setSettledEdit(true);
    } else if (order.status !== 'paid' && order.payment_status !== 'paid') {
      setIsPaid(false);
    }
    return order;
    },
    [
      cartItems,
      currentOrder,
      tableLabel,
      tempTableLabel,
      selectedTableId,
      orderMode,
      customer,
      discountType,
      discountValue,
      discountReason,
      deliveryCharge,
      totals.effectiveTaxPercent,
      taxIncluded,
      totals.serviceTax,
      totals.roundOff,
      comment,
      kotAppend?.kotId,
      settledEdit,
      buildPayloadItems,
      saveOrder,
      syncCartFromOrder,
      resetOrder,
    ],
  );

  const needsKotCancelReason = useCallback(
    (items: CartItem[] = cartItems) => {
      if (!currentOrder?.items?.length) return false;
      // Kot-append cart hides sibling KOT lines — only check this ticket.
      const onlyKotId = kotAppend?.kotId ? String(kotAppend.kotId) : null;
      for (const oi of currentOrder.items) {
        if (oi.status !== 'sent') continue;
        if (onlyKotId) {
          const oiKot = oi.kot_id ? String(oi.kot_id) : null;
          if (oiKot && oiKot !== onlyKotId) continue;
        }
        const line = items.find((l) => l.orderItemId === oi.id);
        // Missing line = removed locally (e.g. qty to 0) — reason on Save.
        // Instant X-remove already persisted with its own reason dialog.
        if (!line) return true;
        if (line.quantity < Number(oi.quantity || 0)) return true;
      }
      return false;
    },
    [cartItems, currentOrder, kotAppend?.kotId],
  );

  const handleRemoveItem = (lineId: string) => {
    const line = cartItems.find((l) => l.lineId === lineId);
    if (!line) return;

    // Not sent to kitchen yet — remove locally, no reason.
    if (line.status !== 'sent') {
      setRoundOffManual(null);
      setCartItems((prev) => prev.filter((l) => l.lineId !== lineId));
      return;
    }

    // After KOT: ask reason immediately, then save the removal to kitchen.
    const nextItems = cartItems.filter((l) => l.lineId !== lineId);
    pendingKotActionRef.current = async (reason?: string, pin?: string) => {
      if (!reason?.trim()) return false;
      try {
        setRoundOffManual(null);
        const order = await doSave(nextItems, { cancelReason: reason.trim(), reasonPin: pin });
        if (!order) return false;
        if (kotAppend) {
          const target = (order.kots ?? []).find(
            (k) => String(k.id) === String(kotAppend.kotId),
          );
          if (!target || target.status === 'cancelled') {
            toast.success(`KOT #${kotAppend.kotNo} cancelled — all items removed`);
            setKotAppend(null);
            navigate('/operations/kots', { replace: true });
            return true;
          }
        }
        toast.success('Item removed from kitchen');
        return true;
      } catch (err: unknown) {
        const axiosMsg =
          err &&
          typeof err === 'object' &&
          'response' in err &&
          (err as { response?: { data?: { message?: string } } }).response?.data
            ?.message;
        toast.error(
          typeof axiosMsg === 'string'
            ? axiosMsg
            : err instanceof Error
              ? err.message
              : 'Could not remove kitchen item',
        );
        return false;
      }
    };
    setPendingKotReasonSave({ kind: 'remove-item' });
  };

  const handleUpdateItemNotes = (lineId: string, notes: string) => {
    const trimmed = notes.trim().slice(0, 255);
    const nextItems = cartItems.map((l) =>
      l.lineId === lineId ? { ...l, notes: trimmed || null } : l,
    );
    setCartItems(nextItems);
    // Persist immediately when order exists (and no pending KOT qty cancel).
    if (currentOrder?.id && !needsKotCancelReason(nextItems)) {
      void doSave(nextItems).catch(() => {
        toast.error('Could not save item note');
      });
    }
  };

  const goToDashboard = useCallback(() => {
    resetOrder();
    navigate('/dashboard', { replace: true });
  }, [navigate, resetOrder]);

  const queueBillPrint = useCallback(
    async (
      order: OrderRecord,
      options?: { settleLockedHint?: boolean },
    ): Promise<boolean> => {
      const requestId = firstPrintRequestId(order.print);
      const failSuffix = options?.settleLockedHint
        ? ' — Settle locked until print succeeds'
        : '';
      try {
        await withPrintTimeout(
          printBillWithStationPriority({
            order,
            outlet: printOutlet,
            printer: billPrinter,
            deviceId: stationDeviceId,
            outletId,
            cashierName: billerName,
            requestId,
          }),
        );
        if (requestId) {
          ackPrintJob({
            outletId,
            deviceId: stationDeviceId,
            requestId,
            type: 'bill',
            success: true,
            message: `Bill ${order.bill_no ?? order.order_no} printed`,
          });
        }
        return true;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Could not print bill — check print bridge / station links';
        const fullMessage = `${message}${failSuffix}`;
        if (requestId) {
          ackPrintJob({
            outletId,
            deviceId: stationDeviceId,
            requestId,
            type: 'bill',
            success: false,
            message: fullMessage,
          });
        } else {
          toast.error(fullMessage, { duration: 6000 });
        }
        return false;
      }
    },
    [printOutlet, billPrinter, billerName, stationDeviceId, outletId],
  );

  const printOneKot = useCallback(
    async (args: {
      order: OrderRecord;
      kotId: string;
      kotCode: string;
      printMeta?: {
        request_id?: string;
        stations?: { request_id?: string }[];
      } | null;
      /** When set, print only these order lines (KOT-edit append of new items). */
      onlyOrderItemIds?: string[];
    }) => {
      const { order, kotId, kotCode, printMeta, onlyOrderItemIds } = args;
      const requestId = firstPrintRequestId(printMeta);
      const firedKot = order.kots?.find((k) => k.id === kotId);
      const onlyIds = (onlyOrderItemIds || []).map(String).filter(Boolean);
      const onlySet = onlyIds.length ? new Set(onlyIds) : null;

      const markKotStatus = (next: 'printed' | 'print_failed' | 'new') => {
        setCartItems((prev) =>
          prev.map((line) => {
            const onKot =
              line.kotId === kotId ||
              (firedKot?.items ?? []).some(
                (it) => it.order_item_id === line.orderItemId,
              );
            if (!onKot) return line;
            if (
              onlySet &&
              line.orderItemId &&
              !onlySet.has(String(line.orderItemId))
            ) {
              return line;
            }
            return { ...line, status: 'sent' as const, kotId, kotStatus: next };
          }),
        );
        // Partial append print must not flip the whole KOT lifecycle badge.
        if (onlySet) return;
        setCurrentOrder((prev) => {
          if (!prev?.kots) return prev;
          return {
            ...prev,
            kots: prev.kots.map((k) =>
              k.id === kotId ? { ...k, status: next } : k,
            ),
          };
        });
      };

      // Lock socket refetch for the whole local print so badges don't flicker.
      // Track in-flight KOT so Save-Print does not punch/print the same ticket again.
      printingKotIdsRef.current.add(kotId);
      setPrintBusy(true);
      markKotStatus('new');

      try {
        if (!firedKot) {
          markKotStatus('print_failed');
          if (requestId) {
            ackPrintJob({
              outletId,
              deviceId: stationDeviceId,
              requestId,
              type: 'kot',
              success: false,
              message: `KOT ${kotCode} not found for print`,
            });
          }
          return;
        }

        const printItems = onlySet
          ? (firedKot.items ?? []).filter(
              (item) =>
                item.order_item_id && onlySet.has(String(item.order_item_id)),
            )
          : (firedKot.items ?? []);

        const orderItemIds = printItems
          .map((item) => item.order_item_id)
          .filter((id): id is string => Boolean(id));

        if (!orderItemIds.length) {
          throw new Error('No items to print on this KOT');
        }

        const routing = orderItemIds.length
          ? await resolveKotPrinters.mutateAsync({
              orderItemIds,
              fallbackPrinterId: kotPrinter?.id,
            })
          : { groups: [], unassigned_order_item_ids: [] as string[] };

        await withPrintTimeout(
          printKotGroupsWithStationPriority({
            groups: routing.groups,
            kot: {
              id: firedKot.id,
              kot_code: firedKot.kot_code,
              kot_no: firedKot.kot_no,
              seq_in_order: firedKot.seq_in_order,
              items: printItems,
            },
            order,
            outlet: printOutlet,
            deviceId: stationDeviceId,
            outletId,
            fallbackPrinter: kotPrinter,
            allPrinters: activePrinters,
            billerName,
            requestId,
            duplicate: Boolean(onlySet),
          }),
        );
        // UI first — then socket ack (badge must not wait on DB).
        markKotStatus('printed');
        if (requestId) {
          ackPrintJob({
            outletId,
            deviceId: stationDeviceId,
            requestId,
            type: 'kot',
            success: true,
            message: `KOT ${kotCode} printed`,
          });
        }
      } catch (printErr) {
        const message =
          printErr instanceof Error
            ? printErr.message
            : `KOT ${kotCode} print unsuccessful`;
        markKotStatus('print_failed');
        if (requestId) {
          ackPrintJob({
            outletId,
            deviceId: stationDeviceId,
            requestId,
            type: 'kot',
            success: false,
            message,
          });
        } else {
          toast.error(message);
        }
      } finally {
        printingKotIdsRef.current.delete(kotId);
        setPrintBusy(false);
      }
    },
    [
      activePrinters,
      billerName,
      kotPrinter?.id,
      outletId,
      printOutlet,
      resolveKotPrinters,
      stationDeviceId,
    ],
  ); // setCartItems / setCurrentOrder are stable

  const requestWithKotReason = useCallback(
    (pending: NonNullable<typeof pendingKotReasonSave>, run: (reason?: string, pin?: string) => Promise<boolean>) => {
      if (needsKotCancelReason()) {
        pendingKotActionRef.current = run;
        setPendingKotReasonSave(pending);
        return;
      }
      void run().then((ok) => pending.resolveSummary?.(ok));
    },
    [needsKotCancelReason],
  );

  const handleKotReasonConfirm = async (reason: string, pin?: string) => {
    const run = pendingKotActionRef.current;
    const pending = pendingKotReasonSave;
    if (!run || !pending) return;
    setKotEditBusy(true);
    try {
      const ok = await run(reason, pin);
      if (ok) {
        pending.resolveSummary?.(true);
        pendingKotActionRef.current = null;
        setPendingKotReasonSave(null);
      }
    } finally {
      setKotEditBusy(false);
    }
  };

  /**
   * Add-table mode: create the outlet table before Save / Save·Print / KOT / Save eBill.
   * Returns ok:false when the action must stop (blank number or create failed).
   */
  const ensureTableForNewOrder = useCallback(async (): Promise<
    { ok: true; tableId?: string } | { ok: false }
  > => {
    if (orderMode !== 'dine_in' || !isAddingTable) {
      return { ok: true };
    }
    const already = selectedTableId || ensuredTableIdRef.current;
    if (already) return { ok: true, tableId: already };

    if (creatingTablePromiseRef.current) {
      const id = await creatingTablePromiseRef.current;
      return id ? { ok: true, tableId: id } : { ok: false };
    }

    const tableNo = newTableNo.trim();
    if (!tableNo) {
      toast.error('Table number is required');
      return { ok: false };
    }
    if (!outletId) {
      toast.error('Outlet not available');
      return { ok: false };
    }

    const promise = (async (): Promise<string | null> => {
      setIsCreatingTable(true);
      try {
        const res = await tableService.create({
          table_no: tableNo,
          area_id: newTableAreaId || null,
          capacity: null,
          extra_info: null,
          sequence: 0,
          is_active: true,
          outlet_id: outletId,
        });
        const newTable = res?.data as { id?: string; table_no?: string } | undefined;
        if (!newTable?.id) {
          toast.error('Failed to create table');
          return null;
        }
        ensuredTableIdRef.current = newTable.id;
        setSelectedTableId(newTable.id);
        setTempTableLabel('');
        setTableLabel(newTable.table_no || tableNo);
        setIsAddingTable(false);
        setNewTableNo('');
        setNewTableAreaId('');
        await queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
        return newTable.id;
      } catch (err: unknown) {
        const axiosMsg =
          err &&
          typeof err === 'object' &&
          'response' in err &&
          (err as { response?: { data?: { message?: string } } }).response?.data
            ?.message;
        toast.error(
          typeof axiosMsg === 'string' ? axiosMsg : 'Failed to create table',
        );
        return null;
      } finally {
        setIsCreatingTable(false);
        creatingTablePromiseRef.current = null;
      }
    })();

    creatingTablePromiseRef.current = promise;
    const id = await promise;
    return id ? { ok: true, tableId: id } : { ok: false };
  }, [
    isAddingTable,
    newTableAreaId,
    newTableNo,
    orderMode,
    outletId,
    queryClient,
    selectedTableId,
  ]);

  /** Held dine-in bills need a table before Save / KOT / Save·Print unholds them. */
  const ensureTableForHeldUnhold = useCallback((assignment?: TempTableAssignment): boolean => {
    if (currentOrder?.status !== 'held') return true;
    if (orderMode === 'parcel' || orderMode === 'delivery') return true;
    if (assignment?.kind === 'real' || assignment?.kind === 'temp') return true;
    if (
      selectedTableId ||
      ensuredTableIdRef.current ||
      currentOrder?.table_id ||
      tempTableLabel.trim() ||
      currentOrder?.temp_table_label
    ) {
      return true;
    }
    toast.error('Select an available table to unhold this bill');
    return false;
  }, [currentOrder, orderMode, selectedTableId, tempTableLabel]);

  const applyTableAssignment = useCallback((assignment?: TempTableAssignment) => {
    if (!assignment) return;
    if (assignment.kind === 'real') {
      setSelectedTableId(assignment.tableId);
      setTempTableLabel('');
      setTableLabel(assignment.tableNo);
      return;
    }
    setSelectedTableId(null);
    setTempTableLabel(assignment.label);
    setTableLabel(assignment.label);
  }, []);

  const resolveTempTableDraft = useCallback(async (): Promise<
    | { ok: false }
    | {
        ok: true;
        items?: CartItem[];
        assignment?: TempTableAssignment;
        mergeOrder?: OrderRecord;
      }
  > => {
    if (orderMode !== 'dine_in' || isAddingTable) return { ok: true };
    const draft = tempTableDraft.trim();
    if (!draft) return { ok: true };
    if (draft.length > TEMP_TABLE_LABEL_MAX) {
      toast.error('Temporary table name must be 40 characters or less');
      return { ok: false };
    }

    const tableOrders = liveOrders
      .filter(
        (order) =>
          Boolean(order.table_id) &&
          !order.parent_order_id &&
          (!order.order_type || order.order_type === 'dine_in'),
      )
      .map((order) => ({
        tableId: order.table_id as string,
        orderId: order.id,
        customerId: order.customer_id || order.customer?.id || null,
        phone: order.customer?.phone || null,
        name: order.customer?.name || null,
      }));
    if (
      currentOrder?.table_id &&
      !currentOrder.parent_order_id &&
      !tableOrders.some((order) => order.orderId === currentOrder.id)
    ) {
      tableOrders.push({
        tableId: currentOrder.table_id,
        orderId: currentOrder.id,
        customerId: currentOrder.customer_id || currentOrder.customer?.id || null,
        phone: currentOrder.customer?.phone || null,
        name: currentOrder.customer?.name || null,
      });
    }
    const openTempOrders = liveOrders
      .filter(isDashboardTempOrder)
      .map(toTempResolveOrder)
      .filter((row): row is NonNullable<typeof row> => Boolean(row));
    if (
      currentOrder &&
      isDashboardTempOrder(currentOrder) &&
      !openTempOrders.some((order) => order.id === currentOrder.id)
    ) {
      const self = toTempResolveOrder(currentOrder);
      if (self) openTempOrders.push(self);
    }

    const resolveInput = {
      draft,
      currentOrderId: currentOrder?.id,
      tables: tables.map((table) => ({ id: table.id, tableNo: table.table_no })),
      tableOrders,
      customer,
    };
    let decision = resolveTempTableName({ ...resolveInput, openTempOrders });

    if (decision.kind === 'merge') {
      try {
        const res = await orderService.details(decision.orderId, outletId);
        const full = res?.data as OrderRecord | undefined;
        if (!full?.id) {
          toast.error('Could not load the open table');
          return { ok: false };
        }
        const freshParty = {
          customerId: full.customer_id || full.customer?.id || null,
          phone: full.customer?.phone || null,
          name: full.customer?.name || null,
        };
        const freshTemp = toTempResolveOrder(full);
        const openFresh = openTempOrders.map((order) =>
          order.id === full.id && freshTemp ? freshTemp : order,
        );
        const tableFresh = tableOrders.map((order) =>
          full.table_id && (order.orderId === full.id || order.tableId === full.table_id)
            ? { ...order, ...freshParty, orderId: full.id, tableId: full.table_id }
            : order,
        );
        if (full.table_id && !tableFresh.some((order) => order.orderId === full.id)) {
          tableFresh.push({ tableId: full.table_id, orderId: full.id, ...freshParty });
        }
        const again = resolveTempTableName({
          ...resolveInput,
          openTempOrders: openFresh,
          tableOrders: tableFresh,
        });
        if (again.kind === 'blocked') {
          toast.error(again.message);
          return { ok: false };
        }
        if (again.kind === 'merge') {
          const existingLines = cartItemsFromOrder(full, [], itemTaxByIdRef.current);
          const onRealTable = Boolean(full.table_id);
          return {
            ok: true,
            items: [...existingLines, ...cartItems],
            assignment: onRealTable
              ? {
                  kind: 'real',
                  tableId: full.table_id as string,
                  tableNo: full.table?.table_no || again.label,
                }
              : {
                  kind: 'temp',
                  label: String(full.temp_table_label || again.label).trim(),
                },
            mergeOrder: full,
          };
        }
        decision = again;
      } catch {
        toast.error('Could not load the open table');
        return { ok: false };
      }
    }

    if (decision.kind === 'blocked') {
      toast.error(decision.message);
      return { ok: false };
    }
    if (decision.kind === 'real') {
      return {
        ok: true,
        assignment: { kind: 'real', tableId: decision.tableId, tableNo: decision.tableNo },
      };
    }
    if (decision.kind === 'temp') {
      return { ok: true, assignment: { kind: 'temp', label: decision.label } };
    }
    return { ok: true };
  }, [
    cartItems,
    currentOrder,
    customer,
    isAddingTable,
    liveOrders,
    orderMode,
    outletId,
    tables,
    tempTableDraft,
  ]);

  const prepareTableForSideAction = useCallback(async () => {
    const created = await ensureTableForNewOrder();
    if (!created.ok) return { ok: false as const };
    const resolved = await resolveTempTableDraft();
    if (!resolved.ok) return { ok: false as const };
    const assignment =
      resolved.assignment ??
      (created.tableId
        ? {
            kind: 'real' as const,
            tableId: created.tableId,
            tableNo:
              tables.find((table) => table.id === created.tableId)?.table_no ||
              newTableNo.trim() ||
              'Table',
          }
        : undefined);
    if (!ensureTableForHeldUnhold(assignment)) return { ok: false as const };
    applyTableAssignment(assignment);
    return {
      ok: true as const,
      items: 'items' in resolved ? resolved.items : undefined,
      assignment,
      mergeOrder: 'mergeOrder' in resolved ? resolved.mergeOrder : undefined,
    };
  }, [
    applyTableAssignment,
    ensureTableForHeldUnhold,
    ensureTableForNewOrder,
    newTableNo,
    resolveTempTableDraft,
    tables,
  ]);

  const handleSave = () => {
    requestWithKotReason({ kind: 'save' }, async (cancelReason, reasonPin) => {
      if (sideActionLockRef.current) return false;
      sideActionLockRef.current = true;
      try {
        const prepared = await prepareTableForSideAction();
        if (!prepared.ok) return false;
        const order = await doSave(prepared.items, {
          cancelReason,
          reasonPin,
          assignment: prepared.assignment,
          mergeOrder: prepared.mergeOrder,
        });
        if (order) setTempTableDraft('');
        if (!order) return false;
        if (kotAppend) {
          const target = (order.kots ?? []).find(
            (k) => String(k.id) === String(kotAppend.kotId),
          );
          if (!target || target.status === 'cancelled') {
            toast.success(`KOT #${kotAppend.kotNo} cancelled — all items removed`);
            setKotAppend(null);
            navigate('/operations/kots', { replace: true });
            return true;
          }
          toast.success(`Saved KOT #${kotAppend.kotNo}`);
          return true;
        }
        if (order.status === 'held') {
          toast('Bill still on hold — select a table, then Save again to unhold', {
            icon: 'ℹ️',
          });
          return true;
        }
        if (orderMode === 'parcel') {
          toast.success(
            order.status === 'printed'
              ? `Saved bill ${order.bill_no ?? order.order_no}`
              : `Saved pickup ${order.order_no}`,
          );
          goToDashboard();
          return true;
        }
        if (order.status === 'printed') {
          toast.success(`Saved bill ${order.bill_no ?? order.order_no}`);
          return true;
        }
        toast.success(`Saved order ${order.order_no}`);
        goToDashboard();
        return true;
      } catch (err: unknown) {
        const axiosMsg =
          err &&
          typeof err === 'object' &&
          'response' in err &&
          (err as { response?: { data?: { message?: string } } }).response?.data
            ?.message;
        toast.error(
          typeof axiosMsg === 'string'
            ? axiosMsg
            : err instanceof Error
              ? err.message
              : 'Could not save order',
        );
        return false;
      } finally {
        sideActionLockRef.current = false;
      }
    });
  };

  const handleSaveEbill = () => {
    requestWithKotReason({ kind: 'save-ebill' }, async (cancelReason, reasonPin) => {
      if (sideActionLockRef.current) return false;
      sideActionLockRef.current = true;
      try {
        const prepared = await prepareTableForSideAction();
        if (!prepared.ok) return false;
        let order = await doSave(prepared.items, {
          cancelReason,
          reasonPin,
          assignment: prepared.assignment,
          mergeOrder: prepared.mergeOrder,
        });
        if (order) setTempTableDraft('');
        if (!order) return false;

        // Clear unsent items so settlement unlocks (same gate as Save·Print).
        const hasUnsent = (order.items || []).some((item) => item.status === 'new');
        const kotAlreadyInFlight =
          kotFireInFlightRef.current || printingKotIdsRef.current.size > 0;
        if (hasUnsent && !kotAlreadyInFlight && !kotAppend) {
          try {
            const kotRes = await fireKot.mutateAsync(order.id);
            printingKotIdsRef.current.add(kotRes.kot_id);
            syncCartFromOrder(kotRes.order);
            order = kotRes.order;
            await printOneKot({
              order: kotRes.order,
              kotId: kotRes.kot_id,
              kotCode: kotRes.kot_code,
              printMeta: kotRes.punch?.print,
            });
          } catch (kotError) {
            const message =
              kotError instanceof Error ? kotError.message : '';
            if (!/no new items/i.test(message)) {
              throw kotError;
            }
          }
        }

        if (order.status !== 'printed') {
          const billed = await generateBill.mutateAsync({
            orderId: order.id,
            electronic: true,
          });
          syncCartFromOrder(billed);
          toast.success(`eBill saved · ${billed.bill_no ?? billed.order_no}`);
          return true;
        }

        syncCartFromOrder(order);
        toast.success(`eBill saved · ${order.bill_no ?? order.order_no}`);
        return true;
      } catch (err: unknown) {
        const axiosMsg =
          err &&
          typeof err === 'object' &&
          'response' in err &&
          (err as { response?: { data?: { message?: string } } }).response?.data
            ?.message;
        toast.error(
          typeof axiosMsg === 'string'
            ? axiosMsg
            : err instanceof Error
              ? err.message
              : 'Could not save eBill',
        );
        return false;
      } finally {
        sideActionLockRef.current = false;
      }
    });
  };

  const handleCancelAppendKot = () => {
    if (!kotAppend) return;
    setCancelAppendKotOpen(true);
  };

  const handleCancelOrderClick = () => {
    if (!currentOrder?.id) return;
    setCancelOrderOpen(true);
  };

  const handleCancelOrderConfirm = async (reason: string, pin?: string) => {
    if (!currentOrder?.id) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      toast.error('Please enter a cancel reason');
      return;
    }
    setKotEditBusy(true);
    try {
      await cancelOrderMut.mutateAsync({
        orderId: currentOrder.id,
        reason: trimmed,
        twoFactorPin: pin,
      });
      toast.success(
        `Order #${currentOrder.bill_no ?? currentOrder.order_no} cancelled`,
      );
      setCancelOrderOpen(false);
      resetOrder();
      navigate('/operations/orders', { replace: true });
    } catch (err: unknown) {
      const axiosMsg =
        err &&
        typeof err === 'object' &&
        'response' in err &&
        (err as { response?: { data?: { message?: string } } }).response?.data
          ?.message;
      toast.error(
        typeof axiosMsg === 'string'
          ? axiosMsg
          : err instanceof Error
            ? err.message
            : 'Could not cancel order',
      );
    } finally {
      setKotEditBusy(false);
    }
  };

  const handleCancelAppendKotConfirm = async (reason: string, pin?: string) => {
    if (!kotAppend) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      toast.error('Please enter a cancel reason');
      return;
    }
    setKotEditBusy(true);
    try {
      await updateKotStatus.mutateAsync({
        kotId: kotAppend.kotId,
        status: 'cancelled',
        reason: trimmed,
        twoFactorPin: pin,
      });
      toast.success(`KOT #${kotAppend.kotNo} cancelled`);
      setCancelAppendKotOpen(false);
      resetOrder();
      navigate('/operations/kots', { replace: true });
    } catch (err) {
      const message = isAxiosError(err) ? err.response?.data?.message : undefined;
      toast.error(message || 'Could not cancel KOT');
    } finally {
      setKotEditBusy(false);
    }
  };

  const handleSaveSummary = (summaryDiscountReason?: string, pin?: string): Promise<boolean> =>
    new Promise((resolve) => {
      requestWithKotReason({ kind: 'save-summary', resolveSummary: resolve }, async (cancelReason, reasonPin) => {
        try {
          const order = await doSave(undefined, {
            cancelReason,
            discountReason: summaryDiscountReason ?? discountReason,
            reasonPin: reasonPin ?? pin,
          });
          if (!order) return false;
          toast.success('Billing changes saved');
          return true;
        } catch (err) {
          const message = isAxiosError(err) ? err.response?.data?.message : undefined;
          toast.error(message || 'Could not save billing changes');
          return false;
        }
      });
    });

  /** Order-item ids on the edit target KOT that were not sent before this save. */
  const newlyAppendedItemIds = (
    before: OrderRecord | null,
    after: OrderRecord,
    targetKotId: string,
  ) => {
    const prevSent = new Set(
      (before?.items ?? [])
        .filter(
          (i) =>
            i.status === 'sent' &&
            i.kot_id &&
            String(i.kot_id) === String(targetKotId),
        )
        .map((i) => String(i.id)),
    );
    return (after.items ?? [])
      .filter(
        (i) =>
          i.status === 'sent' &&
          i.kot_id &&
          String(i.kot_id) === String(targetKotId) &&
          !prevSent.has(String(i.id)),
      )
      .map((i) => String(i.id));
  };

  const handleFireKot = () => {
    requestWithKotReason({ kind: 'fire-kot' }, async (cancelReason, reasonPin) => {
      if (sideActionLockRef.current) return false;
      sideActionLockRef.current = true;
      kotFireInFlightRef.current = true;
      try {
        const prepared = await prepareTableForSideAction();
        if (!prepared.ok) return false;
        const saveOptions = {
          cancelReason,
          reasonPin,
          assignment: prepared.assignment,
          mergeOrder: prepared.mergeOrder,
        };
        // KOT-edit: append new lines onto the same kot_no, print only those lines.
        if (kotAppend) {
          const hasNew = cartItems.some(
            (l) => l.status === 'new' || !l.orderItemId,
          );
          if (!hasNew && !needsKotCancelReason()) {
            toast.error('No new items to print on this KOT');
            return false;
          }
          const before = currentOrder;
          const order = await doSave(prepared.items, saveOptions);
          if (order) setTempTableDraft('');
          if (!order) return false;
          const newIds = newlyAppendedItemIds(before, order, kotAppend.kotId);
          if (!newIds.length) {
            toast.success(`Saved KOT #${kotAppend.kotNo}`);
            return true;
          }
          const kot = (order.kots ?? []).find(
            (k) => String(k.id) === String(kotAppend.kotId),
          );
          if (!kot) {
            toast.error('KOT not found after save');
            return false;
          }
          printingKotIdsRef.current.add(kot.id);
          await printOneKot({
            order,
            kotId: kot.id,
            kotCode: kot.kot_code,
            onlyOrderItemIds: newIds,
          });
          toast.success(
            `KOT #${kotAppend.kotNo} — printed ${newIds.length} new item(s)`,
          );
          goToDashboard();
          return true;
        }

        const order = await doSave(prepared.items, saveOptions);
        if (order) setTempTableDraft('');
        if (!order) return false;
      const res = await fireKot.mutateAsync(order.id);
        // Claim before print so Save-Print cannot start a second KOT print.
        printingKotIdsRef.current.add(res.kot_id);
      syncCartFromOrder(res.order);
        await printOneKot({
          order: res.order,
          kotId: res.kot_id,
          kotCode: res.kot_code,
          printMeta: res.punch?.print,
        });
        goToDashboard();
        return true;
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Could not fire KOT',
        );
        return false;
      } finally {
        kotFireInFlightRef.current = false;
        sideActionLockRef.current = false;
      }
    });
  };

  const handleAssignCaptain = (captainId: string | null) => {
    requestWithKotReason(
      { kind: 'assign-captain', captainId },
      async (cancelReason, reasonPin) => {
        try {
      let order = currentOrder;
          if (!order || needsKotCancelReason()) {
            order = await doSave(undefined, { cancelReason, reasonPin });
            if (!order) return false;
          }
          const updated = await assignCaptain.mutateAsync({
            orderId: order.id,
            captainId,
          });
      syncCartFromOrder(updated);
      const name = captains.find((c) => c.id === captainId)?.name;
          toast.success(
            captainId ? `Assigned to ${name ?? 'captain'}` : 'Captain unassigned',
          );
          return true;
    } catch {
      toast.error('Could not assign captain');
          return false;
        }
      },
    );
  };

  const handleSaveAndPrint = (method: PaymentMethod | null) => {
    requestWithKotReason({ kind: 'save-print', method }, async (cancelReason, reasonPin) => {
      if (sideActionLockRef.current) return false;
      sideActionLockRef.current = true;
      try {
        const prepared = await prepareTableForSideAction();
        if (!prepared.ok) return false;
        const beforeOrder = currentOrder;
        let order = await doSave(prepared.items, {
          cancelReason,
          reasonPin,
          assignment: prepared.assignment,
          mergeOrder: prepared.mergeOrder,
        });
        if (order) setTempTableDraft('');
        if (!order) return false;

        // KOT button already running → Save-Print only bills (no second KOT).
        const kotAlreadyInFlight =
          kotFireInFlightRef.current || printingKotIdsRef.current.size > 0;

        let punchedKotId: string | null = null;

        if (kotAppend && !kotAlreadyInFlight) {
          // Edit mode: keep same kot_no; print only newly appended lines.
          const newIds = newlyAppendedItemIds(
            beforeOrder,
            order,
            kotAppend.kotId,
          );
          if (newIds.length) {
            const kot = (order.kots ?? []).find(
              (k) => String(k.id) === String(kotAppend.kotId),
            );
            if (kot) {
              printingKotIdsRef.current.add(kot.id);
              punchedKotId = kot.id;
              await printOneKot({
                order,
                kotId: kot.id,
                kotCode: kot.kot_code,
                onlyOrderItemIds: newIds,
              });
            }
          }
        } else {
          const hasUnsent = (order.items || []).some(
            (item) => item.status === 'new',
          );

          // Only punch kitchen when there are new (unsent) items and KOT isn't already firing.
          if (hasUnsent && !kotAlreadyInFlight) {
            try {
              const kotRes = await fireKot.mutateAsync(order.id);
              printingKotIdsRef.current.add(kotRes.kot_id);
              syncCartFromOrder(kotRes.order);
              order = kotRes.order;
              punchedKotId = kotRes.kot_id;
              await printOneKot({
                order: kotRes.order,
                kotId: kotRes.kot_id,
                kotCode: kotRes.kot_code,
                printMeta: kotRes.punch?.print,
              });
            } catch (kotError) {
              const message =
                kotError instanceof Error ? kotError.message : '';
              if (!/no new items/i.test(message)) {
                throw kotError;
              }
            }
          }

          // Print only KOTs that still need it — never re-print one already printing/printed.
          if (!kotAlreadyInFlight) {
            const mergeKots = [
              ...(order.kots || []),
              ...(currentOrderRef.current?.kots || []),
            ];
            const seenKotIds = new Set<string>();
            const retryList = mergeKots.filter((kot) => {
              if (seenKotIds.has(kot.id)) return false;
              seenKotIds.add(kot.id);
              if (kot.id === punchedKotId) return false;
              if (kot.status !== 'new' && kot.status !== 'print_failed') {
                return false;
              }
              return !shouldSkipKotPrint(kot.id, kot.status);
            });
            for (const kot of retryList) {
              await printOneKot({
                order,
                kotId: kot.id,
                kotCode: kot.kot_code,
              });
            }
          }
        }

      const billed = await generateBill.mutateAsync(order.id);
      setCurrentOrder(billed);
      if (method) {
        const paid = await payOrder.mutateAsync({
          orderId: order.id,
          payments: [{ method, amount: Number(billed.total) }],
        });
          await queueBillPrint(paid);
          toast.success(`Paid · ${paid.bill_no ?? paid.order_no}`);
      } else {
          await queueBillPrint(billed, { settleLockedHint: true });
          toast.success(`Bill ${billed.bill_no ?? billed.order_no} printed`);
      }
        return true;
    } catch {
      toast.error('Could not complete billing');
        return false;
      } finally {
        sideActionLockRef.current = false;
      }
    });
  };

  useEffect(() => {
    const state = location.state as {
      orderId?: string;
      pendingAction?: 'save-print';
    } | null;
    if (
      state?.pendingAction !== 'save-print' ||
      !state.orderId ||
      currentOrder?.id !== state.orderId ||
      autoPrintOrderRef.current === state.orderId ||
      busy
    ) {
      return;
    }
    autoPrintOrderRef.current = state.orderId;
    void handleSaveAndPrint(null);
  }, [location.state, currentOrder?.id, busy]);

  const handleOpenSplit = () => {
    requestWithKotReason({ kind: 'split' }, async (cancelReason, reasonPin) => {
      try {
        const order = await doSave(undefined, { cancelReason, reasonPin });
        if (!order) return false;
        if (order.is_split_parent) {
          toast.error('Order is already split');
          return false;
        }
        const missingIds = cartItems.some((l) => !l.orderItemId);
        if (missingIds) {
          toast.error('Save the order before splitting');
          return false;
        }
        setSplitModalOpen(true);
        return true;
      } catch {
        toast.error('Could not prepare split');
        return false;
      }
    });
  };

  const handleHold = () => {
    if (currentOrder?.status === 'held') {
      toast('This bill is already on hold.', { icon: 'ℹ️' });
      return;
    }
    requestWithKotReason({ kind: 'hold' }, async (cancelReason, reasonPin) => {
      try {
        const order = await doSave(undefined, { cancelReason, reasonPin });
        if (!order) return false;
        if (order.is_split_parent) {
          toast.error('Cannot hold a split order');
          return false;
        }
        const label =
          customer.name.trim() ||
          customer.phone.trim() ||
          undefined;
        await holdOrder.mutateAsync({ orderId: order.id, hold_label: label });
        toast.success(
          orderMode === 'parcel' ? 'Bill on hold' : 'Bill on hold — table released',
        );
        resetOrder();
        return true;
      } catch {
        toast.error('Could not hold bill');
        return false;
      }
    });
  };

  const handlePreviewSplit = async (payload: SplitOrderPayload) => {
    if (!currentOrder?.id) throw new Error('No order');
    return previewSplit.mutateAsync({ orderId: currentOrder.id, payload });
  };

  const handleConfirmSplit = async (payload: SplitOrderPayload) => {
    if (!currentOrder?.id) throw new Error('No order');
    const result = await confirmSplit.mutateAsync({ orderId: currentOrder.id, payload });
    setCurrentOrder(result.parent);
    setSplitChildren(result.children);
    setCartItems([]);
    toast.success(`Split into ${result.children.length} bills`);
  };

  const releaseTableAfterSplit = useCallback(() => {
    setSplitClosed(true);
    void queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
    toast.success('All split bills paid — table released');
  }, [queryClient, outletId]);

  const refreshSplits = useCallback(async () => {
    if (!currentOrder?.id) return;
    const res = await orderService.getSplits(currentOrder.id, outletId);
    if (res?.data) {
      setCurrentOrder(res.data.parent as OrderRecord);
      const children = (res.data.children ?? []) as OrderRecord[];
      setSplitChildren(children);
      const parentPaid = res.data.parent?.status === 'paid' || res.data.parent?.split_status === 'closed';
      const allPaid =
        children.length > 0 &&
        children.every((c) => c.status === 'paid' || c.payment_status === 'paid');
      if (parentPaid || allPaid) {
        releaseTableAfterSplit();
      }
    }
  }, [currentOrder?.id, outletId, releaseTableAfterSplit]);

  /**
   * Settle from the items cart (payment type + amount) — no popup.
   * Full settle modal remains on dashboard Table View only.
   */
  const handleUpdateSettlementDirect = async (
    amount: number,
    method: PaymentMethod,
  ) => {
    if (!currentOrder?.id) return;
    const settlementAmount = Math.max(0, Number(amount) || 0);
    const canUpdateSettled =
      settledEdit &&
      (currentOrder.status === 'printed' ||
        currentOrder.status === 'paid' ||
        (currentOrder.status === 'saved' && currentOrder.bill_no != null));
    if (currentOrder.status !== 'printed' && !canUpdateSettled) {
      toast.error('Settle is only available after bill print succeeds');
      return;
    }
    try {
      let orderId = currentOrder.id;
      let billTotal = Number(currentOrder.total || totals.total) || 0;
      if (settledEdit) {
        const saved = await doSave(undefined);
        if (!saved) return;
        orderId = saved.id;
        billTotal = Number(saved.total || billTotal) || 0;
      }
      const replaceSettlement =
        settledEdit ||
        currentOrder.status === 'paid' ||
        currentOrder.payment_status === 'paid';
      const paid = Number(currentOrder.paid_amount || 0);
      const priorWaived = Number(currentOrder.waived_off_amount || 0);
      const amountDue = Math.max(0, round2(billTotal - paid + priorWaived));
      const waivedOffAmount = replaceSettlement
        ? round2(settlementAmount - billTotal)
        : round2(settlementAmount - amountDue);
      const updated = await payOrder.mutateAsync({
        orderId,
        payments: [{ method: method || 'cash', amount: settlementAmount }],
        requirePrinted: !replaceSettlement,
        replaceSettlement,
        waived_off_amount: waivedOffAmount,
        customer_paid: settlementAmount,
        change_amount: 0,
      });
      syncCartFromOrder(updated);
      if (updated.payment_status === 'paid' || updated.status === 'paid') {
        setSettledEdit(true);
        setIsPaid(true);
        const waiveTxt =
          Math.abs(waivedOffAmount) > 0.005
            ? ` · Waived ₹${waivedOffAmount > 0 ? '+' : ''}${waivedOffAmount.toFixed(2)}`
            : '';
        const methodLabel = (method || 'cash').toUpperCase();
        toast.success(
          replaceSettlement
            ? `Settlement updated · ${methodLabel} · ₹${settlementAmount.toLocaleString(
                'en-IN',
                { minimumFractionDigits: 2 },
              )}`
            : `Settled · ${updated.bill_no ?? updated.order_no}${waiveTxt}`,
        );
        if (!replaceSettlement) goToDashboard();
      } else {
        const remaining = Math.max(
          0,
          Number(updated.total || 0) -
            Number(updated.paid_amount || 0) +
            Number(updated.waived_off_amount || 0),
        );
        toast.success(
          `Part payment ₹${settlementAmount.toLocaleString('en-IN', {
            minimumFractionDigits: 2,
          })} saved · ₹${remaining.toLocaleString('en-IN', {
            minimumFractionDigits: 2,
          })} remaining`,
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not settle bill — print bill first',
      );
    }
  };

  const handlePaySplitChild = async (child: OrderRecord, method: PaymentMethod) => {
    try {
      const billed = await generateBill.mutateAsync(child.id);
      const paid = await payOrder.mutateAsync({
        orderId: child.id,
        payments: [{ method, amount: Number(billed.total) }],
      });
      toast.success(
        `${child.split_label || 'Bill'} paid · ${paid.bill_no ?? paid.order_no}`,
      );
      queueBillPrint(paid);

      if (paid.split_parent_closed) {
        releaseTableAfterSplit();
        setSplitChildren((prev) =>
          prev.map((c) => (c.id === child.id ? { ...c, ...paid, status: 'paid' as const } : c)),
        );
        return;
      }

      setSplitChildren((prev) =>
        prev.map((c) => (c.id === child.id ? { ...c, ...paid, status: 'paid' as const } : c)),
      );
      await refreshSplits();
    } catch {
      toast.error('Could not pay split bill');
    }
  };

  const isSplitParent = Boolean(currentOrder?.is_split_parent);

  return (
    <div className="flex flex-col lg:flex-row gap-2 lg:gap-4 h-[calc(100vh-124px)] overflow-hidden w-full">
      <CategoriesPanel
        categories={categoriesWithCounts}
        activeCategoryId={activeCategoryId}
        onSelectCategory={(id) => {
          setActiveCategoryId(id);
          setSearchQuery('');
        }}
        onAddCategory={handleAddCategory}
      />

      <div className={`flex-1 min-w-0 h-full flex flex-col ${mobileView === 'items' ? 'flex' : 'hidden lg:flex'}`}>
        <div className="lg:hidden shrink-0 flex items-center gap-1.5 overflow-x-auto pb-1.5 mb-1.5 scrollbar-hide border-b border-gray-150/60">
          <button
            onClick={handleAddCategory}
            className="w-[26px] h-[26px] flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-500 hover:text-gray-800 shrink-0 cursor-pointer transition-colors active:scale-95"
            title="Add Category"
          >
            <Plus className="w-3 h-3" />
          </button>
          {categoriesWithCounts.map((category) => {
            const isActive = category.id === activeCategoryId;
            return (
              <button
                key={category.id}
                onClick={() => {
                  setActiveCategoryId(category.id);
                  setSearchQuery('');
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap cursor-pointer transition-all ${
                  isActive ? 'bg-[#7B1125] text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {category.name}
              </button>
            );
          })}
        </div>

        {menuLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400 gap-1">
            <span className="text-[13px] font-bold">
              {orderMode === 'parcel' ? 'Preparing pickup menu…' : 'Preparing dine-in menu…'}
            </span>
            <span className="text-[11px]">Setting up items for this outlet</span>
          </div>
        ) : (
          <ItemsGrid
            items={itemsLoading ? [] : filteredItems}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectItem={handleSelectItem}
          />
        )}

        {mobileView === 'items' && (
          <div className="lg:hidden shrink-0 bg-white border-t border-gray-200 p-2.5 flex items-center justify-between gap-4 mt-auto rounded-t-xl shadow-[0_-4px_12px_rgba(0,0,0,0.05)] select-none">
            <div className="flex flex-col">
              <span className="text-[9px] text-gray-500 font-bold uppercase tracking-wider">Total Bill</span>
              <span className="text-[14px] font-black text-gray-900 leading-none mt-0.5">₹{totals.total.toFixed(0)}</span>
            </div>
            <button
              onClick={() => setMobileView('billing')}
              className="bg-[#7B1125] hover:bg-[#8d142b] text-white font-bold text-[11.5px] px-4 py-1.5 rounded-lg shadow-md cursor-pointer transition-all active:scale-95 flex items-center gap-2"
            >
              <span>View Order</span>
              {cartItems.length > 0 && (
                <span className="bg-white/20 text-white text-[9px] px-1.5 py-0.5 rounded-full font-bold">{totals.totalQty}</span>
              )}
            </button>
          </div>
        )}
      </div>

      <div className={`w-full lg:w-auto h-full shrink-0 ${mobileView === 'billing' ? 'flex' : 'hidden lg:flex'}`}>
        <BillingPanel
          cartItems={cartItems}
          onUpdateQuantity={handleUpdateQuantity}
          onSetQuantity={handleSetQuantity}
          onRemoveItem={handleRemoveItem}
          onUpdateItemNotes={handleUpdateItemNotes}
          orderMode={orderMode}
          setOrderMode={(mode) => {
            setOrderMode(mode);
            if (mode !== 'dine_in') {
              setSelectedTableId(null);
              setTableLabel(undefined);
              setTempTableLabel('');
              setTempTableDraft('');
            }
          }}
          showParcelTab={showParcelTab}
          isPaid={isPaid}
          setIsPaid={setIsPaid}
          onBackToItems={() => setMobileView('items')}
          currentOrder={currentOrder}
          tableLabel={tableLabel}
          areaName={currentAreaName}
          tempTableDraft={tempTableDraft}
          onTempTableDraftChange={setTempTableDraft}
          isAddingTable={isAddingTable}
          newTableNo={newTableNo}
          onNewTableNoChange={setNewTableNo}
          newTableAreaId={newTableAreaId}
          onNewTableAreaIdChange={setNewTableAreaId}
          areas={areas}
          onCancelAddTable={() => {
            setIsAddingTable(false);
            setNewTableNo('');
            setNewTableAreaId('');
            ensuredTableIdRef.current = null;
          }}
          discountType={discountType}
          discountValue={discountValue}
          discountReason={discountReason}
          onDiscountReasonChange={setDiscountReason}
          onDiscountChange={(type, value) => {
            setDiscountType(type);
            setDiscountValue(
              Math.min(type === 'percentage' ? 100 : totals.subtotal, Math.max(0, value || 0)),
            );
          }}
          deliveryCharge={deliveryCharge}
          onDeliveryChange={setDeliveryCharge}
          taxIncluded={taxIncluded}
          onTaxIncludedChange={setTaxIncluded}
          serviceTaxPercent={serviceTaxPercent}
          onServiceTaxPercentChange={setServiceTaxPercent}
          roundOffManual={roundOffManual}
          onRoundOffChange={setRoundOffManual}
          onRoundOffAuto={() => setRoundOffManual(null)}
          totals={totals}
          busy={busy}
          onSave={handleSave}
          onSaveEbill={handleSaveEbill}
          onSaveSummary={handleSaveSummary}
          needsKitchenChangeReason={needsKotCancelReason()}
          onSaveAndPrint={handleSaveAndPrint}
          onFireKot={handleFireKot}
          kotAppend={kotAppend}
          onCancelKot={handleCancelAppendKot}
          settledEdit={settledEdit}
          onCancelOrder={handleCancelOrderClick}
          onUpdateSettlementDirect={handleUpdateSettlementDirect}
          comment={comment}
          onCommentChange={setComment}
          customer={customer}
          onCustomerChange={handleCustomerChange}
          onCustomerClear={handleCustomerClear}
          onReorderHistory={handleReorderHistory}
          captains={captains}
          selectedCaptainId={currentOrder?.captain_id ?? currentOrder?.captain?.id ?? null}
          onAssignCaptain={handleAssignCaptain}
          isSplitParent={isSplitParent}
          splitChildren={splitChildren}
          splitClosed={splitClosed}
          onSplit={handleOpenSplit}
          onHold={handleHold}
          onPaySplitChild={handlePaySplitChild}
          onStartNewOrder={resetOrder}
        />
      </div>

      <SplitBillModal
        open={splitModalOpen}
        onClose={() => setSplitModalOpen(false)}
        cartItems={cartItems}
        onPreview={handlePreviewSplit}
        onConfirm={handleConfirmSplit}
        busy={confirmSplit.isPending}
      />

      {optionItem && (
        <ItemOptionsModal
          item={optionItem}
          onClose={() => setOptionItem(null)}
          onConfirm={(selection) => {
            addLine(optionItem, selection);
            setOptionItem(null);
          }}
        />
      )}

      <KotChangeReasonDialog
        open={!!pendingKotReasonSave}
        title={
          pendingKotReasonSave?.kind === 'remove-item'
            ? 'Remove kitchen item'
            : 'Kitchen item change reason'
        }
        message={
          pendingKotReasonSave?.kind === 'remove-item'
            ? 'You are removing a kitchen-sent (KOT) item. Enter a reason to update the kitchen ticket now.'
            : 'You reduced kitchen-sent (KOT) item quantity. Enter a reason to save and update the kitchen ticket.'
        }
        confirmLabel={
          pendingKotReasonSave?.kind === 'remove-item'
            ? 'Remove with reason'
            : 'Save with reason'
        }
        loading={kotEditBusy}
        onConfirm={handleKotReasonConfirm}
        onCancel={() => {
          if (kotEditBusy) return;
          pendingKotReasonSave?.resolveSummary?.(false);
          pendingKotActionRef.current = null;
          setPendingKotReasonSave(null);
        }}
      />

      <KotChangeReasonDialog
        open={cancelAppendKotOpen}
        title={kotAppend ? `Cancel KOT #${kotAppend.kotNo}` : 'Cancel KOT'}
        message="Enter a reason to cancel this kitchen ticket. Sent items on this KOT will be cancelled."
        confirmLabel="Cancel KOT"
        loading={kotEditBusy || updateKotStatus.isPending}
        onConfirm={handleCancelAppendKotConfirm}
        onCancel={() => {
          if (kotEditBusy || updateKotStatus.isPending) return;
          setCancelAppendKotOpen(false);
        }}
      />

      <KotChangeReasonDialog
        open={cancelOrderOpen}
        title={
          currentOrder
            ? `Cancel Order #${currentOrder.bill_no ?? currentOrder.order_no}`
            : 'Cancel Order'
        }
        message="Enter a reason to cancel this order. This cannot be undone."
        confirmLabel="Cancel Order"
        loading={kotEditBusy || cancelOrderMut.isPending}
        onConfirm={handleCancelOrderConfirm}
        onCancel={() => {
          if (kotEditBusy || cancelOrderMut.isPending) return;
          setCancelOrderOpen(false);
        }}
      />
    </div>
  );
}
