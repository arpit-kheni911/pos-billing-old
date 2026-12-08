import { useState } from 'react';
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
  requirePin?: boolean;
  /** Override textarea placeholder (defaults to KOT-change wording). */
  reasonPlaceholder?: string;
  onConfirm: (reason: string, pin?: string) => void;
  onCancel: () => void;
};

/**
 * Asks for a mandatory reason when changing kitchen-sent (KOT) cart lines.
 */
export function KotChangeReasonDialog({
  open,
  ...props
}: Props) {
  return open ? <OpenKotChangeReasonDialog open {...props} /> : null;
}

function OpenKotChangeReasonDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  loading = false,
  requirePin = false,
  reasonPlaceholder = 'Why is this kitchen item being changed?',
  onConfirm,
  onCancel,
}: Props) {
  const [reason, setReason] = useState('');
  const [pin, setPin] = useState('');

  const trimmed = reason.trim();
  const canSubmit = trimmed.length > 0 && (!requirePin || /^\d{4}$/.test(pin)) && !loading;

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      size="md"
      closeDisabled={loading}
      footerClassName="!border-t-0 !bg-white !pb-5"
      footer={
        <>
          <DialogCancelButton onClick={onCancel} disabled={loading}>
            Cancel
          </DialogCancelButton>
          <DialogPrimaryButton
            onClick={() => {
              if (!canSubmit) return;
              onConfirm(trimmed, requirePin ? pin : undefined);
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
      {requirePin && (
        <div className="mt-4">
          <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
            Outlet 2FA PIN <span className="text-red-600">*</span>
          </label>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))}
            disabled={loading}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-800 outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]/40 disabled:opacity-60"
            aria-label="Outlet 2FA PIN"
          />
        </div>
      )}
    </Dialog>
  );
}
