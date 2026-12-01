export const PERMISSIONS = {
  DASHBOARD_LIST: "dashboard-list",
  DASHBOARD_VIEW: "dashboard-view",
  DASHBOARD_CREATE: "dashboard-create",
  DASHBOARD_UPDATE: "dashboard-update",
  DASHBOARD_DELETE: "dashboard-delete",
  USER_LIST: "user-list",
  USER_VIEW: "user-view",
  USER_CREATE: "user-create",
  USER_UPDATE: "user-update",
  USER_DELETE: "user-delete",
  ROLE_PERMISSION_LIST: "role-permission-list",
  ROLE_PERMISSION_VIEW: "role-permission-view",
  ROLE_PERMISSION_CREATE: "role-permission-create",
  ROLE_PERMISSION_UPDATE: "role-permission-update",
  ROLE_PERMISSION_DELETE: "role-permission-delete",
  COUNTRY_LIST: "country-list",
  COUNTRY_VIEW: "country-view",
  ENCRYPTION_CREATE: "encryption-create",
  DELIVERY_LIST: "delivery-list",
  DELIVERY_VIEW: "delivery-view",
  DELIVERY_CREATE: "delivery-create",
  DELIVERY_UPDATE: "delivery-update",
  DELIVERY_DELETE: "delivery-delete",

  // DashboardLayout additions
  INVENTORY_LIST: "inventory-list",
  MARKETING_LIST: "marketing-list",
  REPORT_LIST: "report-list",
  CRM_LIST: "crm-list",
  AGGREGATOR_LIST: "aggregator-list",
} as const;

export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];