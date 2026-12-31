import { memo, useCallback, useMemo, useState } from 'react';
import type { CSSProperties, FocusEvent, MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Task, TrackerYear } from '../types/tracker';
import {
  CONSISTENCY_LEVELS,
  PEAK_DAILY_GOAL,
  getConsistencyLevel,
  getLevelLabel,
} from '../utils/consistency';
import { TRACKER_YEARS, buildYearGrid, countCompleted, formatFullDate } from '../utils/date';
import { SegmentedControl } from './SegmentedControl';
import type { SegmentedOption } from './SegmentedControl';

interface ConsistencyGraphProps {
  selectedYear: TrackerYear;
  onSelectYear: (year: TrackerYear) => void;
  tasksByDate: Record<string, Task[]>;
  focusMinutesByDate: Record<string, number>;
  dailyNotesByDate: Record<string, string>;
  todayKey: string;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
}

interface TooltipState {
  dateKey: string;
  count: number;
  focusMinutes: number;
  dailyNote?: string;
  x: number;
  y: number;
}

const WEEKDAY_LABELS = [
  { row: 2, label: 'Mon' },
  { row: 4, label: 'Wed' },
  { row: 6, label: 'Fri' },
];

const YEAR_OPTIONS: readonly SegmentedOption<`${TrackerYear}`>[] = TRACKER_YEARS.map((y) => ({
  value: `${y}` as `${TrackerYear}`,
  label: `${y}`,
}));

