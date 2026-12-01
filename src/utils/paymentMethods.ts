import { Banknote, CreditCard, Smartphone, Wallet } from 'lucide-react';
import type { MasterItem } from '../services/masters';
import type { PaymentMethod } from '../services/order';

export const PAYMENT_TYPE_MASTER_CODE = 'PAYMENT_TYPE';

export type PaymentOption = {
  id: string;
  code: string;
  name: string;
  method: PaymentMethod;
};

export function mapCodeToPaymentMethod(code: string): PaymentMethod {
  const key = code.trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (key.includes('cash') || key === 'cod') return 'cash';
  if (key.includes('card') || key.includes('credit') || key.includes('debit')) return 'card';
  if (key.includes('upi') || key.includes('qr') || key.includes('gpay') || key.includes('phonepe')) {
    return 'upi';
  }
  return 'other';
}

export function paymentIcon(method: PaymentMethod) {
  switch (method) {
    case 'cash':
      return Wallet;
    case 'card':
      return CreditCard;
    case 'upi':
      return Smartphone;
    default:
      return Banknote;
  }
}

function isMasterActive(item: MasterItem & { is_active?: boolean }) {
  if (typeof item.isActive === 'boolean') return item.isActive;
  if (typeof item.is_active === 'boolean') return item.is_active;
  return true;
}

export function toPaymentOption(item: MasterItem): PaymentOption {
  const code = item.code || item.slug || item.id;
  return {
    id: item.id,
    code,
    name: item.name || code,
    method: mapCodeToPaymentMethod(code),
  };
}

export function paymentOptionsFromMasters(masters: MasterItem[]): PaymentOption[] {
  return masters
    .filter(isMasterActive)
    .slice()
    .sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
    .map(toPaymentOption);
}
