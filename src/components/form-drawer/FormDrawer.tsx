import { X } from 'lucide-react';
import type { FormDrawerProps } from './types';
import { Button } from '../button/Button';

export function FormDrawer({
  open,
  onClose,
  title,
  subtitle,
  loading = false,
  saving = false,
  loadingText = 'Loading...',
  submitLabel = 'Save Changes',
  cancelLabel = 'Cancel',
  onSubmit,
  width = 'max-w-[560px]',
  children,
  footer,
  disableSubmit = false,
}: FormDrawerProps) {
  if (!open) return null;

  const handleSubmit = () => {
    void onSubmit();
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px] z-40" onClick={onClose} aria-hidden />
      <aside
        className={`fixed top-0 right-0 h-full w-full sm:max-w-[400px] lg:max-w-[420px] bg-white shadow-2xl z-50 flex flex-col ${width !== 'max-w-[560px]' ? width : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-drawer-title"
      >
        <div className="flex items-start sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-gray-200 shrink-0">
          <div className="min-w-0 flex-1 pr-2">
            <h2 id="form-drawer-title" className="text-base sm:text-lg font-bold text-gray-900 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-gray-500 mt-0.5 line-clamp-2 sm:line-clamp-none">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-md hover:bg-gray-100 shrink-0 cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 overscroll-contain">
          {loading ? (
            <p className="text-center text-gray-500 py-12">{loadingText}</p>
          ) : (
            children
          )}
        </div>

        {footer ?? (
          <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-t border-gray-200 bg-gray-50 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3">
            <Button
              variant="outline"
              size="md"
              onClick={onClose}
              className="w-full sm:w-auto min-w-[90px] shadow-sm cursor-pointer"
            >
              {cancelLabel}
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={handleSubmit}
              isLoading={saving}
              disabled={loading || disableSubmit}
              className="w-full sm:w-auto min-w-[90px] shadow-sm cursor-pointer"
            >
              {saving ? 'Saving...' : submitLabel}
            </Button>
          </div>
        )}
      </aside>
    </>
  );
}
