import { useCaptains, useAssignCaptain } from '../../hooks/useOrders';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import { Dialog } from '../dialog';

interface CaptainPickerModalProps {
  open: boolean;
  orderId: string | null;
  currentCaptainId?: string | null;
  subtitle?: string;
  onClose: () => void;
  onAssigned?: () => void;
}

/** Shared dialog for assigning or moving a captain on an order. */
export function CaptainPickerModal({
  open,
  orderId,
  currentCaptainId,
  subtitle,
  onClose,
  onAssigned,
}: CaptainPickerModalProps) {
  const { data: captains = [] } = useCaptains();
  const assignCaptain = useAssignCaptain();

  const choose = async (captainId: string | null) => {
    if (!orderId) return;
    try {
      await assignCaptain.mutateAsync({ orderId, captainId });
      const name = captains.find((c) => c.id === captainId)?.name;
      toast.success(captainId ? `Assigned to ${name ?? 'captain'}` : 'Captain unassigned');
      onAssigned?.();
      onClose();
    } catch {
      toast.error('Could not assign captain');
    }
  };

  return (
    <Dialog
      open={open && !!orderId}
      onClose={onClose}
      title="Assign Captain"
      subtitle={subtitle}
      size="sm"
      flush
      closeDisabled={assignCaptain.isPending}
      bodyClassName="max-h-72"
    >
      <div className="divide-y divide-gray-100">
        {captains.length === 0 && (
          <p className="text-[12px] text-gray-500 px-5 sm:px-6 py-6 text-center">
            No captains configured.
          </p>
        )}
        {currentCaptainId && (
          <button
            type="button"
            onClick={() => choose(null)}
            disabled={assignCaptain.isPending}
            className="w-full flex items-center justify-between px-5 sm:px-6 py-2.5 text-red-600 hover:bg-gray-50 cursor-pointer text-[12px] font-bold disabled:opacity-50"
          >
            Unassign captain
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        {captains.map((c) => {
          const active = c.id === currentCaptainId;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => choose(c.id)}
              disabled={assignCaptain.isPending}
              className={`w-full flex items-center justify-between px-5 sm:px-6 py-2.5 hover:bg-gray-50 cursor-pointer disabled:opacity-50 ${active ? 'bg-[#FAF0F1]' : ''}`}
            >
              <div className="flex flex-col text-left">
                <span className="text-[12.5px] font-semibold text-gray-900">{c.name}</span>
                {c.phone && <span className="text-[10px] text-gray-400">{c.phone}</span>}
              </div>
              {active && <span className="text-[10px] font-bold text-[#7B1125]">Current</span>}
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}
