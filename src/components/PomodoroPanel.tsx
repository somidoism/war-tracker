import { memo, useEffect, useMemo } from 'react';
import {
  Check,
  Crosshair,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePomodoro } from '../hooks/usePomodoro';
import type { PomodoroMode, PomodoroSettings, Task } from '../types/tracker';
import { formatClock } from '../utils/date';
import { SegmentedControl } from './SegmentedControl';
import type { SegmentedOption } from './SegmentedControl';

interface PomodoroPanelProps {
  settings: PomodoroSettings;
  settingsOpen: boolean;
  shortcutsDisabled?: boolean;
  activeTask: Task | null;
  onFocusComplete: (minutes: number) => void;
  onToggleSound: () => void;
  onUpdateFocusMinutes: (minutes: number) => void;
  onClearActiveTask: () => void;
  onCompleteActiveTask: () => void;
}

const MODE_LABELS: Record<PomodoroMode, { label: string; subtitle: string }> = {
  focus: { label: 'Focus', subtitle: 'Deep work' },
  shortBreak: { label: 'Short Break', subtitle: 'Breathe & reset' },
  longBreak: { label: 'Long Break', subtitle: 'Recharge' },
};

const MODE_OPTIONS: readonly SegmentedOption<PomodoroMode>[] = [
  { value: 'focus', label: 'Focus' },
  { value: 'shortBreak', label: 'Short' },
  { value: 'longBreak', label: 'Long' },
];

const PRESETS = [25, 50, 90] as const;

export const PomodoroPanel = memo(function PomodoroPanel({
  settings,
  settingsOpen,
  shortcutsDisabled = false,
  activeTask,
  onFocusComplete,
  onToggleSound,
  onUpdateFocusMinutes,
  onClearActiveTask,
  onCompleteActiveTask,
}: PomodoroPanelProps) {
  const {
    mode,
    secondsLeft,
    progress,
    isRunning,
    completedCycles,
    toggleStartPause,
    reset,
    skip,
    switchMode,
    selectFocusDuration,
  } = usePomodoro({
    settings,
    onFocusComplete,
  });

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (settingsOpen || shortcutsDisabled) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'button' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        toggleStartPause();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [settingsOpen, shortcutsDisabled, toggleStartPause]);

  const meta = MODE_LABELS[mode];
  const strokeColor = mode === 'focus' && isRunning ? 'var(--dial-arc-active)' : 'var(--dial-arc)';
  const size = 216;
  const center = size / 2;
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const ticks = useMemo(() => {
    return Array.from({ length: 60 }).map((_, i) => {
      const angle = ((i / 60) * 360 - 90) * (Math.PI / 180);
      const isMajor = i % 5 === 0;
      const innerR = isMajor ? 76 : 80;
      const outerR = 84;
      return {
        i,
        x1: center + Math.cos(angle) * innerR,
        y1: center + Math.sin(angle) * innerR,
        x2: center + Math.cos(angle) * outerR,
        y2: center + Math.sin(angle) * outerR,
        isMajor,
      };
    });
  }, []);

  return (
    <section className="glass-card pomodoro-panel" aria-label="Pomodoro timer">
      <div className="pomodoro-header">
        <h2 className="panel-title">Pomodoro</h2>
        <div className="pomodoro-header-right">
          <SegmentedControl
            options={MODE_OPTIONS}
            value={mode}
            onChange={switchMode}
            ariaLabel="Timer mode"
          />
          <button
            type="button"
            className="glass-pill-btn is-icon"
            style={{ width: 30, height: 30 }}
            aria-label={settings.soundEnabled ? 'Mute sound' : 'Enable sound'}
            title={settings.soundEnabled ? 'Sound cues on' : 'Sound cues muted'}
            onClick={onToggleSound}
          >
            {settings.soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>
        </div>
      </div>

      <div className="pomodoro-stage">
        <div className="dial-wrap">
          <svg className="dial-svg" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
            <circle
              cx={center}
              cy={center}
              r={102}
              fill="var(--dial-face)"
              stroke="var(--dial-track)"
              strokeWidth="1"
            />
            {ticks.map((tick) => {
              const tickProgress = tick.i / 60;
              const isLit = tickProgress <= progress && progress > 0;
              return (
                <line
                  key={tick.i}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={
                    isLit
                      ? strokeColor
                      : tick.isMajor
                        ? 'var(--dial-tick-major)'
                        : 'var(--dial-tick-minor)'
                  }
                  strokeWidth={tick.isMajor ? 1.8 : 1}
                  strokeLinecap="round"
                />
              );
            })}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="var(--dial-track)"
              strokeWidth="6"
            />
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={strokeColor}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              transform={`rotate(-90 ${center} ${center})`}
              style={{
                transition: 'stroke-dashoffset 0.3s linear, stroke 0.2s ease',
              }}
            />
          </svg>

          <div className="dial-center">
            <span className="dial-mode-tag">{meta.label}</span>
            <span className="dial-time tabular">{formatClock(secondsLeft)}</span>
            <span className="dial-sub">{isRunning ? meta.subtitle : 'Ready'}</span>
          </div>
        </div>

        <div className="pomodoro-info-col">
          {activeTask ? (
            <div className="active-task-pill" title={activeTask.text}>
              <Crosshair size={12} style={{ flexShrink: 0 }} />
              <span className="active-task-text">{activeTask.text}</span>
              {!activeTask.completed && (
                <button
                  type="button"
                  className="quick-done-chip"
                  title="Mark linked task done"
                  onClick={onCompleteActiveTask}
                >
                  <Check size={11} strokeWidth={3} />
                  <span>Done</span>
                </button>
              )}
              <button
                type="button"
                className="active-task-clear"
                aria-label="Unlink task"
                onClick={onClearActiveTask}
              >
                <X size={13} />
              </button>
            </div>
          ) : null}

          <div className="pomodoro-controls">
            <button
              type="button"
              className="pomo-secondary-btn"
              aria-label="Reset timer"
              title="Reset"
              onClick={reset}
            >
              <RotateCcw size={16} />
            </button>
            <button
              type="button"
              className={`pomo-primary-btn ${isRunning ? 'is-running' : ''}`}
              onClick={toggleStartPause}
            >
              {isRunning ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
              <span>{isRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              className="pomo-secondary-btn"
              aria-label="Skip interval"
              title="Skip interval"
              onClick={skip}
            >
              <SkipForward size={16} />
            </button>
          </div>

          <div className="pomo-meta-row">
            <div className="preset-pill" aria-label="Focus presets">
              {PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  disabled={isRunning}
                  className={`preset-btn tabular ${settings.focusMinutes === mins ? 'is-active' : ''}`}
                  onClick={() => {
                    onUpdateFocusMinutes(mins);
                    selectFocusDuration(mins);
                  }}
                >
                  {mins}m
                </button>
              ))}
            </div>

            <div className="cycle-pill" title={`${Math.min(4, completedCycles)} of 4 focus rounds`}>
              {[0, 1, 2, 3].map((dot) => (
                <span key={dot} className={`cycle-dot ${dot < completedCycles ? 'is-filled' : ''}`} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
