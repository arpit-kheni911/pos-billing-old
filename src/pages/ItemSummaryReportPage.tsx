import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Loader2,
  Package,
  Printer,
  Search,
  Settings2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useItemSummaryReport } from '../hooks/useOrders';

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const shiftDate = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDate(date);
};

const displayDate = (value: string) => {
  const [year, month, day] = String(value || '').split('-');
  if (!year || !month || !day) return value || '—';
  return `${day}-${month}-${year}`;
};

const money = (value: number) =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const qtyFmt = (value: number) =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

type ColumnKey = 'item' | 'code' | 'qty' | 'total';

type ColumnDef = {
  key: ColumnKey;
  label: string;
  align?: 'left' | 'right';
};

const ALL_COLUMNS: ColumnDef[] = [
  { key: 'item', label: 'Item' },
  { key: 'code', label: 'Code' },
  { key: 'qty', label: 'Qty.', align: 'right' },
  { key: 'total', label: 'Total (₹)', align: 'right' },
];

const DEFAULT_VISIBLE: ColumnKey[] = ['item', 'qty', 'total'];
const COLS_STORAGE_KEY = 'pos-billing.item-summary.columns';

function loadVisibleColumns(): ColumnKey[] {
  try {
    const raw = localStorage.getItem(COLS_STORAGE_KEY);
    if (!raw) return DEFAULT_VISIBLE;
    const parsed = JSON.parse(raw) as ColumnKey[];
    if (!Array.isArray(parsed) || !parsed.length) return DEFAULT_VISIBLE;
    const allowed = new Set(ALL_COLUMNS.map((c) => c.key));
    const filtered = parsed.filter((k) => allowed.has(k));
    return filtered.length ? filtered : DEFAULT_VISIBLE;
  } catch {
    return DEFAULT_VISIBLE;
  }
}

