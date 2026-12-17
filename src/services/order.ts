import { http } from './api';

const perm = (p: string) => ({ permission: p });
const scopeParams = (outlet_id?: string) => (outlet_id ? { outlet_id } : {});

/** Real table number, or the temporary dine-in name stored on the order. */
export function orderTableName(
  order?: { table?: { table_no?: string | null } | null; temp_table_label?: string | null } | null,
): string {
  return String(order?.table?.table_no || order?.temp_table_label || '').trim();
}

export type OrderType = 'dine_in' | 'delivery' | 'takeaway';
export type OrderStatus = 'draft' | 'saved' | 'printed' | 'paid' | 'cancelled' | 'held';
export type PaymentMethod = 'cash' | 'card' | 'upi' | 'other';

export interface SaveOrderAddon {
  addon_item_id: string;
  quantity?: number;
}

export interface SaveOrderItem {
  order_item_id?: string;
  item_id: string;
  variant_id?: string | null;
  quantity: number;
  notes?: string;
  addons?: SaveOrderAddon[];
}

export interface SaveOrderPayload {
  order_id?: string;
  order_type?: OrderType;
  area_id?: string | null;
  table_id?: string | null;
  /** Dine-in name with no real table. Sent with table_id omitted. */
  temp_table_label?: string | null;
  customer_id?: string | null;
  customer?: {
    name?: string;
    /** Optional when name is provided (backend upserts name-only customers). */
    phone?: string;
    email?: string;
    address?: string;
    gst_no?: string;
  } | null;
  captain_id?: string | null;
  no_of_persons?: number | null;
  discount_type?: 'flat' | 'percentage';
  discount_value?: number;
  discount_reason?: string | null;
  two_factor_pin?: string;
  tax_percent?: number | null;
  /** false = Include GST on bill; true = Exclude GST from grand total (prices include tax). */
  tax_included?: boolean;
  delivery_charge?: number;
  service_charge?: number;
  /** Round-off amount (auto or billing-user override). Persisted on save. */
  round_off?: number;
  notes?: string;
  /** Required when removing or reducing qty on KOT-sent items. */
  cancel_reason?: string;
  /** Append new cart lines onto this existing KOT (no new kot_no, no print). */
  target_kot_id?: string;
  /** Reopen a paid/settled bill for live-order edit (clears payments). */
  reopen_settled?: boolean;
  items: SaveOrderItem[];
}

export interface OrderModifierRecord {
  id: string;
  addon_item_id: string | null;
  name: string;
  price: number;
  quantity: number;
}

export interface OrderItemRecord {
  id: string;
  item_id: string | null;
  name: string;
  short_code: string | null;
  variant_id: string | null;
  variant_name: string | null;
  unit_price: number;
  addons_total: number;
  quantity: number;
  line_total: number;
  status: 'new' | 'sent' | 'cancelled';
  kot_id: string | null;
  notes: string | null;
  modifiers?: OrderModifierRecord[];
}

