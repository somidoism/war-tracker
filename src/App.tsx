import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConsistencyGraph } from './components/ConsistencyGraph';
import { DesktopGuard } from './components/DesktopGuard';
import { HeaderBar } from './components/HeaderBar';
import type { AppView } from './components/HeaderBar';
import { PomodoroPanel } from './components/PomodoroPanel';
import { SettingsModal } from './components/SettingsModal';
import { TaskPanel } from './components/TaskPanel';
import { WarMapModule } from './components/warMap/WarMapModule';
import { useTrackerStore } from './hooks/useTrackerStore';
import { useWarMapStore } from './hooks/useWarMapStore';
import {
  loadLocalDiskSnapshot,
  saveLocalDiskSnapshot,
} from './services/localPersistence';
import {
  classifyMissingTodoistIds,
  closeTodoistTask,
  createInboxTask,
  deleteTodoistTask,
  fetchInboxTasks,
  reopenTodoistTask,
  updateTodoistTaskContent,
  updateTodoistTaskDueDate,
} from './services/todoist';
import type { TrackerYear } from './types/tracker';
import { PEAK_DAILY_GOAL } from './utils/consistency';
import {
  TRACKER_YEARS,
  calculateStreaks,
  countCompleted,
  getActiveTodayKey,
  getGreeting,
  getPreviousDateKey,
  isValidTrackerDateKey,
} from './utils/date';
import { playCheckSound, playPeakUnlockSound } from './utils/sound';

const AUTO_SYNC_THROTTLE_MS = 5_000;
const BACKGROUND_POLL_MS = 15_000;

