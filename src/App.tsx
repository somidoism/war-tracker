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
import {
  classifyMissingTodoistIds,
  closeTodoistTask,
  createInboxTask,
  deleteTodoistTask,
  fetchInboxTasks,
  reopenTodoistTask,
  updateTodoistTaskContent,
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
    toggleTask,
    completeTask,
    updateTaskText,
    deleteTask,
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
    resetAllData,
  } = useTrackerStore();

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

  // Sync ONLY Todoist Inbox tasks into Today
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
        selectedDateKey === todayKey &&
        state.todoist.token &&
        state.todoist.pushNewTasks
      ) {
        createInboxTask(state.todoist.token, text, state.todoist.inboxProjectId || undefined)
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

  const handleDisconnectTodoist = useCallback(() => {
    updateTodoistConfig({ token: '', inboxProjectId: '', lastSyncedAt: undefined });
    setTodoistError(null);
  }, [updateTodoistConfig]);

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
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            onSelectDate={handleSelectDate}
          />

          <div className="workspace-split">
            <TaskPanel
              selectedDateKey={selectedDateKey}
              todayKey={todayKey}
              tasks={selectedTasks}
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

        {activeView === 'warmap' && <WarMapModule />}
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        focusTodoist={focusTodoist}
        settings={state.settings}
        todoist={state.todoist}
        todoistSyncing={todoistSyncing}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onUpdateTodoist={updateTodoistConfig}
        onConnectAndSyncTodoist={(token) => runTodoistSync(token, true)}
        onDisconnectTodoist={handleDisconnectTodoist}
        onExportData={exportData}
        onImportData={importData}
        onResetAllData={resetAllData}
      />
    </>
  );
}

export default App;