export interface OrderRecord {
  id: string;
  outlet_id: string;
  order_no: number;
  order_code: string;
  bill_no: number | null;
  bill_code: string | null;
  order_type: OrderType;
  area_id: string | null;
  table_id: string | null;
  temp_table_label?: string | null;
  customer_id: string | null;
  status: OrderStatus;
  no_of_persons: number | null;
  subtotal: number;
  discount_type: 'flat' | 'percentage';
  discount_value: number;
  discount_amount: number;
  discount_reason?: string | null;
  tax_percent: number;
  tax_amount: number;
  tax_included?: boolean;
  delivery_charge: number;
  service_charge?: number;
  round_off: number;
  total: number;
  paid_amount: number;
  waived_off_amount?: number;
  customer_paid_amount?: number;
  change_amount?: number;
  payment_status: 'unpaid' | 'partial' | 'paid';
  notes: string | null;
  /** `guest_qr` when the table ordered from the public dine-in QR site. */
  source?: string | null;
  business_date: string;
  held_at?: string | null;
  hold_label?: string | null;
  item_count?: number;
  created_at?: string;
  updated_at?: string;
  items?: OrderItemRecord[];
  kots?: {
    id: string;
    kot_no: number;
    kot_code: string;
    seq_in_order: number;
    status: string;
    notes?: string | null;
    /** Captain who punched this KOT (may differ from order.captain_id). */
    captain_id?: string | null;
    captain?: { id: string; first_name?: string; last_name?: string; phone?: string } | null;
    items?: {
      id: string;
      order_item_id?: string | null;
      name: string;
      variant_name?: string;
      addons_text?: string;
      quantity: number;
    }[];
  }[];
  payments?: { id: string; method: PaymentMethod; amount: number; reference?: string }[];
  customer?: {
    id: string;
    name?: string;
    phone: string;
    email?: string | null;
    address?: string | null;
  } | null;
  table?: { id: string; table_no: string } | null;
  area?: { id: string; name: string; discount_percent?: number; area_type?: 'dine_in' | 'delivery' | 'takeaway' | 'aggregator' | 'other' } | null;
  captain_id?: string | null;
  captain?: { id: string; first_name?: string; last_name?: string; phone?: string } | null;
  parent_order_id?: string | null;
  split_type?: 'item' | 'person' | null;
  split_index?: number | null;
  split_label?: string | null;
  is_split_parent?: boolean;
  split_status?: 'open' | 'partial' | 'closed' | null;
  display_total?: number;
  split_children_summary?: {
    id: string;
    split_label: string | null;
    split_index: number | null;
    total: number;
    status: OrderStatus;
    payment_status: 'unpaid' | 'partial' | 'paid';
  }[];
  /** Set on pay response when this payment closed the split parent. */
  split_parent_closed?: boolean;
  parent_order?: OrderRecord | null;
  /** Local/relay print job tracking (generate bill / fire KOT). */
  print?: {
    request_id?: string;
    status?: string;
    expires_in_sec?: number;
    message?: string | null;
    stations?: { request_id?: string; print_status?: string }[];
  };
}

/** Row from GET /order/kot/list (Ops → Kot Listing). */
export type KotListingStatus =
  | 'Used in Bill'
  | 'Active'
  | 'Cancelled/Shifted'
  | 'Not Prepared'
  | 'Preparing';

export type KotListRecord = {
  kot_id: string;
  kot_no: number;
  kot_code: string;
  seq_in_order: number;
  kot_status: string;
  kot_notes?: string | null;
  listing_status: KotListingStatus;
  business_date?: string;
  created_at?: string;
  ready_at?: string | null;
  served_at?: string | null;
  order_id: string;
  order_no: number;
  bill_no?: number | null;
  order_type: OrderType;
  order_type_label: string;
  order_status: OrderStatus;
  order_created_at?: string;
  bill_print_at?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  table_no?: string | null;
  item_count: number;
  items: {
    name: string;
    qty: number;
    note?: string | null;
    order_item_id?: string | null;
  }[];
};

export type RevenueLeakageRow = {
  id: string;
  date: string;
  event_at?: string;
  order_id: string;
  order_no: number | string;
  bill_no?: number | null;
  order_code?: string | null;
  order_type: string;
  area_type: string;
  leakage_type: string;
  leakage_label: string;
  description: string;
  original_amount: number;
  adjusted_amount: number;
  leakage_amount: number;
  reason: string;
  user_name: string;
  status: string;
};

export type RevenueLeakageReport = {
  filters: {
    from: string;
    to: string;
    order_type: string;
    leakage_type: string;
    search: string;
  };
  totals: {
    leakage_amount: number;
    affected_bills: number;
    affected_items: number;
  };
  by_type: { key: string; label: string; amount: number; count: number }[];
  rows: RevenueLeakageRow[];
};

export interface SplitBillInput {
  label?: string;
  order_item_ids: string[];
}

