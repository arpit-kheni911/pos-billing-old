import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  Utensils,
  Bike,
  ShoppingBag,
  ChevronLeft,
  Search,
  ClipboardList,
  CalendarClock,
  RefreshCw,
  Filter,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import type { Order, OrderStatus } from '../components/orders/OrderView/orderMockData';
import { OrderTable } from '../components/orders/OrderView/OrderTable';
import { OrderDetailsModal } from '../components/orders/OrderView/OrderDetailsModal';
import {
  OrderAdvancedFilterModal,
  type AdvancedFilters,
} from '../components/orders/OrderView/OrderAdvancedFilterModal';
import { CaptainPickerModal } from '../components/orders/CaptainPickerModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { KotChangeReasonDialog } from '../components/items/KotChangeReasonDialog';
import { Button } from '../components/button/Button';
import { CustomSelect } from '../components/CustomSelect';
import { useOrderList, useCancelOrder } from '../hooks/useOrders';
import { mapOrderRecordToView } from '../utils/orderMapper';
import { orderService } from '../services/order';
import type { OrderRecord } from '../services/order';
import { useOutletId } from '../hooks/useBillingData';
import { useAppSelector } from '../store/hooks';
import { usePrinterDefaults } from '../hooks/usePrinters';
import { printBillWithStationPriority } from '../utils/stationPrint';
import { getToastErrorMessage } from '../utils/toastError';
import {
  countAppliedAdvancedFilters,
  filterOrdersByAdvanced,
} from '../utils/orderFilters';

