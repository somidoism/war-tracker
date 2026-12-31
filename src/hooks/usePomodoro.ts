import { useCallback, useEffect, useRef, useState } from 'react';
import type { PomodoroMode, PomodoroSettings } from '../types/tracker';
import { formatClock } from '../utils/date';
import { playCompletionChime } from '../utils/sound';

interface UsePomodoroOptions {
  settings: PomodoroSettings;
  onFocusComplete: (minutes: number) => void;
}

function getDurationSeconds(mode: PomodoroMode, settings: PomodoroSettings): number {
  switch (mode) {
    case 'focus':
      return settings.focusMinutes * 60;
    case 'shortBreak':
      return settings.shortBreakMinutes * 60;
    case 'longBreak':
      return settings.longBreakMinutes * 60;
  }
}

const MODE_LABELS: Record<PomodoroMode, string> = {
  focus: 'Focus',
  shortBreak: 'Short Break',
  longBreak: 'Long Break',
};

export function usePomodoro({ settings, onFocusComplete }: UsePomodoroOptions) {
  const [mode, setMode] = useState<PomodoroMode>('focus');
  const [totalSeconds, setTotalSeconds] = useState<number>(() =>
    getDurationSeconds('focus', settings)
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    getDurationSeconds('focus', settings)
  );
  const [isRunning, setIsRunning] = useState(false);
  const [completedCycles, setCompletedCycles] = useState(0);

  const endTimeRef = useRef<number | null>(null);
  const modeRef = useRef<PomodoroMode>(mode);
  const settingsRef = useRef<PomodoroSettings>(settings);
  const cyclesRef = useRef<number>(completedCycles);
  const onFocusCompleteRef = useRef(onFocusComplete);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    cyclesRef.current = completedCycles;
  }, [completedCycles]);

  useEffect(() => {
    onFocusCompleteRef.current = onFocusComplete;
  }, [onFocusComplete]);

  // Keep timer aligned with updated settings when paused & full
  const prevDurationsRef = useRef({
    focus: settings.focusMinutes,
    shortBreak: settings.shortBreakMinutes,
    longBreak: settings.longBreakMinutes,
  });

  useEffect(() => {
    const prev = prevDurationsRef.current;
    const changed =
      prev.focus !== settings.focusMinutes ||
      prev.shortBreak !== settings.shortBreakMinutes ||
      prev.longBreak !== settings.longBreakMinutes;

    prevDurationsRef.current = {
      focus: settings.focusMinutes,
      shortBreak: settings.shortBreakMinutes,
      longBreak: settings.longBreakMinutes,
    };

    if (changed && !isRunning) {
      const nextDuration = getDurationSeconds(modeRef.current, settings);
      setTotalSeconds(nextDuration);
      setSecondsLeft(nextDuration);
      endTimeRef.current = null;
    }
  }, [settings, isRunning]);

  const advanceAfterComplete = useCallback((triggeredByTimer: boolean) => {
    const currentMode = modeRef.current;
    const currentSettings = settingsRef.current;

    if (triggeredByTimer && currentSettings.soundEnabled) {
      playCompletionChime(currentMode);
    }

    let nextMode: PomodoroMode;
    if (currentMode === 'focus') {
      if (triggeredByTimer) {
        onFocusCompleteRef.current(currentSettings.focusMinutes);
      }
      const nextCycles = cyclesRef.current + 1;
      if (nextCycles >= 4) {
        setCompletedCycles(4);
        nextMode = 'longBreak';
      } else {
        setCompletedCycles(nextCycles);
        nextMode = 'shortBreak';
      }
    } else {
      if (currentMode === 'longBreak') {
        setCompletedCycles(0);
      }
      nextMode = 'focus';
    }

    const nextDuration = getDurationSeconds(nextMode, currentSettings);
    endTimeRef.current = null;
    setIsRunning(false);
    setMode(nextMode);
    setTotalSeconds(nextDuration);
    setSecondsLeft(nextDuration);
  }, []);

  // Wall-clock accurate countdown loop
  useEffect(() => {
    if (!isRunning) return;

    const tick = () => {
      if (endTimeRef.current === null) return;
      const remainingMs = endTimeRef.current - Date.now();
      if (remainingMs <= 0) {
        setSecondsLeft(0);
        advanceAfterComplete(true);
      } else {
        setSecondsLeft(Math.ceil(remainingMs / 1000));
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [isRunning, advanceAfterComplete]);

  // Reflect countdown in tab title when running
  useEffect(() => {
    if (isRunning) {
      document.title = `${formatClock(secondsLeft)} • ${MODE_LABELS[mode]} • War Tracker`;
    } else {
      document.title = 'War Tracker';
    }
    return () => {
      document.title = 'War Tracker';
    };
  }, [isRunning, secondsLeft, mode]);

  const toggleStartPause = useCallback(() => {
    setIsRunning((prev) => {
      if (prev) {
        // Pause: compute exact remaining seconds
        if (endTimeRef.current !== null) {
          const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
          setSecondsLeft(remaining);
        }
        endTimeRef.current = null;
        return false;
      }
      // Start / resume
      setSecondsLeft((current) => {
        const startSeconds = current > 0 ? current : totalSeconds;
        endTimeRef.current = Date.now() + startSeconds * 1000;
        return startSeconds;
      });
      return true;
    });
  }, [totalSeconds]);

  const reset = useCallback(() => {
    const duration = getDurationSeconds(modeRef.current, settingsRef.current);
    endTimeRef.current = null;
    setIsRunning(false);
    setTotalSeconds(duration);
    setSecondsLeft(duration);
  }, []);

  const switchMode = useCallback((nextMode: PomodoroMode) => {
    const duration = getDurationSeconds(nextMode, settingsRef.current);
    endTimeRef.current = null;
    setIsRunning(false);
    setMode(nextMode);
    setTotalSeconds(duration);
    setSecondsLeft(duration);
  }, []);

  const skip = useCallback(() => {
    advanceAfterComplete(false);
  }, [advanceAfterComplete]);

  const adjustMinutes = useCallback((deltaMinutes: number) => {
    if (isRunning) return;
    const minSeconds = 60;
    const maxSeconds = 120 * 60;
    setSecondsLeft((prev) => {
      const next = Math.min(maxSeconds, Math.max(minSeconds, prev + deltaMinutes * 60));
      setTotalSeconds(next);
      return next;
    });
  }, [isRunning]);

  const selectFocusDuration = useCallback((minutes: number) => {
    const safeMinutes = Math.min(120, Math.max(1, Math.round(minutes)));
    const nextSeconds = safeMinutes * 60;
    endTimeRef.current = null;
    setIsRunning(false);
    setMode('focus');
    setTotalSeconds(nextSeconds);
    setSecondsLeft(nextSeconds);
  }, []);

  const progress = totalSeconds > 0 ? Math.min(1, Math.max(0, (totalSeconds - secondsLeft) / totalSeconds)) : 0;

  return {
    mode,
    secondsLeft,
    totalSeconds,
    progress,
    isRunning,
    completedCycles,
    toggleStartPause,
    reset,
    skip,
    switchMode,
    selectFocusDuration,
    adjustMinutes,
  };
}
