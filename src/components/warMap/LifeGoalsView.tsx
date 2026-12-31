import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Briefcase,
  Check,
  GraduationCap,
  Handshake,
  Heart,
  HeartPulse,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { GoalTimeframe, LifeGoalDomain, ObjectiveItem } from '../../types/warMap';

interface DomainConfig {
  id: LifeGoalDomain;
  label: string;
  shortDesc: string;
  color: string;
  icon: ReactNode;
}

const DOMAINS: readonly DomainConfig[] = [
  {
    id: 'health',
    label: 'Health & Body',
    shortDesc: 'Fitness, energy, physique & sleep',
    color: '#28a745',
    icon: <HeartPulse size={14} />,
  },
  {
    id: 'spirituality',
    label: 'Spirituality',
    shortDesc: 'Mindfulness, values & inner calm',
    color: '#8b5cf6',
    icon: <Sparkles size={14} />,
  },
  {
    id: 'education',
    label: 'Education',
    shortDesc: 'Skills, books, courses & mastery',
    color: '#0a84ff',
    icon: <GraduationCap size={14} />,
  },
  {
    id: 'relationships_personal',
    label: 'Relationships (Personal)',
    shortDesc: 'Family, friends & close circle',
    color: '#ec4899',
    icon: <Heart size={14} />,
  },
  {
    id: 'relationships_business',
    label: 'Relationships (Pure Business)',
    shortDesc: 'Mentors, partners, network & clients',
    color: '#06b6d4',
    icon: <Handshake size={14} />,
  },
  {
    id: 'business',
    label: 'Business',
    shortDesc: 'Revenue, products, systems & leverage',
    color: '#f59e0b',
    icon: <Briefcase size={14} />,
  },
];

const TIMEFRAMES: readonly { key: GoalTimeframe; label: string; short: string }[] = [
  { key: '1m', label: '1 Month', short: '1M' },
  { key: '1q', label: '1 Quarter', short: '1Q' },
  { key: '6m', label: '6 Months', short: '6M' },
  { key: '1y', label: '1 Year', short: '1Y' },
  { key: '2y', label: '2 Years', short: '2Y' },
  { key: '5y', label: '5 Years', short: '5Y' },
];

type PartialLifeGoals = Partial<
  Record<LifeGoalDomain, Partial<Record<GoalTimeframe, ObjectiveItem[]>>>
>;

interface LifeGoalsViewProps {
  lifeGoals: PartialLifeGoals;
  onAddGoal: (domain: LifeGoalDomain, timeframe: GoalTimeframe, text: string) => void;
  onToggleGoal: (domain: LifeGoalDomain, timeframe: GoalTimeframe, goalId: string) => void;
  onUpdateGoal: (
    domain: LifeGoalDomain,
    timeframe: GoalTimeframe,
    goalId: string,
    text: string
  ) => void;
  onDeleteGoal: (domain: LifeGoalDomain, timeframe: GoalTimeframe, goalId: string) => void;
}

