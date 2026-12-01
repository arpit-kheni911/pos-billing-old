import { http } from './api';

const perm = (p: string) => ({ permission: p });

export type MasterListParams = {
  pageIndex?: number;
  pageSize?: number;
  search?: string;
  outlet_id?: string;
};

export type ValueType = 'percentage' | 'value';

export type MasterItem = {
  id: string;
  name: string;
  code: string;
  slug?: string;
  description?: string;
  likeKeyword?: string;
  image?: string;
  isDefault?: boolean;
  isActive: boolean;
  sequence: number;
  groupName?: string;
  parentId?: string | null;
  percentage?: number;
  value_type?: ValueType | null;
  valueType?: ValueType | null;
  values?: string | null;
  display_value?: string;
  parentCode?: string | null;
  outletId?: string | null;
  outlet_name?: string | null;
  submaster_count?: number;
};

export const masterService = {
  getMastersList: async (params: MasterListParams, permission = 'master-list') => {
    const response = await http.get('/master/list', {
      params,
      headers: perm(permission),
    });
    return response.data;
  },

  getSubMastersList: async (
    masterCode: string,
    params: MasterListParams,
    permission = 'master-list',
  ) => {
    const response = await http.get(`/master/submaster/list/${masterCode}`, {
      params,
      headers: perm(permission),
    });
    return response.data;
  },
};
