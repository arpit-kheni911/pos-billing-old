import { http } from './api';

const perm = (p: string) => ({ permission: p });
const scopeParams = (outlet_id?: string) => (outlet_id ? { outlet_id } : {});

export type PrinterType = 'kot' | 'bill' | 'both' | 'kot-pickup' | 'pickup-bill';
export type PrinterConnectionType = 'browser' | 'network' | 'usb' | 'bluetooth';
export type PrinterHardwareKind = 'general' | 'dot_matrix_roll';

export interface PrinterCategory {
  id: string;
  name: string;
}

export interface PrinterItem {
  id: string;
  name: string;
  short_code?: string | null;
  category_id: string;
}

/** Outlet billing-station device used for bill-printer assignment. */
export interface BillingStation {
  id: string;
  name: string;
  code?: string | null;
  username: string;
  device_type?: string;
  is_active?: boolean;
  online?: boolean;
  outlet_id?: string;
}

export type PrinterLinkKind = 'network' | 'wifi' | 'usb' | 'bluetooth' | 'local';

export interface SystemPrinterDevice {
  id: string;
  name: string;
  kind: PrinterLinkKind;
  connection_type: PrinterConnectionType;
  host?: string;
  port?: number;
  queue?: string;
  uri?: string;
  protocol?: string;
  detail?: string;
  label: string;
  source?: 'system' | 'network-scan';
}

export interface DiscoveredNetworkPrinter extends SystemPrinterDevice {
  open_ports?: number[];
}

export interface PrinterDiscoveryResult {
  networks: string[];
  devices: SystemPrinterDevice[];
  warning?: string;
}

export interface PrinterPrintSettings {
  header_text?: string;
  footer_text?: string;
  restaurant_name?: string;
  customer_message?: string;
  font_family?: string;
  main_width?: number;
  paper_size?: '58mm' | '80mm' | 'A4';
  restaurant_font_size?: number;
  header_footer_font_size?: number;
  item_font_size?: number;
  total_font_size?: number;
  addon_font_size?: number;
  quantity_decimals?: number;
  date_format?: string;
  time_format?: '12h' | '24h';
  margin_top?: number;
  margin_right?: number;
  margin_bottom?: number;
  margin_left?: number;
  [key: string]: string | number | boolean | undefined;
}

export interface PrinterConnectionConfig {
  host?: string;
  port?: number | null;
  device_name?: string;
  device_id?: string;
  queue?: string;
  uri?: string;
  kind?: PrinterLinkKind;
  protocol?: string;
  paper_width?: 58 | 80;
}

export interface PrinterRecord {
  id: string;
  outlet_id: string;
  name: string;
  printer_type: PrinterType;
  connection_type: PrinterConnectionType;
  connection_config: PrinterConnectionConfig;
  hardware_kind: PrinterHardwareKind;
  direct_print: boolean;
  print_settings: PrinterPrintSettings;
  is_active: boolean;
  is_default_kot: boolean;
  is_default_bill: boolean;
  is_default_kot_pickup?: boolean;
  is_default_pickup_bill?: boolean;
  ask_before_print: boolean;
  sort_order: number;
  categories?: PrinterCategory[];
  items?: PrinterItem[];
  stations?: BillingStation[];
}

export interface SavePrinterPayload {
  name: string;
  printer_type: PrinterType;
  connection_type: PrinterConnectionType;
  connection_config: PrinterConnectionConfig;
  hardware_kind: PrinterHardwareKind;
  direct_print: boolean;
  print_settings: PrinterPrintSettings;
  is_active: boolean;
  is_default_kot: boolean;
  is_default_bill: boolean;
  is_default_kot_pickup: boolean;
  is_default_pickup_bill: boolean;
  ask_before_print: boolean;
  sort_order: number;
  category_ids: string[];
  item_ids: string[];
  station_device_ids: string[];
}

export interface PrinterDefaults {
  kot: PrinterRecord | null;
  bill: PrinterRecord | null;
  kot_pickup?: PrinterRecord | null;
  pickup_bill?: PrinterRecord | null;
}

export interface KotPrinterGroup {
  printer: PrinterRecord;
  order_item_ids: string[];
}

export const printerService = {
  list: async (outlet_id?: string, permission = 'billing-list') => {
    const response = await http.get('/printer/list', {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  create: async (data: SavePrinterPayload, outlet_id?: string, permission = 'billing-update') => {
    const response = await http.post('/printer/create', { data }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  update: async (id: string, data: SavePrinterPayload, outlet_id?: string, permission = 'billing-update') => {
    const response = await http.put(`/printer/update/${id}`, { data }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  remove: async (id: string, outlet_id?: string, permission = 'billing-update') => {
    const response = await http.delete(`/printer/delete/${id}`, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  defaults: async (outlet_id?: string, permission = 'billing-view') => {
    const response = await http.get('/printer/defaults', {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  stations: async (outlet_id?: string, permission = 'billing-view') => {
    const response = await http.get('/printer/stations', {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  discover: async (outlet_id?: string, permission = 'billing-view') => {
    const response = await http.get('/printer/discover', {
      params: scopeParams(outlet_id),
      headers: perm(permission),
      timeout: 15_000,
    });
    return response.data;
  },

  resolveKot: async (
    order_item_ids: string[],
    fallback_printer_id?: string | null,
    outlet_id?: string,
    permission = 'billing-view',
  ) => {
    const response = await http.post('/printer/resolve-kot', {
      data: { order_item_ids, fallback_printer_id },
    }, {
      params: scopeParams(outlet_id),
      headers: perm(permission),
    });
    return response.data;
  },

  /** Relay KOT print to other linked billing stations (station-priority failover). */
  relayKot: async (
    data: {
      order_id: string;
      kot_id: string;
      order_item_ids?: string[];
      exclude_device_ids?: string[];
      strategy?: 'fanout' | 'priority';
      duplicate?: boolean;
    },
    outlet_id?: string,
    permission = 'billing-update',
  ) => {
    const response = await http.post(
      '/printer/relay-kot',
      { data },
      {
        params: scopeParams(outlet_id),
        headers: perm(permission),
      },
    );
    return response.data;
  },

  /** Relay bill print to other linked billing stations (station-priority failover). */
  relayBill: async (
    data: {
      order_id: string;
      printer_id?: string | null;
      exclude_device_ids?: string[];
      strategy?: 'fanout' | 'priority';
      duplicate?: boolean;
    },
    outlet_id?: string,
    permission = 'billing-update',
  ) => {
    const response = await http.post(
      '/printer/relay-bill',
      { data },
      {
        params: scopeParams(outlet_id),
        headers: perm(permission),
      },
    );
    return response.data;
  },
};
