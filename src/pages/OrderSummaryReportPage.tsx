import { useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Printer,
  Search,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useOrderSummaryReport } from '../hooks/useOrders';
import type { OrderSummaryReport } from '../services/order';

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
  const [year, month, day] = value.split('-');
  return `${day}-${month}-${year}`;
};

const money = (value: number) =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

type PaymentBlock = OrderSummaryReport['success'];

function PaymentSummary({
  title,
  block,
}: {
  title: string;
  block: PaymentBlock;
}) {
  return (
    <>
      <div className="border-t border-gray-200 bg-[#FAF0F1] px-4 py-2.5 text-[12px] font-bold text-[#7B1125]">
        {title} ({block.orders})
      </div>
      <table className="w-full table-fixed border-collapse text-[12px]">
        <thead>
          <tr className="h-10 border-b border-gray-200 bg-gray-50 text-gray-700">
            <th className="px-4 py-2 text-left font-bold">
              Payment Type
            </th>
            <th className="w-[32%] px-4 py-2 text-right font-bold">
              Total (₹)
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {block.rows.map((row) => (
            <tr key={row.key} className="bg-white text-gray-700 hover:bg-gray-50/80">
              <td className="px-4 py-2.5">{row.label}:</td>
              <td className="px-4 py-2.5 text-right font-medium tabular-nums">
                {money(row.total)}
              </td>
            </tr>
          ))}
          <tr className="border-t border-gray-200 bg-gray-100 font-bold text-gray-900">
            <td className="px-4 py-2.5">Total:</td>
            <td className="px-4 py-2.5 text-right tabular-nums">
              {money(block.total)}
            </td>
          </tr>
        </tbody>
      </table>
    </>
  );
}

