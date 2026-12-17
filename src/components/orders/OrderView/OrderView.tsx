import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { OrderFilters, type OrderBoardCounts, type OrderQueueFilter } from './OrderFilters';
import { OrderCardBoard } from './OrderCardBoard';
import { orderBoardQueue } from './OrderLiveCard';
import { OrderDetailsModal } from './OrderDetailsModal';
import { OrderAdvancedFilterModal } from './OrderAdvancedFilterModal';
import type { Order } from './orderMockData';
import { ConfirmDialog } from '../../ConfirmDialog';
import { KotChangeReasonDialog } from '../../items/KotChangeReasonDialog';
import { CaptainPickerModal } from '../CaptainPickerModal';
import { useCancelOrder, useLiveOrders, useUpdateKotStatus } from '../../../hooks/useOrders';
import { mapOrderRecordToView } from '../../../utils/orderMapper';
import {
  filterOrdersByCategory,
  filterOrdersBySearch,
  filterOrdersByAdvanced,
  type OrderCategoryFilter,
} from '../../../utils/orderFilters';
import { orderService } from '../../../services/order';
import type { OrderRecord } from '../../../services/order';
import { useOutletId } from '../../../hooks/useBillingData';
import { useAppSelector } from '../../../store/hooks';
import { usePrinterDefaults } from '../../../hooks/usePrinters';
import { printBillWithStationPriority } from '../../../utils/stationPrint';

interface OrderViewProps {
  viewDetails: boolean;
  queue: OrderQueueFilter;
  onCounts: (counts: OrderBoardCounts) => void;
}

