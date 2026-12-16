import { useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from '../dialog';
import { playToggleSound } from '../../utils/uiSounds';

/** Synthetic ids for non-area channels in the status popup. */
export const PARCEL_STATUS_ID = '__parcel__';
export const DELIVERY_STATUS_ID = '__delivery__';

export type AreaStatusRow = {
  areaId: string;
  areaName: string;
  status: 'on' | 'off';
  /** Area = dine-in floor area; channel = parcel / home delivery. */
  kind?: 'area' | 'channel';
};

export type AreaStatusSaveEntry = {
  areaId: string;
  areaName?: string;
  status: 'on' | 'off';
};

type Props = {
  open: boolean;
  itemName: string;
  areas: AreaStatusRow[];
  saving?: boolean;
  onSave: (entries: AreaStatusSaveEntry[]) => void | Promise<void>;
  onClose: () => void;
};

function StatusToggle({
  status,
  label,
  onToggle,
  partial = false,
}: {
  status: 'on' | 'off';
  label: string;
  onToggle: (status: 'on' | 'off') => void;
  partial?: boolean;
}) {
  const bg = partial ? '#f59e0b' : status === 'on' ? '#10b981' : '#ef4444';
  return (
    <button
      type="button"
      onClick={() => {
        playToggleSound();
        onToggle(status === 'on' && !partial ? 'off' : 'on');
      }}
      className="relative w-[46px] h-[24px] rounded-full border-2 border-white shrink-0 select-none cursor-pointer transition-colors duration-200"
      style={{
        backgroundColor: bg,
        boxShadow: '0 3px 8px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05)',
      }}
      title={`Mark ${label} ${status === 'on' && !partial ? 'Off' : 'On'}`}
    >
      <span
        className="absolute top-[2px] flex items-center justify-center rounded-full bg-white shadow-sm transition-all duration-200 ease-out"
        style={{
          width: '16px',
          height: '16px',
          left: status === 'on' && !partial ? '24px' : '2px',
        }}
      >
        {partial ? (
          <span style={{ color: '#f59e0b', fontSize: '7px', fontWeight: 'bold', lineHeight: 1 }}>
            Mix
          </span>
        ) : status === 'on' ? (
          <span style={{ color: '#10b981', fontSize: '8px', fontWeight: 'bold', lineHeight: 1 }}>
            On
          </span>
        ) : (
          <span style={{ color: '#ef4444', fontSize: '7.5px', fontWeight: 'bold', lineHeight: 1 }}>
            Off
          </span>
        )}
      </span>
    </button>
  );
}

function StatusRow({
  name,
  status,
  onToggle,
}: {
  name: string;
  status: 'on' | 'off';
  onToggle: (status: 'on' | 'off') => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-gray-50">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            status === 'on' ? 'bg-emerald-500' : 'bg-red-500'
          }`}
        />
        <span className="text-[12.5px] font-bold text-gray-800 truncate">{name}</span>
      </div>
      <StatusToggle status={status} label={name} onToggle={onToggle} />
    </div>
  );
}

export function ItemAreaStatusPopup({
  open,
  itemName,
  areas,
  saving = false,
  onSave,
  onClose,
}: Props) {
  const [draftAreas, setDraftAreas] = useState<AreaStatusRow[]>([]);
  const [areasExpanded, setAreasExpanded] = useState(true);
  const [channelsExpanded, setChannelsExpanded] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const sourceKey = useMemo(
    () => areas.map((a) => `${a.areaId}:${a.status}`).join('|'),
    [areas],
  );

  useEffect(() => {
    if (!open) return;
    setDraftAreas(areas.map((a) => ({ ...a, kind: a.kind || 'area' })));
    setAreasExpanded(true);
    setChannelsExpanded(true);
  }, [open, itemName, sourceKey, areas]);

  const busy = saving || submitting;

  const areaRows = draftAreas.filter((a) => a.kind !== 'channel');
  const channelRows = draftAreas.filter((a) => a.kind === 'channel');

  const allStatus = useMemo(() => {
    if (draftAreas.length === 0) return 'on' as const;
    if (draftAreas.every((a) => a.status === 'on')) return 'on' as const;
    if (draftAreas.every((a) => a.status === 'off')) return 'off' as const;
    return 'partial' as const;
  }, [draftAreas]);

  const setAllStatus = (status: 'on' | 'off') => {
    setDraftAreas((prev) => prev.map((a) => ({ ...a, status })));
  };

  const setRowStatus = (areaId: string, status: 'on' | 'off') => {
    setDraftAreas((prev) =>
      prev.map((a) => (a.areaId === areaId ? { ...a, status } : a)),
    );
  };

  const handleSave = async () => {
    setSubmitting(true);
    try {
      await onSave(
        draftAreas.map((a) => ({
          areaId: a.areaId,
          areaName: a.areaName,
          status: a.status,
        })),
      );
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Area-wise status"
      subtitle={itemName}
      size="md"
      closeDisabled={busy}
      bodyClassName="!px-2 !py-2 max-h-[420px]"
      footer={
        <>
          <DialogCancelButton onClick={onClose} disabled={busy}>
            Cancel
          </DialogCancelButton>
          <DialogPrimaryButton
            onClick={() => void handleSave()}
            disabled={busy || draftAreas.length === 0}
            isLoading={busy}
          >
            Save
          </DialogPrimaryButton>
        </>
      }
    >
      <div className="space-y-2">
        {/* Master All toggle — areas + parcel + home delivery */}
        <div className="rounded-lg border border-[#7B1125]/25 bg-[#7B1125]/5 px-3 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-extrabold text-gray-900">All</p>
            <p className="text-[10px] font-medium text-gray-500">
              Areas, Parcel &amp; Home Delivery
            </p>
          </div>
          <StatusToggle
            status={allStatus === 'off' ? 'off' : 'on'}
            partial={allStatus === 'partial'}
            label="All"
            onToggle={setAllStatus}
          />
        </div>

        <div className="rounded-lg border border-gray-200 overflow-hidden">
          <button
            type="button"
            onClick={() => setAreasExpanded((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-gray-50 hover:bg-gray-100 cursor-pointer text-left"
          >
            <span className="text-[13px] font-bold text-gray-800">
              Offline / Dine-in areas
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-semibold text-gray-500">
                {areaRows.length} area{areaRows.length === 1 ? '' : 's'}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-gray-500 transition-transform ${
                  areasExpanded ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {areasExpanded && (
            <div className="px-1 py-1 border-t border-gray-100 bg-white">
              {areaRows.length === 0 ? (
                <div className="py-6 text-center text-[12px] font-semibold text-gray-400">
                  No areas found for this outlet.
                </div>
              ) : (
                areaRows.map((area) => (
                  <StatusRow
                    key={area.areaId}
                    name={area.areaName}
                    status={area.status}
                    onToggle={(status) => setRowStatus(area.areaId, status)}
                  />
                ))
              )}
            </div>
          )}
        </div>

        {channelRows.length > 0 && (
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setChannelsExpanded((v) => !v)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-gray-50 hover:bg-gray-100 cursor-pointer text-left"
            >
              <span className="text-[13px] font-bold text-gray-800">
                Parcel &amp; Home Delivery
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] font-semibold text-gray-500">
                  {channelRows.length}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-gray-500 transition-transform ${
                    channelsExpanded ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {channelsExpanded && (
              <div className="px-1 py-1 border-t border-gray-100 bg-white">
                {channelRows.map((row) => (
                  <StatusRow
                    key={row.areaId}
                    name={row.areaName}
                    status={row.status}
                    onToggle={(status) => setRowStatus(row.areaId, status)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
