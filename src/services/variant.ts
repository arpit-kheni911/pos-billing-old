import { http } from './api';

const perm = (p: string) => ({ permission: p });

export type ItemVariantMapping = {
  id: string;
  item_id: string;
  variant_id: string;
  variant_name: string;
  variant_online_display_name?: string;
  variant_department_name?: string;
  variant_is_active: boolean;
  price_override: number;
  is_default: boolean;
  sequence: number;
};

export const variantService = {
  getByItem: async (
    itemId: string,
    outlet_id?: string,
    permission = 'varients-list',
  ) => {
    const response = await http.get(`/menu/variant/by-item/${itemId}`, {
      params: outlet_id ? { outlet_id } : {},
      headers: perm(permission),
    });
    return response.data;
  },
};
