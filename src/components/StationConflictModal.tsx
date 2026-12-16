import { useEffect, useState } from 'react';
import type { StationSession } from '../services/stationAuth';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from './dialog';

interface StationConflictModalProps {
  open: boolean;
  stationName?: string;
  sessions: StationSession[];
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (sessionIds: string[]) => void;
}

function formatWhen(value?: string) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export function StationConflictModal({
  open,
  stationName,
  sessions,
  loading,
  onCancel,
  onConfirm,
}: StationConflictModalProps) {
  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => {
    if (open) {
      setSelectedId(sessions[0]?.session_id || '');
    }
  }, [open, sessions]);

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title="Station already connected"
      size="md"
      closeDisabled={loading}
      zClassName="z-[120]"
      footer={
        <>
          <DialogCancelButton onClick={onCancel} disabled={loading}>
            Cancel
          </DialogCancelButton>
          <DialogPrimaryButton
            disabled={loading || !selectedId}
            onClick={() => {
              if (selectedId) onConfirm([selectedId]);
            }}
          >
            {loading ? 'Connecting…' : 'Logout & continue'}
          </DialogPrimaryButton>
        </>
      }
    >
      <p className="text-[15px] text-gray-600 leading-relaxed">
        <span className="font-medium text-[#7B1125]">
          {stationName || 'This billing station'}
        </span>{' '}
        is already in use on another device. Choose which session to logout, then
        continue on this PC.
      </p>

      <div className="mt-4 max-h-56 space-y-2 overflow-y-auto">
        {sessions.map((session) => (
          <label
            key={session.session_id}
            className="flex cursor-pointer gap-3 rounded-xl border border-gray-200 p-3 hover:border-[#7B1125]/40"
          >
            <input
              type="radio"
              name="revoke-session"
              className="mt-1"
              checked={session.session_id === selectedId}
              onChange={() => setSelectedId(session.session_id)}
              value={session.session_id}
            />
            <div className="min-w-0 text-sm">
              <p className="font-medium text-gray-900 truncate">
                {session.device_label || 'Unknown device'}
              </p>
              <p className="text-xs text-gray-500 truncate">
                {session.ip_address || 'No IP'} · Last seen{' '}
                {formatWhen(session.last_seen_at)}
              </p>
              {session.billing_user_name && (
                <p className="text-xs text-gray-500">
                  Cashier: {session.billing_user_name}
                </p>
              )}
            </div>
          </label>
        ))}
        {sessions.length === 0 && (
          <p className="text-sm text-gray-500">No active sessions found.</p>
        )}
      </div>
    </Dialog>
  );
}
