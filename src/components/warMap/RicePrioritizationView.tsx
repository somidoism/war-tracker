import { useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Check, Trash2 } from 'lucide-react';
import type { RiceProject } from '../../types/warMap';
import { calculateRiceScore } from '../../utils/warMapDate';

interface RicePrioritizationViewProps {
  year: number;
  projects: RiceProject[];
  toast: { ok: boolean; message: string } | null;
  onUpdateProject: (projectId: string, patch: Partial<Omit<RiceProject, 'id'>>) => void;
  onDeleteProject: (projectId: string) => void;
  onMoveProject: (projectId: string, delta: -1 | 1) => void;
  onAssignToMap: (projectId: string) => void;
}

export function RicePrioritizationView({
  year,
  projects,
  toast,
  onUpdateProject,
  onDeleteProject,
  onMoveProject,
  onAssignToMap,
}: RicePrioritizationViewProps) {
  const [recentlyMappedId, setRecentlyMappedId] = useState<string | null>(null);

  const handleAssign = (projectId: string) => {
    onAssignToMap(projectId);
    setRecentlyMappedId(projectId);
    window.setTimeout(() => {
      setRecentlyMappedId((curr) => (curr === projectId ? null : curr));
    }, 2000);
  };

  return (
    <section className="glass-card wm-rice-sheet" aria-label={`RICE Project Prioritization for ${year}`}>
      <div className="wm-sheet-header">
        <div className="wm-sheet-title-group">
          <h2 className="wm-sheet-title">RICE Project Prioritization</h2>
          {toast ? (
            <span className={`wm-rice-toast ${toast.ok ? '' : 'is-error'}`}>
              {toast.message}
            </span>
          ) : (
            <span className="wm-sheet-sub tabular">
              {projects.length} {projects.length === 1 ? 'project' : 'projects'}
            </span>
          )}
        </div>
        <span className="wm-sheet-hint tabular">(Reach × Impact × Confidence%) / Effort</span>
      </div>

      <div className="wm-rice-table-wrap apple-scroll">
        <table className="wm-rice-table">
          <thead>
            <tr>
              <th style={{ width: 64 }}>#</th>
              <th>Project</th>
              <th style={{ width: 88, textAlign: 'right' }}>Reach</th>
              <th style={{ width: 88, textAlign: 'right' }}>Impact</th>
              <th style={{ width: 88, textAlign: 'right' }}>Conf %</th>
              <th style={{ width: 88, textAlign: 'right' }}>Effort</th>
              <th style={{ width: 92, textAlign: 'center' }}>Score</th>
              <th style={{ width: 136 }}>Start</th>
              <th style={{ width: 136 }}>Finish</th>
              <th style={{ width: 136 }}>Map</th>
            </tr>
          </thead>
          <tbody>
            {projects.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: 36, color: 'var(--text-secondary)' }}>
                  No projects yet. Click <strong>+ Add Project</strong> above to prioritize your roadmap.
                </td>
              </tr>
            ) : (
              projects.map((p, idx) => {
                const score = calculateRiceScore(p.reach, p.impact, p.confidence, p.effort);
                const isMappedFeedback = recentlyMappedId === p.id;
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="wm-rice-rank tabular">
                        <span>{p.priorityOrder}</span>
                        <div className="wm-rank-arrows">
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          className="wm-color-dot-wrap"
                          style={{ backgroundColor: p.color }}
                          title="Change project color"
                        >
                          <input
                            type="color"
                            value={p.color}
                            aria-label={`${p.name} color`}
                            onChange={(e) => onUpdateProject(p.id, { color: e.target.value })}
                          />
                        </span>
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className={`wm-map-chip ${isMappedFeedback ? 'is-mapped' : ''}`}
                          onClick={() => handleAssign(p.id)}
                        >
                          {isMappedFeedback ? (
                            <>
                              <Check size={12} strokeWidth={2.6} />
                              <span>Mapped</span>
                            </>
                          ) : (
                            <>
                              <span>Map</span>
                              <ArrowRight size={11} />
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="wm-icon-btn is-danger wm-rice-del"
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
