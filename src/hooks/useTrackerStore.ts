import { useCallback, useEffect, useState } from 'react';
import type { LayoutMode, PomodoroSettings, Task, TrackerState } from '../types/tracker';

const STORAGE_KEY = 'war_tracker_v1';

export const DEFAULT_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  soundEnabled: true,
  layoutMode: 'auto',
};

export function createDefaultState(): TrackerState {
  return {
    version: 1,
    userName: 'Louis',
    tasksByDate: {},
    focusMinutesByDate: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

function clampMinutes(value: unknown, fallback: number, min = 1, max = 180): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function sanitizeLayoutMode(value: unknown): LayoutMode {
  if (value === 'landscape' || value === 'vertical' || value === 'auto') {
    return value;
  }
  return 'auto';
}

function normalizeState(raw: unknown): TrackerState {
  const fallback = createDefaultState();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Record<string, unknown>;
  const userName =
    typeof obj.userName === 'string' && obj.userName.trim().length > 0
      ? obj.userName.trim().slice(0, 40)
      : fallback.userName;

  const tasksByDate: Record<string, Task[]> = {};
  if (obj.tasksByDate && typeof obj.tasksByDate === 'object') {
    for (const [dateKey, list] of Object.entries(obj.tasksByDate as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Array.isArray(list)) continue;
      const validTasks: Task[] = [];
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const t = item as Record<string, unknown>;
        if (typeof t.text !== 'string' || !t.text.trim()) continue;
        validTasks.push({
          id: typeof t.id === 'string' && t.id ? t.id : createId(),
          text: t.text.trim(),
          completed: Boolean(t.completed),
          createdAt: typeof t.createdAt === 'number' ? t.createdAt : Date.now(),
          completedAt: typeof t.completedAt === 'number' ? t.completedAt : undefined,
          pomodoros:
            typeof t.pomodoros === 'number' && Number.isFinite(t.pomodoros) && t.pomodoros >= 0
              ? Math.floor(t.pomodoros)
              : 0,
        });
      }
      if (validTasks.length > 0) {
        tasksByDate[dateKey] = validTasks;
      }
    }
  }

  const focusMinutesByDate: Record<string, number> = {};
  if (obj.focusMinutesByDate && typeof obj.focusMinutesByDate === 'object') {
    for (const [dateKey, minutes] of Object.entries(
      obj.focusMinutesByDate as Record<string, unknown>
    )) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
      const num = Number(minutes);
      if (Number.isFinite(num) && num > 0) {
        focusMinutesByDate[dateKey] = Math.round(num);
      }
    }
  }

  const rawSettings = (obj.settings ?? {}) as Record<string, unknown>;
  const settings: PomodoroSettings = {
    focusMinutes: clampMinutes(rawSettings.focusMinutes, DEFAULT_SETTINGS.focusMinutes, 1, 120),
    shortBreakMinutes: clampMinutes(
      rawSettings.shortBreakMinutes,
      DEFAULT_SETTINGS.shortBreakMinutes,
      1,
      60
    ),
    longBreakMinutes: clampMinutes(
      rawSettings.longBreakMinutes,
      DEFAULT_SETTINGS.longBreakMinutes,
      1,
      90
    ),
    soundEnabled:
      typeof rawSettings.soundEnabled === 'boolean'
        ? rawSettings.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled,
    layoutMode: sanitizeLayoutMode(rawSettings.layoutMode),
  };

  return {
    version: 1,
    userName,
    tasksByDate,
    focusMinutesByDate,
    settings,
  };
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadInitialState(): TrackerState {
  if (typeof window === 'undefined') return createDefaultState();
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return createDefaultState();
    return normalizeState(JSON.parse(stored));
  } catch {
    return createDefaultState();
  }
}

