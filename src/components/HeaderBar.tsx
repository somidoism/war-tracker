import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Monitor,
  MonitorSmartphone,
  Pencil,
  RectangleVertical,
  Settings,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { LayoutMode, StreakStats } from '../types/tracker';
import { PEAK_DAILY_GOAL } from '../utils/consistency';
import { formatFullDate, formatMinutesCompact, getGreeting } from '../utils/date';

interface HeaderBarProps {
  userName: string;
  onRename: (name: string) => void;
  todayKey: string;
  todayCompleted: number;
  todayFocusMinutes: number;
  yearTotalCompleted: number;
  selectedYear: number;
  streaks: StreakStats;
  layoutMode: LayoutMode;
  onChangeLayout: (mode: LayoutMode) => void;
  onOpenSettings: () => void;
}

export function HeaderBar({
  userName,
  onRename,
  todayKey,
  todayCompleted,
  todayFocusMinutes,
  yearTotalCompleted,
  selectedYear,
  streaks,
  layoutMode,
  onChangeLayout,
  onOpenSettings,
}: HeaderBarProps) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(userName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftName(userName);
  }, [userName]);

  useEffect(() => {
    if (isEditingName) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditingName]);

  const commitName = () => {
    const trimmed = draftName.trim();
    if (trimmed) {
      onRename(trimmed);
    } else {
      setDraftName(userName);
    }
    setIsEditingName(false);
  };

  const isPeakToday = todayCompleted >= PEAK_DAILY_GOAL;
  const greeting = getGreeting();

  return (
    <header className="header-section">
      <div className="header-bar">
        <div className="greeting-group">
          <h1 className="greeting-line">
            <span>{greeting},</span>
            {isEditingName ? (
              <input
                ref={inputRef}
                className="greeting-name-input"
                value={draftName}
                maxLength={32}
                aria-label="Edit your name"
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitName();
                  } else if (e.key === 'Escape') {
                    setDraftName(userName);
                    setIsEditingName(false);
                  }
                }}
              />
            ) : (
              <button
                type="button"
                className="greeting-name-btn"
                title="Click to edit your name"
                onClick={() => setIsEditingName(true)}
              >
                <span>{userName}</span>
                <Pencil size={14} className="greeting-name-pencil" />
              </button>
            )}
          </h1>
          <div className="greeting-subtitle">
            <span className="brand-dot" aria-hidden="true" />
            <span style={{ fontWeight: 600, color: 'rgba(245,246,250,0.85)' }}>War Tracker</span>
            <span aria-hidden="true">•</span>
            <span className="tabular">{formatFullDate(todayKey)}</span>
          </div>
        </div>

        <div className="header-controls">
          <div className="header-telemetry-pills">
            <div className="telemetry-pill tabular" title={`Longest streak: ${streaks.longestStreak} days`}>
              <Flame size={15} color={streaks.currentStreak > 0 ? '#ff9f0a' : 'rgba(255,255,255,0.4)'} />
              <span>{streaks.currentStreak}d</span>
              <span className="telemetry-pill-muted">streak</span>
            </div>

            <div
              className={`telemetry-pill tabular ${isPeakToday ? 'is-peak' : ''}`}
              title="Complete 5 tasks today to reach peak green"
            >
              {isPeakToday ? (
                <Sparkles size={15} color="#39d353" />
              ) : (
                <CheckCircle2 size={15} color="#30d158" />
              )}
              <span>
                {todayCompleted}/{PEAK_DAILY_GOAL}
              </span>
              <span className="telemetry-pill-muted">today</span>
            </div>

            <div className="telemetry-pill tabular" title="Focused Pomodoro time today">
              <Clock size={14} color="#64d2ff" />
              <span>{formatMinutesCompact(todayFocusMinutes)}</span>
            </div>
          </div>

          <div className="layout-switcher" role="group" aria-label="Monitor layout">
            <button
              type="button"
              className={`layout-btn ${layoutMode === 'auto' ? 'is-active' : ''}`}
              title="Auto detect wide or vertical monitor"
              onClick={() => onChangeLayout('auto')}
            >
              <MonitorSmartphone size={13} />
              <span>Auto</span>
            </button>
            <button
              type="button"
              className={`layout-btn ${layoutMode === 'landscape' ? 'is-active' : ''}`}
              title="Landscape desktop layout"
              onClick={() => onChangeLayout('landscape')}
            >
              <Monitor size={13} />
              <span>Wide</span>
            </button>
            <button
              type="button"
              className={`layout-btn ${layoutMode === 'vertical' ? 'is-active' : ''}`}
              title="Vertical portrait monitor layout"
              onClick={() => onChangeLayout('vertical')}
            >
              <RectangleVertical size={13} />
              <span>Vertical</span>
            </button>
          </div>

          <button
            type="button"
            className="icon-btn"
            aria-label="Open settings"
            title="Settings & backups"
            onClick={onOpenSettings}
          >
            <Settings size={17} />
          </button>
        </div>
      </div>

      {/* WatchOS/VisionOS 4-tile telemetry bento strip shown in Vertical Monitor mode */}
      <div className="vertical-bento-strip" aria-label="Daily telemetry summary">
        <div className="bento-tile glass-card">
          <div className="bento-label">
            <span>Streak</span>
            <Flame size={14} color={streaks.currentStreak > 0 ? '#ff9f0a' : 'rgba(255,255,255,0.35)'} />
          </div>
          <div className="bento-value-row tabular">
            <span className="bento-value">{streaks.currentStreak}</span>
            <span className="bento-unit">{streaks.currentStreak === 1 ? 'day' : 'days'}</span>
          </div>
          <div className="bento-sub tabular">Best: {streaks.longestStreak}d</div>
        </div>

        <div className="bento-tile glass-card">
          <div className="bento-label">
            <span>Today Goal</span>
            {isPeakToday ? (
              <Sparkles size={14} color="#39d353" />
            ) : (
              <CheckCircle2 size={14} color="#30d158" />
            )}
          </div>
          <div className="bento-value-row tabular">
            <span className="bento-value" style={{ color: isPeakToday ? '#39d353' : undefined }}>
              {todayCompleted}
            </span>
            <span className="bento-unit">/ {PEAK_DAILY_GOAL}</span>
          </div>
          <div className="bento-bar" aria-hidden="true">
            {Array.from({ length: PEAK_DAILY_GOAL }).map((_, i) => (
              <span
                key={i}
                className={`bento-bar-seg ${
                  i < todayCompleted ? (isPeakToday ? 'is-peak' : 'is-filled') : ''
                }`}
              />
            ))}
          </div>
        </div>

        <div className="bento-tile glass-card">
          <div className="bento-label">
            <span>Focus Time</span>
            <Clock size={14} color="#64d2ff" />
          </div>
          <div className="bento-value-row tabular">
            <span className="bento-value">{formatMinutesCompact(todayFocusMinutes)}</span>
          </div>
          <div className="bento-sub">Logged today</div>
        </div>

        <div className="bento-tile glass-card">
          <div className="bento-label">
            <span>{selectedYear} Total</span>
            <Trophy size={14} color="#ffd60a" />
          </div>
          <div className="bento-value-row tabular">
            <span className="bento-value">{yearTotalCompleted}</span>
            <span className="bento-unit">done</span>
          </div>
          <div className="bento-sub tabular">Peak streak: {streaks.peakStreak}d</div>
        </div>
      </div>
    </header>
  );
}
