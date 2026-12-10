import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Lock } from 'lucide-react';
import { useAppSelector } from '../../store/hooks';
import { PinKeypad } from '../PinKeypad';

type Props = {
  onConfirm: (pin: string) => void | Promise<unknown>;
  onCancel: () => void;
};

export function ReasonPinDialog({ onConfirm, onCancel }: Props) {
  const locked = useAppSelector((state) => state.auth.locked);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (locked) return;
    const previousFocus = document.activeElement;
    panel.current?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [locked]);

  const submit = async () => {
    if (submitting.current) return;
    if (pin.length !== 4) {
      setError('Enter the 4-digit outlet PIN');
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      await onConfirm(pin);
    } catch {
      setError('Could not authorize this action. Please try again.');
    } finally {
      setPin('');
      setBusy(false);
      submitting.current = false;
    }
  };

  const addDigit = (digit: string) => {
    if (submitting.current) return;
    setError('');
    setPin((previous) => previous.length < 4 ? previous + digit : previous);
  };

  const removeDigit = () => {
    if (submitting.current) return;
    setError('');
    setPin((previous) => previous.slice(0, -1));
  };

  if (locked) return null;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#7B1125]/20 backdrop-blur-md p-4">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Outlet PIN verification"
        tabIndex={-1}
        className="w-full max-w-[360px] bg-white rounded-[28px] shadow-2xl p-6 max-h-[90vh] overflow-y-auto outline-none"
        onKeyDown={(event) => {
          if (event.defaultPrevented) return;
          if (/^\d$/.test(event.key)) addDigit(event.key);
          else if (event.key === 'Backspace') removeDigit();
          else if (event.key === 'Enter' && event.target === event.currentTarget) void submit();
          else if (event.key === 'Escape' && !submitting.current) onCancel();
          else return;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <div className="mb-4 text-center">
          <Lock className="mx-auto mb-2 h-6 w-6 text-[#7B1125]" />
          <h2 className="text-2xl font-normal text-gray-900">
            Verify <span className="text-[#7B1125]">outlet PIN</span>
          </h2>
          <p className="mt-2 text-sm text-gray-500">Enter the outlet PIN to authorize this action.</p>
        </div>
        <div className="mt-4 flex flex-col items-center text-[#7B1125]">
          <PinKeypad
            passcode={pin}
            error={error}
            verifying={busy}
            handleNumber={addDigit}
            handleDelete={removeDigit}
            handleSubmit={() => void submit()}
          />
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="mt-6 text-sm font-medium text-gray-500 hover:text-[#7B1125] disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
