import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { WAR_MAP_PALETTE } from '../../data/warMapMock';

const EXTRA_SWATCHES = ['#14b8a6', '#f97316', '#6366f1', '#84cc16'] as const;
const ALL_SWATCHES = [...WAR_MAP_PALETTE, ...EXTRA_SWATCHES];

interface AppleColorPopoverProps {
  value: string;
  onChange: (color: string) => void;
  ariaLabel?: string;
}

const POPOVER_W = 194;
const POPOVER_H = 104;

export function AppleColorPopover({
  value,
  onChange,
  ariaLabel = 'Choose project color',
}: AppleColorPopoverProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < POPOVER_H + 12 && rect.top > POPOVER_H + 12
        ? Math.max(12, rect.top - POPOVER_H - 8)
        : Math.min(window.innerHeight - POPOVER_H - 12, rect.bottom + 8);
    const left = Math.min(window.innerWidth - POPOVER_W - 12, Math.max(12, rect.left - 8));
    setCoords({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`wm-color-dot-btn ${open ? 'is-open' : ''}`}
        style={{ backgroundColor: value }}
        title="Change project color"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      />

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className="wm-apple-color-popover"
            style={{ top: coords.top, left: coords.left }}
            role="dialog"
            aria-label={ariaLabel}
          >
            <span className="wm-eyebrow">Project Color</span>
            <div className="wm-apple-color-grid">
              {ALL_SWATCHES.map((swatch) => {
                const isSelected = swatch.toLowerCase() === value.toLowerCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    className={`wm-apple-swatch ${isSelected ? 'is-selected' : ''}`}
                    style={{ backgroundColor: swatch }}
                    aria-label={`Select color ${swatch}`}
                    onClick={() => {
                      onChange(swatch);
                      setOpen(false);
                    }}
                  >
                    {isSelected && <Check size={11} strokeWidth={3} color="#ffffff" />}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
