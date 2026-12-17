import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  Clock,
  LayoutGrid,
  Search,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { Button } from '../components/button/Button';
import { CategorySidebar } from '../components/item-on-off/CategorySidebar';
import type { CategoryStatus } from '../components/item-on-off/CategorySidebar';
import { ItemOnOffTable } from '../components/item-on-off/ItemOnOffTable';
import type { ItemOnOffDetail } from '../components/item-on-off/ItemOnOffTable';
import {
  ItemAreaStatusPopup,
  PARCEL_STATUS_ID,
  DELIVERY_STATUS_ID,
  type AreaStatusRow,
} from '../components/item-on-off/ItemAreaStatusPopup';
import { CustomSelect } from '../components/CustomSelect';
import {
  useDineInMenu,
  useMenus,
  useCategories,
  useItems,
  useItemAvailabilityMutation,
  useAreasDropdown,
  useAreaStockMutation,
} from '../hooks/useBillingData';
import type { MenuRecord } from '../services/menu';
import { mapItemAreaStocks, resolveAreaAvailability } from '../services/item';
import type { ItemRecord } from '../services/item';
import type { CategorySidebarItem } from '../services/category';
import type { TableAreaDropdown } from '../services/table';

// Stable fallbacks for query data. Inline `= []` defaults create a new array
// on every render while data is undefined (loading / error / disabled query),
// which re-triggers the setItems effect below in an infinite loop and blocks
// route transitions from ever committing.
const EMPTY_MENUS: MenuRecord[] = [];

const EMPTY_CATEGORIES: CategorySidebarItem[] = [];
const EMPTY_ITEMS: ItemRecord[] = [];
const EMPTY_AREAS: TableAreaDropdown[] = [];

type PrimaryTab = 'online' | 'offline' | 'dinein';

function resolveMenuForTab(
  menus: MenuRecord[],
  tab: PrimaryTab,
): MenuRecord | null {
  const active = menus.filter((m) => m.is_active !== false);
  if (tab === 'online') {
    return (
      active.find((m) => m.menu_kind === 'parcel') ||
      active.find((m) => m.menu_kind === 'delivery') ||
      null
    );
  }
  return (
    active.find((m) => m.menu_kind === 'dine_in') ||
    active.find((m) => m.menu_kind === 'base') ||
    active[0] ||
    null
  );
}

