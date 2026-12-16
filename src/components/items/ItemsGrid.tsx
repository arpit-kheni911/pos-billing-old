import { Search } from 'lucide-react';
import { ItemCard } from './ItemCard';
import type { Item } from './ItemCard';

interface ItemsGridProps {
  items: Item[];
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectItem: (item: Item) => void;
}

export function ItemsGrid({
  items,
  searchQuery,
  onSearchChange,
  onSelectItem,
}: ItemsGridProps) {
  return (
    <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
      {/* Top Search Section */}
      <div className="mb-3 shrink-0">
        <div className="relative w-full">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search item"
            className="w-full h-8 pl-7 pr-3 border border-gray-200 rounded-lg text-[11.5px] text-gray-700 bg-white hover:bg-gray-50/50 focus:bg-white shadow-xs focus:outline-none focus:border-[#7B1125] focus:ring-0 transition-all duration-200 placeholder:text-gray-400/80 input-responsive"
          />
        </div>
      </div>

      {/* Grid of Item Cards */}
      <div className="flex-1 overflow-y-auto pr-1 pb-4 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
        {items.length > 0 ? (
          <div
            className="grid gap-3"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(125px, 1fr))' }}
          >
            {items.map((item) => (
              <ItemCard key={item.id} item={item} onSelect={onSelectItem} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-[200px] border-2 border-dashed border-gray-200 rounded-xl p-8 text-center bg-gray-50/50">
            <span className="text-gray-400 text-xs font-medium">No items found</span>
            <span className="text-gray-450 text-[11px] mt-1">
              Try searching for a different item or select another category
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
