<<<<<<< HEAD
<<<<<<< HEAD
import { useId, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { Button } from '../button/Button';
import { ModalLayer } from '../dialog/ModalLayer';
import { dialogBackdropClass } from '../dialog/dialogStyles';

type Props = {
  onConfirm: (pin: string) => void | Promise<unknown>;
  onCancel: () => void;
};

export function ReasonPinDialog({ onConfirm, onCancel }: Props) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const inputId = useId();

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

  return (
    <ModalLayer className={`flex items-center justify-center p-4 ${dialogBackdropClass}`}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Outlet PIN verification"
        className="w-full max-w-[360px] bg-white rounded-[28px] shadow-2xl p-6 max-h-[90vh] overflow-y-auto outline-none"
        onKeyDown={(event) => {
          if (event.defaultPrevented || event.key !== 'Escape' || submitting.current) return;
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }}
      >
        <div className="mb-4 text-center">
          <Lock className="mx-auto mb-2 h-6 w-6 text-[#7B1125]" />
          <h2 className="text-2xl font-normal text-gray-900">
            Verify <span className="text-[#7B1125]">outlet PIN</span>
          </h2>
          <p className="mt-2 text-sm text-gray-500">Enter the outlet PIN to authorize this action.</p>
        </div>
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label htmlFor={inputId} className="block text-[11px] font-semibold text-gray-700">
            Enter PIN
          </label>
          <input
            data-modal-focus
            id={inputId}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={pin}
            disabled={busy}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? inputId + '-error' : undefined}
            onChange={(event) => {
              setError('');
              setPin(event.target.value.replace(/\D/g, '').slice(0, 4));
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#7B1125] focus:outline-none"
          />
          {error && (
            <p id={inputId + '-error'} role="alert" className="mt-2 text-xs font-medium text-red-600">
              {error}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" isLoading={busy}>
              {busy ? 'Verifying...' : 'Verify PIN'}
            </Button>
          </div>
        </form>
      </div>
    </ModalLayer>
  );
}
=======
import { useId, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { Button } from '../button/Button';
import { ModalLayer } from '../dialog/ModalLayer';

type Props = {
  onConfirm: (pin: string) => void | Promise<unknown>;
  onCancel: () => void;
};

export function ReasonPinDialog({ onConfirm, onCancel }: Props) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const inputId = useId();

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

  return (
    <ModalLayer className="flex items-center justify-center bg-[#7B1125]/20 backdrop-blur-md p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Outlet PIN verification"
        className="w-full max-w-[360px] bg-white rounded-[28px] shadow-2xl p-6 max-h-[90vh] overflow-y-auto outline-none"
        onKeyDown={(event) => {
          if (event.defaultPrevented || event.key !== 'Escape' || submitting.current) return;
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }}
      >
        <div className="mb-4 text-center">
          <Lock className="mx-auto mb-2 h-6 w-6 text-[#7B1125]" />
          <h2 className="text-2xl font-normal text-gray-900">
            Verify <span className="text-[#7B1125]">outlet PIN</span>
          </h2>
          <p className="mt-2 text-sm text-gray-500">Enter the outlet PIN to authorize this action.</p>
        </div>
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label htmlFor={inputId} className="block text-[11px] font-semibold text-gray-700">
            Enter PIN
          </label>
          <input
            data-modal-focus
            id={inputId}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={pin}
            disabled={busy}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? inputId + '-error' : undefined}
            onChange={(event) => {
              setError('');
              setPin(event.target.value.replace(/\D/g, '').slice(0, 4));
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#7B1125] focus:outline-none"
          />
          {error && (
            <p id={inputId + '-error'} role="alert" className="mt-2 text-xs font-medium text-red-600">
              {error}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" isLoading={busy}>
              {busy ? 'Verifying...' : 'Verify PIN'}
            </Button>
          </div>
        </form>
      </div>
    </ModalLayer>
  );
}
>>>>>>> ab0675f81d937f4d7852ccad3239cad30eac91d6
=======
import { useId, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { Button } from '../button/Button';
import { ModalLayer } from '../dialog/ModalLayer';
import { dialogBackdropClass } from '../dialog/dialogStyles';

type Props = {
  onConfirm: (pin: string) => void | Promise<unknown>;
  onCancel: () => void;
};

export function ReasonPinDialog({ onConfirm, onCancel }: Props) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const inputId = useId();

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

  return (
    <ModalLayer className={`flex items-center justify-center p-4 ${dialogBackdropClass}`}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Outlet PIN verification"
        className="w-full max-w-[360px] bg-white rounded-[28px] shadow-2xl p-6 max-h-[90vh] overflow-y-auto outline-none"
        onKeyDown={(event) => {
          if (event.defaultPrevented || event.key !== 'Escape' || submitting.current) return;
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }}
      >
        <div className="mb-4 text-center">
          <Lock className="mx-auto mb-2 h-6 w-6 text-[#7B1125]" />
          <h2 className="text-2xl font-normal text-gray-900">
            Verify <span className="text-[#7B1125]">outlet PIN</span>
          </h2>
          <p className="mt-2 text-sm text-gray-500">Enter the outlet PIN to authorize this action.</p>
        </div>
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label htmlFor={inputId} className="block text-[11px] font-semibold text-gray-700">
            Enter PIN
          </label>
          <input
            data-modal-focus
            id={inputId}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={pin}
            disabled={busy}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? inputId + '-error' : undefined}
            onChange={(event) => {
              setError('');
              setPin(event.target.value.replace(/\D/g, '').slice(0, 4));
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#7B1125] focus:outline-none"
          />
          {error && (
            <p id={inputId + '-error'} role="alert" className="mt-2 text-xs font-medium text-red-600">
              {error}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" isLoading={busy}>
              {busy ? 'Verifying...' : 'Verify PIN'}
            </Button>
          </div>
        </form>
      </div>
    </ModalLayer>
  );
}
>>>>>>> 9ec4c1c5eccf5bf73368418c727dbb447932eb72
