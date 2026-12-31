# War Tracker

An Apple-inspired, single-page desktop consistency tracker combining a **GitHub-style 52/53-week contribution heatmap**, a **daily task list**, and a **Pomodoro focus dial** — designed for zero outer page scrolling across both **landscape desktop monitors** and **vertical (portrait) monitors**.

Inspired by VisionOS frosted-glass panels, WatchOS precision gauges, and Dynamic Island telemetry surfaces.

---

## Features

- **GitHub-Style Consistency Heatmap (5+ Task Peak Green)**
  - Displays a full calendar year of daily activity with selectable years (`2026`, `2025`, `2024`, plus any year with logged data).
  - Intensity levels match GitHub's mechanic:
    | Completed Tasks | Level | Visual |
    | --- | :---: | --- |
    | `0` | 0 | Subtle empty dark-glass cell |
    | `1` | 1 | Deep forest green (`#0e4429`) |
    | `2` | 2 | Medium green (`#006d32`) |
    | `3–4` | 3 | Vibrant green (`#26a641`) |
    | `5+` | 4 | **Peak luminous green** (`#39d353` with soft glow) |
  - Hover any square for a floating Dynamic Island tooltip showing exact completed count, date, progress toward peak green, and focus minutes.
  - Click any day to inspect or edit that day's tasks.

- **One-Page, Zero-Scroll Dual Orientation**
  - **Landscape Desktop** (wide monitors): Header → full-width heatmap → side-by-side Tasks (left) and Pomodoro dial (right).
  - **Vertical / Portrait Monitor** (e.g. `1080×1920`, `1440×2560`): Automatically switches via `Auto` mode to show a 4-tile WatchOS telemetry bento strip → full-width heatmap → horizontal Dynamic Island Pomodoro bar → tall Task list filling the remaining viewport.
  - **Manual Switcher**: Toggle `Auto` / `Wide` / `Vertical` anytime from the header.
  - **Desktop-Only Guard**: Shows a friendly prompt below `680px` width.
  - Only the task list scrolls internally when many tasks are logged on a single day.

- **Daily Task List**
  - 5-segment Apple Watch-style goal capsule meter that lights up **`5/5 MAX`** once 5 tasks are completed.
  - Inline task creation, double-click inline editing, hover delete, and optional carry-over banner for unfinished tasks from yesterday.
  - Click **Focus** on any task to link it to the Pomodoro timer and track completed focus rounds per task.

- **Precision Pomodoro Dial**
  - Wall-clock accurate countdown (no drift in background tabs) with Focus, Short Break, and Long Break modes.
  - 60 WatchOS radial tick marks, luminous progress arc, quick `−5m` / `+5m` adjustments when paused, 4-round cycle dots, live tab-title timer, and Web Audio API harmonic completion chimes.

- **Local Persistence & Backups**
  - Everything is stored locally in `localStorage` (`war_tracker_v1`) with JSON export/import and two-step reset inside **Preferences**.
  - Click your name in the greeting to customize it.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Start / pause Pomodoro timer (when not typing) |
| `N` | Focus the new-task input |
| `Enter` | Save task / commit inline edit |
| `Esc` | Close settings modal or cancel inline edit |

---

## Local Development

```bash
npm install
npm run dev
```

To build for production:

```bash
npm run build
npm run preview
```

---

## Tech Stack

- **React 19** + **TypeScript** + **Vite 6**
- **Lucide React** icons
- Custom CSS design system (VisionOS glassmorphism, tabular numerals, dual-orientation flex/grid layout, zero external font/CDN dependencies)
