import {
  Search,
  RefreshCw,
  Filter,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Utensils,
  Bike,
  Wifi,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../button/Button';
import type { OrderCategoryFilter } from '../../../utils/orderFilters';
import { playToggleSound } from '../../../utils/uiSounds';
import { OPERATIONS_BASE } from '../../../utils/sectionPath';

export type OrderQueueFilter = 'all' | 'foodready' | 'dispatch' | 'deliver';

export interface OrderBoardCounts {
  foodready: number;
  dispatch: number;
  deliver: number;
}

const QUEUE_BUTTONS: { id: Exclude<OrderQueueFilter, 'all'>; label: string }[] = [
  { id: 'foodready', label: 'Foodready' },
  { id: 'dispatch', label: 'Dispatch' },
  { id: 'deliver', label: 'Deliver' },
];

interface OrderTopActionsProps {
  viewDetails: boolean;
  onViewDetailsChange: (value: boolean) => void;
  counts: OrderBoardCounts;
  activeQueue: OrderQueueFilter;
  onQueueChange: (queue: OrderQueueFilter) => void;
}

// Export the top actions for the unified header in OrdersPage
export function OrderTopActions({
  viewDetails,
  onViewDetailsChange,
  counts,
  activeQueue,
  onQueueChange,
}: OrderTopActionsProps) {
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 h-full">
      <div className="flex items-center gap-1 shrink-0">
        <span className="text-[11px] font-bold text-gray-700 whitespace-nowrap">View Details</span>
        <ViewDetailsToggle checked={viewDetails} onChange={onViewDetailsChange} />
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {QUEUE_BUTTONS.map((status) => {
          const active = activeQueue === status.id;
          return (
            <button
              key={status.id}
              type="button"
              onClick={() => onQueueChange(active ? 'all' : status.id)}
              className={`flex items-center gap-1.5 h-8 px-2 text-[11px] font-bold rounded-md transition-colors cursor-pointer shadow-sm shrink-0 ${
                active
                  ? 'border border-[#7B1125] bg-[#FAF0F1] text-[#7B1125]'
                  : 'border border-gray-200 text-gray-700 bg-white hover:bg-gray-50'
              }`}
            >
              <span className="text-[11px] whitespace-nowrap">{status.label}</span>
              <span
                className="flex items-center justify-center rounded-full text-white text-[9px] font-bold leading-none shrink-0"
                style={{ backgroundColor: '#7B1125', width: '15px', height: '15px', minWidth: '15px' }}
              >
                {counts[status.id]}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        title="Refresh orders"
        onClick={() => window.dispatchEvent(new CustomEvent('pos-orders-refresh'))}
        className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-md border border-gray-200 transition-colors cursor-pointer bg-white shadow-sm shrink-0"
      >
        <RefreshCw className="w-3 h-3" />
      </button>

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

function ViewDetailsToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div
      onClick={() => {
        playToggleSound();
        onChange(!checked);
      }}
      className={`w-8 h-4 rounded-full relative cursor-pointer flex items-center p-0.5 transition-colors shrink-0 ${
        checked ? 'bg-[#4BCA81]' : 'bg-gray-200'
      }`}
    >
      <div
        className={`w-3 h-3 bg-white rounded-full shadow-sm transition-transform ${
          checked ? 'translate-x-3.5' : 'translate-x-0'
        }`}
      />
    </div>
  );
}

interface OrderFiltersProps {
  activeCategory: OrderCategoryFilter;
  onCategoryChange: (category: OrderCategoryFilter) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  advancedFilters?: any;
  setAdvancedFilters?: (filters: any) => void;
  filtersOpen?: boolean;
  onToggleFilters?: () => void;
  appliedFilterCount?: number;
}

// OrderFilters contains the platform tabs row
export function OrderFilters({
  activeCategory,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  filtersOpen = false,
  onToggleFilters,
  appliedFilterCount = 0,
}: OrderFiltersProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-200 bg-white shrink-0 w-full h-auto sm:h-[80px] select-none pr-4 sm:pr-4">
      {/* Platform Tabs */}
      <div className="flex items-center h-[56px] sm:h-full min-w-0 w-full sm:w-auto">
        {/* Search icon button on the left */}
        <div className="flex items-center justify-center px-3 sm:px-4 border-r border-gray-200 h-full shrink-0">
          <button className="p-1.5 sm:p-2.5 text-gray-400 hover:text-gray-600 border border-gray-200 rounded-md transition-colors cursor-pointer hover:bg-gray-50 bg-white">
            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.5} />
          </button>
        </div>

        {/* Categories Tab Bar */}
        <div className="flex items-center h-full overflow-x-auto scrollbar-hide min-w-0 flex-1">
          <PlatformTab
            icon={<LayoutGrid className="w-5 h-5 sm:w-6 sm:h-6 mb-0.5 sm:mb-1" />}
            label="All"
            isActive={activeCategory === 'All'}
            onClick={() => onCategoryChange('All')}
          />
          <PlatformTab
            icon={<Utensils className="w-5 h-5 sm:w-6 sm:h-6 mb-0.5 sm:mb-1" />}
            label="Dine In"
            isActive={activeCategory === 'Dine In'}
            onClick={() => onCategoryChange('Dine In')}
          />
          <PlatformTab
            icon={<Bike className="w-5 h-5 sm:w-6 sm:h-6 mb-0.5 sm:mb-1" />}
            label="Delivery"
            isActive={activeCategory === 'Delivery'}
            onClick={() => onCategoryChange('Delivery')}
          />
          <PlatformTab
            icon={<Wifi className="w-5 h-5 sm:w-6 sm:h-6 mb-0.5 sm:mb-1" />}
            label="Online"
            isActive={activeCategory === 'Online'}
            onClick={() => onCategoryChange('Online')}
          />
        </div>
      </div>

      {/* Right side: Search and MFR */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 px-4 sm:pl-4 py-2 sm:py-4 w-full sm:w-auto justify-end border-t border-gray-100 sm:border-t-0">
        <div className="relative shrink-0">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Enter order no."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-[140px] h-8 pl-7 pr-3 border border-gray-200 rounded-lg text-[11.5px] text-gray-700 bg-white hover:bg-gray-50/50 focus:bg-white shadow-xs outline-none placeholder:text-gray-400/80 focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125] transition-all duration-200 input-responsive"
          />
        </div>
        <button
          type="button"
          onClick={onToggleFilters}
          className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
            filtersOpen
              ? 'border-[#7B1125]/30 bg-[#FAF0F1] text-[#7B1125]'
              : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span className="whitespace-nowrap">Filters</span>
          {appliedFilterCount > 0 ? (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7B1125] px-1 text-[9px] font-bold leading-none text-white">
              {appliedFilterCount}
            </span>
          ) : null}
          {filtersOpen ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
        <Button
          variant="primary"
          className="h-8 text-white text-[11px] px-3 font-bold tracking-wide rounded-md border border-transparent shadow-sm transition-colors cursor-pointer shrink-0"
          style={{ backgroundColor: '#7B1125' }}
        >
          <span className="text-[11px] whitespace-nowrap">MFR</span>
        </Button>
      </div>
    </div>
  );
}

function PlatformTab({
  icon,
  label,
  isActive,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  isActive?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center h-full min-h-[56px] sm:min-h-[80px] min-w-[80px] sm:min-w-[110px] border-r border-gray-200 relative transition-all duration-150 shrink-0 cursor-pointer ${
        isActive
          ? 'font-bold'
          : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
      }`}
      style={
        isActive
          ? {
              color: '#7B1125',
              backgroundColor: '#FAF0F1',
              borderBottom: '3px solid #7B1125',
            }
          : {
              borderBottom: '3px solid transparent',
            }
      }
    >
      <div className="relative flex flex-col items-center justify-center">{icon}</div>
      <span className="text-[10px] sm:text-[12px] mt-0.5 sm:mt-1">{label}</span>
    </button>
  );
}
