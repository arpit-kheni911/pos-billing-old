import { TABLE_STATUS_META, type TableStatus } from './types';

const LEGEND_ORDER: TableStatus[] = ['blank', 'running', 'printed', 'paid', 'running_kot'];

export function TableViewLegend() {
  return (
    <div className="flex items-center gap-x-4 shrink-0">
      {LEGEND_ORDER.map((status) => {
        const meta = TABLE_STATUS_META[status];
        return (
          <div key={status} className="flex items-center gap-1.5 shrink-0">
            <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${meta.swatchClass}`} />
            <span className="text-[12px] font-medium text-gray-700 whitespace-nowrap">
              {meta.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
