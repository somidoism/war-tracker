import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import type { Task } from '../../types/tracker';
import type { WeeklyReview } from '../../types/warMap';
import { formatMinutesCompact } from '../../utils/date';
import {
  MONTH_NAMES_SHORT,
  expandDateRange,
  formatDateKey,
  getMondayWeekdayIndex,
  parseDateKey,
} from '../../utils/warMapDate';

interface WeeklyReviewViewProps {
  year: number;
  todayKey: string;
  allReviews: Record<string, WeeklyReview>;
  trackerTasksByDate: Record<string, Task[]>;
  focusMinutesByDate: Record<string, number>;
  onUpdateReview: (
    targetYear: number,
    weekStartKey: string,
    patch: Partial<Pick<WeeklyReview, 'movedNeedle' | 'wastedTime' | 'topPriorities'>>
  ) => void;
  onLogReview: (targetYear: number, weekStartKey: string) => void;
  onDeleteReview: (targetYear: number, weekStartKey: string) => void;
}

function getMondayKey(dateKey: string): string {
  const p = parseDateKey(dateKey);
  if (!p) return '2026-12-28';
  const offset = getMondayWeekdayIndex(p.year, p.month, p.day);
  const dt = new Date(Date.UTC(p.year, p.month - 1, p.day - offset));
  return formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const p = parseDateKey(dateKey);
  if (!p) return dateKey;
  const dt = new Date(Date.UTC(p.year, p.month - 1, p.day + deltaDays));
  return formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function getWeekOwnerYear(mondayKey: string): number {
  const sundayKey = shiftDateKey(mondayKey, 6);
  return Number(sundayKey.slice(0, 4)) || 2027;
}

function getIsoWeekNumber(mondayKey: string): number {
  const p = parseDateKey(mondayKey);
  if (!p) return 1;
  const dt = new Date(Date.UTC(p.year, p.month - 1, p.day + 3)); // Thursday determines ISO week year
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 4));
  const diffDays = Math.round((dt.getTime() - yearStart.getTime()) / 86_400_000);
  return Math.max(1, Math.floor((diffDays + ((yearStart.getUTCDay() + 6) % 7)) / 7) + 1);
}

function formatWeekRange(mondayKey: string, includeYear = false): string {
  const sundayKey = shiftDateKey(mondayKey, 6);
  const a = parseDateKey(mondayKey);
  const b = parseDateKey(sundayKey);
  if (!a || !b) return mondayKey;
  const yrSuffix = includeYear ? `, ${b.year}` : '';
  if (a.month === b.month) {
    return `${MONTH_NAMES_SHORT[a.month - 1]} ${a.day} – ${b.day}${yrSuffix}`;
  }
  return `${MONTH_NAMES_SHORT[a.month - 1]} ${a.day} – ${MONTH_NAMES_SHORT[b.month - 1]} ${b.day}${yrSuffix}`;
}

function getReviewPreview(r: WeeklyReview): string {
  const first = r.movedNeedle.trim() || r.topPriorities.trim() || r.wastedTime.trim();
  if (!first) return 'Empty draft';
  const singleLine = first.split('\n')[0].trim();
  return singleLine.length > 64 ? `${singleLine.slice(0, 64)}…` : singleLine;
}