export interface SplitOrderPayload {
  split_type: 'item';
  bills: SplitBillInput[];
}

export interface SplitPreviewBill {
  label: string;
  split_index: number;
  order_item_ids: string[];
  item_count: number;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  delivery_charge: number;
  round_off: number;
  total: number;
}

export interface SplitPreviewResult {
  parent_order_id: string;
  split_type: 'item';
  bills: SplitPreviewBill[];
  grand_total: number;
}

export interface OrderSplitsResult {
  parent: OrderRecord;
  children: OrderRecord[];
}

export interface CaptainRecord {
  id: string;
  name: string;
  phone: string | null;
}

export interface CustomerRecord {
  id: string;
  name: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  gst_no: string | null;
  visit_count: number;
}

export type OrderSummaryReport = {
  filters: { from: string; to: string; order_type: string };
  status_rows: {
    key: string;
    label: string;
    gross_amount: number;
    total: number;
    orders: number;
  }[];
  status_total: {
    gross_amount: number;
    total: number;
    orders: number;
  };
  success: {
    orders: number;
    rows: { key: string; label: string; total: number }[];
    total: number;
  };
  cancelled: {
    orders: number;
    rows: { key: string; label: string; total: number }[];
    total: number;
  };
};

export type SalesSummaryRow = {
  id: string;
  order_no: number | string;
  order_code?: string | null;
  bill_no?: number | null;
  date: string;
  payment_type: string;
  order_type: string;
  order_type_raw?: string;
  area_type: string;
  my_amount: number;
  discount: number;
  delivery_charge: number;
  round_off: number;
  additional_charge: number;
  other_deduction: number;
  cut_off: number;
  cgst: number;
  sgst: number;
  waived_off: number;
  total: number;
  paid_amount?: number;
  assign_to: string;
  biller_name: string;
  reason: string;
  tip: number;
  total_with_tip: number;
  status: string;
};

export type SalesSummaryReport = {
  filters: { from: string; to: string; order_type: string; search: string };
  chart: { date: string; total: number }[];
  totals: {
    orders: number;
    my_amount: number;
    discount: number;
    delivery_charge: number;
    round_off: number;
    additional_charge: number;
    other_deduction: number;
    cut_off: number;
    cgst: number;
    sgst: number;
    waived_off: number;
    total: number;
    tip: number;
    total_with_tip: number;
  };
  rows: SalesSummaryRow[];
};

export type ItemSummaryItem = {
  item_id: string | null;
  name: string;
  code: string;
  quantity: number;
  total: number;
};

export type ItemSummaryCategory = {
  category_id: string | null;
  category_name: string;
  quantity: number;
  total: number;
  items: ItemSummaryItem[];
};

export type ItemSummaryReport = {
  filters: { from: string; to: string; order_type: string; search: string };
  totals: {
    quantity: number;
    total: number;
    categories: number;
    items: number;
  };
  categories: ItemSummaryCategory[];
};

export type CategorySummaryRow = {
  category_id: string | null;
  category_name: string;
  orders: number;
  items: number;
  net_amount: number;
  discount: number;
  tax: number;
  total_sales: number;
  percentage: number;
};

export type CategorySummaryReport = {
  filters: { from: string; to: string; order_type: string; search: string };
  totals: {
    orders: number;
    items: number;
    net_amount: number;
    discount: number;
    tax: number;
    total_sales: number;
    percentage: number;
    categories: number;
  };
  categories: CategorySummaryRow[];
  extras: {
    round_off: number;
    delivery_charge: number;
    container_charge: number;
  };
};

