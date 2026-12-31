import type { MonthKey, QuarterKey } from '../types/warMap';

export const WEEKDAY_LABELS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WEEKDAY_LABELS_TINY = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const MONTH_NAMES_SHORT = [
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
] as const;

export const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'] as const;

export interface QuarterMeta {
  key: QuarterKey;
  label: string;
  months: readonly [number, number, number]; // 1-indexed (1..12)
  rangeLabel: string;
}

export const QUARTERS: readonly QuarterMeta[] = [
  { key: 'Q1', label: 'Q1', months: [1, 2, 3], rangeLabel: 'Jan – Mar' },
  { key: 'Q2', label: 'Q2', months: [4, 5, 6], rangeLabel: 'Apr – Jun' },
  { key: 'Q3', label: 'Q3', months: [7, 8, 9], rangeLabel: 'Jul – Sep' },
  { key: 'Q4', label: 'Q4', months: [10, 11, 12], rangeLabel: 'Oct – Dec' },
];

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export function getDaysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateKey(year: number, month1Based: number, day: number): string {
  return `${year}-${pad2(month1Based)}-${pad2(day)}`;
}

export function formatMonthKey(year: number, month1Based: number): MonthKey {
  return `${year}-${pad2(month1Based)}` as MonthKey;
}

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  const maxDay = getDaysInMonth(year, month);
  if (day < 1 || day > maxDay) return null;
  return { year, month, day };
}

/**
 * Returns the Monday-first weekday index (0 = Mon .. 6 = Sun).
 */
export function getMondayWeekdayIndex(year: number, month1Based: number, day: number): number {
  const jsDay = new Date(year, month1Based - 1, day).getDay(); // 0 = Sun .. 6 = Sat
  return (jsDay + 6) % 7;
}

/**
 * Builds a 6-row × 7-column Monday-first calendar matrix (null for leading/trailing pads).
 * Trailing completely empty rows are trimmed unless `padToSixRows` is true.
 */
export function buildMonthMatrix(
  year: number,
  month1Based: number,
  padToSixRows = false
): (string | null)[][] {
  const totalDays = getDaysInMonth(year, month1Based);
  const startOffset = getMondayWeekdayIndex(year, month1Based, 1);
  const cells: (string | null)[] = [];

  for (let i = 0; i < startOffset; i += 1) cells.push(null);
  for (let d = 1; d <= totalDays; d += 1) {
    cells.push(formatDateKey(year, month1Based, d));
  }
  const targetLen = padToSixRows ? 42 : Math.ceil(cells.length / 7) * 7;
  while (cells.length < targetLen) cells.push(null);

  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

/**
 * Expands two YYYY-MM-DD keys (in either forward or reverse order) into an inclusive
 * array of YYYY-MM-DD strings. Safely handles month and leap-year boundaries.
 */
export function expandDateRange(startKey: string, endKey: string): string[] {
  const a = parseDateKey(startKey);
  const b = parseDateKey(endKey);
  if (!a || !b) return [];

  let start = new Date(Date.UTC(a.year, a.month - 1, a.day));
  let end = new Date(Date.UTC(b.year, b.month - 1, b.day));
  if (start.getTime() > end.getTime()) {
    const tmp = start;
    start = end;
    end = tmp;
  }

  const out: string[] = [];
  const cursor = new Date(start.getTime());
  const MAX_SPAN = 400;
  let guard = 0;
  while (cursor.getTime() <= end.getTime() && guard < MAX_SPAN) {
    out.push(
      formatDateKey(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, cursor.getUTCDate())
    );
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }
  return out;
}

export function getQuarterForMonth(month1Based: number): QuarterKey {
  if (month1Based <= 3) return 'Q1';
  if (month1Based <= 6) return 'Q2';
  if (month1Based <= 9) return 'Q3';
  return 'Q4';
}

export function formatReadableDate(dateKey: string): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey;
  return `${MONTH_NAMES_SHORT[parsed.month - 1]} ${parsed.day}, ${parsed.year}`;
}

