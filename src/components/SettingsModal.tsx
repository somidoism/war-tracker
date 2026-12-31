import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Download, Trash2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import type { PomodoroSettings } from '../types/tracker';

interface SettingsModalProps {
  isOpen: boolean;
  settings: PomodoroSettings;
  onClose: () => void;
  onUpdateSettings: (partial: Partial<PomodoroSettings>) => void;
  onExportData: () => string;
  onImportData: (json: string) => { ok: boolean; error?: string };
  onResetAllData: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  onClose,
  onUpdateSettings,
  onExportData,
  onImportData,
  onResetAllData,
}: SettingsModalProps) {
  const [status, setStatus] = useState<{ text: string; isError?: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setStatus(null);
      setConfirmReset(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleExport = () => {
    const json = onExportData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `war-tracker-backup-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus({ text: 'Backup exported successfully.' });
  };

  const handleImportChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportData(String(reader.result ?? ''));
      if (result.ok) {
        setStatus({ text: 'Backup restored successfully.' });
      } else {
        setStatus({ text: result.error ?? 'Failed to restore backup.', isError: true });
      }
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
      <div className="glass-card modal-card">
        <div className="modal-header">
          <h2 id="settings-title" className="modal-title">
            Preferences
          </h2>
          <button type="button" className="icon-btn" aria-label="Close settings" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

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
                value={settings.focusMinutes}
                onChange={(e) => onUpdateSettings({ focusMinutes: Number(e.target.value) })}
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
                value={settings.shortBreakMinutes}
                onChange={(e) => onUpdateSettings({ shortBreakMinutes: Number(e.target.value) })}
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
                value={settings.longBreakMinutes}
                onChange={(e) => onUpdateSettings({ longBreakMinutes: Number(e.target.value) })}
              />
            </div>
          </div>
        </div>

        <div className="modal-section">
          <span className="modal-section-label">Audio</span>
          <div className="settings-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
              {settings.soundEnabled ? (
                <Volume2 size={16} color="#30d158" />
              ) : (
                <VolumeX size={16} color="rgba(255,255,255,0.45)" />
              )}
              Completion chime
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

        <div className="modal-section">
          <span className="modal-section-label">Data & Backup (Stored Locally)</span>
          <div className="modal-btn-row">
            <button type="button" className="modal-action-btn" onClick={handleExport}>
              <Download size={15} />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              className="modal-action-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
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
          <button
            type="button"
            className="modal-action-btn is-danger"
            onClick={handleReset}
          >
            <Trash2 size={15} />
            <span>{confirmReset ? 'Click again to permanently clear all data' : 'Reset All Data'}</span>
          </button>
        </div>

        {status && (
          <div className={`modal-status ${status.isError ? 'is-error' : ''}`}>{status.text}</div>
        )}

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
