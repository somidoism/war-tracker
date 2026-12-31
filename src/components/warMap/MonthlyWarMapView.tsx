import { useMemo, useState } from 'react';
import { CalendarClock, Check, ChevronDown, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import type { LegendCategory, MonthKey, WarMapYearData } from '../../types/warMap';
import {
  MONTH_NAMES,
  WEEKDAY_LABELS_SHORT,
  buildMonthMatrix,
  formatCompactDayRange,
  formatMonthKey,
  getDaysInMonth,
  getMonthCategorySummaries,
  getQuarterForMonth,
} from '../../utils/warMapDate';
import { AppleDatePicker } from './AppleDatePicker';

interface MonthlyWarMapViewProps {
  year: number;
  month: number; // 1..12
  yearData: WarMapYearData;
  legend: LegendCategory[];
  todayKey: string;
  onChangeMonth: (month1Based: number) => void;
  onChangeYearAndMonth: (year: number, month1Based: number) => void;
  onAddActionItem: (dateKey: string, text: string) => void;
  onToggleActionItem: (dateKey: string, itemId: string) => void;
  onUpdateActionItem: (dateKey: string, itemId: string, text: string) => void;
  onDeleteActionItem: (dateKey: string, itemId: string) => void;
  onRescheduleActionItem: (dateKey: string, itemId: string, targetDateKey: string) => void;
  onAddMonthlyObjective: (month1Based: number, text: string) => void;
  onToggleMonthlyObjective: (mk: MonthKey, objId: string) => void;
  onUpdateMonthlyObjective: (mk: MonthKey, objId: string, text: string) => void;
  onDeleteMonthlyObjective: (mk: MonthKey, objId: string) => void;
}

export function MonthlyWarMapView({
  year,
  month,
  yearData,
  legend,
  todayKey,
  onChangeMonth,
  onChangeYearAndMonth,
  onAddActionItem,
  onToggleActionItem,
  onUpdateActionItem,
  onDeleteActionItem,
  onRescheduleActionItem,
  onAddMonthlyObjective,
  onToggleMonthlyObjective,
  onUpdateMonthlyObjective,
  onDeleteMonthlyObjective,
}: MonthlyWarMapViewProps) {
  const [newObjText, setNewObjText] = useState('');
  const [editingObjId, setEditingObjId] = useState<string | null>(null);
  const [editObjDraft, setEditObjDraft] = useState('');

  const [addingDateKey, setAddingDateKey] = useState<string | null>(null);
  const [newActionDraft, setNewActionDraft] = useState('');

  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [editActionDraft, setEditActionDraft] = useState('');
  const [openRescheduleId, setOpenRescheduleId] = useState<string | null>(null);
  const [expandedCatId, setExpandedCatId] = useState<string | null>(null);

  const monthKey = formatMonthKey(year, month);
  const monthObjectives = yearData.monthlyObjectives[monthKey] ?? [];
  const quarterKey = getQuarterForMonth(month);

  const legendMap = useMemo(() => {
    const m = new Map<string, LegendCategory>();
    for (const c of legend) m.set(c.id, c);
    return m;
  }, [legend]);

  const weeks = useMemo(() => buildMonthMatrix(year, month, false), [year, month]);

  const actionsByDate = useMemo(() => {
    const map = new Map<string, typeof yearData.actionItems>();
    const prefix = `${monthKey}-`;
    for (const item of yearData.actionItems) {
      if (!item.dateKey.startsWith(prefix)) continue;
      const list = map.get(item.dateKey) ?? [];
      list.push(item);
      map.set(item.dateKey, list);
    }
    return map;
  }, [yearData.actionItems, monthKey]);

  const daysInMonth = getDaysInMonth(year, month);
  const categorySummaries = useMemo(
    () => getMonthCategorySummaries(year, month, yearData.assignments),
    [year, month, yearData.assignments]
  );
  const totalMappedDays = useMemo(
    () => categorySummaries.reduce((sum, item) => sum + item.totalDays, 0),
    [categorySummaries]
  );

  const handlePrevMonth = () => {
    if (month === 1) onChangeYearAndMonth(year - 1, 12);
    else onChangeMonth(month - 1);
  };

  const handleNextMonth = () => {
    if (month === 12) onChangeYearAndMonth(year + 1, 1);
    else onChangeMonth(month + 1);
  };

  const handleAddObjSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newObjText.trim()) return;
    onAddMonthlyObjective(month, newObjText);
    setNewObjText('');
  };

  const commitActionAdd = (dateKey: string) => {
    if (newActionDraft.trim()) onAddActionItem(dateKey, newActionDraft);
    setNewActionDraft('');
    setAddingDateKey(null);
  };

  return (
    <section className="glass-card wm-monthly-sheet" aria-label={`${MONTH_NAMES[month - 1]} ${year} War Map`}>
      <aside className="wm-monthly-rail apple-scroll" aria-label="Monthly objectives and commitments">
        <div className="wm-monthly-head">
          <div>
            <h2 className="wm-monthly-title">{MONTH_NAMES[month - 1]}</h2>
            <div className="wm-monthly-meta tabular">
              {quarterKey} · {year}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <button type="button" className="wm-icon-btn" aria-label="Previous month" onClick={handlePrevMonth}>
              <ChevronLeft size={16} />
            </button>
            <button type="button" className="wm-icon-btn" aria-label="Next month" onClick={handleNextMonth}>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span className="wm-eyebrow">Primary Objectives</span>
          <div className="wm-checklist">
            {monthObjectives.map((obj) => (
              <div key={obj.id} className={`wm-check-row ${obj.completed ? 'is-done' : ''}`}>
                <button
                  type="button"
                  className={`wm-circle-check ${obj.completed ? 'is-checked' : ''}`}
                  aria-label={obj.completed ? 'Mark incomplete' : 'Mark complete'}
                  onClick={() => onToggleMonthlyObjective(monthKey, obj.id)}
                >
                  {obj.completed && <Check size={10} strokeWidth={3} />}
                </button>
                {editingObjId === obj.id ? (
                  <input
                    className="wm-cell-input"
                    value={editObjDraft}
                    autoFocus
                    onChange={(e) => setEditObjDraft(e.target.value)}
                    onBlur={() => {
                      if (editObjDraft.trim()) onUpdateMonthlyObjective(monthKey, obj.id, editObjDraft);
                      setEditingObjId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (editObjDraft.trim()) onUpdateMonthlyObjective(monthKey, obj.id, editObjDraft);
                        setEditingObjId(null);
                      } else if (e.key === 'Escape') {
                        setEditingObjId(null);
                      }
                    }}
                  />
                ) : (
                  <span
                    className="wm-check-text"
                    title="Click to edit objective"
                    onClick={() => {
                      setEditingObjId(obj.id);
                      setEditObjDraft(obj.text);
                    }}
                  >
                    {obj.text}
                  </span>
                )}
                <button
                  type="button"
                  className="wm-icon-btn is-danger wm-row-del"
                  aria-label="Delete objective"
                  onClick={() => onDeleteMonthlyObjective(monthKey, obj.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>

          <form className="wm-quiet-add" onSubmit={handleAddObjSubmit}>
            <input
              placeholder="Add objective..."
              value={newObjText}
              onChange={(e) => setNewObjText(e.target.value)}
            />
            <button
              type="submit"
              className="wm-icon-btn"
              aria-label="Add monthly objective"
              disabled={!newObjText.trim()}
            >
              <Plus size={14} />
            </button>
          </form>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="wm-eyebrow">Commitments</span>
            {totalMappedDays > 0 && (
              <span className="wm-commit-total tabular">
                {totalMappedDays}/{daysInMonth}d
              </span>
            )}
          </div>

          {categorySummaries.length === 0 ? (
            <div className="wm-sheet-hint">
              No blocks painted for {MONTH_NAMES[month - 1]} yet.
            </div>
          ) : (
            <>
              {/* Apple Storage-style proportional allocation bar */}
              <div className="wm-alloc-bar" aria-hidden="true">
                {categorySummaries.map((summary) => {
                  const cat = legendMap.get(summary.categoryId);
                  if (!cat) return null;
                  const pct = (summary.totalDays / daysInMonth) * 100;
                  return (
                    <span
                      key={summary.categoryId}
                      className="wm-alloc-seg"
                      style={{ width: `${pct}%`, backgroundColor: cat.color }}
                      title={`${cat.name}: ${summary.totalDays}d`}
                    />
                  );
                })}
              </div>

              <div className="wm-commit-list">
                {categorySummaries.map((summary) => {
                  const cat = legendMap.get(summary.categoryId);
                  if (!cat) return null;
                  const isExpanded = expandedCatId === summary.categoryId;
                  const pct = Math.round((summary.totalDays / daysInMonth) * 100);
                  return (
                    <div
                      key={summary.categoryId}
                      className={`wm-commit-group ${isExpanded ? 'is-expanded' : ''}`}
                    >
                      <button
                        type="button"
                        className="wm-commit-row"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedCatId((curr) =>
                            curr === summary.categoryId ? null : summary.categoryId
                          )
                        }
                      >
                        <span className="wm-commitment-dot" style={{ backgroundColor: cat.color }} />
                        <span className="wm-commitment-name">{cat.name}</span>
                        <span className="wm-commit-days tabular">
                          {summary.totalDays}d
                          <span className="wm-commit-pct"> · {pct}%</span>
                        </span>
                        <ChevronDown size={13} className="wm-commit-chevron" />
                      </button>

                      {isExpanded && (
                        <div className="wm-commit-chips tabular">
                          {summary.ranges.map((r, i) => (
                            <span key={`${r.startKey}-${i}`} className="wm-commit-chip">
                              {formatCompactDayRange(r.startKey, r.endKey)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="wm-sync-note">
          Monthly tasks sync with Tracker &amp; Todoist Inbox and count on your Consistency Graph when completed.
        </div>
      </aside>

      <div className="wm-cal-canvas">
        <div className="wm-cal-weekdays">
          {WEEKDAY_LABELS_SHORT.map((wd) => (
            <div key={wd} className="wm-cal-weekday">
              {wd}
            </div>
          ))}
        </div>

        <div className="wm-cal-grid apple-scroll">
          {weeks.flat().map((dateKey, idx) => {
            if (!dateKey) {
              return <div key={`mpad-${idx}`} className="wm-cal-cell is-pad" />;
            }
            const dayNum = Number(dateKey.slice(8, 10));
            const isToday = dateKey === todayKey;
            const isPast = dateKey < todayKey;
            const assignment = yearData.assignments[dateKey];
            const cat = assignment ? legendMap.get(assignment.categoryId) : undefined;
            const items = actionsByDate.get(dateKey) ?? [];

            return (
              <div
                key={dateKey}
                className={`wm-cal-cell ${isToday ? 'is-today' : ''} ${isPast ? 'is-past' : ''}`}
                style={
                  cat && !isToday
                    ? { backgroundColor: `color-mix(in srgb, ${cat.color} 7%, transparent)` }
                    : undefined
                }
              >
                {cat && (
                  <div
                    className="wm-cal-ribbon"
                    style={{ backgroundColor: cat.color }}
                    title={`${cat.name}${assignment?.note ? ` — ${assignment.note}` : ''}`}
                  />
                )}

                <div className="wm-cal-day-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span className={`wm-day-num-badge tabular ${isToday ? 'is-today' : ''}`}>
                      {dayNum}
                    </span>
                    {items.length > 0 && (
                      <span
                        className={`wm-day-task-count tabular ${
                          items.filter((it) => it.completed).length >= 5 ? 'is-peak' : ''
                        }`}
                        title={`${items.filter((it) => it.completed).length} of ${items.length} tasks completed`}
                      >
                        {items.filter((it) => it.completed).length}/{items.length}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="wm-action-add-btn"
                    title={`Add action on ${dateKey}`}
                    aria-label={`Add action on ${dateKey}`}
                    onClick={() => {
                      setAddingDateKey(dateKey);
                      setNewActionDraft('');
                    }}
                  >
                    <Plus size={12} />
                  </button>
                </div>

                <div className="wm-cal-actions apple-scroll">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className={`wm-action-item ${item.completed ? 'is-done' : ''}`}
                    >
                      <button
                        type="button"
                        className={`wm-circle-check ${item.completed ? 'is-checked' : ''}`}
                        style={{ width: 14, height: 14, marginTop: 1.5 }}
                        aria-label={item.completed ? 'Mark action incomplete' : 'Mark action complete'}
                        onClick={() => onToggleActionItem(item.dateKey, item.id)}
                      >
                        {item.completed && <Check size={8.5} strokeWidth={3} />}
                      </button>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        {editingActionId === item.id ? (
                          <input
                            className="wm-cell-input"
                            value={editActionDraft}
                            autoFocus
                            onChange={(e) => setEditActionDraft(e.target.value)}
                            onBlur={() => {
                              if (editActionDraft.trim()) onUpdateActionItem(item.dateKey, item.id, editActionDraft);
                              setEditingActionId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                if (editActionDraft.trim()) onUpdateActionItem(item.dateKey, item.id, editActionDraft);
                                setEditingActionId(null);
                              } else if (e.key === 'Escape') {
                                setEditingActionId(null);
                              }
                            }}
                          />
                        ) : (
                          <span
                            className="wm-action-text"
                            title="Click to edit action"
                            onClick={() => {
                              setEditingActionId(item.id);
                              setEditActionDraft(item.text);
                            }}
                          >
                            {item.text}
                          </span>
                        )}
                      </div>

                      <div className={`wm-action-controls ${openRescheduleId === item.id ? 'is-open' : ''}`}>
                        <AppleDatePicker
                          value={item.dateKey}
                          todayKey={todayKey}
                          allowClear={false}
                          triggerVariant="icon"
                          iconTrigger={<CalendarClock size={10} />}
                          iconTitle="Reschedule action"
                          ariaLabel={`Reschedule ${item.text}`}
                          onOpenChange={(isOpen) =>
                            setOpenRescheduleId(isOpen ? item.id : null)
                          }
                          onChange={(targetDateKey) => {
                            if (targetDateKey && targetDateKey !== item.dateKey) {
                              onRescheduleActionItem(item.dateKey, item.id, targetDateKey);
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="wm-icon-btn is-danger"
                          style={{ width: 17, height: 17 }}
                          title="Delete"
                          aria-label="Delete action"
                          onClick={() => onDeleteActionItem(item.dateKey, item.id)}
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    </div>
                  ))}

                  {addingDateKey === dateKey && (
                    <input
                      className="wm-cell-input"
                      placeholder="New action..."
                      value={newActionDraft}
                      autoFocus
                      onChange={(e) => setNewActionDraft(e.target.value)}
                      onBlur={() => commitActionAdd(dateKey)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitActionAdd(dateKey);
                        } else if (e.key === 'Escape') {
                          setNewActionDraft('');
                          setAddingDateKey(null);
                        }
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
