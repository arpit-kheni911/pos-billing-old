import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { KotCard, type KotData, type KotStatus } from './KotCard';
import { KotEmptyState } from './KotEmptyState';
import type { KotAdvancedFilters, KotOrderTypeFilter } from './KotFilters';
import { useLiveOrders } from '../../../hooks/useOrders';
import { useOutletId } from '../../../hooks/useBillingData';
import { useAppSelector } from '../../../store/hooks';
import { usePrinterDefaults, usePrinters, useResolveKotPrinters } from '../../../hooks/usePrinters';
import { orderService, type OrderRecord } from '../../../services/order';
import { printKotGroupsWithStationPriority } from '../../../utils/stationPrint';
import { resolveKotDefaultPrinter } from '../../../utils/printerRouting';
import { PICKUP_LABEL } from '../../../utils/orderLabels';
import { isOnlineOrder } from '../../../utils/orderFilters';
import { mapOrderRecordToView } from '../../../utils/orderMapper';
import { displayOrderBillNo } from '../../../utils/orderDisplay';

const ORDER_TYPE_LABEL: Record<string, string> = {
  dine_in: 'DINE IN',
  delivery: 'DELIVERY',
  takeaway: PICKUP_LABEL.toUpperCase(),
};

const elapsed = (iso?: string): string => {
  if (!iso) return '--:--';
  const secs = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  const mm = Math.floor(secs / 60);
  const ss = secs % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
};

const ageMinutes = (iso?: string): number => {
  if (!iso) return 0;
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T');
  const start = new Date(normalized).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.floor((Date.now() - start) / 60000));
};

type KotCardRow = KotData & {
  orderTypeKey: KotOrderTypeFilter;
  orderNo: string;
  createdAt?: string;
  isOnline: boolean;
};

export interface KotGridFilters extends KotAdvancedFilters {
  quickQuery: string;
}

interface KotGridProps {
  filters: KotGridFilters;
}

