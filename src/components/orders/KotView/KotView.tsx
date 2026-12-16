import { useMemo, useState } from 'react';
import {
  EMPTY_KOT_ADVANCED_FILTERS,
  KotFilters,
  type KotAdvancedFilters,
} from './KotFilters';
import { KotGrid } from './KotGrid';

export function KotView() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [draft, setDraft] = useState<KotAdvancedFilters>(EMPTY_KOT_ADVANCED_FILTERS);
  const [applied, setApplied] = useState<KotAdvancedFilters>(EMPTY_KOT_ADVANCED_FILTERS);
  const [quickQuery, setQuickQuery] = useState('');

  const filters = useMemo(
    () => ({
      ...applied,
      quickQuery,
    }),
    [applied, quickQuery],
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
      <KotFilters
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((open) => !open)}
        draft={draft}
        onDraftChange={setDraft}
        onSearch={() => setApplied(draft)}
        onReset={() => {
          setDraft(EMPTY_KOT_ADVANCED_FILTERS);
          setApplied(EMPTY_KOT_ADVANCED_FILTERS);
          setQuickQuery('');
        }}
        quickQuery={quickQuery}
        onQuickQueryChange={setQuickQuery}
      />

      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
        <KotGrid filters={filters} />
      </div>
    </div>
  );
}
