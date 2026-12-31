import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { QuarterKey, WarMapYearData } from '../../types/warMap';
import { MONTH_NAMES_SHORT, QUARTERS } from '../../utils/warMapDate';

interface ObjectivesViewProps {
  year: number;
  yearData: WarMapYearData;
  onAddAnnualObjective: (text: string) => void;
  onToggleAnnualObjective: (objId: string) => void;
  onUpdateAnnualObjective: (objId: string, text: string) => void;
  onDeleteAnnualObjective: (objId: string) => void;
  onUpdateQuarterMeta: (quarter: QuarterKey, patch: { theme?: string; reflection?: string }) => void;
  onAddQuarterObjective: (quarter: QuarterKey, text: string) => void;
  onToggleQuarterObjective: (quarter: QuarterKey, objId: string) => void;
  onUpdateQuarterObjective: (quarter: QuarterKey, objId: string, text: string) => void;
  onDeleteQuarterObjective: (quarter: QuarterKey, objId: string) => void;
  onOpenMonth: (month1Based: number) => void;
}

export function ObjectivesView({
  year,
  yearData,
  onAddAnnualObjective,
  onToggleAnnualObjective,
  onUpdateAnnualObjective,
  onDeleteAnnualObjective,
  onUpdateQuarterMeta,
  onAddQuarterObjective,
  onToggleQuarterObjective,
  onUpdateQuarterObjective,
  onDeleteQuarterObjective,
  onOpenMonth,
}: ObjectivesViewProps) {
  const [annualDraft, setAnnualDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [quarterDrafts, setQuarterDrafts] = useState<Record<QuarterKey, string>>({
    Q1: '',
    Q2: '',
    Q3: '',
    Q4: '',
  });

  const handleAnnualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annualDraft.trim()) return;
    onAddAnnualObjective(annualDraft);
    setAnnualDraft('');
  };

  const handleQuarterSubmit = (e: React.FormEvent, q: QuarterKey) => {
    e.preventDefault();
    const text = quarterDrafts[q].trim();
    if (!text) return;
    onAddQuarterObjective(q, text);
    setQuarterDrafts((prev) => ({ ...prev, [q]: '' }));
  };

  return (
    <section className="glass-card wm-objectives-sheet apple-scroll" aria-label={`${year} Objectives and Quarterly Reviews`}>
      <div className="wm-annual-obj-band">
        <div className="wm-sheet-header">
          <div className="wm-sheet-title-group">
            <h2 className="wm-sheet-title tabular">{year} Annual Objectives</h2>
            <span className="wm-sheet-sub tabular">
              {yearData.annualObjectives.filter((o) => o.completed).length} of {yearData.annualObjectives.length} completed
            </span>
          </div>
          <form className="wm-quiet-add" style={{ minWidth: 270 }} onSubmit={handleAnnualSubmit}>
            <input
              placeholder="Add annual objective..."
              value={annualDraft}
              onChange={(e) => setAnnualDraft(e.target.value)}
            />
            <button type="submit" className="wm-icon-btn" aria-label="Add annual objective" disabled={!annualDraft.trim()}>
              <Plus size={14} />
            </button>
          </form>
        </div>

        <div className="wm-obj-grid-2">
          {yearData.annualObjectives.map((obj) => (
            <div key={obj.id} className={`wm-check-row ${obj.completed ? 'is-done' : ''}`}>
              <button
                type="button"
                className={`wm-circle-check ${obj.completed ? 'is-checked' : ''}`}
                aria-label={obj.completed ? 'Mark incomplete' : 'Mark complete'}
                onClick={() => onToggleAnnualObjective(obj.id)}
              >
                {obj.completed && <Check size={10} strokeWidth={3} />}
              </button>
              {editingId === obj.id ? (
                <input
                  className="wm-cell-input"
                  value={editDraft}
                  autoFocus
                  onChange={(e) => setEditDraft(e.target.value)}
                  onBlur={() => {
                    if (editDraft.trim()) onUpdateAnnualObjective(obj.id, editDraft);
                    setEditingId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (editDraft.trim()) onUpdateAnnualObjective(obj.id, editDraft);
                      setEditingId(null);
                    } else if (e.key === 'Escape') {
                      setEditingId(null);
                    }
                  }}
                />
              ) : (
                <span
                  className="wm-check-text"
                  onClick={() => {
                    setEditingId(obj.id);
                    setEditDraft(obj.text);
                  }}
                >
                  {obj.text}
                </span>
              )}
              <button
                type="button"
                className="wm-icon-btn is-danger wm-row-del"
                aria-label="Delete annual objective"
                onClick={() => onDeleteAnnualObjective(obj.id)}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="wm-quarters-obj-grid">
        {QUARTERS.map((q) => {
          const plan = yearData.quarters[q.key];
          return (
            <div key={q.key} className="wm-q-col">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span className="wm-quarter-code">{q.key}</span>
                <div className="wm-q-months">
                  {q.months.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="wm-q-month-chip"
                      title={`Open ${MONTH_NAMES_SHORT[m - 1]} calendar`}
                      onClick={() => onOpenMonth(m)}
                    >
                      {MONTH_NAMES_SHORT[m - 1]}
                    </button>
                  ))}
                </div>
              </div>

              <input
                className="wm-q-theme-input"
                placeholder={`${q.key} theme...`}
                value={plan.theme}
                aria-label={`${q.key} theme`}
                onChange={(e) => onUpdateQuarterMeta(q.key, { theme: e.target.value })}
              />

              <div className="wm-checklist">
                {plan.objectives.map((obj) => (
                  <div key={obj.id} className={`wm-check-row ${obj.completed ? 'is-done' : ''}`}>
                    <button
                      type="button"
                      className={`wm-circle-check ${obj.completed ? 'is-checked' : ''}`}
                      aria-label={obj.completed ? 'Mark incomplete' : 'Mark complete'}
                      onClick={() => onToggleQuarterObjective(q.key, obj.id)}
                    >
                      {obj.completed && <Check size={10} strokeWidth={3} />}
                    </button>
                    {editingId === obj.id ? (
                      <input
                        className="wm-cell-input"
                        value={editDraft}
                        autoFocus
                        onChange={(e) => setEditDraft(e.target.value)}
                        onBlur={() => {
                          if (editDraft.trim()) onUpdateQuarterObjective(q.key, obj.id, editDraft);
                          setEditingId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (editDraft.trim()) onUpdateQuarterObjective(q.key, obj.id, editDraft);
                            setEditingId(null);
                          } else if (e.key === 'Escape') {
                            setEditingId(null);
                          }
                        }}
                      />
                    ) : (
                      <span
                        className="wm-check-text"
                        onClick={() => {
                          setEditingId(obj.id);
                          setEditDraft(obj.text);
                        }}
                      >
                        {obj.text}
                      </span>
                    )}
                    <button
                      type="button"
                      className="wm-icon-btn is-danger wm-row-del"
                      aria-label="Delete objective"
                      onClick={() => onDeleteQuarterObjective(q.key, obj.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}

                <form className="wm-quiet-add" style={{ marginTop: 4 }} onSubmit={(e) => handleQuarterSubmit(e, q.key)}>
                  <input
                    placeholder={`Add ${q.key} objective...`}
                    value={quarterDrafts[q.key]}
                    onChange={(e) =>
                      setQuarterDrafts((prev) => ({ ...prev, [q.key]: e.target.value }))
                    }
                  />
                  <button
                    type="submit"
                    className="wm-icon-btn"
                    aria-label={`Add ${q.key} objective`}
                    disabled={!quarterDrafts[q.key].trim()}
                  >
                    <Plus size={13} />
                  </button>
                </form>
              </div>

              <div className="wm-reflection-box">
                <span className="wm-eyebrow">Reflection & Review</span>
                <textarea
                  className="wm-reflection-textarea"
                  placeholder={`What worked in ${q.key}? What should change?`}
                  value={plan.reflection}
                  onChange={(e) => onUpdateQuarterMeta(q.key, { reflection: e.target.value })}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
