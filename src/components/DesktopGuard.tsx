import { Monitor } from 'lucide-react';

export function DesktopGuard() {
  return (
    <div className="desktop-guard">
      <div className="glass-card desktop-guard-card">
        <Monitor size={28} />
        <h1 className="desktop-guard-title">War Tracker is built for desktop</h1>
        <p className="desktop-guard-text">
          Open this page on a wide desktop screen or a vertical portrait monitor (at least 680px
          wide) to view your 2027–2028 consistency graph, tasks, and Pomodoro dial on one page.
        </p>
      </div>
    </div>
  );
}