export function formatShortRange(startKey: string, endKey: string): string {
  const s = parseDateKey(startKey);
  const e = parseDateKey(endKey);
  if (!s && !e) return '';
  if (s && !e) return `${MONTH_NAMES_SHORT[s.month - 1]} ${s.day}`;
  if (!s && e) return `${MONTH_NAMES_SHORT[e.month - 1]} ${e.day}`;
  if (s!.year === e!.year && s!.month === e!.month && s!.day === e!.day) {
    return `${MONTH_NAMES_SHORT[s!.month - 1]} ${s!.day}`;
  }
  return `${MONTH_NAMES_SHORT[s!.month - 1]} ${s!.day} – ${MONTH_NAMES_SHORT[e!.month - 1]} ${e!.day}`;
}

/**
 * Independent RICE formula: (Reach × Impact × (Confidence / 100)) / Effort
 * Guards against zero or negative effort values by returning 0.
 */
export function calculateRiceScore(
  reach: number,
  impact: number,
  confidencePercent: number,
  effort: number
): number {
  if (!Number.isFinite(reach) || !Number.isFinite(impact) || !Number.isFinite(confidencePercent)) {
    return 0;
  }
  if (!Number.isFinite(effort) || effort <= 0) return 0;
  const clampedConf = Math.max(0, Math.min(100, confidencePercent));
  const raw = (reach * impact * (clampedConf / 100)) / effort;
  return Math.round(raw * 10) / 10;
}

/**
 * Independent Today helper anchored to 2027-01-01 while the local clock is pre-2027,
 * matching War Tracker's active 2027 calendar without importing tracker internals.
 */
export function getWarMapTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  if (y < 2027) return '2027-01-01';
  return formatDateKey(y, now.getMonth() + 1, now.getDate());
}

/**
 * Groups contiguous day assignments of the same category within a specific month
 * so the Monthly Calendar sidebar can show clean commitment ranges.
 */
export interface MonthCommitmentRange {
  categoryId: string;
  startKey: string;
  endKey: string;
  dayCount: number;
}

export function getMonthCommitmentRanges(
  year: number,
  month1Based: number,
  assignments: Record<string, { categoryId: string }>
): MonthCommitmentRange[] {
  const totalDays = getDaysInMonth(year, month1Based);
  const ranges: MonthCommitmentRange[] = [];
  let current: MonthCommitmentRange | null = null;

  for (let d = 1; d <= totalDays; d += 1) {
    const key = formatDateKey(year, month1Based, d);
    const assigned = assignments[key];
    if (assigned) {
      if (current && current.categoryId === assigned.categoryId) {
        current.endKey = key;
        current.dayCount += 1;
      } else {
        if (current) ranges.push(current);
        current = {
          categoryId: assigned.categoryId,
          startKey: key,
          endKey: key,
          dayCount: 1,
        };
      }
    } else if (current) {
      ranges.push(current);
      current = null;
    }
  }
  if (current) ranges.push(current);
  return ranges;
}

export interface MonthCategorySummary {
  categoryId: string;
  totalDays: number;
  ranges: MonthCommitmentRange[];
}

export function getMonthCategorySummaries(
  year: number,
  month1Based: number,
  assignments: Record<string, { categoryId: string }>
): MonthCategorySummary[] {
  const ranges = getMonthCommitmentRanges(year, month1Based, assignments);
  const byCat = new Map<string, MonthCategorySummary>();
  for (const r of ranges) {
    const existing = byCat.get(r.categoryId);
    if (existing) {
      existing.totalDays += r.dayCount;
      existing.ranges.push(r);
    } else {
      byCat.set(r.categoryId, {
        categoryId: r.categoryId,
        totalDays: r.dayCount,
        ranges: [r],
      });
    }
  }
  return Array.from(byCat.values()).sort((a, b) => b.totalDays - a.totalDays);
}

export function formatCompactDayRange(startKey: string, endKey: string): string {
  const s = parseDateKey(startKey);
  const e = parseDateKey(endKey);
  if (!s || !e) return '';
  if (s.day === e.day) return `${s.day}`;
  return `${s.day}–${e.day}`;
}
