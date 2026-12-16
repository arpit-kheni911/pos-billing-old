import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAppSelector } from '../store/hooks';
import { menuService } from '../services/menu';
import type { MenuRecord } from '../services/menu';
import { categoryService } from '../services/category';
import type { CategorySidebarItem } from '../services/category';
import { itemService } from '../services/item';
import type { ItemRecord, BulkUpdateItemEntry, AreaStockUpdateEntry } from '../services/item';
import { tableAreaService, tableService } from '../services/table';
import type { TableAreaRecord, TableAreaDropdown, OutletTableRecord } from '../services/table';

/** The billing_manager JWT is outlet-scoped, so outlet_id is informational only
 *  (the backend overrides it). We still send it for query-key stability. */
export function useOutletId(): string | undefined {
  return useAppSelector(
    (s) => s.auth.user?.outletId ?? s.auth.stationOutlet?.id ?? undefined,
  );
}

/**
 * Lists all outlet menus (dine-in, pickup, delivery, custom) for Item On/Off.
 */
export function useMenus() {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['billing-menus', outletId],
    queryFn: async () => {
      const res = await menuService.getList(outletId);
      const payload = res.data as MenuRecord[] | { rows?: MenuRecord[]; data?: MenuRecord[] };
      if (Array.isArray(payload)) return payload;
      if (Array.isArray(payload?.rows)) return payload.rows;
      if (Array.isArray(payload?.data)) return payload.data;
      return [] as MenuRecord[];
    },
  });
}

function byRank<T extends { rank?: number; sequence?: number; name?: string }>(
  a: T,
  b: T,
) {
  const rankA = a.rank ?? a.sequence ?? 0;
  const rankB = b.rank ?? b.sequence ?? 0;
  if (rankA !== rankB) return rankA - rankB;
  return (a.name || '').localeCompare(b.name || '');
}

/**
 * Ensures a dine-in menu exists for the outlet (created + copied from Base on
 * first load) and returns its id. All billing menu/item reads scope to it.
 */
export function useDineInMenu() {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['dine-in-menu', outletId],
    queryFn: async () => {
      const res = await menuService.ensureDineIn(outletId);
      return res.data as { menu: MenuRecord; created: boolean };
    },
    // Admin can add/sync menu items anytime — always re-run ensure on mount/refresh.
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useCategories(
  menuId?: string,
  hideEmpty = false,
  onlyAvailable = false,
  areaId?: string,
) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['billing-categories', outletId, menuId, hideEmpty, onlyAvailable, areaId],
    enabled: !!menuId,
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await categoryService.getSidebar({
        outlet_id: outletId,
        menu_id: menuId,
        hide_empty: hideEmpty,
        only_available: onlyAvailable,
        area_id: areaId,
        rank_wise: true,
      });
      return ((res.data ?? []) as CategorySidebarItem[]).slice().sort(byRank);
    },
  });
}

export function useItems(params: {
  menuId?: string;
  categoryId?: string;
  search?: string;
  /** When true, only items with is_available=true (DineIn QR / online menu flag). */
  onlyAvailable?: boolean;
  /**
   * When true and areaId is set, hide items turned off for that area (Offline tab).
   * Independent of is_available so DineIn QR toggles do not change the billing menu.
   */
  respectAreaStock?: boolean;
  /**
   * When false, omit is_active filter so inactive rows can load (menu mgmt parity).
   * Default true — billing order screens only list active menu items.
   */
  activeOnly?: boolean;
  limit?: number;
  areaId?: string;
}) {
  const outletId = useOutletId();
  const {
    menuId,
    categoryId,
    search,
    onlyAvailable,
    respectAreaStock,
    activeOnly = true,
    limit = 500,
    areaId,
  } = params;
  return useQuery({
    queryKey: [
      'billing-items',
      outletId,
      menuId,
      categoryId,
      search,
      onlyAvailable,
      respectAreaStock,
      activeOnly,
      limit,
      areaId,
    ],
    enabled: !!menuId,
    // Always hit the API on refresh/navigation so admin-panel items appear immediately.
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await itemService.getList({
        outlet_id: outletId,
        menu_id: menuId,
        category_id: categoryId,
        search: search || undefined,
        ...(activeOnly ? { is_active: true } : {}),
        ...(onlyAvailable ? { is_available: true } : {}),
        area_id: areaId,
        rank_wise: true,
        limit,
        offset: 0,
      });
      let items = ((res.data ?? []) as ItemRecord[]).slice().sort(byRank);
      if (onlyAvailable) {
        items = items.filter(item => item.is_available !== false);
      }
      if ((respectAreaStock || onlyAvailable) && areaId) {
        items = items.filter(item => item.area_is_available !== false);
      }
      return items;
    },
  });
}

