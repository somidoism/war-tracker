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
    <>
      <section className="glass-card wm-annual-obj-card" aria-label={`${year} Annual Objectives`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 className="wm-rice-title">{year} Annual Objectives</h2>
            <span className="wm-rice-sub">
              {yearData.annualObjectives.filter((o) => o.completed).length} of {yearData.annualObjectives.length} completed
            </span>
          </div>
          <form className="wm-inline-form" style={{ minWidth: 280 }} onSubmit={handleAnnualSubmit}>
            <input
              className="wm-inline-input"
              placeholder="Add annual objective..."
              value={annualDraft}
              onChange={(e) => setAnnualDraft(e.target.value)}
            />
            <button type="submit" className="wm-btn is-primary" disabled={!annualDraft.trim()}>
              <Plus size={13} />
              <span>Add</span>
            </button>
          </form>
        </div>

        <div className="wm-obj-grid-2">
          {yearData.annualObjectives.map((obj) => (
            <div key={obj.id} className={`wm-obj-item ${obj.completed ? 'is-done' : ''}`}>
              <button
                type="button"
                className={`wm-check ${obj.completed ? 'is-checked' : ''}`}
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
                  className="wm-obj-text"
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
                className="wm-icon-btn is-danger"
                aria-label="Delete annual objective"
                onClick={() => onDeleteAnnualObjective(obj.id)}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </section>

      <div className="wm-quarters-obj-grid" aria-label="Quarterly Objectives and Reflections">
        {QUARTERS.map((q) => {
          const plan = yearData.quarters[q.key];
          return (
            <section key={q.key} className="glass-card wm-q-obj-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span className="wm-quarter-code">{q.key} · {q.rangeLabel}</span>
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
                placeholder={`${q.key} focus theme...`}
                value={plan.theme}
                aria-label={`${q.key} theme`}
                onChange={(e) => onUpdateQuarterMeta(q.key, { theme: e.target.value })}
              />

              <div className="wm-obj-list">
                <span className="wm-section-label">Objectives</span>
                {plan.objectives.map((obj) => (
                  <div key={obj.id} className={`wm-obj-item ${obj.completed ? 'is-done' : ''}`}>
                    <button
                      type="button"
                      className={`wm-check ${obj.completed ? 'is-checked' : ''}`}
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
                        className="wm-obj-text"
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
                      className="wm-icon-btn is-danger"
                      aria-label="Delete objective"
                      onClick={() => onDeleteQuarterObjective(q.key, obj.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
                <form className="wm-inline-form" onSubmit={(e) => handleQuarterSubmit(e, q.key)}>
                  <input
                    className="wm-inline-input"
                    placeholder={`Add ${q.key} objective...`}
                    value={quarterDrafts[q.key]}
                    onChange={(e) =>
                      setQuarterDrafts((prev) => ({ ...prev, [q.key]: e.target.value }))
                    }
                  />
                  <button
                    type="submit"
                    className="wm-btn"
                    style={{ height: 30, padding: '0 9px' }}
                    disabled={!quarterDrafts[q.key].trim()}
                  >
                    <Plus size={12} />
                  </button>
                </form>
              </div>

              <div className="wm-reflection-box">
                <span className="wm-section-label">Reflection & Review</span>
                <textarea
                  className="wm-reflection-textarea"
                  placeholder={`What worked in ${q.key}? What should change?`}
                  value={plan.reflection}
                  onChange={(e) => onUpdateQuarterMeta(q.key, { reflection: e.target.value })}
                />
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
