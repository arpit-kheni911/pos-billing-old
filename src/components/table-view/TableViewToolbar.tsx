import { Plus } from 'lucide-react';
import { TableViewLegend } from './TableViewLegend';
import { Button } from '../button/Button';

interface TableViewToolbarProps {
  moveKotEnabled: boolean;
  onMoveKotToggle: () => void;
  onContactless?: () => void;
}

export function TableViewToolbar({
  moveKotEnabled,
  onMoveKotToggle,
  onContactless,
}: TableViewToolbarProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 w-full">
      {/* Buttons Row */}
      <div className="flex flex-col min-[480px]:flex-row items-start min-[480px]:items-center gap-2 sm:gap-2.5 shrink-0">
        <Button
          variant="primary"
          size="sm"
          onClick={onContactless}
          leftIcon={<Plus className="w-4 h-4" />}
          className="btn-responsive"
        >
          Contactless
        </Button>

        <Button
          variant={moveKotEnabled ? 'secondary' : 'outline'}
          size="sm"
          onClick={onMoveKotToggle}
          className="rounded-full btn-responsive"
        >
          Move KOT / Items
        </Button>
      </div>

      {/* Legend Row - Horizontal scroll on smaller viewports, auto-width in laptop view */}
      <div className="w-full lg:w-auto overflow-x-auto scrollbar-hide py-1">
        <TableViewLegend />
      </div>
    </div>
  );
}
