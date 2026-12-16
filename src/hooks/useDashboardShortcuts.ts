import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useOutletId } from './useBillingData';

const isTypingTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
};

type Options = {
  /** When false (e.g. lock screen), shortcuts are ignored. */
  enabled?: boolean;
};

/**
 * Global dashboard shortcuts (Ctrl/Cmd + key).
 * Ignored while typing in inputs unless the event is not from a form field.
 */
export function useDashboardShortcuts(options?: Options) {
  const enabled = options?.enabled ?? true;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const outletId = useOutletId();

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;
      if (isTypingTarget(event.target)) return;

      const key = event.key.toLowerCase();

      // Ctrl+Shift+K -> detailed KOT view
      if (event.shiftKey && key === 'k') {
        event.preventDefault();
        navigate('/operations/live-view?view=kot');
        return;
      }

      // Ctrl+Shift+O -> detailed order view
      if (event.shiftKey && key === 'o') {
        event.preventDefault();
        navigate('/operations/live-view?view=order');
        return;
      }

      // Ctrl+O -> old orders
      if (key === 'o') {
        event.preventDefault();
        navigate('/operations/live-view?view=order&old=1');
        return;
      }

      if (event.shiftKey) return;

      if (key === 'm') {
        event.preventDefault();
        void queryClient.invalidateQueries({ queryKey: ['live-orders', outletId] });
        void queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
        void queryClient.invalidateQueries({ queryKey: ['billing-table-areas'] });
        void queryClient.invalidateQueries({ queryKey: ['order-list', outletId] });
        void queryClient.invalidateQueries({ queryKey: ['held-orders', outletId] });
        toast.success('Dashboard refreshed');
        return;
      }

      if (key === 'r') {
        event.preventDefault();
        navigate('/reports/order-summary');
        return;
      }

      if (key === 's') {
        event.preventDefault();
        navigate('/reports/sales-summary');
        return;
      }

      if (key === 'k') {
        event.preventDefault();
        navigate('/operations/kots');
        return;
      }

      if (key === 'i') {
        event.preventDefault();
        navigate('/reports/item-summary');
        return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, navigate, outletId, queryClient]);
}
