import { useState, useMemo, useCallback, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { TableViewHeader } from './TableViewHeader';
import { TableViewToolbar } from './TableViewToolbar';
import { TableViewSection } from './TableViewSection';
import { TableFormDrawer } from './TableFormDrawer';
import { ContactlessModal } from './ContactlessModal';
import { MoveModeBanner } from './MoveModeBanner';
import { MoveDestTableModal } from './MoveDestTableModal';
import { MoveItemsModal } from './MoveItemsModal';
import { MoveKotModal } from './MoveKotModal';
import { MoveChoiceModal, type MoveAction } from './MoveChoiceModal';
import type { MoveCardRole } from './TableViewCard';
import type { TableViewSection as TableViewSectionType, TableViewItem, TableStatus } from './types';
import { ConfirmDialog } from '../ConfirmDialog';
import { useOutletId, useTableAreas, useTables } from '../../hooks/useBillingData';
import { useLiveOrders, useTransferOrder, usePayOrder, useGenerateBill } from '../../hooks/useOrders';
import type { OrderRecord } from '../../services/order';
import { printBillWithStationPriority, printMoveSlipGroups } from '../../utils/stationPrint';
import type { MoveSlipLine } from '../../utils/print';
import { ackPrintJob, firstPrintRequestId, withPrintTimeout } from '../../utils/printAck';
import { usePrinterDefaults, usePrinters, useResolveKotPrinters } from '../../hooks/usePrinters';
import { resolveKotDefaultPrinter } from '../../utils/printerRouting';
import { useAppSelector } from '../../store/hooks';
import { PICKUP_LABEL, pickupDisplayName } from '../../utils/orderLabels';
import { isDashboardTempOrder } from '../../utils/tempTableResolve';
import {
  SettlePaymentModal,
  type SettlementRequest,
} from './SettlePaymentModal';

const captainName = (order: OrderRecord): string | undefined => {
  const c = order.captain;
  if (!c) return undefined;
  return [c.first_name, c.last_name].filter(Boolean).join(' ') || undefined;
};

const minutesSince = (iso?: string) => {
  if (!iso) return undefined;
  const ms = Date.now() - new Date(iso).getTime();
  return ms > 0 ? Math.floor(ms / 60000) : 0;
};

const statusForOrder = (order: OrderRecord): TableStatus => {
  if (order.status === 'printed') return 'printed';
  const liveKots = (order.kots ?? []).filter((k) => k.status !== 'cancelled');
  if (liveKots.length > 0) return 'running_kot';
  return 'running';
};

const isMovableSource = (table: TableViewItem) =>
  table.kind !== 'parcel' &&
  table.kind !== 'temp' &&
  (table.status === 'running' || table.status === 'running_kot');

const billingStateForTable = (table: TableViewItem) => {
  if (table.kind === 'parcel') {
    return { orderId: table.orderId, orderMode: 'parcel' as const };
  }
  if (table.kind === 'temp') {
    return { orderId: table.orderId, tableLabel: table.name };
  }
  return { orderId: table.orderId, tableId: table.id, tableLabel: table.name };
};

type MovePhase =
  | 'off'
  | 'pick-source'
  | 'pick-dest'
  | 'pick-action'
  | 'pick-kots'
  | 'pick-items'
  | 'confirm';

export function TableView() {
  const [movePhase, setMovePhase] = useState<MovePhase>('off');
  const [sourceTable, setSourceTable] = useState<TableViewItem | null>(null);
  const [destTable, setDestTable] = useState<TableViewItem | null>(null);
  const [moveItemIds, setMoveItemIds] = useState<string[] | null>(null);
  const [moveKind, setMoveKind] = useState<MoveAction>('table');
  const [tableDrawerOpen, setTableDrawerOpen] = useState(false);
  const [contactlessModalOpen, setContactlessModalOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const outletId = useOutletId();

  const { data: areas = [], isLoading: areasLoading } = useTableAreas();
  const { data: tables = [], isLoading: tablesLoading, refetch: refetchTables } = useTables();
  const { data: liveOrders = [] } = useLiveOrders();
  const transferOrder = useTransferOrder();
  const payOrder = usePayOrder();
  const generateBill = useGenerateBill();
  const { data: printerDefaults } = usePrinterDefaults();
  const { data: activePrinters = [] } = usePrinters(true);
  const resolveKotPrinters = useResolveKotPrinters();
  const billPrinter = printerDefaults?.bill || null;
  const pickupBillPrinter = printerDefaults?.pickup_bill || null;
  const stationDeviceId = useAppSelector(
    (s) =>
      s.auth.stationDevice?.id ??
      s.auth.stationSession?.device_id ??
      s.auth.user?.device_id ??
      null,
  );
  const printOutlet = useAppSelector((s) => {
    const o = s.auth.user?.outlet || s.auth.stationOutlet;
    return {
      name: o?.name,
      code: o?.code,
      address: o?.address,
      manager_phone: o?.manager_phone,
      owner_mobile: o?.owner_mobile,
      direct_number: o?.direct_number,
      gst_no: o?.gst_no,
      fssai_lic_no: o?.fssai_lic_no,
      tin_no: o?.tin_no,
    };
  });
  const billerName = useAppSelector(
    (s) => s.auth.user?.email?.split('@')[0] || 'biller',
  );

  const [settleTarget, setSettleTarget] = useState<TableViewItem | null>(null);
  const location = useLocation();

  const moveKotEnabled = movePhase !== 'off';

  const resetMove = useCallback(() => {
    setMovePhase('off');
    setSourceTable(null);
    setDestTable(null);
    setMoveItemIds(null);
    setMoveKind('table');
  }, []);

  const handleAddTable = () => {
    if (!outletId) {
      toast.error('Outlet not available');
      return;
    }
    navigate('/items', { state: { isAddingTable: true, newOrder: Date.now() } });
  };

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
    void queryClient.invalidateQueries({ queryKey: ['billing-table-areas'] });
    void refetchTables();
  };

  const handleViewTable = (table: TableViewItem) => {
    navigate('/items', { state: billingStateForTable(table) });
  };

  /** Save·Print — Settle appears only after print confirms (order → printed). */
  const handlePrintTable = async (table: TableViewItem) => {
    if (!table.orderId) {
      toast.error('No order on this table');
      return;
    }
    if (table.kind === 'parcel') {
      navigate('/items', {
        state: {
          orderId: table.orderId,
          orderMode: 'parcel',
          pendingAction: 'save-print',
        },
      });
      return;
    }
    if (table.status === 'printed') {
      toast('Bill already printed — use Settle', { icon: 'ℹ️' });
      return;
    }
    try {
      const billed = await generateBill.mutateAsync(table.orderId);
      const requestId = firstPrintRequestId(billed.print);
      const printerForBill =
        billed.order_type === 'takeaway' ? pickupBillPrinter : billPrinter;
      try {
        await withPrintTimeout(
          printBillWithStationPriority({
            order: billed,
            outlet: printOutlet,
            printer: printerForBill,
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
            message: `Bill ${billed.bill_no ?? billed.order_no} printed`,
          });
        }
        // No success toast for print — only failures
        void queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
        void queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
      } catch (printErr) {
        const message =
          printErr instanceof Error
            ? printErr.message
            : 'Bill print unsuccessful';
        if (requestId) {
          ackPrintJob({
            outletId,
            deviceId: stationDeviceId,
            requestId,
            type: 'bill',
            success: false,
            message,
          });
          // Failure toast comes from print:result listener
        } else {
          toast.error(
            message ||
              'Print unsuccessful — Settle locked. Try Save & Print again.',
            { duration: 6000 },
          );
        }
        void queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
        void queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not save & print bill',
      );
    }
  };

  const handleSettleTable = (table: TableViewItem) => {
    if (!table.orderId || table.status !== 'printed') {
      toast.error('Settle is only available after bill print succeeds');
      return;
    }
    setSettleTarget(table);
  };

  const handleConfirmSettle = async (request: SettlementRequest) => {
    if (!settleTarget?.orderId) return;
    try {
      const updated = await payOrder.mutateAsync({
        orderId: settleTarget.orderId,
        payments: request.payments,
        requirePrinted: true,
        waived_off_amount: request.waivedOffAmount ?? 0,
        customer_paid: request.customerPaid,
        change_amount: request.changeAmount,
      });
      if (updated.payment_status === 'paid') {
        const waived = Number(request.waivedOffAmount || 0);
        const waiveTxt =
          Math.abs(waived) > 0.005
            ? ` · Waived ₹${waived > 0 ? '+' : ''}${waived.toFixed(2)}`
            : '';
        toast.success(
          settleTarget.kind === 'parcel'
            ? `Settled · ${settleTarget.name} completed${waiveTxt}`
            : `Settled · Table ${settleTarget.name} is free${waiveTxt}`,
        );
      } else {
        const remaining = Math.max(
          0,
          Number(updated.total || 0) -
            Number(updated.paid_amount || 0) +
            Number(updated.waived_off_amount || 0),
        );
        toast.success(
          `Part payment ₹${request.settlementAmount.toLocaleString('en-IN', {
            minimumFractionDigits: 2,
          })} saved · ₹${remaining.toLocaleString('en-IN', {
            minimumFractionDigits: 2,
          })} remaining`,
        );
      }
      setSettleTarget(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not settle bill — print bill first',
      );
    }
  };

  const orderByTable = useMemo(() => {
    const map: Record<string, OrderRecord> = {};
    liveOrders.forEach((o) => {
      if (o.table_id) map[o.table_id] = o;
    });
    return map;
  }, [liveOrders]);

  const sections = useMemo<TableViewSectionType[]>(() => {
    const byArea: Record<string, TableViewSectionType> = {};
    const ordered = [...areas].sort((a, b) => a.sequence - b.sequence);
    ordered.forEach((area) => {
      byArea[area.id] = { id: area.id, name: area.name, tables: [] };
    });

    const noArea: TableViewSectionType = { id: 'unassigned', name: 'Other', tables: [] };
    const namedOther = ordered.find((area) => area.name.trim().toLowerCase() === 'other');
    const otherSection = namedOther ? byArea[namedOther.id] : noArea;

    [...tables]
      .sort((a, b) => a.sequence - b.sequence)
      .forEach((t) => {
        const target = (t.area_id && byArea[t.area_id]) || otherSection;
        const order = orderByTable[t.id];
        const areaName = t.area_name || (t.area_id && byArea[t.area_id]?.name) || undefined;
        const base = {
          id: t.id,
          name: t.table_no,
          capacity: t.capacity,
          areaName,
          extraInfo: t.extra_info,
        };
        target.tables.push(
          order
            ? {
                ...base,
                status: statusForOrder(order),
                amount: Number((order as { display_total?: number }).display_total ?? order.total),
                subtotal: Number(order.subtotal || 0),
                discountAmount: Number(order.discount_amount || 0),
                discountType: order.discount_type,
                discountValue: Number(order.discount_value || 0),
                areaDiscountPercent: Number(order.area?.discount_percent || 0),
                paidAmount: Number(order.paid_amount || 0),
                remainingAmount: Math.max(
                  0,
                  Number((order as { display_total?: number }).display_total ?? order.total) -
                    Number(order.paid_amount || 0) +
                    Number(order.waived_off_amount || 0),
                ),
                paymentStatus: order.payment_status,
                customerName: order.customer?.name || undefined,
                customerPhone: order.customer?.phone || undefined,
                captainName: captainName(order),
                captainId: order.captain_id ?? order.captain?.id ?? undefined,
                elapsedMinutes: minutesSince((order as unknown as { created_at?: string }).created_at),
                orderId: order.id,
                orderCode: String(
                  order.bill_no != null ? order.bill_no : order.order_no,
                ),
                isGuestQr: order.source === 'guest_qr',
              }
            : { ...base, status: 'blank' },
        );
      });

    liveOrders
      .filter(isDashboardTempOrder)
      .slice()
      .sort(
        (a, b) =>
          new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime(),
      )
      .forEach((order) => {
        const total = Number(
          (order as { display_total?: number }).display_total ?? order.total,
        );
        otherSection.tables.push({
          id: `temp-${order.id}`,
          kind: 'temp',
          name: String(order.temp_table_label || '').trim(),
          status: statusForOrder(order),
          amount: total,
          subtotal: Number(order.subtotal || 0),
          discountAmount: Number(order.discount_amount || 0),
          discountType: order.discount_type,
          discountValue: Number(order.discount_value || 0),
          areaDiscountPercent: Number(order.area?.discount_percent || 0),
          paidAmount: Number(order.paid_amount || 0),
          remainingAmount: Math.max(
            0,
            total - Number(order.paid_amount || 0) + Number(order.waived_off_amount || 0),
          ),
          paymentStatus: order.payment_status,
          customerName: order.customer?.name || undefined,
          customerPhone: order.customer?.phone || undefined,
          captainName: captainName(order),
          captainId: order.captain_id ?? order.captain?.id ?? undefined,
          elapsedMinutes: minutesSince(order.created_at),
          orderId: order.id,
          orderCode: String(order.bill_no != null ? order.bill_no : order.order_no),
          isGuestQr: order.source === 'guest_qr',
        });
      });

    const result = ordered.map((a) => byArea[a.id]).filter((s) => s.tables.length > 0);
    if (!namedOther && noArea.tables.length) result.push(noArea);
    const collapsed: TableViewSectionType[] = [];
    for (const section of result) {
      const key = section.name.trim().toLowerCase();
      const existing = key === 'other'
        ? collapsed.find((entry) => entry.name.trim().toLowerCase() === 'other')
        : undefined;
      if (existing) existing.tables.push(...section.tables);
      else collapsed.push(section);
    }
    return collapsed;
  }, [areas, tables, orderByTable, liveOrders]);

  const parcelSection = useMemo<TableViewSectionType>(() => {
    const parcelOrders = liveOrders
      .filter(
        (order) =>
          order.order_type === 'takeaway' &&
          !order.table_id &&
          !order.parent_order_id,
      )
      .slice()
      .sort(
        (a, b) =>
          new Date(a.created_at || 0).getTime() -
          new Date(b.created_at || 0).getTime(),
      )
      .map<TableViewItem>((order) => {
        const total = Number(
          (order as { display_total?: number }).display_total ?? order.total,
        );
        const code = order.bill_no != null ? order.bill_no : order.order_no;
        const pickupName = pickupDisplayName(order);
        return {
          id: `parcel-${order.id}`,
          kind: 'parcel',
          name: pickupName,
          status: statusForOrder(order),
          amount: total,
          subtotal: Number(order.subtotal || 0),
          discountAmount: Number(order.discount_amount || 0),
          discountType: order.discount_type,
          discountValue: Number(order.discount_value || 0),
          areaDiscountPercent: 0,
          paidAmount: Number(order.paid_amount || 0),
          remainingAmount: Math.max(
            0,
            total -
              Number(order.paid_amount || 0) +
              Number(order.waived_off_amount || 0),
          ),
          paymentStatus: order.payment_status,
          customerName: order.customer?.name || pickupName,
          customerPhone: order.customer?.phone || undefined,
          captainName: captainName(order),
          captainId:
            order.captain_id ?? order.captain?.id ?? undefined,
          elapsedMinutes: minutesSince(order.created_at),
          orderId: order.id,
          orderCode: String(code),
          areaName: PICKUP_LABEL,
        };
      });

    return {
      id: 'parcel-orders',
      name: `${PICKUP_LABEL} Orders (${parcelOrders.length})`,
      tables: parcelOrders,
    };
  }, [liveOrders]);

  // Open settle modal when Bill No search navigates here with settleOrderId.
  useEffect(() => {
    const state = location.state as { settleOrderId?: string } | null;
    const settleOrderId = state?.settleOrderId;
    if (!settleOrderId) return;

    const dineIn = sections
      .flatMap((s) => s.tables)
      .find((t) => t.orderId === settleOrderId);
    const parcel = parcelSection.tables.find((t) => t.orderId === settleOrderId);
    const target = dineIn || parcel;

    if (!target) {
      // Live data may still be loading — wait for next render.
      if (liveOrders.length === 0) return;
      toast.error('Bill not found on table view');
      navigate(location.pathname, { replace: true, state: {} });
      return;
    }

    if (target.status !== 'printed') {
      navigate('/items', {
        replace: true,
        state: {
          orderId: target.orderId,
          tableId: target.kind === 'parcel' || target.kind === 'temp' ? undefined : target.id,
          tableLabel: target.name,
        },
      });
      return;
    }

    setSettleTarget(target);
    navigate(location.pathname, { replace: true, state: {} });
  }, [
    liveOrders.length,
    location.pathname,
    location.state,
    navigate,
    parcelSection.tables,
    sections,
  ]);

  const sourceOrder = sourceTable?.orderId ? orderByTable[sourceTable.id] : undefined;
  const sourceLiveItems = useMemo(
    () => (sourceOrder?.items ?? []).filter((i) => i.status !== 'cancelled'),
    [sourceOrder],
  );

  const getMoveRole = useCallback(
    (table: TableViewItem): MoveCardRole => {
      if (movePhase === 'off') return 'none';

      // Floor is only used to pick the source table; later steps use modals
      if (sourceTable?.id === table.id) return 'source';
      if (movePhase === 'pick-source') {
        if (isMovableSource(table)) return 'dest-valid';
        return 'dimmed';
      }
      return 'dimmed';
    },
    [movePhase, sourceTable],
  );

  const handleMoveToggle = () => {
    if (moveKotEnabled) {
      resetMove();
      return;
    }
    setMovePhase('pick-source');
    setSourceTable(null);
    setDestTable(null);
    setMoveItemIds(null);
  };

  const handleMoveSelect = (table: TableViewItem) => {
    if (movePhase !== 'pick-source') return;
    if (!isMovableSource(table) || !table.orderId) {
      toast.error('Select a running or running-KOT table');
      return;
    }
    setSourceTable(table);
    setDestTable(null);
    setMoveItemIds(null);
    setMovePhase('pick-dest');
  };

  const handleActionSelect = (action: MoveAction) => {
    setMoveKind(action);
    if (action === 'table') {
      setMoveItemIds(null);
      setMovePhase('confirm');
      return;
    }
    if (action === 'kot') {
      setMovePhase('pick-kots');
      return;
    }
    setMovePhase('pick-items');
  };

  const confirmMessage = useMemo(() => {
    if (!sourceTable || !destTable) return '';
    const count =
      moveItemIds == null ? sourceLiveItems.length : moveItemIds.length;
    const merge = destTable.status !== 'blank';
    if (moveItemIds == null || moveItemIds.length === sourceLiveItems.length) {
      return merge
        ? `Move the entire order from Table ${sourceTable.name} into Table ${destTable.name}? Items and KOTs will merge into that bill.`
        : `Move the entire order from Table ${sourceTable.name} to Table ${destTable.name}?`;
    }
    return merge
      ? `Move ${count} item(s) from Table ${sourceTable.name} into Table ${destTable.name}?`
      : `Move ${count} item(s) from Table ${sourceTable.name} to Table ${destTable.name}?`;
  }, [sourceTable, destTable, moveItemIds, sourceLiveItems.length]);

  const handleConfirmTransfer = async () => {
    if (!sourceTable?.orderId || !destTable) return;
    const liveItems = (sourceOrder?.items ?? []).filter((item) => item.status !== 'cancelled');
    const selectedIds = moveItemIds ? new Set(moveItemIds.map(String)) : null;
    const movedItems = selectedIds
      ? liveItems.filter((item) => selectedIds.has(String(item.id)))
      : liveItems;
    const kotNoById = new Map(
      (sourceOrder?.kots ?? []).map((kot) => [String(kot.id), kot.kot_no]),
    );
    const slipLines: MoveSlipLine[] = movedItems.map((item) => ({
      orderItemId: String(item.id),
      name: item.name,
      variantName: item.variant_name,
      notes: item.notes,
      quantity: Number(item.quantity) || 1,
      kotNo: item.kot_id ? kotNoById.get(String(item.kot_id)) ?? null : null,
    }));
    const slipKind = moveKind;
    const fromTable = sourceTable.name;
    const toTable = destTable.name;

    try {
      const result = await transferOrder.mutateAsync({
        orderId: sourceTable.orderId,
        targetTableId: destTable.id,
        orderItemIds: moveItemIds ?? undefined,
      });
      const destLabel = destTable.name;
      if (result.source_cancelled) {
        toast.success(`Moved to Table ${destLabel} — source table cleared`);
      } else if (result.mode === 'table') {
        toast.success(`Order moved to Table ${destLabel}`);
      } else {
        toast.success(`Moved ${result.moved_count ?? 0} item(s) to Table ${destLabel}`);
      }
      resetMove();

      if (slipLines.length) {
        try {
          const routing = await resolveKotPrinters.mutateAsync({
            orderItemIds: slipLines.map((line) => line.orderItemId),
            fallbackPrinterId: resolveKotDefaultPrinter(printerDefaults, 'dine_in')?.id ?? null,
          });
          await printMoveSlipGroups({
            kind: slipKind,
            fromTable,
            toTable,
            lines: slipLines,
            groups: routing.groups,
            fallbackPrinter: resolveKotDefaultPrinter(printerDefaults, 'dine_in'),
            allPrinters: activePrinters,
            deviceId: stationDeviceId,
            billerName,
            orderType: 'dine_in',
          });
        } catch (printError) {
          const message =
            printError instanceof Error
              ? printError.message
              : 'Kitchen move slip did not print';
          toast.error(
            message.startsWith('Moved')
              ? message
              : `Moved, but kitchen slip did not print. ${message}`,
            { duration: 6000 },
          );
        }
      }
    } catch (error: unknown) {
      const apiMessage =
        error &&
        typeof error === 'object' &&
        'response' in error &&
        (error as { response?: { data?: { message?: string } } }).response?.data?.message;
      toast.error((apiMessage as string) || 'Could not move order');
    }
  };

  const stepLabel = (() => {
    switch (movePhase) {
      case 'pick-source':
        return 'Step 1 — Select the source table';
      case 'pick-dest':
        return 'Step 2 — Select the destination table';
      case 'pick-action':
        return 'Step 3 — Choose Move Table, KOT, or Items';
      case 'pick-kots':
        return 'Step 4 — Select KOT(s) to move';
      case 'pick-items':
        return 'Step 4 — Select items to move';
      case 'confirm':
        return 'Confirm move';
      default:
        return 'Move mode';
    }
  })();

  const isLoading = areasLoading || tablesLoading;

  return (
    <div className="flex flex-col gap-3 w-full">
      <TableViewHeader
        onRefresh={handleRefresh}
        onAddTable={handleAddTable}
        onDelivery={() =>
          navigate('/items', { state: { newOrder: Date.now(), orderMode: 'parcel' } })
        }
      />
      <TableViewToolbar
        moveKotEnabled={moveKotEnabled}
        onMoveKotToggle={handleMoveToggle}
        onContactless={() => setContactlessModalOpen(true)}
      />

      {moveKotEnabled && (
        <MoveModeBanner
          stepLabel={stepLabel}
          sourceName={sourceTable?.name}
          destName={destTable?.name}
          itemCount={
            moveItemIds != null
              ? moveItemIds.length
              : sourceTable
                ? sourceLiveItems.length
                : null
          }
          onCancel={resetMove}
        />
      )}

      <div className="space-y-1">
        {isLoading ? (
          <div className="py-16 text-center text-gray-400 text-[13px] font-bold">
            Loading tables…
          </div>
        ) : sections.length === 0 ? (
          <div className="py-16 text-center text-gray-400 text-[13px] font-bold">
            No tables configured for this outlet yet.
          </div>
        ) : (
          sections.map((section) => (
            <TableViewSection
              key={section.id}
              section={section}
              onViewTable={handleViewTable}
              onPrintTable={handlePrintTable}
              onSettleTable={handleSettleTable}
              getMoveRole={getMoveRole}
              onMoveSelect={handleMoveSelect}
            />
          ))
        )}

        {parcelSection.tables.length > 0 && (
          <div className="mt-3 border-t border-gray-200 pt-3">
            <TableViewSection
              section={parcelSection}
              onViewTable={handleViewTable}
              onPrintTable={handlePrintTable}
              onSettleTable={handleSettleTable}
              getMoveRole={() => (moveKotEnabled ? 'dimmed' : 'none')}
            />
          </div>
        )}
      </div>

      <SettlePaymentModal
        open={!!settleTarget}
        table={settleTarget}
        busy={payOrder.isPending}
        onClose={() => setSettleTarget(null)}
        onSettle={handleConfirmSettle}
      />

      {sourceTable && (
        <MoveDestTableModal
          open={movePhase === 'pick-dest'}
          sourceTable={sourceTable}
          sections={sections}
          onCancel={resetMove}
          onContinue={(dest) => {
            setDestTable(dest);
            setMovePhase('pick-action');
          }}
        />
      )}

      <MoveChoiceModal
        open={movePhase === 'pick-action' && !!sourceTable && !!destTable}
        sourceName={sourceTable?.name ?? ''}
        destName={destTable?.name ?? ''}
        onSelect={handleActionSelect}
        onBack={() => {
          setDestTable(null);
          setMoveItemIds(null);
          setMovePhase('pick-dest');
        }}
        onCancel={resetMove}
      />

      <MoveKotModal
        open={movePhase === 'pick-kots'}
        sourceName={sourceTable?.name ?? ''}
        destName={destTable?.name ?? ''}
        order={sourceOrder}
        busy={transferOrder.isPending}
        onClose={() => setMovePhase('pick-action')}
        onConfirm={(ids) => {
          if (!ids.length) {
            toast.error('Select at least one KOT');
            return;
          }
          setMoveItemIds(ids);
          setMovePhase('confirm');
        }}
      />

      <MoveItemsModal
        open={movePhase === 'pick-items'}
        sourceName={sourceTable?.name ?? ''}
        destName={destTable?.name ?? ''}
        order={sourceOrder}
        items={sourceLiveItems}
        busy={transferOrder.isPending}
        onClose={() => setMovePhase('pick-action')}
        onConfirm={(ids) => {
          if (!ids.length) {
            toast.error('Select at least one item');
            return;
          }
          setMoveItemIds(ids);
          setMovePhase('confirm');
        }}
      />

      <ConfirmDialog
        open={movePhase === 'confirm' && !!sourceTable && !!destTable}
        title="Confirm move"
        message={confirmMessage}
        confirmLabel="Move now"
        cancelLabel="Back"
        variant="warning"
        loading={transferOrder.isPending}
        onConfirm={() => void handleConfirmTransfer()}
        onCancel={() => {
          if (!transferOrder.isPending) {
            setMovePhase('pick-action');
          }
        }}
      />

      {outletId && (
        <TableFormDrawer
          open={tableDrawerOpen}
          outletId={outletId}
          onClose={() => setTableDrawerOpen(false)}
          onSaved={handleRefresh}
        />
      )}

      <ContactlessModal
        open={contactlessModalOpen}
        onClose={() => setContactlessModalOpen(false)}
        onSave={(name, phone) => {
          console.log('Saved contactless info:', name, phone);
          setContactlessModalOpen(false);
          toast.success('Customer info saved');
        }}
      />

      <div className="flex items-center gap-2 px-4 py-2.5 bg-[#EFF6FF] border border-[#BFDBFE]/65 rounded-lg text-[#1D4ED8] text-xs font-semibold mt-2">
        <Info className="w-4 h-4 shrink-0 text-[#3B82F6]" />
        <span>Customer Name and Mobile Number are mandatory for all tables.</span>
      </div>
    </div>
  );
}