export function ItemOnOffPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Live data: dine-in menu → categories + items for this outlet.
  // Online/DineIn: PUT /menu/item/bulk-update { is_available }
  // Offline:      PUT /menu/item/area-stock/bulk-update { area_id, items }
  const {
    data: dineIn,
    isLoading: menuLoading,
    isError: menuError,
    refetch: refetchMenu,
  } = useDineInMenu();
  const { data: menus = EMPTY_MENUS } = useMenus();
  
  const [activeTab, setActiveTab] = useState<PrimaryTab>('online');
  const [activeSubTab, setActiveSubTab] = useState<'item' | 'addon'>('item');
  const [selectedAreaId, setSelectedAreaId] = useState<string>('all');
  const [selectedPlatform, setSelectedPlatform] = useState<'recent' | 'all' | 'swiggy' | 'zomato'>('all');

  const menuId = useMemo(() => {
    const source = menus.length ? menus : dineIn?.menu ? [dineIn.menu] : [];
    if (activeTab === 'offline' && (selectedAreaId === 'parcel' || selectedAreaId === 'delivery')) {
      return source.find(m => m.menu_kind === selectedAreaId)?.id || resolveMenuForTab(source, activeTab)?.id;
    }
    const resolved = resolveMenuForTab(source, activeTab);
    return resolved?.id;
  }, [menus, dineIn?.menu, activeTab, selectedAreaId]);

  const {
    data: categoryRecords = EMPTY_CATEGORIES,
    isLoading: categoriesLoading,
    isError: categoriesError,
    refetch: refetchCategories,
  } = useCategories(menuId);
  
  const {
    data: itemRecords = EMPTY_ITEMS,
    isLoading: itemsLoading,
    isFetching: itemsFetching,
    isError: itemsError,
    refetch: refetchItems,
  } = useItems({ menuId, limit: 1000, activeOnly: true });
  
  const availabilityMutation = useItemAvailabilityMutation(menuId);
  const areaStockMutation = useAreaStockMutation(menuId);

  const isAreaMode = activeTab === 'offline';
  const markAsStatus = isAreaMode && selectedAreaId === 'all';

  const {
    data: areaDropdown = EMPTY_AREAS,
    refetch: refetchAreas,
  } = useAreasDropdown(isAreaMode);

  const parcelMenuId = useMemo(
    () => menus.find((m) => m.menu_kind === 'parcel' && m.is_active !== false)?.id,
    [menus],
  );
  const deliveryMenuId = useMemo(
    () => menus.find((m) => m.menu_kind === 'delivery' && m.is_active !== false)?.id,
    [menus],
  );

  // Availability for Parcel / Home Delivery (matched by item name in status popup).
  const { data: parcelItems = EMPTY_ITEMS } = useItems({
    menuId: isAreaMode ? parcelMenuId : undefined,
    limit: 1000,
    activeOnly: true,
  });
  const { data: deliveryItems = EMPTY_ITEMS } = useItems({
    menuId: isAreaMode ? deliveryMenuId : undefined,
    limit: 1000,
    activeOnly: true,
  });

  const parcelAvailByName = useMemo(() => {
    const map = new Map<string, { id: string; available: boolean }>();
    parcelItems.forEach((it) => {
      map.set(it.name, { id: it.id, available: it.is_available !== false });
    });
    return map;
  }, [parcelItems]);

  const deliveryAvailByName = useMemo(() => {
    const map = new Map<string, { id: string; available: boolean }>();
    deliveryItems.forEach((it) => {
      map.set(it.name, { id: it.id, available: it.is_available !== false });
    });
    return map;
  }, [deliveryItems]);

  const liveCategories = useMemo(
    () => categoryRecords.map((c) => ({ id: c.id, name: c.name })),
    [categoryRecords],
  );
  const categoryNameById = useMemo(() => {
    const map: Record<string, string> = {};
    liveCategories.forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }, [liveCategories]);

  const activeAreaIds = useMemo(
    () => areaDropdown.filter((a) => a.is_active !== false).map((a) => a.id),
    [areaDropdown],
  );

  const areaTabs = useMemo(
    () => [
      { id: 'all', name: 'All' },
      ...areaDropdown
        .filter((a) => a.is_active !== false)
        .map((a) => ({ id: a.id, name: a.name })),
      { id: 'parcel', name: 'Parcel' },
      { id: 'delivery', name: 'Home Delivery' },
    ],
    [areaDropdown],
  );

  const [activeCategoryId, setActiveCategoryId] = useState<string>('');
  const itemsScrollRef = useRef<HTMLDivElement>(null);
  const isScrollingToCategory = useRef(false);

  const [nameQuery, setNameQuery] = useState('');
  const [onlineNameQuery, setOnlineNameQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [appliedFilters, setAppliedFilters] = useState({
    name: '',
    onlineName: '',
  });

  const [items, setItems] = useState<ItemOnOffDetail[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [statusPopupItemId, setStatusPopupItemId] = useState<string | null>(null);

  useEffect(() => {
    if (isAreaMode) setSelectedAreaId('all');
  }, [isAreaMode]);

  useEffect(() => {
    setItems(
      itemRecords.map((rec) => {
        const areaStocks = mapItemAreaStocks(rec);
        const areaIds = rec.area_ids || areaStocks.map((s) => s.areaId);

        if (isAreaMode) {
          if (selectedAreaId === 'parcel' || selectedAreaId === 'delivery') {
            return {
              id: rec.id,
              name: rec.name,
              category: rec.category_id,
              status: (rec.is_available ? 'on' : 'off') as 'on' | 'off',
              hasPartialChanges: false,
              areaIds,
              areaStocks,
            };
          }

          const areaStatus = resolveAreaAvailability(
            areaStocks,
            selectedAreaId,
            activeAreaIds,
          );
          return {
            id: rec.id,
            name: rec.name,
            category: rec.category_id,
            status: (areaStatus === 'off' ? 'off' : 'on') as 'on' | 'off',
            hasPartialChanges: areaStatus === 'partial',
            areaIds,
            areaStocks,
          };
        }

        return {
          id: rec.id,
          name: rec.name,
          category: rec.category_id,
          status: (rec.is_available ? 'on' : 'off') as 'on' | 'off',
          hasPartialChanges: false,
          areaIds,
          areaStocks,
        };
      }),
    );
  }, [itemRecords, isAreaMode, selectedAreaId, activeAreaIds]);

  useEffect(() => {
    if (!activeCategoryId && liveCategories.length) {
      setActiveCategoryId(liveCategories[0].id);
      setCategoryFilter('All');
    }
  }, [liveCategories, activeCategoryId]);

  const categoryStatuses = useMemo<Record<string, 'on' | 'off' | 'partial'>>(() => {
    const statuses: Record<string, 'on' | 'off' | 'partial'> = {};
    liveCategories.forEach((cat) => {
      const catItems = items.filter((it) => it.category === cat.id);
      if (catItems.length === 0) {
        statuses[cat.id] = 'on';
        return;
      }
      if (catItems.some((it) => it.hasPartialChanges)) {
        statuses[cat.id] = 'partial';
        return;
      }
      const onItems = catItems.filter((it) => it.status === 'on');
      if (onItems.length === catItems.length) statuses[cat.id] = 'on';
      else if (onItems.length === 0) statuses[cat.id] = 'off';
      else statuses[cat.id] = 'partial';
    });
    return statuses;
  }, [items, liveCategories]);

  const allCategoriesList = useMemo<CategoryStatus[]>(() => {
    return liveCategories.map((cat) => {
      const catItems = items.filter((it) => String(it.category) === String(cat.id));
      return {
        id: cat.id,
        name: cat.name,
        count: catItems.length,
        status: categoryStatuses[cat.id] || 'on',
      };
    });
  }, [items, liveCategories, categoryStatuses]);

  const categoriesList = useMemo<CategoryStatus[]>(() => {
    if (categoryFilter !== 'All') {
      return allCategoriesList.filter((cat) => String(cat.id) === String(categoryFilter));
    }
    return allCategoriesList;
  }, [allCategoriesList, categoryFilter]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCategory =
        categoryFilter === 'All' ? true : String(item.category) === String(categoryFilter);

      const matchesName = appliedFilters.name
        ? item.name.toLowerCase().includes(appliedFilters.name.toLowerCase())
        : true;
      const matchesOnlineName = appliedFilters.onlineName
        ? item.name.toLowerCase().includes(appliedFilters.onlineName.toLowerCase())
        : true;

      let matchesStatus = true;
      if (statusFilter === 'on') matchesStatus = item.status === 'on';
      else if (statusFilter === 'off') matchesStatus = item.status === 'off';
      else if (statusFilter === 'partial') matchesStatus = !!item.hasPartialChanges;
      else if (statusFilter === 'queued') matchesStatus = !!item.queued;
      else if (statusFilter === 'unscheduled') matchesStatus = !!item.unscheduled;

      let matchesPlatform = true;
      if (activeTab === 'online' && selectedPlatform === 'recent') {
        matchesPlatform = item.queued || item.unscheduled || item.hasPartialChanges || false;
      }

      return (
        matchesCategory &&
        matchesName &&
        matchesOnlineName &&
        matchesStatus &&
        matchesPlatform
      );
    });
  }, [items, categoryFilter, appliedFilters, statusFilter, selectedPlatform, activeTab]);

  const activeCategoryName =
    liveCategories.find((c) => c.id === activeCategoryId)?.name || 'Category';
  const activeCategoryStatus = categoryStatuses[activeCategoryId] || 'on';

  const scrollItemsToCategory = (id: string) => {
    const root = itemsScrollRef.current;
    const el = document.getElementById(`item-on-off-cat-${id}`);
    if (!root || !el) return;

    isScrollingToCategory.current = true;
    const rootRect = root.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const nextTop = root.scrollTop + (elRect.top - rootRect.top);
    root.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
    window.setTimeout(() => {
      isScrollingToCategory.current = false;
    }, 700);
  };

  const handleSelectCategory = (id: string) => {
    setActiveCategoryId(id);
    setCategoryFilter('All');
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        scrollItemsToCategory(id);
      });
    });
  };

  const handleCategoryFilterChange = (value: string) => {
    const next = String(value || 'All');
    setCategoryFilter(next);
    if (next === 'All') {
      if (liveCategories.length > 0 && !activeCategoryId) {
        setActiveCategoryId(liveCategories[0].id);
      }
      return;
    }
    setActiveCategoryId(next);
  };

  useEffect(() => {
    const root = itemsScrollRef.current;
    if (!root || categoryFilter !== 'All') return;

    const sectionNodes = allCategoriesList
      .map((cat) => document.getElementById(`item-on-off-cat-${cat.id}`))
      .filter((el): el is HTMLElement => Boolean(el));

    if (sectionNodes.length === 0) return;

    const syncActiveFromScroll = () => {
      if (isScrollingToCategory.current) return;

      const rootTop = root.getBoundingClientRect().top;
      const distanceFromBottom = root.scrollHeight - root.scrollTop - root.clientHeight;

      if (distanceFromBottom <= 8) {
        const last = sectionNodes[sectionNodes.length - 1];
        const lastId = last?.dataset.categoryId;
        if (lastId) {
          setActiveCategoryId((prev) => (prev === lastId ? prev : lastId));
        }
        return;
      }

      let activeId = sectionNodes[0]?.dataset.categoryId || '';
      for (const node of sectionNodes) {
        const top = node.getBoundingClientRect().top - rootTop;
        if (top <= 48) {
          activeId = node.dataset.categoryId || activeId;
        } else {
          break;
        }
      }

      if (activeId) {
        setActiveCategoryId((prev) => (prev === activeId ? prev : activeId));
      }
    };

    syncActiveFromScroll();
    root.addEventListener('scroll', syncActiveFromScroll, { passive: true });
    return () => root.removeEventListener('scroll', syncActiveFromScroll);
  }, [allCategoriesList, categoryFilter, filteredItems, activeTab, menuId]);

  const applyAreaStockLocally = (
    itemIds: string[],
    status: 'on' | 'off',
    areaIdsOverride?: string[],
  ) => {
    const available = status === 'on';
    setItems((prev) =>
      prev.map((it) => {
        if (!itemIds.includes(it.id)) return it;

        if (!isAreaMode || selectedAreaId === 'parcel' || selectedAreaId === 'delivery') {
          return { ...it, status, hasPartialChanges: false };
        }

        const nextStocks = [...(it.areaStocks || [])];
        const targetAreaIds =
          areaIdsOverride ||
          (selectedAreaId === 'all' ? activeAreaIds : [selectedAreaId]);

        targetAreaIds.forEach((areaId) => {
          const idx = nextStocks.findIndex((s) => s.areaId === areaId);
          if (idx >= 0) nextStocks[idx] = { areaId, isAvailable: available };
          else nextStocks.push({ areaId, isAvailable: available });
        });

        const areaStatus = resolveAreaAvailability(
          nextStocks,
          selectedAreaId,
          activeAreaIds,
        );

        return {
          ...it,
          areaStocks: nextStocks,
          status: areaStatus === 'off' ? 'off' : 'on',
          hasPartialChanges: areaStatus === 'partial',
        };
      }),
    );
  };

  const persistStockChange = async (
    ids: string[],
    status: 'on' | 'off',
    areaIdForSave?: string | null,
    options?: { skipChannelSync?: boolean; silent?: boolean },
  ) => {
    if (!ids.length) return;
    if (!menuId) {
      toast.error('Menu is not ready yet');
      void refetchItems();
      return;
    }

    if (isAreaMode) {
      const areaTarget =
        areaIdForSave !== undefined && areaIdForSave !== null
          ? areaIdForSave
          : selectedAreaId === 'all'
            ? 'all'
            : selectedAreaId;

      if (areaTarget === 'parcel' || areaTarget === 'delivery') {
        availabilityMutation.mutate(
          ids.map((id) => ({ id, is_available: status === 'on' })),
          {
            onSuccess: () => toast.success(`Updated ${ids.length} item(s) for ${areaTarget}`),
            onError: () => {
              toast.error('Failed to update item status');
              void refetchItems();
            },
          }
        );
        return;
      }

      if ((areaTarget === 'all' || !areaTarget) && activeAreaIds.length === 0) {
        toast.error('No areas found for this outlet. Create areas first.');
        void refetchItems();
        return;
      }

      try {
        await areaStockMutation.mutateAsync({
          area_id: areaTarget || 'all',
          items: ids.map((id) => ({ id, is_available: status === 'on' })),
        });
        if (!options?.silent) {
          toast.success(
            !areaTarget || areaTarget === 'all'
              ? `Updated ${ids.length} item(s) for all areas`
              : `Updated ${ids.length} item(s) for selected area`,
          );
        }

        // List-level "all areas" also mirrors Parcel / Home Delivery unless the
        // status popup is managing those channels separately.
        if (areaTarget === 'all' && !options?.skipChannelSync) {
          const outletId = menus[0]?.outlet_id;
          const syncParcelId = parcelMenuId;
          const syncDeliveryId = deliveryMenuId;

          if (syncParcelId || syncDeliveryId) {
            import('../services/item').then(({ itemService }) => {
              const fetchAndSync = async (targetMenuId: string) => {
                try {
                  const res = await itemService.getList({
                    outlet_id: outletId,
                    menu_id: targetMenuId,
                    limit: 1000,
                    offset: 0,
                  });
                  let targetItems = Array.isArray(res) ? res : res.data || [];
                  if (res && res.rows) targetItems = res.rows;

                  const sourceItems = ids
                    .map((id) => items.find((it) => it.id === id))
                    .filter(Boolean);
                  const sourceNames = new Set(sourceItems.map((it) => it?.name));

                  const targetIdsToUpdate = targetItems
                    .filter((it: { name: string }) => sourceNames.has(it.name))
                    .map((it: { id: string }) => it.id);
                  if (targetIdsToUpdate.length > 0) {
                    const payload = targetIdsToUpdate.map((id: string) => ({
                      id,
                      is_available: status === 'on',
                    }));
                    await itemService.bulkUpdate(payload, outletId, targetMenuId);
                  }
                } catch (e) {
                  console.error(e);
                }
              };

              if (syncParcelId) void fetchAndSync(syncParcelId);
              if (syncDeliveryId) void fetchAndSync(syncDeliveryId);
            });
          }
        }
      } catch (err: unknown) {
        const message =
          (err as { response?: { data?: { message?: string } }; message?: string })
            ?.response?.data?.message ||
          (err as { message?: string })?.message ||
          'Failed to save area stock';
        toast.error(message);
        void refetchItems();
      }
      return;
    }

    availabilityMutation.mutate(
      ids.map((id) => ({ id, is_available: status === 'on' })),
      {
        onSuccess: () =>
          toast.success(`Updated ${ids.length} item(s) to ${status.toUpperCase()}`),
        onError: (err: unknown) => {
          const message =
            (err as { response?: { data?: { message?: string } }; message?: string })
              ?.response?.data?.message ||
            (err as { message?: string })?.message ||
            'Failed to update item status';
          toast.error(message);
          void refetchItems();
        },
      },
    );
  };

  const handleToggleItemStatus = async (itemId: string, status: 'on' | 'off') => {
    applyAreaStockLocally([itemId], status);
    await persistStockChange([itemId], status);
  };

  const handleToggleCategoryStatus = async (catId: string, status: 'on' | 'off') => {
    const ids = items.filter((it) => it.category === catId).map((it) => it.id);
    if (!ids.length) return;
    applyAreaStockLocally(ids, status);
    await persistStockChange(ids, status);
  };

  const handleSelectItem = (itemId: string, selected: boolean) => {
    setSelectedItemIds((prev) =>
      selected ? [...prev, itemId] : prev.filter((id) => id !== itemId)
    );
  };

  const handleBulkToggle = async (status: 'on' | 'off') => {
    if (selectedItemIds.length === 0) {
      toast.error('No items selected');
      return;
    }
    const ids = [...selectedItemIds];
    applyAreaStockLocally(ids, status);
    await persistStockChange(ids, status);
    setSelectedItemIds([]);
  };

  const handleSyncItem = (itemId: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, hasPartialChanges: false } : it))
    );
    toast.success('Synced item status successfully');
  };

  const handleCheckStatus = (itemId: string) => {
    if (isAreaMode && selectedAreaId === 'all') {
      setStatusPopupItemId(itemId);
      return;
    }
    const item = items.find((it) => it.id === itemId);
    toast(`Status check for ${item?.name}: Currently ${item?.status.toUpperCase()}`, {
      icon: 'ℹ️',
    });
  };

  const statusPopupItem = items.find((it) => it.id === statusPopupItemId);

  const statusPopupAreas: AreaStatusRow[] = useMemo(() => {
    if (!statusPopupItem) return [];

    const areaRows: AreaStatusRow[] = activeAreaIds.map((areaId) => {
      const areaName = areaDropdown.find((a) => a.id === areaId)?.name || areaId;
      const row = statusPopupItem.areaStocks?.find((s) => s.areaId === areaId);
      return {
        areaId,
        areaName,
        status: row && !row.isAvailable ? ('off' as const) : ('on' as const),
        kind: 'area' as const,
      };
    });

    // Always include Parcel / Home Delivery so status matches the Offline tabs.
    const parcelMatch = parcelAvailByName.get(statusPopupItem.name);
    const deliveryMatch = deliveryAvailByName.get(statusPopupItem.name);
    const channelRows: AreaStatusRow[] = [
      {
        areaId: PARCEL_STATUS_ID,
        areaName: 'Parcel',
        status: parcelMatch && !parcelMatch.available ? 'off' : 'on',
        kind: 'channel',
      },
      {
        areaId: DELIVERY_STATUS_ID,
        areaName: 'Home Delivery',
        status: deliveryMatch && !deliveryMatch.available ? 'off' : 'on',
        kind: 'channel',
      },
    ];

    return [...areaRows, ...channelRows];
  }, [
    statusPopupItem,
    activeAreaIds,
    areaDropdown,
    parcelAvailByName,
    deliveryAvailByName,
  ]);

  const syncChannelAvailability = async (
    channel: 'parcel' | 'delivery',
    itemName: string,
    available: boolean,
  ) => {
    const targetMenuId = channel === 'parcel' ? parcelMenuId : deliveryMenuId;
    const label = channel === 'parcel' ? 'Parcel' : 'Home Delivery';
    if (!targetMenuId) {
      toast.error(`${label} menu is not configured for this outlet`);
      return;
    }

    const outletId = menus[0]?.outlet_id;
    const lookup = channel === 'parcel' ? parcelAvailByName : deliveryAvailByName;
    const match = lookup.get(itemName);

    const { itemService } = await import('../services/item');

    let targetId = match?.id;
    if (!targetId) {
      const res = await itemService.getList({
        outlet_id: outletId,
        menu_id: targetMenuId,
        limit: 1000,
        offset: 0,
      });
      const targetItems = (
        Array.isArray(res) ? res : (res?.data ?? [])
      ) as { id: string; name: string }[];
      targetId = targetItems.find((it) => it.name === itemName)?.id;
    }

    if (!targetId) {
      toast.error(
        `"${itemName}" not found on ${
          channel === 'parcel' ? 'Parcel' : 'Home Delivery'
        } menu`,
      );
      return;
    }

    await itemService.bulkUpdate(
      [{ id: targetId, is_available: available }],
      outletId,
      targetMenuId,
    );
    void queryClient.invalidateQueries({ queryKey: ['billing-items'] });
  };

  const handlePopupSaveAreas = async (
    entries: { areaId: string; status: 'on' | 'off' }[],
  ) => {
    if (!statusPopupItemId || !statusPopupItem) return;

    const originalById = new Map<string, boolean>();
    (statusPopupItem.areaStocks || []).forEach((s) => {
      originalById.set(s.areaId, s.isAvailable);
    });
    const parcelMatch = parcelAvailByName.get(statusPopupItem.name);
    const deliveryMatch = deliveryAvailByName.get(statusPopupItem.name);
    originalById.set(PARCEL_STATUS_ID, parcelMatch ? parcelMatch.available : true);
    originalById.set(DELIVERY_STATUS_ID, deliveryMatch ? deliveryMatch.available : true);

    const changed = entries.filter((area) => {
      const prev = originalById.has(area.areaId) ? originalById.get(area.areaId)! : true;
      return prev !== (area.status === 'on');
    });

    if (changed.length === 0) {
      toast.success('No status changes');
      return;
    }

    const areaChanges = changed.filter(
      (e) => e.areaId !== PARCEL_STATUS_ID && e.areaId !== DELIVERY_STATUS_ID,
    );
    const channelChanges = changed.filter(
      (e) => e.areaId === PARCEL_STATUS_ID || e.areaId === DELIVERY_STATUS_ID,
    );

    try {
      // If every dine-in area flipped to the same status, one "all areas" call is enough.
      const allAreaIds = new Set(activeAreaIds);
      const areaEntriesCoverAll =
        areaChanges.length > 0 &&
        areaChanges.length === activeAreaIds.length &&
        areaChanges.every((e) => allAreaIds.has(e.areaId)) &&
        areaChanges.every((e) => e.status === areaChanges[0].status);

      if (areaEntriesCoverAll) {
        const status = areaChanges[0].status;
        applyAreaStockLocally([statusPopupItemId], status, activeAreaIds);
        await persistStockChange([statusPopupItemId], status, 'all', {
          skipChannelSync: true,
          silent: true,
        });
      } else {
        for (const area of areaChanges) {
          applyAreaStockLocally([statusPopupItemId], area.status, [area.areaId]);
          await persistStockChange([statusPopupItemId], area.status, area.areaId, {
            silent: true,
          });
        }
      }

      for (const ch of channelChanges) {
        const channel = ch.areaId === PARCEL_STATUS_ID ? 'parcel' : 'delivery';
        await syncChannelAvailability(
          channel,
          statusPopupItem.name,
          ch.status === 'on',
        );
      }

      toast.success('Status updated');
    } catch (err: unknown) {
      toast.error(typeof err === 'string' ? err : 'Failed to update status');
      throw err;
    }
  };

  const handleApplyFilters = () => {
    setAppliedFilters({
      name: nameQuery,
      onlineName: onlineNameQuery,
    });
    toast.success('Filters applied');
  };

  const handleClearFilters = () => {
    setNameQuery('');
    setOnlineNameQuery('');
    setCategoryFilter('All');
    setStatusFilter('All');
    setAppliedFilters({ name: '', onlineName: '' });
    if (liveCategories.length > 0) {
      setActiveCategoryId(liveCategories[0].id);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          scrollItemsToCategory(String(liveCategories[0].id));
        });
      });
    } else {
      itemsScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
    toast.error('Filters cleared');
  };

  const handleRefreshData = async () => {
    try {
      await Promise.all([
        refetchMenu(),
        refetchCategories(),
        refetchItems(),
        isAreaMode ? refetchAreas() : Promise.resolve(),
      ]);
      toast.success('Refreshed stock status list');
    } catch {
      toast.error('Failed to refresh stock status');
    }
  };

  return (
    <div className="flex flex-col h-full lg:h-[calc(100%+2.5rem)] -m-3 sm:-m-4 lg:-m-5 bg-[#FBFAFD] overflow-hidden select-none">
      {/* 1. Header Bar: Main tab selection */}
      <div className="flex items-center justify-between gap-4 border-b border-gray-200 bg-white shrink-0 h-[56px] px-4 min-w-0">
        <div className="flex items-center h-full overflow-x-auto scrollbar-hide min-w-0">
          <div className="flex items-center bg-gray-100/90 p-0.5 rounded-lg border border-gray-200/50 shadow-inner min-w-max w-fit">
            <button
              onClick={() => setActiveTab('online')}
              className={`flex items-center justify-center w-[100px] py-1 text-[11.5px] font-bold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${activeTab === 'online'
                ? 'bg-white text-[#7B1125] shadow-xs font-extrabold'
                : 'text-gray-550 hover:text-gray-800'
                }`}
            >
              Online
            </button>
            <button
              onClick={() => setActiveTab('offline')}
              className={`flex items-center justify-center w-[100px] py-1 text-[11.5px] font-bold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${activeTab === 'offline'
                ? 'bg-white text-[#7B1125] shadow-xs font-extrabold'
                : 'text-gray-550 hover:text-gray-800'
                }`}
            >
              Offline
            </button>
            <button
              onClick={() => setActiveTab('dinein')}
              className={`flex items-center justify-center w-[100px] py-1 text-[11.5px] font-bold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${activeTab === 'dinein'
                ? 'bg-white text-[#7B1125] shadow-xs font-extrabold'
                : 'text-gray-550 hover:text-gray-900'
                }`}
            >
              DineIn QR
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* <button
            className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-md border border-gray-200 transition-colors shadow-xs bg-white cursor-pointer"
            title="Notification Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </button> */}
          <Button
            variant="outline"
            size="sm"
            className="font-bold text-gray-700 border-gray-200 hover:bg-gray-50 shadow-xs cursor-pointer"
            onClick={() => navigate('/operations')}
            leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
          >
            <span className='text-[12px]'>Back</span>
          </Button>
        </div>
      </div>

      {/* 2. Secondary Tab Bar: Item/Addon toggles (Online) or Offline categories or hidden (DineIn) */}
      {activeTab !== 'dinein' && (
        <div className="flex items-center justify-between border-b border-gray-200 bg-white shrink-0 px-4 h-[36px] gap-3">
          {activeTab === 'online' ? (
            <div className="flex items-center gap-1 h-full overflow-x-auto scrollbar-hide min-w-0">
              <button
                type="button"
                onClick={() => setActiveSubTab('item')}
                className={`h-full flex items-center justify-center w-[100px] ml-[2px] text-[10.5px] font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${activeSubTab === 'item'
                  ? 'border-[#7B1125] text-[#7B1125]'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
                  }`}
              >
                Item On/Off
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('addon')}
                className={`h-full px-3 text-[10.5px] font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${activeSubTab === 'addon'
                  ? 'border-[#7B1125] text-[#7B1125]'
                  : 'border-transparent text-gray-550 hover:text-gray-900'
                  }`}
              >
                Addon On/Off
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 h-full overflow-x-auto scrollbar-hide min-w-0">
              {areaTabs.map((area, index) => {
                const isActive = selectedAreaId === area.id;
                return (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => setSelectedAreaId(area.id)}
                    className={`h-full px-3 text-[10.5px] font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                      index === 0 ? 'min-w-[72px] text-center ml-[2px]' : ''
                    } ${
                      isActive
                        ? 'border-[#7B1125] text-[#7B1125]'
                        : 'border-transparent text-gray-550 hover:text-gray-855'
                    }`}
                  >
                    {area.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* {activeTab === 'online' && (
            <Button
              variant="outline"
              size="sm"
              className="font-bold text-[#7B1125] border-red-200 hover:bg-red-50 hover:text-[#7B1125] shadow-xs cursor-pointer tracking-wider shrink-0"
            >
              <span className="text-[12px]">Logistics</span>
            </Button>
          )} */}
        </div>
      )}

      {/* 3. Main Workspace Area */}
      <div className="flex-1 overflow-y-auto lg:overflow-hidden flex flex-col pl-4 pr-3 py-3 gap-2.5">
        {/* Row 1: Platform icons (Swiggy, Zomato, All, Recent) styled in compact rows */}
        {activeTab === 'online' && (
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide py-0.5 shrink-0">
            <button
              onClick={() => setSelectedPlatform('recent')}
              className={`flex flex-row items-center gap-1.5 h-8 px-3 border rounded-md transition-all shadow-xs cursor-pointer ${selectedPlatform === 'recent'
                ? 'bg-[#FAF0F1] border-[#7B1125] text-[#7B1125] font-bold'
                : 'bg-white border-gray-300 text-gray-600 hover:text-gray-800 hover:bg-gray-50'
                }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="text-[9.5px] uppercase font-bold tracking-wide">Recent</span>
            </button>

            <button
              onClick={() => setSelectedPlatform('all')}
              className={`flex flex-row items-center gap-1.5 h-8 px-3 border rounded-md transition-all shadow-xs cursor-pointer ${selectedPlatform === 'all'
                ? 'bg-[#FAF0F1] border-[#7B1125] text-[#7B1125] font-bold'
                : 'bg-white border-gray-300 text-gray-600 hover:text-gray-800 hover:bg-gray-50'
                }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="text-[9.5px] uppercase font-bold tracking-wide">All</span>
            </button>
          </div>
        )}

        {/* Row 2: Search filters toolbar */}
        <div className="bg-white border border-gray-200 rounded-lg p-2.5 shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shadow-xs">
          <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 sm:flex-1 sm:min-w-0">
            {/* Search Name */}
            <div className={`relative shrink-0 w-full sm:w-[130px] md:w-[150px] ${activeTab !== 'online' ? 'col-span-2 sm:col-span-1' : 'col-span-1'}`}>
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Name"
                value={nameQuery}
                onChange={(e) => setNameQuery(e.target.value)}
                className="w-full h-8 pl-7 pr-3 border border-gray-200 rounded-lg text-[11.5px] text-gray-750 bg-white hover:bg-gray-50/50 focus:bg-white shadow-xs outline-none placeholder:text-gray-400/80 focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125] transition-all duration-200 input-responsive"
              />
            </div>

            {/* Online Display Name (only shown on Online mode to match screenshot) */}
            {activeTab === 'online' && (
              <div className="relative shrink-0 w-full sm:w-[140px] md:w-[160px] col-span-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Online Display Name"
                  value={onlineNameQuery}
                  onChange={(e) => setOnlineNameQuery(e.target.value)}
                  className="w-full h-8 pl-7 pr-3 border border-gray-200 rounded-lg text-[11.5px] text-gray-700 bg-white hover:bg-gray-50/50 focus:bg-white shadow-xs outline-none placeholder:text-gray-400/80 focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125] transition-all duration-200 input-responsive"
                />
              </div>
            )}

            {/* Category dropdown — applies immediately like pos-frontend */}
            <CustomSelect
              value={categoryFilter}
              onChange={(e) => handleCategoryFilterChange(String(e.target.value))}
              options={[
                { label: 'All Categories', value: 'All' },
                ...liveCategories.map((cat) => ({ label: cat.name, value: cat.id })),
              ]}
              width="w-full sm:w-[170px]"
              height="36px"
              isSearch={true}
            />

            {/* Status dropdown — applies immediately */}
            <CustomSelect
              value={statusFilter}
              onChange={(e) => setStatusFilter(String(e.target.value))}
              options={[
                { label: 'All Statuses', value: 'All' },
                { label: 'On', value: 'on' },
                { label: 'Off', value: 'off' },
                { label: 'Partial Changes', value: 'partial' },
                { label: 'Queued', value: 'queued' },
                { label: 'Unscheduled', value: 'unscheduled' },
              ]}
              width="w-full sm:w-[150px]"
              height="36px"
            />
          </div>

          <div className="flex items-center gap-1.5 justify-end w-full sm:w-auto mt-1 sm:mt-0 sm:ml-auto shrink-0">
            <Button
              onClick={handleApplyFilters}
              variant="primary"
              size="sm"
              className="font-bold cursor-pointer shadow-xs text-white flex-1 sm:flex-initial text-center h-7"
              title="Apply selected filters"
            >
              <span className="text-[12px]">Show</span>
            </Button>
            <Button
              onClick={handleClearFilters}
              variant="outline"
              size="sm"
              className="font-bold text-gray-750 border-gray-300 hover:bg-gray-50 cursor-pointer shadow-xs flex-1 sm:flex-initial text-center h-7"
              title="Reset filters to default values"
            >
              <span className="text-[12px]">Clear</span>
            </Button>
            <Button
              onClick={() => void handleRefreshData()}
              variant="outline"
              size="sm"
              isLoading={itemsFetching || availabilityMutation.isPending || areaStockMutation.isPending}
              className="font-bold text-gray-750 border-gray-300 hover:bg-gray-50 cursor-pointer shadow-xs flex-1 sm:flex-initial text-center h-7"
              title="Reload categories and item stock from server"
            >
              <span className="text-[12px]">Refresh</span>
            </Button>
          </div>
        </div>

        {/* Row 3: Blue Notice Banner */}
        {activeTab === 'online' && selectedPlatform === 'recent' && (
          <div className="bg-[#FAF2F3] border border-[#7B1125]/10 rounded-lg py-2 px-4 shrink-0 flex items-center justify-between text-[#7B1125] shadow-xs">
            <span className="text-[11px] font-bold tracking-wide">
              Showing item(s) that are recently stock updated.
            </span>
            <span className="text-[10px] bg-[#7B1125]/10 font-bold px-2 py-0.5 rounded-full select-none">
              Info
            </span>
          </div>
        )}

        {/* Bulk Action Panel (only shown when items are selected) */}
        {selectedItemIds.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 shrink-0 flex items-center justify-between gap-3 shadow-xs">
            <span className="text-[11px] font-bold text-amber-900">
              {selectedItemIds.length} item(s) selected for bulk changes
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="xs"
                onClick={() => void handleBulkToggle('off')}
                className="h-7 text-[9.5px] font-bold border-red-200 text-red-700 bg-white hover:bg-red-50 cursor-pointer shadow-xs rounded-md"
              >
                Mark Off
              </Button>
              <Button
                variant="primary"
                size="xs"
                onClick={() => void handleBulkToggle('on')}
                className="h-7 text-[9.5px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs rounded-md"
              >
                Mark On
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setSelectedItemIds([])}
                className="h-7 text-[9.5px] font-bold text-gray-500 cursor-pointer hover:bg-gray-100"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Row 4: Category list on the left & Items lists on the right */}
        <div className="flex-1 overflow-visible lg:overflow-hidden flex flex-col lg:flex-row gap-4 min-h-0">
          {/* Left Category Sidebar */}
          <CategorySidebar
            categories={categoriesList}
            activeCategoryId={activeCategoryId}
            onSelectCategory={handleSelectCategory}
            showToggleButtons={activeTab === 'online' || activeTab === 'offline'}
            onToggleCategoryStatus={handleToggleCategoryStatus}
          />

          {/* Right Scrollable Table Grid */}
          <div
            ref={itemsScrollRef}
            className="flex-1 h-[calc(100vh-280px)] min-h-[320px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent"
          >
            {menuLoading || categoriesLoading || itemsLoading ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white border border-gray-200 rounded-lg text-gray-400 shadow-xs">
                <span className="text-[13px] font-bold">Loading items…</span>
                <span className="text-[11px] text-gray-400 mt-1">
                  Fetching menu, categories, and stock status.
                </span>
              </div>
            ) : menuError || categoriesError || itemsError ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white border border-red-200 rounded-lg text-red-500 shadow-xs gap-3">
                <span className="text-[13px] font-bold">Failed to load Item On/Off data</span>
                <span className="text-[11px] text-red-400 mt-0.5 px-4 text-center">
                  Check that the outlet has a menu and the items-list / categories-list permissions.
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleRefreshData()}
                  className="cursor-pointer"
                >
                  Retry
                </Button>
              </div>
            ) : filteredItems.length > 0 ? (
              (() => {
                const groups: Record<string, ItemOnOffDetail[]> = {};
                filteredItems.forEach((it) => {
                  const key = String(it.category);
                  if (!groups[key]) groups[key] = [];
                  groups[key].push(it);
                });

                const orderSource =
                  categoryFilter === 'All' ? allCategoriesList : categoriesList;

                const orderedCatIds =
                  orderSource.length > 0
                    ? [
                        ...orderSource
                          .map((c) => String(c.id))
                          .filter((id) => groups[id]?.length),
                        ...Object.keys(groups).filter(
                          (id) => !orderSource.some((c) => String(c.id) === id),
                        ),
                      ]
                    : Object.keys(groups);

                return orderedCatIds.map((catId) => {
                  const catItems = groups[catId] || [];
                  const catName = categoryNameById[catId] || catId;
                  return (
                    <ItemOnOffTable
                      key={catId}
                      categoryId={catId}
                      categoryName={catName}
                      items={catItems}
                      activeTab={activeTab}
                      markAsStatus={markAsStatus}
                      selectedItemIds={selectedItemIds}
                      onSelectItem={handleSelectItem}
                      onToggleItemStatus={handleToggleItemStatus}
                      onCheckStatus={handleCheckStatus}
                      onSyncItem={handleSyncItem}
                      categoryStatus={categoryStatuses[catId] || 'on'}
                    />
                  );
                });
              })()
            ) : activeCategoryId && categoryFilter !== 'All' ? (
              <ItemOnOffTable
                categoryId={activeCategoryId}
                categoryName={activeCategoryName}
                items={[]}
                activeTab={activeTab}
                markAsStatus={markAsStatus}
                selectedItemIds={selectedItemIds}
                onSelectItem={handleSelectItem}
                onToggleItemStatus={handleToggleItemStatus}
                onCheckStatus={handleCheckStatus}
                onSyncItem={handleSyncItem}
                emptyMessage={
                  appliedFilters.name ||
                  appliedFilters.onlineName ||
                  statusFilter !== 'All'
                    ? 'No items match the current filters in this category'
                    : 'No items found in this category'
                }
                categoryStatus={activeCategoryStatus}
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-20 bg-white border border-gray-200 rounded-lg text-gray-400 shadow-xs">
                <span className="text-[13px] font-bold">No Items Found</span>
                <span className="text-[11px] text-gray-400 mt-1">
                  Adjust filters or select another category from the sidebar.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <ItemAreaStatusPopup
        open={Boolean(statusPopupItemId)}
        itemName={statusPopupItem?.name || ''}
        areas={statusPopupAreas}
        saving={areaStockMutation.isPending}
        onSave={handlePopupSaveAreas}
        onClose={() => setStatusPopupItemId(null)}
      />
    </div>
  );
}
