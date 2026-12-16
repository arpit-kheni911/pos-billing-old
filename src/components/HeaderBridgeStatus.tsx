import { useEffect, useRef, useState } from 'react';
import { Cable, Loader2, RefreshCw } from 'lucide-react';
import { useRefreshPrintBridge } from '../hooks/usePrintBridge';

type HeaderBridgeStatusProps = {
  /** Match the mobile header action cells. */
  mobile?: boolean;
};

const MIN_REFRESH_MS = 400;

export function HeaderBridgeStatus({ mobile = false }: HeaderBridgeStatusProps) {
  const { data, isLoading, refresh } = useRefreshPrintBridge();
  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const checking = (isLoading && !data) || refreshing;
  const online = Boolean(data?.ok);
  const statusLabel = checking ? 'Checking' : online ? 'Online' : 'Offline';

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  /** Same as Add Printer page: silent refresh, status updates in the menu. */
  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    const started = Date.now();
    try {
      await refresh();
    } catch {
      // Bridge offline / unreachable — UI status below updates; no toast.
    } finally {
      const elapsed = Date.now() - started;
      if (elapsed < MIN_REFRESH_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_REFRESH_MS - elapsed));
      }
      setRefreshing(false);
    }
  }

  const busy = refreshing;
  const dotClass = checking
    ? 'bg-gray-400'
    : online
      ? 'bg-emerald-500'
      : 'bg-amber-500';

  return (
    <div className={`relative ${mobile ? 'w-full' : 'shrink-0'}`} ref={rootRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        title={`Bridge ${statusLabel.toLowerCase()}`}
        onClick={() => setMenuOpen((open) => !open)}
        className={
          mobile
            ? `group w-full flex flex-col items-center justify-center gap-0.5 py-1.5 text-[#7B1125] bg-gray-50/50 border border-gray-100/50 rounded-xl cursor-pointer ${
                menuOpen ? 'bg-[#7B1125]/5 font-semibold' : ''
              }`
            : `group flex flex-col items-center justify-center gap-0.5 w-[36px] sm:w-[40px] md:w-[44px] lg:w-[56px] shrink-0 py-1 rounded-lg transition-all duration-200 cursor-pointer ${
                menuOpen
                  ? 'text-[#7B1125] bg-[#7B1125]/5 font-semibold'
                  : 'text-gray-500 hover:text-[#7B1125] hover:bg-[#7B1125]/5'
              }`
        }
      >
        <span className="relative w-5 h-5 md:w-[18px] md:h-[18px] flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
          <Cable
            className={mobile ? 'w-5 h-5' : 'w-[18px] h-[18px]'}
            strokeWidth={1.75}
          />
          <span
            className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full border border-white ${dotClass}`}
          />
        </span>
        <span className="text-[9.5px] md:text-[8px] lg:text-[9px] font-medium leading-tight text-center w-full truncate px-0.5">
          Bridge
        </span>
      </button>

      {menuOpen && (
        <div
          role="menu"
          className={`absolute z-50 mt-1.5 min-w-[200px] rounded-lg border border-gray-200 bg-white py-1 shadow-lg ${
            mobile ? 'left-0 right-0' : 'right-0'
          }`}
        >
          <div className="px-3 py-2 border-b border-gray-100">
            <p className="text-[11px] font-semibold text-gray-900">Print bridge</p>
            <p
              className={`text-[10px] font-medium mt-0.5 ${
                checking ? 'text-gray-500' : online ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {checking
                ? 'Checking connection…'
                : online
                  ? `Online${data?.version ? ` · v${data.version}` : ''}`
                  : 'Offline — start pos-print-bridge'}
            </p>
          </div>
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            aria-busy={busy}
            onClick={() => void handleRefresh()}
            className="w-full px-3 py-2 text-left !text-[11px] !font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2 disabled:opacity-70 disabled:cursor-wait cursor-pointer"
            style={{ fontSize: '11px', fontWeight: 500 }}
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 shrink-0 text-[#7B1125] animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 shrink-0 text-gray-500" />
            )}
            {busy ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      )}
    </div>
  );
}
