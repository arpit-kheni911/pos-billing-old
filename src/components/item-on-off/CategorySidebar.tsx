import { playToggleSound } from '../../utils/uiSounds';

export interface CategoryStatus {
  id: string;
  name: string;
  count: number;
  status: 'on' | 'off' | 'partial';
}

interface CategorySidebarProps {
  categories: CategoryStatus[];
  activeCategoryId: string;
  onSelectCategory: (id: string) => void;
  showToggleButtons?: boolean;
  onToggleCategoryStatus?: (id: string, status: 'on' | 'off') => void;
}

export function CategorySidebar({
  categories,
  activeCategoryId,
  onSelectCategory,
  showToggleButtons = false,
  onToggleCategoryStatus,
}: CategorySidebarProps) {
  return (
    <>
      {/* 1. Mobile & Tablet View: Horizontal Scrollable Chips Row */}
      <div className="lg:hidden w-full flex items-center gap-2 overflow-x-auto scrollbar-hide py-2 px-1 shrink-0 select-none bg-white/40 rounded-lg">
        {categories.map((category) => {
          const isActive = category.id === activeCategoryId;
          return (
            <div
              key={category.id}
              onClick={() => onSelectCategory(category.id)}
              className={`inline-flex items-center gap-2 px-3 py-1 h-[32px] rounded-full border transition-all duration-200 cursor-pointer text-[11px] font-bold whitespace-nowrap shadow-xs ${isActive
                  ? 'bg-[#FAF0F1] text-[#7B1125] border-[#7B1125]'
                  : 'bg-white text-gray-650 hover:bg-gray-50 border-gray-200'
                }`}
            >
              <span>{category.name}</span>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded-full font-extrabold ${isActive ? 'bg-[#7B1125]/10 text-[#7B1125]' : 'bg-gray-100 text-gray-500'
                  }`}
              >
                {category.count}
              </span>

              {/* Mobile Quick Category Toggles */}
              {showToggleButtons && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onToggleCategoryStatus) {
                      playToggleSound();
                      onToggleCategoryStatus(category.id, category.status === 'on' ? 'off' : 'on');
                    }
                  }}
                  className="relative w-[46px] h-[24px] rounded-full border-2 border-white shrink-0 select-none cursor-pointer transition-colors duration-200 ml-1.5"
                  style={{
                    backgroundColor: category.status === 'on' 
                      ? '#7B1125' 
                      : category.status === 'partial'
                        ? '#f59e0b'
                        : '#9ca3af',
                    boxShadow: '0 3px 6px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05)',
                  }}
                >
                  <span
                    className="absolute top-[2px] flex items-center justify-center rounded-full bg-white shadow-sm transition-all duration-200 ease-out"
                    style={{
                      width: '16px',
                      height: '16px',
                      left: category.status === 'on' || category.status === 'partial' ? '24px' : '2px',
                    }}
                  >
                    {category.status === 'on' || category.status === 'partial' ? (
                      <span style={{ 
                        color: category.status === 'on' ? '#7B1125' : '#f59e0b', 
                        fontSize: '8px', 
                        fontWeight: 'bold', 
                        lineHeight: 1 
                      }}>On</span>
                    ) : (
                      <span style={{ color: '#9ca3af', fontSize: '7.5px', fontWeight: 'bold', lineHeight: 1 }}>Off</span>
                    )}
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* 2. Desktop View: Classic Left Sidebar */}
      <div className="hidden lg:flex w-[180px] lg:w-[220px] bg-white rounded-lg border border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex-col h-full overflow-hidden shrink-0 select-none">
        {/* Categories scrollable list */}
        <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent py-2">
          {categories.map((category) => {
            const isActive = category.id === activeCategoryId;
            return (
              <div
                key={category.id}
                onClick={() => onSelectCategory(category.id)}
                className={`w-full relative flex items-center justify-between py-3 px-3.5 transition-all duration-200 group cursor-pointer border-l-[5px] ${isActive
                  ? 'bg-[#FAF0F1] text-[#7B1125] border-[#7B1125]'
                  : 'bg-white text-gray-650 hover:bg-gray-50 hover:text-gray-950 border-transparent'
                  }`}
              >
                {/* Category Name & Count */}
                <div className="flex flex-col min-w-0 pr-1">
                  <span className={`text-[12px] font-medium leading-tight truncate ${isActive ? 'font-bold' : ''}`}>
                    {category.name}
                  </span>
                  <span className="text-[10px] text-gray-400 font-medium mt-0.5">
                    {category.count} Items
                  </span>
                </div>

                {/* Category-level Quick Toggles */}
                {showToggleButtons && (
                   <button
                     type="button"
                     onClick={(e) => {
                       e.stopPropagation();
                       if (onToggleCategoryStatus) {
                         playToggleSound();
                         onToggleCategoryStatus(category.id, category.status === 'on' ? 'off' : 'on');
                       }
                     }}
                     className="relative w-[46px] h-[24px] rounded-full border-2 border-white shrink-0 select-none cursor-pointer transition-colors duration-200 ml-1.5"
                     style={{
                       backgroundColor: category.status === 'on' 
                         ? '#7B1125' 
                         : category.status === 'partial'
                           ? '#f59e0b'
                           : '#9ca3af',
                       boxShadow: '0 3px 8px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05)',
                     }}
                   >
                     <span
                       className="absolute top-[2px] flex items-center justify-center rounded-full bg-white shadow-sm transition-all duration-200 ease-out"
                       style={{
                         width: '16px',
                         height: '16px',
                         left: category.status === 'on' || category.status === 'partial' ? '24px' : '2px',
                       }}
                     >
                       {category.status === 'on' || category.status === 'partial' ? (
                         <span style={{ 
                           color: category.status === 'on' ? '#7B1125' : '#f59e0b', 
                           fontSize: '8px', 
                           fontWeight: 'bold', 
                           lineHeight: 1 
                         }}>On</span>
                       ) : (
                         <span style={{ color: '#9ca3af', fontSize: '7.5px', fontWeight: 'bold', lineHeight: 1 }}>Off</span>
                       )}
                     </span>
                   </button>
                 )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
