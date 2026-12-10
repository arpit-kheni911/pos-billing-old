import { useQuery } from '@tanstack/react-query';
import { useAppSelector } from '../store/hooks';
import { billingTwoFactorService } from '../services/billingTwoFactor';

export const billingTwoFactorQueryKey = (outletId?: string | null) => [
  'billing-two-factor',
  outletId || '',
];

export function useBillingTwoFactor() {
  const outletId = useAppSelector((state) => state.auth.user?.outletId);
  const settings = useQuery({
    queryKey: billingTwoFactorQueryKey(outletId),
    enabled: Boolean(outletId),
    queryFn: billingTwoFactorService.getSettings,
    staleTime: 15_000,
  });
  return { settings };
}
