import { Monitor } from 'lucide-react';

export function DesktopGuard() {
  return (
    <div className="desktop-guard">
      <div className="glass-card desktop-guard-card">
        <div className="desktop-guard-icon">
          <Monitor size={26} />
        </div>
        <h1 className="desktop-guard-title">War Tracker is built for desktop</h1>
        <p className="desktop-guard-text">
          Please open this dashboard on a wide desktop screen or a vertical portrait monitor
          (minimum 680px wide) to view your full consistency heatmap, tasks, and Pomodoro dial on
          one page.
        </p>
      </div>
    </div>
  );
}