export function App() {
  const {
    state,
    setUserName,
    addTask,
    attachTodoistId,
    upsertWarMapTask,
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
  } = useTrackerStore();

  const warMapStore = useWarMapStore();

  // Check synchronously at boot whether this browser origin already had saved data.
  // If empty (new port, new browser, cleared cache, or copied folder to a new laptop),
  // we automatically hydrate from `data/war-tracker-data.json` before enabling disk writes.
  const initialHasLocalTrackerRef = useRef<boolean>(
    typeof window !== 'undefined' && Boolean(window.localStorage.getItem('war_tracker_v2'))
  );
  const initialHasLocalWarMapRef = useRef<boolean>(
    typeof window !== 'undefined' && Boolean(window.localStorage.getItem('war_map_v1'))
  );
  const initialLocalSavedAtRef = useRef<number>(
    typeof window !== 'undefined'
      ? Number(window.localStorage.getItem('war_tracker_last_saved_at') || 0)
      : 0
  );
  const [diskReady, setDiskReady] = useState(false);
  const [diskBackedUpAt, setDiskBackedUpAt] = useState<number | null>(null);
  const latestStatesRef = useRef({ tracker: state, warMap: warMapStore.state });

  useEffect(() => {
    latestStatesRef.current = { tracker: state, warMap: warMapStore.state };
  }, [state, warMapStore.state]);

  // Step 1: Hydrate from local disk file if this browser origin is fresh/empty
  // or if another localhost port/browser saved a newer snapshot to disk.
  useEffect(() => {
    let cancelled = false;
    loadLocalDiskSnapshot()
      .then((snapshot) => {
        if (cancelled) return;
        if (snapshot) {
          const diskIsNewerThanSyncedOrigin =
            initialLocalSavedAtRef.current > 0 &&
            snapshot.savedAt > initialLocalSavedAtRef.current;
          if (!initialHasLocalTrackerRef.current || diskIsNewerThanSyncedOrigin) {
            hydrateFromObject(snapshot.tracker);
          }
          if (!initialHasLocalWarMapRef.current || diskIsNewerThanSyncedOrigin) {
            warMapStore.replaceWarMapState(snapshot.warMap);
          }
          if (
            !initialHasLocalTrackerRef.current ||
            !initialHasLocalWarMapRef.current ||
            diskIsNewerThanSyncedOrigin
          ) {
            try {
              window.localStorage.setItem('war_tracker_last_saved_at', String(snapshot.savedAt));
            } catch {
              // ignore storage errors
            }
          }
          setDiskBackedUpAt(snapshot.savedAt);
        }
      })
      .finally(() => {
        if (!cancelled) setDiskReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [hydrateFromObject, warMapStore.replaceWarMapState]);

  // Step 2: Continuously mirror live Tracker + War Map state to local disk (debounced + atomic)
  useEffect(() => {
    if (!diskReady) return;
    const timer = window.setTimeout(() => {
      void saveLocalDiskSnapshot(state, warMapStore.state).then((ok) => {
        if (ok) {
          const now = Date.now();
          setDiskBackedUpAt(now);
          try {
            window.localStorage.setItem('war_tracker_last_saved_at', String(now));
          } catch {
            // ignore storage errors
          }
        }
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [diskReady, state, warMapStore.state]);

  // Step 3: Flush snapshot on tab hide / window close using keepalive
  useEffect(() => {
    if (!diskReady) return;
    const flush = () => {
      const { tracker, warMap } = latestStatesRef.current;
      void saveLocalDiskSnapshot(tracker, warMap, true);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [diskReady]);

  const [todayKey, setTodayKey] = useState<string>(() => getActiveTodayKey());
  const [greeting, setGreeting] = useState<string>(() => getGreeting());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getActiveTodayKey());
  const [selectedYear, setSelectedYear] = useState<TrackerYear>(() => {
    const yr = Number(getActiveTodayKey().slice(0, 4));
    return (TRACKER_YEARS.includes(yr as TrackerYear) ? yr : 2027) as TrackerYear;
  });
  const [activeView, setActiveView] = useState<AppView>('tracker');
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusTodoist, setFocusTodoist] = useState(false);

  const [todoistSyncing, setTodoistSyncing] = useState(false);
  const [todoistError, setTodoistError] = useState<string | null>(null);
  const lastSyncAttemptRef = useRef(0);
  const inFlightSyncRef = useRef(false);
  const pendingTodoistIdsRef = useRef<Set<string>>(new Set());
  const todayTasksRef = useRef(state.tasksByDate[todayKey] ?? []);
  const todayKeyRef = useRef(todayKey);
  const selectedDateKeyRef = useRef(selectedDateKey);
  const addTaskInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    todayTasksRef.current = state.tasksByDate[todayKey] ?? [];
  }, [state.tasksByDate, todayKey]);

  useEffect(() => {
    todayKeyRef.current = todayKey;
  }, [todayKey]);

  useEffect(() => {
    selectedDateKeyRef.current = selectedDateKey;
  }, [selectedDateKey]);

  // Sync monochrome theme & theme-color meta tag onto <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.settings.theme === 'dark' ? '#090a0d' : '#f2f3f7');
  }, [state.settings.theme]);

  // Auto-load starred Daily Rituals once per new day when enabled and day is empty
  useEffect(() => {
    autoLoadRoutinesIfNeeded(todayKey);
  }, [todayKey, state.settings.autoLoadRoutines, state.routines.length, autoLoadRoutinesIfNeeded]);

  // Live clock check: rolls Today forward at midnight, wake-from-sleep, or tab focus
  const refreshClock = useCallback(() => {
    const nextGreeting = getGreeting();
    setGreeting((prev) => (prev === nextGreeting ? prev : nextGreeting));

    const current = getActiveTodayKey();
    const prevToday = todayKeyRef.current;
    if (current !== prevToday) {
      todayKeyRef.current = current;
      setTodayKey(current);
      if (selectedDateKeyRef.current === prevToday) {
        selectedDateKeyRef.current = current;
        setSelectedDateKey(current);
        const yr = Number(current.slice(0, 4));
        if (yr === 2027 || yr === 2028) setSelectedYear(yr);
      }
    }
  }, []);

  useEffect(() => {
    const id = window.setInterval(refreshClock, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshClock();
    };
    window.addEventListener('focus', refreshClock);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', refreshClock);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshClock]);

  // Global N shortcut focuses add-task input (Tracker view only)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (settingsOpen || activeView !== 'tracker') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
      if ((e.key === 'n' || e.key === 'N') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        addTaskInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [settingsOpen, activeView]);

  // One-time safe migration: move any pre-existing user-created War Map items in 2027-2028
  // into the unified Tracker tasksByDate store so nothing is ever lost and zero mock items pollute real dates.
  const migratedWarMapRef = useRef(false);
  useEffect(() => {
    if (migratedWarMapRef.current) return;
    migratedWarMapRef.current = true;
    for (const yr of TRACKER_YEARS) {
      const yd = warMapStore.state.years[yr];
      if (!yd?.actionItems?.length) continue;
      for (const item of yd.actionItems) {
        if (!isValidTrackerDateKey(item.dateKey)) continue;
        // Skip legacy mock seed rows (createdAt 1..12)
        if (item.createdAt < 1_000_000_000) continue;
        const existing = state.tasksByDate[item.dateKey] ?? [];
        const alreadyPresent = existing.some(
          (t) =>
            t.warMapActionId === item.id ||
            t.text.trim().toLowerCase() === item.text.trim().toLowerCase()
        );
        if (!alreadyPresent) {
          upsertWarMapTask(item.dateKey, item.id, item.text, item.completed);
        }
        warMapStore.deleteActionItem(yr, item.id);
      }
    }
  }, [warMapStore, state.tasksByDate, upsertWarMapTask]);

  // Sync ONLY Todoist Inbox tasks into Today (and explicit future due dates inside 2027-2028)
  const runTodoistSync = useCallback(
    async (
      tokenOverride?: string,
      force = false
    ): Promise<{ ok: boolean; message: string }> => {
      const token = (tokenOverride ?? state.todoist.token).trim();
      if (!token) {
        return { ok: false, message: 'No Todoist API token configured.' };
      }

      if (inFlightSyncRef.current) {
        return { ok: true, message: 'Sync already in progress.' };
      }

      const now = Date.now();
      if (!force && now - lastSyncAttemptRef.current < AUTO_SYNC_THROTTLE_MS) {
        return { ok: true, message: 'Already synced recently.' };
      }
      lastSyncAttemptRef.current = now;
      inFlightSyncRef.current = true;

      setTodoistSyncing(true);
      setTodoistError(null);
      try {
        const knownId = tokenOverride && tokenOverride !== state.todoist.token
          ? undefined
          : state.todoist.inboxProjectId || undefined;
        const result = await fetchInboxTasks(token, knownId);
        if (tokenOverride && tokenOverride !== state.todoist.token) {
          updateTodoistConfig({ token, inboxProjectId: result.inboxProjectId });
        }

        const ignoreIds = new Set(pendingTodoistIdsRef.current);
        const activeIds = new Set(result.tasks.map((t) => String(t.id)));
        const missingIds = todayTasksRef.current
          .filter(
            (t): t is typeof t & { todoistId: string } =>
              Boolean(t.todoistId) &&
              !t.completed &&
              !activeIds.has(t.todoistId!) &&
              !ignoreIds.has(t.todoistId!)
          )
          .map((t) => t.todoistId);

        const { completedIds, removedIds } = await classifyMissingTodoistIds(
          token,
          missingIds,
          result.inboxProjectId
        );

        syncTodoistInboxTasks(todayKey, result.tasks, result.inboxProjectId, {
          ignoreIds,
          completedIds,
          removedIds,
        });

        // Mirror Todoist-driven completions & deletions back to linked War Map Monthly items
        const yearNum = Number(todayKey.slice(0, 4));
        for (const t of todayTasksRef.current) {
          if (!t.todoistId || !t.warMapActionId) continue;
          if (completedIds.has(t.todoistId)) {
            warMapStore.setActionItemCompleted(yearNum, t.warMapActionId, true);
          } else if (removedIds.has(t.todoistId)) {
            warMapStore.deleteActionItem(yearNum, t.warMapActionId);
          }
        }
        return {
          ok: true,
          message: `Connected · Synced ${result.tasks.length} Inbox ${
            result.tasks.length === 1 ? 'task' : 'tasks'
          }.`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to sync Todoist Inbox.';
        setTodoistError(msg);
        return { ok: false, message: msg };
      } finally {
        inFlightSyncRef.current = false;
        setTodoistSyncing(false);
      }
    },
    [
      state.todoist.token,
      state.todoist.inboxProjectId,
      todayKey,
      syncTodoistInboxTasks,
      updateTodoistConfig,
      warMapStore,
    ]
  );

  // Auto-sync on mount, every 15s while visible, and on window focus/visibility
  useEffect(() => {
    if (!state.todoist.token) return;
    void runTodoistSync(undefined, false);
    const handleFocus = () => {
      void runTodoistSync(undefined, false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runTodoistSync(undefined, false);
      }
    };
    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runTodoistSync(undefined, false);
      }
    }, BACKGROUND_POLL_MS);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(pollId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [state.todoist.token, runTodoistSync]);

  const streaks = useMemo(
    () => calculateStreaks(state.tasksByDate, todayKey),
    [state.tasksByDate, todayKey]
  );

  const todayCompleted = useMemo(
    () => countCompleted(state.tasksByDate[todayKey]),
    [state.tasksByDate, todayKey]
  );

  const yearStats = useMemo(() => {
    const prefix = `${selectedYear}-`;
    let total = 0;
    let peakDays = 0;
    for (const [key, list] of Object.entries(state.tasksByDate)) {
      if (!key.startsWith(prefix)) continue;
      const c = countCompleted(list);
      total += c;
      if (c >= PEAK_DAILY_GOAL) peakDays += 1;
    }
    return { total, peakDays };
  }, [selectedYear, state.tasksByDate]);

  const selectedTasks = state.tasksByDate[selectedDateKey] ?? [];
  const previousKey = useMemo(() => getPreviousDateKey(todayKey), [todayKey]);

  const yesterdayUnfinishedCount = useMemo(() => {
    if (!previousKey) return 0;
    const prevTasks = state.tasksByDate[previousKey] ?? [];
    const todayTexts = new Set(
      (state.tasksByDate[todayKey] ?? []).map((t) => t.text.trim().toLowerCase())
    );
    return prevTasks.filter((t) => !t.completed && !todayTexts.has(t.text.trim().toLowerCase())).length;
  }, [state.tasksByDate, previousKey, todayKey]);

  const activeTask = useMemo(() => {
    if (!activeTaskId) return null;
    for (const list of Object.values(state.tasksByDate)) {
      const found = list.find((t) => t.id === activeTaskId);
      if (found) return found;
    }
    return null;
  }, [activeTaskId, state.tasksByDate]);

  useEffect(() => {
    if (activeTaskId && !activeTask) setActiveTaskId(null);
  }, [activeTaskId, activeTask]);

  const handleAddTask = useCallback(
    (text: string) => {
      const localId = addTask(selectedDateKey, text);
      if (
        localId &&
        selectedDateKey >= todayKey &&
        state.todoist.token &&
        state.todoist.pushNewTasks
      ) {
        createInboxTask(
          state.todoist.token,
          text,
          state.todoist.inboxProjectId || undefined,
          selectedDateKey > todayKey ? selectedDateKey : undefined
        )
          .then((created) => {
            if (created?.id) attachTodoistId(selectedDateKey, localId, String(created.id));
          })
          .catch((err) => {
            setTodoistError(err instanceof Error ? err.message : 'Could not push task to Todoist.');
          });
      }
    },
    [
      addTask,
      selectedDateKey,
      todayKey,
      state.todoist.token,
      state.todoist.pushNewTasks,
      state.todoist.inboxProjectId,
      attachTodoistId,
    ]
  );

  const handleToggleTask = useCallback(
    (taskId: string) => {
      const list = state.tasksByDate[selectedDateKey] ?? [];
      const target = list.find((t) => t.id === taskId);
      if (!target) return;

      const prevCount = countCompleted(list);
      const nextCompleted = !target.completed;
      const todoistId = target.todoistId;

      toggleTask(selectedDateKey, taskId);

      if (target.warMapActionId) {
        warMapStore.setActionItemCompleted(
          Number(selectedDateKey.slice(0, 4)),
          target.warMapActionId,
          nextCompleted
        );
      }

      if (state.settings.soundEnabled && nextCompleted) {
        if (prevCount + 1 === PEAK_DAILY_GOAL) playPeakUnlockSound();
        else playCheckSound();
      }
      if (todoistId && state.todoist.token) {
        pendingTodoistIdsRef.current.add(todoistId);
        const op = nextCompleted ? closeTodoistTask : reopenTodoistTask;
        op(state.todoist.token, todoistId)
          .catch((err) => {
            setTodoistError(err instanceof Error ? err.message : 'Failed to update task in Todoist.');
          })
          .finally(() => {
            pendingTodoistIdsRef.current.delete(todoistId);
          });
      }
    },
    [
      selectedDateKey,
      state.tasksByDate,
      state.settings.soundEnabled,
      state.todoist.token,
      toggleTask,
    ]
  );

  const handleUpdateTaskText = useCallback(
    (taskId: string, text: string) => {
      const target = (state.tasksByDate[selectedDateKey] ?? []).find((t) => t.id === taskId);
      updateTaskText(selectedDateKey, taskId, text);
      if (target?.warMapActionId) {
        warMapStore.updateActionItem(
          Number(selectedDateKey.slice(0, 4)),
          target.warMapActionId,
          text
        );
      }
      const todoistId = target?.todoistId;
      if (todoistId && state.todoist.token) {
        pendingTodoistIdsRef.current.add(todoistId);
        updateTodoistTaskContent(state.todoist.token, todoistId, text)
          .catch((err) => {
            setTodoistError(err instanceof Error ? err.message : 'Failed to rename task in Todoist.');
          })
          .finally(() => {
            pendingTodoistIdsRef.current.delete(todoistId);
          });
      }
    },
    [selectedDateKey, state.tasksByDate, state.todoist.token, updateTaskText]
  );

  const handleDeleteTask = useCallback(
    (taskId: string) => {
      const target = (state.tasksByDate[selectedDateKey] ?? []).find((t) => t.id === taskId);
      const removedTodoistId = target?.todoistId;
      deleteTask(selectedDateKey, taskId);
      if (target?.warMapActionId) {
        warMapStore.deleteActionItem(
          Number(selectedDateKey.slice(0, 4)),
          target.warMapActionId
        );
      }
      if (removedTodoistId && state.todoist.token) {
        pendingTodoistIdsRef.current.add(removedTodoistId);
        deleteTodoistTask(state.todoist.token, removedTodoistId)
          .catch((err) => {
            setTodoistError(err instanceof Error ? err.message : 'Failed to delete task in Todoist.');
          })
          .finally(() => {
            pendingTodoistIdsRef.current.delete(removedTodoistId);
          });
      }
    },
    [selectedDateKey, state.tasksByDate, state.todoist.token, deleteTask]
  );

  const handleFocusComplete = useCallback(
    (minutes: number) => {
      addFocusMinutes(todayKey, minutes);
      if (activeTaskId) {
        for (const [dateKey, list] of Object.entries(state.tasksByDate)) {
          if (list.some((task) => task.id === activeTaskId)) {
            incrementTaskPomodoro(dateKey, activeTaskId);
            break;
          }
        }
      }
    },
    [addFocusMinutes, todayKey, activeTaskId, state.tasksByDate, incrementTaskPomodoro]
  );

  const handleCompleteActiveTask = useCallback(() => {
    if (!activeTaskId) return;
    for (const [dateKey, list] of Object.entries(state.tasksByDate)) {
      const target = list.find((t) => t.id === activeTaskId);
      if (target && !target.completed) {
        const prevCount = countCompleted(list);
        completeTask(dateKey, activeTaskId);
        if (target.warMapActionId) {
          warMapStore.setActionItemCompleted(
            Number(dateKey.slice(0, 4)),
            target.warMapActionId,
            true
          );
        }
        if (state.settings.soundEnabled) {
          if (prevCount + 1 === PEAK_DAILY_GOAL) playPeakUnlockSound();
          else playCheckSound();
        }
        if (target.todoistId && state.todoist.token) {
          const todoistId = target.todoistId;
          pendingTodoistIdsRef.current.add(todoistId);
          closeTodoistTask(state.todoist.token, todoistId)
            .catch((err) => {
              setTodoistError(err instanceof Error ? err.message : 'Failed to close task in Todoist.');
            })
            .finally(() => {
              pendingTodoistIdsRef.current.delete(todoistId);
            });
        }
        break;
      }
    }
  }, [activeTaskId, state.tasksByDate, state.settings.soundEnabled, state.todoist.token, completeTask]);

  const handleSelectDate = useCallback((dateKey: string) => {
    setSelectedDateKey(dateKey);
    const yr = Number(dateKey.slice(0, 4));
    if (yr === 2027 || yr === 2028) setSelectedYear(yr);
  }, []);

  const handleBackToToday = useCallback(() => {
    setSelectedDateKey(todayKey);
    const yr = Number(todayKey.slice(0, 4));
    setSelectedYear((yr === 2028 ? 2028 : 2027) as TrackerYear);
  }, [todayKey]);

  const handleToggleTheme = useCallback(() => {
    updateSettings({ theme: state.settings.theme === 'light' ? 'dark' : 'light' });
  }, [state.settings.theme, updateSettings]);

  const handleOpenSettings = useCallback((openTodoist = false) => {
    setFocusTodoist(openTodoist);
    setSettingsOpen(true);
  }, []);

  const handleExportFullBackup = useCallback(() => {
    const trackerSnapshot = JSON.parse(exportData());
    return JSON.stringify(
      {
        bundleVersion: 1,
        exportedAt: new Date().toISOString(),
        tracker: trackerSnapshot,
        warMap: warMapStore.state,
      },
      null,
      2
    );
  }, [exportData, warMapStore.state]);

  const handleImportFullBackup = useCallback(
    (rawJson: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, error: 'Backup file does not contain a valid JSON object.' };
        }
        // New unified bundle format: { bundleVersion: 1, tracker, warMap }
        if (parsed.tracker && typeof parsed.tracker === 'object') {
          const trackerRes = importData(JSON.stringify(parsed.tracker));
          if (!trackerRes.ok) return trackerRes;
          if (parsed.warMap) {
            warMapStore.replaceWarMapState(parsed.warMap);
          }
          return { ok: true };
        }
        // Backward compatibility: legacy Tracker-only backup
        return importData(rawJson);
      } catch {
        return { ok: false, error: 'Could not parse JSON backup file.' };
      }
    },
    [importData, warMapStore]
  );

  const handleDisconnectTodoist = useCallback(() => {
    updateTodoistConfig({ token: '', inboxProjectId: '', lastSyncedAt: undefined });
    setTodoistError(null);
  }, [updateTodoistConfig]);

  // ---------- Unified Monthly War Map ↔ Tracker + Consistency Graph + Todoist Sync ----------
  const handleWarMapAddAction = useCallback(
    (dateKey: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      if (isValidTrackerDateKey(dateKey)) {
        const localTaskId = addTask(dateKey, trimmed);
        if (localTaskId && dateKey >= todayKey && state.todoist.token && state.todoist.pushNewTasks) {
          createInboxTask(
            state.todoist.token,
            trimmed,
            state.todoist.inboxProjectId || undefined,
            dateKey > todayKey ? dateKey : undefined
          )
            .then((remote) => {
              if (remote?.id) {
                attachTodoistId(dateKey, localTaskId, String(remote.id));
              }
            })
            .catch((err) => {
              setTodoistError(
                err instanceof Error ? err.message : 'Could not push War Map task to Todoist.'
              );
            });
        }
        return;
      }

      warMapStore.addActionItem(dateKey, trimmed);
    },
    [
      addTask,
      todayKey,
      state.todoist.token,
      state.todoist.pushNewTasks,
      state.todoist.inboxProjectId,
      attachTodoistId,
      warMapStore,
    ]
  );

  const handleWarMapToggleAction = useCallback(
    (year: number, dateKey: string, itemId: string) => {
      if (isValidTrackerDateKey(dateKey)) {
        const list = state.tasksByDate[dateKey] ?? [];
        const target = list.find((t) => t.id === itemId);
        if (!target) return;

        const prevCount = countCompleted(list);
        const nextCompleted = !target.completed;
        const todoistId = target.todoistId;

        toggleTask(dateKey, itemId);

        if (state.settings.soundEnabled && nextCompleted) {
          if (prevCount + 1 === PEAK_DAILY_GOAL) playPeakUnlockSound();
          else playCheckSound();
        }
        if (todoistId && state.todoist.token) {
          pendingTodoistIdsRef.current.add(todoistId);
          const op = nextCompleted ? closeTodoistTask : reopenTodoistTask;
          op(state.todoist.token, todoistId)
            .catch((err) => {
              setTodoistError(
                err instanceof Error ? err.message : 'Failed to update task in Todoist.'
              );
            })
            .finally(() => {
              pendingTodoistIdsRef.current.delete(todoistId);
            });
        }
        return;
      }

      warMapStore.toggleActionItem(year, itemId);
    },
    [
      state.tasksByDate,
      state.settings.soundEnabled,
      state.todoist.token,
      toggleTask,
      warMapStore,
    ]
  );

  const handleWarMapUpdateAction = useCallback(
    (year: number, dateKey: string, itemId: string, text: string) => {
      if (isValidTrackerDateKey(dateKey)) {
        const target = (state.tasksByDate[dateKey] ?? []).find((t) => t.id === itemId);
        updateTaskText(dateKey, itemId, text);
        const todoistId = target?.todoistId;
        if (todoistId && state.todoist.token) {
          pendingTodoistIdsRef.current.add(todoistId);
          updateTodoistTaskContent(state.todoist.token, todoistId, text)
            .catch((err) => {
              setTodoistError(
                err instanceof Error ? err.message : 'Failed to rename task in Todoist.'
              );
            })
            .finally(() => {
              pendingTodoistIdsRef.current.delete(todoistId);
            });
        }
        return;
      }

      warMapStore.updateActionItem(year, itemId, text);
    },
    [state.tasksByDate, state.todoist.token, updateTaskText, warMapStore]
  );

  const handleWarMapRescheduleAction = useCallback(
    (sourceYear: number, sourceDateKey: string, itemId: string, targetDateKey: string) => {
      if (sourceDateKey === targetDateKey) return;
      const srcInTracker = isValidTrackerDateKey(sourceDateKey);
      const dstInTracker = isValidTrackerDateKey(targetDateKey);

      if (srcInTracker && dstInTracker) {
        const target = (state.tasksByDate[sourceDateKey] ?? []).find((t) => t.id === itemId);
        moveTaskById(sourceDateKey, targetDateKey, itemId);
        if (target?.todoistId && state.todoist.token) {
          const todoistId = target.todoistId;
          pendingTodoistIdsRef.current.add(todoistId);
          updateTodoistTaskDueDate(state.todoist.token, todoistId, targetDateKey)
            .catch((err) => {
              setTodoistError(
                err instanceof Error ? err.message : 'Failed to reschedule task in Todoist.'
              );
            })
            .finally(() => {
              pendingTodoistIdsRef.current.delete(todoistId);
            });
        }
        return;
      }

      if (srcInTracker && !dstInTracker) {
        const target = (state.tasksByDate[sourceDateKey] ?? []).find((t) => t.id === itemId);
        if (target) {
          deleteTask(sourceDateKey, itemId);
          warMapStore.addActionItem(targetDateKey, target.text);
        }
        return;
      }

      if (!srcInTracker && dstInTracker) {
        const yd = warMapStore.getYearData(sourceYear);
        const item = yd.actionItems.find((it) => it.id === itemId);
        if (item) {
          warMapStore.deleteActionItem(sourceYear, itemId);
          addTask(targetDateKey, item.text);
        }
        return;
      }

      warMapStore.rescheduleActionItem(sourceYear, itemId, targetDateKey);
    },
    [
      state.tasksByDate,
      state.todoist.token,
      moveTaskById,
      deleteTask,
      addTask,
      warMapStore,
    ]
  );

  const handleWarMapDeleteAction = useCallback(
    (year: number, dateKey: string, itemId: string) => {
      if (isValidTrackerDateKey(dateKey)) {
        const target = (state.tasksByDate[dateKey] ?? []).find((t) => t.id === itemId);
        // Deleting strictly removes the task without counting it as completed
        deleteTask(dateKey, itemId);
        const todoistId = target?.todoistId;
        if (todoistId && state.todoist.token) {
          pendingTodoistIdsRef.current.add(todoistId);
          deleteTodoistTask(state.todoist.token, todoistId)
            .catch((err) => {
              setTodoistError(
                err instanceof Error ? err.message : 'Failed to delete task in Todoist.'
              );
            })
            .finally(() => {
              pendingTodoistIdsRef.current.delete(todoistId);
            });
        }
        return;
      }

      warMapStore.deleteActionItem(year, itemId);
    },
    [state.tasksByDate, state.todoist.token, deleteTask, warMapStore]
  );

  return (
    <>
      <div className="ambient-backdrop" aria-hidden="true" />
      <DesktopGuard />

      <main className="app-shell" data-layout={state.settings.layoutMode}>
        <HeaderBar
          activeView={activeView}
          onChangeView={setActiveView}
          userName={state.userName}
          greeting={greeting}
          onRename={setUserName}
          todayKey={todayKey}
          todayCompleted={todayCompleted}
          todayFocusMinutes={state.focusMinutesByDate[todayKey] ?? 0}
          yearTotalCompleted={yearStats.total}
          yearPeakDays={yearStats.peakDays}
          selectedYear={selectedYear}
          streaks={streaks}
          layoutMode={state.settings.layoutMode}
          theme={state.settings.theme}
          onChangeLayout={(layoutMode) => updateSettings({ layoutMode })}
          onToggleTheme={handleToggleTheme}
          onOpenSettings={() => handleOpenSettings(false)}
        />

        <div style={activeView === 'tracker' ? { display: 'contents' } : { display: 'none' }}>
          <ConsistencyGraph
            selectedYear={selectedYear}
            onSelectYear={setSelectedYear}
            tasksByDate={state.tasksByDate}
            focusMinutesByDate={state.focusMinutesByDate}
            dailyNotesByDate={state.dailyNotesByDate}
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            onSelectDate={handleSelectDate}
          />

          <div className="workspace-split">
            <TaskPanel
              selectedDateKey={selectedDateKey}
              todayKey={todayKey}
              tasks={selectedTasks}
              dailyNote={state.dailyNotesByDate[selectedDateKey] ?? ''}
              routines={state.routines}
              yesterdayUnfinishedCount={yesterdayUnfinishedCount}
              activeTaskId={activeTaskId}
              todoistConnected={Boolean(state.todoist.token)}
              todoistPushEnabled={state.todoist.pushNewTasks}
              todoistSyncing={todoistSyncing}
              todoistError={todoistError}
              todoistLastSyncedAt={state.todoist.lastSyncedAt}
              inputRef={addTaskInputRef}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onUpdateTaskText={handleUpdateTaskText}
              onTogglePinTask={(taskId) => togglePinTask(selectedDateKey, taskId)}
              onChangeDailyNote={(note) => setDailyNote(selectedDateKey, note)}
              onDeleteTask={handleDeleteTask}
              onToggleRoutine={toggleRoutine}
              onLoadRoutines={() => loadRoutinesForDate(selectedDateKey)}
              onSetActiveTask={setActiveTaskId}
              onBackToToday={handleBackToToday}
              onCarryOver={() => previousKey && carryOverTasks(previousKey, todayKey)}
              onSyncTodoist={() => void runTodoistSync(undefined, true)}
              onOpenTodoistSettings={() => handleOpenSettings(true)}
            />

            <PomodoroPanel
              settings={state.settings}
              settingsOpen={settingsOpen}
              shortcutsDisabled={activeView !== 'tracker'}
              activeTask={activeTask}
              onFocusComplete={handleFocusComplete}
              onToggleSound={() => updateSettings({ soundEnabled: !state.settings.soundEnabled })}
              onUpdateFocusMinutes={(focusMinutes) => updateSettings({ focusMinutes })}
              onClearActiveTask={() => setActiveTaskId(null)}
              onCompleteActiveTask={handleCompleteActiveTask}
            />
          </div>
        </div>

        {activeView === 'warmap' && (
          <WarMapModule
            store={warMapStore}
            trackerTasksByDate={state.tasksByDate}
            focusMinutesByDate={state.focusMinutesByDate}
            onAddMonthlyAction={handleWarMapAddAction}
            onToggleMonthlyAction={handleWarMapToggleAction}
            onUpdateMonthlyAction={handleWarMapUpdateAction}
            onDeleteMonthlyAction={handleWarMapDeleteAction}
            onRescheduleMonthlyAction={handleWarMapRescheduleAction}
          />
        )}
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        focusTodoist={focusTodoist}
        settings={state.settings}
        todoist={state.todoist}
        todoistSyncing={todoistSyncing}
        diskBackedUpAt={diskBackedUpAt}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onUpdateTodoist={updateTodoistConfig}
        onConnectAndSyncTodoist={(token) => runTodoistSync(token, true)}
        onDisconnectTodoist={handleDisconnectTodoist}
        onExportData={handleExportFullBackup}
        onImportData={handleImportFullBackup}
        onResetAllData={resetAllData}
      />
    </>
  );
}

export default App;