export default function ItemSummaryReportPage() {
  const today = shiftDate(0);
  const [colsOpen, setColsOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const [draft, setDraft] = useState({
    from: today,
    to: today,
    order_type: '',
    search: '',
  });
  const [filters, setFilters] = useState(draft);
  const [visibleKeys, setVisibleKeys] = useState<ColumnKey[]>(loadVisibleColumns);

  const queryParams = useMemo(
    () => ({
      from: filters.from,
      to: filters.to,
      order_type: filters.order_type || undefined,
      search: filters.search.trim() || undefined,
    }),
    [filters],
  );

  const { data, isLoading, isFetching, error } = useItemSummaryReport(queryParams);

  const visibleColumns = useMemo(
    () => ALL_COLUMNS.filter((c) => visibleKeys.includes(c.key)),
    [visibleKeys],
  );

  const colSpan = 1 + visibleColumns.length;

  const reportLabel = useMemo(() => {
    if (filters.from === filters.to) return displayDate(filters.from);
    return `${displayDate(filters.from)} to ${displayDate(filters.to)}`;
  }, [filters.from, filters.to]);

  useEffect(() => {
    localStorage.setItem(COLS_STORAGE_KEY, JSON.stringify(visibleKeys));
  }, [visibleKeys]);

  useEffect(() => {
    if (!colsOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!colsRef.current?.contains(e.target as Node)) setColsOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [colsOpen]);

  const applyPreset = (date: string) => {
    const next = { from: date, to: date, order_type: '', search: '' };
    setDraft(next);
    setFilters(next);
  };

  const runSearch = () => {
    if (!draft.from || !draft.to || draft.from > draft.to) {
      toast.error('Select a valid From and To date');
      return;
    }
    setFilters({ ...draft, search: draft.search.trim() });
  };

  const toggleColumn = (key: ColumnKey) => {
    setVisibleKeys((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 1) {
          toast.error('Keep at least 1 column visible');
          return prev;
        }
        return prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const catKey = (categoryId: string | null, name: string) =>
    categoryId || `name:${name}`;

  const toggleCategory = (key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const exportCsv = () => {
    if (!data?.categories?.length) {
      toast.error('No rows to export');
      return;
    }
    const headers = ['Category', ...visibleColumns.map((c) => c.label)];
    const lines = [headers.join(',')];

    const pushRow = (cells: (string | number)[]) => {
      lines.push(
        cells.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','),
      );
    };

    const blankItemCells = () =>
      visibleColumns.map((col) => {
        if (col.key === 'item') return '-';
        if (col.key === 'code') return '';
        if (col.key === 'qty') return qtyFmt(data.totals.quantity);
        if (col.key === 'total') return money(data.totals.total);
        return '';
      });

    pushRow(['Total', ...blankItemCells()]);

    for (const cat of data.categories) {
      pushRow([
        cat.category_name,
        ...visibleColumns.map((col) => {
          if (col.key === 'item') return '';
          if (col.key === 'code') return '';
          if (col.key === 'qty') return qtyFmt(cat.quantity);
          if (col.key === 'total') return money(cat.total);
          return '';
        }),
      ]);
      for (const item of cat.items) {
        pushRow([
          '',
          ...visibleColumns.map((col) => {
            if (col.key === 'item') return item.name;
            if (col.key === 'code') return item.code || '';
            if (col.key === 'qty') return qtyFmt(item.quantity);
            if (col.key === 'total') return money(item.total);
            return '';
          }),
        ]);
      }
      pushRow([
        'Sub Total',
        ...visibleColumns.map((col) => {
          if (col.key === 'item') return '-';
          if (col.key === 'code') return '';
          if (col.key === 'qty') return qtyFmt(cat.quantity);
          if (col.key === 'total') return money(cat.total);
          return '';
        }),
      ]);
    }

    const blob = new Blob([lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `item-report-${filters.from}-${filters.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderMetricCells = (
    qty: number,
    total: number,
    itemLabel: string,
    code = '',
  ) =>
    visibleColumns.map((col) => {
      let value: string = '';
      if (col.key === 'item') value = itemLabel;
      else if (col.key === 'code') value = code;
      else if (col.key === 'qty') value = qtyFmt(qty);
      else if (col.key === 'total') value = money(total);
      return (
        <td
          key={col.key}
          className={`whitespace-nowrap px-3 py-2 ${
            col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
          }`}
        >
          {value}
        </td>
      );
    });

  return (
    <div
      id="item-summary-report"
      className="flex h-[calc(100%+1.5rem)] flex-col overflow-hidden bg-[#FBFAFD] -m-3 sm:h-[calc(100%+2rem)] sm:-m-4 md:h-[calc(100%+2.5rem)] md:-m-5"
    >
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #item-summary-report, #item-summary-report * { visibility: visible !important; }
          #item-summary-report { position: absolute; inset: 0; padding: 0; background: white; }
          .report-no-print { display: none !important; }
        }
      `}</style>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-col justify-between gap-2 border-b border-gray-200 bg-white px-3 py-2 select-none lg:h-[56px] lg:flex-row lg:items-center lg:py-0 report-no-print">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FAF0F1] text-[#7B1125]">
              <Package className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-[14px] font-bold text-gray-900">Item Report</h1>
              <p className="text-[10px] font-medium text-gray-400">
                Item Report : From {reportLabel}
              </p>
            </div>
            {(isLoading || isFetching) && (
              <Loader2 className="h-4 w-4 animate-spin text-[#7B1125]" />
            )}
          </div>
          <button
            type="button"
            disabled
            title="Print configuration will be available later"
            className="h-9 cursor-not-allowed rounded-md border border-gray-200 bg-gray-50 px-3 text-[11px] font-bold text-gray-300"
          >
            Print Configuration
          </button>
        </div>

        <div className="flex shrink-0 flex-wrap items-end gap-2 border-b border-gray-200 bg-white px-3 py-2.5 report-no-print sm:px-4">
          <label className="space-y-1">
            <span className="block text-[10px] font-bold text-gray-700">From</span>
            <input
              type="date"
              value={draft.from}
              onChange={(e) =>
                setDraft((v) => ({ ...v, from: e.target.value }))
              }
              className="h-9 rounded-md border border-gray-200 px-2 text-[11px] outline-none focus:border-[#7B1125] focus:ring-2 focus:ring-[#7B1125]/10"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] font-bold text-gray-700">To</span>
            <input
              type="date"
              value={draft.to}
              onChange={(e) => setDraft((v) => ({ ...v, to: e.target.value }))}
              className="h-9 rounded-md border border-gray-200 px-2 text-[11px] outline-none focus:border-[#7B1125] focus:ring-2 focus:ring-[#7B1125]/10"
            />
          </label>
          <label className="min-w-[130px] space-y-1">
            <span className="block text-[10px] font-bold text-gray-700">Order Type</span>
            <select
              value={draft.order_type}
              onChange={(e) =>
                setDraft((v) => ({ ...v, order_type: e.target.value }))
              }
              className="h-9 w-full rounded-md border border-gray-200 bg-white px-2 text-[11px] outline-none focus:border-[#7B1125]"
            >
              <option value="">All</option>
              <option value="dine_in">Dine In</option>
              <option value="takeaway">Pick Up</option>
              <option value="delivery">Delivery</option>
            </select>
          </label>
          <label className="min-w-[160px] flex-1 space-y-1">
            <span className="block text-[10px] font-bold text-gray-700">Search</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={draft.search}
                onChange={(e) =>
                  setDraft((v) => ({ ...v, search: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') runSearch();
                }}
                placeholder="Category / item / code…"
                className="h-9 w-full rounded-md border border-gray-200 py-0 pl-8 pr-2 text-[11px] outline-none focus:border-[#7B1125] focus:ring-2 focus:ring-[#7B1125]/10"
              />
            </div>
          </label>

          <div className="relative" ref={colsRef}>
            <button
              type="button"
              onClick={() => setColsOpen((v) => !v)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-[11px] font-bold ${
                colsOpen
                  ? 'border-[#7B1125]/30 bg-[#FAF0F1] text-[#7B1125]'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              Configure Column
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {colsOpen && (
              <div className="absolute left-0 z-30 mt-1 max-h-64 w-52 overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                {ALL_COLUMNS.map((col) => {
                  const on = visibleKeys.includes(col.key);
                  return (
                    <label
                      key={col.key}
                      className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 hover:bg-gray-50"
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => toggleColumn(col.key)}
                        className="rounded border-gray-300 text-[#7B1125] focus:ring-[#7B1125]"
                      />
                      <span className="truncate">{col.label}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={runSearch}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#7B1125] px-4 text-[11px] font-bold text-white hover:bg-[#65101F]"
          >
            <Search className="h-3.5 w-3.5" />
            Search
          </button>
          <button
            type="button"
            onClick={() => applyPreset(shiftDate(-1))}
            className="h-9 rounded-md border border-gray-200 bg-white px-3 text-[11px] font-bold text-gray-600 hover:bg-gray-50"
          >
            Yesterday
          </button>
          <button
            type="button"
            onClick={() => applyPreset(today)}
            className="h-9 rounded-md border border-[#7B1125]/20 bg-[#FAF0F1] px-3 text-[11px] font-bold text-[#7B1125] hover:bg-[#F6E5E8]"
          >
            Today
          </button>
          <button
            type="button"
            disabled
            title="Time-wise reporting will be available later"
            className="h-9 cursor-not-allowed rounded-md border border-gray-200 bg-gray-50 px-3 text-[11px] font-bold text-gray-300"
          >
            Time Wise
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-[11px] font-bold text-gray-600 hover:bg-gray-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-[11px] font-bold text-gray-600 hover:bg-gray-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Excel
          </button>
        </div>

        <div className="shrink-0 border-b border-[#7B1125]/15 bg-[#FAF0F1] px-4 py-1.5 text-[11px] font-bold text-[#7B1125]">
          Item Report : From {reportLabel}
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {error ? (
            <p className="p-6 text-center text-[12px] text-red-600">
              Could not load item report. Check API / permissions.
            </p>
          ) : isLoading && !data ? (
            <div className="flex h-40 items-center justify-center text-gray-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-[11px]">
              <thead className="sticky top-0 z-10 bg-gray-100 text-gray-700">
                <tr className="border-b border-gray-200">
                  <th className="whitespace-nowrap px-3 py-2.5 text-left font-bold">
                    Category
                  </th>
                  {visibleColumns.map((col) => (
                    <th
                      key={col.key}
                      className={`whitespace-nowrap px-3 py-2.5 font-bold ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {data?.totals && (
                  <tr className="bg-gray-100 font-bold text-gray-900">
                    <td className="whitespace-nowrap px-3 py-2">Total</td>
                    {renderMetricCells(
                      data.totals.quantity,
                      data.totals.total,
                      '-',
                    )}
                  </tr>
                )}

                {(data?.categories || []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={colSpan}
                      className="px-4 py-10 text-center text-gray-400"
                    >
                      No items sold for this date range
                    </td>
                  </tr>
                ) : (
                  (data?.categories || []).map((cat) => {
                    const key = catKey(cat.category_id, cat.category_name);
                    const isCollapsed = Boolean(collapsed[key]);
                    return (
                      <CategoryBlock
                        key={key}
                        categoryName={cat.category_name}
                        quantity={cat.quantity}
                        total={cat.total}
                        items={cat.items}
                        collapsed={isCollapsed}
                        onToggle={() => toggleCategory(key)}
                        renderMetricCells={renderMetricCells}
                        visibleColumns={visibleColumns}
                      />
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

function CategoryBlock({
  categoryName,
  quantity,
  total,
  items,
  collapsed,
  onToggle,
  renderMetricCells,
  visibleColumns,
}: {
  categoryName: string;
  quantity: number;
  total: number;
  items: { name: string; code: string; quantity: number; total: number }[];
  collapsed: boolean;
  onToggle: () => void;
  renderMetricCells: (
    qty: number,
    total: number,
    itemLabel: string,
    code?: string,
  ) => ReactNode;
  visibleColumns: ColumnDef[];
}) {
  return (
    <>
      <tr className="bg-[#FAF0F1] font-bold text-gray-900">
        <td className="whitespace-nowrap px-3 py-2">
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex items-center gap-1.5 text-left"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5 text-[#7B1125]" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-[#7B1125]" />
            )}
            {categoryName}
          </button>
        </td>
        {visibleColumns.map((col) => (
          <td
            key={col.key}
            className={`whitespace-nowrap px-3 py-2 ${
              col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
            }`}
          >
            {col.key === 'qty'
              ? qtyFmt(quantity)
              : col.key === 'total'
                ? money(total)
                : ''}
          </td>
        ))}
      </tr>

      {!collapsed &&
        items.map((item, idx) => (
          <tr
            key={`${item.name}-${item.code}-${idx}`}
            className="text-gray-700 hover:bg-gray-50/80"
          >
            <td className="whitespace-nowrap px-3 py-2 pl-8 text-gray-400">
              —
            </td>
            {renderMetricCells(
              item.quantity,
              item.total,
              item.name,
              item.code || '',
            )}
          </tr>
        ))}

      {!collapsed && (
        <tr className="bg-gray-100 font-bold text-gray-900">
          <td className="whitespace-nowrap px-3 py-2">Sub Total</td>
          {renderMetricCells(quantity, total, '-')}
        </tr>
      )}
    </>
  );
}