export default function OrderSummaryReportPage() {
  const today = shiftDate(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draft, setDraft] = useState({
    from: today,
    to: today,
    order_type: '',
  });
  const [filters, setFilters] = useState(draft);
  const { data, isLoading, isFetching, error } = useOrderSummaryReport(filters);

  const reportLabel = useMemo(
    () =>
      filters.from === filters.to
        ? displayDate(filters.from)
        : `${displayDate(filters.from)} to ${displayDate(filters.to)}`,
    [filters],
  );

  const applyPreset = (date: string) => {
    const next = { from: date, to: date, order_type: '' };
    setDraft(next);
    setFilters(next);
  };

  const runSearch = () => {
    if (!draft.from || !draft.to || draft.from > draft.to) {
      toast.error('Select a valid From and To date');
      return;
    }
    setFilters(draft);
  };

  const exportCsv = () => {
    if (!data) return;
    const rows: (string | number)[][] = [
      ['Order Summary Report', reportLabel],
      ['Order Status', 'My Amount (₹)', 'Total (₹)', 'Orders'],
      ...data.status_rows.map((row) => [
        row.label,
        row.gross_amount,
        row.total,
        row.orders,
      ]),
      [
        'Total',
        data.status_total.gross_amount,
        data.status_total.total,
        data.status_total.orders,
      ],
      [],
      [`Success Orders (${data.success.orders})`],
      ['Payment Type', 'Total (₹)'],
      ...data.success.rows.map((row) => [row.label, row.total]),
      ['Total', data.success.total],
      [],
      [`Cancelled Orders (${data.cancelled.orders})`],
      ['Payment Type', 'Total (₹)'],
      ...data.cancelled.rows.map((row) => [row.label, row.total]),
      ['Total', data.cancelled.total],
    ];
    const csv = rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n');
    const url = URL.createObjectURL(
      new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `order-summary-${filters.from}-${filters.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      id="order-summary-report"
      className="flex h-[calc(100%+1.5rem)] flex-col overflow-hidden bg-[#FBFAFD] -m-3 sm:h-[calc(100%+2rem)] sm:-m-4 md:h-[calc(100%+2.5rem)] md:-m-5"
    >
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #order-summary-report, #order-summary-report * { visibility: visible !important; }
          #order-summary-report { position: absolute; inset: 0; padding: 0; background: white; }
          .report-no-print { display: none !important; }
        }
      `}</style>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-col justify-between gap-2 border-b border-gray-200 bg-white px-3 py-2 select-none lg:h-[56px] lg:flex-row lg:items-center lg:py-0 report-no-print">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FAF0F1] text-[#7B1125]">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-[14px] font-bold text-gray-900">Order Summary</h1>
              <p className="text-[10px] font-medium text-gray-400">{reportLabel}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFiltersOpen((value) => !value)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                filtersOpen
                  ? 'border-[#7B1125]/30 bg-[#FAF0F1] text-[#7B1125]'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              Search
              {filtersOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => applyPreset(shiftDate(-1))}
              className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-bold text-gray-600 hover:bg-gray-50"
            >
              Yesterday Orders
            </button>
            <button
              type="button"
              onClick={() => applyPreset(today)}
              className="rounded-md border border-[#7B1125]/20 bg-[#FAF0F1] px-3 py-1.5 text-[11px] font-bold text-[#7B1125] hover:bg-[#F6E5E8]"
            >
              Today Orders
            </button>
            <button
              type="button"
              disabled
              title="Time-wise reporting will be available later"
              className="cursor-not-allowed rounded-md border border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px] font-bold text-gray-300"
            >
              Time Wise
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="flex shrink-0 flex-wrap items-end gap-3 border-b border-gray-200 bg-white px-4 py-3 report-no-print sm:px-6">
            <label className="space-y-1">
              <span className="block text-[10px] font-bold text-gray-700">From</span>
              <input
                type="date"
                value={draft.from}
                onChange={(event) =>
                  setDraft((value) => ({ ...value, from: event.target.value }))
                }
                className="h-9 rounded-md border border-gray-200 px-3 text-[11px] outline-none focus:border-[#7B1125] focus:ring-2 focus:ring-[#7B1125]/10"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-bold text-gray-700">To</span>
              <input
                type="date"
                value={draft.to}
                onChange={(event) =>
                  setDraft((value) => ({ ...value, to: event.target.value }))
                }
                className="h-9 rounded-md border border-gray-200 px-3 text-[11px] outline-none focus:border-[#7B1125] focus:ring-2 focus:ring-[#7B1125]/10"
              />
            </label>
            <label className="min-w-[160px] space-y-1">
              <span className="block text-[10px] font-bold text-gray-700">
                Order Type
              </span>
              <select
                value={draft.order_type}
                onChange={(event) =>
                  setDraft((value) => ({
                    ...value,
                    order_type: event.target.value,
                  }))
                }
                className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-[11px] outline-none focus:border-[#7B1125] focus:ring-2 focus:ring-[#7B1125]/10"
              >
                <option value="">All</option>
                <option value="delivery">Delivery</option>
                <option value="takeaway">Pick Up</option>
                <option value="dine_in">Dine In</option>
              </select>
            </label>
            <button
              type="button"
              onClick={runSearch}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-[#7B1125] px-5 text-[11px] font-bold text-white shadow-sm hover:bg-[#65101F]"
            >
              <Search className="h-3.5 w-3.5" />
              Search
            </button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
          <div className="flex items-center justify-end gap-2 border-b border-gray-200 px-4 py-3 report-no-print">
            <button
              type="button"
              disabled={!data}
              onClick={exportCsv}
              className="inline-flex items-center gap-2 rounded-md border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </button>
            <button
              type="button"
              disabled={!data}
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-md border border-[#7B1125]/20 bg-[#FAF0F1] px-3 py-1.5 text-[11px] font-bold text-[#7B1125] hover:bg-[#F6E5E8] disabled:opacity-40"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
          </div>

          {isLoading ? (
            <div className="flex min-h-[360px] items-center justify-center gap-2 text-sm text-gray-500">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading order report…
            </div>
          ) : error ? (
            <div className="min-h-[240px] p-8 text-center text-sm font-semibold text-red-600">
              {error instanceof Error
                ? error.message
                : 'Could not load the order report'}
            </div>
          ) : data ? (
            <div className={isFetching ? 'opacity-70' : ''}>
              <div className="bg-[#FAF0F1] px-4 py-2.5 text-[12px] font-bold text-[#7B1125]">
                Order Summary Report - {reportLabel}
              </div>
              <div className="border-t border-gray-200 bg-white px-4 py-2 text-[11px] font-bold text-gray-500">
                Order Status
              </div>
              <table className="w-full table-fixed border-collapse text-[12px]">
                <thead>
                  <tr className="h-10 border-y border-gray-200 bg-gray-50 text-gray-700">
                    <th className="px-4 py-2 text-left font-bold">
                      Order Status
                    </th>
                    <th className="w-[20%] px-4 py-2 text-right font-bold">
                      My Amount (₹)
                    </th>
                    <th className="w-[20%] px-4 py-2 text-right font-bold">
                      Total (₹)
                    </th>
                    <th className="w-[20%] px-4 py-2 text-right font-bold">
                      Orders
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.status_rows.map((row) => (
                    <tr key={row.key} className="text-gray-700 hover:bg-gray-50/80">
                      <td className="px-4 py-2.5">
                        {row.label}:
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums">
                        {money(row.gross_amount)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums">
                        {money(row.total)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums">
                        {row.orders}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-gray-200 bg-gray-100 font-bold text-gray-900">
                    <td className="px-4 py-2.5">Total:</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {money(data.status_total.gross_amount)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {money(data.status_total.total)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {data.status_total.orders}
                    </td>
                  </tr>
                </tbody>
              </table>

              <PaymentSummary title="Success Orders" block={data.success} />
              <PaymentSummary title="Cancelled Orders" block={data.cancelled} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
    </div>
  );
}
