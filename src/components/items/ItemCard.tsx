
export interface Item {
  id: string;
  name: string;
  price: number;
  categoryIds: string[];
  shortCode?: string;
  onlineName?: string;
  description?: string;
  hasVariation?: boolean;
  hasAddon?: boolean;
  gstType?: string | null;
  /** GST_Slab codes from menu_item_taxes. */
  taxCodes?: string[];
  /** Resolved GST % for this item (0 = no GST). */
  taxPercent?: number;
}

interface ItemCardProps {
  item: Item;
  onSelect: (item: Item) => void;
}

export function ItemCard({ item, onSelect }: ItemCardProps) {
  return (
    <button
      onClick={() => onSelect(item)}
      title={item.name}
      className="bg-white rounded-lg border border-gray-200 hover:border-emerald-500/30 hover:shadow-[0_4px_12px_rgba(16,185,129,0.06)] active:scale-[0.98] transition-all duration-250 text-left p-2.5 min-h-[56px] flex flex-col justify-center cursor-pointer relative overflow-hidden group select-none w-full no-tooltip"
    >
      {/* Green vertical bar on the left */}
      <div className="absolute left-0 top-0 bottom-0 w-[3.5px] bg-emerald-500 group-hover:bg-emerald-600 transition-colors" />

      {/* Item Name */}
      <span className="font-semibold text-gray-800 text-[11.5px] leading-snug line-clamp-2 pl-1.5 select-none w-full break-words">
        {item.name}
      </span>
      {(item.hasVariation || item.hasAddon) && (
        <span className="absolute top-1 right-1 text-[7px] font-bold text-amber-600 bg-amber-50 border border-amber-200 rounded px-1 py-[1px] uppercase tracking-wide">
          {item.hasVariation && item.hasAddon ? 'Options' : item.hasVariation ? 'Size' : 'Add-on'}
        </span>
      )}
    </button>
  );
}
