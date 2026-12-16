import { RefreshCw } from 'lucide-react';
import { Button } from '../button/Button';

interface TableViewHeaderProps {
  onRefresh?: () => void;
  onDelivery?: () => void;
  onAddTable?: () => void;
}

export function TableViewHeader({ onRefresh, onDelivery, onAddTable }: TableViewHeaderProps) {
  return (
    <div className="flex flex-col gap-2.5 min-[480px]:flex-row min-[480px]:items-center min-[480px]:justify-between w-full">
      <h1 className="text-lg min-[480px]:text-xl md:text-2xl font-bold text-gray-900 tracking-tight">Table View</h1>

      <div className="flex items-center gap-2 sm:gap-2.5">
        <Button
          variant="outline"
          size="icon"
          onClick={onRefresh}
          className="btn-icon-responsive"
          title="Refresh"
        >
          <RefreshCw className="w-4 h-4" />
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={onDelivery}
          className="btn-responsive"
        >
          Pickup
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={onAddTable}
          className="btn-responsive"
        >
          Add Table
        </Button>
      </div>
    </div>
  );
}