/** Paginated item listing for Menu Configuration → Items Management. */
export function useItemListing(params: {
  menuId?: string;
  categoryId?: string;
  search?: string;
  /** all | active | inactive | out_of_stock | in_stock */
  status?: 'all' | 'active' | 'inactive' | 'out_of_stock' | 'in_stock';
  page?: number;
  pageSize?: number;
}) {
  const outletId = useOutletId();
  const {
    menuId,
    categoryId,
    search,
    status = 'all',
    page = 1,
    pageSize = 15,
  } = params;
  const offset = Math.max(0, (page - 1) * pageSize);

  return useQuery({
    queryKey: [
      'billing-items',
      'listing',
      outletId,
      menuId,
      categoryId || null,
      search || '',
      status,
      page,
      pageSize,
    ],
    enabled: !!menuId,
    staleTime: 0,
    refetchOnMount: 'always',
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const res = await itemService.getList({
        outlet_id: outletId,
        menu_id: menuId,
        category_id: categoryId || undefined,
        search: search || undefined,
        ...(status === 'active' ? { is_active: true } : {}),
        ...(status === 'inactive' ? { is_active: false } : {}),
        ...(status === 'out_of_stock' ? { is_available: false } : {}),
        ...(status === 'in_stock' ? { is_available: true } : {}),
        rank_wise: true,
        limit: pageSize,
        offset,
      });
      const items = ((res.data ?? []) as ItemRecord[]).slice();
      const total = Number(res.total ?? items.length) || 0;
      return { items, total, page, pageSize };
    },
  });
}

export function useItemAvailabilityMutation(menuId?: string) {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (items: BulkUpdateItemEntry[]) => {
      if (!menuId) throw new Error('Menu is not ready');
      const res = await itemService.bulkUpdate(items, outletId, menuId);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['billing-items'] });
      void queryClient.invalidateQueries({ queryKey: ['billing-categories'] });
    },
  });
}

/** Areas for Offline Item On/Off tabs (`GET /table/area/dropdown`). */
export function useAreasDropdown(enabled = true) {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['billing-area-dropdown', outletId],
    enabled: enabled && !!outletId,
    queryFn: async () => {
      const res = await tableAreaService.getDropdown(outletId);
      return (res.data ?? []) as TableAreaDropdown[];
    },
    staleTime: 1000 * 60 * 5,
  });
}

/** Offline area-wise stock: `PUT /menu/item/area-stock/bulk-update`. */
export function useAreaStockMutation(menuId?: string) {
  const outletId = useOutletId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      area_id: string | 'all';
      items: AreaStockUpdateEntry[];
    }) => {
      if (!menuId) throw new Error('Menu is not ready');
      const res = await itemService.bulkUpdateAreaStock({
        outlet_id: outletId,
        menu_id: menuId,
        area_id: args.area_id,
        items: args.items,
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['billing-items'] });
      void queryClient.invalidateQueries({ queryKey: ['billing-categories'] });
    },
  });
}

export function useTableAreas() {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['billing-table-areas', outletId],
    queryFn: async () => {
      const res = await tableAreaService.getList(outletId);
      return (res.data ?? []) as TableAreaRecord[];
    },
  });
}

export function useTables() {
  const outletId = useOutletId();
  return useQuery({
    queryKey: ['billing-tables', outletId],
    queryFn: async () => {
      const res = await tableService.getList({ outlet_id: outletId, is_active: true });
      return (res.data ?? []) as OutletTableRecord[];
    },
  });
}
