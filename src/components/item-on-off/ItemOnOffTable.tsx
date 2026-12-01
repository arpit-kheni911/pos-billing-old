import { Eye, RefreshCw } from 'lucide-react';
import { playToggleSound } from '../../utils/uiSounds';

export interface ItemOnOffDetail {
  id: string;
  name: string;
  category: string;
  status: 'on' | 'off';
  hasPartialChanges?: boolean;
  queued?: boolean;
  unscheduled?: boolean;
  areaIds?: string[];
  areaStocks?: { areaId: string; isAvailable: boolean }[];
}

interface ItemOnOffTableProps {
  items: ItemOnOffDetail[];
  categoryName: string;
  categoryId: string;
  activeTab: 'online' | 'offline' | 'dinein';
  /**
   * Offline + All areas: Mark as shows Status button (opens area popup).
   * Otherwise Mark as shows the on/off toggle.
   */
  markAsStatus?: boolean;
  selectedItemIds: string[];
  onSelectItem: (itemId: string, selected: boolean) => void;
  onToggleItemStatus: (itemId: string, status: 'on' | 'off') => void;
  onCheckStatus: (itemId: string) => void;
  onSyncItem?: (itemId: string) => void;
  emptyMessage?: string;
  categoryStatus?: 'on' | 'off' | 'partial';
}

