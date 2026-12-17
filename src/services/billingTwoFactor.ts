import { http } from './api';

export interface BillingTwoFactorSettings {
  pin_configured: boolean;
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
};
