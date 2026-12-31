import { useCallback, useEffect, useState } from 'react';
import type { TodoistTask } from '../services/todoist';
import type {
  LayoutMode,
  PomodoroSettings,
  Task,
  ThemeMode,
  TodoistConfig,
  TrackerState,
} from '../types/tracker';
import { isValidTrackerDateKey } from '../utils/date';

const STORAGE_KEY = 'war_tracker_v2';

export const DEFAULT_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  soundEnabled: true,
  layoutMode: 'auto',
  theme: 'light',
  autoLoadRoutines: true,
};

export const DEFAULT_TODOIST: TodoistConfig = {
  token: '',
  inboxProjectId: '',
  pushNewTasks: true,
};

export function createDefaultState(): TrackerState {
  return {
    version: 2,
    userName: 'Louis',
    tasksByDate: {},
    focusMinutesByDate: {},
    dailyNotesByDate: {},
    routines: [],
    settings: { ...DEFAULT_SETTINGS },
    todoist: { ...DEFAULT_TODOIST },
  };
}

function clampMinutes(value: unknown, fallback: number, min = 1, max = 180): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function sanitizeLayoutMode(value: unknown): LayoutMode {
  if (value === 'landscape' || value === 'vertical' || value === 'auto') return value;
  return 'auto';
}

