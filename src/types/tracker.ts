export interface Task {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
  completedAt?: number;
  pomodoros: number;
}

export type PomodoroMode = 'focus' | 'shortBreak' | 'longBreak';

export type LayoutMode = 'auto' | 'landscape' | 'vertical';

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  soundEnabled: boolean;
  layoutMode: LayoutMode;
}

export interface TrackerState {
  version: 1;
  userName: string;
  tasksByDate: Record<string, Task[]>;
  focusMinutesByDate: Record<string, number>;
  settings: PomodoroSettings;
}

export type ConsistencyLevel = 0 | 1 | 2 | 3 | 4;

export interface DayCell {
  dateKey: string;
  date: Date;
  dayOfWeek: number;
  inYear: boolean;
}

export interface MonthLabel {
  label: string;
  weekIndex: number;
}

export interface YearGrid {
  year: number;
  weeks: (DayCell | null)[][];
  monthLabels: MonthLabel[];
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  peakStreak: number;
}
