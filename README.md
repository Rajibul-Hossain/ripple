# Ripple

![Release](https://img.shields.io/badge/release-v0.1.0--pre-blue?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Windows%20x64-0078D6?style=flat-square)
![Electron](https://img.shields.io/badge/Electron-44%2B-47848F?style=flat-square)
![React](https://img.shields.io/badge/React-Vite-61DAFB?style=flat-square)

A lightweight, content-aware desktop island assistant for Windows built with Electron, React, and Vite.

Ripple docks at the top edge of your primary display as a compact pill that reacts to live system activity—media playback, charging states, clipboard copies, and quick launches—and expands into a swipeable 8-tab workspace.

> **Pre-release (`v0.1.0`):** Download `ripple-0.1.0 Setup.exe` from the [Releases](https://github.com/Rajibul-Hossain/ripple/releases) page.  
> The Windows installer is currently unsigned, so Windows SmartScreen may show a warning on first run (**More info → Run anyway**).

---

## Features

### Content-Aware Collapsed Pill

- **Idle & Peek:** Compact pill that previews local time and temperature on hover, with optional standby and auto-hide modes.
- **Live Media:** Displays track artwork, title, and an animated equalizer whenever Windows GSMTC reports active playback.
- **Power Telemetry:** Continuous green glow while charging, a one-shot full-charge badge at 100%, and low-battery warnings.
- **Action Toasts:** Instant pill notifications for launcher opens, searches, and live `Ctrl+C` clipboard captures.

### Expanded Workspace (8 Tabs)

| #   | Tab              | Description                                                                                                                            |
| --- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Media**        | Live Windows GSMTC track metadata with play/pause, next, and previous controls                                                         |
| 2   | **Dashboard**    | Timezone-aware clock, live weather with manual refresh, and battery telemetry                                                          |
| 3   | **Launchers**    | Brand-tinted quick pins with inline Add/Edit mode, automatic icon/color detection, color swatches, reordering, and JSON persistence    |
| 4   | **Search**       | Omnibox that detects URLs vs. queries and routes directly to your browser or Google Search                                             |
| 5   | **AI Assistant** | _Planned for `v0.2.0`_ — main-process streaming responses with OS-encrypted API keys (`safeStorage`)                                   |
| 6   | **Clipboard**    | Live in-memory `Ctrl+C` history (Electron 44+ async clipboard API), relative timestamps, one-click re-copy, per-item remove, and clear |
| 7   | **Tasks**        | Quick-add checklist with live remaining/total badge, completion toggles, clear-done, and atomic disk persistence                       |
| 8   | **Settings**     | Theme switcher (`Dark`, `Light`, `Glass`, `Win95`), border toggle, 12h/24h time, weather units/location, standby, and auto-hide        |

---

## Controls

- **Hover pill:** Peek time and weather.
- **Click pill:** Expand into the active context tab (e.g., clicking a `Copied` toast jumps to Clipboard; clicking active media jumps to Media).
- **Drag / Swipe horizontally:** Navigate between tabs inside the expanded island.
- **Type in any input:** Form-control focus guarding keeps the island open while typing or editing pins.
- **`Esc` or click outside:** Collapse back to the pill.
- **System tray:** Right-click the Ripple tray icon to quit cleanly.

---

## Tech Stack

- **Desktop Runtime:** Electron (context-isolated preload bridge, frameless always-on-top window, hit-test passthrough)
- **Frontend:** React, Zustand, Vite
- **Packaging:** Electron Forge + Squirrel (`win32/x64`)
- **Testing & Linting:** Vitest, ESLint

---

## Project Architecture

Ripple isolates the renderer from Node.js and OS APIs. All system interactions pass through a typed preload bridge (`window.ripple`) backed by `ipcMain` services.

```text
src/
├── main.js                 # App lifecycle, single-instance lock, tray & service bootstrap
├── preload.js              # Context-isolated IPC bridge (window.ripple)
├── main/
│   ├── window_mgr.js       # Frameless always-on-top island window & mouse passthrough
│   ├── ipc_handlers.js     # Registered ipcMain handlers
│   └── services/           # GSMTC media helper, async clipboard watcher, atomic JSON stores
├── renderer/
│   ├── App.jsx             # Root tab router & pill event orchestration
│   ├── components/         # IslandShell, TabCarousel, Equalizer, BatteryAlert
│   ├── tabs/               # MediaTab, DashboardTab, LaunchersTab, SearchTab, ClipboardTab, TasksTab, SettingsTab
│   ├── hooks/              # IPC-backed React hooks (use_media, use_clipboard, use_tasks, use_launchers, etc.)
│   ├── store/              # Zustand stores (use_app_store, use_settings_store)
│   └── styles/             # Scoped stylesheets and CSS variable themes
└── shared/                 # Shared IPC channel constants and launcher brand presets
tests/
└── unit/                   # Vitest unit test suite (main services, hooks, and utilities)
```

---

## Local Development

### Prerequisites

- Windows 10 or 11 (x64)
- Node.js 20+ and npm

### Clone & Run

```powershell
git clone [https://github.com/Rajibul-Hossain/ripple.git](https://github.com/Rajibul-Hossain/ripple.git)
cd ripple
npm install
npm start
```

### Lint & Test

```powershell
npm run lint
npm test
```

### Build Windows Installer

Generates the Squirrel installer in `out/make/squirrel.windows/x64/`:

```powershell
npm run make
```

---

## Roadmap

- **`v0.1.0` (Current Pre-release):** Island shell, Media, Dashboard, Customizable Launchers, Search, Clipboard, Tasks, Themes/Settings, Windows x64 installer.
- **`v0.2.0` (Next):** Tab 5 AI Assistant with main-process streaming and OS-encrypted API key storage (`safeStorage`).
