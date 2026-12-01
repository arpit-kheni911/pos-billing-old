import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { OPERATIONS_BASE, sectionPath } from '../utils/sectionPath';
import {
  ChevronLeft,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../components/button/Button';
import { CustomSelect } from '../components/CustomSelect';
import {
  useCategories,
  useDineInMenu,
  useItemAvailabilityMutation,
  useItemListing,
} from '../hooks/useBillingData';
import type { ItemRecord } from '../services/item';

const PAGE_SIZE = 15;

type SortKey = 'all' | 'name' | 'price' | 'category';
type StatusFilter = 'all' | 'active' | 'inactive' | 'out_of_stock' | 'in_stock';
type BulkAction =
  | ''
  | 'activate'
  | 'deactivate'
  | 'mark_out_of_stock'
  | 'mark_in_stock'
  | 'clear_selection';

function formatPrice(value: number) {
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function ItemListingPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data: dineIn, isLoading: menuLoading, refetch: refetchMenu } = useDineInMenu();
  const menuId = dineIn?.menu?.id;

  const { data: categories = [] } = useCategories(menuId, false);
  const availabilityMutation = useItemAvailabilityMutation(menuId);

  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput.trim(), 300);
  const [sortBy, setSortBy] = useState<SortKey>('all');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [actionValue, setActionValue] = useState<BulkAction>('');
  const actionBusy = useRef(false);

  useEffect(() => {
    setPage(1);
  }, [search, categoryId, status, sortBy]);

  const {
    data,
    isLoading: itemsLoading,
    isFetching,
    refetch,
  } = useItemListing({
    menuId,
    categoryId: categoryId || undefined,
    search: search || undefined,
    status,
    page,
    pageSize: PAGE_SIZE,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const sortedItems = useMemo(() => {
    const list = items.slice();
    if (sortBy === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'price') list.sort((a, b) => a.price - b.price);
    else if (sortBy === 'category') {
      list.sort((a, b) =>
        (a.category_name || '').localeCompare(b.category_name || ''),
      );
    }
    return list;
  }, [items, sortBy]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const allOnPageSelected =
    sortedItems.length > 0 &&
    sortedItems.every((item) => selectedIds.includes(item.id));

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds((prev) => [
        ...new Set([...prev, ...sortedItems.map((i) => i.id)]),
      ]);
    } else {
      const pageIdSet = new Set(sortedItems.map((i) => i.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)));
    }
  };

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((x) => x !== id),
    );
  };

  const clearFilters = () => {
    setSearchInput('');
    setCategoryId('');
    setStatus('all');
    setSortBy('all');
    setPage(1);
  };

  const handleRefresh = () => {
    void refetchMenu();
    void refetch();
  };

  const runBulkAction = async (action: BulkAction) => {
    if (!action || actionBusy.current) return;

    if (action === 'clear_selection') {
      setSelectedIds([]);
      setActionValue('');
      return;
    }

    if (!selectedIds.length) {
      toast.error('Select at least one item first');
      setActionValue('');
      return;
    }

    if (!menuId) {
      toast.error('Menu is not ready');
      setActionValue('');
      return;
    }

    actionBusy.current = true;
    try {
      const payload =
        action === 'activate'
          ? selectedIds.map((id) => ({ id, is_active: true }))
          : action === 'deactivate'
            ? selectedIds.map((id) => ({ id, is_active: false }))
            : action === 'mark_out_of_stock'
              ? selectedIds.map((id) => ({ id, is_available: false }))
              : selectedIds.map((id) => ({ id, is_available: true }));

      await availabilityMutation.mutateAsync(payload);
      toast.success(`Updated ${selectedIds.length} item(s)`);
      setSelectedIds([]);
      void refetch();
    } catch {
      toast.error('Could not update selected items');
    } finally {
      actionBusy.current = false;
      setActionValue('');
    }
  };

  const updateItemFlags = async (
    itemId: string,
    patch: { is_available?: boolean; is_favourite?: boolean; is_active?: boolean },
  ) => {
    if (!menuId) {
      toast.error('Menu is not ready');
      return;
    }
    try {
      await availabilityMutation.mutateAsync([{ id: itemId, ...patch }]);
      void refetch();
    } catch {
      toast.error('Could not update item');
    }
  };

  const isLoading = menuLoading || (itemsLoading && !data);

  const categoryOptions = useMemo(
    () => [
      { label: 'All Categories', value: '' },
      ...categories.map((c) => ({ label: c.name, value: c.id })),
    ],
    [categories],
  );

  const statusOptions = [
    { label: 'All Statuses', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
    { label: 'In Stock', value: 'in_stock' },
    { label: 'Out Of Stock', value: 'out_of_stock' },
  ];

  const sortOptions = [
    { label: 'Default', value: 'all' },
    { label: 'Name', value: 'name' },
    { label: 'Category', value: 'category' },
    { label: 'Price', value: 'price' },
  ];

  const actionOptions = [
    { label: 'Action', value: '' },
    { label: 'Mark Active', value: 'activate' },
    { label: 'Mark Inactive', value: 'deactivate' },
    { label: 'Mark In Stock', value: 'mark_in_stock' },
    { label: 'Mark Out Of Stock', value: 'mark_out_of_stock' },
    { label: 'Clear Selection', value: 'clear_selection' },
  ];

  const pageNumbers = useMemo(() => {
    const maxButtons = 7;
    if (totalPages <= maxButtons) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = new Set<number>([1, totalPages, currentPage]);
    for (let i = currentPage - 1; i <= currentPage + 1; i += 1) {
      if (i >= 1 && i <= totalPages) pages.add(i);
    }
    return Array.from(pages).sort((a, b) => a - b);
  }, [totalPages, currentPage]);

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    Boolean(categoryId) ||
    status !== 'all' ||
    sortBy !== 'all';

  return (
    <div className="flex flex-col h-[calc(100vh-124px)] overflow-hidden bg-white">
      <div className="shrink-0 px-4 md:px-6 py-4 border-b border-gray-200 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Item Listing</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {isLoading ? 'Loading…' : `${total} Items`}
            {selectedIds.length ? ` · ${selectedIds.length} selected` : ''}
            {isFetching && !isLoading ? ' · refreshing' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate(sectionPath(pathname, 'menu-configuration/add-item'))}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            className="cursor-pointer"
          >
            Add Item
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(OPERATIONS_BASE)}
            leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
            className="cursor-pointer"
            title="Back to Operations"
          >
            Back
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#F7F7F8]">
        <div className="mb-3 bg-white border border-gray-200 rounded-xl shadow-sm p-2.5">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2 min-w-0">
            <div className="relative w-full lg:max-w-[240px] shrink-0">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name / code"
                className="w-full h-8 pl-8 pr-3 rounded-md border border-gray-300 bg-white text-[11px] font-medium text-gray-700 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#7B1125] focus:border-[#7B1125]"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-1 gap-2 min-w-0">
              <div className="min-w-0 lg:w-[160px]">
                <CustomSelect
                  options={categoryOptions}
                  value={categoryId}
                  onChange={(e) => setCategoryId(String(e.target.value))}
                  height="32px"
                  isSearch
                  className="rounded-md !text-[11px] !leading-none font-medium"
                />
              </div>

              <div className="min-w-0 lg:w-[150px]">
                <CustomSelect
                  options={statusOptions}
                  value={status}
                  onChange={(e) => setStatus(String(e.target.value) as StatusFilter)}
                  height="32px"
                  className="rounded-md !text-[11px] !leading-none font-medium"
                />
              </div>

              <div className="min-w-0 lg:w-[170px] flex items-center gap-1.5">
                <span className="hidden xl:inline text-[11px] font-semibold text-gray-500 shrink-0">
                  Sort By
                </span>
                <div className="min-w-0 flex-1">
                  <CustomSelect
                    options={sortOptions}
                    value={sortBy}
                    onChange={(e) => setSortBy(String(e.target.value) as SortKey)}
                    height="32px"
                    className="rounded-md !text-[11px] !leading-none font-medium"
                  />
                </div>
              </div>

              <div className="min-w-0 lg:w-[160px]">
                <CustomSelect
                  options={actionOptions}
                  value={actionValue}
                  onChange={(e) => {
                    const next = String(e.target.value) as BulkAction;
                    setActionValue(next);
                    void runBulkAction(next);
                  }}
                  height="32px"
                  className="rounded-md !text-[11px] !leading-none font-medium"
                  disabled={availabilityMutation.isPending}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-md border border-gray-200 bg-white text-[11px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                title="Refresh"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center justify-center h-8 px-2.5 rounded-md border border-gray-200 bg-white text-[11px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Show All
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wide">
                  <th className="px-3 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      className="rounded border-gray-300 text-[#7B1125] focus:ring-[#7B1125]"
                      aria-label="Select all items on page"
                    />
                  </th>
                  <th className="px-3 py-3">Name</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Short Code</th>
                  <th className="px-3 py-3">Price (₹)</th>
                  <th className="px-3 py-3 text-center">Favorite</th>
                  <th className="px-3 py-3">Stock Status</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-gray-500">
                      Loading items…
                    </td>
                  </tr>
                ) : sortedItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-gray-500">
                      No items found
                    </td>
                  </tr>
                ) : (
                  sortedItems.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      selected={selectedIds.includes(item.id)}
                      onSelect={toggleSelect}
                      onToggleFavorite={() =>
                        void updateItemFlags(item.id, {
                          is_favourite: !item.is_favourite,
                        })
                      }
                      onStockChange={(available) =>
                        void updateItemFlags(item.id, { is_available: available })
                      }
                      onEdit={() =>
                        navigate(sectionPath(pathname, `menu-configuration/items/${item.id}/edit`))
                      }
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-gray-100 flex justify-end gap-1.5">
              {pageNumbers.map((n, idx) => {
                const prev = pageNumbers[idx - 1];
                const showEllipsis = prev != null && n - prev > 1;
                return (
                  <span key={n} className="inline-flex items-center gap-1.5">
                    {showEllipsis && (
                      <span className="text-[11px] text-gray-400 px-0.5">…</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setPage(n)}
                      className={`w-8 h-8 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                        n === currentPage
                          ? 'bg-gray-700 text-white'
                          : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {n}
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ItemRow({
  item,
  selected,
  onSelect,
  onToggleFavorite,
  onStockChange,
  onEdit,
}: {
  item: ItemRecord;
  selected: boolean;
  onSelect: (id: string, checked: boolean) => void;
  onToggleFavorite: () => void;
  onStockChange: (available: boolean) => void;
  onEdit: () => void;
}) {
  const outOfStock = item.is_available === false;

  return (
    <tr className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50/60">
      <td className="px-3 py-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onSelect(item.id, e.target.checked)}
          className="rounded border-gray-300 text-[#7B1125] focus:ring-[#7B1125]"
          aria-label={`Select ${item.name}`}
        />
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              item.is_active === false ? 'bg-gray-300' : 'bg-emerald-500'
            }`}
          />
          <span className="text-[12.5px] font-semibold text-gray-900 truncate">
            {item.name}
          </span>
        </div>
      </td>
      <td className="px-3 py-3">
        {item.category_name ? (
          <span className="inline-flex max-w-[180px] truncate rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
            {item.category_name}
          </span>
        ) : (
          <span className="text-[11px] text-gray-400 italic">—</span>
        )}
      </td>
      <td className="px-3 py-3 text-[12px] text-gray-600">
        {item.short_code || '—'}
      </td>
      <td className="px-3 py-3 text-[12.5px] font-semibold text-gray-800">
        {formatPrice(item.price ?? 0)}
      </td>
      <td className="px-3 py-3 text-center">
        <button
          type="button"
          onClick={onToggleFavorite}
          className="p-1 rounded-md hover:bg-amber-50 cursor-pointer mx-auto"
          aria-label={item.is_favourite ? 'Unfavorite' : 'Favorite'}
        >
          <Star
            className={`w-4 h-4 ${
              item.is_favourite
                ? 'fill-amber-400 text-amber-400'
                : 'text-gray-300'
            }`}
          />
        </button>
      </td>
      <td className="px-3 py-3">
        <div className="w-[140px]">
          <CustomSelect
            options={[
              { label: 'In Stock', value: 'in' },
              { label: 'Out Of Stock', value: 'out' },
            ]}
            value={outOfStock ? 'out' : 'in'}
            onChange={(e) => onStockChange(String(e.target.value) !== 'out')}
            height="30px"
            className={`rounded-md !text-[10.5px] !leading-none font-medium ${
              outOfStock ? '!bg-red-50 !border-red-200 !text-red-600' : ''
            }`}
          />
        </div>
      </td>
      <td className="px-3 py-3 text-right">
        <button
          type="button"
          onClick={onEdit}
          className="p-1.5 rounded-lg text-gray-400 hover:text-[#7B1125] hover:bg-[#FAF0F1] cursor-pointer"
          aria-label={`Edit ${item.name}`}
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      </td>
    </tr>
  );
}

export default ItemListingPage;
