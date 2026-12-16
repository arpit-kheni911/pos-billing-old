import { http } from './api';

const perm = (p: string) => ({ permission: p });

/** Area type codes come from AREA_TYPE master (fallback codes still valid). */
export type AreaType = string;

export type TableAreaRecord = {
  id: string;
  outlet_id: string;
  name: string;
  discount_percent?: number;
  area_type: AreaType;
  sequence: number;
  is_active: boolean;
  table_count?: number;
};

export type CreateTableAreaPayload = {
  outlet_id: string;
  name: string;
  discount_percent?: number;
  area_type?: AreaType;
  sequence?: number;
  is_active?: boolean;
};

export type UpdateTableAreaPayload = Partial<
  Pick<CreateTableAreaPayload, 'name' | 'discount_percent' | 'area_type' | 'sequence' | 'is_active'>
>;

export type TableAreaDropdown = {
  id: string;
  name: string;
  discount_percent?: number;
  is_active: boolean;
};

export type OutletTableRecord = {
  id: string;
  outlet_id: string;
  area_id?: string | null;
  table_no: string;
  capacity?: number | null;
  extra_info?: string | null;
  sequence: number;
  is_active: boolean;
  area_name?: string;
  area_discount_percent?: number;
};

export type TableListParams = {
  outlet_id?: string;
  area_id?: string;
  is_active?: boolean;
  limit?: number;
  offset?: number;
};

export type CreateOutletTablePayload = {
  outlet_id: string;
  table_no: string;
  area_id?: string | null;
  capacity?: number | null;
  extra_info?: string | null;
  sequence?: number;
  is_active?: boolean;
};

export type UpdateOutletTablePayload = Partial<
  Pick<
    CreateOutletTablePayload,
    'table_no' | 'area_id' | 'capacity' | 'extra_info' | 'sequence' | 'is_active'
  >
>;

const scopeParams = (outlet_id?: string) => (outlet_id ? { outlet_id } : {});

export const tableAreaService = {
  getList: async (outlet_id?: string, permission = 'tables-list') => {
    const response = await http.get('/table/area/list', {
      params: { ...(outlet_id ? { outlet_id } : {}), limit: 100, offset: 0 },
      headers: perm(permission),
    });
    return response.data;
  },

  getDropdown: async (outlet_id?: string, permission = 'tables-list') => {
    const response = await http.get('/table/area/dropdown', {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  getDetails: async (id: string, outlet_id?: string, permission = 'tables-view') => {
    const response = await http.get(`/table/area/details/${id}`, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  create: async (data: CreateTableAreaPayload, permission = 'tables-create') => {
    const response = await http.post('/table/area/create', { data }, { headers: perm(permission) });
    return response.data;
  },

  update: async (
    id: string,
    data: UpdateTableAreaPayload,
    outlet_id?: string,
    permission = 'tables-update',
  ) => {
    const response = await http.put(
      `/table/area/update/${id}`,
      { data },
      { params: scopeParams(outlet_id), headers: perm(permission) },
    );
    return response.data;
  },
};

export const tableService = {
  getList: async (params: TableListParams, permission = 'tables-list') => {
    const response = await http.get('/table/list', {
      params: { limit: 500, offset: 0, ...params },
      headers: perm(permission),
    });
    return response.data;
  },

  getDetails: async (id: string, outlet_id?: string, permission = 'tables-view') => {
    const response = await http.get(`/table/details/${id}`, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  create: async (data: CreateOutletTablePayload, permission = 'tables-create') => {
    const response = await http.post('/table/create', { data }, { headers: perm(permission) });
    return response.data;
  },

  update: async (
    id: string,
    data: UpdateOutletTablePayload,
    outlet_id?: string,
    permission = 'tables-update',
  ) => {
    const response = await http.put(
      `/table/update/${id}`,
      { data },
      { params: scopeParams(outlet_id), headers: perm(permission) },
    );
    return response.data;
  },
};
