import { isAxiosError } from 'axios';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OPERATIONS_BASE } from '../utils/sectionPath';
import {
  ChevronLeft,
  Search,
  Printer,
  Info,
  ClipboardList,
  Loader2,
  Eye,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../components/button/Button';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from '../components/dialog';
import { KotChangeReasonDialog } from '../components/items/KotChangeReasonDialog';
import {
  useKotList,
  useUpdateKotStatus,
} from '../hooks/useOrders';
import { useOutletId } from '../hooks/useBillingData';
import { useAppSelector } from '../store/hooks';
import { usePrinterDefaults, usePrinters, useResolveKotPrinters } from '../hooks/usePrinters';
import { orderService, type KotListingStatus, type OrderRecord } from '../services/order';
import { printKotGroupsWithStationPriority } from '../utils/stationPrint';
import { resolveKotDefaultPrinter } from '../utils/printerRouting';

type ListingStatus = KotListingStatus;

type KotListingRow = {
  key: string;
  kotId: string;
  kotNo: number | string;
  kotCode: string;
  orderId: string;
  orderNo: string;
  orderTypeLabel: string;
  customerPhone: string;
  customerName: string;
  itemCount: number;
  items: { name: string; qty: number; note?: string }[];
  status: ListingStatus;
  createdAt?: string;
  billPrintAt?: string | null;
  rawKotStatus: string;
  orderStatus: OrderRecord['status'];
};

const STATUS_META: Record<
  ListingStatus,
  { rowBg: string; dotBg: string; badge: string }
> = {
  'Used in Bill': {
    rowBg: 'bg-white hover:bg-gray-50',
    dotBg: 'bg-gray-300',
    badge: 'text-gray-700',
  },
  Active: {
    rowBg: 'bg-emerald-50 hover:bg-emerald-100/70',
    dotBg: 'bg-emerald-500',
    badge: 'text-emerald-800',
  },
  'Cancelled/Shifted': {
    rowBg: 'bg-rose-50 hover:bg-rose-100/70',
    dotBg: 'bg-rose-400',
    badge: 'text-rose-800',
  },
  'Not Prepared': {
    rowBg: 'bg-sky-50 hover:bg-sky-100/70',
    dotBg: 'bg-sky-400',
    badge: 'text-sky-800',
  },
  Preparing: {
    rowBg: 'bg-amber-50 hover:bg-amber-100/70',
    dotBg: 'bg-amber-500',
    badge: 'text-amber-900',
  },
};

const LEGEND: ListingStatus[] = [
  'Used in Bill',
  'Active',
  'Cancelled/Shifted',
  'Not Prepared',
  'Preparing',
];

function formatDateTime(iso?: string | null) {
  if (!iso) return '--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function formatDuration(fromIso?: string | null, toIso?: string | null) {
  if (!fromIso) return '--';
  const start = new Date(fromIso).getTime();
  if (Number.isNaN(start)) return '--';
  const end = toIso ? new Date(toIso).getTime() : Date.now();
  if (Number.isNaN(end) || end < start) return '--';
  const mins = Math.floor((end - start) / 60000);
  const hr = Math.floor(mins / 60);
  const m = mins % 60;
  return `${hr} hr : ${m} min`;
}

export default function KotListingPage() {
  const navigate = useNavigate();
  const outletId = useOutletId();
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

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedStatuses, setSelectedStatuses] = useState<Record<ListingStatus, boolean>>({
    'Used in Bill': true,
    Active: true,
    'Cancelled/Shifted': true,
    'Not Prepared': true,
    Preparing: true,
  });
  const [viewRow, setViewRow] = useState<KotListingRow | null>(null);
  const [cancelRow, setCancelRow] = useState<KotListingRow | null>(null);
  const [printingKey, setPrintingKey] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 250);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  const listingStatusParam = useMemo(
    () => LEGEND.filter((s) => selectedStatuses[s]).join(','),
    [selectedStatuses],
  );

  const {
    data: kotListData,
    isLoading,
    refetch: refetchKotList,
  } = useKotList(
    {
      search: debouncedSearch || undefined,
      listing_status: listingStatusParam || undefined,
      limit: 200,
      offset: 0,
    },
    { enabled: Boolean(outletId && listingStatusParam) },
  );

  const updateKotStatus = useUpdateKotStatus();
  const resolveKotPrinters = useResolveKotPrinters();
  const { data: printerDefaults } = usePrinterDefaults();
  const { data: printers = [] } = usePrinters(true);

  const rows = useMemo<KotListingRow[]>(() => {
    return (kotListData?.kots ?? []).map((kot) => ({
      key: kot.kot_id,
      kotId: kot.kot_id,
      kotNo: kot.kot_no ?? kot.seq_in_order,
      kotCode: kot.kot_code,
      orderId: kot.order_id,
      orderNo: String(kot.bill_no ?? kot.order_no),
      orderTypeLabel: kot.order_type_label,
      customerPhone: kot.customer_phone || '',
      customerName: kot.customer_name || '',
      itemCount: kot.item_count,
      items: (kot.items ?? []).map((it) => ({
        name: it.name,
        qty: it.qty,
        note: it.note || undefined,
      })),
      status: kot.listing_status,
      createdAt: kot.created_at,
      billPrintAt: kot.bill_print_at,
      rawKotStatus: kot.kot_status,
      orderStatus: kot.order_status,
    }));
  }, [kotListData?.kots]);

  const filteredRows = rows;
  const totalCount = kotListData?.total ?? rows.length;

  /** Any KOT on a running (unsettled) order can open billing edit for that ticket. */
  const canOpenBilling = (row: KotListingRow) => {
    if (
      row.status === 'Cancelled/Shifted' ||
      row.status === 'Used in Bill' ||
      row.orderStatus === 'printed' ||
      row.orderStatus === 'paid' ||
      row.orderStatus === 'cancelled'
    ) {
      return false;
    }
    return true;
  };

  const openKotRow = (row: KotListingRow) => {
    if (canOpenBilling(row)) {
      navigate('/items', {
        state: {
          mode: 'kot-append',
          orderId: row.orderId,
          targetKotId: row.kotId,
          targetKotNo: row.kotNo,
        },
      });
      return;
    }
    setViewRow(row);
  };

  const toggleStatus = (status: ListingStatus) => {
    setSelectedStatuses((prev) => ({ ...prev, [status]: !prev[status] }));
  };

  const handlePrint = async (row: KotListingRow) => {
    setPrintingKey(row.key);
    try {
      const res = await orderService.details(row.orderId, outletId);
      const order = res?.data as OrderRecord | undefined;
      if (!order) throw new Error('Order not found');
      const kot = order.kots?.find((k) => k.id === row.kotId);
      if (!kot) throw new Error('KOT not found');
      const kotPrinter = resolveKotDefaultPrinter(
        printerDefaults,
        order.order_type,
      );

      const orderItemIds = (kot.items ?? [])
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
          id: kot.id,
          kot_code: kot.kot_code,
          kot_no: kot.kot_no,
          seq_in_order: kot.seq_in_order,
          items: kot.items ?? [],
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
      toast.success(`KOT ${row.kotNo} sent to printer`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not print KOT');
    } finally {
      setPrintingKey(null);
    }
  };

  const handleCancelConfirm = async (reason: string, pin?: string) => {
    if (!cancelRow) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      toast.error('Please enter a cancel reason');
      return;
    }
    try {
      await updateKotStatus.mutateAsync({
        kotId: cancelRow.kotId,
        status: 'cancelled',
        reason: trimmed,
        twoFactorPin: pin,
      });
      toast.success(`KOT ${cancelRow.kotNo} cancelled`);
      setCancelRow(null);
      void refetchKotList();
    } catch (err) {
      toast.error(
        isAxiosError(err)
          ? err.response?.data?.message || 'Could not cancel KOT'
          : err instanceof Error ? err.message : 'Could not cancel KOT',
      );
    }
  };

  const canCancel = (row: KotListingRow) =>
    row.status === 'Not Prepared' || row.status === 'Preparing';

  const canPrint = (row: KotListingRow) => row.status !== 'Cancelled/Shifted';

  return (
    <div className="flex flex-col h-[calc(100%+1.5rem)] sm:h-[calc(100%+2rem)] md:h-[calc(100%+2.5rem)] -m-3 sm:-m-4 md:-m-5 bg-white overflow-hidden font-sans">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 bg-white shrink-0 h-[56px] px-3 sm:px-4 select-none gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ClipboardList className="w-5 h-5 text-[#7B1125] shrink-0" />
          <h1 className="text-[15px] sm:text-[16px] font-extrabold text-gray-900 truncate">
            Kot Listing
          </h1>
          <span className="hidden sm:inline text-[11px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
            {totalCount}
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="font-bold text-gray-700 border-gray-200 hover:bg-gray-50 shadow-xs cursor-pointer"
          onClick={() => navigate(OPERATIONS_BASE)}
          leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
          title="Back to Operations"
        >
          <span className="text-[12px]">Back</span>
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col min-h-0 bg-[#FBFAFD] scrollbar-thin">
        {/* Toolbar */}
        <div className="bg-gray-50/50 border-b border-gray-200 px-3.5 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 text-[12px] select-none shrink-0">
          <div className="relative w-full sm:w-[220px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search KOT / Order no."
              className="w-full h-8 pl-7 pr-3 border border-gray-200 rounded-lg text-[11.5px] text-gray-700 bg-white hover:bg-gray-50/50 focus:bg-white shadow-xs outline-none placeholder:text-gray-400/80 focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125] transition-all duration-200"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {LEGEND.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => toggleStatus(status)}
                className={`flex items-center gap-1.5 cursor-pointer font-bold text-[#4B5563] hover:text-gray-900 select-none transition-opacity duration-150 ${
                  selectedStatuses[status] ? 'opacity-100' : 'opacity-40'
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full inline-block shrink-0 ${STATUS_META[status].dotBg}`}
                />
                <span className="text-[11.5px] whitespace-nowrap">{status}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 p-3 sm:p-4 min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16 text-gray-400 text-[13px] font-bold gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading KOTs…
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 bg-white border border-gray-200 rounded-xl shadow-xs">
              <ClipboardList className="w-10 h-10 text-gray-300 mb-2" />
              <p className="text-gray-500 font-medium text-[13px]">
                No KOTs found matching the filter criteria.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block w-full overflow-x-auto border border-gray-200 rounded-xl bg-white shadow-xs">
                <table className="w-full border-collapse text-left text-[12px] min-w-[1100px]">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold select-none h-10">
                      <th className="px-3 py-2 font-bold text-gray-700">KOT No.</th>
                      <th className="px-3 py-2 font-bold text-gray-700">Order Type</th>
                      <th className="px-3 py-2 font-bold text-gray-700">Customer Phone</th>
                      <th className="px-3 py-2 font-bold text-gray-700">Customer Name</th>
                      <th className="px-3 py-2 font-bold text-gray-700">No. of Items</th>
                      <th className="px-3 py-2 font-bold text-gray-700">Status</th>
                      <th className="px-3 py-2 font-bold text-gray-700">Created</th>
                      <th className="px-3 py-2 font-bold text-gray-700">Bill Print Date</th>
                      <th className="px-3 py-2 font-bold text-gray-700">Complete Duration</th>
                      <th className="px-3 py-2 font-bold text-gray-700 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredRows.map((row) => {
                      const styles = STATUS_META[row.status];
                      return (
                        <tr
                          key={row.key}
                          className={`${styles.rowBg} text-gray-900 transition-colors h-[48px]`}
                        >
                          <td className="px-3 py-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openKotRow(row)}
                              className="underline text-blue-700 hover:text-blue-900 font-bold cursor-pointer"
                              title={
                                canOpenBilling(row)
                                  ? 'Open in billing to edit / add items'
                                  : 'View KOT'
                              }
                            >
                              {row.kotNo}
                            </button>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap font-semibold">
                            {row.orderTypeLabel}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {row.customerPhone || ''}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {row.customerName || ''}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap font-semibold">
                            {row.itemCount} {row.itemCount === 1 ? 'item' : 'items'}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span className={`font-bold ${styles.badge}`}>{row.status}</span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-gray-700">
                            {formatDateTime(row.createdAt)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-gray-700">
                            {formatDateTime(row.billPrintAt)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-gray-700">
                            <span
                              className="inline-flex items-center gap-1"
                              title="Time from KOT create to bill print (or now)"
                            >
                              {formatDuration(row.createdAt, row.billPrintAt)}
                              <Info className="w-3.5 h-3.5 text-gray-400" />
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openKotRow(row)}
                                className="w-7 h-7 flex items-center justify-center rounded-md border border-gray-200 bg-white text-gray-600 hover:text-[#7B1125] hover:border-[#7B1125]/30 cursor-pointer"
                                title={
                                  canOpenBilling(row)
                                    ? 'Open in billing'
                                    : 'View'
                                }
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              {canPrint(row) && (
                                <button
                                  type="button"
                                  onClick={() => void handlePrint(row)}
                                  disabled={printingKey === row.key}
                                  className="w-7 h-7 flex items-center justify-center rounded-md border border-gray-200 bg-white text-gray-600 hover:text-[#7B1125] hover:border-[#7B1125]/30 cursor-pointer disabled:opacity-50"
                                  title="Print"
                                >
                                  {printingKey === row.key ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Printer className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                              {canCancel(row) && (
                                <button
                                  type="button"
                                  onClick={() => setCancelRow(row)}
                                  className="w-7 h-7 flex items-center justify-center rounded-md border border-gray-200 bg-white text-gray-600 hover:text-red-600 hover:border-red-200 cursor-pointer"
                                  title="Cancel"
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

              {/* Mobile cards */}
              <div className="md:hidden space-y-2">
                {filteredRows.map((row) => {
                  const styles = STATUS_META[row.status];
                  return (
                    <div
                      key={row.key}
                      className={`rounded-xl border border-gray-200 p-3 ${styles.rowBg}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <button
                            type="button"
                            onClick={() => openKotRow(row)}
                            className="text-[13px] font-extrabold text-blue-700 underline"
                          >
                            KOT {row.kotNo}
                          </button>
                          <p className="text-[11px] font-semibold text-gray-700 mt-0.5">
                            {row.orderTypeLabel}
                          </p>
                          <p className={`text-[11px] font-bold mt-1 ${styles.badge}`}>
                            {row.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openKotRow(row)}
                            className="w-8 h-8 flex items-center justify-center rounded-md border border-gray-200 bg-white cursor-pointer"
                            title={
                              canOpenBilling(row)
                                ? 'Open in billing'
                                : 'View'
                            }
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canPrint(row) && (
                            <button
                              type="button"
                              onClick={() => void handlePrint(row)}
                              disabled={printingKey === row.key}
                              className="w-8 h-8 flex items-center justify-center rounded-md border border-gray-200 bg-white cursor-pointer disabled:opacity-50"
                              title="Print"
                            >
                              {printingKey === row.key ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Printer className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          {canCancel(row) && (
                            <button
                              type="button"
                              onClick={() => setCancelRow(row)}
                              className="w-8 h-8 flex items-center justify-center rounded-md border border-gray-200 bg-white text-red-600 cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px] text-gray-600">
                        <span>{row.itemCount} items</span>
                        <span className="text-right">{formatDateTime(row.createdAt)}</span>
                        <span>{row.customerName || row.customerPhone || '—'}</span>
                        <span className="text-right">
                          {formatDuration(row.createdAt, row.billPrintAt)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* View dialog */}
      <Dialog
        open={!!viewRow}
        onClose={() => setViewRow(null)}
        title={viewRow ? `KOT ${viewRow.kotNo}` : 'KOT'}
        subtitle={viewRow ? `${viewRow.orderTypeLabel} · ${viewRow.status}` : undefined}
        size="lg"
        footer={
          <>
            {viewRow && canPrint(viewRow) && (
              <DialogCancelButton
                leftIcon={<Printer className="w-4 h-4" />}
                onClick={() => viewRow && void handlePrint(viewRow)}
                disabled={printingKey === viewRow.key}
              >
                Print
              </DialogCancelButton>
            )}
            <DialogPrimaryButton onClick={() => setViewRow(null)}>Close</DialogPrimaryButton>
          </>
        }
      >
        {viewRow && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-[12px] bg-gray-50 border border-gray-200 rounded-lg p-3">
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-500 block">
                  Customer
                </span>
                <span className="font-bold text-gray-900">
                  {viewRow.customerName || '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-500 block">
                  Phone
                </span>
                <span className="font-bold text-gray-900">
                  {viewRow.customerPhone || '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-500 block">
                  Created
                </span>
                <span className="font-bold text-gray-900">
                  {formatDateTime(viewRow.createdAt)}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-500 block">
                  Order
                </span>
                <span className="font-bold text-gray-900">#{viewRow.orderNo}</span>
              </div>
            </div>

            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="bg-gray-50 px-3 py-2 border-b border-gray-200 text-[10px] font-bold text-gray-500 uppercase grid grid-cols-[1fr_auto] gap-3">
                <span>Item</span>
                <span>Qty</span>
              </div>
              {viewRow.items.length === 0 ? (
                <p className="px-3 py-6 text-center text-[12px] text-gray-400">
                  No items on this KOT.
                </p>
              ) : (
                viewRow.items.map((item, idx) => (
                  <div
                    key={`${viewRow.key}-${idx}`}
                    className="px-3 py-2.5 border-b border-gray-100 last:border-0 grid grid-cols-[1fr_auto] gap-3 text-[12px]"
                  >
                    <div>
                      <div className="font-bold text-gray-900">{item.name}</div>
                      {item.note && (
                        <div className="text-[10px] text-[#7B1125] italic mt-0.5">
                          {item.note}
                        </div>
                      )}
                    </div>
                    <span className="font-bold text-gray-700">x{item.qty}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Dialog>

      <KotChangeReasonDialog
        open={!!cancelRow}
        title="Cancel KOT"
        message={
          cancelRow
            ? `Cancel KOT ${cancelRow.kotNo}? Enter a reason to cancel this kitchen ticket.`
            : 'Enter a reason to cancel this kitchen ticket.'
        }
        confirmLabel="Cancel KOT"
        loading={updateKotStatus.isPending}
        onConfirm={handleCancelConfirm}
        onCancel={() => {
          if (updateKotStatus.isPending) return;
          setCancelRow(null);
        }}
      />
    </div>
  );
}
