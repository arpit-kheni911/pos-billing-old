import { itemService, type CreateItemPayload } from '../services/item';
import type { MenuKind, MenuRecord } from '../services/menu';

/** Menus that receive a copy of items created from the billing station. */
export const BILLING_CREATE_MENU_KINDS: MenuKind[] = [
  'base',
  'dine_in',
  'online',
  'delivery',
  'parcel',
];

/** Offline / billing station menu — the only copy created as active. */
export const OFFLINE_MENU_KIND: MenuKind = 'dine_in';

export type BillingItemFormInput = {
  outletId: string;
  categoryId: string;
  name: string;
  shortCode: string;
  shortCode2?: string;
  price: number;
  description?: string;
  dietary?: string | null;
  taxCodes: string[];
  orderTypes: string[];
  menus: MenuRecord[];
};

function isOfflineMenu(menu: MenuRecord) {
  return menu.menu_kind === OFFLINE_MENU_KIND;
}

function mapOrderFlags(orderTypes: string[]) {
  const normalized = orderTypes.map((t) => t.toLowerCase());
  return {
    expose_online: normalized.some(
      (t) => t.includes('online') || t.includes('delivery'),
    ),
    expose_kiosk: normalized.some(
      (t) => t.includes('dine') || t.includes('kiosk'),
    ),
  };
}

/**
 * Create the item on every relevant outlet menu (base, dine-in/offline,
 * online, delivery/home delivery, parcel).
 *
 * Status mapping (Item On/Off admin):
 * - Offline → On via default area stock (no off rows)
 * - DineIn QR → Off (`is_available: false` on dine_in; billing ignores this flag)
 * - Online / other menus → Off (`is_available: false`) + inactive (`is_active: false`)
 */
export async function createBillingItemAcrossMenus(input: BillingItemFormInput) {
  const targetMenus = input.menus.filter((menu) =>
    BILLING_CREATE_MENU_KINDS.includes(menu.menu_kind),
  );

  if (!targetMenus.length) {
    throw new Error('No menus available to create this item on');
  }

  // Prefer creating the offline copy first so billing can use it immediately.
  const ordered = [...targetMenus].sort((a, b) => {
    if (isOfflineMenu(a)) return -1;
    if (isOfflineMenu(b)) return 1;
    return (a.sequence ?? 0) - (b.sequence ?? 0);
  });

  const { expose_online, expose_kiosk } = mapOrderFlags(input.orderTypes);
  const results: { menu: MenuRecord; itemId?: string; error?: string }[] = [];

  for (const menu of ordered) {
    const offline = isOfflineMenu(menu);
    const payload: CreateItemPayload = {
      outlet_id: input.outletId,
      menu_id: menu.id,
      category_id: input.categoryId,
      name: input.name.trim(),
      short_code: input.shortCode.trim() || null,
      // Backend has no short_code_2; keep online display name aligned with item name.
      online_display_name: input.name.trim() || null,
      price: input.price,
      description: input.description?.trim() || null,
      sequence: 0,
      // Off everywhere for Online / DineIn QR. Offline On/Off uses area stock
      // (defaults to On when no stock rows), and dine-in billing ignores this flag.
      is_available: false,
      // Only the offline (dine_in) copy is active for billing / listing.
      is_active: offline,
      expose_online,
      expose_kiosk,
      has_variation: false,
      has_addon: false,
      is_combo: false,
      is_favourite: false,
      dietary: input.dietary || null,
      tax_codes: input.taxCodes,
    };

    try {
      const res = await itemService.create(payload);
      const itemId = (res?.data as { id?: string } | undefined)?.id;
      results.push({ menu, itemId });
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      results.push({
        menu,
        error: e.response?.data?.message || e.message || 'Failed to create',
      });
    }
  }

  const offline = results.find((r) => isOfflineMenu(r.menu) && r.itemId);
  const created = results.filter((r) => r.itemId);
  const failed = results.filter((r) => r.error);

  if (!created.length) {
    throw new Error(failed[0]?.error || 'Failed to create item');
  }

  return {
    offlineItemId: offline?.itemId,
    createdCount: created.length,
    failedCount: failed.length,
    results,
  };
}
