import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useOutletId } from './useBillingData';
import { orderService } from '../services/order';
import type { OrderRecord, SaveOrderPayload, PaymentMethod, CustomerRecord, CaptainRecord, SplitOrderPayload, SplitPreviewResult, OrderSplitsResult, OrderSummaryReport, SalesSummaryReport, ItemSummaryReport, CategorySummaryReport, RevenueLeakageReport } from '../services/order';
import { variantService } from '../services/variant';
import type { ItemVariantMapping } from '../services/variant';
import { addonService } from '../services/addon';
import type { AddonGroupForItem } from '../services/addon';
import { getSocket } from '../services/socket';

/** Variants + addon groups for a single item, fetched together for the picker. */
export function useItemOptions(itemId?: string, enabled = true) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['item-options', outletId, itemId],
    enabled: !!itemId && enabled,
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const [variantsRes, addonsRes] = await Promise.all([
        variantService.getByItem(itemId as string, outletId),
        addonService.getByItem(itemId as string, outletId),
      ]);
      return {
        variants: (variantsRes.data ?? []) as ItemVariantMapping[],
        addonGroups: (addonsRes.data ?? []) as AddonGroupForItem[],
      };
    },
  });
}

export function useLiveOrders(options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true;
  const outletId = useOutletId();
  const query = useQuery({
    queryKey: ['live-orders', outletId],
    enabled,
    queryFn: async () => {
      const res = await orderService.live(outletId);
      return (res.data ?? []) as OrderRecord[];
    },
    refetchInterval: enabled ? 30000 : false, // safety net alongside sockets
  });

  // Realtime: refetch open orders whenever the outlet emits order/kot changes.
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!outletId || !enabled) return;
    const socket = getSocket(outletId);
    const invalidate = () => {
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
      queryClient.invalidateQueries({ queryKey: ['held-orders', outletId] });
    };
    socket.on('order:updated', invalidate);
    socket.on('kot:new', invalidate);
    socket.on('kot:updated', invalidate);
    return () => {
      socket.off('order:updated', invalidate);
      socket.off('kot:new', invalidate);
      socket.off('kot:updated', invalidate);
    };
  }, [outletId, queryClient, enabled]);

  return query;
}

export function useSaveOrder() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SaveOrderPayload) => {
      const permission = payload.order_id ? 'billing-update' : 'billing-create';
      const res = await orderService.save(payload, outletId, permission);
      return res.data as OrderRecord;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['order-list', outletId] });
      queryClient.invalidateQueries({ queryKey: ['held-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
    },
  });
}

export type FireKotResult = {
  kot_id: string;
  kot_code: string;
  kot_no?: number;
  seq_in_order: number;
  order: OrderRecord;
  /** True when re-printing a KOT whose previous print failed (no new items). */
  reprint?: boolean;
  /** Unsuccessful KOT lines were folded into this single new KOT. */
  merged?: boolean;
  merged_from_kot_codes?: string[];
  punch?: {
    print?: {
      queued?: boolean;
      status?: string;
      message?: string;
      stations?: { request_id?: string; print_status?: string }[];
    };
  };
};

export function useFireKot() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (orderId: string) => {
      const res = await orderService.fireKot(orderId, outletId);
      return res.data as FireKotResult;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['held-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
    },
  });
}

export function useGenerateBill() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: string | { orderId: string; electronic?: boolean }) => {
      const orderId = typeof args === 'string' ? args : args.orderId;
      const electronic = typeof args === 'string' ? false : Boolean(args.electronic);
      const res = await orderService.generateBill(orderId, outletId, 'billing-update', {
        electronic,
      });
      return res.data as OrderRecord;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['order-list', outletId] });
      queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
    },
  });
}

export function usePayOrder() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      orderId: string;
      payments: { method: PaymentMethod; amount: number; reference?: string }[];
      /** Floor Settle — only after bill print confirmed (status printed). */
      requirePrinted?: boolean;
      replaceSettlement?: boolean;
      waived_off_amount?: number;
      customer_paid?: number;
      change_amount?: number;
    }) => {
      const res = await orderService.pay(
        args.orderId,
        args.payments,
        outletId,
        'billing-update',
        {
          requirePrinted: args.requirePrinted,
          replaceSettlement: args.replaceSettlement,
          waived_off_amount: args.waived_off_amount,
          customer_paid: args.customer_paid,
          change_amount: args.change_amount,
        },
      );
      return res.data as OrderRecord;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['order-list', outletId] });
      queryClient.invalidateQueries({ queryKey: ['held-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
    },
  });
}

export function usePreviewSplit() {
  const outletId = useOutletId();
  return useMutation({
    mutationFn: async (args: { orderId: string; payload: SplitOrderPayload }) => {
      const res = await orderService.previewSplit(args.orderId, args.payload, outletId);
      return res.data as SplitPreviewResult;
    },
  });
}

export function useConfirmSplit() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: { orderId: string; payload: SplitOrderPayload }) => {
      const res = await orderService.confirmSplit(args.orderId, args.payload, outletId);
      return res.data as OrderSplitsResult;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['held-orders', outletId] });
    },
  });
}

export function useHeldOrders() {
  const outletId = useOutletId();
  const query = useQuery({
    queryKey: ['held-orders', outletId],
    queryFn: async () => {
      const res = await orderService.held(outletId);
      return (res.data ?? []) as OrderRecord[];
    },
    refetchInterval: 30000,
  });

  const queryClient = useQueryClient();
  useEffect(() => {
    if (!outletId) return;
    const socket = getSocket(outletId);
    const invalidate = () => {
      queryClient.invalidateQueries({ queryKey: ['held-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
    };
    socket.on('order:updated', invalidate);
    return () => {
      socket.off('order:updated', invalidate);
    };
  }, [outletId, queryClient]);

  return query;
}

export function useHoldOrder() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: { orderId: string; hold_label?: string }) => {
      const res = await orderService.hold(args.orderId, args.hold_label, outletId);
      return res.data as OrderRecord;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['held-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
    },
  });
}

