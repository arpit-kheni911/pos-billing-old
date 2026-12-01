import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface CustomDateProps {
  label?: string;
  icon?: React.ReactNode;
  withTime?: boolean;
  isRange?: boolean;

  /** ISO date `YYYY-MM-DD` or datetime `YYYY-MM-DDTHH:mm` */
  value?: string;
  onChange?: (val: string) => void;

  startDate?: string;
  endDate?: string;
  onRangeChange?: (start: string, end: string) => void;

  className?: string;
  error?: string;
  disabled?: boolean;
  height?: string;
  style?: React.CSSProperties;
  /**
   * `native` — browser date input (default)
   * `custom` — themed calendar popup matching app design
   */
  pickerStyle?: 'native' | 'custom';
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function parseValue(raw?: string): { date: Date | null; time: string } {
  if (!raw) return { date: null, time: '00:00' };
  const [datePart, timePart] = raw.split('T');
  const parts = datePart.split('-').map(Number);
  if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) {
    return { date: null, time: timePart?.slice(0, 5) || '00:00' };
  }
  const [y, m, d] = parts;
  return {
    date: new Date(y, m - 1, d),
    time: timePart?.slice(0, 5) || '00:00',
  };
}

function toIsoDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function sameDay(a: Date | null, b: Date | null) {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function buildCalendarDays(viewYear: number, viewMonth: number) {
  const first = new Date(viewYear, viewMonth, 1);
  const startOffset = first.getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

  const cells: { date: Date; inMonth: boolean }[] = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    cells.push({
      date: new Date(viewYear, viewMonth - 1, prevMonthDays - i),
      inMonth: false,
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: new Date(viewYear, viewMonth, d), inMonth: true });
  }
  while (cells.length < 42) {
    const nextDay = cells.length - (startOffset + daysInMonth) + 1;
    cells.push({
      date: new Date(viewYear, viewMonth + 1, nextDay),
      inMonth: false,
    });
  }
  return cells;
}

