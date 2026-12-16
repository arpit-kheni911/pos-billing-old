import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from '../dialog';
import { Button } from '../button/Button';
import type { CartItem } from './BillingPanel';
import type { SplitOrderPayload, SplitPreviewResult } from '../../services/order';

interface SplitBillModalProps {
  open: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onPreview: (payload: SplitOrderPayload) => Promise<SplitPreviewResult>;
  onConfirm: (payload: SplitOrderPayload) => Promise<void>;
  busy?: boolean;
}

interface BillBucket {
  id: string;
  label: string;
}

const newBucketId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `b_${Date.now()}_${Math.random()}`;

export function SplitBillModal({
  open,
  onClose,
  cartItems,
  onPreview,
  onConfirm,
  busy = false,
}: SplitBillModalProps) {
  const splittableItems = useMemo(
    () => cartItems.filter((l) => l.orderItemId),
    [cartItems],
  );

  const [bills, setBills] = useState<BillBucket[]>([
    { id: newBucketId(), label: 'Bill 1' },
    { id: newBucketId(), label: 'Bill 2' },
  ]);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBillId, setBulkBillId] = useState<string>('');
  const [preview, setPreview] = useState<SplitPreviewResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetState = useCallback(() => {
    const b1 = { id: newBucketId(), label: 'Bill 1' };
    const b2 = { id: newBucketId(), label: 'Bill 2' };
    setBills([b1, b2]);
    setBulkBillId(b1.id);
    setAssignments({});
    setSelectedIds(new Set());
    setPreview(null);
    setError(null);
  }, []);

  useEffect(() => {
    if (open) resetState();
  }, [open, resetState]);

  const buildPayload = useCallback((): SplitOrderPayload | null => {
    const itemIds = splittableItems.map((l) => l.orderItemId!);
    const assigned = new Set<string>();
    const payloadBills = bills.map((bill) => {
      const order_item_ids = itemIds.filter((id) => assignments[id] === bill.id);
      order_item_ids.forEach((id) => assigned.add(id));
      return { label: bill.label, order_item_ids };
    });
    if (assigned.size !== itemIds.length) return null;
    return { split_type: 'item', bills: payloadBills };
  }, [splittableItems, bills, assignments]);

  const allAssigned = useMemo(() => {
    if (!splittableItems.length) return false;
    return splittableItems.every((l) => assignments[l.orderItemId!]);
  }, [splittableItems, assignments]);

  const eachBillHasItems = useMemo(() => {
    return bills.every((bill) =>
      splittableItems.some((l) => assignments[l.orderItemId!] === bill.id),
    );
  }, [bills, splittableItems, assignments]);

  const canPreview = allAssigned && eachBillHasItems && bills.length >= 2;

  const handlePreview = async () => {
    const payload = buildPayload();
    if (!payload) {
      setError('Assign every item to a bill before previewing.');
      return;
    }
    setError(null);
    setPreviewLoading(true);
    try {
      const result = await onPreview(payload);
      setPreview(result);
    } catch {
      setError('Could not preview split totals.');
      setPreview(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleConfirm = async () => {
    const payload = buildPayload();
    if (!payload) {
      setError('Assign every item to a bill before confirming.');
      return;
    }
    setError(null);
    try {
      await onConfirm(payload);
      onClose();
    } catch {
      setError('Could not split the bill.');
    }
  };

  const toggleSelect = (orderItemId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderItemId)) next.delete(orderItemId);
      else next.add(orderItemId);
      return next;
    });
  };

  const assignSelected = (billId: string) => {
    if (!billId || !selectedIds.size) return;
    setAssignments((prev) => {
      const next = { ...prev };
      selectedIds.forEach((id) => {
        next[id] = billId;
      });
      return next;
    });
    setSelectedIds(new Set());
    setPreview(null);
  };

  const assignOne = (orderItemId: string, billId: string) => {
    setAssignments((prev) => ({ ...prev, [orderItemId]: billId }));
    setPreview(null);
  };

  const addBill = () => {
    const n = bills.length + 1;
    const bill = { id: newBucketId(), label: `Bill ${n}` };
    setBills((prev) => [...prev, bill]);
    setPreview(null);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Split Bill (Item-wise)"
      size="2xl"
      closeDisabled={busy}
      footer={
        <>
          <DialogCancelButton onClick={onClose} disabled={busy}>
            Cancel
          </DialogCancelButton>
          <Button
            variant="outline"
            size="md"
            disabled={!canPreview || previewLoading || busy}
            onClick={handlePreview}
            className="w-full sm:w-auto min-w-[90px] shadow-sm cursor-pointer"
          >
            {previewLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Preview'}
          </Button>
          <DialogPrimaryButton
            disabled={!canPreview || !preview || busy}
            onClick={handleConfirm}
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Confirm Split'}
          </DialogPrimaryButton>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-[11px] text-gray-500">
          Assign each line to a bill (full quantity only). All items must be assigned before
          confirming.
        </p>

        <div className="flex flex-wrap items-center gap-2 p-2.5 bg-gray-50 rounded-lg border border-gray-100">
          <span className="text-[10px] font-bold text-gray-500 uppercase">Bulk assign</span>
          <select
            value={bulkBillId}
            onChange={(e) => setBulkBillId(e.target.value)}
            className="h-7 px-2 border border-gray-300 rounded text-[11px] font-bold cursor-pointer"
          >
            {bills.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            size="xs"
            disabled={!selectedIds.size}
            onClick={() => assignSelected(bulkBillId)}
            className="!text-[10px]"
          >
            Assign selected ({selectedIds.size})
          </Button>
          <button
            type="button"
            onClick={addBill}
            className="ml-auto flex items-center gap-1 text-[10px] font-bold text-[#7B1125] hover:underline cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add bill
          </button>
        </div>

        <div className="border border-gray-200 rounded-lg overflow-hidden">
          <div className="grid grid-cols-[auto_1fr_auto] gap-2 px-3 py-2 bg-gray-50 border-b border-gray-200 text-[9px] font-bold text-gray-500 uppercase">
            <span />
            <span>Item</span>
            <span>Bill</span>
          </div>
          {splittableItems.map((line) => {
            const oid = line.orderItemId!;
            return (
              <div
                key={line.lineId}
                className="grid grid-cols-[auto_1fr_auto] gap-2 px-3 py-2 border-b border-gray-100 last:border-0 items-center text-[11px]"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.has(oid)}
                  onChange={() => toggleSelect(oid)}
                  className="w-3.5 h-3.5 rounded border-gray-300 text-[#7B1125] cursor-pointer"
                />
                <div className="min-w-0">
                  <div className="font-bold text-gray-900 truncate">
                    {line.item.name}
                    {line.variantName ? ` · ${line.variantName}` : ''}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    Qty {line.quantity} · ₹
                    {((line.unitPrice + line.addonsTotal) * line.quantity).toFixed(0)}
                  </div>
                </div>
                <select
                  value={assignments[oid] || ''}
                  onChange={(e) => assignOne(oid, e.target.value)}
                  className="h-7 px-1.5 border border-gray-300 rounded text-[10px] font-bold cursor-pointer max-w-[100px]"
                >
                  <option value="">—</option>
                  {bills.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>

        {preview && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {preview.bills.map((bill) => (
              <div
                key={bill.split_index}
                className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/50"
              >
                <div className="text-[11px] font-extrabold text-gray-800">{bill.label}</div>
                <div className="text-[10px] text-gray-500 mt-0.5">{bill.item_count} items</div>
                <div className="text-[14px] font-black text-[#7B1125] mt-1">
                  ?{bill.total.toFixed(2)}
                </div>
                {bill.discount_amount > 0 && (
                  <div className="mt-0.5 text-[9px] font-bold text-emerald-700">
                    Discount ??{bill.discount_amount.toFixed(2)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {error && <p className="text-[11px] text-red-600 font-medium">{error}</p>}
      </div>
    </Dialog>
  );
}
