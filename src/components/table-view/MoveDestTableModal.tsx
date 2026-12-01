import { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from '../dialog';
import type { TableViewItem, TableViewSection } from './types';

interface MoveDestTableModalProps {
  open: boolean;
  sourceTable: TableViewItem;
  sections: TableViewSection[];
  onCancel: () => void;
  onContinue: (dest: TableViewItem) => void;
}

const isValidDest = (table: TableViewItem, sourceId: string) => {
  if (table.id === sourceId) return false;
  if (table.kind === 'temp' || table.kind === 'parcel') return false;
  if (table.status === 'printed' || table.status === 'paid') return false;
  return true;
};

export function MoveDestTableModal({
  open,
  sourceTable,
  sections,
  onCancel,
  onContinue,
}: MoveDestTableModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tableNoInput, setTableNoInput] = useState('');

  const destSections = useMemo(() => {
    return sections
      .map((section) => ({
        ...section,
        tables: section.tables.filter((t) => isValidDest(t, sourceTable.id)),
      }))
      .filter((s) => s.tables.length > 0);
  }, [sections, sourceTable.id]);

  const allDestTables = useMemo(
    () => destSections.flatMap((s) => s.tables),
    [destSections],
  );

  useEffect(() => {
    if (open) {
      setSelectedId(null);
      setTableNoInput('');
    }
  }, [open, sourceTable.id]);

  useEffect(() => {
    if (!tableNoInput.trim()) return;
    const match = allDestTables.find(
      (t) => t.name.toLowerCase() === tableNoInput.trim().toLowerCase(),
    );
    if (match) setSelectedId(match.id);
  }, [tableNoInput, allDestTables]);

  const selected = allDestTables.find((t) => t.id === selectedId) ?? null;

  const handleSelect = (table: TableViewItem) => {
    setSelectedId(table.id);
    setTableNoInput(table.name);
  };

  const handleContinue = () => {
    if (!selected) return;
    onContinue(selected);
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={`Move KOT/Items - ${sourceTable.name}`}
      size="3xl"
      footerClassName="!flex-col sm:!flex-row sm:!items-center !justify-stretch sm:!justify-between gap-3"
      footer={
        <>
          <div className="flex items-center gap-2 min-w-0 flex-1 w-full sm:w-auto order-first">
            <label className="text-[12px] font-bold text-gray-700 whitespace-nowrap">
              Table No.
            </label>
            <input
              type="text"
              value={tableNoInput}
              onChange={(e) => setTableNoInput(e.target.value)}
              placeholder="Type table no."
              className="w-28 sm:w-36 h-8 px-2 border border-gray-300 rounded-md text-[12px] font-bold focus:outline-none focus:border-[#7B1125] bg-white"
            />
          </div>
          <div className="flex items-center justify-end gap-2 shrink-0 w-full sm:w-auto">
            <DialogCancelButton onClick={onCancel}>Cancel</DialogCancelButton>
            <DialogPrimaryButton disabled={!selected} onClick={handleContinue}>
              Move
            </DialogPrimaryButton>
          </div>
        </>
      }
    >
      {destSections.length === 0 ? (
        <p className="text-[12px] text-gray-500 text-center py-12">
          No available destination tables.
        </p>
      ) : (
        <div className="space-y-4">
          {destSections.map((section) => (
            <div key={section.id}>
              <h3 className="text-[12px] font-bold text-gray-700 mb-2">{section.name}</h3>
              <div className="flex flex-wrap gap-2">
                {section.tables.map((table) => {
                  const active = table.id === selectedId;
                  return (
                    <button
                      key={table.id}
                      type="button"
                      onClick={() => handleSelect(table)}
                      className={`min-w-[3.25rem] h-9 px-2.5 rounded-md text-[12px] font-bold border border-dashed transition-all cursor-pointer ${
                        active
                          ? 'border-[#7B1125] bg-[#FAF0F1] text-[#7B1125]'
                          : 'border-gray-300 bg-white text-gray-800 hover:border-[#7B1125]/50 hover:bg-gray-50'
                      }`}
                    >
                      {table.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}
