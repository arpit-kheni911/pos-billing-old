import { Search, ChevronDown, ChevronUp, ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../button/Button';
import { OPERATIONS_BASE } from '../../../utils/sectionPath';

export type KotOrderTypeFilter = 'dine_in' | 'takeaway' | 'delivery';

export interface KotAdvancedFilters {
  orderTypes: KotOrderTypeFilter[];
  kotNo: string;
  customerPhone: string;
  customerName: string;
  timeExceedMinutes: string;
}

export const EMPTY_KOT_ADVANCED_FILTERS: KotAdvancedFilters = {
  orderTypes: ['dine_in', 'takeaway'],
  kotNo: '',
  customerPhone: '',
  customerName: '',
  timeExceedMinutes: '',
};

// Export the top actions for the unified header in OrdersPage
export function KotTopActions() {
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 h-full">
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 overflow-x-auto scrollbar-hide">
        <LegendDot color="bg-green-600" label="Delivery" />
        <LegendDot color="bg-[#EF4444]" label="Limit Exceed" />
        <LegendDot color="bg-orange-400" label="Swiggy" />
        <LegendDot color="bg-[#E23744]" label="Zomato" />
        <LegendDot color="bg-yellow-400" label="Dine In" />
        <LegendDot color="bg-blue-500" label="Pick Up" />
      </div>

      <Button
        variant="outline"
        size="sm"
        className="h-8 gap-0.5 px-2 text-[11px] font-bold text-gray-700 border-gray-200 hover:bg-gray-50 cursor-pointer shadow-sm rounded-md shrink-0"
        onClick={() => navigate(OPERATIONS_BASE)}
        title="Back to Operations"
      >
        <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
        <span className="text-[11px] whitespace-nowrap">Back</span>
      </Button>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <div className={`w-2 h-2 rounded-full ${color} shrink-0`} />
      <span className="text-[11px] font-medium text-gray-700 whitespace-nowrap shrink-0">{label}</span>
    </div>
  );
}

interface KotFiltersProps {
  searchOpen: boolean;
  onToggleSearch: () => void;
  draft: KotAdvancedFilters;
  onDraftChange: (next: KotAdvancedFilters) => void;
  onSearch: () => void;
  onReset: () => void;
  quickQuery: string;
  onQuickQueryChange: (value: string) => void;
}

export function KotFilters({
  searchOpen,
  onToggleSearch,
  draft,
  onDraftChange,
  onSearch,
  onReset,
  quickQuery,
  onQuickQueryChange,
}: KotFiltersProps) {
  const toggleType = (type: KotOrderTypeFilter) => {
    const has = draft.orderTypes.includes(type);
    onDraftChange({
      ...draft,
      orderTypes: has
        ? draft.orderTypes.filter((value) => value !== type)
        : [...draft.orderTypes, type],
    });
  };

  return (
    <div className="shrink-0 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={onToggleSearch}
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-semibold shadow-sm cursor-pointer transition-colors ${
            searchOpen
              ? 'border-[#7B1125]/30 bg-[#FAF0F1] text-[#7B1125]'
              : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span>Search</span>
          {searchOpen ? (
            <ChevronUp className="ml-0.5 h-3.5 w-3.5 shrink-0 text-current" />
          ) : (
            <ChevronDown className="ml-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
          )}
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative shrink-0">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => onQuickQueryChange(e.target.value)}
              placeholder="Enter kot/Order no."
              className="h-8 w-[180px] rounded-lg border border-gray-200 bg-white pl-7 pr-3 text-[11.5px] text-gray-700 shadow-xs outline-none transition-all duration-200 placeholder:text-gray-400/80 hover:bg-gray-50/50 focus:border-[#7B1125] focus:bg-white focus:ring-1 focus:ring-[#7B1125]"
            />
          </div>
          <Button
            variant="primary"
            className="h-8 shrink-0 rounded-md border border-transparent px-3 text-[11px] font-bold tracking-wide text-white shadow-sm"
            style={{ backgroundColor: '#7B1125' }}
          >
            MFR
          </Button>
        </div>
      </div>

      {searchOpen ? (
        <div className="mx-3 mt-2 mb-2 rounded-md border border-gray-200 bg-white sm:mx-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-gray-100 px-3 py-2.5">
            <span className="text-[12px] font-semibold text-gray-700">Order Type</span>
            <OrderTypeCheck
              label="Pick Up"
              checked={draft.orderTypes.includes('takeaway')}
              onChange={() => toggleType('takeaway')}
            />
            <OrderTypeCheck
              label="Dine In"
              checked={draft.orderTypes.includes('dine_in')}
              onChange={() => toggleType('dine_in')}
            />
            <OrderTypeCheck
              label="Delivery"
              checked={draft.orderTypes.includes('delivery')}
              onChange={() => toggleType('delivery')}
            />
          </div>

          <div className="flex flex-col gap-2 px-3 py-3 lg:flex-row lg:items-center">
            <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <FilterInput
                placeholder="KOT No."
                value={draft.kotNo}
                onChange={(kotNo) => onDraftChange({ ...draft, kotNo })}
              />
              <FilterInput
                placeholder="Customer Phone"
                value={draft.customerPhone}
                onChange={(customerPhone) => onDraftChange({ ...draft, customerPhone })}
              />
              <FilterInput
                placeholder="Customer Name"
                value={draft.customerName}
                onChange={(customerName) => onDraftChange({ ...draft, customerName })}
              />
              <FilterInput
                placeholder="Time Exceed (Minutes)"
                value={draft.timeExceedMinutes}
                onChange={(timeExceedMinutes) => onDraftChange({ ...draft, timeExceedMinutes })}
              />
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onReset}
                className="h-9 border-[#7B1125] px-4 text-[12px] font-bold text-[#7B1125] hover:bg-[#FAF0F1]"
              >
                Reset
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={onSearch}
                leftIcon={<Search className="w-3.5 h-3.5" />}
                className="h-9 px-4 text-[12px] font-bold"
                style={{ backgroundColor: '#7B1125' }}
              >
                Search
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function OrderTypeCheck({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-3.5 w-3.5 rounded border-gray-300 text-[#7B1125] focus:ring-[#7B1125]"
      />
      <span className="text-[12px] font-medium text-gray-700">{label}</span>
    </label>
  );
}

function FilterInput({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-[12px] text-gray-700 outline-none transition-colors placeholder:text-gray-400 focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]"
    />
  );
}
