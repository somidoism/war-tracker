import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
  reviews: Record<string, WeeklyReview>;
  trackerTasksByDate: Record<string, Task[]>;
  focusMinutesByDate: Record<string, number>;
  onUpdateReview: (
    weekStartKey: string,
    patch: Partial<Pick<WeeklyReview, 'movedNeedle' | 'wastedTime' | 'topPriorities'>>
  ) => void;
}

function getMondayKey(dateKey: string): string {
  const p = parseDateKey(dateKey);
  if (!p) return '2027-01-01';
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

function formatWeekLabel(mondayKey: string): string {
  const sundayKey = shiftDateKey(mondayKey, 6);
  const a = parseDateKey(mondayKey);
  const b = parseDateKey(sundayKey);
  if (!a || !b) return mondayKey;
  if (a.month === b.month) {
    return `${MONTH_NAMES_SHORT[a.month - 1]} ${a.day} – ${b.day}`;
  }
  return `${MONTH_NAMES_SHORT[a.month - 1]} ${a.day} – ${MONTH_NAMES_SHORT[b.month - 1]} ${b.day}`;
}

export function WeeklyReviewView({
  year,
  todayKey,
  reviews,
  trackerTasksByDate,
  focusMinutesByDate,
  onUpdateReview,
}: WeeklyReviewViewProps) {
  const currentWeekKey = useMemo(() => getMondayKey(todayKey), [todayKey]);
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(() => {
    const todayYear = Number(todayKey.slice(0, 4));
    return year === todayYear ? getMondayKey(todayKey) : getMondayKey(`${year}-01-04`);
  });

  const activeReview: WeeklyReview = reviews[selectedWeekKey] ?? {
    weekStartKey: selectedWeekKey,
    movedNeedle: '',
    wastedTime: '',
    topPriorities: '',
    updatedAt: 0,
  };

  const weekStats = useMemo(() => {
    const sundayKey = shiftDateKey(selectedWeekKey, 6);
    const days = expandDateRange(selectedWeekKey, sundayKey);
    let completed = 0;
    let focusMinutes = 0;
    for (const dk of days) {
      completed += (trackerTasksByDate[dk] ?? []).filter((t) => t.completed).length;
      focusMinutes += focusMinutesByDate[dk] ?? 0;
    }
    return { completed, focusMinutes };
  }, [selectedWeekKey, trackerTasksByDate, focusMinutesByDate]);

  const savedWeeks = useMemo(() => {
    return Object.values(reviews)
      .filter(
        (r) =>
          r.movedNeedle.trim() || r.wastedTime.trim() || r.topPriorities.trim()
      )
      .sort((a, b) => b.weekStartKey.localeCompare(a.weekStartKey));
  }, [reviews]);

  const isThisWeek = selectedWeekKey === currentWeekKey;

  return (
    <section className="glass-card wm-review-sheet apple-scroll" aria-label="Weekly Review">
      <div className="wm-review-page">
        <div className="wm-review-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="wm-review-week-nav">
              <button
                type="button"
                className="warmap-year-btn"
                aria-label="Previous week"
                onClick={() => setSelectedWeekKey((k) => shiftDateKey(k, -7))}
              >
                <ChevronLeft size={14} />
              </button>
              <span className="wm-review-week-label tabular">{formatWeekLabel(selectedWeekKey)}</span>
              <button
                type="button"
                className="warmap-year-btn"
                aria-label="Next week"
                onClick={() => setSelectedWeekKey((k) => shiftDateKey(k, 7))}
              >
                <ChevronRight size={14} />
              </button>
            </div>
            {!isThisWeek && (
              <button
                type="button"
                className="wm-pill-btn is-compact"
                onClick={() => setSelectedWeekKey(currentWeekKey)}
              >
                This Week
              </button>
            )}
          </div>

          <div className="wm-review-stats tabular">
            <span>{weekStats.completed} done</span>
            <span>·</span>
            <span>{formatMinutesCompact(weekStats.focusMinutes)}</span>
          </div>
        </div>

        <div className="wm-review-sections">
          <div className="wm-review-section">
            <label htmlFor="wr-needle" className="wm-eyebrow">
              Wins
            </label>
            <textarea
              id="wr-needle"
              className="wm-review-note apple-scroll"
              rows={3}
              placeholder="What moved the needle this week?"
              value={activeReview.movedNeedle}
              onChange={(e) => onUpdateReview(selectedWeekKey, { movedNeedle: e.target.value })}
            />
          </div>

          <div className="wm-review-section">
            <label htmlFor="wr-waste" className="wm-eyebrow">
              Friction
            </label>
            <textarea
              id="wr-waste"
              className="wm-review-note apple-scroll"
              rows={3}
              placeholder="What wasted time?"
              value={activeReview.wastedTime}
              onChange={(e) => onUpdateReview(selectedWeekKey, { wastedTime: e.target.value })}
            />
          </div>

          <div className="wm-review-section">
            <label htmlFor="wr-next" className="wm-eyebrow">
              Next Week
            </label>
            <textarea
              id="wr-next"
              className="wm-review-note apple-scroll"
              rows={3}
              placeholder="Top 3 priorities..."
              value={activeReview.topPriorities}
              onChange={(e) => onUpdateReview(selectedWeekKey, { topPriorities: e.target.value })}
            />
          </div>
        </div>

        {savedWeeks.length > 0 && (
          <div className="wm-review-history">
            <span className="wm-eyebrow">Past</span>
            <div className="wm-review-history-pills">
              {savedWeeks.map((r) => (
                <button
                  key={r.weekStartKey}
                  type="button"
                  className={`wm-commit-chip tabular wm-history-btn ${
                    r.weekStartKey === selectedWeekKey ? 'is-active' : ''
                  }`}
                  onClick={() => setSelectedWeekKey(r.weekStartKey)}
                >
                  {formatWeekLabel(r.weekStartKey)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
