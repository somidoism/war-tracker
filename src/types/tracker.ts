export interface Task {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
  completedAt?: number;
  pomodoros: number;
  pinned?: boolean;
  todoistId?: string;
  warMapActionId?: string;
  source?: 'local' | 'todoist' | 'warmap';
}

export type PomodoroMode = 'focus' | 'shortBreak' | 'longBreak';

export type LayoutMode = 'auto' | 'landscape' | 'vertical';

export type ThemeMode = 'light' | 'dark';

export type TrackerYear = 2027 | 2028;

export interface TodoistConfig {
  token: string;
  inboxProjectId: string;
  pushNewTasks: boolean;
  lastSyncedAt?: number;
}

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  soundEnabled: boolean;
  layoutMode: LayoutMode;
  theme: ThemeMode;
  autoLoadRoutines: boolean;
}

export interface TrackerState {
  version: 2;
  userName: string;
  tasksByDate: Record<string, Task[]>;
  focusMinutesByDate: Record<string, number>;
  dailyNotesByDate: Record<string, string>;
  routines: string[];
  lastAutoLoadedDate?: string;
  settings: PomodoroSettings;
  todoist: TodoistConfig;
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
  year: TrackerYear;
  weeks: (DayCell | null)[][];
  monthLabels: MonthLabel[];
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  peakStreak: number;
}
