import { http } from './api';

const perm = (p: string) => ({ permission: p });

export type ItemAreaStock = {
  area_id: string;
  is_available: boolean;
  price?: number;
};

export type ItemRecord = {
  id: string;
  outlet_id: string;
  menu_id?: string;
  category_id: string;
  category_name?: string;
  name: string;
  short_code?: string;
  online_display_name?: string;
  price: number;
  description?: string;
  image?: string;
  sequence: number;
  rank: number;
  is_available: boolean;
  is_active: boolean;
  expose_online: boolean;
  has_variation: boolean;
  has_addon: boolean;
  is_combo: boolean;
  is_favourite: boolean;
  expose_kiosk: boolean;
  dietary?: string | null;
  gst_type?: string | null;
  tax_codes?: string[];
  tax_ids?: string[];
  area_ids?: string[];
  area_stocks?: ItemAreaStock[];
  area_is_available?: boolean;
};

export type CreateItemPayload = {
  outlet_id?: string;
  menu_id?: string;
  category_id: string;
  name: string;
  short_code?: string | null;
  online_display_name?: string | null;
  price?: number;
  description?: string | null;
  sequence?: number;
  rank?: number;
  is_available?: boolean;
  is_active?: boolean;
  expose_online?: boolean;
  has_variation?: boolean;
  has_addon?: boolean;
  is_combo?: boolean;
  is_favourite?: boolean;
  expose_kiosk?: boolean;
  dietary?: string | null;
  gst_type?: string | null;
  create_self_recipe?: boolean;
  tax_codes?: string[];
  tax_ids?: string[];
  area_ids?: string[];
};

export type ItemListParams = {
  outlet_id?: string;
  menu_id?: string;
  category_id?: string;
  search?: string;
  is_available?: boolean;
  is_active?: boolean;
  area_id?: string;
  rank_wise?: boolean;
  limit?: number;
  offset?: number;
};

export type BulkUpdateItemEntry = {
  id: string;
  is_available?: boolean;
  is_active?: boolean;
  is_favourite?: boolean;
  name?: string;
  price?: number;
  sequence?: number;
  rank?: number;
};

export type AreaStockUpdateEntry = {
  id: string;
  is_available: boolean;
};

export type UiAreaStock = {
  areaId: string;
  isAvailable: boolean;
};

const scopeParams = (outlet_id?: string, menu_id?: string) => ({
  ...(outlet_id ? { outlet_id } : {}),
  ...(menu_id ? { menu_id } : {}),
});

export const itemService = {
  getList: async (params: ItemListParams, permission = 'items-list') => {
    const response = await http.get('/menu/item/list', {
      params,
      headers: perm(permission),
    });
    return response.data;
  },

  create: async (data: CreateItemPayload, permission = 'items-create') => {
    const response = await http.post(
      '/menu/item/create',
      { data },
      {
        params: scopeParams(data.outlet_id, data.menu_id),
        headers: perm(permission),
      },
    );
    return response.data;
  },

  getDetails: async (
    id: string,
    outlet_id?: string,
    menu_id?: string,
    permission = 'items-view',
  ) => {
    const response = await http.get(`/menu/item/details/${id}`, {
      params: scopeParams(outlet_id, menu_id),
      headers: perm(permission),
    });
    return response.data;
  },

  update: async (
    id: string,
    data: Partial<CreateItemPayload>,
    outlet_id?: string,
    menu_id?: string,
    permission = 'items-update',
  ) => {
    const response = await http.put(
      `/menu/item/update/${id}`,
      { data },
      { params: scopeParams(outlet_id, menu_id), headers: perm(permission) },
    );
    return response.data;
  },

  bulkUpdate: async (
    items: BulkUpdateItemEntry[],
    outlet_id?: string,
    menu_id?: string,
    permission = 'items-update',
  ) => {
    const response = await http.put(
      '/menu/item/bulk-update',
      { data: { items } },
      { params: scopeParams(outlet_id, menu_id), headers: perm(permission) },
    );
    return response.data;
  },

  /** Offline / dine-in area-wise stock On/Off */
  bulkUpdateAreaStock: async (
    payload: {
      outlet_id?: string;
      menu_id?: string;
      area_id?: string | null;
      items: AreaStockUpdateEntry[];
    },
    permission = 'items-update',
  ) => {
    const response = await http.put(
      '/menu/item/area-stock/bulk-update',
      {
        data: {
          area_id: payload.area_id || 'all',
          items: payload.items,
        },
      },
      {
        params: scopeParams(payload.outlet_id, payload.menu_id),
        headers: perm(permission),
      },
    );
    return response.data;
  },
};

export function mapItemAreaStocks(record: ItemRecord): UiAreaStock[] {
  return (record.area_stocks || []).map((s) => ({
    areaId: s.area_id,
    isAvailable: Boolean(s.is_available),
  }));
}

/** Resolve On/Off for a specific area (missing stock row = On). */
export function resolveAreaAvailability(
  areaStocks: UiAreaStock[] | undefined,
  areaId: string | null | undefined,
  allAreaIds: string[] = [],
): 'on' | 'off' | 'partial' {
  if (!areaId || areaId === 'all') {
    if (!allAreaIds.length) return 'on';
    const flags = allAreaIds.map((id) => {
      const row = areaStocks?.find((s) => s.areaId === id);
      return row ? row.isAvailable : true;
    });
    if (flags.every(Boolean)) return 'on';
    if (flags.every((f) => !f)) return 'off';
    return 'partial';
  }

  const row = areaStocks?.find((s) => s.areaId === areaId);
  return row && !row.isAvailable ? 'off' : 'on';
}
