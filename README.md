<div align="center">

# Ripple

**A native-feeling Dynamic Island & top-bezel notch overlay for Windows 10 & 11.**

[![Latest Release](https://img.shields.io/github/v/release/Rajibul-Hossain/ripple?style=for-the-badge&color=38bdf8)](https://github.com/Rajibul-Hossain/ripple/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Rajibul-Hossain/ripple/total?style=for-the-badge&color=4ade80)](https://github.com/Rajibul-Hossain/ripple/releases)
[![CI Release](https://img.shields.io/github/actions/workflow/status/Rajibul-Hossain/ripple/release.yml?style=for-the-badge&label=Build)](https://github.com/Rajibul-Hossain/ripple/actions/workflows/release.yml)
[![Windows x64](https://img.shields.io/badge/Windows-10%20%2F%2011%20x64-0078d4?style=for-the-badge&logo=windows)](https://github.com/Rajibul-Hossain/ripple/releases/latest)
[![License: GPL-2.0-only](https://img.shields.io/github/license/Rajibul-Hossain/ripple?style=for-the-badge&color=a855f7)](LICENSE)

[Download Latest Installer](https://github.com/Rajibul-Hossain/ripple/releases/latest) · [Demo](#demo) · [Features](#features) · [Architecture](#architecture) · [Build from Source](#development)

</div>

---

## Demo

<!-- Paste your GitHub user-attachments MP4 URL on its own line below (keep blank lines above and below so GitHub renders an inline HD video player) -->

https://github.com/user-attachments/assets/73a1e727-4945-4532-a2f4-72196db82f7a

---

## Overview

Ripple sits at the top center of your Windows desktop—either as a floating **Dynamic Island pill** or snapped flush to the top screen edge in **Notch Mode**—and expands with spring-driven animations into an 8-tab productivity drawer.

Instead of keeping heavy background PowerShell processes alive, Ripple compiles a single **64-bit native C# Win32/WinRT helper (`ripple_helper.exe`)** that multiplexes Windows System Media Transport Controls (SMTC) and Win32 fullscreen detection over one stdio pipe (~10–15 MB RAM vs. ~100 MB across two `powershell.exe` hosts).

---

## Features

### Adaptive Shell & Visuals

- **Pill Mode & Notch Mode (Top Bezel):** Float `8px` below the top edge or anchor flush to `y = 0` with concave SVG bezel shoulders—built for laptops with thick top bezels.
- **Priority Live Activities:** Automatically surfaces the highest-priority status when collapsed:
  `Low Battery Alert` → `Toast / Track Peek / Update Ready` → `AI Busy` → `Playing Media` → `Hover Peek` → `Charging Aura` → `Standby` → `Idle`
- **Unified Border & Power Animations:** Choose from `Off`, `Solid`, `Orbit Glow`, `Rainbow`, or `Pulse` with custom accent colors and speed presets. Charging auras and borders trace Notch Mode's curved ears seamlessly with zero top-edge bleed.
- **Themes & Custom Styling:** Includes `Default`, `Invisible`, `Sleek Black`, and `Windows 95` themes, custom island/text colors, and HTTPS background image support.
- **Multi-Monitor & Fullscreen Aware:** Pin Ripple to your primary monitor, lock to a specific display, or follow your cursor. Automatically hides whenever a fullscreen app or video runs on the same monitor.

### 9-Tab Swipe Carousel

|   #   | Tab             | Capabilities                                                                                                                                                                                                       |
| :---: | :-------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| **1** | **Now Playing** | Native Windows SMTC integration (Spotify, YouTube, browsers, local players), play/pause/skip controls, album art with Deezer artist-art fallback, Spotify badge, live equalizer, and collapsed track-change peeks. |
| **2** | **Dashboard**   | Live 12h/24h clock synced to location timezone, auto or custom-city weather (`°C`/`°F`), battery percentage, charging status, and configurable low-battery alerts.                                                 |
| **3** | **Launchers**   | One-click desktop and web URI pins (Discord, Spotify, SMS, Tel, or custom schemes/URLs) with add, remove, reorder, and reset controls.                                                                             |
| **4** | **Search**      | Instant web search and direct URL launcher from anywhere via global shortcut.                                                                                                                                      |
| **5** | **Gemini**      | Embedded Gemini Web drawer powered by Electron `WebContentsView` with back, reload, open-in-browser, and session reset controls.                                                                                   |
| **6** | **Clipboard**   | Real-time clipboard history tracker with external-copy pill toasts, one-click re-copy, per-item delete, and clear-all.                                                                                             |
| **7** | **Tasks**       | Lightweight inline task manager with completion tracking, live stats, and one-click clear-completed.                                                                                                               |
| **8** | **Shelf**       | Magnetic top-edge Drop Shelf for parking local files, folders, screenshots, browser images, links, or text while switching apps—with native Windows file icons and one-drag OS drag-out directly into any window.  |
| **9** | **Settings**    | Auto-saving preferences for layout, Notch Mode, themes, animated borders, global shortcuts, displays, launch-at-startup, weather, and built-in updater controls.                                                   |     |

### Native Performance & Lifecycle

- **Single Native Win32 Helper (`ripple_helper.exe`):** Handles SMTC media telemetry, transport commands, and foreground fullscreen checks in one compiled native binary.
- **Silent Background Auto-Updater:** Checks `update.electronjs.org` every 10 minutes in packaged builds, downloads updates silently, and surfaces an interactive **Update Ready** pill toast, system tray action, and Settings button.
- **Zero-Friction Desktop Behavior:** Full mouse click-through while collapsed (`setIgnoreMouseEvents` with forwarding), horizontal swipe/drag tab navigation, Escape/blur auto-collapse, and customizable global hotkeys.

---

## Installation

1. Download the latest **`ripple-x.x.x.Setup.exe`** from [**GitHub Releases**](https://github.com/Rajibul-Hossain/ripple/releases/latest).
2. Run the installer—Ripple installs to `%LOCALAPPDATA%\ripple`, sets up shortcuts, and launches straight into the top edge and system tray.
3. Subsequent updates download automatically in the background; click the **Update Ready** pill toast or **Restart to Update** in Settings / System Tray to apply.

> **Windows SmartScreen Note:** Releases are currently unsigned open-source builds. If SmartScreen prompts on first run, select **More info → Run anyway** or build locally from source below.

---

## Controls & Shortcuts

| Input                                            | Action                                                                                               |
| :----------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| **Hover pill**                                   | Expands into peek state with time & weather (or active track title)                                  |
| **Click pill**                                   | Opens the active tab (or jumps directly to Media / Dashboard / Clipboard / Settings for live events) |
| **Click & drag horizontally**                    | Swipes smoothly across all 8 tabs                                                                    |
| **Global Shortcut** (`Ctrl+Shift+Space` default) | Toggles and focuses Ripple from any app                                                              |
| **`Esc` or click outside**                       | Collapses Ripple back to the top pill or notch                                                       |
| **Tray icon right-click**                        | Toggle visibility, check/install updates, or quit                                                    |

---

## Architecture

```text
ripple/
├── native/
│   └── ripple_helper.cs          # Native C# Win32/WinRT helper (SMTC media + fullscreen probe)
├── scripts/
│   ├── build_helper.mjs          # Auto-compiles ripple_helper.exe via Windows' built-in csc.exe
│   └── convert_icon_bmp.ps1      # Builds classic 32-bit BMP-DIB multi-res icon.ico for Squirrel
├── src/
│   ├── main.js                   # Electron main process lifecycle & service wiring
│   ├── preload.js                # Sandboxed contextBridge API (window.ripple)
│   ├── shared/                   # IPC channel constants, defaults, strict validators
│   ├── main/
│   │   ├── window_mgr.js         # Transparent overlay bounds, Notch Mode & multi-monitor sync
│   │   ├── tray_mgr.js           # System tray menu & live update state
│   │   ├── ipc_handlers.js       # Validated IPC endpoints
│   │   ├── platform/win32/       # Shared stdio helper_client.js & SMTC media adapter
│   │   └── services/             # Store, weather, launchers, clipboard, tasks, Gemini view,
│   │                             # startup, shortcuts, fullscreen, displays & auto-updater
│   └── renderer/
│       ├── components/           # IslandShell (pill/notch/ears/borders), TabCarousel, Equalizer
│       ├── tabs/                 # 8 modular tab views
│       ├── hooks/                # Clock, weather, battery, media, clipboard, tasks, swipe physics
│       ├── store/                # Zustand shell & optimistic settings stores
│       ├── styles/               # Spring animations, themes, notch geometry & borders
│       └── utils/                # Pill priority resolver & theme application
└── tests/unit/                   # 28 Vitest suites (127 unit tests)
```

### Security Model

- Renderer runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
- Production Electron Fuses enabled (`RunAsNode: false`, `EnableCookieEncryption: true`, `EnableEmbeddedAsarIntegrityValidation: true`, `OnlyLoadAppFromAsar: true`).
- Strict validation on all IPC channels, CSS colors, HTTPS background URLs, and whitelisted launcher URI schemes.

---

## Development

### Prerequisites

- **Windows 10 or 11 (x64)**
- **Node.js 20+** (CI builds on Node 24)
- **No external .NET SDK needed** — `scripts/build_helper.mjs` compiles `native/ripple_helper.cs` using Windows' built-in .NET Framework 4.x `csc.exe` and `C:\Windows\System32\WinMetadata`.

### Run Locally

```powershell
git clone [https://github.com/Rajibul-Hossain/ripple.git](https://github.com/Rajibul-Hossain/ripple.git)
cd ripple
npm install
npm start
```

`prestart`, `prepackage`, and `premake` automatically compile `build/win32/ripple_helper.exe` whenever `native/ripple_helper.cs` changes.

### Scripts

| Command                | Description                                                               |
| :--------------------- | :------------------------------------------------------------------------ |
| `npm start`            | Compiles `ripple_helper.exe` (if changed) and starts Ripple in dev mode   |
| `npm run build:helper` | Compiles `native/ripple_helper.cs` → `build/win32/ripple_helper.exe`      |
| `npm run lint`         | Runs `oxlint` and `oxfmt --check`                                         |
| `npm run lint:fix`     | Auto-fixes lint warnings and formats all files                            |
| `npm test`             | Runs all 28 Vitest unit test suites (127 tests)                           |
| `npm run make`         | Packages the app and builds the Squirrel Windows installer in `out/make/` |

---

## Tech Stack

- **Desktop Runtime:** Electron 45 · Electron Forge 8 · Squirrel.Windows
- **UI & State:** React 19 · Vite 8 · Zustand 5 · Pure CSS spring animations & `@property` borders
- **Native Windows Layer:** C# (.NET Framework 4.x `csc.exe`) · WinRT SMTC (`Windows.Media.Control`) · Win32 `user32.dll`
- **Quality & CI/CD:** Vitest 5 · Oxlint · Oxfmt · GitHub Actions

---

## License

GPL-2.0-only © [Rajibul Hossain](https://github.com/Rajibul-Hossain)
