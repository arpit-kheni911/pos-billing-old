import { http } from './api';

export interface BillingTwoFactorSettings {
  enabled: boolean;
  pin_configured: boolean;
  can_manage: boolean;
  has_permission?: boolean;
}

function unwrap<T>(response: { data?: { data?: T } | T }): T {
  const body = response.data;
  if (body && typeof body === 'object' && 'data' in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

export const billingTwoFactorService = {
  getSettings: async (): Promise<BillingTwoFactorSettings> => {
    const response = await http.get('/auth/billing-two-factor');
    return unwrap<BillingTwoFactorSettings>(response);
  },
  setEnabled: async (enabled: boolean): Promise<BillingTwoFactorSettings> => {
    const response = await http.put('/auth/billing-two-factor', { data: { enabled } });
    return unwrap<BillingTwoFactorSettings>(response);
  },
};