export function WeeklyReviewView({
  year,
  todayKey,
  allReviews,
  trackerTasksByDate,
  focusMinutesByDate,
  onUpdateReview,
  onLogReview,
  onDeleteReview,
}: WeeklyReviewViewProps) {
  const currentWeekKey = useMemo(() => getMondayKey(todayKey), [todayKey]);
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(() => {
    const todayYear = Number(todayKey.slice(0, 4));
    return year === todayYear ? getMondayKey(todayKey) : getMondayKey(`${year}-01-04`);
  });
  const [justLoggedLabel, setJustLoggedLabel] = useState<string | null>(null);

  const activeReview: WeeklyReview = allReviews[selectedWeekKey] ?? {
    weekStartKey: selectedWeekKey,
    movedNeedle: '',
    wastedTime: '',
    topPriorities: '',
    updatedAt: 0,
  };

  const hasContent = Boolean(
    activeReview.movedNeedle.trim() ||
      activeReview.wastedTime.trim() ||
      activeReview.topPriorities.trim()
  );

  const weekStats = useMemo(() => {
    const sundayKey = shiftDateKey(selectedWeekKey, 6);
    const days = expandDateRange(selectedWeekKey, sundayKey);
    let completed = 0;
    let peakDays = 0;
    let focusMinutes = 0;
    for (const dk of days) {
      const done = (trackerTasksByDate[dk] ?? []).filter((t) => t.completed).length;
      completed += done;
      if (done >= 5) peakDays += 1;
      focusMinutes += focusMinutesByDate[dk] ?? 0;
    }
    return { completed, peakDays, focusMinutes };
  }, [selectedWeekKey, trackerTasksByDate, focusMinutesByDate]);

  // All past logs & drafts sorted newest first for instant 1-click access
  const archiveItems = useMemo(() => {
    return Object.values(allReviews)
      .filter(
        (r) =>
          r.logged ||
          r.movedNeedle.trim() ||
          r.wastedTime.trim() ||
          r.topPriorities.trim()
      )
      .sort((a, b) => b.weekStartKey.localeCompare(a.weekStartKey));
  }, [allReviews]);

  const loggedCount = useMemo(
    () => archiveItems.filter((r) => r.logged).length,
    [archiveItems]
  );

  const ownerYear = getWeekOwnerYear(selectedWeekKey);
  const weekNum = getIsoWeekNumber(selectedWeekKey);
  const isCurrentWeek = selectedWeekKey === currentWeekKey;

  const handleLogAndAdvance = () => {
    if (!hasContent) return;
    const completedLabel = formatWeekRange(selectedWeekKey);
    onLogReview(ownerYear, selectedWeekKey);
    setJustLoggedLabel(`Logged ${completedLabel} · Moved to next week`);
    setSelectedWeekKey((k) => shiftDateKey(k, 7));
    window.setTimeout(() => {
      setJustLoggedLabel((curr) =>
        curr === `Logged ${completedLabel} · Moved to next week` ? null : curr
      );
    }, 3400);
  };

  return (
    <section className="glass-card wm-review-shell" aria-label="Weekly Review">
      {/* Left Rail: Accessible Past Logs Archive */}
      <aside className="wm-review-rail apple-scroll" aria-label="Past weekly reviews">
        <div className="wm-review-rail-head">
          <div>
            <h2 className="wm-review-rail-title">Reviews</h2>
            <div className="wm-review-rail-sub tabular">
              {loggedCount} {loggedCount === 1 ? 'week' : 'weeks'} logged
            </div>
          </div>
          {!isCurrentWeek && (
            <button
              type="button"
              className="wm-pill-btn is-compact"
              onClick={() => setSelectedWeekKey(currentWeekKey)}
            >
              This Week
            </button>
          )}
        </div>

        <div className="wm-review-list">
          {archiveItems.length === 0 ? (
            <div className="wm-review-empty">
              <div className="wm-review-empty-icon">
                <BookMarked size={16} />
              </div>
              <div className="wm-review-empty-title">No past reviews yet</div>
              <div className="wm-review-empty-sub">
                Write your reflection on the right and click <strong>Log Review</strong> to archive it here.
              </div>
            </div>
          ) : (
            archiveItems.map((item) => {
              const isSelected = item.weekStartKey === selectedWeekKey;
              const isCur = item.weekStartKey === currentWeekKey;
              const wkNum = getIsoWeekNumber(item.weekStartKey);
              return (
                <button
                  key={item.weekStartKey}
                  type="button"
                  className={`wm-archive-card ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setSelectedWeekKey(item.weekStartKey)}
                >
                  <div className="wm-archive-card-top">
                    <span className="wm-archive-dates tabular">
                      {formatWeekRange(item.weekStartKey)}
                    </span>
                    <span
                      className={`wm-archive-badge ${
                        item.logged ? 'is-logged' : isCur ? 'is-current' : ''
                      }`}
                    >
                      {item.logged ? (
                        <>
                          <Check size={9} strokeWidth={3} />
                          <span>Logged</span>
                        </>
                      ) : isCur ? (
                        'Current'
                      ) : (
                        `W${wkNum}`
                      )}
                    </span>
                  </div>
                  <div className="wm-archive-preview">{getReviewPreview(item)}</div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Workspace: Serene Apple Editorial Reflection Canvas */}
      <div className="wm-review-canvas apple-scroll">
        <div key={selectedWeekKey} className="wm-review-canvas-inner">
          <div className="wm-review-header">
            <div className="wm-review-title-col">
              <div className="wm-review-kicker tabular">
                <span>Week {weekNum}</span>
                {isCurrentWeek && <span className="wm-review-dot-pill">This Week</span>}
                {activeReview.logged && (
                  <span className="wm-review-logged-pill">
                    <CheckCircle2 size={11} />
                    <span>Logged</span>
                  </span>
                )}
              </div>
              <div className="wm-review-title-row">
                <h2 className="wm-review-heading tabular">
                  {formatWeekRange(selectedWeekKey, true)}
                </h2>
                <div className="wm-review-stepper">
                  <button
                    type="button"
                    className="wm-icon-btn"
                    aria-label="Previous week"
                    title="Previous week"
                    onClick={() => setSelectedWeekKey((k) => shiftDateKey(k, -7))}
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    className="wm-icon-btn"
                    aria-label="Next week"
                    title="Next week"
                    onClick={() => setSelectedWeekKey((k) => shiftDateKey(k, 7))}
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </div>

            <div className="wm-review-metrics tabular" aria-label="Week performance summary">
              <div className="wm-review-metric">
                <span className="wm-review-metric-val">{weekStats.completed}</span>
                <span className="wm-review-metric-lbl">Done</span>
              </div>
              <span className="wm-review-metric-div" aria-hidden="true" />
              <div className="wm-review-metric">
                <span className={`wm-review-metric-val ${weekStats.peakDays > 0 ? 'is-peak' : ''}`}>
                  {weekStats.peakDays}
                </span>
                <span className="wm-review-metric-lbl">Peak</span>
              </div>
              <span className="wm-review-metric-div" aria-hidden="true" />
              <div className="wm-review-metric">
                <span className="wm-review-metric-val">
                  {formatMinutesCompact(weekStats.focusMinutes)}
                </span>
                <span className="wm-review-metric-lbl">Focus</span>
              </div>
            </div>
          </div>

          <div className="wm-review-prompts">
            <div className="wm-prompt-block">
              <label htmlFor="wr-needle" className="wm-prompt-label">
                <span className="wm-prompt-dot" style={{ backgroundColor: '#28a745' }} />
                <span>Wins</span>
                <span className="wm-prompt-hint">What moved the needle?</span>
              </label>
              <textarea
                id="wr-needle"
                className="wm-prompt-textarea apple-scroll"
                rows={3}
                placeholder="Write the 2–3 things that actually mattered this week..."
                value={activeReview.movedNeedle}
                onChange={(e) =>
                  onUpdateReview(ownerYear, selectedWeekKey, { movedNeedle: e.target.value })
                }
              />
            </div>

            <div className="wm-prompt-block">
              <label htmlFor="wr-waste" className="wm-prompt-label">
                <span className="wm-prompt-dot" style={{ backgroundColor: '#f59e0b' }} />
                <span>Friction</span>
                <span className="wm-prompt-hint">What wasted time?</span>
              </label>
              <textarea
                id="wr-waste"
                className="wm-prompt-textarea apple-scroll"
                rows={3}
                placeholder="Anything to cut, simplify, or stop doing next week..."
                value={activeReview.wastedTime}
                onChange={(e) =>
                  onUpdateReview(ownerYear, selectedWeekKey, { wastedTime: e.target.value })
                }
              />
            </div>

            <div className="wm-prompt-block">
              <label htmlFor="wr-next" className="wm-prompt-label">
                <span className="wm-prompt-dot" style={{ backgroundColor: '#0a84ff' }} />
                <span>Next Week</span>
                <span className="wm-prompt-hint">Top 3 priorities</span>
              </label>
              <textarea
                id="wr-next"
                className="wm-prompt-textarea apple-scroll"
                rows={3}
                placeholder={"1. \n2. \n3. "}
                value={activeReview.topPriorities}
                onChange={(e) =>
                  onUpdateReview(ownerYear, selectedWeekKey, { topPriorities: e.target.value })
                }
              />
            </div>
          </div>

          <div className="wm-review-footer">
            <div className="wm-review-footer-left">
              {justLoggedLabel ? (
                <span className="wm-review-toast">
                  <CheckCircle2 size={13} />
                  <span>{justLoggedLabel}</span>
                </span>
              ) : (
                <span className="wm-review-autosave">
                  <Calendar size={12} />
                  <span>
                    {activeReview.logged
                      ? 'Saved in your archive'
                      : hasContent
                        ? 'Draft auto-saved'
                        : 'Ready when you are'}
                  </span>
                </span>
              )}
            </div>

            <div className="wm-review-footer-right">
              {(activeReview.logged || hasContent) && (
                <button
                  type="button"
                  className="wm-icon-btn is-danger"
                  title="Clear this week's review"
                  aria-label="Delete this week's review"
                  onClick={() => onDeleteReview(ownerYear, selectedWeekKey)}
                >
                  <Trash2 size={14} />
                </button>
              )}
              <button
                type="button"
                className="wm-pill-btn is-primary"
                disabled={!hasContent}
                onClick={handleLogAndAdvance}
              >
                <Check size={14} strokeWidth={2.5} />
                <span>{activeReview.logged ? 'Save & Next Week' : 'Log Review & Next Week'}</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
