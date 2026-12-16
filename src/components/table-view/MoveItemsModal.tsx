import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from '../dialog';
import type { OrderItemRecord, OrderRecord } from '../../services/order';

interface MoveItemsModalProps {
  open: boolean;
  sourceName: string;
  destName: string;
  order: OrderRecord | undefined;
  items: OrderItemRecord[];
  busy?: boolean;
  onClose: () => void;
  onConfirm: (orderItemIds: string[]) => void;
}

type ItemRow = {
  id: string;
  label: string;
  maxQty: number;
  kotLabel: string;
  checked: boolean;
  qty: number;
};

export function MoveItemsModal({
  open,
  sourceName,
  destName,
  order,
  items,
  busy = false,
  onClose,
  onConfirm,
}: MoveItemsModalProps) {
  const liveItems = useMemo(
    () => items.filter((i) => i.status !== 'cancelled'),
    [items],
  );

  const kotLabelById = useMemo(() => {
    const map: Record<string, string> = {};
    (order?.kots ?? []).forEach((k) => {
      map[k.id] = `KOT No. : ${k.kot_no}`;
    });
    return map;
  }, [order]);

  const [rows, setRows] = useState<ItemRow[]>([]);

  useEffect(() => {
    if (!open) return;
    setRows(
      liveItems.map((item) => ({
        id: item.id,
        label: item.variant_name ? `${item.name} (${item.variant_name})` : item.name,
        maxQty: item.quantity,
        kotLabel: item.kot_id
          ? kotLabelById[item.kot_id] || 'KOT'
          : item.status === 'sent'
            ? 'KOT'
            : 'Unsent',
        // Open with nothing selected — user picks items manually.
        checked: false,
        qty: 0,
      })),
    );
  }, [open, liveItems, kotLabelById]);

  const grouped = useMemo(() => {
    const map = new Map<string, ItemRow[]>();
    rows.forEach((row) => {
      const list = map.get(row.kotLabel) ?? [];
      list.push(row);
      map.set(row.kotLabel, list);
    });
    return [...map.entries()];
  }, [rows]);

  const selectedCount = rows.filter((r) => r.checked && r.qty > 0).length;

  const toggle = (id: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, checked: !r.checked, qty: !r.checked ? r.maxQty : r.qty }
          : r,
      ),
    );
  };

  const setQty = (id: string, nextQty: number) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const qty = Math.max(0, Math.min(r.maxQty, nextQty));
        return { ...r, qty, checked: qty > 0 };
      }),
    );
  };

  const handleConfirm = () => {
    const ids = rows.filter((r) => r.checked && r.qty > 0).map((r) => r.id);
    onConfirm(ids);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Move Items"
      subtitle={`Table ${sourceName} → Table ${destName}`}
      size="lg"
      flush
      closeDisabled={busy}
      footer={
        <>
          <DialogCancelButton onClick={onClose} disabled={busy}>
            Back
          </DialogCancelButton>
          <DialogPrimaryButton
            disabled={!selectedCount || busy}
            isLoading={busy}
            onClick={handleConfirm}
          >
            Move
          </DialogPrimaryButton>
        </>
      }
    >
      <div className="px-5 sm:px-6 py-2 border-b border-gray-100 flex items-center justify-between">
        <span className="text-[11px] font-bold text-gray-500">
          {selectedCount} of {rows.length} item(s) selected
        </span>
        <button
          type="button"
          className="text-[11px] font-bold text-[#7B1125] cursor-pointer"
          onClick={() => {
            const allOn = selectedCount === rows.length && rows.length > 0;
            setRows((prev) =>
              prev.map((r) => ({
                ...r,
                checked: !allOn,
                qty: !allOn ? r.maxQty : 0,
              })),
            );
          }}
        >
          {selectedCount === rows.length && rows.length > 0 ? 'Clear all' : 'Select all'}
        </button>
      </div>

      <div className="max-h-80 overflow-y-auto">
        {rows.length === 0 && (
          <p className="text-[12px] text-gray-500 px-5 sm:px-6 py-8 text-center">
            No items on this order.
          </p>
        )}
        {grouped.map(([kotLabel, groupRows]) => (
          <div key={kotLabel} className="border-b border-gray-100 last:border-b-0">
            <div className="px-5 sm:px-6 py-2 bg-gray-50 text-[11px] font-bold text-gray-700">
              {kotLabel}
            </div>
            <div className="divide-y divide-gray-100">
              {groupRows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center gap-3 px-5 sm:px-6 py-2.5 hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={row.checked && row.qty > 0}
                    onChange={() => toggle(row.id)}
                    className="w-4 h-4 accent-[#7B1125] cursor-pointer"
                  />
                  <span className="min-w-0 flex-1 text-[12px] font-semibold text-gray-900 truncate">
                    {row.label}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={busy || row.qty <= 0}
                      onClick={() => setQty(row.id, row.qty - 1)}
                      className="w-6 h-6 flex items-center justify-center border border-gray-200 rounded bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-[12px] font-bold text-gray-900">
                      {row.qty}
                    </span>
                    <button
                      type="button"
                      disabled={busy || row.qty >= row.maxQty}
                      onClick={() => setQty(row.id, row.qty + 1)}
                      className="w-6 h-6 flex items-center justify-center border border-gray-200 rounded bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
