import { TableViewCard, type MoveCardRole } from './TableViewCard';
import type { TableViewItem, TableViewSection as TableViewSectionType } from './types';

interface TableViewSectionProps {
  section: TableViewSectionType;
  onViewTable?: (table: TableViewItem) => void;
  onPrintTable?: (table: TableViewItem) => void;
  onSettleTable?: (table: TableViewItem) => void;
  getMoveRole?: (table: TableViewItem) => MoveCardRole;
  onMoveSelect?: (table: TableViewItem) => void;
}

export function TableViewSection({
  section,
  onViewTable,
  onPrintTable,
  onSettleTable,
  getMoveRole,
  onMoveSelect,
}: TableViewSectionProps) {
  return (
    <section className="space-y-0.5">
      <h2 className="text-[14px] font-bold text-gray-900 tracking-wide">{section.name}</h2>
      <div className="flex flex-wrap gap-2 sm:gap-2.5 pt-1 pb-3 px-0.5">
        {section.tables.map((table) => (
          <TableViewCard
            key={table.id}
            table={table}
            onView={onViewTable}
            onPrint={onPrintTable}
            onSettle={onSettleTable}
            moveRole={getMoveRole?.(table) ?? 'none'}
            onMoveSelect={onMoveSelect}
          />
        ))}
      </div>
    </section>
  );
}