export function useResumeOrder() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: { orderId: string; table_id?: string | null }) => {
      const res = await orderService.resume(args.orderId, args.table_id, outletId);
      return res.data as OrderRecord;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['held-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
    },
  });
}

export function useCancelOrder() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: { orderId: string; reason?: string; twoFactorPin?: string }) => {
      const res = await orderService.cancel(
        args.orderId,
        args.reason,
        outletId,
        'billing-delete',
        args.twoFactorPin,
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['held-orders', outletId] });
    },
  });
}

export function useUpdateKotStatus() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      kotId: string;
      status: 'preparing' | 'ready' | 'served' | 'cancelled';
      reason?: string;
      twoFactorPin?: string;
    }) => {
      const res = await orderService.updateKotStatus(
        args.kotId,
        args.status,
        outletId,
        'kot-update',
        args.reason,
        args.twoFactorPin,
      );
      return res.data as { id: string; status: string };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
      void queryClient.invalidateQueries({ queryKey: ['order-list', outletId] });
      void queryClient.invalidateQueries({ queryKey: ['kot-list', outletId] });
    },
  });
}

export function useCaptains() {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['captains', outletId],
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const res = await orderService.captains(outletId);
      return (res.data ?? []) as CaptainRecord[];
    },
  });
}

export function useAssignCaptain() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: { orderId: string; captainId: string | null }) => {
      const res = await orderService.assignCaptain(args.orderId, args.captainId, outletId);
      return res.data as OrderRecord;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['order-list', outletId] });
    },
  });
}

export function useTransferOrder() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      orderId: string;
      targetTableId: string;
      orderItemIds?: string[];
    }) => {
      const res = await orderService.transfer(
        args.orderId,
        {
          target_table_id: args.targetTableId,
          order_item_ids: args.orderItemIds,
        },
        outletId,
      );
      return res.data as {
        mode: string;
        source_order: OrderRecord;
        target_order: OrderRecord;
        source_cancelled: boolean;
        moved_count?: number;
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
      queryClient.invalidateQueries({ queryKey: ['order-list', outletId] });
      queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
    },
  });
}

export function useCustomerSearch(q: string) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['customer-search', outletId, q],
    enabled: q.trim().length >= 3,
    queryFn: async () => {
      const res = await orderService.customerSearch(q.trim(), outletId);
      return (res.data ?? []) as CustomerRecord[];
    },
  });
}

export function useKotList(
  params: {
    search?: string;
    kot_no?: number | string;
    order_no?: number | string;
    listing_status?: string;
    status?: string;
    business_date?: string;
    order_type?: string;
    limit?: number;
    offset?: number;
  } = {},
  options?: { enabled?: boolean },
) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['kot-list', outletId, params],
    enabled: options?.enabled ?? Boolean(outletId),
    queryFn: async () => {
      const res = await orderService.kotList(params, outletId);
      return {
        kots: res?.data?.kots ?? [],
        status_counts: res?.data?.status_counts ?? {},
        total: res?.total ?? 0,
      };
    },
    refetchInterval: 15_000,
  });
}

export function useOrderList(
  params: {
    status?: string;
    business_date?: string;
    table_id?: string;
    order_type?: string;
    limit?: number;
    offset?: number;
    from_date?: string;
    to_date?: string;
    order_no?: string;
    bill_no?: string;
    customer_name?: string;
    customer_mobile?: string;
    amount_op?: string;
    amount_val?: string | number;
  },
  options?: { enabled?: boolean },
) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['order-list', outletId, params],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const res = await orderService.list(params, outletId);
      return (res.data ?? []) as OrderRecord[];
    },
  });
}

export function useOrderSummaryReport(params: {
  from: string;
  to: string;
  order_type?: string;
}) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['order-summary-report', outletId, params],
    enabled: Boolean(outletId && params.from && params.to),
    queryFn: async () => {
      const res = await orderService.summaryReport(params, outletId);
      return res.data as OrderSummaryReport;
    },
  });
}

export function useSalesSummaryReport(params: {
  from: string;
  to: string;
  order_type?: string;
  search?: string;
}) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['sales-summary-report', outletId, params],
    enabled: Boolean(outletId && params.from && params.to),
    queryFn: async () => {
      const res = await orderService.salesSummaryReport(params, outletId);
      return res.data as SalesSummaryReport;
    },
  });
}

export function useItemSummaryReport(params: {
  from: string;
  to: string;
  order_type?: string;
  search?: string;
}) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['item-summary-report', outletId, params],
    enabled: Boolean(outletId && params.from && params.to),
    queryFn: async () => {
      const res = await orderService.itemSummaryReport(params, outletId);
      return res.data as ItemSummaryReport;
    },
  });
}

export function useCategorySummaryReport(params: {
  from: string;
  to: string;
  order_type?: string;
  search?: string;
}) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['category-summary-report', outletId, params],
    enabled: Boolean(outletId && params.from && params.to),
    queryFn: async () => {
      const res = await orderService.categorySummaryReport(params, outletId);
      return res.data as CategorySummaryReport;
    },
  });
}

export function useRevenueLeakageReport(params: {
  from: string;
  to: string;
  order_type?: string;
  leakage_type?: string;
  search?: string;
}) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['revenue-leakage-report', outletId, params],
    enabled: Boolean(outletId && params.from && params.to),
    queryFn: async () => {
      const res = await orderService.revenueLeakageReport(params, outletId);
      return res.data as RevenueLeakageReport;
    },
  });
}
