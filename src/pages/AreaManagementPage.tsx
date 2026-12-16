import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { OPERATIONS_BASE } from '../utils/sectionPath';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  Globe2,
  Pencil,
  Plus,
  UtensilsCrossed,
  Armchair,
} from 'lucide-react';
import { Button } from '../components/button/Button';
import { TableFormDrawer } from '../components/table-view/TableFormDrawer';
import { AreaFormDrawer } from '../components/table-view/AreaFormDrawer';
import {
  useOutletId,
  useTableAreas,
  useTables,
} from '../hooks/useBillingData';
import { tableService } from '../services/table';
import type { AreaType, OutletTableRecord, TableAreaRecord } from '../services/table';

const TABLE_PAGE_SIZE = 15;

type ViewTab = 'areas' | 'tables';

function isOnlineArea(areaType: AreaType) {
  const key = String(areaType || '').toLowerCase();
  return (
    key === 'delivery' ||
    key === 'aggregator' ||
    key.includes('online') ||
    key.includes('delivery') ||
    key.includes('swiggy') ||
    key.includes('zomato')
  );
}

function areaTypeLabel(areaType: AreaType) {
  return isOnlineArea(areaType) ? 'Online' : 'Offline';
}

export function AreaManagementPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const outletId = useOutletId();

  const initialTab: ViewTab =
    searchParams.get('tab') === 'tables' ? 'tables' : 'areas';
  const [tab, setTab] = useState<ViewTab>(initialTab);

  const {
    data: areas = [],
    isLoading: areasLoading,
    refetch: refetchAreas,
  } = useTableAreas();
  const { data: activeTables = [], isLoading: activeTablesLoading, refetch: refetchActiveTables } =
    useTables();

  const {
    data: allTables = [],
    isLoading: allTablesLoading,
    refetch: refetchAllTables,
  } = useQuery({
    queryKey: ['billing-tables', 'all', outletId],
    enabled: !!outletId,
    queryFn: async () => {
      const res = await tableService.getList({ outlet_id: outletId });
      return (res.data ?? []) as OutletTableRecord[];
    },
  });

  const [tablePage, setTablePage] = useState(1);
  const [tableDrawerOpen, setTableDrawerOpen] = useState(false);
  const [editTableId, setEditTableId] = useState<string | null>(null);
  const [areaDrawerOpen, setAreaDrawerOpen] = useState(false);
  const [editAreaId, setEditAreaId] = useState<string | null>(null);

  const tablesByArea = useMemo(() => {
    const map = new Map<string, OutletTableRecord[]>();
    for (const table of activeTables) {
      if (!table.area_id) continue;
      const list = map.get(table.area_id) || [];
      list.push(table);
      map.set(table.area_id, list);
    }
    return map;
  }, [activeTables]);

  const unassignedCount = useMemo(
    () => allTables.filter((t) => !t.area_id).length,
    [allTables],
  );

  const totalTablePages = Math.max(1, Math.ceil(allTables.length / TABLE_PAGE_SIZE));
  const currentTablePage = Math.min(tablePage, totalTablePages);
  const pageTables = allTables.slice(
    (currentTablePage - 1) * TABLE_PAGE_SIZE,
    currentTablePage * TABLE_PAGE_SIZE,
  );

  const switchTab = (next: ViewTab) => {
    setTab(next);
    setSearchParams(next === 'tables' ? { tab: 'tables' } : {}, { replace: true });
    if (next === 'tables') setTablePage(1);
  };

  const openCreateTable = () => {
    setEditTableId(null);
    setTableDrawerOpen(true);
  };

  const openEditTable = (id: string) => {
    setEditTableId(id);
    setTableDrawerOpen(true);
  };

  const openCreateArea = () => {
    setEditAreaId(null);
    setAreaDrawerOpen(true);
  };

  const openEditArea = (id: string) => {
    setEditAreaId(id);
    setAreaDrawerOpen(true);
  };

  const refreshAreasAndTables = () => {
    void refetchAreas();
    void refetchActiveTables();
    void refetchAllTables();
    void queryClient.invalidateQueries({ queryKey: ['billing-area-dropdown'] });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-124px)] overflow-hidden bg-white">
      <div className="shrink-0 px-4 md:px-6 py-4 border-b border-gray-200 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">
            {tab === 'areas' ? 'Area Listing' : 'Table Listing'}
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {tab === 'areas'
              ? areasLoading
                ? 'Loading…'
                : `${areas.length} areas configured`
              : allTablesLoading
                ? 'Loading…'
                : `${allTables.length} tables · ${unassignedCount} unassigned`}
          </p>
        </div>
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

      <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#F7F7F8]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full bg-gray-200/80 p-1">
            <button
              type="button"
              onClick={() => switchTab('areas')}
              className={`px-4 py-1.5 rounded-full text-[12px] font-semibold cursor-pointer transition-all ${
                tab === 'areas'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              Areas
            </button>
            <button
              type="button"
              onClick={() => switchTab('tables')}
              className={`px-4 py-1.5 rounded-full text-[12px] font-semibold cursor-pointer transition-all ${
                tab === 'tables'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              Tables
            </button>
          </div>

          {tab === 'areas' ? (
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateArea}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              className="cursor-pointer"
              disabled={!outletId}
            >
              Add Area
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateTable}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              className="cursor-pointer"
              disabled={!outletId}
            >
              Add Table
            </Button>
          )}
        </div>

        {tab === 'areas' ? (
          <AreasTable
            areas={areas}
            tablesByArea={tablesByArea}
            isLoading={areasLoading || activeTablesLoading}
            onEdit={openEditArea}
          />
        ) : (
          <TablesTable
            tables={pageTables}
            isLoading={allTablesLoading}
            totalPages={totalTablePages}
            currentPage={currentTablePage}
            onPageChange={setTablePage}
            onEdit={openEditTable}
          />
        )}
      </div>

      {outletId && (
        <>
          <AreaFormDrawer
            open={areaDrawerOpen}
            editId={editAreaId}
            outletId={outletId}
            onClose={() => {
              setAreaDrawerOpen(false);
              setEditAreaId(null);
            }}
            onSaved={() => {
              refreshAreasAndTables();
              setAreaDrawerOpen(false);
              setEditAreaId(null);
            }}
          />
          <TableFormDrawer
            open={tableDrawerOpen}
            editId={editTableId}
            outletId={outletId}
            onClose={() => {
              setTableDrawerOpen(false);
              setEditTableId(null);
            }}
            onSaved={() => {
              refreshAreasAndTables();
              setTableDrawerOpen(false);
              setEditTableId(null);
            }}
          />
        </>
      )}
    </div>
  );
}

