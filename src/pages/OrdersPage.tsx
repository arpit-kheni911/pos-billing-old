import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, ClipboardList } from 'lucide-react';
import { OrderView } from '../components/orders/OrderView/OrderView';
import { KotView } from '../components/orders/KotView/KotView';
import {
  OrderTopActions,
  type OrderBoardCounts,
  type OrderQueueFilter,
} from '../components/orders/OrderView/OrderFilters';
import { KotTopActions } from '../components/orders/KotView/KotFilters';

export function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'order' | 'kot'>(() =>
    searchParams.get('view') === 'kot' ? 'kot' : 'order',
  );

  useEffect(() => {
    setActiveTab(searchParams.get('view') === 'kot' ? 'kot' : 'order');
  }, [searchParams]);

  const [viewDetails, setViewDetails] = useState(true);
  const [queue, setQueue] = useState<OrderQueueFilter>('all');
  const [counts, setCounts] = useState<OrderBoardCounts>({
    foodready: 0,
    dispatch: 0,
    deliver: 0,
  });

  const changeTab = (tab: 'order' | 'kot') => {
    setActiveTab(tab);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('view', tab);
    setSearchParams(nextParams);
  };

  const handleCounts = useCallback((next: OrderBoardCounts) => {
    setCounts((prev) =>
      prev.foodready === next.foodready &&
      prev.dispatch === next.dispatch &&
      prev.deliver === next.deliver
        ? prev
        : next,
    );
  }, []);

  return (
    <div className="flex flex-col h-[calc(100%+1.5rem)] sm:h-[calc(100%+2rem)] md:h-[calc(100%+2.5rem)] -m-3 sm:-m-4 md:-m-5 bg-white overflow-hidden">
      {/* Unified Top Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between border-b border-gray-200 bg-white shrink-0 lg:h-[56px] px-3 py-2 lg:py-0 select-none gap-2">
        {/* Tabs on the Left */}
        <div className="flex items-center shrink-0 w-full lg:w-auto">
          <div className="flex items-center bg-gray-100/90 p-0.5 rounded-lg border border-gray-200/50 shadow-inner w-full lg:w-auto">
            <button
              onClick={() => changeTab('order')}
              className={`flex-1 lg:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 lg:py-1 text-[12px] font-bold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap ${activeTab === 'order'
                ? 'bg-white text-[#7B1125] shadow-xs'
                : 'text-gray-500 hover:text-gray-800'
                }`}
            >
              <ClipboardList
                className="w-3.5 h-3.5 transition-colors shrink-0"
                style={{ color: activeTab === 'order' ? '#7B1125' : '#6b7280' }}
              />
              Order View
            </button>

            <button
              onClick={() => changeTab('kot')}
              className={`flex-1 lg:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 lg:py-1 text-[12px] font-bold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap ${activeTab === 'kot'
                ? 'bg-white text-[#7B1125] shadow-xs'
                : 'text-gray-500 hover:text-gray-800'
                }`}
            >
              <FileText
                className="w-3.5 h-3.5 transition-colors shrink-0"
                style={{ color: activeTab === 'kot' ? '#7B1125' : '#6b7280' }}
              />
              Kot View
            </button>
          </div>
        </div>

        {/* Actions on the Right */}
        <div className="flex items-center overflow-x-auto scrollbar-hide min-w-0 w-full lg:w-auto h-9 lg:h-full shrink-0">
          {activeTab === 'order' ? (
            <OrderTopActions
              viewDetails={viewDetails}
              onViewDetailsChange={setViewDetails}
              counts={counts}
              activeQueue={queue}
              onQueueChange={setQueue}
            />
          ) : (
            <KotTopActions />
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative bg-white">
        {activeTab === 'order' ? (
          <OrderView
            viewDetails={viewDetails}
            queue={queue}
            onCounts={handleCounts}
          />
        ) : (
          <KotView />
        )}
      </div>
    </div>
  );
}
