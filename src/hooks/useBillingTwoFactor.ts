import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppSelector } from '../store/hooks';
import {
  billingTwoFactorService,
  type BillingTwoFactorSettings,
} from '../services/billingTwoFactor';

export const billingTwoFactorQueryKey = (outletId?: string | null) => [
  'billing-two-factor',
  outletId || '',
];

export function useBillingTwoFactor() {
  const outletId = useAppSelector((state) => state.auth.user?.outletId);
  const queryClient = useQueryClient();
  const settings = useQuery({
    queryKey: billingTwoFactorQueryKey(outletId),
    enabled: Boolean(outletId),
    queryFn: billingTwoFactorService.getSettings,
    staleTime: 15_000,
  });
  const toggle = useMutation({
    mutationFn: billingTwoFactorService.setEnabled,
    onSuccess: (value: BillingTwoFactorSettings) => {
      queryClient.setQueryData(billingTwoFactorQueryKey(outletId), value);
    },
  });

  return { settings, toggle };
}
