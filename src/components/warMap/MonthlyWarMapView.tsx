import { useMemo, useState } from 'react';
import { CalendarClock, Check, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import type { LegendCategory, MonthKey, WarMapYearData } from '../../types/warMap';
import {
  MONTH_NAMES,
  WEEKDAY_LABELS_SHORT,
  buildMonthMatrix,
  formatMonthKey,
  formatShortRange,
  getDaysInMonth,
  getMonthCommitmentRanges,
  getQuarterForMonth,
} from '../../utils/warMapDate';

interface MonthlyWarMapViewProps {
  year: number;
  month: number; // 1..12
  yearData: WarMapYearData;
  legend: LegendCategory[];
  todayKey: string;
  onChangeMonth: (month1Based: number) => void;
  onChangeYearAndMonth: (year: number, month1Based: number) => void;
  onAddActionItem: (dateKey: string, text: string) => void;
  onToggleActionItem: (itemId: string) => void;
  onUpdateActionItem: (itemId: string, text: string) => void;
  onDeleteActionItem: (itemId: string) => void;
  onRescheduleActionItem: (itemId: string, targetDateKey: string) => void;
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
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);

  const monthKey = formatMonthKey(year, month);
  const monthObjectives = yearData.monthlyObjectives[monthKey] ?? [];
  const quarterKey = getQuarterForMonth(month);
  const totalDays = getDaysInMonth(year, month);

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

  const commitmentRanges = useMemo(
    () => getMonthCommitmentRanges(year, month, yearData.assignments),
    [year, month, yearData.assignments]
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
    <div className="wm-monthly-split">
      <aside className="glass-card wm-monthly-sidebar" aria-label="Monthly objectives and commitments">
        <div className="wm-monthly-title-block">
          <h2 className="wm-monthly-title">
            {MONTH_NAMES[month - 1]} {year}
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            <button type="button" className="wm-icon-btn" aria-label="Previous month" onClick={handlePrevMonth}>
              <ChevronLeft size={15} />
            </button>
            <button type="button" className="wm-icon-btn" aria-label="Next month" onClick={handleNextMonth}>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="wm-meta tabular" style={{ marginTop: -8 }}>
          <span>{quarterKey}</span>
          <span>·</span>
          <span>{totalDays} days</span>
          <span>·</span>
          <span>{monthObjectives.filter((o) => o.completed).length}/{monthObjectives.length} objectives</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="wm-section-label">Primary Objectives</span>
          <div className="wm-obj-list">
            {monthObjectives.map((obj) => (
              <div key={obj.id} className={`wm-obj-item ${obj.completed ? 'is-done' : ''}`}>
                <button
                  type="button"
                  className={`wm-check ${obj.completed ? 'is-checked' : ''}`}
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
                    className="wm-obj-text"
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
                  className="wm-icon-btn is-danger"
                  aria-label="Delete objective"
                  onClick={() => onDeleteMonthlyObjective(monthKey, obj.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>

          <form className="wm-inline-form" onSubmit={handleAddObjSubmit}>
            <input
              className="wm-inline-input"
              placeholder="Add monthly objective..."
              value={newObjText}
              onChange={(e) => setNewObjText(e.target.value)}
            />
            <button type="submit" className="wm-btn is-primary" style={{ height: 30, padding: '0 10px' }} disabled={!newObjText.trim()}>
              <Plus size={13} />
            </button>
          </form>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 4 }}>
          <span className="wm-section-label">Annual Commitments</span>
          {commitmentRanges.length === 0 ? (
            <div className="wm-meta" style={{ opacity: 0.8 }}>
              No annual color blocks painted in {MONTH_NAMES[month - 1]}.
            </div>
          ) : (
            commitmentRanges.map((r, i) => {
              const cat = legendMap.get(r.categoryId);
              if (!cat) return null;
              return (
                <div
                  key={`${r.categoryId}-${r.startKey}-${i}`}
                  className="wm-commitment-card"
                  style={{ borderLeftColor: cat.color }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="wm-commitment-name">{cat.name}</div>
                    <div className="wm-commitment-range tabular">
                      {formatShortRange(r.startKey, r.endKey)} ({r.dayCount}d)
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      <section className="glass-card wm-calendar-card" aria-label={`${MONTH_NAMES[month - 1]} ${year} calendar`}>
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
                    <span className="wm-cal-day-num tabular">{dayNum}</span>
                    {isToday && <span className="wm-today-pill">TODAY</span>}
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
                    <div key={item.id} className={`wm-action-item ${item.completed ? 'is-done' : ''}`}>
                      <button
                        type="button"
                        className={`wm-check ${item.completed ? 'is-checked' : ''}`}
                        style={{ width: 13, height: 13, marginTop: 1 }}
                        aria-label={item.completed ? 'Mark action incomplete' : 'Mark action complete'}
                        onClick={() => onToggleActionItem(item.id)}
                      >
                        {item.completed && <Check size={9} strokeWidth={3} />}
                      </button>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        {editingActionId === item.id ? (
                          <input
                            className="wm-cell-input"
                            value={editActionDraft}
                            autoFocus
                            onChange={(e) => setEditActionDraft(e.target.value)}
                            onBlur={() => {
                              if (editActionDraft.trim()) onUpdateActionItem(item.id, editActionDraft);
                              setEditingActionId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                if (editActionDraft.trim()) onUpdateActionItem(item.id, editActionDraft);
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

                        {rescheduleId === item.id && (
                          <input
                            type="date"
                            className="wm-date-mini"
                            defaultValue={item.dateKey}
                            autoFocus
                            onChange={(e) => {
                              if (e.target.value) {
                                onRescheduleActionItem(item.id, e.target.value);
                                setRescheduleId(null);
                              }
                            }}
                            onBlur={() => setRescheduleId(null)}
                          />
                        )}
                      </div>

                      <div className={`wm-action-controls ${rescheduleId === item.id ? 'is-open' : ''}`}>
                        <button
                          type="button"
                          className="wm-icon-btn"
                          style={{ width: 17, height: 17 }}
                          title="Reschedule"
                          aria-label="Reschedule action"
                          onClick={() => setRescheduleId(rescheduleId === item.id ? null : item.id)}
                        >
                          <CalendarClock size={10} />
                        </button>
                        <button
                          type="button"
                          className="wm-icon-btn is-danger"
                          style={{ width: 17, height: 17 }}
                          title="Delete"
                          aria-label="Delete action"
                          onClick={() => onDeleteActionItem(item.id)}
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
      </section>
    </div>
  );
}
