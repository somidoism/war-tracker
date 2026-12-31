import type { DayCell, MonthLabel, StreakStats, Task, TrackerYear, YearGrid } from '../types/tracker';

export const TRACKER_YEARS: readonly TrackerYear[] = [2027, 2028] as const;
export const START_DATE_KEY = '2027-01-01';
export const END_DATE_KEY = '2028-12-31';

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/**
 * Returns the active local "today" strictly inside the 2027–2028 tracker window.
 * If the system clock is still in late 2026, anchors cleanly to Friday, Jan 1, 2027.
 */
export function getActiveTodayKey(): string {
  const localKey = toDateKey(new Date());
  if (localKey < START_DATE_KEY) return START_DATE_KEY;
  if (localKey > END_DATE_KEY) return END_DATE_KEY;
  return localKey;
}

export function getPreviousDateKey(dateKey: string): string | null {
  if (dateKey <= START_DATE_KEY) return null;
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() - 1);
  const prevKey = toDateKey(date);
  return prevKey < START_DATE_KEY ? null : prevKey;
}

export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function formatFullDate(key: string): string {
  const date = parseDateKey(key);
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(key: string): string {
  const date = parseDateKey(key);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function isValidTrackerDateKey(key: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(key) && key >= START_DATE_KEY && key <= END_DATE_KEY;
}

// Module-level memoized year grids so 2027 and 2028 are computed at most once per session
const YEAR_GRID_CACHE = new Map<TrackerYear, YearGrid>();

export function buildYearGrid(year: TrackerYear): YearGrid {
  const cached = YEAR_GRID_CACHE.get(year);
  if (cached) return cached;

  const jan1 = new Date(year, 0, 1);
  const dec31 = new Date(year, 11, 31);

  const startOffset = jan1.getDay(); // Sun = 0 .. Sat = 6
  const startDate = new Date(year, 0, 1 - startOffset);

  const endOffset = 6 - dec31.getDay();
  const endDate = new Date(year, 11, 31 + endOffset);

  const weeks: (DayCell | null)[][] = [];
  const monthLabels: MonthLabel[] = [];
  const seenMonths = new Set<number>();

  const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  let weekIndex = 0;

  while (cursor <= endDate) {
    const column: (DayCell | null)[] = [];

    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek += 1) {
      const cellDate = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
      const inYear = cellDate.getFullYear() === year;

      if (inYear) {
        const month = cellDate.getMonth();
        if (!seenMonths.has(month)) {
          seenMonths.add(month);
          monthLabels.push({
            label: MONTH_NAMES[month],
            weekIndex,
          });
        }
        column.push({
          dateKey: toDateKey(cellDate),
          date: cellDate,
          dayOfWeek,
          inYear: true,
        });
      } else {
        column.push(null);
      }

      cursor.setDate(cursor.getDate() + 1);
    }

    weeks.push(column);
    weekIndex += 1;
  }

  const grid: YearGrid = { year, weeks, monthLabels };
  YEAR_GRID_CACHE.set(year, grid);
  return grid;
}

export function countCompleted(tasks: Task[] | undefined): number {
  if (!tasks || tasks.length === 0) return 0;
  let count = 0;
  for (let i = 0; i < tasks.length; i += 1) {
    if (tasks[i].completed) count += 1;
  }
  return count;
}

export function calculateStreaks(
  tasksByDate: Record<string, Task[]>,
  todayKey: string
): StreakStats {
  const today = parseDateKey(todayKey);

  // Current streak (consecutive days >= 1 completed task within 2027-2028)
  let currentStreak = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (countCompleted(tasksByDate[todayKey]) === 0) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = toDateKey(cursor);
    if (key < START_DATE_KEY) break;
    if (countCompleted(tasksByDate[key]) >= 1) {
      currentStreak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Peak streak (consecutive days >= 5 completed tasks)
  let peakStreak = 0;
  const peakCursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (countCompleted(tasksByDate[todayKey]) < 5) {
    peakCursor.setDate(peakCursor.getDate() - 1);
  }
  while (true) {
    const key = toDateKey(peakCursor);
    if (key < START_DATE_KEY) break;
    if (countCompleted(tasksByDate[key]) >= 5) {
      peakStreak += 1;
      peakCursor.setDate(peakCursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Longest streak inside 2027–2028
  const activeKeys = Object.keys(tasksByDate)
    .filter((key) => isValidTrackerDateKey(key) && countCompleted(tasksByDate[key]) >= 1)
    .sort();

  let longestStreak = 0;
  let run = 0;
  let prevDate: Date | null = null;

  for (const key of activeKeys) {
    const currentDate = parseDateKey(key);
    if (prevDate) {
      const nextDay = new Date(prevDate.getFullYear(), prevDate.getMonth(), prevDate.getDate() + 1);
      if (toDateKey(nextDay) === key) {
        run += 1;
      } else {
        run = 1;
      }
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = currentDate;
  }

  return { currentStreak, longestStreak, peakStreak };
}

export function formatMinutesCompact(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0m';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${pad2(mins)}:${pad2(secs)}`;
}