export function useTrackerStore() {
  const [state, setState] = useState<TrackerState>(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota exceeded or unavailable; fail gracefully
    }
  }, [state]);

  const setUserName = useCallback((name: string) => {
    const cleaned = name.trim().slice(0, 40);
    setState((prev) => ({
      ...prev,
      userName: cleaned || prev.userName || 'Louis',
    }));
  }, []);

  const addTask = useCallback((dateKey: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const newTask: Task = {
      id: createId(),
      text: trimmed,
      completed: false,
      createdAt: Date.now(),
      pomodoros: 0,
    };
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey] ?? [];
      return {
        ...prev,
        tasksByDate: {
          ...prev.tasksByDate,
          [dateKey]: [...existing, newTask],
        },
      };
    });
  }, []);

  const toggleTask = useCallback((dateKey: string, taskId: string) => {
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey];
      if (!existing) return prev;
      const updated = existing.map((task) => {
        if (task.id !== taskId) return task;
        const completed = !task.completed;
        return {
          ...task,
          completed,
          completedAt: completed ? Date.now() : undefined,
        };
      });
      return {
        ...prev,
        tasksByDate: {
          ...prev.tasksByDate,
          [dateKey]: updated,
        },
      };
    });
  }, []);

  const updateTaskText = useCallback((dateKey: string, taskId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey];
      if (!existing) return prev;
      return {
        ...prev,
        tasksByDate: {
          ...prev.tasksByDate,
          [dateKey]: existing.map((task) =>
            task.id === taskId ? { ...task, text: trimmed } : task
          ),
        },
      };
    });
  }, []);

  const deleteTask = useCallback((dateKey: string, taskId: string) => {
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey];
      if (!existing) return prev;
      const filtered = existing.filter((task) => task.id !== taskId);
      const nextTasksByDate = { ...prev.tasksByDate };
      if (filtered.length === 0) {
        delete nextTasksByDate[dateKey];
      } else {
        nextTasksByDate[dateKey] = filtered;
      }
      return {
        ...prev,
        tasksByDate: nextTasksByDate,
      };
    });
  }, []);

  const incrementTaskPomodoro = useCallback((dateKey: string, taskId: string) => {
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey];
      if (!existing) return prev;
      const updated = existing.map((task) =>
        task.id === taskId ? { ...task, pomodoros: task.pomodoros + 1 } : task
      );
      return {
        ...prev,
        tasksByDate: {
          ...prev.tasksByDate,
          [dateKey]: updated,
        },
      };
    });
  }, []);

  const addFocusMinutes = useCallback((dateKey: string, minutes: number) => {
    const safeMinutes = Math.round(minutes);
    if (safeMinutes <= 0) return;
    setState((prev) => ({
      ...prev,
      focusMinutesByDate: {
        ...prev.focusMinutesByDate,
        [dateKey]: (prev.focusMinutesByDate[dateKey] ?? 0) + safeMinutes,
      },
    }));
  }, []);

  const carryOverTasks = useCallback((fromDateKey: string, toDateKey: string) => {
    if (fromDateKey === toDateKey) return;
    setState((prev) => {
      const source = prev.tasksByDate[fromDateKey] ?? [];
      const unfinished = source.filter((task) => !task.completed);
      if (unfinished.length === 0) return prev;

      const target = prev.tasksByDate[toDateKey] ?? [];
      const existingTexts = new Set(target.map((t) => t.text.trim().toLowerCase()));
      const additions: Task[] = [];

      for (const task of unfinished) {
        const normalized = task.text.trim().toLowerCase();
        if (existingTexts.has(normalized)) continue;
        existingTexts.add(normalized);
        additions.push({
          id: createId(),
          text: task.text,
          completed: false,
          createdAt: Date.now(),
          pomodoros: 0,
        });
      }

      if (additions.length === 0) return prev;

      return {
        ...prev,
        tasksByDate: {
          ...prev.tasksByDate,
          [toDateKey]: [...target, ...additions],
        },
      };
    });
  }, []);

  const updateSettings = useCallback((partial: Partial<PomodoroSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partial,
        focusMinutes:
          partial.focusMinutes !== undefined
            ? clampMinutes(partial.focusMinutes, prev.settings.focusMinutes, 1, 120)
            : prev.settings.focusMinutes,
        shortBreakMinutes:
          partial.shortBreakMinutes !== undefined
            ? clampMinutes(partial.shortBreakMinutes, prev.settings.shortBreakMinutes, 1, 60)
            : prev.settings.shortBreakMinutes,
        longBreakMinutes:
          partial.longBreakMinutes !== undefined
            ? clampMinutes(partial.longBreakMinutes, prev.settings.longBreakMinutes, 1, 90)
            : prev.settings.longBreakMinutes,
        layoutMode:
          partial.layoutMode !== undefined
            ? sanitizeLayoutMode(partial.layoutMode)
            : prev.settings.layoutMode,
      },
    }));
  }, []);

  const exportData = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importData = useCallback((json: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Backup file does not contain a valid JSON object.' };
      }
      setState(normalizeState(parsed));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON backup file.' };
    }
  }, []);

  const resetAllData = useCallback(() => {
    setState(createDefaultState());
  }, []);

  return {
    state,
    setUserName,
    addTask,
    toggleTask,
    updateTaskText,
    deleteTask,
    incrementTaskPomodoro,
    addFocusMinutes,
    carryOverTasks,
    updateSettings,
    exportData,
    importData,
    resetAllData,
  };
}
