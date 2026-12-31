import { memo, useEffect, useRef, useState } from 'react';
import { Monitor, MonitorSmartphone, Moon, Pencil, RectangleVertical, Settings, Sun } from 'lucide-react';
import type { LayoutMode, StreakStats, ThemeMode, TrackerYear } from '../types/tracker';
import { PEAK_DAILY_GOAL } from '../utils/consistency';
import { formatFullDate, formatMinutesCompact } from '../utils/date';
import { SegmentedControl } from './SegmentedControl';
import type { SegmentedOption } from './SegmentedControl';

export type AppView = 'tracker' | 'warmap';

interface HeaderBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  userName: string;
  greeting: string;
  onRename: (name: string) => void;
  todayKey: string;
  todayCompleted: number;
  todayFocusMinutes: number;
  yearTotalCompleted: number;
  yearPeakDays: number;
  selectedYear: TrackerYear;
  streaks: StreakStats;
  layoutMode: LayoutMode;
  theme: ThemeMode;
  onChangeLayout: (mode: LayoutMode) => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

const VIEW_OPTIONS: readonly SegmentedOption<AppView>[] = [
  { value: 'tracker', label: 'Tracker', title: 'Daily consistency tracker & Pomodoro' },
  { value: 'warmap', label: 'War Map', title: 'Annual & monthly strategic planning' },
];

const LAYOUT_OPTIONS: readonly SegmentedOption<LayoutMode>[] = [
  { value: 'auto', label: 'Auto', icon: <MonitorSmartphone size={12} />, title: 'Auto detect orientation' },
  { value: 'landscape', label: 'Wide', icon: <Monitor size={12} />, title: 'Wide desktop layout' },
  { value: 'vertical', label: 'Vertical', icon: <RectangleVertical size={12} />, title: 'Vertical portrait layout' },
];

export const HeaderBar = memo(function HeaderBar({
  activeView,
  onChangeView,
  userName,
  greeting,
  onRename,
  todayKey,
  todayCompleted,
  todayFocusMinutes,
  yearTotalCompleted,
  yearPeakDays,
  selectedYear,
  streaks,
  layoutMode,
  theme,
  onChangeLayout,
  onToggleTheme,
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
    if (trimmed) onRename(trimmed);
    else setDraftName(userName);
    setIsEditingName(false);
  };

  const isPeakToday = todayCompleted >= PEAK_DAILY_GOAL;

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
                <Pencil size={13} className="greeting-name-pencil" />
              </button>
            )}
          </h1>
          <div className="greeting-subtitle">
            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>War Tracker</span>
            <span aria-hidden="true">·</span>
            <span className="tabular">{formatFullDate(todayKey)}</span>
          </div>
        </div>

        <div className="header-controls">
          <SegmentedControl
            options={VIEW_OPTIONS}
            value={activeView}
            onChange={onChangeView}
            ariaLabel="Primary view switcher"
            glass
          />

          <div className="inline-meta-pill tabular" aria-label="Today summary">
            <span title={`Best streak: ${streaks.longestStreak} days`}>{streaks.currentStreak}d streak</span>
            <span className="inline-meta-sep" aria-hidden="true">·</span>
            <span className={isPeakToday ? 'inline-meta-peak' : ''}>
              {todayCompleted}/{PEAK_DAILY_GOAL} {isPeakToday ? 'peak' : 'today'}
            </span>
            <span className="inline-meta-sep" aria-hidden="true">·</span>
            <span className="inline-meta-muted">{formatMinutesCompact(todayFocusMinutes)}</span>
          </div>

          <SegmentedControl
            options={LAYOUT_OPTIONS}
            value={layoutMode}
            onChange={onChangeLayout}
            ariaLabel="Monitor layout mode"
            glass
          />

          <button
            type="button"
            className="glass-pill-btn"
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            onClick={onToggleTheme}
          >
            {theme === 'light' ? <Sun size={14} /> : <Moon size={14} />}
            <span>{theme === 'light' ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            className="glass-pill-btn is-icon"
            aria-label="Open settings"
            title="Settings & Todoist Inbox"
            onClick={onOpenSettings}
          >
            <Settings size={15} />
          </button>
        </div>
      </div>

      {/* Serene Liquid Glass 4-Card Strip (Vertical Monitor Mode, Tracker view only) */}
      {activeView === 'tracker' && (
        <div className="vertical-stats-strip" aria-label="Daily summary">
        <div className="glass-card stat-card">
          <span className="stat-card-label">Streak</span>
          <div className="stat-card-value tabular">
            {streaks.currentStreak} {streaks.currentStreak === 1 ? 'day' : 'days'}
          </div>
          <div className="stat-card-sub tabular">Best: {streaks.longestStreak}d</div>
        </div>

        <div className="glass-card stat-card">
          <span className="stat-card-label">Today Goal</span>
          <div className={`stat-card-value tabular ${isPeakToday ? 'is-peak' : ''}`}>
            {todayCompleted} / {PEAK_DAILY_GOAL}
          </div>
          <div className="stat-card-bar" aria-hidden="true">
            {Array.from({ length: PEAK_DAILY_GOAL }).map((_, i) => (
              <span
                key={i}
                className={`stat-card-seg ${
                  i < todayCompleted ? (isPeakToday ? 'is-peak' : 'is-filled') : ''
                }`}
              />
            ))}
          </div>
        </div>

        <div className="glass-card stat-card">
          <span className="stat-card-label">Focus Time</span>
          <div className="stat-card-value tabular">{formatMinutesCompact(todayFocusMinutes)}</div>
          <div className="stat-card-sub">Logged today</div>
        </div>

        <div className="glass-card stat-card">
          <span className="stat-card-label">{selectedYear} Total</span>
          <div className="stat-card-value tabular">{yearTotalCompleted}</div>
          <div className="stat-card-sub tabular">
            {yearPeakDays} peak {yearPeakDays === 1 ? 'day' : 'days'}
          </div>
        </div>
      </div>
      )}
    </header>
  );
});
