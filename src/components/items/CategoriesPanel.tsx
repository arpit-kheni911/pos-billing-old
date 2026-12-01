export interface Category {
  id: string;
  name: string;
  count: number;
}

interface CategoriesPanelProps {
  categories: Category[];
  activeCategoryId: string;
  onSelectCategory: (id: string) => void;
  onAddCategory?: () => void;
}

export function CategoriesPanel({
  categories,
  activeCategoryId,
  onSelectCategory,
}: CategoriesPanelProps) {
  return (
    <div className="hidden lg:flex w-[140px] lg:w-[160px] bg-white rounded-lg border border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex-col h-full overflow-hidden shrink-0">
      <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent py-1">
        {categories.map((category) => {
          const isActive = category.id === activeCategoryId;
          return (
            <div
              key={category.id}
              className={`w-full relative flex items-center py-2.5 px-2 text-left transition-all duration-200 group ${
                isActive
                  ? 'bg-[#FAF0F1] text-[#7B1125]'
                  : 'bg-white text-gray-650 hover:bg-gray-50 hover:text-gray-950'
              }`}
            >
              {isActive && (
                <div className="absolute left-0 top-0 bottom-0 w-[5px] bg-[#7B1125]" />
              )}

              <button
                type="button"
                onClick={() => onSelectCategory(category.id)}
                className="flex-1 min-w-0 text-left cursor-pointer pl-2"
              >
                <span
                  className={`text-[12px] font-medium leading-normal select-none truncate block ${
                    isActive ? 'font-bold' : ''
                  }`}
                >
                  {category.name}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
