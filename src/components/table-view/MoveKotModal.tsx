import { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from '../dialog';
import type { OrderRecord } from '../../services/order';

interface MoveKotModalProps {
  open: boolean;
  sourceName: string;
  destName: string;
  order: OrderRecord | undefined;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (orderItemIds: string[]) => void;
}

type KotGroup = {
  id: string;
  label: string;
  orderItemIds: string[];
  itemNames: string[];
};

export function MoveKotModal({
  open,
  sourceName,
  destName,
  order,
  busy = false,
  onClose,
  onConfirm,
}: MoveKotModalProps) {
  const kotGroups = useMemo<KotGroup[]>(() => {
    const liveItems = (order?.items ?? []).filter((i) => i.status !== 'cancelled');
    const kots = (order?.kots ?? []).filter((k) => k.status !== 'cancelled');

    if (kots.length > 0) {
      return kots
        .map((kot) => {
          const fromKotItems = (kot.items ?? [])
            .map((ki) => ki.order_item_id)
            .filter((id): id is string => Boolean(id));
          const linked = liveItems.filter(
            (i) => i.kot_id === kot.id || fromKotItems.includes(i.id),
          );
          const ids = linked.length
            ? linked.map((i) => i.id)
            : fromKotItems.filter((id) => liveItems.some((i) => i.id === id));
          return {
            id: kot.id,
            label: `KOT No. : ${kot.kot_no}`,
            orderItemIds: ids,
            itemNames: linked.map((i) =>
              i.variant_name ? `${i.name} (${i.variant_name})` : i.name,
            ),
          };
        })
        .filter((g) => g.orderItemIds.length > 0);
    }

    if (liveItems.length === 0) return [];
    return [
      {
        id: 'unsent',
        label: 'Unsent items',
        orderItemIds: liveItems.map((i) => i.id),
        itemNames: liveItems.map((i) =>
          i.variant_name ? `${i.name} (${i.variant_name})` : i.name,
        ),
      },
    ];
  }, [order]);

  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (open) {
      // Open with nothing selected — user picks KOTs manually.
      setSelected(new Set());
    }
  }, [open, kotGroups]);

  const allSelected = kotGroups.length > 0 && selected.size === kotGroups.length;

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const collectItemIds = () => {
    const ids = new Set<string>();
    kotGroups.forEach((g) => {
      if (selected.has(g.id)) g.orderItemIds.forEach((id) => ids.add(id));
    });
    return [...ids];
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Move KOT"
      subtitle={`Table ${sourceName} → Table ${destName}`}
      size="md"
      flush
      closeDisabled={busy}
      footer={
        <>
          <DialogCancelButton onClick={onClose} disabled={busy}>
            Back
          </DialogCancelButton>
          <DialogPrimaryButton
            disabled={!selected.size || busy}
            isLoading={busy}
            onClick={() => onConfirm(collectItemIds())}
          >
            Move
          </DialogPrimaryButton>
        </>
      }
    >
      <div className="px-5 sm:px-6 py-2 border-b border-gray-100 flex items-center justify-between">
        <span className="text-[11px] font-bold text-gray-500">
          {selected.size} of {kotGroups.length} KOT(s) selected
        </span>
        <button
          type="button"
          className="text-[11px] font-bold text-[#7B1125] cursor-pointer"
          onClick={() =>
            setSelected(allSelected ? new Set() : new Set(kotGroups.map((g) => g.id)))
          }
        >
          {allSelected ? 'Clear all' : 'Select all'}
        </button>
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
        {kotGroups.length === 0 && (
          <p className="text-[12px] text-gray-500 px-5 sm:px-6 py-8 text-center">
            No KOTs available to move.
          </p>
        )}
        {kotGroups.map((kot) => {
          const checked = selected.has(kot.id);
          return (
            <label
              key={kot.id}
              className="flex items-start gap-3 px-5 sm:px-6 py-3 hover:bg-gray-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(kot.id)}
                className="w-4 h-4 mt-0.5 accent-[#7B1125]"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-bold text-gray-900">{kot.label}</span>
                <span className="block text-[10px] text-gray-500 mt-0.5">
                  {kot.itemNames.length} item(s)
                  {kot.itemNames.length > 0 ? ` · ${kot.itemNames.slice(0, 3).join(', ')}` : ''}
                  {kot.itemNames.length > 3 ? '…' : ''}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </Dialog>
  );
}
