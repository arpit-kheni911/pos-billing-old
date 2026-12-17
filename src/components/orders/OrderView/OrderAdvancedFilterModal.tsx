import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '../../button/Button';

export interface AdvancedFilters {
  from_date?: string;
  to_date?: string;
  order_no?: string;
  customer_name?: string;
  customer_mobile?: string;
  status?: string;
  amount_op?: string;
  amount_val?: string;
}

interface OrderAdvancedFilterDrawerProps {
  open: boolean;
  filters: AdvancedFilters;
  onApply: (filters: AdvancedFilters) => void;
}

const fieldClass =
  'h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-[11px] outline-none focus:border-[#7B1125] focus:ring-2 focus:ring-[#7B1125]/10';

/**
 * Inline filter drawer matching Order Summary "Search" panel —
 * expands under the toolbar instead of opening a modal dialog.
 */
export function OrderAdvancedFilterModal({
  open,
  filters,
  onApply,
}: OrderAdvancedFilterDrawerProps) {
  const [localFilters, setLocalFilters] = useState<AdvancedFilters>(filters);

  useEffect(() => {
    if (open) setLocalFilters(filters);
  }, [open, filters]);

  if (!open) return null;

  const handleChange = (field: keyof AdvancedFilters, value: string) => {
    setLocalFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleApply = () => {
    onApply(localFilters);
  };

  const handleClear = () => {
    const cleared: AdvancedFilters = {};
    setLocalFilters(cleared);
    onApply(cleared);
  };

  return (
    <div className="flex shrink-0 flex-wrap items-end gap-3 border-b border-gray-200 bg-white px-4 py-3 sm:px-6">
      <label className="space-y-1">
        <span className="block text-[10px] font-bold text-gray-700">From</span>
        <input
          type="date"
          value={localFilters.from_date || ''}
          onChange={(e) => handleChange('from_date', e.target.value)}
          className={fieldClass}
        />
      </label>

      <label className="space-y-1">
        <span className="block text-[10px] font-bold text-gray-700">To</span>
        <input
          type="date"
          value={localFilters.to_date || ''}
          onChange={(e) => handleChange('to_date', e.target.value)}
          className={fieldClass}
        />
      </label>

      <label className="min-w-[120px] space-y-1">
        <span className="block text-[10px] font-bold text-gray-700">Order No</span>
        <input
          type="text"
          placeholder="e.g. 123456"
          value={localFilters.order_no || ''}
          onChange={(e) => handleChange('order_no', e.target.value)}
          className={fieldClass}
        />
      </label>

      <label className="min-w-[140px] space-y-1">
        <span className="block text-[10px] font-bold text-gray-700">Customer Name</span>
        <input
          type="text"
          placeholder="e.g. John Doe"
          value={localFilters.customer_name || ''}
          onChange={(e) => handleChange('customer_name', e.target.value)}
          className={fieldClass}
        />
      </label>

      <label className="min-w-[140px] space-y-1">
        <span className="block text-[10px] font-bold text-gray-700">Customer Mobile</span>
        <input
          type="text"
          placeholder="e.g. 9876543210"
          value={localFilters.customer_mobile || ''}
          onChange={(e) => handleChange('customer_mobile', e.target.value)}
          className={fieldClass}
        />
      </label>

      <label className="min-w-[140px] space-y-1">
        <span className="block text-[10px] font-bold text-gray-700">Order Status</span>
        <select
          value={localFilters.status || ''}
          onChange={(e) => handleChange('status', e.target.value)}
          className={fieldClass}
        >
          <option value="">All Statuses</option>
          <option value="Saved">Saved</option>
          <option value="Printed">Printed</option>
          <option value="Paid">Paid</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </label>

      <label className="space-y-1">
        <span className="block text-[10px] font-bold text-gray-700">Amount Rule</span>
        <div className="flex gap-2">
          <select
            value={localFilters.amount_op || ''}
            onChange={(e) => handleChange('amount_op', e.target.value)}
            className="h-9 w-[72px] rounded-md border border-gray-200 bg-white px-2 text-[11px] outline-none focus:border-[#7B1125] focus:ring-2 focus:ring-[#7B1125]/10"
          >
            <option value="">Op</option>
            <option value="=">=</option>
            <option value=">">&gt;</option>
            <option value=">=">&gt;=</option>
            <option value="<">&lt;</option>
            <option value="<=">&lt;=</option>
          </select>
          <input
            type="number"
            placeholder="Amount"
            value={localFilters.amount_val || ''}
            onChange={(e) => handleChange('amount_val', e.target.value)}
            className="h-9 w-[100px] rounded-md border border-gray-200 px-3 text-[11px] outline-none focus:border-[#7B1125] focus:ring-2 focus:ring-[#7B1125]/10"
          />
        </div>
      </label>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          onClick={handleClear}
          className="h-9 px-3 text-[11px] font-bold border-gray-200 hover:bg-gray-50"
        >
          Clear
        </Button>
        <button
          type="button"
          onClick={handleApply}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-[#7B1125] px-5 text-[11px] font-bold text-white shadow-sm hover:bg-[#65101F]"
        >
          <Search className="h-3.5 w-3.5" />
          Search
        </button>
      </div>
    </div>
  );
}
