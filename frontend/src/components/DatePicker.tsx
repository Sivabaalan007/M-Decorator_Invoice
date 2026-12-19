import React, { forwardRef, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

export type DatePickerProps = {
  id?: string;
  value?: string | null; // ISO yyyy-mm-dd
  onChange: (iso: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  min?: string; // ISO
  max?: string; // ISO
  'aria-labelledby'?: string;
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
function addDays(d: Date, n: number) {
  const next = new Date(d);
  next.setDate(next.getDate() + n);
  return next;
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

const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(
  { id, value, onChange, placeholder = 'dd/mm/yyyy', disabled, min, max, 'aria-labelledby': ariaLabelledBy },
  forwardedRef
) {
  const selected = fromISO(value);
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [view, setView] = useState<Date>(() => clampToBounds(selected || new Date(), min, max));
  const [focusedISO, setFocusedISO] = useState<string>(() => toISO(clampToBounds(selected || new Date(), min, max)));
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerBtnRef = useRef<HTMLButtonElement>(null);
  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  useLayoutEffect(() => {
    if (!open || !wrapRef.current) {
      setOpenUpward(false);
      return;
    }
    const rect = wrapRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setOpenUpward(spaceBelow < 320 && spaceAbove > spaceBelow);
  }, [open]);

  useEffect(() => {
    const onAnyDown = (e: Event) => {
      if (!wrapRef.current) return;
      const target = e.target as Node | null;
      if (target && !wrapRef.current.contains(target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        setOpen(false);
        triggerBtnRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onAnyDown);
    document.addEventListener('mousedown', onAnyDown);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('touchstart', onAnyDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onAnyDown);
      document.removeEventListener('mousedown', onAnyDown);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('touchstart', onAnyDown);
    };
  }, [open]);

  useEffect(() => {
    if (selected) {
      const clamped = clampToBounds(selected, min, max);
      setView(clamped);
      setFocusedISO(toISO(clamped));
    }
  }, [value, min, max]);

  const weeks = useMemo(() => buildMatrix(view), [view]);
  const monthLabel = view.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  const displayText = selected ? fmtDisplay(selected) : '';

  const selectDay = (d: Date) => {
    const dd = clampToBounds(d, min, max);
    onChange(toISO(dd));
    setOpen(false);
    triggerBtnRef.current?.focus();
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

  const moveFocusTo = (target: Date) => {
    const clamped = clampToBounds(target, min, max);
    const iso = toISO(clamped);
    setFocusedISO(iso);
    if (clamped.getMonth() !== view.getMonth() || clamped.getFullYear() !== view.getFullYear()) {
      setView(startOfMonth(clamped));
    }
    requestAnimationFrame(() => {
      cellRefs.current.get(iso)?.focus();
    });
  };

  const handleGridKeyDown = (e: React.KeyboardEvent, d: Date) => {
    let next: Date | null = null;
    switch (e.key) {
      case 'ArrowLeft':
        next = addDays(d, -1);
        break;
      case 'ArrowRight':
        next = addDays(d, 1);
        break;
      case 'ArrowUp':
        next = addDays(d, -7);
        break;
      case 'ArrowDown':
        next = addDays(d, 7);
        break;
      case 'Home': {
        const dow = (d.getDay() + 6) % 7;
        next = addDays(d, -dow);
        break;
      }
      case 'End': {
        const dow = (d.getDay() + 6) % 7;
        next = addDays(d, 6 - dow);
        break;
      }
      case 'PageUp':
        next = new Date(d.getFullYear(), d.getMonth() - 1, d.getDate());
        break;
      case 'PageDown':
        next = new Date(d.getFullYear(), d.getMonth() + 1, d.getDate());
        break;
      default:
        break;
    }
    if (next) {
      e.preventDefault();
      moveFocusTo(next);
    }
  };

  return (
    <div className={open ? 'date-field open' : 'date-field'} ref={wrapRef}>
      <div className="date-input-wrap">
        <input
          id={id}
          ref={forwardedRef}
          className="date-input"
          value={displayText}
          onChange={() => {}}
          onClick={() => !disabled && setOpen((v) => !v)}
          onKeyDown={(e) => {
            if (!disabled && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) {
              e.preventDefault();
              setOpen(true);
              requestAnimationFrame(() => {
                cellRefs.current.get(focusedISO)?.focus();
              });
            }
          }}
          placeholder={placeholder}
          aria-labelledby={ariaLabelledBy}
          readOnly
          disabled={disabled}
        />
        <button
          ref={triggerBtnRef}
          type="button"
          className="date-button"
          aria-label="Choose date"
          aria-expanded={open}
          aria-haspopup="dialog"
          disabled={disabled}
          onClick={() => !disabled && setOpen((v) => !v)}
        >
          <Calendar size={18} aria-hidden />
        </button>
      </div>
      {open && (
        <dialog open className={`datepicker-popover${openUpward ? ' open-up' : ''}`} aria-label="Calendar">
          <div className="dp-head">
            <button
              type="button"
              className="nav"
              onClick={() => setView((v) => addMonths(v, -1))}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} aria-hidden />
            </button>
            <div className="title" aria-live="polite">
              {monthLabel}
            </div>
            <button
              type="button"
              className="nav"
              onClick={() => setView((v) => addMonths(v, 1))}
              aria-label="Next month"
            >
              <ChevronRight size={16} aria-hidden />
            </button>
          </div>
          <div className="dp-grid" role="grid" aria-label={monthLabel}>
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
              <div key={d} className="dow" role="columnheader">
                {d}
              </div>
            ))}
            {weeks.flat().map((d) => {
              const iso = toISO(d);
              const out = isOutside(d);
              const dis = isDisabled(d);
              const sel = isSame(d, selected);
              const isFocused = iso === focusedISO;
              return (
                <button
                  type="button"
                  key={iso}
                  role="gridcell"
                  aria-selected={sel}
                  aria-label={d.toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                  tabIndex={isFocused ? 0 : -1}
                  ref={(el) => {
                    if (el) cellRefs.current.set(iso, el);
                    else cellRefs.current.delete(iso);
                  }}
                  className={['cell', out ? 'out' : '', dis ? 'disabled' : '', sel ? 'selected' : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => !dis && selectDay(d)}
                  onKeyDown={(e) => handleGridKeyDown(e, d)}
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
                triggerBtnRef.current?.focus();
              }}
            >
              Clear
            </button>
            <div style={{ flex: 1 }} />
            <button
              type="button"
              className="link"
              onClick={() => {
                const t = clampToBounds(new Date(), min, max);
                const iso = toISO(t);
                onChange(iso);
                setView(t);
                setFocusedISO(iso);
                setOpen(false);
                triggerBtnRef.current?.focus();
              }}
            >
              Today
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
});

export default DatePicker;
