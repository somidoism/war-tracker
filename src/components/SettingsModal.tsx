import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  Download,
  Inbox,
  RefreshCw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { PomodoroSettings, ThemeMode, TodoistConfig } from '../types/tracker';
import { getActiveTodayKey } from '../utils/date';
import { SegmentedControl } from './SegmentedControl';
import type { SegmentedOption } from './SegmentedControl';

interface SettingsModalProps {
  isOpen: boolean;
  focusTodoist: boolean;
  settings: PomodoroSettings;
  todoist: TodoistConfig;
  todoistSyncing: boolean;
  diskBackedUpAt: number | null;
  onClose: () => void;
  onUpdateSettings: (partial: Partial<PomodoroSettings>) => void;
  onUpdateTodoist: (partial: Partial<TodoistConfig>) => void;
  onConnectAndSyncTodoist: (token: string) => Promise<{ ok: boolean; message: string }>;
  onDisconnectTodoist: () => void;
  onExportData: () => string;
  onImportData: (json: string) => { ok: boolean; error?: string };
  onResetAllData: () => void;
}

const THEME_OPTIONS: readonly SegmentedOption<ThemeMode>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function SettingsModal({
  isOpen,
  focusTodoist,
  settings,
  todoist,
  todoistSyncing,
  diskBackedUpAt,
  onClose,
  onUpdateSettings,
  onUpdateTodoist,
  onConnectAndSyncTodoist,
  onDisconnectTodoist,
  onExportData,
  onImportData,
  onResetAllData,
}: SettingsModalProps) {
  const [tokenDraft, setTokenDraft] = useState(todoist.token);
  const [todoistStatus, setTodoistStatus] = useState<{ text: string; isError?: boolean } | null>(null);
  const [status, setStatus] = useState<{ text: string; isError?: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [focusDraft, setFocusDraft] = useState(String(settings.focusMinutes));
  const [shortDraft, setShortDraft] = useState(String(settings.shortBreakMinutes));
  const [longDraft, setLongDraft] = useState(String(settings.longBreakMinutes));

  const fileInputRef = useRef<HTMLInputElement>(null);
  const tokenInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setStatus(null);
      setTodoistStatus(null);
      setConfirmReset(false);
      return;
    }
    setTokenDraft(todoist.token);
    setFocusDraft(String(settings.focusMinutes));
    setShortDraft(String(settings.shortBreakMinutes));
    setLongDraft(String(settings.longBreakMinutes));
    if (focusTodoist) {
      window.setTimeout(() => tokenInputRef.current?.focus(), 60);
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, focusTodoist, todoist.token, onClose, settings.focusMinutes, settings.shortBreakMinutes, settings.longBreakMinutes]);

  const commitDuration = (
    key: 'focusMinutes' | 'shortBreakMinutes' | 'longBreakMinutes',
    raw: string,
    min: number,
    max: number,
    setDraft: (v: string) => void
  ) => {
    const parsed = parseInt(raw, 10);
    if (!Number.isFinite(parsed)) {
      setDraft(String(settings[key]));
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    setDraft(String(clamped));
    onUpdateSettings({ [key]: clamped });
  };

  if (!isOpen) return null;

  const handleTestAndSync = async () => {
    const cleaned = tokenDraft.trim();
    if (!cleaned) {
      setTodoistStatus({ text: 'Paste your Todoist API token first.', isError: true });
      return;
    }
    setTodoistStatus(null);
    const result = await onConnectAndSyncTodoist(cleaned);
    setTodoistStatus({ text: result.message, isError: !result.ok });
  };

  const handleExport = () => {
    const json = onExportData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `war-tracker-full-backup-${getActiveTodayKey()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus({ text: 'Full Tracker + War Map backup exported (API token excluded).' });
  };

  const handleImportChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportData(String(reader.result ?? ''));
      setStatus(
        result.ok
          ? { text: 'Backup restored successfully.' }
          : { text: result.error ?? 'Failed to restore backup.', isError: true }
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    onResetAllData();
    setTokenDraft('');
    setConfirmReset(false);
    setStatus({ text: 'All local data cleared.' });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card apple-scroll">
        <div className="modal-header">
          <h2 id="settings-title" className="modal-title">
            Settings
          </h2>
          <button
            type="button"
            className="glass-pill-btn is-icon"
            aria-label="Close settings"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        {/* Appearance: Light & Dark ONLY */}
        <div className="modal-section">
          <span className="modal-section-label">Appearance</span>
          <SegmentedControl
            options={THEME_OPTIONS}
            value={settings.theme}
            onChange={(theme) => onUpdateSettings({ theme })}
            ariaLabel="Choose appearance mode"
          />
        </div>

        {/* Todoist Inbox Integration (Free Plan) */}
        <div className="modal-section">
          <span className="modal-section-label">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Inbox size={13} />
              Todoist Inbox Sync (Free Plan)
            </span>
            {todoist.token ? (
              <span style={{ color: 'var(--peak-fg)' }}>Connected</span>
            ) : (
              <span>Not connected</span>
            )}
          </span>
          <p className="modal-help">
            In Todoist: <strong>Settings → Integrations → Developer</strong> → copy your free{' '}
            <strong>API token</strong>. Stored locally in your browser only. Syncs{' '}
            <strong>only your Inbox</strong> — never your other project folders.
          </p>
          <div className="todoist-input-row">
            <input
              ref={tokenInputRef}
              type="password"
              className="pill-input"
              placeholder="Paste Todoist API token…"
              value={tokenDraft}
              autoComplete="off"
              onChange={(e) => setTokenDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleTestAndSync();
                }
              }}
            />
            <button
              type="button"
              className="pill-primary-btn"
              disabled={todoistSyncing || !tokenDraft.trim()}
              onClick={() => void handleTestAndSync()}
            >
              <RefreshCw size={13} className={todoistSyncing ? 'spin' : undefined} />
              <span>{todoistSyncing ? 'Syncing…' : 'Test & Sync'}</span>
            </button>
          </div>
          <div className="settings-row">
            <span>Push new War Tracker tasks to Inbox</span>
            <button
              type="button"
              role="switch"
              aria-checked={todoist.pushNewTasks}
              className={`toggle-switch ${todoist.pushNewTasks ? 'is-on' : ''}`}
              onClick={() => onUpdateTodoist({ pushNewTasks: !todoist.pushNewTasks })}
            >
              <span className="toggle-knob" />
            </button>
          </div>
          {todoist.token && (
            <button
              type="button"
              className="modal-action-btn"
              onClick={() => {
                onDisconnectTodoist();
                setTokenDraft('');
                setTodoistStatus({ text: 'Disconnected from Todoist Inbox.' });
              }}
            >
              Disconnect Todoist
            </button>
          )}
          {todoistStatus && (
            <div className={`modal-status ${todoistStatus.isError ? 'is-error' : ''}`}>
              {todoistStatus.text}
            </div>
          )}
        </div>

        {/* Pomodoro Durations */}
        <div className="modal-section">
          <span className="modal-section-label">Pomodoro Durations (minutes)</span>
          <div className="settings-grid-3">
            <div className="settings-field">
              <label htmlFor="focus-mins">Focus</label>
              <input
                id="focus-mins"
                className="tabular"
                type="number"
                min={1}
                max={120}
                value={focusDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setFocusDraft(val);
                  const parsed = parseInt(val, 10);
                  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 120) {
                    onUpdateSettings({ focusMinutes: parsed });
                  }
                }}
                onBlur={() => commitDuration('focusMinutes', focusDraft, 1, 120, setFocusDraft)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
              />
            </div>
            <div className="settings-field">
              <label htmlFor="short-mins">Short Break</label>
              <input
                id="short-mins"
                className="tabular"
                type="number"
                min={1}
                max={60}
                value={shortDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setShortDraft(val);
                  const parsed = parseInt(val, 10);
                  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 60) {
                    onUpdateSettings({ shortBreakMinutes: parsed });
                  }
                }}
                onBlur={() => commitDuration('shortBreakMinutes', shortDraft, 1, 60, setShortDraft)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
              />
            </div>
            <div className="settings-field">
              <label htmlFor="long-mins">Long Break</label>
              <input
                id="long-mins"
                className="tabular"
                type="number"
                min={1}
                max={90}
                value={longDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setLongDraft(val);
                  const parsed = parseInt(val, 10);
                  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 90) {
                    onUpdateSettings({ longBreakMinutes: parsed });
                  }
                }}
                onBlur={() => commitDuration('longBreakMinutes', longDraft, 1, 90, setLongDraft)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
              />
            </div>
          </div>
        </div>

        {/* Audio & Daily Rituals */}
        <div className="modal-section">
          <span className="modal-section-label">Preferences</span>
          <div className="settings-row">
            <span>Auto-load Daily Rituals on new day</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoLoadRoutines}
              className={`toggle-switch ${settings.autoLoadRoutines ? 'is-on' : ''}`}
              onClick={() => onUpdateSettings({ autoLoadRoutines: !settings.autoLoadRoutines })}
            >
              <span className="toggle-knob" />
            </button>
          </div>
          <div className="settings-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {settings.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              Click &amp; completion chimes
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              className={`toggle-switch ${settings.soundEnabled ? 'is-on' : ''}`}
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            >
              <span className="toggle-knob" />
            </button>
          </div>
        </div>

        {/* Backup & Reset */}
        <div className="modal-section">
          <span className="modal-section-label">
            <span>Data &amp; Backup (Tracker + War Map)</span>
            {diskBackedUpAt && (
              <span style={{ color: 'var(--peak-fg)', textTransform: 'none', letterSpacing: 0 }}>
                Auto-saved to disk
              </span>
            )}
          </span>
          <p className="modal-help">
            Your data automatically saves to both your browser and{' '}
            <code>data/war-tracker-data.json</code> (with a backup copy), so it survives restarts,
            port changes, or moving the folder.
          </p>
          <div className="modal-btn-row">
            <button type="button" className="modal-action-btn" onClick={handleExport}>
              <Download size={14} />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              className="modal-action-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              <span>Import JSON</span>
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleImportChange}
          />
          <button type="button" className="modal-action-btn is-danger" onClick={handleReset}>
            <Trash2 size={14} />
            <span>
              {confirmReset ? 'Click again to clear Tracker data' : 'Reset Tracker Data'}
            </span>
          </button>
          {status && (
            <div className={`modal-status ${status.isError ? 'is-error' : ''}`}>{status.text}</div>
          )}
        </div>

        <div className="modal-footer-hints">
          <span>
            <kbd className="kbd">Space</kbd> Start/Pause
          </span>
          <span>
            <kbd className="kbd">N</kbd> New Task
          </span>
          <span>
            <kbd className="kbd">Esc</kbd> Close
          </span>
        </div>
      </div>
    </div>
  );
}
