import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAppSelector } from '../store/hooks';
import { getSocket } from '../services/socket';
import { useOutletId } from './useBillingData';

export type PrintResultPayload = {
  request_id: string;
  type: 'kot' | 'bill';
  status: 'success' | 'failed' | 'expired';
  message: string;
  outlet_id: string;
  kot_id?: string | null;
  kot_code?: string | null;
  kot_status?: string | null;
  bill_code?: string | null;
  created_by?: string | null;
  origin_device_id?: string | null;
  /** false = intermediate failover — never toast. */
  notify_user?: boolean;
};

/**
 * Toast only on final failure for the originating station.
 * Mid-chain failover failures stay silent.
 */
export function usePrintResultListener(enabled = true) {
  const outletId = useOutletId();
  const deviceId = useAppSelector(
    (s) =>
      s.auth.stationDevice?.id ??
      s.auth.stationSession?.device_id ??
      s.auth.user?.device_id ??
      undefined,
  );
  const userId = useAppSelector((s) => s.auth.user?.id ?? undefined);

  useEffect(() => {
    if (!enabled || !outletId) return;
    const socket = getSocket(outletId);

    const onResult = (raw: PrintResultPayload) => {
      if (!raw || raw.outlet_id !== outletId) return;
      if (raw.status === 'success') return;
      if (raw.notify_user === false) return;
      if (raw.type === 'kot' && raw.kot_status === 'printed') return;

      // Billing clicker: only their station.
      if (
        raw.origin_device_id &&
        deviceId &&
        String(raw.origin_device_id) !== String(deviceId)
      ) {
        return;
      }

      // Captain / no origin station: only the user who punched (avoid spam on all PCs).
      if (
        !raw.origin_device_id &&
        raw.created_by &&
        userId &&
        String(raw.created_by) !== String(userId)
      ) {
        return;
      }
      if (!raw.origin_device_id && raw.created_by && !userId) {
        return;
      }

      toast.error(
        raw.message ||
          (raw.type === 'kot'
            ? 'KOT print unsuccessful'
            : 'Bill print unsuccessful'),
        { duration: 6000 },
      );
    };

    socket.on('print:result', onResult);
    return () => {
      socket.off('print:result', onResult);
    };
  }, [enabled, outletId, deviceId, userId]);
}
