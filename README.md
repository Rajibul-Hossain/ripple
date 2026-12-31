<div align="center">

# Ripple

[![Website](https://img.shields.io/badge/Website-ripple--v3r.pages.dev-0071E3?style=for-the-badge&logo=cloudflarepages&logoColor=white)](https://ripple-v3r.pages.dev)
[![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D6?style=for-the-badge&logo=windows&logoColor=white)](https://ripple-v3r.pages.dev/download)

**Official Website:** [https://ripple-v3r.pages.dev](https://ripple-v3r.pages.dev)

**A native-feeling Dynamic Island & top-bezel notch overlay for Windows 10 & 11.**

[![Latest Release](https://img.shields.io/github/v/release/Rajibul-Hossain/ripple?style=for-the-badge&color=38bdf8)](https://github.com/Rajibul-Hossain/ripple/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Rajibul-Hossain/ripple/total?style=for-the-badge&color=4ade80)](https://github.com/Rajibul-Hossain/ripple/releases)
[![CI Release](https://img.shields.io/github/actions/workflow/status/Rajibul-Hossain/ripple/release.yml?style=for-the-badge&label=Build)](https://github.com/Rajibul-Hossain/ripple/actions/workflows/release.yml)
[![Windows x64](https://img.shields.io/badge/Windows-10%20%2F%2011%20x64-0078d4?style=for-the-badge&logo=windows)](https://github.com/Rajibul-Hossain/ripple/releases/latest)
[![License: GPL v3](https://img.shields.io/github/license/Rajibul-Hossain/ripple?style=for-the-badge&color=a855f7)](LICENSE)

[Download Latest Installer](https://github.com/Rajibul-Hossain/ripple/releases/latest) · [Demo](#demo) · [Features](#features) · [Ripple Vision](#ripple-vision) · [Architecture](#architecture) · [Build from Source](#development)

</div>

> **Project Status:** `v1.5.0` is the final release of Ripple. Active development has concluded, and the repository remains open-source under GPL-3.0 for anyone who wants to fork or build on top of it.

---

## Demo

https://github.com/user-attachments/assets/3704510d-c3c5-42f1-9168-41fd85eab380

## Overview

Ripple sits at the top center of your Windows desktop—either as a floating **Dynamic Island pill** or snapped flush to the top screen edge in **Notch Mode**—and expands with spring-driven animations into a 10-tab productivity drawer.

Instead of keeping heavy background PowerShell processes alive, Ripple compiles a modular **64-bit native C# Win32/WinRT helper (`ripple_helper.exe`)** from `native/helper/` that multiplexes Windows System Media Transport Controls (SMTC), Core Audio volume/peak metering, WMI brightness events, webcam/mic privacy monitoring, offline WinRT OCR, Precision Touchpad lookup hooks, drag-arming, and fullscreen detection over a single stdio pipe.

---

## Features

### Adaptive Shell & Visuals

- **Pill Mode & Notch Mode (Top Bezel):** Float `8px` below the top edge or anchor flush to `y = 0` with concave SVG bezel shoulders—built for laptops with thick top bezels.
- **Priority Live Activities:** Automatically surfaces the highest-priority status when collapsed:
  `Low Battery Alert` → `Toast / Track Peek / Update Ready` → `Hardware HUD (Volume / Brightness)` → `AI Busy` → `Playing Media` → `Hover Peek` → `Charging Aura` → `Standby` → `Idle`
- **Unified Border & Power Animations:** Choose from `Off`, `Solid`, `Orbit Glow`, `Rainbow`, or `Pulse` with custom accent colors and speed presets. Charging auras and borders trace Notch Mode's curved ears seamlessly with zero top-edge bleed.
- **Themes & Custom Styling:** Includes `Default`, `Invisible`, `Sleek Black`, and `Windows 95` themes, custom island/text colors, and HTTPS background image support.
- **Multi-Monitor & Fullscreen Aware:** Pin Ripple to your primary monitor, lock to a specific display, or follow your cursor. Automatically hides whenever a fullscreen app or video runs on the same monitor.

### Hardware HUD, Privacy Dots & Real-Time Equalizer

- **Volume, Mute & Brightness HUD:** Event-driven Core Audio COM (`IAudioEndpointVolumeCallback` with automatic endpoint rebinding via `IMMNotificationClient`) and WMI backlight (`WmiMonitorBrightnessEvent`) watchers morph the collapsed pill into a live level bar at 0% idle CPU.
- **Live Camera & Microphone Privacy Dots:** Monitors Windows `ConsentStore` across both packaged UWP and Win32 (`NonPackaged`) apps, docking glowing green (camera) and amber (microphone) indicator dots on the collapsed pill with active app names on hover.
- **Real-Time Audio Equalizer:** On-demand `IAudioMeterInformation` stereo peak metering drives live equalizer bar scaling in both the collapsed pill and Now Playing tab, automatically disabling polling when media is paused.

### 10-Tab Swipe Carousel

|   #    | Tab             | Capabilities                                                                                                                                                                                                                        |
| :----: | :-------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1**  | **Now Playing** | Native Windows SMTC integration (Spotify, YouTube, browsers, local players), play/pause/skip controls, album art with Deezer artist-art fallback, Spotify badge, real-time audio meter equalizer, and collapsed track-change peeks. |
| **2**  | **Dashboard**   | Live 12h/24h clock synced to location timezone, auto or custom-city weather (`°C`/`°F`), battery percentage, charging status, and configurable low-battery alerts.                                                                  |
| **3**  | **Launchers**   | One-click desktop and web URI pins (Discord, Spotify, SMS, Tel, or custom schemes/URLs) with add, remove, reorder, and reset controls.                                                                                              |
| **4**  | **Search**      | Instant web search and direct URL launcher from anywhere via global shortcut.                                                                                                                                                       |
| **5**  | **Gemini**      | Embedded Gemini Web drawer powered by Electron `WebContentsView` with back, reload, open-in-browser, session reset, and direct Ripple Vision image handoff.                                                                         |
| **6**  | **Clipboard**   | Real-time clipboard history tracker with external-copy pill toasts, one-click re-copy, per-item delete, and clear-all.                                                                                                              |
| **7**  | **Tasks**       | Lightweight inline task manager with completion tracking, live stats, and one-click clear-completed.                                                                                                                                |
| **8**  | **Shelf**       | Magnetic top-edge Drop Shelf for parking local files, folders, screenshots, browser images, links, or text while switching apps—with native Windows file icons and one-drag OS drag-out directly into any window.                   |
| **9**  | **Settings**    | Auto-saving preferences for layout, Notch Mode, themes, animated borders, global & Vision shortcuts, displays, launch-at-startup, weather, and built-in updater controls.                                                           |
| **10** | **Vision**      | Expanded **Ripple Vision** workspace showing captured crops, dominant hex color swatches, offline WinRT OCR text, smart detected entities, 1-click Gemini prompts, and embedded Google Lens results.                                |

---

## Ripple Vision

Circle-to-Search built natively for Windows—freeze any monitor, circle or drag over anything on screen, and get instant offline analysis plus live Google Lens and Gemini inside the expanded Island.

| Trigger                           | Behavior                                                                                                                                                                         |
| :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`Alt + Shift + V`** _(default)_ | Freezes the active cursor display inside a pre-warmed transparent fullscreen overlay (configurable or disableable in **Settings → General → Vision Shortcut**).                  |
| **System Tray → Ripple Vision**   | Launches screen capture directly from the Windows tray menu.                                                                                                                     |
| **Circle / Drag**                 | Draws a 60fps Catmull-Rom spline lasso with iridescent glow and sparkle particles, snaps into a spotlight cutout with a specular scan sweep, and flies the crop into the Island. |
| **Right-Click / `Esc`**           | Cancels capture immediately without disturbing active windows.                                                                                                                   |

### 3-Layer Vision Pipeline

- **Instant Local Engine (Offline):** Quantizes the top 5 dominant hex color swatches directly from the cropped bitmap and runs offline Windows WinRT OCR (`vision:ocr` in `ripple_helper.exe`) with smart chips for URLs, emails, hex codes, and code snippets.
- **Embedded Google Lens:** Smoothly expands the Island into tall mode with a rounded inline `WebContentsView` that automatically uploads your selection for visual product, object, and reverse-image matching.
- **1-Click Gemini & Shelf Actions:** Copy the crop as an image, drop it straight onto the **Shelf**, or click **Explain**, **Extract Code / Text**, **Solve**, or **Translate** to attach the crop and prompt inside Ripple's **Gemini** tab.

---

## Ripple Lookup

Inspect words, code symbols, conversions, and on-screen images from any Windows app without stealing focus from your active window.

| Action                                   | Behavior                                                                                       |
| :--------------------------------------- | :--------------------------------------------------------------------------------------------- |
| **3-Finger Hold** _(Precision Touchpad)_ | Stationary hold smoothly morphs the card from **Quick → Details → Deep** (swipes auto-cancel). |
| **`Ctrl + Alt + Space`** _(Hold)_        | Universal keyboard trigger that works on every mouse, laptop, and desktop setup.               |
| **Scroll / Segmented Pill**              | Scrub smoothly between tiers once the card is pinned.                                          |
| **Click Outside / `Esc`**                | Dismiss immediately without interrupting your workflow.                                        |

### What It Recognizes

- **Words & Concepts:** Parallel Dictionary (phonetics, audio, meanings, clickable synonym/antonym pivots) and Wikipedia context, plus 1-click **Ask Gemini** handoff.
- **Instant Offline Cards:** Hex colors (`#38bdf8`), unit conversions (`75 kg`, `100 km`, `72 F`, `2 GB`), math expressions (`(24 + 6) * 3`), Unix timestamps, URLs, and code identifiers (`camelCase` / `snake_case`).
- **Images & Code Canvases (Offline WinRT OCR):** Hover non-selectable text inside screenshots, images, or canvases to look up the word under your cursor locally—or capture a **Visual Lookup** preview with dominant hex palette, image copy, and Gemini handoff.

### Privacy & Toggle

- Selection fallback preserves your clipboard contents (text, HTML, and images) and never pollutes Ripple's Clipboard History.
- Turn the feature on or off anytime under **Settings → Features → Ripple Lookup** (disabling immediately unregisters native Win32 hooks).

---

### Native Performance & Lifecycle

- **Modular Native Win32 Helper (`ripple_helper.exe`):** Compiles all C# modules in `native/helper/` into one native binary handling SMTC media telemetry, Core Audio volume/metering, WMI brightness, privacy monitoring, offline WinRT OCR, Lookup hooks, drag-arming, and fullscreen checks.
- **Silent Background Auto-Updater:** Checks `update.electronjs.org` every 10 minutes in packaged builds, downloads updates silently, and surfaces an interactive **Update Ready** pill toast, system tray action, and Settings button.
- **Zero-Friction Desktop Behavior:** Full mouse click-through while collapsed (`setIgnoreMouseEvents` with forwarding), horizontal swipe/drag tab navigation, Escape/blur auto-collapse, and customizable global hotkeys.

---

## Installation

1. Download the latest **`ripple-1.5.0 Setup.exe`** from [**GitHub Releases**](https://github.com/Rajibul-Hossain/ripple/releases/latest).
2. Run the installer—Ripple installs to `%LOCALAPPDATA%\ripple`, sets up shortcuts, and launches straight into the top edge and system tray.
3. Existing installations receive `v1.5.0` automatically in the background; click the **Update Ready** pill toast or **Restart to Update** in Settings / System Tray to apply.

> **Windows SmartScreen Note:** Releases are currently unsigned open-source builds. If SmartScreen prompts on first run, select **More info → Run anyway** or build locally from source below.

---

## Controls & Shortcuts

| Input                                            | Action                                                                                               |
| :----------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| **Hover pill**                                   | Expands into peek state with time & weather (or active track title)                                  |
| **Click pill**                                   | Opens the active tab (or jumps directly to Media / Dashboard / Clipboard / Settings for live events) |
| **Click & drag horizontally**                    | Swipes smoothly across all 10 tabs                                                                   |
| **Global Shortcut** (`Ctrl+Shift+Space` default) | Toggles and focuses Ripple from any app                                                              |
| **Vision Shortcut** (`Alt+Shift+V` default)      | Triggers Ripple Vision (Circle to Search) on the active monitor                                      |
| **`Esc` or click outside**                       | Collapses Ripple or cancels an active Ripple Vision capture                                          |
| **Tray icon right-click**                        | Toggle visibility, launch Ripple Vision, reset position, check/install updates, or quit              |

---

## Architecture

```text
ripple/
├── native/
│   └── helper/                   # Modular C# Win32/WinRT native helper (compiled into ripple_helper.exe)
│       ├── program.cs            # Entry point, thread lifecycle & stdin command router
│       ├── win32_native.cs       # P/Invoke structs, constants & Win32/HID imports
│       ├── utils.cs              # WinRT async bridge & JSON escaping
│       ├── media_ctl.cs          # SMTC media session tracking & thumbnails
│       ├── audio_monitor.cs      # Core Audio volume HUD + IAudioMeterInformation peak meter
│       ├── brightness_monitor.cs # WMI monitor brightness event watcher
│       ├── privacy_monitor.cs    # ConsentStore webcam & microphone watcher
│       ├── window_probes.cs      # Fullscreen & drag-arm monitors
│       ├── selection_capture.cs  # UIA text selection & clean Ctrl+C injector
│       ├── screen_inspector.cs   # Offline WinRT OCR (Lookup & Vision) + visual palette inspector
│       └── lookup_engine.cs      # Precision Touchpad RawInput & hotkey hook
├── scripts/
│   ├── build_helper.mjs          # Auto-discovers native/helper/*.cs & compiles via Windows' csc.exe
│   └── convert_icon_bmp.ps1      # Builds classic 32-bit BMP-DIB multi-res icon.ico for Squirrel
├── src/
│   ├── main.js                   # Electron main process lifecycle & service wiring
│   ├── preload.js                # Isolated contextBridge API (window.ripple)
│   ├── shared/                   # IPC channel constants, defaults, strict validators
│   ├── main/
│   │   ├── window_mgr.js         # Transparent overlay bounds, Notch Mode & multi-monitor sync
│   │   ├── lookup_window_mgr.js  # Frameless Ripple Lookup popover window manager
│   │   ├── vision_window.js      # Pre-warmed fullscreen Ripple Vision overlay manager
│   │   ├── tray_mgr.js           # System tray menu, Vision trigger & live update state
│   │   ├── ipc_handlers.js       # Validated IPC endpoints
│   │   ├── platform/win32/       # Shared stdio helper_client.js & SMTC media adapter
│   │   └── services/             # Store, weather, launchers, clipboard, tasks, shelf, lookup,
│   │                             # vision, vision_intel, lens_view, gemini_view, startup,
│   │                             # shortcuts, fullscreen & auto-updater
│   └── renderer/
│       ├── components/           # IslandShell, TabCarousel, Equalizer, DropPortal, VisionDrawer
│       ├── vision/               # VisionOverlay.jsx, Catmull-Rom lasso_engine.js & overlay styles
│       ├── lookup/               # LookupApp.jsx popover surface
│       ├── tabs/                 # Modular tab views (Media, Dashboard, Launchers, Search, AI,
│       │                         # Clipboard, Tasks, Shelf, Settings)
│       ├── hooks/                # Clock, weather, battery, media, hardware, clipboard, tasks, shelf, swipe
│       ├── store/                # Zustand shell & optimistic settings stores
│       ├── styles/               # Spring animations, themes, notch geometry, borders & Vision drawer
│       └── utils/                # Pill priority resolver & theme application
└── tests/unit/                   # Vitest unit test suites
```

### Security Model

- Renderer windows run with `contextIsolation: true` and `nodeIntegration: false`, with `sandbox: true` enforced on embedded `WebContentsView` web surfaces (Gemini & Google Lens).
- Production Electron Fuses enabled (`RunAsNode: false`, `EnableCookieEncryption: true`, `EnableEmbeddedAsarIntegrityValidation: true`, `OnlyLoadAppFromAsar: true`).
- Strict validation on all IPC channels, CSS colors, HTTPS background URLs, and whitelisted launcher URI schemes.

---

## Development

### Prerequisites

- **Windows 10 or 11 (x64)**
- **Node.js 20+** (CI builds on Node 24)
- **No external .NET SDK needed** — `scripts/build_helper.mjs` auto-discovers and compiles `native/helper/*.cs` using Windows' built-in .NET Framework 4.x `csc.exe`, `System.Management.dll`, and `C:\Windows\System32\WinMetadata`.

### Run Locally

```powershell
git clone [https://github.com/Rajibul-Hossain/ripple.git](https://github.com/Rajibul-Hossain/ripple.git)
cd ripple
npm install
npm start
```

`prestart`, `prepackage`, and `premake` automatically compile `build/win32/ripple_helper.exe` whenever any `.cs` file in `native/helper/` changes.

### Scripts

| Command                | Description                                                               |
| :--------------------- | :------------------------------------------------------------------------ |
| `npm start`            | Compiles `ripple_helper.exe` (if changed) and starts Ripple in dev mode   |
| `npm run build:helper` | Compiles `native/helper/*.cs` → `build/win32/ripple_helper.exe`           |
| `npm run lint`         | Runs `oxlint` and `oxfmt --check`                                         |
| `npm run lint:fix`     | Auto-fixes lint warnings and formats all files                            |
| `npm test`             | Runs all Vitest unit test suites                                          |
| `npm run make`         | Packages the app and builds the Squirrel Windows installer in `out/make/` |

---

## Tech Stack

- **Desktop Runtime:** Electron 45 · Electron Forge 8 · Squirrel.Windows
- **UI & State:** React 19 · Vite 8 · Zustand 5 · Canvas 2D Spline Engine · Pure CSS spring animations & `@property` borders
- **Native Windows Layer:** C# (.NET Framework 4.x `csc.exe`) · WinRT SMTC & OCR · Core Audio COM · WMI · UI Automation · Win32 `user32.dll` / `hid.dll`
- **Quality & CI/CD:** Vitest 5 · Oxlint · Oxfmt · GitHub Actions

---

## License

**GNU General Public License v3.0 (GPL-3.0)**

Copyright (c) 2026 Rajibul Hossain

Ripple is free and open-source software licensed under the GNU General Public License v3.0.

You are free to use, modify, and redistribute this software under the terms of the GPL-3.0 license.

See the [LICENSE](LICENSE) file for the complete license text.
