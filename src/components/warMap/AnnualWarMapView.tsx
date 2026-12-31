import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eraser, Pencil, Plus, Trash2, Check, X } from 'lucide-react';
import { WAR_MAP_PALETTE } from '../../data/warMapMock';
import type { DayAssignment, LegendCategory, WarMapYearData } from '../../types/warMap';
import {
  MONTH_NAMES,
  MONTH_NAMES_SHORT,
  QUARTERS,
  WEEKDAY_LABELS_TINY,
  buildMonthMatrix,
  expandDateRange,
  formatReadableDate,
  getDaysInMonth,
} from '../../utils/warMapDate';

interface AnnualWarMapViewProps {
  year: number;
  yearData: WarMapYearData;
  legend: LegendCategory[];
  todayKey: string;
  onAssignRange: (startKey: string, endKey: string, categoryId: string | null) => void;
  onAddCategory: (name: string, color?: string) => string | null;
  onUpdateCategory: (id: string, patch: { name?: string; color?: string }) => void;
  onDeleteCategory: (id: string) => void;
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
  onAssignRange,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onOpenMonth,
}: AnnualWarMapViewProps) {
  const [activeBrushId, setActiveBrushId] = useState<string | null>(legend[0]?.id ?? null);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<string>(WAR_MAP_PALETTE[0]);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState<string>(WAR_MAP_PALETTE[legend.length % WAR_MAP_PALETTE.length]);

  const [dragStartKey, setDragStartKey] = useState<string | null>(null);
  const [dragCurrentKey, setDragCurrentKey] = useState<string | null>(null);
  const lastClickedKeyRef = useRef<string | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);

  useEffect(() => {
    if (activeBrushId !== null && !legend.some((c) => c.id === activeBrushId)) {
      setActiveBrushId(legend[0]?.id ?? null);
    }
  }, [legend, activeBrushId]);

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

  const commitDrag = useCallback(() => {
    if (dragStartKey && dragCurrentKey) {
      onAssignRange(dragStartKey, dragCurrentKey, activeBrushId);
      lastClickedKeyRef.current = dragCurrentKey;
    }
    setDragStartKey(null);
    setDragCurrentKey(null);
  }, [dragStartKey, dragCurrentKey, activeBrushId, onAssignRange]);

  useEffect(() => {
    if (!dragStartKey) return;
    const onUp = () => commitDrag();
    window.addEventListener('pointerup', onUp);
    return () => window.removeEventListener('pointerup', onUp);
  }, [dragStartKey, commitDrag]);

  const startEditCategory = (cat: LegendCategory) => {
    setEditingCatId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
  };

  const commitEditCategory = () => {
    if (editingCatId && editName.trim()) {
      onUpdateCategory(editingCatId, { name: editName.trim(), color: editColor });
    }
    setEditingCatId(null);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const createdId = onAddCategory(newCatName, newCatColor);
    if (createdId) {
      setActiveBrushId(createdId);
      setNewCatName('');
      setAddingCategory(false);
    }
  };

  const monthMatrices = useMemo(() => {
    const list: (string | null)[][][] = [];
    for (let m = 1; m <= 12; m += 1) {
      list.push(buildMonthMatrix(year, m, true));
    }
    return list;
  }, [year]);

  const activeBrushColor = activeBrushId ? legendMap.get(activeBrushId)?.color : null;
  const hoverAssignment: DayAssignment | undefined = hover
    ? yearData.assignments[hover.dateKey]
    : undefined;
  const hoverCategory = hoverAssignment ? legendMap.get(hoverAssignment.categoryId) : undefined;
  const hoverActions = hover ? actionCountsByDate.get(hover.dateKey) ?? 0 : 0;

  return (
    <>
      <div className="glass-card wm-legend-bar" aria-label="Color legend and brush selector">
        <span className="wm-section-label">Brush</span>

        {legend.map((cat) => {
          if (editingCatId === cat.id) {
            return (
              <div key={cat.id} className="wm-legend-editor">
                <div className="wm-color-swatches">
                  {WAR_MAP_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`wm-color-swatch ${editColor === c ? 'is-selected' : ''}`}
                      style={{ backgroundColor: c }}
                      aria-label={`Set color ${c}`}
                      onClick={() => setEditColor(c)}
                    />
                  ))}
                </div>
                <input
                  className="wm-legend-input"
                  value={editName}
                  autoFocus
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEditCategory();
                    if (e.key === 'Escape') setEditingCatId(null);
                  }}
                />
                <button type="button" className="wm-icon-btn" title="Save" onClick={commitEditCategory}>
                  <Check size={13} />
                </button>
                <button
                  type="button"
                  className="wm-icon-btn is-danger"
                  title="Delete category"
                  onClick={() => {
                    onDeleteCategory(cat.id);
                    setEditingCatId(null);
                  }}
                >
                  <Trash2 size={12} />
                </button>
                <button type="button" className="wm-icon-btn" title="Cancel" onClick={() => setEditingCatId(null)}>
                  <X size={13} />
                </button>
              </div>
            );
          }

          const isActive = activeBrushId === cat.id;
          return (
            <div
              key={cat.id}
              className={`wm-legend-chip ${isActive ? 'is-active' : ''}`}
              role="button"
              tabIndex={0}
              title={`Select "${cat.name}" brush (click pencil to edit)`}
              onClick={() => setActiveBrushId(cat.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveBrushId(cat.id);
                }
              }}
            >
              <span className="wm-legend-dot" style={{ backgroundColor: cat.color }} />
              <span>{cat.name}</span>
              <button
                type="button"
                className="wm-legend-edit-btn"
                aria-label={`Edit ${cat.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  startEditCategory(cat);
                }}
              >
                <Pencil size={10} />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          className={`wm-btn ${activeBrushId === null ? 'is-active' : ''}`}
          style={{ height: 26, padding: '0 9px', fontSize: '0.7rem' }}
          title="Erase color assignments from dates"
          onClick={() => setActiveBrushId(null)}
        >
          <Eraser size={11} />
          <span>Eraser</span>
        </button>

        {addingCategory ? (
          <form className="wm-legend-editor" onSubmit={handleAddCategory}>
            <div className="wm-color-swatches">
              {WAR_MAP_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`wm-color-swatch ${newCatColor === c ? 'is-selected' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setNewCatColor(c)}
                />
              ))}
            </div>
            <input
              className="wm-legend-input"
              placeholder="Category name..."
              value={newCatName}
              autoFocus
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setAddingCategory(false);
              }}
            />
            <button type="submit" className="wm-icon-btn" title="Add category">
              <Check size={13} />
            </button>
            <button type="button" className="wm-icon-btn" title="Cancel" onClick={() => setAddingCategory(false)}>
              <X size={13} />
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="wm-btn"
            style={{ height: 26, padding: '0 9px', fontSize: '0.7rem' }}
            onClick={() => {
              setNewCatColor(WAR_MAP_PALETTE[legend.length % WAR_MAP_PALETTE.length]);
              setAddingCategory(true);
            }}
          >
            <Plus size={11} />
            <span>Category</span>
          </button>
        )}
      </div>

      <div className="wm-quarters-grid" aria-label={`Annual War Map for ${year}`}>
        {QUARTERS.map((q) => {
          const quarterTheme = yearData.quarters[q.key]?.theme;
          return (
            <section key={q.key} className="glass-card wm-quarter-card">
              <div className="wm-quarter-header">
                <div className="wm-quarter-title-group">
                  <span className="wm-quarter-code">{q.key}</span>
                  <span className="wm-quarter-theme">
                    {quarterTheme || q.rangeLabel}
                  </span>
                </div>
                <span className="wm-section-label">Click month → detail</span>
              </div>

              <div className="wm-months-row">
                {q.months.map((m) => {
                  const matrix = monthMatrices[m - 1];
                  const daysCount = getDaysInMonth(year, m);
                  return (
                    <div key={m} className="wm-mini-month">
                      <button
                        type="button"
                        className="wm-mini-month-header"
                        title={`Open ${MONTH_NAMES[m - 1]} ${year} calendar`}
                        onClick={() => onOpenMonth(m)}
                      >
                        <span className="wm-mini-month-name">{MONTH_NAMES_SHORT[m - 1]}</span>
                        <span className="wm-mini-month-count tabular">{daysCount}d</span>
                      </button>

                      <div className="wm-mini-weekdays" aria-hidden="true">
                        {WEEKDAY_LABELS_TINY.map((wd, i) => (
                          <span key={i}>{wd}</span>
                        ))}
                      </div>

                      <div className="wm-mini-grid">
                        {matrix.flat().map((dateKey, idx) => {
                          if (!dateKey) {
                            return <div key={`pad-${m}-${idx}`} className="wm-day-cell is-pad" />;
                          }
                          const dayNum = Number(dateKey.slice(8, 10));
                          const assignment = yearData.assignments[dateKey];
                          const cat = assignment ? legendMap.get(assignment.categoryId) : undefined;
                          const isPreview = previewKeys.has(dateKey);
                          const fillColor = isPreview
                            ? activeBrushColor ?? undefined
                            : cat?.color;
                          const isAssigned = isPreview
                            ? Boolean(activeBrushColor)
                            : Boolean(cat);
                          const isToday = dateKey === todayKey;
                          const isPast = dateKey < todayKey;
                          const hasActions = (actionCountsByDate.get(dateKey) ?? 0) > 0;

                          return (
                            <button
                              key={dateKey}
                              type="button"
                              className={`wm-day-cell tabular ${isAssigned ? 'is-assigned' : ''} ${
                                isToday ? 'is-today' : ''
                              } ${isPast ? 'is-past' : ''}`}
                              style={fillColor ? { backgroundColor: fillColor } : undefined}
                              aria-label={`${formatReadableDate(dateKey)}${cat ? `, ${cat.name}` : ''}`}
                              onPointerDown={(e) => {
                                if (e.button !== 0) return;
                                if (e.shiftKey && lastClickedKeyRef.current) {
                                  onAssignRange(lastClickedKeyRef.current, dateKey, activeBrushId);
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
                              {dayNum}
                              {hasActions && <span className="wm-day-dot" aria-hidden="true" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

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
