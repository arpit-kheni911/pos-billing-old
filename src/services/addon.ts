import { http } from './api';

const perm = (p: string) => ({ permission: p });

export interface AddonItemOption {
  id: string;
  name: string;
  online_display_name?: string;
  price: number;
  sequence: number;
}

export interface AddonGroupForItem {
  mapping_id: string;
  addon_group_id: string;
  group_name: string;
  department_name?: string;
  min_select: number;
  max_select: number;
  is_required: boolean;
  sequence: number;
  items: AddonItemOption[];
}

export const addonService = {
  getByItem: async (itemId: string, outlet_id?: string, permission = 'addons-list') => {
    const response = await http.get(`/menu/addon-group/by-item/${itemId}`, {
      params: outlet_id ? { outlet_id } : {},
      headers: perm(permission),
    });
    return response.data;
  },
};
