import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Loader2,
  Printer,
  Search,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useRevenueLeakageReport } from '../hooks/useOrders';
import type { RevenueLeakageRow } from '../services/order';

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const money = (value: number) =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const displayDate = (value: string) => {
  const [year, month, day] = String(value || '').slice(0, 10).split('-');
  return year && month && day ? `${day}-${month}-${year}` : value || '-';
};

const leakageOptions = [
  ['cancelled_bill', 'Cancelled Bill'],
  ['cancelled_item', 'Cancelled Item'],
  ['discount', 'Discount'],
  ['waived_off', 'Waived Off'],
  ['round_off', 'Negative Round Off'],
];

const csvCell = (value: unknown) =>
  `"${String(value ?? '').replace(/"/g, '""')}"`;

function exportRows(rows: RevenueLeakageRow[], from: string, to: string) {
  if (!rows.length) {
    toast.error('No rows to export');
    return;
  }
  const headers = [
    'Date', 'Event Time', 'Order No.', 'Bill No.', 'Order Type', 'Area / Table',
    'Leakage Type', 'Description', 'Original Amount', 'Adjusted Amount',
    'Leakage Amount', 'Reason', 'User', 'Status',
  ];
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((row) =>
      [
        displayDate(row.date),
        row.event_at || '-',
        row.order_no,
        row.bill_no || '-',
        row.order_type,
        row.area_type,
        row.leakage_label,
        row.description,
        money(row.original_amount),
        money(row.adjusted_amount),
        money(row.leakage_amount),
        row.reason,
        row.user_name,
        row.status,
      ].map(csvCell).join(','),
    ),
  ];
  const url = URL.createObjectURL(
    new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `revenue-leakage-${from}-${to}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function RevenueLeakageReportPage() {
  const today = localDate(new Date());
  const [draft, setDraft] = useState({
    from: today,
    to: today,
    order_type: '',
    leakage_type: '',
    search: '',
  });
  const [filters, setFilters] = useState(draft);
  const queryParams = useMemo(
    () => ({
      from: filters.from,
      to: filters.to,
      order_type: filters.order_type || undefined,
      leakage_type: filters.leakage_type || undefined,
      search: filters.search.trim() || undefined,
    }),
    [filters],
  );
  const { data, isLoading, isFetching, error } = useRevenueLeakageReport(queryParams);
  const reportLabel = filters.from === filters.to
    ? displayDate(filters.from)
    : `${displayDate(filters.from)} to ${displayDate(filters.to)}`;

  const runSearch = () => {
    if (!draft.from || !draft.to || draft.from > draft.to) {
      toast.error('Select a valid From and To date');
      return;
    }
    setFilters({ ...draft, search: draft.search.trim() });
  };

  const updateDraft = (key: keyof typeof draft, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  return (
    <div
      id="revenue-leakage-report"
      className="flex h-[calc(100%+1.5rem)] flex-col overflow-hidden bg-[#FBFAFD] -m-3 sm:h-[calc(100%+2rem)] sm:-m-4 md:h-[calc(100%+2.5rem)] md:-m-5"
    >
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #revenue-leakage-report, #revenue-leakage-report * { visibility: visible !important; }
          #revenue-leakage-report { position: absolute; inset: 0; padding: 0; background: white; }
          .report-no-print { display: none !important; }
        }
      `}</style>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 bg-white px-3 py-2 lg:h-[56px] lg:px-4 report-no-print">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF4E5] text-[#A15C00]">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-[14px] font-bold text-gray-900">Revenue Leakage</h1>
              <p className="text-[10px] font-medium text-gray-400">From {reportLabel}</p>
            </div>
            {(isLoading || isFetching) && <Loader2 className="h-4 w-4 animate-spin text-[#7B1125]" />}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => window.print()} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-[11px] font-bold text-gray-600 hover:bg-gray-50">
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
            <button type="button" onClick={() => exportRows(data?.rows || [], filters.from, filters.to)} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-[11px] font-bold text-gray-600 hover:bg-gray-50">
              <Download className="h-3.5 w-3.5" /> Export Excel
            </button>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-end gap-2 border-b border-gray-200 bg-white px-3 py-2.5 report-no-print sm:px-4">
          <label className="space-y-1"><span className="block text-[10px] font-bold text-gray-700">From</span><input type="date" value={draft.from} onChange={(e) => updateDraft('from', e.target.value)} className="h-9 rounded-md border border-gray-200 px-2 text-[11px] outline-none focus:border-[#7B1125]" /></label>
          <label className="space-y-1"><span className="block text-[10px] font-bold text-gray-700">To</span><input type="date" value={draft.to} onChange={(e) => updateDraft('to', e.target.value)} className="h-9 rounded-md border border-gray-200 px-2 text-[11px] outline-none focus:border-[#7B1125]" /></label>
          <label className="min-w-[125px] space-y-1"><span className="block text-[10px] font-bold text-gray-700">Order Type</span><select value={draft.order_type} onChange={(e) => updateDraft('order_type', e.target.value)} className="h-9 w-full rounded-md border border-gray-200 bg-white px-2 text-[11px] outline-none focus:border-[#7B1125]"><option value="">All</option><option value="dine_in">Dine In</option><option value="takeaway">Pick Up</option><option value="delivery">Delivery</option></select></label>
          <label className="min-w-[145px] space-y-1"><span className="block text-[10px] font-bold text-gray-700">Leakage Type</span><select value={draft.leakage_type} onChange={(e) => updateDraft('leakage_type', e.target.value)} className="h-9 w-full rounded-md border border-gray-200 bg-white px-2 text-[11px] outline-none focus:border-[#7B1125]"><option value="">All</option>{leakageOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="min-w-[180px] flex-1 space-y-1"><span className="block text-[10px] font-bold text-gray-700">Search</span><div className="relative"><Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" /><input type="text" value={draft.search} onChange={(e) => updateDraft('search', e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') runSearch(); }} placeholder="Bill / item / reason / user" className="h-9 w-full rounded-md border border-gray-200 py-0 pl-8 pr-2 text-[11px] outline-none focus:border-[#7B1125]" /></div></label>
          <button type="button" onClick={runSearch} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#7B1125] px-4 text-[11px] font-bold text-white hover:bg-[#65101F]"><Search className="h-3.5 w-3.5" /> Search</button>
        </div>

        <div className="shrink-0 border-b border-[#7B1125]/15 bg-[#FAF0F1] px-4 py-1.5 text-[11px] font-bold text-[#7B1125]">Revenue Leakage : From {reportLabel}</div>

        {data && !error && (
          <div className="grid shrink-0 grid-cols-1 gap-2 border-b border-gray-200 bg-white p-3 sm:grid-cols-3 sm:px-4">
            <div className="rounded-md border border-[#7B1125]/15 bg-[#FAF0F1] px-3 py-2"><p className="text-[10px] font-bold text-gray-500">Total Leakage</p><p className="text-[16px] font-bold text-[#7B1125]">₹ {money(data.totals.leakage_amount)}</p></div>
            <div className="rounded-md border border-gray-200 px-3 py-2"><p className="text-[10px] font-bold text-gray-500">Affected Bills</p><p className="text-[16px] font-bold text-gray-900">{data.totals.affected_bills}</p></div>
            <div className="rounded-md border border-gray-200 px-3 py-2"><p className="text-[10px] font-bold text-gray-500">Affected Items</p><p className="text-[16px] font-bold text-gray-900">{data.totals.affected_items}</p></div>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-auto">
          {error ? <p className="p-6 text-center text-[12px] text-red-600">Could not load revenue leakage report. Check API / permissions.</p> : isLoading && !data ? <div className="flex h-40 items-center justify-center text-gray-400"><Loader2 className="h-5 w-5 animate-spin" /></div> : !data?.rows.length ? <p className="p-6 text-center text-[12px] text-gray-500">No revenue leakage found for the selected filters.</p> : (
            <table className="w-full min-w-[1250px] border-collapse text-[11px]">
              <thead className="sticky top-0 z-10 bg-gray-100 text-gray-700"><tr className="border-b border-gray-200">{['Date', 'Event Time', 'Order / Bill', 'Type', 'Description', 'Original (Rs.)', 'Adjusted (Rs.)', 'Leakage (Rs.)', 'Reason', 'User', 'Status'].map((label) => <th key={label} className="whitespace-nowrap px-3 py-2.5 text-left font-bold">{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-gray-100">{data.rows.map((row) => <tr key={row.id} className="bg-white text-gray-700 hover:bg-gray-50/80"><td className="whitespace-nowrap px-3 py-2">{displayDate(row.date)}</td><td className="whitespace-nowrap px-3 py-2">{row.event_at ? new Date(row.event_at).toLocaleString() : '-'}</td><td className="px-3 py-2">{row.order_no}{row.bill_no ? ` / ${row.bill_no}` : ''}<div className="text-[10px] text-gray-400">{row.area_type}</div></td><td className="whitespace-nowrap px-3 py-2 font-semibold text-[#7B1125]">{row.leakage_label}</td><td className="px-3 py-2">{row.description}</td><td className="px-3 py-2 text-right tabular-nums">{money(row.original_amount)}</td><td className="px-3 py-2 text-right tabular-nums">{money(row.adjusted_amount)}</td><td className="px-3 py-2 text-right font-bold tabular-nums text-red-700">{money(row.leakage_amount)}</td><td className="max-w-[180px] px-3 py-2">{row.reason}</td><td className="whitespace-nowrap px-3 py-2">{row.user_name}</td><td className="whitespace-nowrap px-3 py-2">{row.status}</td></tr>)}</tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
