import type { CustomerDraft } from '../components/items/CustomerDetails';

/** Extended customer fields the billing customer API does not return yet. */
export type CustomerProfileExtras = Pick<
  CustomerDraft,
  | 'dob'
  | 'anniversary'
  | 'allergens'
  | 'cookingPreference'
  | 'doNotSendUpdate'
  | 'markAsFavorite'
  | 'tags'
  | 'remark'
>;

const STORAGE_PREFIX = 'pos-customer-profile:';

function profileKey(outletId: string | undefined, phone: string) {
  const normalized = phone.replace(/\D/g, '');
  if (!normalized) return null;
  return `${STORAGE_PREFIX}${outletId || 'default'}:${normalized}`;
}

export function loadCustomerProfileExtras(
  outletId: string | undefined,
  phone: string,
): Partial<CustomerProfileExtras> {
  const key = profileKey(outletId, phone);
  if (!key) return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<CustomerProfileExtras>;
    return {
      dob: typeof parsed.dob === 'string' ? parsed.dob : '',
      anniversary: typeof parsed.anniversary === 'string' ? parsed.anniversary : '',
      allergens: Array.isArray(parsed.allergens) ? parsed.allergens.filter((a) => typeof a === 'string') : [],
      cookingPreference:
        typeof parsed.cookingPreference === 'string' ? parsed.cookingPreference : '',
      doNotSendUpdate: Boolean(parsed.doNotSendUpdate),
      markAsFavorite: Boolean(parsed.markAsFavorite),
      tags: typeof parsed.tags === 'string' ? parsed.tags : '',
      remark: typeof parsed.remark === 'string' ? parsed.remark : '',
    };
  } catch {
    return {};
  }
}

export function saveCustomerProfileExtras(
  outletId: string | undefined,
  phone: string,
  extras: CustomerProfileExtras,
) {
  const key = profileKey(outletId, phone);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(extras));
  } catch {
    // ignore quota / private mode
  }
}

export function clearCustomerProfileExtras(outletId: string | undefined, phone: string) {
  const key = profileKey(outletId, phone);
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function extrasFromDraft(draft: Pick<CustomerDraft, keyof CustomerProfileExtras>): CustomerProfileExtras {
  return {
    dob: draft.dob || '',
    anniversary: draft.anniversary || '',
    allergens: draft.allergens || [],
    cookingPreference: draft.cookingPreference || '',
    doNotSendUpdate: Boolean(draft.doNotSendUpdate),
    markAsFavorite: Boolean(draft.markAsFavorite),
    tags: draft.tags || '',
    remark: draft.remark || '',
  };
}