export const orderService = {
  save: async (payload: SaveOrderPayload, outlet_id?: string, permission = 'billing-create') => {
    const response = await http.post('/order/save', { data: payload }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  fireKot: async (orderId: string, outlet_id?: string, permission = 'kot-create') => {
    const response = await http.post(`/order/${orderId}/kot`, { data: {} }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  generateBill: async (
    orderId: string,
    outlet_id?: string,
    permission = 'billing-update',
    options?: { electronic?: boolean },
  ) => {
    const response = await http.post(
      `/order/${orderId}/bill`,
      { data: { ...(options?.electronic ? { electronic: true } : {}) } },
      {
        params: scopeParams(outlet_id),
        headers: perm(permission),
      },
    );
    return response.data;
  },

  pay: async (
    orderId: string,
    payments: { method: PaymentMethod; amount: number; reference?: string }[],
    outlet_id?: string,
    permission = 'billing-update',
    options?: {
      requirePrinted?: boolean;
      /** Replace prior payments (settled order edit / update settlement). */
      replaceSettlement?: boolean;
      waived_off_amount?: number;
      customer_paid?: number;
      change_amount?: number;
    },
  ) => {
    const response = await http.post(
      `/order/${orderId}/pay`,
      {
        data: {
          payments,
          ...(options?.requirePrinted ? { settle_require_printed: true } : {}),
          ...(options?.replaceSettlement ? { replace_settlement: true } : {}),
          ...(options?.waived_off_amount != null
            ? { waived_off_amount: options.waived_off_amount }
            : {}),
          ...(options?.customer_paid != null
            ? { customer_paid: options.customer_paid }
            : {}),
          ...(options?.change_amount != null
            ? { change_amount: options.change_amount }
            : {}),
        },
      },
      {
        params: scopeParams(outlet_id),
        headers: perm(permission),
      },
    );
    return response.data;
  },

  updateKotStatus: async (
    kotId: string,
    status: 'preparing' | 'ready' | 'served' | 'cancelled',
    outlet_id?: string,
    permission = 'kot-update',
    reason?: string,
    two_factor_pin?: string,
  ) => {
    const response = await http.post(
      `/order/kot/${kotId}/status`,
      {
        data: {
          status,
          ...(status === 'cancelled' && reason ? { reason, two_factor_pin } : {}),
        },
      },
      {
        params: scopeParams(outlet_id),
        headers: perm(permission),
      },
    );
    return response.data;
  },

  captains: async (outlet_id?: string, permission = 'captains-list') => {
    const response = await http.get('/order/captains', {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  assignCaptain: async (
    orderId: string,
    captainId: string | null,
    outlet_id?: string,
    permission = 'billing-update',
  ) => {
    const response = await http.post(`/order/${orderId}/assign-captain`, { data: { captain_id: captainId } }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  cancel: async (
    orderId: string,
    reason?: string,
    outlet_id?: string,
    permission = 'billing-delete',
    two_factor_pin?: string,
  ) => {
    const response = await http.post(`/order/${orderId}/cancel`, {
      data: { reason, two_factor_pin },
    }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  /** Move whole running order or selected items to another table (blank or merge). */
  transfer: async (
    orderId: string,
    payload: { target_table_id: string; order_item_ids?: string[] },
    outlet_id?: string,
    permission = 'billing-update',
  ) => {
    const response = await http.post(`/order/${orderId}/transfer`, { data: payload }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  details: async (orderId: string, outlet_id?: string, permission = 'billing-view') => {
    const response = await http.get(`/order/details/${orderId}`, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  live: async (outlet_id?: string, permission = 'live-orders-list') => {
    const response = await http.get('/order/live', {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  /** Outlet-wide KOT listing (Ops → Kot Listing). */
  kotList: async (
    params: {
      search?: string;
      kot_no?: number | string;
      order_no?: number | string;
      listing_status?: string;
      status?: string;
      business_date?: string;
      order_type?: string;
      limit?: number;
      offset?: number;
    } = {},
    outlet_id?: string,
    permission = 'kot-list',
  ) => {
    const response = await http.get('/order/kot/list', {
      params: {
        ...scopeParams(outlet_id),
        limit: 100,
        offset: 0,
        ...params,
      },
      headers: perm(permission),
    });
    return response.data as {
      data?: {
        kots?: KotListRecord[];
        status_counts?: Record<string, number>;
      };
      total?: number;
    };
  },

  list: async (
    params: {
      status?: string;
      business_date?: string;
      table_id?: string;
      order_type?: string;
      limit?: number;
      offset?: number;
      from_date?: string;
      to_date?: string;
      order_no?: string;
      bill_no?: string;
      customer_name?: string;
      customer_mobile?: string;
      amount_op?: string;
      amount_val?: string | number;
    },
    outlet_id?: string,
    permission = 'billing-list',
  ) => {
    const response = await http.get('/order/list', {
      params: { ...scopeParams(outlet_id), limit: 50, offset: 0, ...params },
      headers: perm(permission),
    });
    return response.data;
  },

  summaryReport: async (
    params: { from: string; to: string; order_type?: string },
    outlet_id?: string,
    permission = 'billing-list',
  ) => {
    const response = await http.get('/order/report/order-summary', {
      params: { ...scopeParams(outlet_id), ...params },
      headers: perm(permission),
    });
    return response.data;
  },

  salesSummaryReport: async (
    params: { from: string; to: string; order_type?: string; search?: string },
    outlet_id?: string,
    permission = 'billing-list',
  ) => {
    const response = await http.get('/order/report/sales-summary', {
      params: { ...scopeParams(outlet_id), ...params },
      headers: perm(permission),
    });
    return response.data;
  },

  itemSummaryReport: async (
    params: { from: string; to: string; order_type?: string; search?: string },
    outlet_id?: string,
    permission = 'billing-list',
  ) => {
    const response = await http.get('/order/report/item-summary', {
      params: { ...scopeParams(outlet_id), ...params },
      headers: perm(permission),
    });
    return response.data;
  },

  categorySummaryReport: async (
    params: { from: string; to: string; order_type?: string; search?: string },
    outlet_id?: string,
    permission = 'billing-list',
  ) => {
    const response = await http.get('/order/report/category-summary', {
      params: { ...scopeParams(outlet_id), ...params },
      headers: perm(permission),
    });
    return response.data;
  },

  revenueLeakageReport: async (
    params: {
      from: string;
      to: string;
      order_type?: string;
      leakage_type?: string;
      search?: string;
    },
    outlet_id?: string,
    permission = 'billing-list',
  ) => {
    const response = await http.get('/order/report/revenue-leakage', {
      params: { ...scopeParams(outlet_id), ...params },
      headers: perm(permission),
    });
    return response.data;
  },

  customerSearch: async (q: string, outlet_id?: string, permission = 'billing-view') => {
    const response = await http.get('/order/customer/search', {
      params: { ...scopeParams(outlet_id), q },
      headers: perm(permission),
    });
    return response.data;
  },

  customerUpsert: async (
    data: { name?: string; phone: string; email?: string; address?: string; gst_no?: string },
    outlet_id?: string,
    permission = 'billing-create',
  ) => {
    const response = await http.post('/order/customer/upsert', { data }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  previewSplit: async (orderId: string, payload: SplitOrderPayload, outlet_id?: string, permission = 'billing-update') => {
    const response = await http.post(`/order/${orderId}/split/preview`, { data: payload }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  confirmSplit: async (orderId: string, payload: SplitOrderPayload, outlet_id?: string, permission = 'billing-update') => {
    const response = await http.post(`/order/${orderId}/split`, { data: payload }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  getSplits: async (orderId: string, outlet_id?: string, permission = 'billing-view') => {
    const response = await http.get(`/order/${orderId}/splits`, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  held: async (outlet_id?: string, permission = 'billing-list') => {
    const response = await http.get('/order/held', {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  hold: async (orderId: string, hold_label?: string, outlet_id?: string, permission = 'billing-update') => {
    const response = await http.post(`/order/${orderId}/hold`, { data: { hold_label } }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  resume: async (orderId: string, table_id?: string | null, outlet_id?: string, permission = 'billing-update') => {
    const response = await http.post(`/order/${orderId}/resume`, { data: { table_id } }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },
};
