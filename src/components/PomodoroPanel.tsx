import { useMemo } from 'react';
import {
  Crosshair,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { PomodoroMode, Task } from '../types/tracker';
import { formatClock } from '../utils/date';

interface PomodoroPanelProps {
  mode: PomodoroMode;
  secondsLeft: number;
  progress: number;
  isRunning: boolean;
  completedCycles: number;
  soundEnabled: boolean;
  activeTask: Task | null;
  onToggleStartPause: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSwitchMode: (mode: PomodoroMode) => void;
  onAdjustMinutes: (delta: number) => void;
  onToggleSound: () => void;
  onClearActiveTask: () => void;
}

const MODE_META: Record<
  PomodoroMode,
  { label: string; shortLabel: string; color: string; glow: string; subtitle: string }
> = {
  focus: {
    label: 'Focus',
    shortLabel: 'Focus',
    color: '#30d158',
    glow: 'rgba(48, 209, 88, 0.45)',
    subtitle: 'Deep work session',
  },
  shortBreak: {
    label: 'Short Break',
    shortLabel: 'Short',
    color: '#64d2ff',
    glow: 'rgba(100, 210, 255, 0.45)',
    subtitle: 'Reset & breathe',
  },
  longBreak: {
    label: 'Long Break',
    shortLabel: 'Long',
    color: '#bf5af2',
    glow: 'rgba(191, 90, 242, 0.45)',
    subtitle: 'Recharge fully',
  },
};

const MODES: readonly PomodoroMode[] = ['focus', 'shortBreak', 'longBreak'];

export function PomodoroPanel({
  mode,
  secondsLeft,
  progress,
  isRunning,
  completedCycles,
  soundEnabled,
  activeTask,
  onToggleStartPause,
  onReset,
  onSkip,
  onSwitchMode,
  onAdjustMinutes,
  onToggleSound,
  onClearActiveTask,
}: PomodoroPanelProps) {
  const meta = MODE_META[mode];

  // SVG gauge geometry
  const size = 220;
  const center = size / 2;
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const ticks = useMemo(() => {
    return Array.from({ length: 60 }).map((_, i) => {
      const angle = (i / 60) * 360 - 90;
      const rad = (angle * Math.PI) / 180;
      const isMajor = i % 5 === 0;
      const innerR = isMajor ? 74 : 78;
      const outerR = 82;
      return {
        i,
        x1: center + Math.cos(rad) * innerR,
        y1: center + Math.sin(rad) * innerR,
        x2: center + Math.cos(rad) * outerR,
        y2: center + Math.sin(rad) * outerR,
        isMajor,
      };
    });
  }, []);

  return (
    <section className="glass-card pomodoro-panel" aria-label="Pomodoro timer">
      <div className="pomodoro-header">
        <h2 className="panel-title">Pomodoro</h2>
        <div className="pomodoro-header-right">
          <div className="mode-pills" role="tablist" aria-label="Timer mode">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                className={`mode-pill ${mode === m ? 'is-active' : ''}`}
                style={mode === m ? { color: MODE_META[m].color } : undefined}
                onClick={() => onSwitchMode(m)}
              >
                {MODE_META[m].shortLabel}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 32, height: 32 }}
            aria-label={soundEnabled ? 'Mute chime' : 'Enable chime'}
            title={soundEnabled ? 'Completion chime on' : 'Completion chime muted'}
            onClick={onToggleSound}
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </div>

      <div className="pomodoro-stage">
        <div className="dial-wrap">
          <svg
            className="dial-svg"
            viewBox={`0 0 ${size} ${size}`}
            aria-hidden="true"
          >
            {/* Dark WatchOS recessed inner disc */}
            <circle
              cx={center}
              cy={center}
              r={radius + 10}
              fill="rgba(7, 9, 13, 0.72)"
              stroke="rgba(255, 255, 255, 0.06)"
              strokeWidth="1"
            />

            {/* 60 fine WatchOS tick marks */}
            {ticks.map((tick) => {
              const tickProgress = tick.i / 60;
              const isActive = tickProgress <= progress && progress > 0;
              return (
                <line
                  key={tick.i}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={
                    isActive
                      ? meta.color
                      : tick.isMajor
                        ? 'rgba(255, 255, 255, 0.24)'
                        : 'rgba(255, 255, 255, 0.09)'
                  }
                  strokeWidth={tick.isMajor ? 2 : 1}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Track ring */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="9"
            />

            {/* Active luminous arc */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={meta.color}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              transform={`rotate(-90 ${center} ${center})`}
              style={{
                filter: `drop-shadow(0 0 8px ${meta.glow})`,
                transition: 'stroke-dashoffset 0.35s linear, stroke 0.25s ease',
              }}
            />
          </svg>

          <div className="dial-center">
            <span className="dial-mode-tag" style={{ color: meta.color }}>
              {meta.label}
            </span>
            <span className="dial-time tabular">{formatClock(secondsLeft)}</span>
            {!isRunning ? (
              <div className="dial-adjusters">
                <button
                  type="button"
                  className="adjust-chip tabular"
                  title="Decrease by 5 minutes"
                  onClick={() => onAdjustMinutes(-5)}
                >
                  −5m
                </button>
                <button
                  type="button"
                  className="adjust-chip tabular"
                  title="Increase by 5 minutes"
                  onClick={() => onAdjustMinutes(5)}
                >
                  +5m
                </button>
              </div>
            ) : (
              <span className="dial-sub">{meta.subtitle}</span>
            )}
          </div>
        </div>

        <div className="pomodoro-info-col">
          {activeTask ? (
            <div className="active-task-pill" title={`Linked task: ${activeTask.text}`}>
              <Crosshair size={13} color={meta.color} style={{ flexShrink: 0 }} />
              <span className="active-task-text">{activeTask.text}</span>
              <button
                type="button"
                className="active-task-clear"
                aria-label="Unlink task"
                onClick={onClearActiveTask}
              >
                <X size={13} />
              </button>
            </div>
          ) : (
            <div className="active-task-pill">
              <Crosshair size={13} color="rgba(220,224,236,0.45)" style={{ flexShrink: 0 }} />
              <span>Select a task&apos;s Focus button to link</span>
            </div>
          )}

          <div className="pomodoro-controls">
            <button
              type="button"
              className="pomo-secondary-btn"
              aria-label="Reset timer"
              title="Reset"
              onClick={onReset}
            >
              <RotateCcw size={17} />
            </button>
            <button
              type="button"
              className={`pomo-primary-btn ${isRunning ? 'is-running' : ''}`}
              onClick={onToggleStartPause}
            >
              {isRunning ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
              <span>{isRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              className="pomo-secondary-btn"
              aria-label="Skip to next interval"
              title="Skip interval"
              onClick={onSkip}
            >
              <SkipForward size={17} />
            </button>
          </div>

          <div className="cycle-pill tabular" title="4 focus rounds trigger a long break">
            <span>Cycle</span>
            <span className="cycle-dots" aria-hidden="true">
              {[0, 1, 2, 3].map((dot) => (
                <span
                  key={dot}
                  className={`cycle-dot ${dot < completedCycles ? 'is-filled' : ''}`}
                />
              ))}
            </span>
            <span>{Math.min(4, completedCycles)}/4</span>
          </div>
        </div>
      </div>
    </section>
  );
}
