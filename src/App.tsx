import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConsistencyGraph } from './components/ConsistencyGraph';
import { DesktopGuard } from './components/DesktopGuard';
import { HeaderBar } from './components/HeaderBar';
import { PomodoroPanel } from './components/PomodoroPanel';
import { SettingsModal } from './components/SettingsModal';
import { TaskPanel } from './components/TaskPanel';
import { usePomodoro } from './hooks/usePomodoro';
import { useTrackerStore } from './hooks/useTrackerStore';
import {
  calculateStreaks,
  countCompleted,
  getTodayKey,
  getYesterdayKey,
  parseDateKey,
} from './utils/date';

export function App() {
  const {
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
  } = useTrackerStore();

  const [todayKey, setTodayKey] = useState<string>(() => getTodayKey());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getTodayKey());
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const addTaskInputRef = useRef<HTMLInputElement>(null);

  // Keep todayKey fresh if left open past midnight
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = getTodayKey();
      if (current !== todayKey) {
        setTodayKey(current);
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [todayKey]);

  const handleFocusComplete = useCallback(
    (minutes: number) => {
      addFocusMinutes(todayKey, minutes);
      if (activeTaskId) {
        // Increment pomodoro count on whichever date holds the linked task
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

  const pomodoro = usePomodoro({
    settings: state.settings,
    onFocusComplete: handleFocusComplete,
  });

  // Available years: current, previous two, plus any years with saved tasks
  const availableYears = useMemo(() => {
    const currentYear = parseDateKey(todayKey).getFullYear();
    const set = new Set<number>([currentYear, currentYear - 1, currentYear - 2]);
    for (const dateKey of Object.keys(state.tasksByDate)) {
      const year = Number(dateKey.slice(0, 4));
      if (Number.isFinite(year) && year >= 2000 && year <= 2100) {
        set.add(year);
      }
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [todayKey, state.tasksByDate]);

  const streaks = useMemo(
    () => calculateStreaks(state.tasksByDate, todayKey),
    [state.tasksByDate, todayKey]
  );

  const todayCompleted = useMemo(
    () => countCompleted(state.tasksByDate[todayKey]),
    [state.tasksByDate, todayKey]
  );

  const yearTotalCompleted = useMemo(() => {
    const prefix = `${selectedYear}-`;
    let total = 0;
    for (const [key, list] of Object.entries(state.tasksByDate)) {
      if (key.startsWith(prefix)) total += countCompleted(list);
    }
    return total;
  }, [selectedYear, state.tasksByDate]);

  const selectedTasks = state.tasksByDate[selectedDateKey] ?? [];
  const yesterdayKey = getYesterdayKey();
  const yesterdayUnfinishedCount = useMemo(() => {
    const yTasks = state.tasksByDate[yesterdayKey] ?? [];
    const todayTexts = new Set(
      (state.tasksByDate[todayKey] ?? []).map((t) => t.text.trim().toLowerCase())
    );
    return yTasks.filter(
      (t) => !t.completed && !todayTexts.has(t.text.trim().toLowerCase())
    ).length;
  }, [state.tasksByDate, yesterdayKey, todayKey]);

  const activeTask = useMemo(() => {
    if (!activeTaskId) return null;
    for (const list of Object.values(state.tasksByDate)) {
      const found = list.find((t) => t.id === activeTaskId);
      if (found) return found;
    }
    return null;
  }, [activeTaskId, state.tasksByDate]);

  // Clear activeTaskId if that task gets deleted
  useEffect(() => {
    if (activeTaskId && !activeTask) {
      setActiveTaskId(null);
    }
  }, [activeTaskId, activeTask]);

  // Global keyboard shortcuts (Space toggles timer, N focuses new task)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || Boolean(target?.isContentEditable);
      if (isTyping) return;

      if (e.code === 'Space' && tag !== 'button') {
        e.preventDefault();
        pomodoro.toggleStartPause();
      } else if ((e.key === 'n' || e.key === 'N') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        addTaskInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [settingsOpen, pomodoro]);

  const handleSelectDate = useCallback((dateKey: string) => {
    setSelectedDateKey(dateKey);
    const year = Number(dateKey.slice(0, 4));
    if (Number.isFinite(year)) {
      setSelectedYear(year);
    }
  }, []);

  const handleBackToToday = useCallback(() => {
    setSelectedDateKey(todayKey);
    setSelectedYear(parseDateKey(todayKey).getFullYear());
  }, [todayKey]);

  return (
    <>
      <div className="ambient-backdrop" aria-hidden="true" />

      <DesktopGuard />

      <main className="app-shell" data-layout={state.settings.layoutMode}>
        <HeaderBar
          userName={state.userName}
          onRename={setUserName}
          todayKey={todayKey}
          todayCompleted={todayCompleted}
          todayFocusMinutes={state.focusMinutesByDate[todayKey] ?? 0}
          yearTotalCompleted={yearTotalCompleted}
          selectedYear={selectedYear}
          streaks={streaks}
          layoutMode={state.settings.layoutMode}
          onChangeLayout={(layoutMode) => updateSettings({ layoutMode })}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <ConsistencyGraph
          selectedYear={selectedYear}
          availableYears={availableYears}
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
            yesterdayUnfinishedCount={yesterdayUnfinishedCount}
            activeTaskId={activeTaskId}
            inputRef={addTaskInputRef}
            onAddTask={(text) => addTask(selectedDateKey, text)}
            onToggleTask={(taskId) => toggleTask(selectedDateKey, taskId)}
            onUpdateTaskText={(taskId, text) => updateTaskText(selectedDateKey, taskId, text)}
            onDeleteTask={(taskId) => deleteTask(selectedDateKey, taskId)}
            onSetActiveTask={setActiveTaskId}
            onBackToToday={handleBackToToday}
            onCarryOver={() => carryOverTasks(yesterdayKey, todayKey)}
          />

          <PomodoroPanel
            mode={pomodoro.mode}
            secondsLeft={pomodoro.secondsLeft}
            progress={pomodoro.progress}
            isRunning={pomodoro.isRunning}
            completedCycles={pomodoro.completedCycles}
            soundEnabled={state.settings.soundEnabled}
            activeTask={activeTask}
            onToggleStartPause={pomodoro.toggleStartPause}
            onReset={pomodoro.reset}
            onSkip={pomodoro.skip}
            onSwitchMode={pomodoro.switchMode}
            onAdjustMinutes={pomodoro.adjustMinutes}
            onToggleSound={() => updateSettings({ soundEnabled: !state.settings.soundEnabled })}
            onClearActiveTask={() => setActiveTaskId(null)}
          />
        </div>
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        settings={state.settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onExportData={exportData}
        onImportData={importData}
        onResetAllData={resetAllData}
      />
    </>
  );
}

export default App;
