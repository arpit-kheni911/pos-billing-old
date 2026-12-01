import { useQuery } from '@tanstack/react-query';
import { useOutletId } from './useBillingData';
import { specialNoteService } from '../services/specialNote';

export function useActiveSpecialNotes(enabled = true) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['special-notes-active', outletId],
    queryFn: async () => {
      const res = await specialNoteService.getActive(outletId);
      return res?.data ?? [];
    },
    enabled: Boolean(enabled && outletId),
    staleTime: 60_000,
  });
}
