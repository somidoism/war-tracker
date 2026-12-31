import { useEffect, useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import {
  ArrowRightCircle,
  Check,
  Crosshair,
  ListChecks,
  Plus,
  RotateCcw,
  Sparkles,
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
  yesterdayUnfinishedCount: number;
  activeTaskId: string | null;
  inputRef: RefObject<HTMLInputElement | null>;
  onAddTask: (text: string) => void;
  onToggleTask: (taskId: string) => void;
  onUpdateTaskText: (taskId: string, text: string) => void;
  onDeleteTask: (taskId: string) => void;
  onSetActiveTask: (taskId: string | null) => void;
  onBackToToday: () => void;
  onCarryOver: () => void;
}

export function TaskPanel({
  selectedDateKey,
  todayKey,
  tasks,
  yesterdayUnfinishedCount,
  activeTaskId,
  inputRef,
  onAddTask,
  onToggleTask,
  onUpdateTaskText,
  onDeleteTask,
  onSetActiveTask,
  onBackToToday,
  onCarryOver,
}: TaskPanelProps) {
  const [newTaskText, setNewTaskText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const isToday = selectedDateKey === todayKey;
  const completedCount = tasks.filter((t) => t.completed).length;
  const isPeak = completedCount >= PEAK_DAILY_GOAL;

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

  const startEdit = (task: Task) => {
    setEditingId(task.id);
    setEditingText(task.text);
  };

  const commitEdit = () => {
    if (editingId) {
      const trimmed = editingText.trim();
      if (trimmed) {
        onUpdateTaskText(editingId, trimmed);
      }
    }
    setEditingId(null);
    setEditingText('');
  };

  return (
    <section className="glass-card task-panel" aria-label="Daily tasks">
      <div className="task-header">
        <div className="task-title-wrap">
          <h2 className="panel-title">{isToday ? "Today's Tasks" : formatShortDate(selectedDateKey)}</h2>
          {isToday ? (
            <span className="task-date-subtitle tabular">{tasks.length} logged</span>
          ) : (
            <button type="button" className="back-today-btn" onClick={onBackToToday}>
              <RotateCcw size={12} />
              <span>Today</span>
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
            {isPeak ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Sparkles size={11} />
                {completedCount}/{PEAK_DAILY_GOAL} MAX
              </span>
            ) : (
              `${completedCount}/${PEAK_DAILY_GOAL}`
            )}
          </span>
        </div>
      </div>

      {isToday && yesterdayUnfinishedCount > 0 && !bannerDismissed && (
        <div className="carryover-banner">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <ArrowRightCircle size={14} color="#ff9f0a" />
            <span>
              {yesterdayUnfinishedCount} unfinished{' '}
              {yesterdayUnfinishedCount === 1 ? 'task' : 'tasks'} from yesterday
            </span>
          </span>
          <div className="carryover-actions">
            <button type="button" className="carryover-btn" onClick={onCarryOver}>
              Carry over
            </button>
            <button
              type="button"
              className="carryover-dismiss"
              aria-label="Dismiss reminder"
              onClick={() => setBannerDismissed(true)}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="task-list mac-scroll">
        {tasks.length === 0 ? (
          <div className="task-empty">
            <div className="task-empty-icon">
              <ListChecks size={20} />
            </div>
            <div className="task-empty-title">
              {isToday ? 'Ready for today' : `Nothing logged on ${formatFullDate(selectedDateKey)}`}
            </div>
            <div className="task-empty-sub">
              Add your first mission below. Completing 5 tasks lights up the heatmap to peak green.
            </div>
          </div>
        ) : (
          tasks.map((task) => {
            const isFocused = activeTaskId === task.id;
            const isEditing = editingId === task.id;

            return (
              <div
                key={task.id}
                className={`task-item ${task.completed ? 'is-completed' : ''} ${
                  isFocused ? 'is-focused' : ''
                }`}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={task.completed}
                  aria-label={`Mark "${task.text}" as ${task.completed ? 'incomplete' : 'complete'}`}
                  className={`task-checkbox ${task.completed ? 'is-checked' : ''}`}
                  onClick={() => onToggleTask(task.id)}
                >
                  {task.completed && <Check size={14} strokeWidth={3.2} />}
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
                    <span
                      className="task-text"
                      title="Double-click to edit"
                      onDoubleClick={() => startEdit(task)}
                    >
                      {task.text}
                    </span>
                  )}
                </div>

                <div className="task-actions">
                  {task.pomodoros > 0 && (
                    <span
                      className="task-pomo-count tabular"
                      title={`${task.pomodoros} Pomodoro ${task.pomodoros === 1 ? 'session' : 'sessions'} completed`}
                    >
                      {task.pomodoros}×
                    </span>
                  )}
                  <button
                    type="button"
                    className={`task-focus-btn ${isFocused ? 'is-active' : ''}`}
                    title={isFocused ? 'Unlink from Pomodoro timer' : 'Link to Pomodoro timer'}
                    onClick={() => onSetActiveTask(isFocused ? null : task.id)}
                  >
                    <Crosshair size={12} />
                    <span>{isFocused ? 'Focused' : 'Focus'}</span>
                  </button>
                  <button
                    type="button"
                    className="task-delete-btn"
                    aria-label={`Delete "${task.text}"`}
                    title="Delete task"
                    onClick={() => onDeleteTask(task.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form className="add-task-form" onSubmit={handleSubmit}>
        <Plus size={16} color="rgba(220,224,236,0.5)" style={{ flexShrink: 0 }} />
        <input
          ref={inputRef}
          type="text"
          className="add-task-input"
          placeholder="Add a task… (Press Enter)"
          value={newTaskText}
          onChange={(e) => setNewTaskText(e.target.value)}
        />
        <button
          type="submit"
          className="add-task-submit"
          disabled={!newTaskText.trim()}
          aria-label="Add task"
        >
          <Plus size={15} strokeWidth={2.6} />
          <span>Add</span>
        </button>
      </form>
    </section>
  );
}