function sanitizeTheme(value: unknown): ThemeMode {
  if (value === 'dark' || value === 'oled') return 'dark';
  return 'light';
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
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
      if (!isValidTrackerDateKey(dateKey) || !Array.isArray(list)) continue;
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
          pinned: t.pinned === true ? true : undefined,
          todoistId: typeof t.todoistId === 'string' && t.todoistId ? t.todoistId : undefined,
          warMapActionId:
            typeof t.warMapActionId === 'string' && t.warMapActionId ? t.warMapActionId : undefined,
          source:
            t.source === 'todoist'
              ? 'todoist'
              : t.source === 'warmap'
                ? 'warmap'
                : 'local',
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
      if (!isValidTrackerDateKey(dateKey)) continue;
      const num = Number(minutes);
      if (Number.isFinite(num) && num > 0) {
        focusMinutesByDate[dateKey] = Math.round(num);
      }
    }
  }

  const dailyNotesByDate: Record<string, string> = {};
  if (obj.dailyNotesByDate && typeof obj.dailyNotesByDate === 'object') {
    for (const [dateKey, note] of Object.entries(
      obj.dailyNotesByDate as Record<string, unknown>
    )) {
      if (!isValidTrackerDateKey(dateKey) || typeof note !== 'string') continue;
      const cleaned = note.trim().slice(0, 180);
      if (cleaned) dailyNotesByDate[dateKey] = cleaned;
    }
  }

  const routines: string[] = [];
  if (Array.isArray(obj.routines)) {
    const seen = new Set<string>();
    for (const item of obj.routines) {
      if (typeof item !== 'string') continue;
      const cleaned = item.trim();
      const key = cleaned.toLowerCase();
      if (!cleaned || seen.has(key)) continue;
      seen.add(key);
      routines.push(cleaned);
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
    theme: sanitizeTheme(rawSettings.theme),
    autoLoadRoutines:
      typeof rawSettings.autoLoadRoutines === 'boolean'
        ? rawSettings.autoLoadRoutines
        : DEFAULT_SETTINGS.autoLoadRoutines,
  };

  const rawTodoist = (obj.todoist ?? {}) as Record<string, unknown>;
  const todoist: TodoistConfig = {
    token: typeof rawTodoist.token === 'string' ? rawTodoist.token.trim() : '',
    inboxProjectId:
      typeof rawTodoist.inboxProjectId === 'string' ? rawTodoist.inboxProjectId.trim() : '',
    pushNewTasks:
      typeof rawTodoist.pushNewTasks === 'boolean'
        ? rawTodoist.pushNewTasks
        : DEFAULT_TODOIST.pushNewTasks,
    lastSyncedAt:
      typeof rawTodoist.lastSyncedAt === 'number' && Number.isFinite(rawTodoist.lastSyncedAt)
        ? rawTodoist.lastSyncedAt
        : undefined,
  };

  const lastAutoLoadedDate =
    typeof obj.lastAutoLoadedDate === 'string' && isValidTrackerDateKey(obj.lastAutoLoadedDate)
      ? obj.lastAutoLoadedDate
      : undefined;

  return {
    version: 2,
    userName,
    tasksByDate,
    focusMinutesByDate,
    dailyNotesByDate,
    routines,
    lastAutoLoadedDate,
    settings,
    todoist,
  };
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
      // Storage full or unavailable
    }
  }, [state]);

  const setUserName = useCallback((name: string) => {
    const cleaned = name.trim().slice(0, 40);
    setState((prev) => ({
      ...prev,
      userName: cleaned || prev.userName || 'Louis',
    }));
  }, []);

  const addTask = useCallback((dateKey: string, text: string): string | null => {
    const trimmed = text.trim();
    if (!trimmed) return null;
    const id = createId();
    const newTask: Task = {
      id,
      text: trimmed,
      completed: false,
      createdAt: Date.now(),
      pomodoros: 0,
      source: 'local',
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
    return id;
  }, []);

  const attachTodoistId = useCallback((dateKey: string, localTaskId: string, todoistId: string) => {
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey];
      if (!existing) return prev;
      return {
        ...prev,
        tasksByDate: {
          ...prev.tasksByDate,
          [dateKey]: existing.map((task) =>
            task.id === localTaskId
              ? {
                  ...task,
                  todoistId: String(todoistId),
                  source: task.warMapActionId ? 'warmap' : 'todoist',
                }
              : task
          ),
        },
      };
    });
  }, []);

  const upsertWarMapTask = useCallback(
    (dateKey: string, warMapActionId: string, text: string, completed = false): string | null => {
      const trimmed = text.trim();
      if (!trimmed || !isValidTrackerDateKey(dateKey)) return null;
      const newId = createId();
      setState((prev) => {
        const existing = prev.tasksByDate[dateKey] ?? [];
        const idx = existing.findIndex((t) => t.warMapActionId === warMapActionId);
        if (idx !== -1) {
          const nextList = existing.map((t, i) =>
            i === idx
              ? {
                  ...t,
                  text: trimmed,
                  completed,
                  completedAt: completed ? t.completedAt ?? Date.now() : undefined,
                }
              : t
          );
          return {
            ...prev,
            tasksByDate: { ...prev.tasksByDate, [dateKey]: nextList },
          };
        }
        const task: Task = {
          id: newId,
          text: trimmed,
          completed,
          createdAt: Date.now(),
          completedAt: completed ? Date.now() : undefined,
          pomodoros: 0,
          warMapActionId,
          source: 'warmap',
        };
        return {
          ...prev,
          tasksByDate: { ...prev.tasksByDate, [dateKey]: [...existing, task] },
        };
      });
      return newId;
    },
    []
  );

  const toggleWarMapTask = useCallback(
    (dateKey: string, warMapActionId: string, text: string, completed: boolean) => {
      if (!isValidTrackerDateKey(dateKey)) return;
      setState((prev) => {
        const existing = prev.tasksByDate[dateKey] ?? [];
        const idx = existing.findIndex((t) => t.warMapActionId === warMapActionId);
        if (idx !== -1) {
          return {
            ...prev,
            tasksByDate: {
              ...prev.tasksByDate,
              [dateKey]: existing.map((t, i) =>
                i === idx
                  ? {
                      ...t,
                      completed,
                      completedAt: completed ? Date.now() : undefined,
                    }
                  : t
              ),
            },
          };
        }
        const task: Task = {
          id: createId(),
          text: text.trim() || 'War Map task',
          completed,
          createdAt: Date.now(),
          completedAt: completed ? Date.now() : undefined,
          pomodoros: 0,
          warMapActionId,
          source: 'warmap',
        };
        return {
          ...prev,
          tasksByDate: { ...prev.tasksByDate, [dateKey]: [...existing, task] },
        };
      });
    },
    []
  );

  const moveWarMapTask = useCallback(
    (
      oldDateKey: string,
      newDateKey: string,
      warMapActionId: string,
      text: string,
      completed: boolean
    ) => {
      if (oldDateKey === newDateKey) return;
      setState((prev) => {
        const nextTasksByDate = { ...prev.tasksByDate };
        const oldList = nextTasksByDate[oldDateKey] ?? [];
        const found = oldList.find((t) => t.warMapActionId === warMapActionId);
        if (found) {
          const remaining = oldList.filter((t) => t.warMapActionId !== warMapActionId);
          if (remaining.length === 0) delete nextTasksByDate[oldDateKey];
          else nextTasksByDate[oldDateKey] = remaining;
        }
        if (isValidTrackerDateKey(newDateKey)) {
          const destList = (nextTasksByDate[newDateKey] ?? []).filter(
            (t) => t.warMapActionId !== warMapActionId
          );
          const moved: Task = found
            ? { ...found, text: text.trim() || found.text, completed }
            : {
                id: createId(),
                text: text.trim() || 'War Map task',
                completed,
                createdAt: Date.now(),
                completedAt: completed ? Date.now() : undefined,
                pomodoros: 0,
                warMapActionId,
                source: 'warmap',
              };
          nextTasksByDate[newDateKey] = [...destList, moved];
        }
        return { ...prev, tasksByDate: nextTasksByDate };
      });
    },
    []
  );

  const removeWarMapTask = useCallback((dateKey: string, warMapActionId: string) => {
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey];
      if (!existing) return prev;
      const filtered = existing.filter((t) => t.warMapActionId !== warMapActionId);
      if (filtered.length === existing.length) return prev;
      const nextTasksByDate = { ...prev.tasksByDate };
      if (filtered.length === 0) delete nextTasksByDate[dateKey];
      else nextTasksByDate[dateKey] = filtered;
      return { ...prev, tasksByDate: nextTasksByDate };
    });
  }, []);

  const toggleTask = useCallback((dateKey: string, taskId: string): void => {
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey];
      if (!existing) return prev;
      const updated = existing.map((task) => {
        if (task.id !== taskId) return task;
        const nextCompleted = !task.completed;
        return {
          ...task,
          completed: nextCompleted,
          completedAt: nextCompleted ? Date.now() : undefined,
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

  const completeTask = useCallback((dateKey: string, taskId: string) => {
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey];
      if (!existing) return prev;
      const target = existing.find((t) => t.id === taskId);
      if (!target || target.completed) return prev;
      return {
        ...prev,
        tasksByDate: {
          ...prev.tasksByDate,
          [dateKey]: existing.map((t) =>
            t.id === taskId ? { ...t, completed: true, completedAt: Date.now() } : t
          ),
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

  const togglePinTask = useCallback((dateKey: string, taskId: string): void => {
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey];
      if (!existing) return prev;
      const target = existing.find((t) => t.id === taskId);
      if (!target) return prev;
      const nextPinned = !target.pinned;
      return {
        ...prev,
        tasksByDate: {
          ...prev.tasksByDate,
          [dateKey]: existing.map((t) => ({
            ...t,
            pinned: t.id === taskId ? (nextPinned ? true : undefined) : undefined,
          })),
        },
      };
    });
  }, []);

  const setDailyNote = useCallback((dateKey: string, note: string): void => {
    if (!isValidTrackerDateKey(dateKey)) return;
    const clipped = note.slice(0, 180);
    setState((prev) => {
      const nextNotes = { ...prev.dailyNotesByDate };
      if (!clipped.trim()) {
        delete nextNotes[dateKey];
      } else {
        nextNotes[dateKey] = clipped;
      }
      return {
        ...prev,
        dailyNotesByDate: nextNotes,
      };
    });
  }, []);

  const deleteTask = useCallback((dateKey: string, taskId: string): void => {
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

  const moveTaskById = useCallback(
    (fromDateKey: string, toDateKey: string, taskId: string): void => {
      if (fromDateKey === toDateKey || !isValidTrackerDateKey(toDateKey)) return;
      setState((prev) => {
        const sourceList = prev.tasksByDate[fromDateKey];
        if (!sourceList) return prev;
        const target = sourceList.find((t) => t.id === taskId);
        if (!target) return prev;

        const nextTasksByDate = { ...prev.tasksByDate };
        const remaining = sourceList.filter((t) => t.id !== taskId);
        if (remaining.length === 0) delete nextTasksByDate[fromDateKey];
        else nextTasksByDate[fromDateKey] = remaining;

        const destList = (nextTasksByDate[toDateKey] ?? []).filter((t) => t.id !== taskId);
        nextTasksByDate[toDateKey] = [...destList, target];

        return {
          ...prev,
          tasksByDate: nextTasksByDate,
        };
      });
    },
    []
  );

  const syncTodoistInboxTasks = useCallback(
    (
      dateKey: string,
      inboxTasks: TodoistTask[],
      inboxProjectId: string,
      options?: {
        ignoreIds?: Set<string>;
        completedIds?: Set<string>;
        removedIds?: Set<string>;
      }
    ) => {
      const ignoreIds = options?.ignoreIds;
      const completedIds = options?.completedIds;
      const removedIds = options?.removedIds;

      setState((prev) => {
        const existing = prev.tasksByDate[dateKey] ?? [];
        const activeById = new Map(inboxTasks.map((t) => [String(t.id), t]));
        const matchedIds = new Set<string>();
        const updated: Task[] = [];

        // Collect Todoist IDs already assigned to other scheduled dates (e.g. future Monthly War Map tasks)
        // so polling Inbox never duplicates a future task onto todayKey.
        const scheduledElsewhereById = new Map<string, string>();
        for (const [otherDate, list] of Object.entries(prev.tasksByDate)) {
          if (otherDate === dateKey) continue;
          for (const item of list) {
            if (item.todoistId) scheduledElsewhereById.set(item.todoistId, otherDate);
          }
        }

        for (const task of existing) {
          if (!task.todoistId) {
            updated.push(task);
            continue;
          }
          if (ignoreIds?.has(task.todoistId)) {
            matchedIds.add(task.todoistId);
            updated.push(task);
            continue;
          }
          const remote = activeById.get(task.todoistId);
          if (remote) {
            matchedIds.add(task.todoistId);
            updated.push({
              ...task,
              text: remote.content,
              completed: false,
              completedAt: undefined,
              source: 'todoist',
            });
            continue;
          }
          // Missing from active Inbox:
          // - If already marked completed locally earlier today, keep it completed.
          if (task.completed) {
            updated.push(task);
            continue;
          }
          // - Only mark completed if Todoist positively confirmed completion!
          if (completedIds?.has(task.todoistId)) {
            updated.push({
              ...task,
              completed: true,
              completedAt: Date.now(),
            });
            continue;
          }
          // - Deleted, moved out of Inbox, or unconfirmed: remove cleanly (never fake-complete!)
          if (removedIds?.has(task.todoistId) || !completedIds) {
            continue;
          }
        }

        const nextTasksByDate = { ...prev.tasksByDate };

        for (const remote of inboxTasks) {
          const remoteId = String(remote.id);
          if (matchedIds.has(remoteId) || ignoreIds?.has(remoteId)) {
            continue;
          }

          // If this Todoist task is already scheduled on another date, update its content in place
          const existingOtherDate = scheduledElsewhereById.get(remoteId);
          if (existingOtherDate) {
            const list = nextTasksByDate[existingOtherDate];
            if (list) {
              nextTasksByDate[existingOtherDate] = list.map((t) =>
                t.todoistId === remoteId ? { ...t, text: remote.content } : t
              );
            }
            continue;
          }

          // If Todoist task has an explicit future due date inside 2027-2028, route it to that future date
          if (remote.dueDate && remote.dueDate > dateKey && isValidTrackerDateKey(remote.dueDate)) {
            const futureList = nextTasksByDate[remote.dueDate] ?? [];
            const normalized = remote.content.trim().toLowerCase();
            const localMatchIdx = futureList.findIndex(
              (t) => !t.todoistId && !t.completed && t.text.trim().toLowerCase() === normalized
            );
            if (localMatchIdx !== -1) {
              nextTasksByDate[remote.dueDate] = futureList.map((t, i) =>
                i === localMatchIdx ? { ...t, todoistId: remoteId } : t
              );
            } else {
              nextTasksByDate[remote.dueDate] = [
                ...futureList,
                {
                  id: createId(),
                  text: remote.content,
                  completed: false,
                  createdAt: Date.now(),
                  pomodoros: 0,
                  todoistId: remoteId,
                  source: 'todoist',
                },
              ];
            }
            continue;
          }

          // Avoid duplicates: link to an existing unlinked incomplete local task with matching text
          const normalized = remote.content.trim().toLowerCase();
          const localMatchIdx = updated.findIndex(
            (t) => !t.todoistId && !t.completed && t.text.trim().toLowerCase() === normalized
          );
          if (localMatchIdx !== -1) {
            updated[localMatchIdx] = {
              ...updated[localMatchIdx],
              todoistId: remoteId,
              source: updated[localMatchIdx].warMapActionId ? 'warmap' : 'todoist',
            };
            matchedIds.add(remoteId);
            continue;
          }

          updated.push({
            id: createId(),
            text: remote.content,
            completed: false,
            createdAt: Date.now(),
            pomodoros: 0,
            todoistId: remoteId,
            source: 'todoist',
          });
        }

        if (updated.length > 0) {
          nextTasksByDate[dateKey] = updated;
        } else {
          delete nextTasksByDate[dateKey];
        }

        return {
          ...prev,
          tasksByDate: nextTasksByDate,
          todoist: {
            ...prev.todoist,
            inboxProjectId,
            lastSyncedAt: Date.now(),
          },
        };
      });
    },
    []
  );

  const updateTodoistConfig = useCallback((partial: Partial<TodoistConfig>) => {
    setState((prev) => ({
      ...prev,
      todoist: {
        ...prev.todoist,
        ...partial,
      },
    }));
  }, []);

  const toggleRoutine = useCallback((text: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    const normalized = cleaned.toLowerCase();
    setState((prev) => {
      const exists = prev.routines.some((r) => r.toLowerCase() === normalized);
      return {
        ...prev,
        routines: exists
          ? prev.routines.filter((r) => r.toLowerCase() !== normalized)
          : [...prev.routines, cleaned],
      };
    });
  }, []);

  const loadRoutinesForDate = useCallback((dateKey: string) => {
    setState((prev) => {
      if (prev.routines.length === 0) return prev;
      const target = prev.tasksByDate[dateKey] ?? [];
      const existingTexts = new Set(target.map((t) => t.text.trim().toLowerCase()));
      const additions: Task[] = [];
      for (const r of prev.routines) {
        const key = r.trim().toLowerCase();
        if (!key || existingTexts.has(key)) continue;
        existingTexts.add(key);
        additions.push({
          id: createId(),
          text: r.trim(),
          completed: false,
          createdAt: Date.now(),
          pomodoros: 0,
          source: 'local',
        });
      }
      if (additions.length === 0) return prev;
      return {
        ...prev,
        tasksByDate: {
          ...prev.tasksByDate,
          [dateKey]: [...target, ...additions],
        },
      };
    });
  }, []);

  const autoLoadRoutinesIfNeeded = useCallback((dateKey: string) => {
    setState((prev) => {
      if (!prev.settings.autoLoadRoutines) return prev;
      if (prev.routines.length === 0) return prev;
      if (prev.lastAutoLoadedDate === dateKey) return prev;
      const existing = prev.tasksByDate[dateKey] ?? [];
      if (existing.length > 0) {
        return { ...prev, lastAutoLoadedDate: dateKey };
      }
      const additions: Task[] = prev.routines
        .map((r) => r.trim())
        .filter(Boolean)
        .map((text) => ({
          id: createId(),
          text,
          completed: false,
          createdAt: Date.now(),
          pomodoros: 0,
          source: 'local',
        }));
      return {
        ...prev,
        lastAutoLoadedDate: dateKey,
        tasksByDate: {
          ...prev.tasksByDate,
          [dateKey]: additions,
        },
      };
    });
  }, []);

  const incrementTaskPomodoro = useCallback((dateKey: string, taskId: string) => {
    setState((prev) => {
      const existing = prev.tasksByDate[dateKey];
      if (!existing) return prev;
      return {
        ...prev,
        tasksByDate: {
          ...prev.tasksByDate,
          [dateKey]: existing.map((task) =>
            task.id === taskId ? { ...task, pomodoros: task.pomodoros + 1 } : task
          ),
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
          source: task.source ?? 'local',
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
        theme:
          partial.theme !== undefined ? sanitizeTheme(partial.theme) : prev.settings.theme,
      },
    }));
  }, []);

  // Strip secret Todoist token from exported JSON backups so sharing backups is safe
  const exportData = useCallback(() => {
    const safeSnapshot = {
      ...state,
      todoist: {
        ...state.todoist,
        token: '',
      },
    };
    return JSON.stringify(safeSnapshot, null, 2);
  }, [state]);

  const importData = useCallback((json: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Backup file does not contain a valid JSON object.' };
      }
      setState((prev) => {
        const next = normalizeState(parsed);
        // Preserve active Todoist token if backup didn't include one
        if (!next.todoist.token && prev.todoist.token) {
          next.todoist.token = prev.todoist.token;
          next.todoist.inboxProjectId = prev.todoist.inboxProjectId;
        }
        return next;
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON backup file.' };
    }
  }, []);

  const hydrateFromObject = useCallback((raw: unknown): boolean => {
    if (!raw || typeof raw !== 'object') return false;
    setState((prev) => {
      const next = normalizeState(raw);
      if (!next.todoist.token && prev.todoist.token) {
        next.todoist.token = prev.todoist.token;
        next.todoist.inboxProjectId = prev.todoist.inboxProjectId;
      }
      return next;
    });
    return true;
  }, []);

  const resetAllData = useCallback(() => {
    setState(createDefaultState());
  }, []);

  return {
    state,
    setUserName,
    addTask,
    attachTodoistId,
    upsertWarMapTask,
    toggleWarMapTask,
    moveWarMapTask,
    removeWarMapTask,
    toggleTask,
    completeTask,
    updateTaskText,
    togglePinTask,
    setDailyNote,
    deleteTask,
    moveTaskById,
    syncTodoistInboxTasks,
    updateTodoistConfig,
    toggleRoutine,
    loadRoutinesForDate,
    autoLoadRoutinesIfNeeded,
    incrementTaskPomodoro,
    addFocusMinutes,
    carryOverTasks,
    updateSettings,
    exportData,
    importData,
    hydrateFromObject,
    resetAllData,
  };
}
