import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  printBridgeService,
  type PrintBridgeDiscoveryResult,
  type PrintBridgeQueueInfo,
  type PrintBridgeStatus,
} from '../services/printBridge';

export function usePrintBridgeStatus(poll = true) {
  return useQuery({
    queryKey: ['print-bridge-status'],
    queryFn: () => printBridgeService.status(),
    staleTime: 15_000,
    retry: false,
    refetchInterval: poll ? 20_000 : false,
  });
}

/** Live OS printer queues (pending jobs / online state) from print-bridge. */
export function usePrintBridgeQueues(enabled = false) {
  return useQuery({
    queryKey: ['print-bridge-queues'],
    enabled,
    queryFn: async () => {
      const res = await printBridgeService.queues();
      return (res.queues || []) as PrintBridgeQueueInfo[];
    },
    staleTime: 5_000,
    retry: false,
    refetchInterval: enabled ? 10_000 : false,
  });
}

/** Lists USB, Bluetooth, Wi‑Fi, LAN, and local printers on this billing PC. */
export function useSystemPrinterDiscovery(enabled = false) {
  const queryClient = useQueryClient();
  const bridgeStatus = usePrintBridgeStatus(enabled);
  const bridgeOnline = Boolean(bridgeStatus.data?.ok);

  const discovery = useQuery({
    queryKey: ['print-bridge-system-discovery'],
    enabled: enabled && bridgeOnline,
    queryFn: () => printBridgeService.discover(),
    staleTime: 30_000,
    retry: false,
  });

  const bridgeOffline =
    enabled && !bridgeStatus.isLoading && !bridgeStatus.isFetching && !bridgeOnline;

  /** Re-check bridge status, then refresh device list when online. */
  const refresh = async () => {
    const statusResult = await bridgeStatus.refetch();
    const online = Boolean(statusResult.data?.ok);
    if (online) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['print-bridge-system-discovery'] }),
        queryClient.invalidateQueries({ queryKey: ['print-bridge-queues'] }),
      ]);
      await discovery.refetch();
    }
    return statusResult;
  };

  return {
    data: discovery.data as PrintBridgeDiscoveryResult | undefined,
    isFetching: bridgeStatus.isLoading || bridgeStatus.isFetching || discovery.isFetching,
    isError: discovery.isError,
    error: discovery.error,
    refetch: discovery.refetch,
    refresh,
    bridgeStatus: bridgeStatus.data as PrintBridgeStatus | undefined,
    bridgeOnline,
    bridgeOffline,
    bridgeStatusLoading: bridgeStatus.isLoading,
  };
}

/** Refetch bridge status and any cached printer discovery / queues (same as Add Printer). */
export function useRefreshPrintBridge() {
  const queryClient = useQueryClient();
  const status = usePrintBridgeStatus(true);

  const refresh = async () => {
    const result = await status.refetch();
    const online = Boolean(result.data?.ok);
    if (online) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['print-bridge-system-discovery'] }),
        queryClient.invalidateQueries({ queryKey: ['print-bridge-queues'] }),
      ]);
    }
    return result;
  };

  return { ...status, refresh };
}

/** @deprecated Use useSystemPrinterDiscovery */
export function useNetworkPrinterDiscovery(enabled = false) {
  return useSystemPrinterDiscovery(enabled);
}
