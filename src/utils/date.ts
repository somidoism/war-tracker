import type { DayCell, MonthLabel, StreakStats, Task, YearGrid } from '../types/tracker';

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

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function getYesterdayKey(): string {
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return toDateKey(yesterday);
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

export function buildYearGrid(year: number): YearGrid {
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

  return { year, weeks, monthLabels };
}

export function countCompleted(tasks: Task[] | undefined): number {
  if (!tasks || tasks.length === 0) return 0;
  let count = 0;
  for (const task of tasks) {
    if (task.completed) count += 1;
  }
  return count;
}

export function calculateStreaks(
  tasksByDate: Record<string, Task[]>,
  todayKey: string
): StreakStats {
  const today = parseDateKey(todayKey);

  // Current streak: consecutive days ending today (or yesterday if today isn't started yet)
  let currentStreak = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (countCompleted(tasksByDate[todayKey]) === 0) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = toDateKey(cursor);
    if (countCompleted(tasksByDate[key]) >= 1) {
      currentStreak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Peak streak: consecutive days with >= 5 completed tasks
  let peakStreak = 0;
  const peakCursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (countCompleted(tasksByDate[todayKey]) < 5) {
    peakCursor.setDate(peakCursor.getDate() - 1);
  }
  while (true) {
    const key = toDateKey(peakCursor);
    if (countCompleted(tasksByDate[key]) >= 5) {
      peakStreak += 1;
      peakCursor.setDate(peakCursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Longest streak across all recorded dates
  const activeKeys = Object.keys(tasksByDate)
    .filter((key) => countCompleted(tasksByDate[key]) >= 1)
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
