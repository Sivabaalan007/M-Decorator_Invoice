import React, { useEffect, useMemo, useRef, useState } from 'react';

export type DatePickerProps = {
  value?: string | null; // ISO yyyy-mm-dd
  onChange: (iso: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  min?: string; // ISO
  max?: string; // ISO
};

function pad(n: number) {
  return String(n).padStart(2, '0');
}
function toISO(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function fromISO(iso?: string | null): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}
function fmtDisplay(d: Date) {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function clampToBounds(d: Date, min?: string, max?: string) {
  let out = d;
  if (min) {
    const mn = fromISO(min);
    if (mn && out < mn) out = mn;
  }
  if (max) {
    const mx = fromISO(max);
    if (mx && out > mx) out = mx;
  }
  return out;
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function addMonths(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

// Build a 6x7 matrix (weeks x days), week starts Monday
function buildMatrix(view: Date) {
  const first = startOfMonth(view);
  const firstDay = (first.getDay() + 6) % 7; // 0=Mon
  const start = new Date(first);
  start.setDate(first.getDate() - firstDay);
  const weeks: Date[][] = [];
  for (let w = 0; w < 6; w++) {
    const row: Date[] = [];
    for (let d = 0; d < 7; d++) {
      const cell = new Date(start);
      cell.setDate(start.getDate() + w * 7 + d);
      row.push(cell);
    }
    weeks.push(row);
  }
  return weeks;
}

export default function DatePicker({
  value,
  onChange,
  placeholder = 'dd/mm/yyyy',
  disabled,
  min,
  max,
}: DatePickerProps) {
  const selected = fromISO(value);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<Date>(() => clampToBounds(selected || new Date(), min, max));
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onAnyDown = (e: Event) => {
      if (!wrapRef.current) return;
      const target = e.target as Node | null;
      if (target && !wrapRef.current.contains(target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    // Use pointerdown so it also works on touch + pen, with mouse fallback
    document.addEventListener('pointerdown', onAnyDown);
    document.addEventListener('mousedown', onAnyDown);
    document.addEventListener('keydown', onKeyDown);
    // Some older mobile UAs only dispatch touchstart; mark passive to avoid scroll blocking
    document.addEventListener('touchstart', onAnyDown, { passive: true } as any);
    return () => {
      document.removeEventListener('pointerdown', onAnyDown);
      document.removeEventListener('mousedown', onAnyDown);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('touchstart', onAnyDown as any);
    };
  }, []);

  useEffect(() => {
    if (selected) setView(clampToBounds(selected, min, max));
  }, [value, min, max]);

  const weeks = useMemo(() => buildMatrix(view), [view]);
  const monthLabel = view.toLocaleString('en-IN', { month: 'long', year: 'numeric' });

  const displayText = selected ? fmtDisplay(selected) : '';

  const selectDay = (d: Date) => {
    // Constrain by min/max
    const dd = clampToBounds(d, min, max);
    onChange(toISO(dd));
    setOpen(false);
  };

  const isOutside = (d: Date) => d.getMonth() !== view.getMonth();
  const isDisabled = (d: Date) => {
    if (min) {
      const mn = fromISO(min);
      if (mn && d < mn) return true;
    }
    if (max) {
      const mx = fromISO(max);
      if (mx && d > mx) return true;
    }
    return false;
  };
  const isSame = (a?: Date | null, b?: Date | null) =>
    !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  return (
    <div className={open ? 'date-field open' : 'date-field'} ref={wrapRef}>
      <input
        className="date-input"
        value={displayText}
        onChange={() => {}}
        onClick={() => !disabled && setOpen(true)}
        onFocus={() => !disabled && setOpen(true)}
        placeholder={placeholder}
        readOnly
        disabled={disabled}
      />
      <button
        type="button"
        className="date-button"
        aria-label="Choose date"
        onClick={() => !disabled && setOpen((v) => !v)}
      >
        {/* calendar icon (kept generic) */}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      </button>
      {open && (
        <dialog open className="datepicker-popover" aria-label="Calendar">
          <div className="dp-head">
            <button
              type="button"
              className="nav"
              onClick={() => setView((v) => addMonths(v, -1))}
              aria-label="Previous month"
            >
              ‹
            </button>
            <div className="title">{monthLabel}</div>
            <button
              type="button"
              className="nav"
              onClick={() => setView((v) => addMonths(v, 1))}
              aria-label="Next month"
            >
              ›
            </button>
          </div>
          <div className="dp-grid">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
              <div key={d} className="dow">
                {d}
              </div>
            ))}
            {weeks.flat().map((d) => {
              const out = isOutside(d);
              const dis = isDisabled(d);
              const sel = isSame(d, selected);
              return (
                <button
                  type="button"
                  key={toISO(d)}
                  className={['cell', out ? 'out' : '', dis ? 'disabled' : '', sel ? 'selected' : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => !dis && selectDay(d)}
                  disabled={dis}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
          <div className="dp-footer">
            <button
              type="button"
              className="link"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              Clear
            </button>
            <div style={{ flex: 1 }} />
            <button
              type="button"
              className="link"
              onClick={() => {
                const t = new Date();
                const iso = toISO(t);
                onChange(iso);
                setView(t);
                setOpen(false);
              }}
            >
              Today
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
