import { useMemo, useState } from 'react';
import { Plus, Minus, Check } from 'lucide-react';
import { Dialog, DialogPrimaryButton } from '../dialog';
import type { Item } from './ItemCard';
import { useItemOptions } from '../../hooks/useOrders';

export interface SelectedAddon {
  addon_item_id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface ItemSelection {
  variantId: string | null;
  variantName: string | null;
  unitPrice: number;
  addons: SelectedAddon[];
  quantity: number;
}

interface ItemOptionsModalProps {
  item: Item;
  onClose: () => void;
  onConfirm: (selection: ItemSelection) => void;
}

export function ItemOptionsModal({ item, onClose, onConfirm }: ItemOptionsModalProps) {
  const { data, isLoading } = useItemOptions(item.id);
  const variants = data?.variants ?? [];
  const addonGroups = data?.addonGroups ?? [];

  const [variantId, setVariantId] = useState<string | null>(null);
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});
  const [quantity, setQuantity] = useState(1);

  const defaultVariantId = useMemo(() => {
    if (!variants.length) return null;
    return (variants.find((v) => v.is_default) ?? variants[0]).variant_id;
  }, [variants]);

  const effectiveVariantId = variantId ?? defaultVariantId;

  const unitPrice = useMemo(() => {
    if (effectiveVariantId) {
      const v = variants.find((x) => x.variant_id === effectiveVariantId);
      if (v && v.price_override != null) return Number(v.price_override);
    }
    return Number(item.price) || 0;
  }, [effectiveVariantId, variants, item.price]);

  const selectedAddons: SelectedAddon[] = useMemo(() => {
    const list: SelectedAddon[] = [];
    for (const g of addonGroups) {
      for (const a of g.items) {
        const q = addonQty[a.id] || 0;
        if (q > 0) list.push({ addon_item_id: a.id, name: a.name, price: Number(a.price), quantity: q });
      }
    }
    return list;
  }, [addonGroups, addonQty]);

  const addonsTotal = selectedAddons.reduce((s, a) => s + a.price * a.quantity, 0);
  const lineTotal = (unitPrice + addonsTotal) * quantity;

  const toggleAddon = (id: string, max: number) => {
    setAddonQty((prev) => {
      const cur = prev[id] || 0;
      return { ...prev, [id]: cur > 0 ? 0 : Math.min(1, max || 1) };
    });
  };
  const bumpAddon = (id: string, delta: number, max: number) => {
    setAddonQty((prev) => {
      const cur = prev[id] || 0;
      const next = Math.max(0, Math.min(cur + delta, max || 99));
      return { ...prev, [id]: next };
    });
  };

  const confirm = () => {
    const v = effectiveVariantId
      ? variants.find((x) => x.variant_id === effectiveVariantId)
      : null;
    onConfirm({
      variantId: effectiveVariantId,
      variantName: v?.variant_name ?? null,
      unitPrice,
      addons: selectedAddons,
      quantity,
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={item.name}
      size="md"
      footerClassName="!justify-between sm:!justify-between"
      footer={
        <>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-7 h-7 flex items-center justify-center border border-gray-200 rounded-md bg-white text-gray-600 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-8 text-center text-[13px] font-bold">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="w-7 h-7 flex items-center justify-center border border-gray-200 rounded-md bg-white text-gray-600 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <DialogPrimaryButton onClick={confirm} className="flex-1 sm:flex-none font-bold">
            Add · ₹{lineTotal.toFixed(0)}
          </DialogPrimaryButton>
        </>
      }
    >
      <div className="space-y-4">
        {isLoading ? (
          <div className="py-8 text-center text-gray-400 text-[12px]">Loading options…</div>
        ) : (
          <>
            {variants.length > 0 && (
              <div>
                <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-2">
                  Size / Variant
                </div>
                <div className="space-y-1.5">
                  {variants.map((v) => {
                    const active = effectiveVariantId === v.variant_id;
                    const price =
                      v.price_override != null ? Number(v.price_override) : Number(item.price);
                    return (
                      <button
                        key={v.variant_id}
                        type="button"
                        onClick={() => setVariantId(v.variant_id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-[12px] font-semibold cursor-pointer transition-all ${
                          active
                            ? 'border-[#7B1125] bg-[#FAF0F1] text-[#7B1125]'
                            : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${active ? 'border-[#7B1125]' : 'border-gray-300'}`}
                          >
                            {active && <span className="w-2 h-2 rounded-full bg-[#7B1125]" />}
                          </span>
                          {v.variant_name}
                        </span>
                        <span>₹{price.toFixed(0)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {addonGroups.map((g) => (
              <div key={g.mapping_id}>
                <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-2 flex items-center gap-2">
                  <span>{g.group_name}</span>
                  {g.is_required && (
                    <span className="text-[9px] text-red-500 normal-case">required</span>
                  )}
                  {g.max_select > 0 && (
                    <span className="text-[9px] text-gray-400 normal-case">max {g.max_select}</span>
                  )}
                </div>
                <div className="space-y-1.5">
                  {g.items.map((a) => {
                    const q = addonQty[a.id] || 0;
                    const active = q > 0;
                    return (
                      <div
                        key={a.id}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-[12px] font-semibold transition-all ${
                          active ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleAddon(a.id, g.max_select)}
                          className="flex items-center gap-2 cursor-pointer flex-1 text-left"
                        >
                          <span
                            className={`w-4 h-4 rounded border-2 flex items-center justify-center ${active ? 'border-emerald-500 bg-emerald-500' : 'border-gray-300'}`}
                          >
                            {active && <Check className="w-3 h-3 text-white" strokeWidth={4} />}
                          </span>
                          <span className={active ? 'text-emerald-700' : 'text-gray-700'}>
                            {a.name}
                          </span>
                        </button>
                        <div className="flex items-center gap-2">
                          {active && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => bumpAddon(a.id, -1, g.max_select)}
                                className="w-5 h-5 flex items-center justify-center border border-gray-200 rounded bg-white text-gray-600 cursor-pointer"
                              >
                                <Minus className="w-2.5 h-2.5" />
                              </button>
                              <span className="w-5 text-center text-[11px] font-bold">{q}</span>
                              <button
                                type="button"
                                onClick={() => bumpAddon(a.id, 1, g.max_select)}
                                className="w-5 h-5 flex items-center justify-center border border-gray-200 rounded bg-white text-gray-600 cursor-pointer"
                              >
                                <Plus className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          )}
                          <span className="text-gray-500 w-10 text-right">
                            +₹{Number(a.price).toFixed(0)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </Dialog>
  );
}