export const ConsistencyGraph = memo(function ConsistencyGraph({
  selectedYear,
  onSelectYear,
  tasksByDate,
  focusMinutesByDate,
  dailyNotesByDate,
  todayKey,
  selectedDateKey,
  onSelectDate,
}: ConsistencyGraphProps) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const yearGrid = useMemo(() => buildYearGrid(selectedYear), [selectedYear]);

  const yearStats = useMemo(() => {
    let totalCompleted = 0;
    let activeDays = 0;
    let peakDays = 0;
    const prefix = `${selectedYear}-`;

    for (const [dateKey, tasks] of Object.entries(tasksByDate)) {
      if (!dateKey.startsWith(prefix)) continue;
      const done = countCompleted(tasks);
      totalCompleted += done;
      if (done >= 1) activeDays += 1;
      if (done >= PEAK_DAILY_GOAL) peakDays += 1;
    }

    return { totalCompleted, activeDays, peakDays };
  }, [selectedYear, tasksByDate]);

  const handleCellEnter = useCallback(
    (
      event: MouseEvent<HTMLButtonElement> | FocusEvent<HTMLButtonElement>,
      dateKey: string,
      count: number
    ) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const clampedX = Math.min(window.innerWidth - 130, Math.max(130, rect.left + rect.width / 2));
      setTooltip({
        dateKey,
        count,
        focusMinutes: focusMinutesByDate[dateKey] ?? 0,
        dailyNote: dailyNotesByDate[dateKey],
        x: clampedX,
        y: rect.top - 10,
      });
    },
    [focusMinutesByDate, dailyNotesByDate]
  );

  const handleYearChange = useCallback(
    (val: `${TrackerYear}`) => {
      onSelectYear(Number(val) as TrackerYear);
    },
    [onSelectYear]
  );

  const gridStyle = useMemo(
    () => ({ '--weeks-count': yearGrid.weeks.length }) as CSSProperties,
    [yearGrid.weeks.length]
  );

  return (
    <section className="glass-card heatmap-card" aria-label="2027–2028 consistency heatmap">
      <div className="heatmap-header">
        <div className="heatmap-title-group">
          <h2 className="heatmap-title tabular">
            {yearStats.totalCompleted} {yearStats.totalCompleted === 1 ? 'task' : 'tasks'} completed in{' '}
            {selectedYear}
          </h2>
          <span className={`soft-badge tabular ${yearStats.peakDays > 0 ? 'is-green' : ''}`}>
            {yearStats.peakDays} peak {yearStats.peakDays === 1 ? 'day' : 'days'} (5+)
          </span>
        </div>

        <SegmentedControl
          options={YEAR_OPTIONS}
          value={`${selectedYear}` as `${TrackerYear}`}
          onChange={handleYearChange}
          ariaLabel="Select year"
        />
      </div>

      <div className="heatmap-body">
        <div className="heatmap-grid-layout" style={gridStyle}>
          <div className="heatmap-months" aria-hidden="true">
            {yearGrid.monthLabels.map((month) => (
              <span
                key={month.label}
                className="heatmap-month-label"
                style={{ gridColumnStart: month.weekIndex + 1 }}
              >
                {month.label}
              </span>
            ))}
          </div>

          <div className="heatmap-weekdays" aria-hidden="true">
            {WEEKDAY_LABELS.map((item) => (
              <span
                key={item.label}
                className="heatmap-weekday-label"
                style={{ gridRowStart: item.row }}
              >
                {item.label}
              </span>
            ))}
          </div>

          <div className="heatmap-weeks" onMouseLeave={() => setTooltip(null)}>
            {yearGrid.weeks.map((week, weekIdx) => (
              <div key={weekIdx} className="heatmap-week-col">
                {week.map((cell, dayIdx) => {
                  if (!cell) {
                    return <span key={`pad-${weekIdx}-${dayIdx}`} className="heatmap-cell is-empty-pad" />;
                  }

                  const completedCount = countCompleted(tasksByDate[cell.dateKey]);
                  const level = getConsistencyLevel(completedCount);
                  const isToday = cell.dateKey === todayKey;
                  const isSelected = cell.dateKey === selectedDateKey;
                  const isFuture = cell.dateKey > todayKey;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      className={`heatmap-cell level-${level} ${isToday ? 'is-today' : ''} ${
                        isSelected ? 'is-selected' : ''
                      } ${isFuture && completedCount === 0 ? 'is-future' : ''}`}
                      aria-label={`${formatFullDate(cell.dateKey)}: ${completedCount} completed`}
                      onMouseEnter={(e) => handleCellEnter(e, cell.dateKey, completedCount)}
                      onFocus={(e) => handleCellEnter(e, cell.dateKey, completedCount)}
                      onBlur={() => setTooltip(null)}
                      onClick={() => onSelectDate(cell.dateKey)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="heatmap-footer">
        <div className="heatmap-rule-note">
          <span className="legend-swatch level-4" aria-hidden="true" />
          <span>5+ tasks completed unlocks peak green · 2027–2028</span>
        </div>
        <div className="heatmap-legend" aria-label="Consistency intensity legend">
          <span>Less</span>
          {CONSISTENCY_LEVELS.map((level) => (
            <span
              key={level}
              className={`legend-swatch level-${level}`}
              title={`${getLevelLabel(level)} (${level === 4 ? '5+' : level === 3 ? '3–4' : level})`}
            />
          ))}
          <span>More</span>
        </div>
      </div>

      {tooltip &&
        createPortal(
          <div
            className="heatmap-tooltip"
            style={{ left: tooltip.x, top: Math.max(82, tooltip.y) }}
            role="tooltip"
          >
            <div className="tooltip-count tabular">
              <span
                className={`tooltip-dot level-${getConsistencyLevel(tooltip.count)}`}
                aria-hidden="true"
              />
              <span>
                {tooltip.count === 0
                  ? 'No tasks completed'
                  : `${tooltip.count} ${tooltip.count === 1 ? 'task' : 'tasks'} completed`}
              </span>
            </div>
            <div className="tooltip-date">{formatFullDate(tooltip.dateKey)}</div>
            <div className="tooltip-meta tabular">
              {tooltip.count >= PEAK_DAILY_GOAL
                ? 'Peak green reached'
                : `${PEAK_DAILY_GOAL - tooltip.count} more for peak green`}
              {tooltip.focusMinutes > 0 ? ` · ${tooltip.focusMinutes}m focused` : ''}
            </div>
            {tooltip.dailyNote && (
              <div className="tooltip-note">“{tooltip.dailyNote}”</div>
            )}
          </div>,
          document.body
        )}
    </section>
  );
});
