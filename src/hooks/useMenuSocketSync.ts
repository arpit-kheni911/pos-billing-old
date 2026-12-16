import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '../services/socket';
import { useOutletId } from './useBillingData';

export function useMenuSocketSync() {
  const queryClient = useQueryClient();
  const outletId = useOutletId();

  useEffect(() => {
    if (!outletId) return;

    const socket = getSocket(outletId);
    
    const handleMenuUpdate = () => {
      // Invalidate menu related queries to trigger a refetch
      queryClient.invalidateQueries({ queryKey: ['billing-items'] });
      queryClient.invalidateQueries({ queryKey: ['billing-categories'] });
      queryClient.invalidateQueries({ queryKey: ['billing-menus'] });
    };

    socket.on('menu:updated', handleMenuUpdate);

    return () => {
      socket.off('menu:updated', handleMenuUpdate);
    };
  }, [outletId, queryClient]);
}