export function ItemOnOffTable({
  items,
  categoryName,
  categoryId,
  activeTab,
  markAsStatus = false,
  selectedItemIds,
  onSelectItem,
  onToggleItemStatus,
  onCheckStatus,
  onSyncItem,
  emptyMessage = 'No items found in this category',
  categoryStatus = 'on',
}: ItemOnOffTableProps) {
  const statusDotClass =
    categoryStatus === 'off'
      ? 'bg-red-500'
      : categoryStatus === 'partial'
        ? 'bg-amber-400'
        : 'bg-emerald-500';

  const allSelected =
    items.length > 0 && items.every((item) => selectedItemIds.includes(item.id));

  const handleSelectAll = (checked: boolean) => {
    items.forEach((item) => onSelectItem(item.id, checked));
  };

  const showStatusColumn = activeTab === 'online' || activeTab === 'offline';
  const showMarkAs = activeTab === 'online' || activeTab === 'offline';
  const showSync = activeTab === 'online' && !!onSyncItem;

  const gridClass = showMarkAs
    ? showStatusColumn
      ? showSync
        ? 'grid-cols-[30px_50px_1fr_100px_110px]'
        : 'grid-cols-[30px_50px_1fr_100px]'
      : 'grid-cols-[30px_1fr_100px]'
    : activeTab === 'dinein'
      ? 'grid-cols-[30px_1fr_80px]'
      : 'grid-cols-[30px_1fr_100px]';

  return (
    <div
      id={`item-on-off-cat-${categoryId}`}
      data-category-id={categoryId}
      className="bg-white border border-gray-200/90 rounded-lg shadow-sm overflow-hidden mb-5 scroll-mt-2"
    >
      <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${statusDotClass}`} />
          <h3 className="text-[12.5px] font-bold text-gray-800 tracking-wide uppercase truncate">
            {categoryName}
          </h3>
          <span className="text-[11px] font-semibold text-gray-400">({items.length})</span>
        </div>

        <div className="flex items-center gap-3 text-[10px] font-bold text-gray-500 select-none">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-red-500" />
            <span>Off</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>Partial</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>On</span>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
          <span className="text-sm text-gray-600 font-medium">No Items Found</span>
          <span className="text-xs text-gray-400 mt-1.5 max-w-xs">{emptyMessage}</span>
        </div>
      ) : (
        <div className="overflow-x-auto scrollbar-thin">
          <div className="min-w-[420px] lg:min-w-0">
            <div
              className={`px-4 py-2 bg-gray-100/80 border-b border-gray-200 grid gap-2 items-center text-[10px] font-bold text-gray-500 uppercase tracking-wider select-none ${gridClass}`}
            >
              <div className="flex items-center justify-center">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  className="w-3.5 h-3.5 border-gray-300 rounded text-[#7B1125] focus:ring-[#7B1125] cursor-pointer"
                />
              </div>
              {showStatusColumn && <div className="text-center">Status</div>}
              <div className="text-left">Name</div>
              {showMarkAs && <div className="text-center">Mark as</div>}
              {(showSync || activeTab === 'dinein' || (!showMarkAs && activeTab !== 'offline')) && (
                <div className="text-right pr-2">Action</div>
              )}
            </div>

            <div className="divide-y divide-gray-100">
              {items.map((item) => {
                const isChecked = selectedItemIds.includes(item.id);
                const isOff = item.status === 'off' && !item.hasPartialChanges;
                return (
                  <div
                    key={item.id}
                    className={`px-4 py-2 grid gap-2 items-center transition-colors ${gridClass} ${
                      isOff ? 'bg-red-50/30' : 'hover:bg-gray-50/40'
                    }`}
                  >
                    <div className="flex items-center justify-center">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => onSelectItem(item.id, e.target.checked)}
                        className="w-3.5 h-3.5 border-gray-300 rounded text-[#7B1125] focus:ring-[#7B1125] cursor-pointer"
                      />
                    </div>

                    {showStatusColumn && (
                      <div className="flex items-center justify-center">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            item.hasPartialChanges
                              ? 'bg-amber-400'
                              : item.status === 'on'
                                ? 'bg-emerald-500'
                                : 'bg-red-500'
                          }`}
                        />
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`text-[11.5px] font-bold truncate ${
                          isOff ? 'text-red-700' : 'text-gray-800'
                        }`}
                      >
                        {item.name}
                      </span>
                      <button
                        type="button"
                        className="p-0.5 text-gray-400 hover:text-gray-600 rounded transition-colors cursor-pointer shrink-0"
                        title="View item details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {showMarkAs && (
                      <div className="flex items-center justify-center">
                        {markAsStatus ? (
                          <button
                            type="button"
                            onClick={() => onCheckStatus(item.id)}
                            className="h-6 px-2.5 inline-flex items-center justify-center text-[12px] font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 rounded-md transition-colors cursor-pointer"
                          >
                            Status
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              playToggleSound();
                              onToggleItemStatus(item.id, item.status === 'on' ? 'off' : 'on');
                            }}
                            className="relative w-[46px] h-[24px] rounded-full border-2 border-white shrink-0 select-none cursor-pointer transition-colors duration-200"
                            style={{
                              backgroundColor: item.status === 'on' ? '#10b981' : '#ef4444',
                              boxShadow:
                                '0 3px 8px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05)',
                            }}
                          >
                            <span
                              className="absolute top-[2px] flex items-center justify-center rounded-full bg-white shadow-sm transition-all duration-200 ease-out"
                              style={{
                                width: '16px',
                                height: '16px',
                                left: item.status === 'on' ? '24px' : '2px',
                              }}
                            >
                              {item.status === 'on' ? (
                                <span
                                  style={{
                                    color: '#10b981',
                                    fontSize: '8px',
                                    fontWeight: 'bold',
                                    lineHeight: 1,
                                  }}
                                >
                                  On
                                </span>
                              ) : (
                                <span
                                  style={{
                                    color: '#ef4444',
                                    fontSize: '7.5px',
                                    fontWeight: 'bold',
                                    lineHeight: 1,
                                  }}
                                >
                                  Off
                                </span>
                              )}
                            </span>
                          </button>
                        )}
                      </div>
                    )}

                    {(showSync || activeTab === 'dinein') && (
                      <div className="flex items-center justify-end gap-1.5 pr-1">
                        {showSync && (
                          <button
                            type="button"
                            onClick={() => onSyncItem?.(item.id)}
                            className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-50 rounded-md border border-gray-200 transition-colors shadow-xs cursor-pointer shrink-0"
                            title="Sync Item Status"
                          >
                            <RefreshCw className="w-3 h-3" />
                          </button>
                        )}
                        {activeTab === 'dinein' && (
                          <span
                            className={`w-2.5 h-2.5 rounded-full mr-2.5 ${
                              item.status === 'on' ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
