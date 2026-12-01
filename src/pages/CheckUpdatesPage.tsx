import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '../components/button/Button';
import { formatBytes, useDesktopUpdate } from '../hooks/useDesktopUpdate';

export function CheckUpdatesPage() {
  const { supported, state, check, download, install } = useDesktopUpdate();
  const [installing, setInstalling] = useState(false);
  const checking = state?.status === 'checking';

  const handleCheckUpdate = () => {
    if (!supported) {
      window.location.reload();
      return;
    }
    void check();
  };

  const handleInstall = async () => {
    setInstalling(true);
    const res = await install();
    if (!res.ok) setInstalling(false);
  };

  const versionLabel = supported
    ? state
      ? `Version ${state.currentVersion}`
      : 'Version …'
    : 'Web version';

  let statusText: string | null = null;
  let statusTone = 'text-gray-600';
  if (state) {
    switch (state.status) {
      case 'up-to-date':
        statusText = 'You are on the latest version.';
        statusTone = 'text-emerald-700';
        break;
      case 'available':
        statusText = `Version ${state.version} is available.`;
        break;
      case 'downloading':
        statusText = `Downloading version ${state.version}… ${state.percent ?? 0}%${
          state.total ? ` (${formatBytes(state.transferred)} of ${formatBytes(state.total)})` : ''
        }`;
        break;
      case 'downloaded':
        statusText =
          state.installMode === 'manual-dmg'
            ? `Version ${state.version} downloaded. Click Install, then drag the app into Applications.`
            : `Version ${state.version} downloaded. Restart to install.`;
        statusTone = 'text-emerald-700';
        break;
      case 'error':
        statusText = state.message;
        statusTone = 'text-red-600';
        break;
      case 'not-configured':
      case 'unsupported':
        statusText = state.message;
        break;
      default:
        statusText = null;
    }
  }
  if (state?.message && state.status !== 'error' && state.status !== 'not-configured' && state.status !== 'unsupported') {
    statusText = [statusText, state.message].filter(Boolean).join(' ');
  }
  const canCheck =
    !supported || (state != null && state.status !== 'unsupported' && state.status !== 'not-configured');

  return (
    <div className="flex items-center justify-center w-full min-h-[calc(100vh-110px)] select-none px-4 py-2 sm:py-4">
      <div className="w-full max-w-[720px] bg-white border border-gray-100 rounded-3xl px-4 py-8 sm:px-12 sm:py-10 flex flex-col items-center shadow-[0_4px_24px_rgba(0,0,0,0.02)]">
        <div className="relative mb-5">
          <div className="w-[230px] h-[130px] min-[360px]:w-[260px] min-[360px]:h-[150px] sm:w-[280px] sm:h-[160px] border-2 border-blue-100 rounded-[20px] bg-blue-50/5 flex items-center justify-center">
            <div className="w-[130px] h-[70px] min-[360px]:w-[150px] min-[360px]:h-[80px] sm:w-[170px] sm:h-[90px] border border-blue-200 rounded-[10px] bg-white relative p-2 flex flex-col justify-between shadow-2xs">
              <div className="flex gap-1.5 justify-center items-center flex-1">
                <div className="w-3.5 h-3.5 bg-blue-100/70 rounded-[3px]" />
                <div className="w-3.5 h-3.5 bg-blue-100/70 rounded-[3px]" />
              </div>
              <div className="w-[80px] min-[360px]:w-[100px] sm:w-[114px] h-[12px] min-[360px]:h-[14px] sm:h-[16px] bg-blue-50/50 border border-blue-100 rounded-[6px] mx-auto shrink-0" />
            </div>
          </div>

          <div className="absolute -top-2 -right-2 min-[360px]:-top-2.5 min-[360px]:-right-2.5 sm:-top-3 sm:-right-3">
            <div
              className={`w-[32px] h-[32px] min-[360px]:w-[36px] min-[360px]:h-[36px] sm:w-[40px] sm:h-[40px] rounded-full bg-[#3B82F6] flex items-center justify-center text-white border-4 border-white shadow-[0_2px_8px_rgba(59,130,246,0.2)] ${checking ? 'animate-spin' : ''}`}
            >
              <RefreshCw
                className="w-3.5 h-3.5 min-[360px]:w-4 min-[360px]:h-4 sm:w-4.5 sm:h-4.5"
                strokeWidth={2.5}
              />
            </div>
          </div>
        </div>

        <div className="text-center mb-1">
          <h4 className="text-[11.5px] sm:text-[13px] font-bold text-gray-800 tracking-wide">
            Your System
          </h4>
          <p className="text-[10.5px] sm:text-[11.5px] text-gray-400 mt-0.5">
            {versionLabel}
          </p>
        </div>

        <div className="text-center max-w-[480px] mt-5">
          <h2 className="text-[18px] min-[360px]:text-[20px] sm:text-[24px] font-bold text-gray-900 tracking-tight leading-tight">
            Check for System Updates
          </h2>
          <p className="text-[11.5px] min-[360px]:text-[12.5px] sm:text-[13px] text-gray-500 font-medium leading-relaxed mt-2">
            Ensure your POS runs smoothly with the latest features and performance
            improvements.
          </p>
        </div>

        {statusText && (
          <p className={`text-[12px] font-medium text-center max-w-[480px] mt-4 ${statusTone}`}>
            {statusText}
          </p>
        )}

        {state?.status === 'available' && state.releaseNotes && (
          <p className="text-[11.5px] text-gray-500 text-left whitespace-pre-line max-w-[480px] w-full mt-3 border border-gray-100 rounded-xl p-3 max-h-[160px] overflow-auto">
            {state.releaseNotes}
          </p>
        )}

        <div className="mt-6 flex gap-2">
          {state?.status === 'available' || (state?.status === 'error' && state.version) ? (
            <Button
              onClick={() => void download()}
              variant="primary"
              size="lg"
              className="px-6 font-bold tracking-wide"
            >
              Download Update
            </Button>
          ) : state?.status === 'downloaded' ? (
            <Button
              onClick={() => void handleInstall()}
              isLoading={installing}
              variant="primary"
              size="lg"
              className="px-6 font-bold tracking-wide"
            >
              {state.installMode === 'manual-dmg' ? 'Install' : 'Restart and Install'}
            </Button>
          ) : (
            <Button
              onClick={handleCheckUpdate}
              isLoading={checking}
              disabled={!canCheck || state?.status === 'downloading'}
              variant="primary"
              size="lg"
              className="px-6 font-bold tracking-wide"
            >
              {supported ? 'Check For Update' : 'Reload Latest Version'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