export function OrderView({ viewDetails, queue, onCounts }: OrderViewProps) {
  const navigate = useNavigate();
  const outletId = useOutletId();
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
  const { data: printerDefaults } = usePrinterDefaults();
  const billPrinter = printerDefaults?.bill ?? null;
  const pickupBillPrinter = printerDefaults?.pickup_bill ?? null;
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
  const cashierName = authUser?.email?.split('@')[0] || 'cashier';
  const [activeCategory, setActiveCategory] = useState<OrderCategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Advanced filters state
  const [isAdvancedFilterOpen, setIsAdvancedFilterOpen] = useState(false);
  const [advancedFilters, setAdvancedFilters] = useState<{
    from_date?: string;
    to_date?: string;
    order_no?: string;
    customer_name?: string;
    customer_mobile?: string;
    status?: string;
    payment_type?: string;
    amount_op?: string;
    amount_val?: string;
  }>({});

  const appliedFilterCount = [
    advancedFilters.from_date,
    advancedFilters.to_date,
    advancedFilters.order_no,
    advancedFilters.customer_name,
    advancedFilters.customer_mobile,
    advancedFilters.status,
    advancedFilters.payment_type,
    advancedFilters.amount_val,
  ].filter((value) => Boolean(value?.trim())).length;

  const { data: liveRecords = [], refetch, isLoading, isError } = useLiveOrders();
  const updateKotStatus = useUpdateKotStatus();
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [markingReadyId, setMarkingReadyId] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      void refetch();
    };
    window.addEventListener('pos-orders-refresh', refresh);
    return () => {
      window.removeEventListener('pos-orders-refresh', refresh);
    };
  }, [refetch]);
  const cancelOrder = useCancelOrder();

  /** Open / in-progress orders only — paid & cancelled stay off the live board. */
  const records = useMemo(
    () =>
      liveRecords.filter(
        (record) => record.status !== 'paid' && record.status !== 'cancelled',
      ),
    [liveRecords],
  );

  const idByOrderNo = useMemo(() => {
    const m = new Map<string, string>();
    records.forEach((r) =>
      m.set(String(r.bill_no != null ? r.bill_no : r.order_no), r.id),
    );
    return m;
  }, [records]);

  const recordById = useMemo(() => {
    const map = new Map<string, OrderRecord>();
    records.forEach((record) => map.set(record.id, record));
    return map;
  }, [records]);

  const orders = useMemo<Order[]>(
    () => records.map((record) => mapOrderRecordToView(record)),
    [records],
  );

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReasonTarget, setCancelReasonTarget] = useState<Order | null>(null);
  const [captainTarget, setCaptainTarget] = useState<Order | null>(null);

  const handleViewDetails = async (order: Order) => {
    setSelectedOrder(order);
    setIsDetailsOpen(true);
    const id = order.id || idByOrderNo.get(order.orderNo);
    if (!id) return;
    try {
      const res = await orderService.details(id, outletId);
      if (res?.data) {
        setSelectedOrder(
          mapOrderRecordToView(res.data as OrderRecord, {
            includeCancelledItems: true,
          }),
        );
      }
    } catch {
      /* keep summary */
    }
  };

  const handleOpenBilling = (order: Order) => {
    if (order.status === 'Cancelled') {
      toast.error('This order is cancelled');
      return;
    }
    const id = order.id || idByOrderNo.get(order.orderNo);
    if (!id) {
      toast.error('Order not found');
      return;
    }
    const record = records.find((r) => r.id === id);
    const settled = order.status === 'Paid';
    // Edit mode only for settled (Paid) bills from order list.
    navigate('/items', {
      state: settled
        ? {
            mode: 'order-edit',
            orderId: id,
            tableId: record?.table_id ?? undefined,
            tableLabel: record?.table?.table_no || record?.temp_table_label,
            settledEdit: true,
            fromOrderList: true,
          }
        : {
            orderId: id,
            tableId: record?.table_id ?? undefined,
            tableLabel: record?.table?.table_no || record?.temp_table_label,
          },
    });
    toast.success(
      settled
        ? `Opened settled order #${order.orderNo} for edit`
        : `Opened order #${order.orderNo}`,
    );
  };

  const handlePrint = async (order: Order) => {
    const id = order.id || idByOrderNo.get(order.orderNo);
    if (!id) return;
    try {
      const res = await orderService.details(id, outletId);
      const full = res?.data as OrderRecord | undefined;
      if (!full) return;
      const printer =
        full.order_type === 'takeaway' ? pickupBillPrinter : billPrinter;
      if (!printer) {
        throw new Error(
          full.order_type === 'takeaway'
            ? 'No pickup bill printer configured. Open Operations → Printers.'
            : 'No default bill printer configured. Open Operations → Printers.',
        );
      }
      await printBillWithStationPriority({
        order: full,
        outlet: printOutlet,
        printer,
        deviceId: stationDeviceId,
        outletId,
        cashierName,
        duplicate: true,
      });
      toast.success('Duplicate bill sent to printer');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not load bill for printing',
      );
    }
  };

  const filteredOrders = useMemo(() => {
    const byCategory = filterOrdersByCategory(orders, records, activeCategory);
    return filterOrdersBySearch(filterOrdersByAdvanced(byCategory, advancedFilters), searchQuery);
  }, [orders, records, activeCategory, advancedFilters, searchQuery]);

  const boardCounts = useMemo<OrderBoardCounts>(() => {
    const tally: OrderBoardCounts = { foodready: 0, dispatch: 0, deliver: 0 };
    filteredOrders.forEach((order) => {
      const record = order.id ? recordById.get(order.id) : undefined;
      const bucket = orderBoardQueue(order, record);
      if (bucket) tally[bucket] += 1;
    });
    return tally;
  }, [filteredOrders, recordById]);

  useEffect(() => {
    onCounts(boardCounts);
  }, [boardCounts, onCounts]);

  const boardOrders = useMemo(() => {
    return filteredOrders.filter((order) => {
      const key = order.id || order.orderNo;
      if (dismissedIds.has(key)) return false;
      if (queue === 'all') return true;
      const record = order.id ? recordById.get(order.id) : undefined;
      return orderBoardQueue(order, record) === queue;
    });
  }, [filteredOrders, dismissedIds, queue, recordById]);

  const handleFoodReady = async (order: Order) => {
    const record = order.id ? recordById.get(order.id) : undefined;
    const kots = (record?.kots || []).filter(
      (kot) => kot.status !== 'cancelled' && kot.status !== 'served' && kot.status !== 'ready',
    );
    if (!kots.length) {
      toast.error('No open KOT to mark ready');
      return;
    }
    setMarkingReadyId(order.id || null);
    try {
      await Promise.all(
        kots.map((kot) => updateKotStatus.mutateAsync({ kotId: kot.id, status: 'ready' })),
      );
      toast.success(`Order #${order.orderNo} marked food ready`);
      refetch();
    } catch {
      toast.error('Could not mark food ready');
    } finally {
      setMarkingReadyId(null);
    }
  };

  const handleDismiss = (order: Order) => {
    const key = order.id || order.orderNo;
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const handleConfirmCancelStep = () => {
    if (!cancelTarget) return;
    setCancelReasonTarget(cancelTarget);
    setCancelTarget(null);
  };

  const handleCancel = async (reason: string, pin?: string) => {
    if (!cancelReasonTarget) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      toast.error('Please enter a cancel reason');
      return;
    }
    const id = cancelReasonTarget.id || idByOrderNo.get(cancelReasonTarget.orderNo);
    if (!id) return;
    await cancelOrder.mutateAsync({ orderId: id, reason: trimmed, twoFactorPin: pin });
    toast.success(`Order #${cancelReasonTarget.orderNo} cancelled.`);
    setCancelReasonTarget(null);
    void refetch();
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-[#FBFAFD] scrollbar-thin">
      <OrderFilters
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        advancedFilters={advancedFilters}
        setAdvancedFilters={setAdvancedFilters}
        filtersOpen={isAdvancedFilterOpen}
        onToggleFilters={() => setIsAdvancedFilterOpen((open) => !open)}
        appliedFilterCount={appliedFilterCount}
      />

      <OrderAdvancedFilterModal
        open={isAdvancedFilterOpen}
        filters={advancedFilters}
        onApply={(f) => setAdvancedFilters(f)}
      />

      <div className="flex-1">
        {isLoading ? (
          <div className="flex items-center justify-center p-8 text-gray-400 text-[13px] font-bold">Loading orders…</div>
        ) : isError ? (
          <div className="flex items-center justify-center p-8 text-red-600 text-[13px] font-bold">Could not load orders for these filters.</div>
        ) : (
          <OrderCardBoard
            orders={boardOrders}
            recordsById={recordById}
            outletName={outlet?.name || stationOutlet?.name || 'Outlet'}
            viewDetails={viewDetails}
            markingReadyId={markingReadyId}
            onFoodReady={handleFoodReady}
            onSettle={handleOpenBilling}
            onInfo={handleViewDetails}
            onDismiss={handleDismiss}
            onOutOfStock={() => navigate('/operations/item-on-off')}
          />
        )}
      </div>

      <CaptainPickerModal
        open={!!captainTarget}
        orderId={captainTarget?.id ?? null}
        currentCaptainId={captainTarget?.captainId ?? null}
        subtitle={captainTarget ? `Order ${captainTarget.orderNo}` : undefined}
        onClose={() => setCaptainTarget(null)}
        onAssigned={() => refetch()}
      />

      <OrderDetailsModal
        order={selectedOrder}
        open={isDetailsOpen}
        onClose={() => {
          setIsDetailsOpen(false);
          setSelectedOrder(null);
        }}
        onPrint={handlePrint}
      />

      <ConfirmDialog
        open={!!cancelTarget}
        title="Cancel Order"
        message={`Are you sure you want to cancel Order #${cancelTarget?.orderNo}? This action cannot be undone.`}
        confirmLabel="Cancel Order"
        cancelLabel="Keep Order"
        variant="danger"
        onConfirm={handleConfirmCancelStep}
        onCancel={() => setCancelTarget(null)}
      />

      <KotChangeReasonDialog
        open={!!cancelReasonTarget}
        title={
          cancelReasonTarget
            ? `Cancel Order #${cancelReasonTarget.orderNo}`
            : 'Cancel Order'
        }
        message="Enter a reason to cancel this order. This cannot be undone."
        reasonPlaceholder="Why is this order being cancelled?"
        confirmLabel="Cancel Order"
        loading={cancelOrder.isPending}
        onConfirm={handleCancel}
        onCancel={() => {
          if (cancelOrder.isPending) return;
          setCancelReasonTarget(null);
        }}
      />
    </div>
  );
}
