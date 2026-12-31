import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BookMarked,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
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
  getDaysInYear,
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

interface YearWeekSlot {
  year: number;
  weekNum: number; // 1..52
  startKey: string;
  endKey: string;
  shortLabel: string; // e.g. "Jan 1 – 7"
  fullLabel: string;  // e.g. "Jan 1 – Jan 7, 2027"
}

function addDaysUtc(year: number, dayOffset0: number): string {
  const dt = new Date(Date.UTC(year, 0, 1 + dayOffset0));
  return formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function formatRangeParts(startKey: string, endKey: string, includeYear: boolean): string {
  const a = parseDateKey(startKey);
  const b = parseDateKey(endKey);
  if (!a || !b) return startKey;
  const yr = includeYear ? `, ${b.year}` : '';
  if (a.month === b.month) {
    return `${MONTH_NAMES_SHORT[a.month - 1]} ${a.day} – ${b.day}${yr}`;
  }
  return `${MONTH_NAMES_SHORT[a.month - 1]} ${a.day} – ${MONTH_NAMES_SHORT[b.month - 1]} ${b.day}${yr}`;
}

/**
 * Builds 52 clean year-anchored weeks starting strictly on Jan 1 (Week 1 = Jan 1–7,
 * Week 2 = Jan 8–14, ..., Week 52 extends through Dec 31). Zero Dec-prior-year spillover!
 */
function buildYearWeeks(year: number): YearWeekSlot[] {
  const totalDays = getDaysInYear(year);
  const slots: YearWeekSlot[] = [];
  for (let w = 1; w <= 52; w += 1) {
    const startOffset = (w - 1) * 7;
    const endOffset = w === 52 ? totalDays - 1 : Math.min(totalDays - 1, startOffset + 6);
    const startKey = addDaysUtc(year, startOffset);
    const endKey = addDaysUtc(year, endOffset);
    slots.push({
      year,
      weekNum: w,
      startKey,
      endKey,
      shortLabel: formatRangeParts(startKey, endKey, false),
      fullLabel: formatRangeParts(startKey, endKey, true),
    });
  }
  return slots;
}

function getWeekNumForDate(dateKey: string): { year: number; weekNum: number } {
  const p = parseDateKey(dateKey);
  if (!p) return { year: 2027, weekNum: 1 };
  const jan1 = Date.UTC(p.year, 0, 1);
  const cur = Date.UTC(p.year, p.month - 1, p.day);
  const diffDays = Math.max(0, Math.floor((cur - jan1) / 86_400_000));
  return { year: p.year, weekNum: Math.min(52, Math.floor(diffDays / 7) + 1) };
}

function computeWeekStats(
  startKey: string,
  endKey: string,
  trackerTasksByDate: Record<string, Task[]>,
  focusMinutesByDate: Record<string, number>
): { completed: number; peakDays: number; focusMinutes: number } {
  const days = expandDateRange(startKey, endKey);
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
}

const QUARTER_WEEK_GROUPS = [
  { label: 'Q1', start: 1, end: 13 },
  { label: 'Q2', start: 14, end: 26 },
  { label: 'Q3', start: 27, end: 39 },
  { label: 'Q4', start: 40, end: 52 },
] as const;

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
  const todayInfo = useMemo(() => getWeekNumForDate(todayKey), [todayKey]);

  const [selectedYear, setSelectedYear] = useState<number>(() => year);
  const [selectedWeekNum, setSelectedWeekNum] = useState<number>(() =>
    year === todayInfo.year ? todayInfo.weekNum : 1
  );
  const [slideDir, setSlideDir] = useState<'next' | 'prev' | 'fade'>('fade');
  const [justLoggedLabel, setJustLoggedLabel] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const pickerBtnRef = useRef<HTMLButtonElement>(null);
  const pickerPopRef = useRef<HTMLDivElement>(null);
  const [pickerCoords, setPickerCoords] = useState({ top: 0, left: 0 });

  // Sync if user changes top-level year stepper
  useEffect(() => {
    setSelectedYear(year);
    setSelectedWeekNum(year === todayInfo.year ? todayInfo.weekNum : 1);
    setSlideDir('fade');
  }, [year, todayInfo.year, todayInfo.weekNum]);

  const yearWeeks = useMemo(() => buildYearWeeks(selectedYear), [selectedYear]);
  const activeSlot = yearWeeks[Math.min(51, Math.max(0, selectedWeekNum - 1))];
  const selectedWeekKey = activeSlot.startKey;

  const navigateToWeek = useCallback(
    (targetYear: number, targetWeek: number) => {
      let y = targetYear;
      let w = targetWeek;
      if (w < 1) {
        y -= 1;
        w = 52;
      } else if (w > 52) {
        y += 1;
        w = 1;
      }
      const currentOrdinal = selectedYear * 100 + selectedWeekNum;
      const nextOrdinal = y * 100 + w;
      setSlideDir(nextOrdinal > currentOrdinal ? 'next' : nextOrdinal < currentOrdinal ? 'prev' : 'fade');
      setSelectedYear(y);
      setSelectedWeekNum(w);
    },
    [selectedYear, selectedWeekNum]
  );

  // Position 52-week popover cleanly inside viewport
  const updatePickerPosition = useCallback(() => {
    const el = pickerBtnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popW = 432;
    const popH = 296;
    const top = Math.min(window.innerHeight - popH - 14, rect.bottom + 8);
    const left = Math.min(window.innerWidth - popW - 14, Math.max(14, rect.left));
    setPickerCoords({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (pickerOpen) updatePickerPosition();
  }, [pickerOpen, updatePickerPosition]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (pickerBtnRef.current?.contains(target)) return;
      if (pickerPopRef.current?.contains(target)) return;
      setPickerOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', updatePickerPosition);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updatePickerPosition);
    };
  }, [pickerOpen, updatePickerPosition]);

  // Keyboard Alt+Left / Alt+Right quick week glide
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateToWeek(selectedYear, selectedWeekNum - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateToWeek(selectedYear, selectedWeekNum + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigateToWeek, selectedYear, selectedWeekNum]);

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

  const weekStats = useMemo(
    () =>
      computeWeekStats(
        activeSlot.startKey,
        activeSlot.endKey,
        trackerTasksByDate,
        focusMinutesByDate
      ),
    [activeSlot.startKey, activeSlot.endKey, trackerTasksByDate, focusMinutesByDate]
  );

  // Archive items newest first (handles both new Jan-1-anchored keys and any legacy keys gracefully)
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

  const currentQuarter = useMemo(() => {
    return (
      QUARTER_WEEK_GROUPS.find(
        (q) => selectedWeekNum >= q.start && selectedWeekNum <= q.end
      ) ?? QUARTER_WEEK_GROUPS[0]
    );
  }, [selectedWeekNum]);

  const quarterWeeks = useMemo(
    () => yearWeeks.slice(currentQuarter.start - 1, currentQuarter.end),
    [yearWeeks, currentQuarter]
  );

  const isCurrentWeek =
    selectedYear === todayInfo.year && selectedWeekNum === todayInfo.weekNum;

  const handleLogAndAdvance = () => {
    if (!hasContent) return;
    const msg = `Logged W${activeSlot.weekNum} (${activeSlot.shortLabel}) · Moved to next week`;
    onLogReview(selectedYear, selectedWeekKey);
    setJustLoggedLabel(msg);
    navigateToWeek(selectedYear, selectedWeekNum + 1);
    window.setTimeout(() => {
      setJustLoggedLabel((curr) => (curr === msg ? null : curr));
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
              onClick={() => navigateToWeek(todayInfo.year, todayInfo.weekNum)}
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
              const info = getWeekNumForDate(item.weekStartKey);
              const slot = buildYearWeeks(info.year)[info.weekNum - 1];
              const stats = computeWeekStats(
                slot.startKey,
                slot.endKey,
                trackerTasksByDate,
                focusMinutesByDate
              );
              const isSelected = item.weekStartKey === selectedWeekKey;
              const isCur =
                info.year === todayInfo.year && info.weekNum === todayInfo.weekNum;
              return (
                <button
                  key={item.weekStartKey}
                  type="button"
                  className={`wm-archive-card ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => navigateToWeek(info.year, info.weekNum)}
                >
                  <div className="wm-archive-card-top">
                    <span className="wm-archive-dates tabular">
                      W{slot.weekNum} · {slot.shortLabel}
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
                        'Draft'
                      )}
                    </span>
                  </div>
                  <div className="wm-archive-preview tabular">
                    {stats.completed} done · {stats.peakDays} peak · {formatMinutesCompact(stats.focusMinutes)}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Workspace: Serene Apple Editorial Reflection Canvas */}
      <div className="wm-review-canvas apple-scroll">
        <div className="wm-review-canvas-frame">
          {/* Interactive Quarter Week Scrubber Strip (1-click switching across 13 weeks + 52-week picker) */}
          <div className="wm-week-scrubber" aria-label="Quick week switcher">
            <div className="wm-week-q-pills">
              {QUARTER_WEEK_GROUPS.map((q) => {
                const isActiveQ = q.label === currentQuarter.label;
                return (
                  <button
                    key={q.label}
                    type="button"
                    className={`wm-week-q-btn ${isActiveQ ? 'is-active' : ''}`}
                    onClick={() => navigateToWeek(selectedYear, q.start)}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>

            <div className="wm-week-strip">
              {quarterWeeks.map((slot) => {
                const rev = allReviews[slot.startKey];
                const isSelected = slot.weekNum === selectedWeekNum;
                const isTodayW =
                  slot.year === todayInfo.year && slot.weekNum === todayInfo.weekNum;
                return (
                  <button
                    key={slot.startKey}
                    type="button"
                    title={`Week ${slot.weekNum}: ${slot.fullLabel}`}
                    className={`wm-week-chip tabular ${isSelected ? 'is-selected' : ''} ${
                      isTodayW ? 'is-today' : ''
                    } ${rev?.logged ? 'is-logged' : ''}`}
                    onClick={() => navigateToWeek(selectedYear, slot.weekNum)}
                  >
                    <span>W{slot.weekNum}</span>
                    {rev?.logged && <span className="wm-week-chip-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            key={`${selectedYear}-${selectedWeekNum}`}
            className={`wm-review-canvas-inner is-slide-${slideDir}`}
          >
            <div className="wm-review-header">
              <div className="wm-review-title-col">
                <div className="wm-review-kicker tabular">
                  <span>Week {activeSlot.weekNum} of 52</span>
                  {isCurrentWeek && <span className="wm-review-dot-pill">This Week</span>}
                  {activeReview.logged && (
                    <span className="wm-review-logged-pill">
                      <CheckCircle2 size={11} />
                      <span>Logged</span>
                    </span>
                  )}
                </div>

                <div className="wm-review-title-row">
                  <button
                    ref={pickerBtnRef}
                    type="button"
                    className={`wm-review-heading-btn tabular ${pickerOpen ? 'is-open' : ''}`}
                    title="Click to jump to any of the 52 weeks"
                    aria-expanded={pickerOpen}
                    onClick={() => setPickerOpen((o) => !o)}
                  >
                    <span>{activeSlot.fullLabel}</span>
                    <ChevronDown size={16} className="wm-review-heading-chev" />
                  </button>

                  <div className="wm-review-stepper">
                    <button
                      type="button"
                      className="wm-icon-btn"
                      aria-label="Previous week"
                      title="Previous week (Alt + ←)"
                      onClick={() => navigateToWeek(selectedYear, selectedWeekNum - 1)}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      className="wm-icon-btn"
                      aria-label="Next week"
                      title="Next week (Alt + →)"
                      onClick={() => navigateToWeek(selectedYear, selectedWeekNum + 1)}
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
                    onUpdateReview(selectedYear, selectedWeekKey, { movedNeedle: e.target.value })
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
                    onUpdateReview(selectedYear, selectedWeekKey, { wastedTime: e.target.value })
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
                    onUpdateReview(selectedYear, selectedWeekKey, { topPriorities: e.target.value })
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
                          : 'Alt + ←/→ to glide weeks'}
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
                    onClick={() => onDeleteReview(selectedYear, selectedWeekKey)}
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
      </div>

      {/* Portaled 52-Week Apple Liquid Glass Jump Popover */}
      {pickerOpen &&
        createPortal(
          <div
            ref={pickerPopRef}
            className="wm-week-popover"
            style={{ top: pickerCoords.top, left: pickerCoords.left }}
            role="dialog"
            aria-label={`Select week in ${selectedYear}`}
          >
            <div className="wm-week-pop-head">
              <span className="wm-eyebrow">{selectedYear} · All 52 Weeks (Starts Jan 1)</span>
              <button
                type="button"
                className="wm-dp-foot-btn"
                onClick={() => {
                  navigateToWeek(todayInfo.year, todayInfo.weekNum);
                  setPickerOpen(false);
                }}
              >
                This Week
              </button>
            </div>

            <div className="wm-week-pop-quarters">
              {QUARTER_WEEK_GROUPS.map((q) => (
                <div key={q.label} className="wm-week-pop-row">
                  <span className="wm-week-pop-q">{q.label}</span>
                  <div className="wm-week-pop-cells">
                    {yearWeeks.slice(q.start - 1, q.end).map((slot) => {
                      const rev = allReviews[slot.startKey];
                      const isSel = slot.weekNum === selectedWeekNum;
                      const isCur =
                        slot.year === todayInfo.year && slot.weekNum === todayInfo.weekNum;
                      return (
                        <button
                          key={slot.startKey}
                          type="button"
                          title={`W${slot.weekNum}: ${slot.shortLabel}`}
                          className={`wm-week-pop-cell tabular ${isSel ? 'is-selected' : ''} ${
                            isCur ? 'is-today' : ''
                          } ${rev?.logged ? 'is-logged' : ''}`}
                          onClick={() => {
                            navigateToWeek(selectedYear, slot.weekNum);
                            setPickerOpen(false);
                          }}
                        >
                          {slot.weekNum}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
