import { http } from './api';

const perm = (p: string) => ({ permission: p });

export type CategorySidebarItem = {
  id: string;
  name: string;
  online_display_name?: string;
  sequence: number;
  rank?: number;
  is_active: boolean;
  item_count: number;
};

export type CategorySidebarParams = {
  outlet_id?: string;
  menu_id?: string;
  hide_empty?: boolean;
  only_available?: boolean;
  /** When set, item counts ignore rows turned off for this area (Offline tab). */
  area_id?: string;
  rank_wise?: boolean;
};

export type CategoryListParams = {
  outlet_id?: string;
  menu_id?: string;
  search?: string;
  is_active?: boolean;
  limit?: number;
  offset?: number;
};

export const categoryService = {
  getSidebar: async (params: CategorySidebarParams, permission = 'categories-list') => {
    const response = await http.get('/menu/category/sidebar', {
      params,
      headers: perm(permission),
    });
    return response.data;
  },

  getList: async (params: CategoryListParams, permission = 'categories-list') => {
    const response = await http.get('/menu/category/list', {
      params,
      headers: perm(permission),
    });
    return response.data;
  },

  bulkUpdate: async (
    categories: { id: string; sequence: number }[],
    outlet_id?: string,
    menu_id?: string,
    permission = 'categories-update',
  ) => {
    const response = await http.put(
      '/menu/category/bulk-update',
      { data: { categories } },
      {
        params: {
          ...(outlet_id ? { outlet_id } : {}),
          ...(menu_id ? { menu_id } : {}),
        },
        headers: perm(permission),
      },
    );
    return response.data;
  },
};
