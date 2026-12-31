import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight } from 'lucide-react';
import type { DayAssignment, LegendCategory, WarMapYearData } from '../../types/warMap';
import {
  MONTH_NAMES,
  QUARTERS,
  WEEKDAY_LABELS_TINY,
  buildMonthMatrix,
  expandDateRange,
  formatReadableDate,
} from '../../utils/warMapDate';

interface AnnualWarMapViewProps {
  year: number;
  yearData: WarMapYearData;
  legend: LegendCategory[];
  todayKey: string;
  activeBrushId: string | null;
  onAssignRange: (startKey: string, endKey: string, categoryId: string | null) => void;
  onOpenMonth: (month1Based: number) => void;
}

interface HoverState {
  dateKey: string;
  x: number;
  y: number;
}

export function AnnualWarMapView({
  year,
  yearData,
  legend,
  todayKey,
  activeBrushId,
  onAssignRange,
  onOpenMonth,
}: AnnualWarMapViewProps) {
  const [dragStartKey, setDragStartKey] = useState<string | null>(null);
  const [dragCurrentKey, setDragCurrentKey] = useState<string | null>(null);
  const [justPaintedKeys, setJustPaintedKeys] = useState<Set<string>>(new Set());
  const lastClickedKeyRef = useRef<string | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);

  const legendMap = useMemo(() => {
    const map = new Map<string, LegendCategory>();
    for (const c of legend) map.set(c.id, c);
    return map;
  }, [legend]);

  const actionCountsByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of yearData.actionItems) {
      map.set(item.dateKey, (map.get(item.dateKey) ?? 0) + 1);
    }
    return map;
  }, [yearData.actionItems]);

  const previewKeys = useMemo(() => {
    if (!dragStartKey || !dragCurrentKey) return new Set<string>();
    return new Set(expandDateRange(dragStartKey, dragCurrentKey));
  }, [dragStartKey, dragCurrentKey]);

  const triggerPaintPop = useCallback((keys: string[]) => {
    const next = new Set(keys);
    setJustPaintedKeys(next);
    window.setTimeout(() => {
      setJustPaintedKeys((curr) => (curr === next ? new Set() : curr));
    }, 320);
  }, []);

  const commitDrag = useCallback(() => {
    if (dragStartKey && dragCurrentKey) {
      const keys = expandDateRange(dragStartKey, dragCurrentKey);
      onAssignRange(dragStartKey, dragCurrentKey, activeBrushId);
      triggerPaintPop(keys);
      lastClickedKeyRef.current = dragCurrentKey;
    }
    setDragStartKey(null);
    setDragCurrentKey(null);
  }, [dragStartKey, dragCurrentKey, activeBrushId, onAssignRange, triggerPaintPop]);

  useEffect(() => {
    if (!dragStartKey) return;
    const onUp = () => commitDrag();
    window.addEventListener('pointerup', onUp);
    return () => window.removeEventListener('pointerup', onUp);
  }, [dragStartKey, commitDrag]);

  const monthMatrices = useMemo(() => {
    const list: (string | null)[][][] = [];
    for (let m = 1; m <= 12; m += 1) {
      list.push(buildMonthMatrix(year, m, true));
    }
    return list;
  }, [year]);

  const mappedCount = Object.keys(yearData.assignments).length;
  const activeBrushColor = activeBrushId ? legendMap.get(activeBrushId)?.color ?? null : null;

  const getEffectiveColor = useCallback(
    (dateKey: string | null): string | null => {
      if (!dateKey) return null;
      if (previewKeys.has(dateKey)) return activeBrushColor;
      const assignment = yearData.assignments[dateKey];
      if (!assignment) return null;
      return legendMap.get(assignment.categoryId)?.color ?? null;
    },
    [previewKeys, activeBrushColor, yearData.assignments, legendMap]
  );

  const hoverAssignment: DayAssignment | undefined = hover
    ? yearData.assignments[hover.dateKey]
    : undefined;
  const hoverCategory = hoverAssignment ? legendMap.get(hoverAssignment.categoryId) : undefined;
  const hoverActions = hover ? actionCountsByDate.get(hover.dateKey) ?? 0 : 0;

  return (
    <>
      <section className="glass-card wm-annual-sheet apple-scroll" aria-label={`Annual War Map for ${year}`}>
        <div className="wm-sheet-header">
          <div className="wm-sheet-title-group">
            <h2 className="wm-sheet-title wm-year-hero tabular">{year}</h2>
            <span className="wm-sheet-sub tabular">
              {mappedCount} {mappedCount === 1 ? 'day' : 'days'} planned
            </span>
          </div>
          <span className="wm-sheet-hint">Click any month to open · Drag or Shift+Click to paint</span>
        </div>

        <div className="wm-quarters-grid">
          {QUARTERS.map((q) => {
            const quarterTheme = yearData.quarters[q.key]?.theme;
            return (
              <div key={q.key} className="wm-quarter-block">
                <div className="wm-quarter-heading">
                  <span className="wm-quarter-code">{q.key}</span>
                  <span className="wm-quarter-theme">{quarterTheme || q.rangeLabel}</span>
                </div>

                <div className="wm-months-row">
                  {q.months.map((m) => {
                    const matrix = monthMatrices[m - 1];
                    return (
                      <div key={m} className="wm-mini-month">
                        <button
                          type="button"
                          className="wm-mini-month-btn"
                          title={`Open ${MONTH_NAMES[m - 1]} ${year} calendar`}
                          onClick={() => onOpenMonth(m)}
                        >
                          <span>{MONTH_NAMES[m - 1]}</span>
                          <ArrowRight size={11} className="wm-mini-month-arrow" />
                        </button>

                        <div className="wm-mini-weekdays" aria-hidden="true">
                          {WEEKDAY_LABELS_TINY.map((wd, i) => (
                            <span key={i}>{wd}</span>
                          ))}
                        </div>

                        <div className="wm-mini-grid">
                          {matrix.map((week, wIdx) =>
                            week.map((dateKey, colIdx) => {
                              if (!dateKey) {
                                return <div key={`pad-${m}-${wIdx}-${colIdx}`} className="wm-day-slot is-pad" />;
                              }
                              const dayNum = Number(dateKey.slice(8, 10));
                              const assignment = yearData.assignments[dateKey];
                              const cat = assignment ? legendMap.get(assignment.categoryId) : undefined;
                              const fillColor = getEffectiveColor(dateKey);
                              const prevColor = colIdx > 0 ? getEffectiveColor(week[colIdx - 1]) : null;
                              const nextColor = colIdx < 6 ? getEffectiveColor(week[colIdx + 1]) : null;

                              const isAssigned = Boolean(fillColor);
                              const isRangeStart = isAssigned && prevColor !== fillColor;
                              const isRangeEnd = isAssigned && nextColor !== fillColor;
                              const isToday = dateKey === todayKey;
                              const isPast = dateKey < todayKey;
                              const isWeekend = colIdx >= 5;
                              const hasActions = (actionCountsByDate.get(dateKey) ?? 0) > 0;
                              const isPopping = justPaintedKeys.has(dateKey);

                              return (
                                <button
                                  key={dateKey}
                                  type="button"
                                  className={`wm-day-slot tabular ${isAssigned ? 'is-assigned' : ''} ${
                                    isRangeStart ? 'is-range-start' : ''
                                  } ${isRangeEnd ? 'is-range-end' : ''} ${
                                    isToday ? 'is-today' : ''
                                  } ${isPast ? 'is-past' : ''} ${isWeekend ? 'is-weekend' : ''} ${
                                    isPopping ? 'is-just-painted' : ''
                                  }`}
                                  style={
                                    fillColor
                                      ? ({ '--pill-color': fillColor } as CSSProperties)
                                      : undefined
                                  }
                                  aria-label={`${formatReadableDate(dateKey)}${cat ? `, ${cat.name}` : ''}`}
                                  onPointerDown={(e) => {
                                    if (e.button !== 0) return;
                                    if (e.shiftKey && lastClickedKeyRef.current) {
                                      const keys = expandDateRange(lastClickedKeyRef.current, dateKey);
                                      onAssignRange(lastClickedKeyRef.current, dateKey, activeBrushId);
                                      triggerPaintPop(keys);
                                      lastClickedKeyRef.current = dateKey;
                                      return;
                                    }
                                    setDragStartKey(dateKey);
                                    setDragCurrentKey(dateKey);
                                  }}
                                  onPointerEnter={(e) => {
                                    if (dragStartKey) {
                                      setDragCurrentKey(dateKey);
                                    }
                                    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                    setHover({
                                      dateKey,
                                      x: rect.left + rect.width / 2,
                                      y: rect.top - 8,
                                    });
                                  }}
                                  onPointerLeave={() => setHover(null)}
                                >
                                  <span className="wm-day-pill">
                                    <span className="wm-day-num">{dayNum}</span>
                                    {hasActions && <span className="wm-day-dot" aria-hidden="true" />}
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {hover &&
        !dragStartKey &&
        createPortal(
          <div
            className="heatmap-tooltip"
            style={{ left: hover.x, top: hover.y }}
            role="tooltip"
          >
            <div className="tooltip-count">
              {hoverCategory ? (
                <>
                  <span
                    className="tooltip-dot"
                    style={{ backgroundColor: hoverCategory.color }}
                  />
                  <span>{hoverCategory.name}</span>
                </>
              ) : (
                <span>Unassigned</span>
              )}
            </div>
            <div className="tooltip-date tabular">{formatReadableDate(hover.dateKey)}</div>
            {hoverAssignment?.note && (
              <div className="tooltip-meta" style={{ color: 'var(--text-primary)' }}>
                {hoverAssignment.note}
              </div>
            )}
            {hoverActions > 0 && (
              <div className="tooltip-meta">
                {hoverActions} {hoverActions === 1 ? 'action item' : 'action items'}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