function AreasTable({
  areas,
  tablesByArea,
  isLoading,
  onEdit,
}: {
  areas: TableAreaRecord[];
  tablesByArea: Map<string, OutletTableRecord[]>;
  isLoading: boolean;
  onEdit: (id: string) => void;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wide">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Total Tables</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Tables</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-500">
                  Loading areas…
                </td>
              </tr>
            ) : areas.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-500">
                  No areas configured
                </td>
              </tr>
            ) : (
              areas.map((area) => {
                const tables = tablesByArea.get(area.id) || [];
                const online = isOnlineArea(area.area_type);
                return (
                  <tr
                    key={area.id}
                    className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50/60"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 min-w-0">
                        {online ? (
                          <Globe2 className="w-4 h-4 text-indigo-500 shrink-0" />
                        ) : (
                          <UtensilsCrossed className="w-4 h-4 text-[#7B1125] shrink-0" />
                        )}
                        <span className="text-[13px] font-semibold text-gray-900 truncate">
                          {area.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          online
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {areaTypeLabel(area.area_type)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[12.5px] text-gray-600">
                      {area.table_count ?? tables.length}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          area.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {area.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {tables.length === 0 ? (
                        <span className="text-[12px] italic text-gray-400">
                          No tables assigned
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5 max-w-[360px]">
                          {tables.map((table) => (
                            <span
                              key={table.id}
                              className="inline-flex rounded-md bg-gray-100 px-2 py-0.5 text-[10.5px] font-medium text-gray-700"
                            >
                              {table.table_no}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onEdit(area.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-[#7B1125] hover:bg-[#FAF0F1] cursor-pointer"
                        aria-label={`Edit ${area.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TablesTable({
  tables,
  isLoading,
  totalPages,
  currentPage,
  onPageChange,
  onEdit,
}: {
  tables: OutletTableRecord[];
  isLoading: boolean;
  totalPages: number;
  currentPage: number;
  onPageChange: (page: number) => void;
  onEdit: (id: string) => void;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wide">
              <th className="px-4 py-3">Table Name</th>
              <th className="px-4 py-3">No. Of Persons</th>
              <th className="px-4 py-3">Area</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-gray-500">
                  Loading tables…
                </td>
              </tr>
            ) : tables.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-gray-500">
                  No tables found
                </td>
              </tr>
            ) : (
              tables.map((table) => (
                <tr
                  key={table.id}
                  className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50/60"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Armchair className="w-4 h-4 text-gray-400 shrink-0" />
                      <span className="text-[13px] font-bold uppercase text-gray-900 truncate">
                        {table.table_no}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[12.5px] text-gray-600">
                    {table.capacity != null ? table.capacity : '—'}
                  </td>
                  <td className="px-4 py-3">
                    {table.area_name ? (
                      <span className="inline-flex rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                        {table.area_name}
                      </span>
                    ) : (
                      <span className="text-[12px] italic text-gray-400">Unassigned</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        table.is_active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {table.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onEdit(table.id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-[#7B1125] hover:bg-[#FAF0F1] cursor-pointer"
                      aria-label={`Edit ${table.table_no}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="px-4 py-3 border-t border-gray-100 flex justify-end gap-1.5">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onPageChange(n)}
              className={`w-8 h-8 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                n === currentPage
                  ? 'bg-gray-700 text-white'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default AreaManagementPage;
