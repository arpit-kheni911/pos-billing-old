import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Printer,
  Search,
  Settings2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useSalesSummaryReport } from '../hooks/useOrders';
import type { SalesSummaryRow } from '../services/order';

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

type ColumnKey =
  | 'order_no'
  | 'date'
  | 'payment_type'
  | 'order_type'
  | 'area_type'
  | 'my_amount'
  | 'discount'
  | 'delivery_charge'
  | 'round_off'
  | 'additional_charge'
  | 'other_deduction'
  | 'cut_off'
  | 'cgst'
  | 'sgst'
  | 'waived_off'
  | 'total'
  | 'assign_to'
  | 'biller_name'
  | 'reason'
  | 'tip'
  | 'total_with_tip';

type ColumnDef = {
  key: ColumnKey;
  label: string;
  align?: 'left' | 'right';
  money?: boolean;
};

const ALL_COLUMNS: ColumnDef[] = [
  { key: 'order_no', label: 'Order No.' },
  { key: 'date', label: 'Date' },
  { key: 'payment_type', label: 'Payment Type' },
  { key: 'order_type', label: 'Order Type' },
  { key: 'area_type', label: 'Area Type' },
  { key: 'my_amount', label: 'My Amount (₹)', align: 'right', money: true },
  { key: 'discount', label: 'Discount (₹)', align: 'right', money: true },
  {
    key: 'delivery_charge',
    label: 'Delivery Charge (₹)',
    align: 'right',
    money: true,
  },
  { key: 'round_off', label: 'ROUND OFF (₹)', align: 'right', money: true },
  {
    key: 'additional_charge',
    label: 'Additional Charge (₹)',
    align: 'right',
    money: true,
  },
  {
    key: 'other_deduction',
    label: 'Other Deduction Charge (₹)',
    align: 'right',
    money: true,
  },
  { key: 'cut_off', label: 'Cut off (₹)', align: 'right', money: true },
  { key: 'cgst', label: 'CGST (A) (₹)', align: 'right', money: true },
  { key: 'sgst', label: 'SGST (A) (₹)', align: 'right', money: true },
  { key: 'waived_off', label: 'Waived off (₹)', align: 'right', money: true },
  { key: 'total', label: 'Total (₹)', align: 'right', money: true },
  { key: 'assign_to', label: 'Assign to' },
  { key: 'biller_name', label: 'Biller Name' },
  { key: 'reason', label: 'Reason' },
  { key: 'tip', label: 'Tip (₹)', align: 'right', money: true },
  {
    key: 'total_with_tip',
    label: 'Total + Tip (₹)',
    align: 'right',
    money: true,
  },
];

const DEFAULT_VISIBLE: ColumnKey[] = [
  'order_no',
  'date',
  'payment_type',
  'order_type',
  'area_type',
  'my_amount',
  'discount',
  'delivery_charge',
  'round_off',
  'additional_charge',
  'cgst',
  'sgst',
  'waived_off',
  'total',
  'assign_to',
  'biller_name',
  'reason',
  'tip',
  'total_with_tip',
];

const COLS_STORAGE_KEY = 'pos-billing.sales-summary.columns';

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

function cellValue(row: SalesSummaryRow, key: ColumnKey): string | number {
  switch (key) {
    case 'order_no':
      return row.order_no ?? '—';
    case 'date':
      return displayDate(String(row.date).slice(0, 10));
    case 'payment_type':
      return row.payment_type || '—';
    case 'order_type':
      return row.order_type || '—';
    case 'area_type':
      return row.area_type || '—';
    case 'my_amount':
      return row.my_amount;
    case 'discount':
      return row.discount;
    case 'delivery_charge':
      return row.delivery_charge;
    case 'round_off':
      return row.round_off;
    case 'additional_charge':
      return row.additional_charge;
    case 'other_deduction':
      return row.other_deduction;
    case 'cut_off':
      return row.cut_off;
    case 'cgst':
      return row.cgst;
    case 'sgst':
      return row.sgst;
    case 'waived_off':
      return row.waived_off;
    case 'total':
      return row.total;
    case 'assign_to':
      return row.assign_to || '—';
    case 'biller_name':
      return row.biller_name || '—';
    case 'reason':
      return row.reason || '—';
    case 'tip':
      return row.tip;
    case 'total_with_tip':
      return row.total_with_tip;
    default:
      return '—';
  }
}

