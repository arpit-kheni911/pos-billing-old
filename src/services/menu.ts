import { http } from './api';

const perm = (p: string) => ({ permission: p });

export type MenuKind = 'base' | 'delivery' | 'parcel' | 'custom' | 'dine_in' | 'online';

export type MenuRecord = {
  id: string;
  outlet_id: string;
  name: string;
  code: string;
  menu_kind: MenuKind;
  is_system: boolean;
  is_active: boolean;
  sequence: number;
  outlet_name?: string;
  outlet_code?: string;
};

export type EnsureDineInResponse = {
  menu: MenuRecord;
  created: boolean;
  sync: unknown;
};

const scopeParams = (outlet_id?: string) => (outlet_id ? { outlet_id } : {});

export const menuService = {
  /**
   * Ensure the outlet has a dine-in menu for the billing station.
   * Creates it (copied from Base) on first call; idempotent afterwards.
   */
  ensureDineIn: async (outlet_id?: string, permission = 'menu-management-update') => {
    const response = await http.post(
      '/menu/dine-in/ensure',
      { data: {} },
      { params: scopeParams(outlet_id), headers: perm(permission) },
    );
    return response.data;
  },

  getList: async (outlet_id?: string, permission = 'menu-management-list') => {
    const response = await http.get('/menu/list', {
      params: { ...scopeParams(outlet_id), limit: 100, offset: 0 },
      headers: perm(permission),
    });
    return response.data;
  },
};
