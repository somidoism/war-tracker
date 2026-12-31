import { useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, CalendarPlus, Plus, Trash2 } from 'lucide-react';
import type { RiceProject } from '../../types/warMap';
import { calculateRiceScore } from '../../utils/warMapDate';

interface RicePrioritizationViewProps {
  year: number;
  projects: RiceProject[];
  onAddProject: () => void;
  onUpdateProject: (projectId: string, patch: Partial<Omit<RiceProject, 'id'>>) => void;
  onDeleteProject: (projectId: string) => void;
  onSortByScore: (direction: 'desc' | 'asc') => void;
  onMoveProject: (projectId: string, delta: -1 | 1) => void;
  onAssignToMap: (projectId: string) => { ok: boolean; message: string };
}

export function RicePrioritizationView({
  year,
  projects,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
  onSortByScore,
  onMoveProject,
  onAssignToMap,
}: RicePrioritizationViewProps) {
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [toast, setToast] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSort = () => {
    onSortByScore(sortDir);
    setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
  };

  const handleAssign = (projectId: string) => {
    const res = onAssignToMap(projectId);
    setToast(res);
    window.setTimeout(() => {
      setToast((curr) => (curr === res ? null : curr));
    }, 3200);
  };

  return (
    <section className="glass-card wm-rice-card" aria-label={`RICE Project Prioritization for ${year}`}>
      <div className="wm-rice-head">
        <div>
          <h2 className="wm-rice-title">RICE Project Prioritization</h2>
          <div className="wm-rice-sub">
            Formula: <span className="tabular">RICE = (Reach × Impact × Confidence%) / Effort</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
          {toast && (
            <span className={`wm-rice-toast ${toast.ok ? '' : 'is-error'}`}>
              {toast.message}
            </span>
          )}
          <button type="button" className="wm-btn" onClick={handleSort}>
            <ArrowUpDown size={12} />
            <span>Sort by RICE {sortDir === 'desc' ? '↓' : '↑'}</span>
          </button>
          <button type="button" className="wm-btn is-primary" onClick={onAddProject}>
            <Plus size={13} />
            <span>Add Project</span>
          </button>
        </div>
      </div>

      <div className="wm-rice-table-wrap apple-scroll">
        <table className="wm-rice-table">
          <thead>
            <tr>
              <th style={{ width: 68 }}>#</th>
              <th>Project Name</th>
              <th style={{ width: 84, textAlign: 'right' }}>Reach</th>
              <th style={{ width: 84, textAlign: 'right' }}>Impact</th>
              <th style={{ width: 84, textAlign: 'right' }}>Conf %</th>
              <th style={{ width: 84, textAlign: 'right' }}>Effort</th>
              <th style={{ width: 84, textAlign: 'center' }}>RICE</th>
              <th style={{ width: 136 }}>Start Date</th>
              <th style={{ width: 136 }}>Finish Date</th>
              <th style={{ width: 158 }}>Annual Map</th>
            </tr>
          </thead>
          <tbody>
            {projects.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: 28, color: 'var(--text-secondary)' }}>
                  No projects yet. Click <strong>+ Add Project</strong> to score and prioritize your roadmap.
                </td>
              </tr>
            ) : (
              projects.map((p, idx) => {
                const score = calculateRiceScore(p.reach, p.impact, p.confidence, p.effort);
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="wm-rice-rank tabular">
                        <span>{p.priorityOrder}</span>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <button
                            type="button"
                            className="wm-icon-btn"
                            style={{ width: 16, height: 12 }}
                            disabled={idx === 0}
                            aria-label="Move up"
                            onClick={() => onMoveProject(p.id, -1)}
                          >
                            <ArrowUp size={10} />
                          </button>
                          <button
                            type="button"
                            className="wm-icon-btn"
                            style={{ width: 16, height: 12 }}
                            disabled={idx === projects.length - 1}
                            aria-label="Move down"
                            onClick={() => onMoveProject(p.id, 1)}
                          >
                            <ArrowDown size={10} />
                          </button>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <input
                          type="color"
                          className="wm-color-input"
                          value={p.color}
                          title="Project color on Annual War Map"
                          aria-label={`${p.name} color`}
                          onChange={(e) => onUpdateProject(p.id, { color: e.target.value })}
                        />
                        <input
                          className="wm-rice-input"
                          style={{ fontWeight: 600 }}
                          value={p.name}
                          aria-label="Project name"
                          onChange={(e) => onUpdateProject(p.id, { name: e.target.value })}
                        />
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <input
                        type="number"
                        className="wm-rice-input is-num"
                        value={p.reach}
                        aria-label="Reach"
                        onChange={(e) => onUpdateProject(p.id, { reach: Number(e.target.value) || 0 })}
                      />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <input
                        type="number"
                        step="0.25"
                        className="wm-rice-input is-num"
                        value={p.impact}
                        aria-label="Impact"
                        onChange={(e) => onUpdateProject(p.id, { impact: Number(e.target.value) || 0 })}
                      />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        className="wm-rice-input is-num"
                        value={p.confidence}
                        aria-label="Confidence percentage"
                        onChange={(e) =>
                          onUpdateProject(p.id, {
                            confidence: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                          })
                        }
                      />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        className="wm-rice-input is-num"
                        value={p.effort}
                        aria-label="Effort"
                        onChange={(e) => onUpdateProject(p.id, { effort: Number(e.target.value) || 0 })}
                      />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="wm-rice-score tabular">{score.toFixed(1)}</span>
                    </td>
                    <td>
                      <input
                        type="date"
                        className="wm-rice-input is-date"
                        value={p.startDate}
                        aria-label="Start date"
                        onChange={(e) => onUpdateProject(p.id, { startDate: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        className="wm-rice-input is-date"
                        value={p.finishDate}
                        aria-label="Finish date"
                        onChange={(e) => onUpdateProject(p.id, { finishDate: e.target.value })}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <button
                          type="button"
                          className="wm-btn"
                          style={{ height: 26, padding: '0 9px', fontSize: '0.68rem' }}
                          onClick={() => handleAssign(p.id)}
                        >
                          <CalendarPlus size={11} />
                          <span>Assign to Map</span>
                        </button>
                        <button
                          type="button"
                          className="wm-icon-btn is-danger"
                          aria-label={`Delete ${p.name}`}
                          onClick={() => onDeleteProject(p.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