export default function SalesSummaryReportPage() {
  const today = shiftDate(0);
  const [chartOpen, setChartOpen] = useState(true);
  const [colsOpen, setColsOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement | null>(null);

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

  const { data, isLoading, isFetching, error } = useSalesSummaryReport(queryParams);

  const visibleColumns = useMemo(
    () => ALL_COLUMNS.filter((c) => visibleKeys.includes(c.key)),
    [visibleKeys],
  );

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
        if (prev.length <= 3) {
          toast.error('Keep at least 3 columns visible');
          return prev;
        }
        return prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const exportCsv = () => {
    if (!data?.rows?.length) {
      toast.error('No rows to export');
      return;
    }
    const headers = visibleColumns.map((c) => c.label);
    const lines = [
      headers.join(','),
      ...data.rows.map((row) =>
        visibleColumns
          .map((col) => {
            const raw = cellValue(row, col.key);
            const text = col.money ? money(Number(raw) || 0) : String(raw ?? '');
            return `"${text.replace(/"/g, '""')}"`;
          })
          .join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales-summary-${filters.from}-${filters.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const chartData = useMemo(
    () =>
      (data?.chart || []).map((p) => ({
        ...p,
        label: displayDate(p.date),
      })),
    [data?.chart],
  );

  return (
    <div
      id="sales-summary-report"
      className="flex h-[calc(100%+1.5rem)] flex-col overflow-hidden bg-[#FBFAFD] -m-3 sm:h-[calc(100%+2rem)] sm:-m-4 md:h-[calc(100%+2.5rem)] md:-m-5"
    >
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #sales-summary-report, #sales-summary-report * { visibility: visible !important; }
          #sales-summary-report { position: absolute; inset: 0; padding: 0; background: white; }
          .report-no-print { display: none !important; }
        }
      `}</style>

      <div className="flex min-h-0 flex-1 flex-col">
        {/* Header */}
        <div className="flex shrink-0 flex-col justify-between gap-2 border-b border-gray-200 bg-white px-3 py-2 select-none lg:h-[56px] lg:flex-row lg:items-center lg:py-0 report-no-print">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FAF0F1] text-[#7B1125]">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-[14px] font-bold text-gray-900">Sales Summary</h1>
              <p className="text-[10px] font-medium text-gray-400">
                Sales Report : From {reportLabel}
              </p>
            </div>
            {(isLoading || isFetching) && (
              <Loader2 className="h-4 w-4 animate-spin text-[#7B1125]" />
            )}
          </div>
        </div>

        {/* Chart */}
        <div className="shrink-0 border-b border-gray-200 bg-white">
          <button
            type="button"
            onClick={() => setChartOpen((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-2 text-left report-no-print"
          >
            <span className="text-[12px] font-bold text-gray-800">Sales Summary</span>
            {chartOpen ? (
              <ChevronUp className="h-4 w-4 text-gray-500" />
            ) : (
              <ChevronDown className="h-4 w-4 text-gray-500" />
            )}
          </button>
          {chartOpen && (
            <div className="h-44 px-2 pb-3 sm:h-52">
              {chartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-[11px] text-gray-400">
                  No chart data for this range
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#7B1125" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#7B1125" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#6b7280' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#6b7280' }}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                      tickFormatter={(v) =>
                        Number(v) >= 1000
                          ? `${Math.round(Number(v) / 1000)}k`
                          : String(v)
                      }
                    />
                    <Tooltip
                      formatter={(value) => [`₹${money(Number(value) || 0)}`, 'Sales']}
                      contentStyle={{
                        fontSize: 11,
                        borderRadius: 8,
                        borderColor: '#e5e7eb',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="#7B1125"
                      strokeWidth={2}
                      fill="url(#salesFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          )}
        </div>

        {/* Toolbar */}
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
                placeholder="Order / payment / biller…"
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
              <div className="absolute left-0 z-30 mt-1 max-h-64 w-56 overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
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
            Yesterday Sales
          </button>
          <button
            type="button"
            onClick={() => applyPreset(today)}
            className="h-9 rounded-md border border-[#7B1125]/20 bg-[#FAF0F1] px-3 text-[11px] font-bold text-[#7B1125] hover:bg-[#F6E5E8]"
          >
            Today Sales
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
          Sales Report : From {reportLabel}
        </div>

        {/* Table */}
        <div className="min-h-0 flex-1 overflow-auto">
          {error ? (
            <p className="p-6 text-center text-[12px] text-red-600">
              Could not load sales summary. Check API / permissions.
            </p>
          ) : isLoading && !data ? (
            <div className="flex h-40 items-center justify-center text-gray-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : (
            <table className="w-full min-w-[1100px] border-collapse text-[11px]">
              <thead className="sticky top-0 z-10 bg-gray-100 text-gray-700">
                <tr className="border-b border-gray-200">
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
                  <tr className="bg-gray-50 font-bold text-gray-900">
                    {visibleColumns.map((col) => {
                      const t = data.totals;
                      let value: string | number = '—';
                      if (col.key === 'order_no') value = `Total (${t.orders})`;
                      else if (col.key === 'my_amount') value = t.my_amount;
                      else if (col.key === 'discount') value = t.discount;
                      else if (col.key === 'delivery_charge')
                        value = t.delivery_charge;
                      else if (col.key === 'round_off') value = t.round_off;
                      else if (col.key === 'additional_charge')
                        value = t.additional_charge;
                      else if (col.key === 'other_deduction')
                        value = t.other_deduction;
                      else if (col.key === 'cut_off') value = t.cut_off;
                      else if (col.key === 'cgst') value = t.cgst;
                      else if (col.key === 'sgst') value = t.sgst;
                      else if (col.key === 'waived_off') value = t.waived_off;
                      else if (col.key === 'total') value = t.total;
                      else if (col.key === 'tip') value = t.tip;
                      else if (col.key === 'total_with_tip')
                        value = t.total_with_tip;
                      return (
                        <td
                          key={col.key}
                          className={`whitespace-nowrap px-3 py-2 ${
                            col.align === 'right'
                              ? 'text-right tabular-nums'
                              : 'text-left'
                          }`}
                        >
                          {col.money && typeof value === 'number'
                            ? money(value)
                            : value}
                        </td>
                      );
                    })}
                  </tr>
                )}

                {(data?.rows || []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={visibleColumns.length}
                      className="px-4 py-10 text-center text-gray-400"
                    >
                      No sales for this date range
                    </td>
                  </tr>
                ) : (
                  (data?.rows || []).map((row) => (
                    <tr
                      key={row.id}
                      className={`text-gray-700 hover:bg-gray-50/80 ${
                        row.status === 'cancelled' ? 'opacity-60' : ''
                      }`}
                    >
                      {visibleColumns.map((col) => {
                        const raw = cellValue(row, col.key);
                        return (
                          <td
                            key={col.key}
                            className={`whitespace-nowrap px-3 py-2 ${
                              col.align === 'right'
                                ? 'text-right tabular-nums'
                                : 'text-left'
                            }`}
                          >
                            {col.money ? money(Number(raw) || 0) : raw}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
