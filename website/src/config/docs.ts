export interface DocArticle {
  slug: string;
  group: 'Getting Started' | 'Guides' | 'Development';
  title: string;
  summary: string;
  blocks: { heading: string; body: string; code?: string }[];
}

export const DOC_ARTICLES: DocArticle[] = [
  {
    slug: 'introduction',
    group: 'Getting Started',
    title: 'Introduction',
    summary:
      'A native-feeling Dynamic Island & top-bezel notch overlay for Windows 10 & 11.',
    blocks: [
      {
        heading: 'Architecture Overview',
        body: 'Ripple pairs an Electron 45 + React 19 interface with a modular 64-bit native C# Win32/WinRT helper (ripple_helper.exe) that handles SMTC media, Core Audio volume/metering, WMI brightness, ConsentStore privacy dots, offline WinRT OCR, and Precision Touchpad lookup hooks over a single stdio pipe.',
      },
      {
        heading: 'Project Status',
        body: 'v1.5.0 is the final release of Ripple. The codebase remains open-source under GNU GPL-3.0 for anyone who wants to fork or build on top of it.',
      },
    ],
  },
  {
    slug: 'installation',
    group: 'Getting Started',
    title: 'Installation',
    summary: 'Install ripple-1.5.0 Setup.exe on Windows 10 or 11 (x64).',
    blocks: [
      {
        heading: 'Windows Installer',
        body: 'Download ripple-1.5.0 Setup.exe from GitHub Releases and run it. Ripple installs to %LOCALAPPDATA%\\ripple, configures shortcuts, and launches into the top edge and system tray.',
      },
      {
        heading: 'SmartScreen Notice',
        body: 'Releases are unsigned open-source builds. If Windows SmartScreen prompts on first run, select More info -> Run anyway, or compile from source.',
      },
    ],
  },
  {
    slug: 'shortcuts',
    group: 'Guides',
    title: 'Controls & Shortcuts',
    summary:
      'Default triggers for the Island, Ripple Vision, and Ripple Lookup.',
    blocks: [
      {
        heading: 'Global & Vision Shortcuts',
        body: 'Press Ctrl + Shift + Space to toggle and focus Ripple from any app. Press Alt + Shift + V to launch Ripple Vision (Circle to Search) on the active monitor. Press Esc or click outside to collapse or cancel.',
      },
      {
        heading: 'Ripple Lookup',
        body: 'Hold 3 fingers stationary on a Precision Touchpad or hold Ctrl + Alt + Space to morph through Quick, Details, and Deep lookup cards without stealing focus.',
      },
    ],
  },
  {
    slug: 'development',
    group: 'Development',
    title: 'Build from Source',
    summary: 'Compile ripple_helper.exe and run Ripple locally on Windows.',
    blocks: [
      {
        heading: 'Prerequisites',
        body: 'Requires Windows 10/11 (x64) and Node.js 20+. No external .NET SDK is required—scripts/build_helper.mjs compiles native/helper/*.cs using Windows built-in .NET Framework 4.x csc.exe.',
        code: 'git clone https://github.com/Rajibul-Hossain/ripple.git\ncd ripple\nnpm install\nnpm start',
      },
      {
        heading: 'Test & Package',
        body: 'Run Vitest unit suites or package the Squirrel Windows installer into out/make/.',
        code: 'npm test\nnpm run make',
      },
    ],
  },
];
