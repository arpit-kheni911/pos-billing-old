import { ArrowRightLeft, X } from 'lucide-react';
import { Button } from '../button/Button';

interface MoveModeBannerProps {
  stepLabel: string;
  sourceName?: string;
  destName?: string;
  itemCount?: number | null;
  onCancel: () => void;
}

export function MoveModeBanner({
  stepLabel,
  sourceName,
  destName,
  itemCount,
  onCancel,
}: MoveModeBannerProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-950">
      <div className="flex items-start gap-2 min-w-0 flex-1">
        <ArrowRightLeft className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
        <div className="min-w-0">
          <p className="text-[12px] font-extrabold leading-tight">{stepLabel}</p>
          <p className="text-[10px] font-medium text-amber-800/80 mt-0.5 truncate">
            {sourceName ? (
              <>
                From <span className="font-bold">Table {sourceName}</span>
                {itemCount != null && itemCount > 0 ? ` · ${itemCount} item(s)` : ''}
                {destName ? (
                  <>
                    {' '}
                    → <span className="font-bold">Table {destName}</span>
                  </>
                ) : null}
              </>
            ) : (
              'Select a running or running-KOT source table to begin.'
            )}
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        size="xs"
        onClick={onCancel}
        leftIcon={<X className="w-3 h-3" />}
        className="shrink-0 !border-amber-300 !text-amber-900 hover:!bg-amber-100"
      >
        Cancel move
      </Button>
    </div>
  );
}
