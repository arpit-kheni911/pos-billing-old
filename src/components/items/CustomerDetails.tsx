import { useState } from 'react';
import { History, Settings, Trash2, Loader2, Receipt } from 'lucide-react';
import { useCustomerSearch } from '../../hooks/useOrders';
import { useOutletId } from '../../hooks/useBillingData';
import type { CustomerRecord } from '../../services/order';
import { loadCustomerProfileExtras } from '../../utils/customerProfile';
import { CustomerSettingsDrawer } from './CustomerSettingsDrawer';
import { CustomerGstModal } from './CustomerGstModal';
import { CustomerHistoryDrawer } from './CustomerHistoryDrawer';

export interface CustomerDraft {
  customerId: string | null;
  phone: string;
  name: string;
  address: string;
  email: string;
  dob: string;
  anniversary: string;
  allergens: string[];
  cookingPreference: string;
  doNotSendUpdate: boolean;
  markAsFavorite: boolean;
  tags: string;
  remark: string;
}

export const EMPTY_CUSTOMER: CustomerDraft = {
  customerId: null,
  phone: '',
  name: '',
  address: '',
  email: '',
  dob: '',
  anniversary: '',
  allergens: [],
  cookingPreference: '',
  doNotSendUpdate: false,
  markAsFavorite: false,
  tags: '',
  remark: '',
};

interface CustomerDetailsProps {
  value: CustomerDraft;
  onChange: (patch: Partial<CustomerDraft>) => void;
  onClear: () => void;
  onReorderHistory?: (orderId: string) => void | Promise<void>;
}

const inputClass =
  'w-full h-8 px-2.5 border border-gray-200 rounded-md text-[12px] text-gray-900 bg-white placeholder:text-gray-400 focus:outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]/30 transition-colors';

export function CustomerDetails({
  value,
  onChange,
  onClear,
  onReorderHistory,
}: CustomerDetailsProps) {
  const outletId = useOutletId();
  const [focused, setFocused] = useState<'phone' | 'name' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gstOpen, setGstOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const query = focused === 'phone' ? value.phone : focused === 'name' ? value.name : '';
  const { data: matches = [], isFetching } = useCustomerSearch(query);
  const showSuggestions = focused !== null && query.trim().length >= 3 && matches.length > 0;
  const hasDetails = Boolean(
    value.phone.trim() || value.name.trim() || value.address.trim(),
  );

  const selectCustomer = (c: CustomerRecord) => {
    const extras = loadCustomerProfileExtras(outletId, c.phone);
    onChange({
      customerId: c.id,
      phone: c.phone,
      name: c.name || '',
      address: c.address || '',
      email: c.email || '',
      ...extras,
    });
    setFocused(null);
  };

  return (
    <div className="bg-white border-b border-gray-200 px-3 py-3 sm:px-3.5 sm:py-3.5 shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="min-w-0">
          <h3 className="text-[11px] font-bold text-gray-800 uppercase tracking-wide">
            Customer Details
          </h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setHistoryOpen(true)}
            className="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-md hover:bg-gray-50 text-gray-500 hover:text-[#7B1125] hover:border-[#7B1125]/40 transition-colors cursor-pointer"
            title="Customer History"
            type="button"
          >
            <History className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-md hover:bg-gray-50 text-gray-500 hover:text-[#7B1125] hover:border-[#7B1125]/40 transition-colors cursor-pointer"
            title="Customer Settings"
            type="button"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setGstOpen(true)}
            className="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-md hover:bg-gray-50 text-gray-500 hover:text-[#7B1125] hover:border-[#7B1125]/40 transition-colors cursor-pointer"
            title="Customer GST"
            type="button"
          >
            <Receipt className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClear}
            disabled={!hasDetails}
            className="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-md hover:bg-red-50 text-gray-500 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-gray-500 disabled:hover:border-gray-200"
            title="Clear Customer"
            type="button"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Fields */}
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5 relative">
        <div className="flex flex-col gap-1 min-w-0">
          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">
            Mobile
          </label>
          <div className="relative">
            <input
              type="tel"
              value={value.phone}
              onChange={(e) =>
                onChange({
                  phone: e.target.value.replace(/[^0-9+]/g, ''),
                  customerId: null,
                })
              }
              onFocus={() => setFocused('phone')}
              onBlur={() => setTimeout(() => setFocused((f) => (f === 'phone' ? null : f)), 150)}
              placeholder="Enter mobile number"
              inputMode="tel"
              autoComplete="tel"
              className={inputClass}
            />
            {isFetching && focused === 'phone' && (
              <Loader2 className="w-3.5 h-3.5 text-gray-400 animate-spin absolute right-2.5 top-1/2 -translate-y-1/2" />
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1 min-w-0">
          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">
            Name
          </label>
          <input
            type="text"
            value={value.name}
            onChange={(e) =>
              onChange({
                name: e.target.value,
                // Manual edit = new draft (not the previously selected customer).
                customerId: null,
              })
            }
            onFocus={() => setFocused('name')}
            onBlur={() => setTimeout(() => setFocused((f) => (f === 'name' ? null : f)), 150)}
            placeholder="Enter customer name"
            autoComplete="name"
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1 min-w-0 min-[380px]:col-span-2">
          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">
            Address
          </label>
          <input
            type="text"
            value={value.address}
            onChange={(e) =>
              onChange({
                address: e.target.value,
                customerId: null,
              })
            }
            placeholder="Enter address"
            autoComplete="street-address"
            className={inputClass}
          />
        </div>

        {showSuggestions && (
          <div className="absolute top-full left-0 right-0 mt-1 z-30 bg-white border border-gray-200 rounded-lg shadow-lg max-h-44 overflow-y-auto">
            <div className="px-2.5 py-1.5 border-b border-gray-100 bg-gray-50">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">
                Matching customers
              </span>
            </div>
            {matches.map((c) => (
              <button
                key={c.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectCustomer(c)}
                className="w-full flex items-center justify-between gap-3 px-2.5 py-2 text-left hover:bg-[#FAF0F1] border-b border-gray-100 last:border-b-0 cursor-pointer transition-colors"
              >
                <span className="text-[12px] font-semibold text-gray-800 truncate">
                  {c.name || 'Guest'}
                </span>
                <span className="text-[11px] text-gray-500 tabular-nums shrink-0">{c.phone}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <CustomerSettingsDrawer
        open={settingsOpen}
        value={value}
        onClose={() => setSettingsOpen(false)}
        onSave={onChange}
      />

      <CustomerGstModal open={gstOpen} onClose={() => setGstOpen(false)} />

      <CustomerHistoryDrawer
        open={historyOpen}
        phone={value.phone}
        customerName={value.name}
        onClose={() => setHistoryOpen(false)}
        onReorder={
          onReorderHistory
            ? async (orderId) => {
                await onReorderHistory(orderId);
                setHistoryOpen(false);
              }
            : undefined
        }
      />
    </div>
  );
}