export default function LiveViewPage() {
  const navigate = useNavigate();
  // Top Tabs State: 'current' | 'advance'
  const [activeTopTab, setActiveTopTab] = useState<'current' | 'advance'>('current');

  // Sub Category Tabs State: 'All' | 'Dine In' | 'Delivery' | 'Pickup'
  const [activeCategory, setActiveCategory] = useState<'All' | 'Dine In' | 'Delivery' | 'Pickup'>('All');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'latest' | 'oldest' | 'amount_desc' | 'amount_asc'>('latest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFilters>({});

  // Status Legend Filters
  const [selectedStatuses, setSelectedStatuses] = useState<Record<OrderStatus, boolean>>({
    Saved: true,
    Printed: true,
    Cancelled: true,
    Paid: true,
  });

  // Live data from the backend (today's orders for this outlet).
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

  const listParams = useMemo(() => {
    const statusMap: Record<string, string> = {
      Saved: 'saved',
      Printed: 'printed',
      Paid: 'paid',
      Cancelled: 'cancelled',
    };
    const apiStatus = advancedFilters.status
      ? statusMap[advancedFilters.status] || advancedFilters.status.toLowerCase()
      : undefined;
    return {
      limit: 200,
      from_date: advancedFilters.from_date?.trim() || undefined,
      to_date: advancedFilters.to_date?.trim() || undefined,
      order_no: advancedFilters.order_no?.trim() || undefined,
      customer_name: advancedFilters.customer_name?.trim() || undefined,
      customer_mobile: advancedFilters.customer_mobile?.trim() || undefined,
      amount_op: advancedFilters.amount_op?.trim() || undefined,
      amount_val: advancedFilters.amount_val?.trim() || undefined,
      status: apiStatus,
    };
  }, [advancedFilters]);

  const appliedFilterCount = countAppliedAdvancedFilters(advancedFilters);

  const {
    data: records = [],
    refetch,
    isFetching: ordersFetching,
  } = useOrderList(listParams);
  const cancelOrder = useCancelOrder();

  const handleRefreshOrders = async () => {
    try {
      await refetch();
      toast.success('Orders refreshed');
    } catch {
      toast.error('Could not refresh orders');
    }
  };

  // Map backend records -> view Orders, and keep record ids for actions.
  const idByOrderNo = useMemo(() => {
    const m = new Map<string, string>();
    records.forEach((r) =>
      m.set(String(r.bill_no != null ? r.bill_no : r.order_no), r.id),
    );
    return m;
  }, [records]);
  const orders = useMemo<Order[]>(() => records.map(mapOrderRecordToView), [records]);

  // Modal States
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<Order | null>(null);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [isCancelReasonOpen, setIsCancelReasonOpen] = useState(false);
  const [captainTarget, setCaptainTarget] = useState<Order | null>(null);

  // Toggle status filter
  const handleStatusToggle = (status: OrderStatus) => {
    setSelectedStatuses((prev) => ({
      ...prev,
      [status]: !prev[status],
    }));
  };

  // Helper to check if an order is an advance order
  const isAdvanceOrder = (order: Order) => {
    // Treat order number containing 'ADV' or specific IDs as advance orders
    return order.orderNo.startsWith('ADV') || order.orderNo === '27855';
  };

  // Handle Cancel Order Confirmation
  const triggerCancelConfirm = (order: Order) => {
    setCancelOrderTarget(order);
    setIsCancelReasonOpen(false);
    setIsCancelConfirmOpen(true);
  };

  const handleConfirmCancelStep = () => {
    if (!cancelOrderTarget) return;
    setIsCancelConfirmOpen(false);
    setIsCancelReasonOpen(true);
  };

  const handleCancelOrder = async (reason: string) => {
    if (!cancelOrderTarget) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      toast.error('Please enter a cancel reason');
      return;
    }
    const id = cancelOrderTarget.id || idByOrderNo.get(cancelOrderTarget.orderNo);
    if (!id) return;
    try {
      await cancelOrder.mutateAsync({ orderId: id, reason: trimmed });
      toast.success(`Order #${cancelOrderTarget.orderNo} has been cancelled.`);
      setIsCancelReasonOpen(false);
      setCancelOrderTarget(null);
      void refetch();
    } catch (error) {
      toast.error(
        getToastErrorMessage(
          error,
          'Could not cancel this order. Please try again.',
        ),
      );
    }
  };

  // Handle Print Action — fetch full order (with items) then print the bill.
  const handlePrintOrder = async (order: Order) => {
    const id = idByOrderNo.get(order.orderNo);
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
        getToastErrorMessage(
          error,
          'Could not print this bill. Check the printer and try again.',
        ),
      );
    }
  };

  // Handle View Details Action — hydrate items from the details endpoint.
  const handleViewDetails = async (order: Order) => {
    setSelectedOrder(order);
    setIsDetailsOpen(true);
    const id = order.id || idByOrderNo.get(order.orderNo);
    if (!id) return;
    try {
      const res = await orderService.details(id, outletId);
      if (res?.data) setSelectedOrder(mapOrderRecordToView(res.data as OrderRecord));
    } catch {
      /* keep the summary row already shown */
    }
  };

  /** Order no. / Grand Total → billing cart (edit / settle / cancel). */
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
    // Edit mode only for settled (Paid) bills from Live Orders.
    // Printed (Save·Print) opens like Table View — normal billing / settle.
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


  // Filtered & Sorted Orders
  const filteredOrders = useMemo(() => {
    const advancedMatched = filterOrdersByAdvanced(orders, advancedFilters);
    return advancedMatched
      .filter((order) => {
        // 1. Top Tab Phase Filter
        if (activeTopTab === 'advance') {
          // Only show advance orders
          if (!isAdvanceOrder(order)) return false;
        } else {
          // Current Order: show normal orders (exclude advance orders from current)
          if (isAdvanceOrder(order)) return false;
        }

        // 2. Sub Category Tab Filter
        if (activeCategory !== 'All') {
          if (order.orderType !== activeCategory) return false;
        }

        // 3. Status Checkbox Filter (advanced status already applied above)
        if (!advancedFilters.status && !selectedStatuses[order.status]) return false;

        // 4. Text Search Filter (Order No, Customer Name, Customer Phone, Biller, Payment Type)
        if (searchQuery.trim() !== '') {
          const query = searchQuery.toLowerCase();
          const matchNo = order.orderNo.toLowerCase().includes(query);
          const matchName = (order.customerName || '').toLowerCase().includes(query);
          const matchPhone = (order.customerPhone || '').toLowerCase().includes(query);
          const matchBiller = order.biller.toLowerCase().includes(query);
          const matchPayment = order.paymentType.toLowerCase().includes(query);
          const matchSubType = order.subType.toLowerCase().includes(query);

          if (!matchNo && !matchName && !matchPhone && !matchBiller && !matchPayment && !matchSubType) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        // 5. Sorting
        if (sortBy === 'oldest') {
          return new Date(a.created).getTime() - new Date(b.created).getTime();
        } else if (sortBy === 'amount_desc') {
          return b.grandTotal - a.grandTotal;
        } else if (sortBy === 'amount_asc') {
          return a.grandTotal - b.grandTotal;
        } else {
          // Default: latest date
          return new Date(b.created).getTime() - new Date(a.created).getTime();
        }
      });
  }, [
    orders,
    advancedFilters,
    activeTopTab,
    activeCategory,
    selectedStatuses,
    searchQuery,
    sortBy,
  ]);

  return (
    <div className="flex flex-col h-[calc(100%+1.5rem)] sm:h-[calc(100%+2rem)] md:h-[calc(100%+2.5rem)] -m-3 sm:-m-4 md:-m-5 bg-white overflow-hidden font-sans">

      {/* Top Header Row (Tabs + Back) */}
      <div className="flex items-center justify-between border-b border-gray-200 bg-white shrink-0 h-[56px] px-3 select-none gap-2">
        <div className="flex items-center h-full overflow-x-auto scrollbar-hide min-w-0 flex-1">
          <div className="flex items-center bg-gray-100/90 p-0.5 rounded-lg border border-gray-200/50 shadow-inner min-w-max w-fit">
            <button
              onClick={() => {
                setActiveTopTab('current');
                setActiveCategory('All');
              }}
              className={`flex items-center justify-center gap-1.5 w-[140px] py-1 text-[11.5px] font-bold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${activeTopTab === 'current'
                  ? 'bg-white text-[#7B1125] shadow-xs font-extrabold'
                  : 'text-gray-500 hover:text-gray-800'
                }`}
            >
              <ClipboardList className="w-3.5 h-3.5" style={{ color: activeTopTab === 'current' ? '#7B1125' : '#6b7280' }} />
              Current Order
            </button>



            <button
              onClick={() => {
                setActiveTopTab('advance');
                setActiveCategory('All');
              }}
              className={`flex items-center justify-center gap-1.5 w-[140px] py-1 text-[11.5px] font-bold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${activeTopTab === 'advance'
                  ? 'bg-white text-[#7B1125] shadow-xs font-extrabold'
                  : 'text-gray-500 hover:text-gray-800'
                }`}
            >
              <CalendarClock className="w-3.5 h-3.5" style={{ color: activeTopTab === 'advance' ? '#7B1125' : '#6b7280' }} />
              Advance Order
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            className="font-bold text-gray-700 border-gray-200 hover:bg-gray-50 shadow-xs cursor-pointer"
            onClick={() => void handleRefreshOrders()}
            disabled={ordersFetching}
            leftIcon={
              <RefreshCw
                className={`w-3.5 h-3.5 ${ordersFetching ? 'animate-spin' : ''}`}
              />
            }
            title="Refresh orders list"
          >
            <span className="text-[12px]">Refresh</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="font-bold text-gray-700 border-gray-200 hover:bg-gray-50 shadow-xs cursor-pointer"
            onClick={() => navigate('/operations')}
            leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
            title="Back to Operations"
          >
            <span className="text-[12px]">Back</span>
          </Button>
        </div>
      </div>

      {/* Scrollable Container for subtabs, toolbar, and order content */}
      <div className="flex-1 overflow-y-auto flex flex-col min-h-0 bg-[#FBFAFD] scrollbar-thin">
        {/* Sub tabs (Category selection like All, Dine In, Delivery, Parcel) */}
        <div className="flex items-center justify-between border-b border-gray-200 bg-white shrink-0 pr-4 w-full h-[56px] sm:h-[80px] select-none">
          <div className="flex items-center h-full min-w-0">


            {/* Categories Tab Bar */}
            <div className="flex items-center h-full overflow-x-auto scrollbar-hide min-w-0">
              <button
                onClick={() => setActiveCategory('All')}
                className={`flex flex-col items-center justify-center h-full w-[140px] ml-[14.5px] border-r border-gray-200 relative transition-all duration-150 shrink-0 cursor-pointer ${activeCategory === 'All' ? 'font-bold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                style={{
                  color: activeCategory === 'All' ? '#7B1125' : undefined,
                  backgroundColor: activeCategory === 'All' ? '#FAF0F1' : 'transparent',
                  borderBottom: activeCategory === 'All' ? '3px solid #7B1125' : '3px solid transparent',
                }}
              >
                <LayoutGrid className="w-5 h-5 sm:w-6 sm:h-6 mb-0.5 sm:mb-1" />
                <span className="text-[10px] sm:text-[12px] mt-0.5 sm:mt-1">All</span>
              </button>

              <button
                onClick={() => setActiveCategory('Dine In')}
                className={`flex flex-col items-center justify-center h-full min-w-[80px] sm:min-w-[110px] border-r border-gray-200 relative transition-all duration-150 shrink-0 cursor-pointer ${activeCategory === 'Dine In' ? 'font-bold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                style={{
                  color: activeCategory === 'Dine In' ? '#7B1125' : undefined,
                  backgroundColor: activeCategory === 'Dine In' ? '#FAF0F1' : 'transparent',
                  borderBottom: activeCategory === 'Dine In' ? '3px solid #7B1125' : '3px solid transparent',
                }}
              >
                <Utensils className="w-5 h-5 sm:w-6 sm:h-6 mb-0.5 sm:mb-1" />
                <span className="text-[10px] sm:text-[12px] mt-0.5 sm:mt-1">Dine In</span>
              </button>

              <button
                onClick={() => setActiveCategory('Delivery')}
                className={`flex flex-col items-center justify-center h-full min-w-[80px] sm:min-w-[110px] border-r border-gray-200 relative transition-all duration-150 shrink-0 cursor-pointer ${activeCategory === 'Delivery' ? 'font-bold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                style={{
                  color: activeCategory === 'Delivery' ? '#7B1125' : undefined,
                  backgroundColor: activeCategory === 'Delivery' ? '#FAF0F1' : 'transparent',
                  borderBottom: activeCategory === 'Delivery' ? '3px solid #7B1125' : '3px solid transparent',
                }}
              >
                <Bike className="w-5 h-5 sm:w-6 sm:h-6 mb-0.5 sm:mb-1" />
                <span className="text-[10px] sm:text-[12px] mt-0.5 sm:mt-1">Delivery</span>
              </button>

              <button
                onClick={() => setActiveCategory('Pickup')}
                className={`flex flex-col items-center justify-center h-full min-w-[80px] sm:min-w-[110px] border-r border-gray-200 relative transition-all duration-150 shrink-0 cursor-pointer ${activeCategory === 'Pickup' ? 'font-bold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                style={{
                  color: activeCategory === 'Pickup' ? '#7B1125' : undefined,
                  backgroundColor: activeCategory === 'Pickup' ? '#FAF0F1' : 'transparent',
                  borderBottom: activeCategory === 'Pickup' ? '3px solid #7B1125' : '3px solid transparent',
                }}
              >
                <ShoppingBag className="w-5 h-5 sm:w-6 sm:h-6 mb-0.5 sm:mb-1" />
                <span className="text-[10px] sm:text-[12px] mt-0.5 sm:mt-1">Pickup</span>
              </button>
            </div>
          </div>

          {/* Desktop Quick Text Search Box */}
          <div className="hidden lg:flex items-center gap-2 shrink-0 pl-4 py-4">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search orders..."
                className="w-[180px] h-8 pl-7 pr-3 border border-gray-200 rounded-lg text-[11.5px] text-gray-700 bg-white hover:bg-gray-50/50 focus:bg-white shadow-xs outline-none placeholder:text-gray-400/80 focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125] transition-all duration-200 input-responsive"
              />
            </div>
          </div>
        </div>

        {/* Toolbar: Sort & Filters (Saved Bill, Printed Bill, Cancelled Bill, Paid) */}
        <div className="bg-gray-50/50 border-b border-gray-200 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[12px] select-none shrink-0">

          {/* Left: Search input (for mobile/tablet) and Sort By dropdown */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Mobile search */}
            <div className="relative block lg:hidden w-full sm:w-[160px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="w-full h-8 pl-7 pr-3 border border-gray-200 rounded-lg text-[11.5px] text-gray-700 bg-white hover:bg-gray-50/50 focus:bg-white shadow-xs outline-none placeholder:text-gray-400/80 focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125] transition-all duration-200 input-responsive"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-gray-500 font-medium">Sort By</span>
              <CustomSelect
                value={sortBy}
                onChange={(e: any) => setSortBy(e.target.value)}
                options={[
                  { value: 'latest', label: 'Latest Date' },
                  { value: 'oldest', label: 'Oldest Date' },
                  { value: 'amount_desc', label: 'Highest Total' },
                  { value: 'amount_asc', label: 'Lowest Total' }
                ]}
                width="w-[130px]"
                height="32px"
              />
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                filtersOpen || appliedFilterCount > 0
                  ? 'border-[#7B1125]/30 bg-[#FAF0F1] text-[#7B1125]'
                  : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span className="whitespace-nowrap">Filters</span>
              {appliedFilterCount > 0 ? (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7B1125] px-1 text-[9px] font-bold leading-none text-white">
                  {appliedFilterCount}
                </span>
              ) : null}
              {filtersOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Right: Legend Toggles (Printed, Saved, Cancelled, Paid) without checkboxes */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">

            <div
              onClick={() => handleStatusToggle('Saved')}
              className={`flex items-center gap-1.5 cursor-pointer font-bold text-[#4B5563] hover:text-gray-900 select-none transition-opacity duration-150 ${selectedStatuses.Saved ? 'opacity-100' : 'opacity-40'
                }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-gray-400 inline-block shrink-0" />
              <span className="text-[11.5px] whitespace-nowrap">Saved Bill</span>
            </div>

            <div
              onClick={() => handleStatusToggle('Printed')}
              className={`flex items-center gap-1.5 cursor-pointer font-bold text-[#4B5563] hover:text-gray-900 select-none transition-opacity duration-150 ${selectedStatuses.Printed ? 'opacity-100' : 'opacity-40'
                }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E] inline-block shrink-0" />
              <span className="text-[11.5px] whitespace-nowrap">Printed Bill</span>
            </div>

            <div
              onClick={() => handleStatusToggle('Cancelled')}
              className={`flex items-center gap-1.5 cursor-pointer font-bold text-[#4B5563] hover:text-gray-900 select-none transition-opacity duration-150 ${selectedStatuses.Cancelled ? 'opacity-100' : 'opacity-40'
                }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] inline-block shrink-0" />
              <span className="text-[11.5px] whitespace-nowrap">Cancelled Bill</span>
            </div>

            <div
              onClick={() => handleStatusToggle('Paid')}
              className={`flex items-center gap-1.5 cursor-pointer font-bold text-[#4B5563] hover:text-gray-900 select-none transition-opacity duration-150 ${selectedStatuses.Paid ? 'opacity-100' : 'opacity-40'
                }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#F97316] inline-block shrink-0" />
              <span className="text-[11.5px] whitespace-nowrap">Paid</span>
            </div>

          </div>
        </div>

        <OrderAdvancedFilterModal
          open={filtersOpen}
          filters={advancedFilters}
          onApply={(next) => {
            setAdvancedFilters(next);
            setFiltersOpen(false);
          }}
        />

        {/* Main Content (Responsive Table container) */}
        <div className="p-4 sm:p-5 bg-gray-50/30 flex-1">
          <OrderTable
            orders={filteredOrders}
            onViewDetails={handleViewDetails}
            onOpenBilling={handleOpenBilling}
            onPrint={handlePrintOrder}
            onCancel={triggerCancelConfirm}
            onReassignCaptain={setCaptainTarget}
          />
        </div>
      </div>

      {/* Modals & Dialogs */}
      <OrderDetailsModal
        order={selectedOrder}
        open={isDetailsOpen}
        onClose={() => {
          setIsDetailsOpen(false);
          setSelectedOrder(null);
        }}
        onPrint={handlePrintOrder}
      />

      <CaptainPickerModal
        open={!!captainTarget}
        orderId={captainTarget?.id ?? null}
        currentCaptainId={captainTarget?.captainId ?? null}
        subtitle={captainTarget ? `Order ${captainTarget.orderNo}` : undefined}
        onClose={() => setCaptainTarget(null)}
        onAssigned={() => refetch()}
      />

      <ConfirmDialog
        open={isCancelConfirmOpen}
        title="Cancel Order"
        message={`Are you sure you want to cancel Order #${cancelOrderTarget?.orderNo}? This action is irreversible and the grand total will be set to ₹0.00.`}
        confirmLabel="Cancel Order"
        cancelLabel="Keep Order"
        variant="danger"
        onConfirm={handleConfirmCancelStep}
        onCancel={() => {
          setIsCancelConfirmOpen(false);
          setCancelOrderTarget(null);
        }}
      />

      <KotChangeReasonDialog
        open={isCancelReasonOpen}
        title={
          cancelOrderTarget
            ? `Cancel Order #${cancelOrderTarget.orderNo}`
            : 'Cancel Order'
        }
        message="Enter a reason to cancel this order. This cannot be undone."
        reasonPlaceholder="Why is this order being cancelled?"
        confirmLabel="Cancel Order"
        loading={cancelOrder.isPending}
        onConfirm={(reason) => {
          void handleCancelOrder(reason);
        }}
        onCancel={() => {
          if (cancelOrder.isPending) return;
          setIsCancelReasonOpen(false);
          setCancelOrderTarget(null);
        }}
      />
    </div>
  );
}
