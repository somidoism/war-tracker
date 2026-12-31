import { memo, useEffect, useMemo, useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import {
  ArrowRightCircle,
  Check,
  Crosshair,
  Flame,
  Inbox,
  ListChecks,
  NotebookPen,
  Plus,
  RefreshCw,
  RotateCcw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Task } from '../types/tracker';
import { PEAK_DAILY_GOAL } from '../utils/consistency';
import { formatFullDate, formatShortDate } from '../utils/date';

interface TaskPanelProps {
  selectedDateKey: string;
  todayKey: string;
  tasks: Task[];
  dailyNote: string;
  routines: string[];
  yesterdayUnfinishedCount: number;
  activeTaskId: string | null;
  todoistConnected: boolean;
  todoistPushEnabled: boolean;
  todoistSyncing: boolean;
  todoistError: string | null;
  todoistLastSyncedAt?: number;
  inputRef: RefObject<HTMLInputElement | null>;
  onAddTask: (text: string) => void;
  onToggleTask: (taskId: string) => void;
  onUpdateTaskText: (taskId: string, text: string) => void;
  onTogglePinTask: (taskId: string) => void;
  onChangeDailyNote: (note: string) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleRoutine: (text: string) => void;
  onLoadRoutines: () => void;
  onSetActiveTask: (taskId: string | null) => void;
  onBackToToday: () => void;
  onCarryOver: () => void;
  onSyncTodoist: () => void;
  onOpenTodoistSettings: () => void;
}

function formatSyncTime(ts?: number): string {
  if (!ts) return 'Sync Todoist Inbox';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Synced just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `Synced ${mins}m ago`;
  return `Synced ${new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

export const TaskPanel = memo(function TaskPanel({
  selectedDateKey,
  todayKey,
  tasks,
  dailyNote,
  routines,
  yesterdayUnfinishedCount,
  activeTaskId,
  todoistConnected,
  todoistPushEnabled,
  todoistSyncing,
  todoistError,
  todoistLastSyncedAt,
  inputRef,
  onAddTask,
  onToggleTask,
  onUpdateTaskText,
  onTogglePinTask,
  onChangeDailyNote,
  onDeleteTask,
  onToggleRoutine,
  onLoadRoutines,
  onSetActiveTask,
  onBackToToday,
  onCarryOver,
  onSyncTodoist,
  onOpenTodoistSettings,
}: TaskPanelProps) {
  const [newTaskText, setNewTaskText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const isToday = selectedDateKey === todayKey;
  const completedCount = useMemo(
    () => tasks.reduce((sum, t) => sum + (t.completed ? 1 : 0), 0),
    [tasks]
  );
  const isPeak = completedCount >= PEAK_DAILY_GOAL;

  const routineSet = useMemo(
    () => new Set(routines.map((r) => r.trim().toLowerCase())),
    [routines]
  );

  const sortedTasks = useMemo(() => {
    const pinnedIdx = tasks.findIndex((t) => t.pinned);
    if (pinnedIdx <= 0) return tasks;
    const pinned = tasks[pinnedIdx];
    return [pinned, ...tasks.slice(0, pinnedIdx), ...tasks.slice(pinnedIdx + 1)];
  }, [tasks]);

  const missingRoutinesCount = useMemo(() => {
    if (routines.length === 0) return 0;
    const present = new Set(tasks.map((t) => t.text.trim().toLowerCase()));
    return routines.filter((r) => !present.has(r.trim().toLowerCase())).length;
  }, [routines, tasks]);

  useEffect(() => {
    setBannerDismissed(false);
  }, [selectedDateKey]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed) return;
    onAddTask(trimmed);
    setNewTaskText('');
  };

  const commitEdit = () => {
    if (editingId) {
      const trimmed = editingText.trim();
      if (trimmed) onUpdateTaskText(editingId, trimmed);
    }
    setEditingId(null);
    setEditingText('');
  };

  return (
    <section className="glass-card task-panel" aria-label="Daily tasks">
      <div className="task-header">
        <div className="task-title-wrap">
          <h2 className="panel-title">
            {isToday ? "Today's Tasks" : formatShortDate(selectedDateKey)}
          </h2>

          {!isToday && (
            <button type="button" className="chip-btn" onClick={onBackToToday}>
              <RotateCcw size={11} />
              <span>Today</span>
            </button>
          )}

          {isToday &&
            (todoistConnected ? (
              <button
                type="button"
                className={`chip-btn ${todoistError ? 'is-error' : ''}`}
                disabled={todoistSyncing}
                title={todoistError ?? `${formatSyncTime(todoistLastSyncedAt)} (Inbox only)`}
                onClick={onSyncTodoist}
              >
                <RefreshCw size={11} className={todoistSyncing ? 'spin' : undefined} />
                <span>{todoistSyncing ? 'Syncing…' : 'Sync Inbox'}</span>
              </button>
            ) : (
              <button
                type="button"
                className="chip-btn"
                title="Connect your free Todoist Inbox"
                onClick={onOpenTodoistSettings}
              >
                <Inbox size={11} />
                <span>Connect Todoist</span>
              </button>
            ))}

          {missingRoutinesCount > 0 && (
            <button
              type="button"
              className="chip-btn"
              title="Add starred Daily Rituals to this day"
              onClick={onLoadRoutines}
            >
              <Star size={11} fill="currentColor" />
              <span>Rituals ({missingRoutinesCount})</span>
            </button>
          )}
        </div>

        <div className="goal-meter" title={`${completedCount} of ${PEAK_DAILY_GOAL} tasks for peak green`}>
          <div className="goal-segments" aria-hidden="true">
            {Array.from({ length: PEAK_DAILY_GOAL }).map((_, i) => (
              <span
                key={i}
                className={`goal-seg ${
                  i < completedCount ? (isPeak ? 'is-peak' : 'is-filled') : ''
                }`}
              />
            ))}
          </div>
          <span className={`goal-count-pill tabular ${isPeak ? 'is-peak' : ''}`}>
            {completedCount} / {PEAK_DAILY_GOAL}
          </span>
        </div>
      </div>

      {isToday && todoistError && (
        <div className="status-banner is-error">
          <span>{todoistError}</span>
          <button type="button" className="chip-btn" onClick={onOpenTodoistSettings}>
            Settings
          </button>
        </div>
      )}

      {isToday && yesterdayUnfinishedCount > 0 && !bannerDismissed && (
        <div className="status-banner">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ArrowRightCircle size={13} />
            <span>
              {yesterdayUnfinishedCount} unfinished{' '}
              {yesterdayUnfinishedCount === 1 ? 'task' : 'tasks'} from yesterday
            </span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <button type="button" className="chip-btn" onClick={onCarryOver}>
              Carry over
            </button>
            <button
              type="button"
              className="active-task-clear"
              aria-label="Dismiss"
              onClick={() => setBannerDismissed(true)}
            >
              <X size={13} />
            </button>
          </span>
        </div>
      )}

      <div className="task-list apple-scroll">
        {tasks.length === 0 ? (
          <div className="task-empty">
            <div className="task-empty-icon">
              <ListChecks size={19} />
            </div>
            <div className="task-empty-title">
              {isToday ? 'A quiet slate for today' : `Nothing logged on ${formatFullDate(selectedDateKey)}`}
            </div>
            <div className="task-empty-sub">
              Add a task below, or connect your free Todoist Inbox to pull tasks automatically.
              Finish 5 tasks to light up peak green.
            </div>
          </div>
        ) : (
          sortedTasks.map((task) => {
            const isFocused = activeTaskId === task.id;
            const isEditing = editingId === task.id;
            const isRitual = routineSet.has(task.text.trim().toLowerCase());

            return (
              <div
                key={task.id}
                className={`task-item ${task.completed ? 'is-completed' : ''} ${
                  isFocused ? 'is-focused' : ''
                } ${task.pinned ? 'is-pinned' : ''}`}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={task.completed}
                  aria-label={`Mark "${task.text}" as ${task.completed ? 'incomplete' : 'complete'}`}
                  className={`task-checkbox ${task.completed ? 'is-checked' : ''}`}
                  onClick={() => onToggleTask(task.id)}
                >
                  {task.completed && <Check size={13} strokeWidth={3.2} />}
                </button>

                <div className="task-text-wrap">
                  {isEditing ? (
                    <input
                      className="task-edit-input"
                      value={editingText}
                      autoFocus
                      onChange={(e) => setEditingText(e.target.value)}
                      onBlur={commitEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitEdit();
                        } else if (e.key === 'Escape') {
                          setEditingId(null);
                          setEditingText('');
                        }
                      }}
                    />
                  ) : (
                    <>
                      {task.pinned && (
                        <span className="frog-badge" title="Today's #1 Non-Negotiable">
                          #1
                        </span>
                      )}
                      <span
                        className="task-text"
                        title="Double-click to edit"
                        onDoubleClick={() => {
                          setEditingId(task.id);
                          setEditingText(task.text);
                        }}
                      >
                        {task.text}
                      </span>
                      {task.source === 'todoist' && (
                        <span className="inbox-tag" title="Synced with Todoist Inbox">
                          Inbox
                        </span>
                      )}
                      {task.source === 'warmap' && (
                        <span className="inbox-tag" title="Synced from War Map Monthly">
                          War Map
                        </span>
                      )}
                    </>
                  )}
                </div>

                <div className="task-actions">
                  {task.pomodoros > 0 && (
                    <span className="task-pomo-count tabular" title={`${task.pomodoros} Pomodoro rounds`}>
                      {task.pomodoros}×
                    </span>
                  )}
                  <button
                    type="button"
                    className={`task-icon-btn ${task.pinned ? 'is-active is-frog' : ''}`}
                    aria-label={task.pinned ? 'Unpin #1 priority' : 'Pin as #1 Non-Negotiable'}
                    title={task.pinned ? 'Today’s #1 Non-Negotiable (click to unpin)' : 'Set as #1 Non-Negotiable'}
                    onClick={() => onTogglePinTask(task.id)}
                  >
                    <Flame size={13} fill={task.pinned ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    className={`task-icon-btn ${isRitual ? 'is-active' : ''}`}
                    aria-label={isRitual ? 'Remove from Daily Rituals' : 'Star as Daily Ritual'}
                    title={isRitual ? 'Saved Daily Ritual' : 'Star as Daily Ritual'}
                    onClick={() => onToggleRoutine(task.text)}
                  >
                    <Star size={13} fill={isRitual ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    className={`task-focus-btn ${isFocused ? 'is-active' : ''}`}
                    title={isFocused ? 'Unlink from Pomodoro' : 'Link to Pomodoro'}
                    onClick={() => onSetActiveTask(isFocused ? null : task.id)}
                  >
                    <Crosshair size={11} />
                    <span>{isFocused ? 'Focused' : 'Focus'}</span>
                  </button>
                  <button
                    type="button"
                    className="task-icon-btn is-delete"
                    aria-label={`Delete "${task.text}"`}
                    onClick={() => onDeleteTask(task.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="daily-log-bar">
        <NotebookPen size={13} className="daily-log-icon" />
        <input
          type="text"
          className="daily-log-input"
          maxLength={180}
          placeholder={
            isToday
              ? 'One-line log for today… (shows on heatmap hover)'
              : `One-line log for ${formatShortDate(selectedDateKey)}…`
          }
          aria-label="Daily one-line log"
          value={dailyNote}
          onChange={(e) => onChangeDailyNote(e.target.value)}
        />
      </div>

      <form className="add-task-form" onSubmit={handleSubmit}>
        <Plus size={15} color="var(--text-tertiary)" style={{ flexShrink: 0 }} />
        <input
          ref={inputRef}
          type="text"
          className="add-task-input"
          placeholder={
            isToday && todoistConnected && todoistPushEnabled
              ? 'Add a task… (syncs to Todoist Inbox)'
              : 'Add a task… (Press N)'
          }
          value={newTaskText}
          onChange={(e) => setNewTaskText(e.target.value)}
        />
        <button
          type="submit"
          className="add-task-submit"
          disabled={!newTaskText.trim()}
          aria-label="Add task"
        >
          <Plus size={14} strokeWidth={2.6} />
          <span>Add</span>
        </button>
      </form>
    </section>
  );
});