function CalendarPopup({
  value,
  withTime,
  onSelect,
  onClear,
  onClose,
}: {
  value?: string;
  withTime?: boolean;
  onSelect: (iso: string) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const parsed = parseValue(value);
  const today = new Date();
  const initial = parsed.date || today;

  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [showMonthMenu, setShowMonthMenu] = useState(false);
  const [time, setTime] = useState(parsed.time);
  const hourListRef = useRef<HTMLDivElement>(null);
  const minuteListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const next = parseValue(value);
    if (next.date) {
      setViewYear(next.date.getFullYear());
      setViewMonth(next.date.getMonth());
      setTime(next.time);
    }
  }, [value]);

  const days = useMemo(() => buildCalendarDays(viewYear, viewMonth), [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const [hourStr, minuteStr] = time.split(':');
  const selectedHour = Number(hourStr) || 0;
  const selectedMinute = Number(minuteStr) || 0;

  useEffect(() => {
    if (!withTime) return;
    const scrollSelected = (list: HTMLDivElement | null, index: number) => {
      if (!list) return;
      const item = list.children[index] as HTMLElement | undefined;
      if (!item) return;
      list.scrollTop = item.offsetTop - list.clientHeight / 2 + item.clientHeight / 2;
    };
    scrollSelected(hourListRef.current, selectedHour);
    scrollSelected(minuteListRef.current, selectedMinute);
  }, [withTime, selectedHour, selectedMinute]);

  const commit = (date: Date, nextTime = time) => {
    const iso = toIsoDate(date);
    onSelect(withTime ? `${iso}T${nextTime}` : iso);
    if (!withTime) onClose();
  };

  const commitTime = (h: number, m: number) => {
    const next = `${pad(h)}:${pad(m)}`;
    setTime(next);
    if (parsed.date) commit(parsed.date, next);
  };

  return (
    <div className="w-full bg-white border border-[#E8D0D4] rounded-xl shadow-[0_8px_30px_rgba(123,17,37,0.12)] p-3.5 select-none overflow-hidden">
      <div className="flex items-center justify-between mb-3 relative px-0.5">
        <button
          type="button"
          onClick={() => setShowMonthMenu((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[13px] font-bold text-gray-900 hover:text-[#7B1125] transition-colors"
        >
          {MONTHS[viewMonth]}, {viewYear}
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#7B1125] transition-transform ${showMonthMenu ? 'rotate-180' : ''}`}
          />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="p-1 rounded-md hover:bg-[#FAF0F1] text-[#7B1125]"
            aria-label="Previous month"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="p-1 rounded-md hover:bg-[#FAF0F1] text-[#7B1125]"
            aria-label="Next month"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>

        {showMonthMenu && (
          <div className="absolute left-0 top-8 z-10 w-full max-h-48 overflow-y-auto bg-white border border-[#E8D0D4] rounded-lg shadow-lg py-1">
            {MONTHS.map((m, idx) => (
              <button
                key={m}
                type="button"
                title={`${m} ${viewYear}`}
                onClick={() => {
                  setViewMonth(idx);
                  setShowMonthMenu(false);
                }}
                className={`w-full text-left px-3 py-1.5 text-[12px] font-semibold hover:bg-[#FAF0F1] ${
                  idx === viewMonth ? 'text-[#7B1125] bg-[#FAF0F1]' : 'text-gray-700'
                }`}
              >
                {m} {viewYear}
              </button>
            ))}
            <div className="border-t border-[#F3E5E7] mt-1 pt-1 px-2 flex gap-1">
              <button
                type="button"
                className="flex-1 text-[11px] font-semibold py-1 rounded hover:bg-[#FAF0F1] text-[#7B1125]"
                onClick={() => setViewYear((y) => y - 1)}
              >
                ← {viewYear - 1}
              </button>
              <button
                type="button"
                className="flex-1 text-[11px] font-semibold py-1 rounded hover:bg-[#FAF0F1] text-[#7B1125]"
                onClick={() => setViewYear((y) => y + 1)}
              >
                {viewYear + 1} →
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-7 mb-1">
        {WEEKDAYS.map((d) => (
          <div key={d} className="text-center text-[11px] font-semibold text-gray-400 py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5">
        {days.map(({ date, inMonth }) => {
          const selected = sameDay(date, parsed.date);
          const isToday = sameDay(date, today);
          return (
            <button
              key={`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${inMonth}`}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                commit(date);
              }}
              className={`h-8 w-full flex items-center justify-center text-[12px] font-semibold rounded-md transition-colors ${
                selected
                  ? 'bg-[#7B1125] text-white shadow-sm'
                  : inMonth
                    ? isToday
                      ? 'text-[#7B1125] bg-[#FAF0F1] hover:bg-[#F5E0E3]'
                      : 'text-gray-800 hover:bg-[#FAF0F1] hover:text-[#7B1125]'
                    : 'text-gray-300 hover:bg-gray-50'
              }`}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>

      {withTime && (
        <div className="mt-3 pt-2 border-t border-[#F3E5E7]">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">
              Time
            </label>
            <span className="text-[12px] font-bold text-[#7B1125] tabular-nums">
              {pad(selectedHour)}:{pad(selectedMinute)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold text-gray-400 mb-1 text-center">Hour</span>
              <div
                ref={hourListRef}
                className="h-[112px] overflow-y-auto rounded-lg border border-[#E8D0D4] bg-[#FDF8F9] p-1"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => commitTime(h, selectedMinute)}
                    className={`w-full h-7 mb-0.5 last:mb-0 flex items-center justify-center text-[12px] font-semibold rounded-md transition-colors tabular-nums ${
                      h === selectedHour
                        ? 'bg-[#7B1125] text-white shadow-sm'
                        : 'text-gray-700 hover:bg-[#FAF0F1] hover:text-[#7B1125]'
                    }`}
                  >
                    {pad(h)}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold text-gray-400 mb-1 text-center">Min</span>
              <div
                ref={minuteListRef}
                className="h-[112px] overflow-y-auto rounded-lg border border-[#E8D0D4] bg-[#FDF8F9] p-1"
              >
                {Array.from({ length: 60 }, (_, m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => commitTime(selectedHour, m)}
                    className={`w-full h-7 mb-0.5 last:mb-0 flex items-center justify-center text-[12px] font-semibold rounded-md transition-colors tabular-nums ${
                      m === selectedMinute
                        ? 'bg-[#7B1125] text-white shadow-sm'
                        : 'text-gray-700 hover:bg-[#FAF0F1] hover:text-[#7B1125]'
                    }`}
                  >
                    {pad(m)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#F3E5E7]">
        <button
          type="button"
          onClick={() => {
            onClear();
            onClose();
          }}
          className="text-[12px] font-bold text-[#7B1125] hover:text-[#5f0d1c] hover:underline"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => {
            const now = new Date();
            setViewYear(now.getFullYear());
            setViewMonth(now.getMonth());
            const nextTime = withTime
              ? `${pad(now.getHours())}:${pad(now.getMinutes())}`
              : time;
            if (withTime) setTime(nextTime);
            commit(now, nextTime);
          }}
          className="text-[12px] font-bold text-[#7B1125] hover:text-[#5f0d1c] hover:underline"
        >
          Today
        </button>
      </div>
    </div>
  );
}

function ThemedDateField({
  label,
  icon,
  withTime,
  value,
  onChange,
  className = '',
  error,
  disabled = false,
  height = '34px',
  style,
}: Omit<CustomDateProps, 'isRange' | 'startDate' | 'endDate' | 'onRangeChange' | 'pickerStyle'>) {
  const POPUP_WIDTH = 288;
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      // Align popup to the right edge of the field so it stays on-screen
      let left = rect.right - POPUP_WIDTH;
      const maxLeft = window.innerWidth - POPUP_WIDTH - 8;
      left = Math.max(8, Math.min(left, maxLeft));

      let top = rect.bottom + 4;
      const estimatedHeight = withTime ? 500 : 320;
      if (top + estimatedHeight > window.innerHeight - 8) {
        top = Math.max(8, rect.top - estimatedHeight - 4);
      }

      setCoords({ top, left });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, withTime]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  // Keep field looking like the original native date input
  const displayValue = value
    ? withTime
      ? value.replace('T', ' ').slice(0, 16)
      : value.slice(0, 10)
    : '';

  const baseInputClass = `w-full h-full bg-transparent outline-none text-gray-800 placeholder:text-gray-400 disabled:text-gray-400 font-semibold cursor-pointer ${
    style?.fontSize ? '' : 'text-[11px]'
  }`;

  const containerClass = `relative flex items-center bg-white border rounded-md shadow-sm transition-colors overflow-hidden ${
    disabled ? 'bg-gray-50 cursor-not-allowed' : 'hover:bg-gray-50 cursor-pointer'
  } ${
    error
      ? 'border-red-500 focus-within:ring-1 focus-within:ring-red-500 focus-within:border-red-500'
      : open
        ? 'border-[#7B1125] ring-1 ring-[#7B1125]'
        : 'border-gray-300 focus-within:ring-1 focus-within:ring-[#7B1125] focus-within:border-[#7B1125]'
  }`;

  const toggleOpen = () => {
    if (!disabled) setOpen((v) => !v);
  };

  return (
    <div className={`flex flex-col gap-1 w-full ${className}`} style={style}>
      {label && <label className="text-[10px] font-bold text-gray-700">{label}</label>}
      <div
        ref={triggerRef}
        className={`${containerClass} pl-3`}
        style={{ height }}
        onMouseDown={(e) => {
          // Prevent focus→click race that opens then immediately closes.
          e.preventDefault();
          toggleOpen();
        }}
      >
        {icon && (
          <div className="text-gray-500 mr-2 shrink-0 z-10 pointer-events-none">{icon}</div>
        )}
        <input
          type="text"
          readOnly
          tabIndex={disabled ? -1 : 0}
          disabled={disabled}
          value={displayValue}
          placeholder="YYYY-MM-DD"
          className={`${baseInputClass} pr-3 pointer-events-none`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleOpen();
            }
            if (e.key === 'Escape') setOpen(false);
          }}
        />
      </div>
      {error && <span className="text-[11px] text-red-500 mt-0.5">{error}</span>}

      {open &&
        createPortal(
          <div
            ref={panelRef}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              zIndex: 9999,
              width: POPUP_WIDTH,
            }}
          >
            <CalendarPopup
              value={value}
              withTime={withTime}
              onSelect={(iso) => onChange?.(iso)}
              onClear={() => onChange?.('')}
              onClose={() => setOpen(false)}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

export function CustomDate({
  label,
  icon,
  withTime = false,
  isRange = false,
  value,
  onChange,
  startDate,
  endDate,
  onRangeChange,
  className = '',
  error,
  disabled = false,
  height = '34px',
  style,
  pickerStyle = 'native',
}: CustomDateProps) {
  if (pickerStyle === 'custom' && !isRange) {
    return (
      <ThemedDateField
        label={label}
        icon={icon}
        withTime={withTime}
        value={value}
        onChange={onChange}
        className={className}
        error={error}
        disabled={disabled}
        height={height}
        style={style}
      />
    );
  }

  const type = withTime ? 'datetime-local' : 'date';

  const baseInputClass = `w-full h-full bg-transparent outline-none text-gray-800 placeholder:text-gray-400 disabled:text-gray-400 font-semibold cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:cursor-pointer ${
    style?.fontSize ? '' : 'text-[12.5px]'
  }`;

  const containerClass = `relative flex items-center bg-white border rounded-lg shadow-sm transition-colors overflow-hidden ${
    disabled ? 'bg-gray-50 cursor-not-allowed' : 'hover:bg-gray-50 cursor-pointer'
  } ${
    error
      ? 'border-red-500 focus-within:ring-1 focus-within:ring-red-500 focus-within:border-red-500'
      : 'border-gray-300 focus-within:ring-1 focus-within:ring-[#7B1125] focus-within:border-[#7B1125]'
  }`;

  if (isRange) {
    return (
      <div className={`flex flex-col gap-1 w-full ${className}`} style={style}>
        {label && <label className="text-[11px] font-semibold text-gray-700">{label}</label>}
        <div className="flex items-center gap-2">
          <div className={`${containerClass} flex-1 pl-3`} style={{ height }}>
            {icon && <div className="text-gray-500 mr-2 shrink-0 z-10 pointer-events-none">{icon}</div>}
            <input
              type={type}
              value={startDate || ''}
              onChange={(e) => onRangeChange?.(e.target.value, endDate || '')}
              disabled={disabled}
              className={`${baseInputClass} pr-3`}
            />
          </div>
          <span className="text-gray-400 text-sm font-medium shrink-0">to</span>
          <div className={`${containerClass} flex-1 pl-3`} style={{ height }}>
            {icon && <div className="text-gray-500 mr-2 shrink-0 z-10 pointer-events-none">{icon}</div>}
            <input
              type={type}
              value={endDate || ''}
              onChange={(e) => onRangeChange?.(startDate || '', e.target.value)}
              disabled={disabled}
              className={`${baseInputClass} pr-3`}
            />
          </div>
        </div>
        {error && <span className="text-[11px] text-red-500 mt-0.5">{error}</span>}
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-1 w-full ${className}`} style={style}>
      {label && <label className="text-[11px] font-semibold text-gray-700">{label}</label>}
      <div className={`${containerClass} pl-3`} style={{ height }}>
        {icon && <div className="text-gray-500 mr-2 shrink-0 z-10 pointer-events-none">{icon}</div>}
        <input
          type={type}
          value={value || ''}
          onChange={(e) => onChange?.(e.target.value)}
          disabled={disabled}
          className={`${baseInputClass} pr-3`}
        />
      </div>
      {error && <span className="text-[11px] text-red-500 mt-0.5">{error}</span>}
    </div>
  );
}
