import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  MONTH_NAMES,
  MONTH_NAMES_SHORT,
  WEEKDAY_LABELS_TINY,
  buildMonthMatrix,
  formatReadableDate,
  getWarMapTodayKey,
  parseDateKey,
} from '../../utils/warMapDate';

interface AppleDatePickerProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (dateKey: string) => void;
  placeholder?: string;
  todayKey?: string;
  ariaLabel?: string;
  allowClear?: boolean;
  triggerVariant?: 'input' | 'icon';
  iconTrigger?: ReactNode;
  iconTitle?: string;
  onOpenChange?: (open: boolean) => void;
}

const POPOVER_W = 264;
const POPOVER_H = 312;

export function AppleDatePicker({
  value,
  onChange,
  placeholder = 'Set date',
  todayKey: todayKeyProp,
  ariaLabel = 'Choose date',
  allowClear = true,
  triggerVariant = 'input',
  iconTrigger,
  iconTitle,
  onOpenChange,
}: AppleDatePickerProps) {
  const resolvedToday = todayKeyProp ?? getWarMapTodayKey();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; flipped: boolean }>({
    top: 0,
    left: 0,
    flipped: false,
  });

  const initialAnchor = parseDateKey(value) ?? parseDateKey(resolvedToday) ?? { year: 2027, month: 1, day: 1 };
  const [viewYear, setViewYear] = useState(initialAnchor.year);
  const [viewMonth, setViewMonth] = useState(initialAnchor.month);

  const setOpenState = useCallback(
    (next: boolean) => {
      setOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange]
  );

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const flipped = spaceBelow < POPOVER_H + 14 && rect.top > POPOVER_H + 14;
    const top = flipped
      ? Math.max(12, rect.top - POPOVER_H - 8)
      : Math.min(window.innerHeight - POPOVER_H - 12, rect.bottom + 8);
    const left = Math.min(
      window.innerWidth - POPOVER_W - 12,
      Math.max(12, rect.left + rect.width / 2 - POPOVER_W / 2)
    );
    setCoords({ top, left, flipped });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpenState(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpenState(false);
      }
    };
    const onReposition = () => updatePosition();
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, setOpenState, updatePosition]);

  const handleToggle = () => {
    if (!open) {
      const anchor = parseDateKey(value) ?? parseDateKey(resolvedToday) ?? { year: 2027, month: 1, day: 1 };
      setViewYear(anchor.year);
      setViewMonth(anchor.month);
    }
    setOpenState(!open);
  };

  const stepMonth = (delta: -1 | 1) => {
    if (delta === -1) {
      if (viewMonth === 1) {
        setViewYear((y) => y - 1);
        setViewMonth(12);
      } else {
        setViewMonth((m) => m - 1);
      }
    } else if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const matrix = useMemo(() => buildMonthMatrix(viewYear, viewMonth, true), [viewYear, viewMonth]);

  const parsedValue = parseDateKey(value);
  const displayLabel = parsedValue
    ? `${MONTH_NAMES_SHORT[parsedValue.month - 1]} ${parsedValue.day}, ${parsedValue.year}`
    : placeholder;

  return (
    <>
      {triggerVariant === 'icon' ? (
        <button
          ref={triggerRef}
          type="button"
          className={`wm-icon-btn ${open ? 'is-open-trigger' : ''}`}
          style={{ width: 18, height: 18 }}
          title={iconTitle ?? ariaLabel}
          aria-label={ariaLabel}
          aria-expanded={open}
          onClick={handleToggle}
        >
          {iconTrigger ?? <Calendar size={11} />}
        </button>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          className={`wm-date-trigger tabular ${value ? '' : 'is-empty'} ${open ? 'is-open' : ''}`}
          aria-label={ariaLabel}
          aria-expanded={open}
          onClick={handleToggle}
        >
          <span>{displayLabel}</span>
          <Calendar size={12} className="wm-date-trigger-icon" />
        </button>
      )}

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className={`wm-apple-datepicker ${coords.flipped ? 'is-flipped' : ''}`}
            style={{ top: coords.top, left: coords.left }}
            role="dialog"
            aria-label={ariaLabel}
          >
            <div className="wm-dp-header">
              <button
                type="button"
                className="wm-dp-nav-btn"
                aria-label="Previous month"
                onClick={() => stepMonth(-1)}
              >
                <ChevronLeft size={14} />
              </button>

              <div className="wm-dp-month-label tabular">
                <span>{MONTH_NAMES[viewMonth - 1]}</span>
                <span className="wm-dp-year-chip">{viewYear}</span>
              </div>

              <button
                type="button"
                className="wm-dp-nav-btn"
                aria-label="Next month"
                onClick={() => stepMonth(1)}
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="wm-dp-weekdays" aria-hidden="true">
              {WEEKDAY_LABELS_TINY.map((wd, i) => (
                <span key={i}>{wd}</span>
              ))}
            </div>

            <div className="wm-dp-grid">
              {matrix.flat().map((dk, i) => {
                if (!dk) {
                  return <span key={`dp-pad-${i}`} className="wm-dp-day is-pad" />;
                }
                const dayNum = Number(dk.slice(8, 10));
                const isSelected = dk === value;
                const isToday = dk === resolvedToday;
                return (
                  <button
                    key={dk}
                    type="button"
                    className={`wm-dp-day tabular ${isSelected ? 'is-selected' : ''} ${
                      isToday ? 'is-today' : ''
                    }`}
                    aria-label={formatReadableDate(dk)}
                    aria-pressed={isSelected}
                    onClick={() => {
                      onChange(dk);
                      setOpenState(false);
                    }}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            <div className="wm-dp-footer">
              <button
                type="button"
                className="wm-dp-foot-btn"
                onClick={() => {
                  onChange(resolvedToday);
                  setOpenState(false);
                }}
              >
                Today
              </button>
              {allowClear && value ? (
                <button
                  type="button"
                  className="wm-dp-foot-btn is-muted"
                  onClick={() => {
                    onChange('');
                    setOpenState(false);
                  }}
                >
                  Clear
                </button>
              ) : (
                <button
                  type="button"
                  className="wm-dp-foot-btn is-muted"
                  onClick={() => setOpenState(false)}
                >
                  Done
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
