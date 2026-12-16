import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { getSocket } from '../services/socket';
import { useOutletId } from './useBillingData';

type GuestOrderEvent = {
  source?: string;
  bill_requested?: boolean;
  pay_at_counter?: boolean;
  table_no?: string | null;
  table_id?: string | null;
  kot_code?: string | null;
};

function tableLabel(raw: GuestOrderEvent) {
  return raw.table_no ? `Table ${raw.table_no}` : 'A table';
}

/**
 * Cashier toasts for guest QR dine-in: new KOT, eBill request, pay-at-counter.
 */
export function useGuestDineinAlerts(enabled = true) {
  const outletId = useOutletId();

  useEffect(() => {
    if (!enabled || !outletId) return;
    const socket = getSocket(outletId);

    const onUpdated = (raw: GuestOrderEvent) => {
      if (!raw || raw.source !== 'guest_qr') return;
      if (raw.bill_requested) {
        toast.success(`${tableLabel(raw)} requested eBill`, { duration: 6000 });
        return;
      }
      if (raw.pay_at_counter) {
        toast.success(`${tableLabel(raw)} wants to pay at the counter`, {
          duration: 6000,
        });
      }
    };

    const onKotNew = (raw: GuestOrderEvent) => {
      if (!raw || raw.source !== 'guest_qr') return;
      const kot = raw.kot_code ? ` (${raw.kot_code})` : '';
      toast.success(`New QR order from ${tableLabel(raw)}${kot}`, {
        duration: 5000,
      });
    };

    socket.on('order:updated', onUpdated);
    socket.on('kot:new', onKotNew);
    return () => {
      socket.off('order:updated', onUpdated);
      socket.off('kot:new', onKotNew);
    };
  }, [enabled, outletId]);
}
