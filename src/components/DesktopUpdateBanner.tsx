import { useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import { Button } from './button/Button';
import { formatBytes, useDesktopUpdate } from '../hooks/useDesktopUpdate';

/** Bottom-right card in POS Billing Desktop: update available → download → install. */
export function DesktopUpdateBanner() {
  const { state, download, install } = useDesktopUpdate();
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);

  if (!state) return null;
  const { status } = state;
  const showError = status === 'error' && state.source === 'user';
  const visible =
    (status === 'available' && dismissedVersion !== state.version) ||
    status === 'downloading' ||
    status === 'downloaded' ||
    showError;
  if (!visible) return null;

  const mac = state.installMode === 'manual-dmg';

  async function handleInstall() {
    setInstalling(true);
    const res = await install();
    if (!res.ok) setInstalling(false);
  }

  return (
    <div className="fixed bottom-4 right-4 z-[60] w-[320px] rounded-xl border border-gray-200 bg-white shadow-lg p-4 select-none">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 w-8 h-8 rounded-full bg-[#FAF0F1] text-[#7B1125] flex items-center justify-center shrink-0">
          {status === 'downloading' ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[12.5px] font-bold text-gray-900">
            {status === 'available' && `Version ${state.version} is available`}
            {status === 'downloading' && `Downloading version ${state.version}…`}
            {status === 'downloaded' && `Version ${state.version} is ready`}
            {showError && 'Update failed'}
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            You have version {state.currentVersion}.
          </p>

          {status === 'available' && state.releaseNotes && (
            <p className="text-[11px] text-gray-600 mt-2 whitespace-pre-line line-clamp-4">
              {state.releaseNotes}
            </p>
          )}

          {status === 'downloading' && (
            <div className="mt-2">
              <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                <div
                  className="h-full bg-[#7B1125] transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, state.percent ?? 0))}%` }}
                />
              </div>
              <p className="text-[10.5px] text-gray-500 mt-1">
                {state.percent != null ? `${state.percent}%` : ''}
                {state.total ? ` · ${formatBytes(state.transferred)} of ${formatBytes(state.total)}` : ''}
              </p>
            </div>
          )}

          {status === 'downloaded' && (
            <p className="text-[11px] text-gray-600 mt-2">
              {mac
                ? 'Click Install to open the installer, then drag POS Billing Desktop into Applications and replace the old one. The app will close.'
                : 'Click Restart and install. The app closes, updates, and opens again (about a minute).'}
            </p>
          )}

          {(showError || state.message) && (
            <p className={`text-[11px] mt-2 ${showError ? 'text-red-600' : 'text-gray-600'}`}>
              {state.message}
            </p>
          )}

          <div className="flex gap-2 mt-3">
            {(status === 'available' || showError) && (
              <Button size="sm" variant="primary" onClick={() => void download()}>
                {showError ? 'Try again' : 'Download'}
              </Button>
            )}
            {status === 'downloaded' && (
              <Button size="sm" variant="primary" isLoading={installing} onClick={() => void handleInstall()}>
                {mac ? 'Install' : 'Restart and install'}
              </Button>
            )}
            {status === 'available' && (
              <Button size="sm" variant="outline" onClick={() => setDismissedVersion(state.version)}>
                Later
              </Button>
            )}
          </div>
        </div>
        {status === 'available' && (
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setDismissedVersion(state.version)}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
