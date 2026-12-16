import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from '../dialog';

type Props = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  /** Override textarea placeholder (defaults to KOT-change wording). */
  reasonPlaceholder?: string;
  zClassName?: string;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
};

/**
 * Asks for a mandatory reason when changing kitchen-sent (KOT) cart lines.
 */
export function KotChangeReasonDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  loading = false,
  reasonPlaceholder = 'Why is this kitchen item being changed?',
  zClassName,
  onConfirm,
  onCancel,
}: Props) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  const trimmed = reason.trim();
  const canSubmit = trimmed.length > 0 && !loading;

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      size="md"
      closeDisabled={loading}
      zClassName={zClassName}
      footerClassName="!border-t-0 !bg-white !pb-5"
      footer={
        <>
          <DialogCancelButton onClick={onCancel} disabled={loading}>
            Cancel
          </DialogCancelButton>
          <DialogPrimaryButton
            onClick={() => {
              if (!canSubmit) return;
              onConfirm(trimmed);
            }}
            disabled={!canSubmit}
          >
            {loading ? 'Saving...' : confirmLabel}
          </DialogPrimaryButton>
        </>
      }
    >
      <p className="text-[14px] text-gray-600 leading-relaxed mb-3">{message}</p>
      <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
        Reason <span className="text-red-600">*</span>
      </label>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        disabled={loading}
        rows={3}
        maxLength={255}
        placeholder={reasonPlaceholder}
        className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-800 outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]/40 resize-none disabled:opacity-60"
        autoFocus
      />
      <p className="mt-1 text-[11px] text-gray-400">{trimmed.length}/255</p>
    </Dialog>
  );
}
