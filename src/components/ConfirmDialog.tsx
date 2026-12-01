import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from './dialog';

type Props = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Kept for API parity with Admin Panel; confirm action always uses brand primary. */
  variant?: 'danger' | 'warning' | 'default';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Confirmation dialog matching the Admin Panel ConfirmDialog layout:
 * header + X, body message, Cancel / Confirm footer.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onCancel,
}: Props) {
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
            {cancelLabel}
          </DialogCancelButton>
          <DialogPrimaryButton onClick={onConfirm} disabled={loading}>
            {loading ? 'Wait...' : confirmLabel}
          </DialogPrimaryButton>
        </>
      }
    >
      <p className="text-[15px] text-gray-600 leading-relaxed">{message}</p>
    </Dialog>
  );
}
