import { http } from './api';

const perm = (p: string) => ({ permission: p });
const scopeParams = (outlet_id?: string) => (outlet_id ? { outlet_id } : {});

export type SpecialNoteActive = {
  id: string;
  name: string;
  sort_order?: number;
};

export const specialNoteService = {
  /** Available notes for item-note picker (billing / captain). */
  getActive: async (outlet_id?: string, permission = 'special-notes-list') => {
    const response = await http.get('/special-note/active', {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data as { data?: SpecialNoteActive[] };
  },
};
