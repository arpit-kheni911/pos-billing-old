import { useRef, useState } from 'react';
import { billingTwoFactorService } from '../../services/billingTwoFactor';
import { ReasonPinDialog } from './ReasonPinDialog';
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
  verifyWithKitchenChange?: boolean;
  initialReason?: string;
  /** Override textarea placeholder (defaults to KOT-change wording). */
  reasonPlaceholder?: string;
  onConfirm: (reason: string, pin?: string, pinConfigured?: boolean) => void | Promise<unknown>;
  onCancel: () => void;
};

/**
 * Collects a billing reason before requesting outlet PIN authorization.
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
  verifyWithKitchenChange = false,
  initialReason = '',
  reasonPlaceholder = 'Why is this kitchen item being changed?',
  onConfirm,
  onCancel,
}: Props) {
  const [reason, setReason] = useState(initialReason);
  const [pinOpen, setPinOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);

  const trimmed = reason.trim();
  const busy = loading || checking;
  const canSubmit = trimmed.length > 0 && !busy;

  const confirmReason = async () => {
    if (!canSubmit || submitting.current) return;
    submitting.current = true;
    setChecking(true);
    setError('');
    try {
      const { pin_configured: pinConfigured } = await billingTwoFactorService.getSettings();
      if (pinConfigured && !verifyWithKitchenChange) {
        setPinOpen(true);
      } else {
        await onConfirm(trimmed, undefined, pinConfigured);
      }
    } catch {
      setError('Could not confirm the reason. Please try again.');
    } finally {
      submitting.current = false;
      setChecking(false);
    }
  };

  return (
    <>
      <Dialog
        zClassName="z-[85]"
        open={open}
        onClose={onCancel}
        title={title}
        size="md"
        closeDisabled={busy || pinOpen}
        footerClassName="!border-t-0 !bg-white !pb-5"
        footer={
          <>
            <DialogCancelButton onClick={onCancel} disabled={busy || pinOpen}>
              Cancel
            </DialogCancelButton>
            <DialogPrimaryButton
              onClick={() => void confirmReason()}
              disabled={!canSubmit || pinOpen}
            >
              {busy ? 'Saving...' : confirmLabel}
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
          disabled={busy || pinOpen}
          rows={3}
          maxLength={255}
          placeholder={reasonPlaceholder}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-800 outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]/40 resize-none disabled:opacity-60"
          autoFocus
        />
        <p className="mt-1 text-[11px] text-gray-400">{trimmed.length}/255</p>
        {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
      </Dialog>
      {pinOpen && (
        <ReasonPinDialog onCancel={() => setPinOpen(false)} onConfirm={(pin) => onConfirm(trimmed, pin)} />
      )}
    </>
  );
}