export function KotGrid({ filters }: KotGridProps) {
  const navigate = useNavigate();
  const outletId = useOutletId();
  const { data: orders = [], isLoading } = useLiveOrders();
  const resolveKotPrinters = useResolveKotPrinters();
  const { data: printerDefaults } = usePrinterDefaults();
  const { data: printers = [] } = usePrinters(true);
  const [printingId, setPrintingId] = useState<string | null>(null);

  const outlet = useAppSelector((s) => s.auth.user?.outlet);
  const stationOutlet = useAppSelector((s) => s.auth.stationOutlet);
  const authUser = useAppSelector((s) => s.auth.user);
  const stationDeviceId = useAppSelector((s) => s.auth.stationDevice?.id);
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
  const billerName = authUser?.email?.split('@')[0] || 'biller';

  const kots = useMemo<KotCardRow[]>(() => {
    const cards: KotCardRow[] = [];
    orders.forEach((order) => {
      const cancelledItemIds = new Set(
        (order.items || [])
          .filter((i) => i.status === 'cancelled')
          .map((i) => i.id),
      );
      const orderTypeKey: KotOrderTypeFilter =
        order.order_type === 'takeaway' ||
        order.order_type === 'delivery' ||
        order.order_type === 'dine_in'
          ? order.order_type
          : 'dine_in';
      const view = mapOrderRecordToView(order);
      (order.kots || [])
        .filter(
          (k) =>
            k.status !== 'cancelled' &&
            k.status !== 'served' &&
            k.status !== 'ready',
        )
        .forEach((k) => {
          const liveItems = (k.items || []).filter(
            (it) => !it.order_item_id || !cancelledItemIds.has(it.order_item_id),
          );
          if (!liveItems.length) return;
          cards.push({
            id: k.id,
            orderId: order.id,
            orderType:
              order.customer?.name ||
              order.table?.table_no ||
              order.temp_table_label ||
              ORDER_TYPE_LABEL[order.order_type] ||
              'ORDER',
            subType: ORDER_TYPE_LABEL[order.order_type] || '',
            kotNo: String(k.kot_no ?? k.seq_in_order),
            time: elapsed(order.created_at),
            status: (k.status as KotStatus) || 'new',
            customerName: order.customer?.name?.trim() || undefined,
            phone: (() => {
              const p = order.customer?.phone?.trim() || '';
              return p && !p.startsWith('NAME:') ? p : undefined;
            })(),
            biller: order.table?.table_no || order.temp_table_label
              ? `Table ${order.table?.table_no || order.temp_table_label}`
              : 'Billing',
            items: liveItems.map((it, idx) => ({
              id: `${k.id}-${idx}`,
              name: it.variant_name ? `${it.name} (${it.variant_name})` : it.name,
              qty: it.quantity,
              note: it.addons_text || undefined,
            })),
            orderTypeKey,
            orderNo: displayOrderBillNo(order),
            createdAt: order.created_at,
            isOnline: isOnlineOrder(view, order),
          });
        });
    });
    return cards;
  }, [orders]);

  const filteredKots = useMemo(() => {
    const kotNo = filters.kotNo.trim().toLowerCase();
    const phone = filters.customerPhone.trim().toLowerCase();
    const name = filters.customerName.trim().toLowerCase();
    const quick = filters.quickQuery.trim().toLowerCase();
    const exceedRaw = filters.timeExceedMinutes.trim();
    const exceedMins = exceedRaw ? Number(exceedRaw) : NaN;
    const types = filters.orderTypes;

    return kots.filter((kot) => {
      if (types.length > 0 && !types.includes(kot.orderTypeKey)) return false;
      if (kotNo && !kot.kotNo.toLowerCase().includes(kotNo)) return false;
      if (phone && !(kot.phone || '').toLowerCase().includes(phone)) return false;
      if (name && !(kot.customerName || '').toLowerCase().includes(name)) return false;
      if (!Number.isNaN(exceedMins) && exceedMins >= 0) {
        if (ageMinutes(kot.createdAt) < exceedMins) return false;
      }
      if (quick) {
        const hay = `${kot.kotNo} ${kot.orderNo}`.toLowerCase();
        if (!hay.includes(quick)) return false;
      }
      return true;
    });
  }, [kots, filters]);

  const openKot = (kot: KotData) => {
    navigate('/items', {
      state: {
        mode: 'kot-append',
        orderId: kot.orderId,
        targetKotId: kot.id,
        targetKotNo: kot.kotNo,
      },
    });
  };

  const printKot = async (kot: KotData) => {
    setPrintingId(kot.id);
    try {
      const res = await orderService.details(kot.orderId, outletId);
      const order = res?.data as OrderRecord | undefined;
      if (!order) throw new Error('Order not found');
      const ticket = order.kots?.find((k) => k.id === kot.id);
      if (!ticket) throw new Error('KOT not found');
      const kotPrinter = resolveKotDefaultPrinter(printerDefaults, order.order_type);
      const orderItemIds = (ticket.items ?? [])
        .map((item) => item.order_item_id)
        .filter((id): id is string => Boolean(id));
      const routing = orderItemIds.length
        ? await resolveKotPrinters.mutateAsync({
            orderItemIds,
            fallbackPrinterId: kotPrinter?.id,
          })
        : { groups: [], unassigned_order_item_ids: [] as string[] };
      await printKotGroupsWithStationPriority({
        groups: routing.groups,
        kot: {
          id: ticket.id,
          kot_code: ticket.kot_code,
          kot_no: ticket.kot_no,
          seq_in_order: ticket.seq_in_order,
          items: ticket.items ?? [],
        },
        order,
        outlet: printOutlet,
        deviceId: stationDeviceId,
        outletId,
        fallbackPrinter: kotPrinter,
        allPrinters: printers,
        billerName,
        duplicate: true,
      });
      toast.success(`KOT ${kot.kotNo} sent to printer`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not print KOT');
    } finally {
      setPrintingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center py-16 text-[13px] font-bold text-gray-400">
        Loading KOTs…
      </div>
    );
  }

  if (filteredKots.length === 0) {
    return <KotEmptyState />;
  }

  return (
    <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {filteredKots.map((kot) => (
        <KotCard
          key={kot.id}
          data={kot}
          printing={printingId === kot.id}
          onOpenKot={() => openKot(kot)}
          onPrintKot={() => void printKot(kot)}
        />
      ))}
    </div>
  );
}
