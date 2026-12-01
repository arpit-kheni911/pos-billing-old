import { ArrowRightLeft, FileText, ListOrdered } from 'lucide-react';
import {
  Dialog,
  DialogCancelButton,
} from '../dialog';
import { Button } from '../button/Button';

export type MoveAction = 'table' | 'kot' | 'items';

interface MoveChoiceModalProps {
  open: boolean;
  sourceName: string;
  destName: string;
  onSelect: (action: MoveAction) => void;
  onBack: () => void;
  onCancel: () => void;
}

export function MoveChoiceModal({
  open,
  sourceName,
  destName,
  onSelect,
  onBack,
  onCancel,
}: MoveChoiceModalProps) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title="Choose move type"
      subtitle={`Table ${sourceName} → Table ${destName}`}
      size="sm"
      footerClassName="!justify-between sm:!justify-between"
      footer={
        <>
          <DialogCancelButton onClick={onBack}>Back</DialogCancelButton>
          <Button
            variant="ghost"
            size="md"
            onClick={onCancel}
            className="w-full sm:w-auto cursor-pointer"
          >
            Cancel
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => onSelect('table')}
          className="w-full flex items-start gap-3 px-3 py-3 rounded-lg border border-gray-200 hover:border-[#7B1125]/40 hover:bg-[#FAF0F1]/50 text-left cursor-pointer transition-colors"
        >
          <ArrowRightLeft className="w-4 h-4 mt-0.5 text-[#7B1125] shrink-0" />
          <span>
            <span className="block text-[13px] font-bold text-gray-900">Move Table</span>
            <span className="block text-[11px] text-gray-500 mt-0.5">
              Move the entire order to the destination table.
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('kot')}
          className="w-full flex items-start gap-3 px-3 py-3 rounded-lg border border-gray-200 hover:border-[#7B1125]/40 hover:bg-[#FAF0F1]/50 text-left cursor-pointer transition-colors"
        >
          <FileText className="w-4 h-4 mt-0.5 text-[#7B1125] shrink-0" />
          <span>
            <span className="block text-[13px] font-bold text-gray-900">Move KOT</span>
            <span className="block text-[11px] text-gray-500 mt-0.5">
              Select one or more KOTs to move.
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('items')}
          className="w-full flex items-start gap-3 px-3 py-3 rounded-lg border border-gray-200 hover:border-[#7B1125]/40 hover:bg-[#FAF0F1]/50 text-left cursor-pointer transition-colors"
        >
          <ListOrdered className="w-4 h-4 mt-0.5 text-[#7B1125] shrink-0" />
          <span>
            <span className="block text-[13px] font-bold text-gray-900">Move Items</span>
            <span className="block text-[11px] text-gray-500 mt-0.5">
              Pick specific items with quantity.
            </span>
          </span>
        </button>
      </div>
    </Dialog>
  );
}