export function LifeGoalsView({
  lifeGoals,
  onAddGoal,
  onToggleGoal,
  onUpdateGoal,
  onDeleteGoal,
}: LifeGoalsViewProps) {
  const [selectedDomain, setSelectedDomain] = useState<LifeGoalDomain>('health');
  const [focusedTimeframe, setFocusedTimeframe] = useState<GoalTimeframe | 'all'>('all');
  const [drafts, setDrafts] = useState<Record<GoalTimeframe, string>>({
    '1m': '',
    '1q': '',
    '6m': '',
    '1y': '',
    '2y': '',
    '5y': '',
  });
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const domainCounts = useMemo(() => {
    const counts: Record<LifeGoalDomain, { total: number; done: number }> = {
      health: { total: 0, done: 0 },
      spirituality: { total: 0, done: 0 },
      education: { total: 0, done: 0 },
      relationships_personal: { total: 0, done: 0 },
      relationships_business: { total: 0, done: 0 },
      business: { total: 0, done: 0 },
    };
    for (const d of DOMAINS) {
      const tfMap = lifeGoals[d.id];
      if (!tfMap) continue;
      for (const tf of TIMEFRAMES) {
        const list = tfMap[tf.key] ?? [];
        counts[d.id].total += list.length;
        counts[d.id].done += list.filter((g) => g.completed).length;
      }
    }
    return counts;
  }, [lifeGoals]);

  const overallStats = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const c of Object.values(domainCounts)) {
      total += c.total;
      done += c.done;
    }
    return { total, done };
  }, [domainCounts]);

  const activeDomainCfg = DOMAINS.find((d) => d.id === selectedDomain) ?? DOMAINS[0];
  const activeDomainStats = domainCounts[selectedDomain];
  const visibleTimeframes =
    focusedTimeframe === 'all'
      ? TIMEFRAMES
      : TIMEFRAMES.filter((tf) => tf.key === focusedTimeframe);

  const handleAddSubmit = (e: React.FormEvent, tf: GoalTimeframe) => {
    e.preventDefault();
    const val = drafts[tf].trim();
    if (!val) return;
    onAddGoal(selectedDomain, tf, val);
    setDrafts((prev) => ({ ...prev, [tf]: '' }));
  };

  return (
    <section className="glass-card wm-goals-shell" aria-label="Life Goals Matrix">
      {/* Left Rail: 6 Life Domains */}
      <aside className="wm-goals-rail apple-scroll" aria-label="Life domains">
        <div className="wm-goals-rail-head">
          <h2 className="wm-review-rail-title">Goals</h2>
          <div className="wm-review-rail-sub tabular">
            {overallStats.done} of {overallStats.total} achieved
          </div>
        </div>

        <div className="wm-domain-list">
          {DOMAINS.map((domain) => {
            const isSelected = domain.id === selectedDomain;
            const stats = domainCounts[domain.id];
            const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
            return (
              <button
                key={domain.id}
                type="button"
                className={`wm-domain-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => {
                  setSelectedDomain(domain.id);
                  setEditingGoalId(null);
                }}
              >
                <div className="wm-domain-card-top">
                  <span
                    className="wm-domain-icon"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${domain.color} 15%, transparent)`,
                      color: domain.color,
                    }}
                  >
                    {domain.icon}
                  </span>
                  <div className="wm-domain-meta">
                    <span className="wm-domain-name">{domain.label}</span>
                    <span className="wm-domain-desc">{domain.shortDesc}</span>
                  </div>
                  <span className="wm-domain-count tabular">
                    {stats.total > 0 ? `${stats.done}/${stats.total}` : '0'}
                  </span>
                </div>
                {stats.total > 0 && (
                  <div className="wm-domain-bar" aria-hidden="true">
                    <span
                      className="wm-domain-bar-fill"
                      style={{ width: `${pct}%`, backgroundColor: domain.color }}
                    />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Canvas: Selected Domain × 6 Time Horizons */}
      <div className="wm-goals-canvas apple-scroll">
        <div key={selectedDomain} className="wm-goals-canvas-inner">
          <div className="wm-goals-header">
            <div className="wm-goals-title-group">
              <span
                className="wm-goals-title-badge"
                style={{
                  backgroundColor: `color-mix(in srgb, ${activeDomainCfg.color} 16%, transparent)`,
                  color: activeDomainCfg.color,
                }}
              >
                {activeDomainCfg.icon}
              </span>
              <div>
                <h2 className="wm-goals-heading">{activeDomainCfg.label}</h2>
                <div className="wm-goals-sub tabular">
                  {activeDomainCfg.shortDesc}
                  {activeDomainStats.total > 0 && (
                    <> · {activeDomainStats.done}/{activeDomainStats.total} achieved</>
                  )}
                </div>
              </div>
            </div>

            <div className="wm-horizon-filter" role="tablist" aria-label="Filter timeframe">
              <button
                type="button"
                role="tab"
                aria-selected={focusedTimeframe === 'all'}
                className={`wm-horizon-pill ${focusedTimeframe === 'all' ? 'is-active' : ''}`}
                onClick={() => setFocusedTimeframe('all')}
              >
                All
              </button>
              {TIMEFRAMES.map((tf) => {
                const count = (lifeGoals[selectedDomain]?.[tf.key] ?? []).length;
                return (
                  <button
                    key={tf.key}
                    type="button"
                    role="tab"
                    aria-selected={focusedTimeframe === tf.key}
                    className={`wm-horizon-pill tabular ${
                      focusedTimeframe === tf.key ? 'is-active' : ''
                    }`}
                    onClick={() => setFocusedTimeframe(tf.key)}
                  >
                    <span>{tf.short}</span>
                    {count > 0 && <span className="wm-horizon-dot" style={{ backgroundColor: activeDomainCfg.color }} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`wm-horizons-grid ${focusedTimeframe !== 'all' ? 'is-single' : ''}`}
          >
            {visibleTimeframes.map((tf) => {
              const items = lifeGoals[selectedDomain]?.[tf.key] ?? [];
              const doneCount = items.filter((g) => g.completed).length;

              return (
                <div key={tf.key} className="wm-horizon-card">
                  <div className="wm-horizon-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <span
                        className="wm-prompt-dot"
                        style={{ backgroundColor: activeDomainCfg.color }}
                      />
                      <h3 className="wm-horizon-title">{tf.label}</h3>
                    </div>
                    <span className="wm-horizon-count tabular">
                      {items.length > 0 ? `${doneCount}/${items.length}` : '—'}
                    </span>
                  </div>

                  <div className="wm-horizon-list apple-scroll">
                    {items.length === 0 ? (
                      <div className="wm-horizon-empty">
                        Set your {tf.label.toLowerCase()} target…
                      </div>
                    ) : (
                      items.map((goal) => (
                        <div
                          key={goal.id}
                          className={`wm-check-row ${goal.completed ? 'is-done' : ''}`}
                        >
                          <button
                            type="button"
                            className={`wm-circle-check ${goal.completed ? 'is-checked' : ''}`}
                            aria-label={goal.completed ? 'Mark incomplete' : 'Mark achieved'}
                            onClick={() => onToggleGoal(selectedDomain, tf.key, goal.id)}
                          >
                            {goal.completed && <Check size={10} strokeWidth={3} />}
                          </button>

                          {editingGoalId === goal.id ? (
                            <input
                              className="wm-cell-input"
                              value={editDraft}
                              autoFocus
                              onChange={(e) => setEditDraft(e.target.value)}
                              onBlur={() => {
                                if (editDraft.trim()) {
                                  onUpdateGoal(selectedDomain, tf.key, goal.id, editDraft);
                                }
                                setEditingGoalId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  if (editDraft.trim()) {
                                    onUpdateGoal(selectedDomain, tf.key, goal.id, editDraft);
                                  }
                                  setEditingGoalId(null);
                                } else if (e.key === 'Escape') {
                                  setEditingGoalId(null);
                                }
                              }}
                            />
                          ) : (
                            <span
                              className="wm-check-text"
                              title="Click to edit goal"
                              onClick={() => {
                                setEditingGoalId(goal.id);
                                setEditDraft(goal.text);
                              }}
                            >
                              {goal.text}
                            </span>
                          )}

                          <button
                            type="button"
                            className="wm-icon-btn is-danger wm-row-del"
                            aria-label="Delete goal"
                            onClick={() => onDeleteGoal(selectedDomain, tf.key, goal.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <form
                    className="wm-quiet-add"
                    onSubmit={(e) => handleAddSubmit(e, tf.key)}
                  >
                    <input
                      placeholder={`Add ${tf.label.toLowerCase()} goal…`}
                      value={drafts[tf.key]}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [tf.key]: e.target.value }))
                      }
                    />
                    <button
                      type="submit"
                      className="wm-icon-btn"
                      aria-label={`Add ${tf.label} goal`}
                      disabled={!drafts[tf.key].trim()}
                    >
                      <Plus size={14} />
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
