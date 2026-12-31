# War Tracker

A minimalist, single-page desktop consistency tracker designed in **Figma** with **Apple Liquid Glass (Light & Dark modes only)**, **authentic GitHub contribution greens (2027–2028)**, a **Dieter Rams × Apple Clock Pomodoro dial**, and **free Todoist Inbox-only sync**.

- **Live Figma Design File**: [War Tracker 2027 — Liquid Glass (Light & Dark)](https://www.figma.com/design/o02WaC2D73YvEZHlLbczRc) *(page: `Liquid Glass — Light & Dark`)*

---

## Highlights

- **Minimalist Apple Liquid Glass — Light & Dark Only**
  - **Light Mode (default)**: Crisp pearl-porcelain white Liquid Glass panels, specular highlights, smooth continuous corners (`28px` cards, `999px` pill controls, circular Things-3 checkboxes), jet-black typography, and authentic **GitHub Light** contribution greens.
  - **Dark Mode**: Smoked obsidian Liquid Glass, silver hairline reflection, pure white primary buttons, and authentic **GitHub Dark** contribution greens.
  - **Typography**: Uses native `SF Pro` on macOS/iOS and bundles **`Inter Variable`** locally so Windows/Linux renders razor-sharp optical typography offline.

- **2027–2028 GitHub Consistency Heatmap**
  - Strictly scoped to **`2027`** and **`2028`** (anchors to Friday, Jan 1, 2027 if your clock is still in late 2026).
  - Intensity levels match GitHub's mechanic:
    | Completed Tasks | Light Mode | Dark Mode |
    | --- | :---: | :---: |
    | `0` | `#e3e6ec` | `#1f232b` |
    | `1` | `#9be9a8` | `#0e4429` |
    | `2` | `#40c463` | `#006d32` |
    | `3–4` | `#30a14e` | `#26a641` |
    | **`5+` (Peak)** | **`#216e39`** | **`#39d353`** |

- **One-Page Zero-Scroll Dual Orientation**
  - **Wide Desktop (`1440×900`+)**: Header → full-width heatmap → side-by-side Tasks (left) and Pomodoro dial (right).
  - **Vertical Monitor (`1080×1920`, portrait)**: Automatically switches in `Auto` mode to show 4 serene Liquid Glass stat cards, full-width heatmap, horizontal Pomodoro dial, and a spacious task list.
  - Only the task list scrolls internally when many tasks are added. Desktop-only guard below `680px`.

- **Free Todoist Inbox-Only Sync (ChatGPT → Todoist → War Tracker)**
  - Uses Todoist's unified **API v1** (`https://api.todoist.com/api/v1`) via a built-in CORS-free proxy:
    - **Local dev / preview**: Vite proxy (`/api/todoist` → `https://api.todoist.com/api/v1`).
    - **Production (Vercel)**: Included serverless proxy at [api/todoist/[...path].ts](api/todoist/%5B...path%5D.ts).
  - **Strictly syncs ONLY your Inbox project** — never touches your other Todoist project folders.
  - Two-way sync (auto-checks every **15 seconds** while open, immediately on window focus, or instantly via **Sync Inbox**):
    - Tasks added to your Todoist Inbox (e.g., via ChatGPT before sleep) automatically appear in War Tracker.
    - Checking off a synced task marks it complete in Todoist Inbox AND lights up your 2027 heatmap.
    - **Deleting** a task in Todoist cleanly **removes** it from War Tracker (never counts as a fake completion). Only positively confirmed completed tasks turn green.
    - Optionally pushes new War Tracker tasks straight back to your Todoist Inbox.

- **Zero-Lag Performance Architecture**
  - Isolated Pomodoro timer component so ticking every second never re-renders the 365-day heatmap or task list.
  - Module-cached `2027` & `2028` year grids, `React.memo` on major panels, GPU-composited transitions only, and single-layer `backdrop-filter`.
  - Wall-clock accurate countdown, `25m / 50m / 90m` presets, linked-task quick **Done** chip, 4-round cycle dots, and Web Audio API completion chimes.

---

## How to Connect Todoist Inbox for Free

1. Open **Todoist** (the **free Beginner plan** includes full API access).
2. Go to **Settings → Integrations → Developer** and copy your **API token**.
3. Open **War Tracker → Connect Todoist** (or the gear icon).
4. Paste your token into **Todoist Inbox Sync (Free Plan)** and click **Test & Sync**.
5. Your token stays **strictly in your browser's `localStorage`** and is automatically excluded from exported JSON backups.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Start / pause Pomodoro timer (when not typing) |
| `N` | Focus the add-task input |
| `Enter` | Save task / commit inline edit |
| `Esc` | Close settings or cancel inline edit |

---

## Local Development

### Quick Launch (Windows)

Double-click **`run.bat`** in the project folder to start War Tracker and open **http://localhost:4027** automatically.

- Uses dedicated port **`4027`** (`strictPort: true`) so it never collides with other apps on `localhost:5173` and keeps your `localStorage` data anchored to one consistent URL.
- If War Tracker is already running, double-clicking `run.bat` simply focuses/opens a new browser tab instead of starting a duplicate server.

### Manual Commands

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```
