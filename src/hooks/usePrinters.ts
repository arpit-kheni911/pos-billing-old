import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOutletId } from './useBillingData';
import { printerService } from '../services/printer';
import type {
  KotPrinterGroup,
  BillingStation,
  PrinterDiscoveryResult,
  PrinterDefaults,
  PrinterRecord,
  SavePrinterPayload,
} from '../services/printer';

export function usePrinters(activeOnly = false) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['printers', outletId, activeOnly],
    queryFn: async () => {
      const res = await printerService.list(outletId);
      const printers = (res.data ?? []) as PrinterRecord[];
      return activeOnly ? printers.filter((p) => p.is_active) : printers;
    },
  });
}

export function usePrinterDefaults() {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['printer-defaults', outletId],
    queryFn: async () => {
      const res = await printerService.defaults(outletId);
      return res.data as PrinterDefaults;
    },
    staleTime: 60_000,
  });
}

export function useBillingStations() {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['billing-stations', outletId],
    queryFn: async () => {
      const res = await printerService.stations(outletId);
      return (res.data ?? []) as BillingStation[];
    },
  });
}

export function usePrinterDiscovery(enabled = false) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['printer-discovery', outletId],
    enabled,
    queryFn: async () => {
      const res = await printerService.discover(outletId);
      return res.data as PrinterDiscoveryResult;
    },
    staleTime: 30_000,
    retry: false,
  });
}

export function useSavePrinter() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: { id?: string; data: SavePrinterPayload }) => {
      const res = args.id
        ? await printerService.update(args.id, args.data, outletId)
        : await printerService.create(args.data, outletId);
      return res.data as PrinterRecord;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['printers', outletId] });
      void queryClient.invalidateQueries({ queryKey: ['printer-defaults', outletId] });
    },
  });
}

export function useDeletePrinter() {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await printerService.remove(id, outletId);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['printers', outletId] });
      void queryClient.invalidateQueries({ queryKey: ['printer-defaults', outletId] });
    },
  });
}

export function useResolveKotPrinters() {
  const outletId = useOutletId();
  return useMutation({
    mutationFn: async (args: { orderItemIds: string[]; fallbackPrinterId?: string | null }) => {
      const res = await printerService.resolveKot(
        args.orderItemIds,
        args.fallbackPrinterId,
        outletId,
      );
      return res.data as {
        groups: KotPrinterGroup[];
        unassigned_order_item_ids: string[];
      };
    },
  });
}
