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
    summary: 'Overview of Ripple and how it integrates with the Windows desktop.',
    blocks: [
      {
        heading: 'What Ripple is',
        body: 'Ripple is a compact, Dynamic Island-inspired desktop companion for Windows. It runs as an Electron application paired with a lightweight C# native helper for Win32 media, audio, brightness, privacy, and selection hooks.',
      },
      {
        heading: 'Core surfaces',
        body: 'The main island organizes daily utilities into tabs—Dashboard, Media, Clipboard, Tasks, Shelf, Launchers, Search, AI, and Settings—alongside dedicated overlays for Word Lookup and Screen Vision.',
      },
    ],
  },
  {
    slug: 'installation',
    group: 'Getting Started',
    title: 'Installation',
    summary: 'Download and install Ripple from GitHub Releases.',
    blocks: [
      {
        heading: 'Windows installer',
        body: 'Download the latest verified installer from the Download page or GitHub Releases. Run the executable to install Ripple and optionally enable launch at startup from Settings.',
      },
      {
        heading: 'SmartScreen notice',
        body: 'If Windows SmartScreen prompts on an unsigned open-source build, verify the release originates from Rajibul-Hossain/ripple on GitHub before proceeding.',
      },
    ],
  },
  {
    slug: 'usage',
    group: 'Guides',
    title: 'Basic Usage & Shortcuts',
    summary: 'Interacting with the island, tabs, and overlays.',
    blocks: [
      {
        heading: 'Navigating the island',
        body: 'Hover or click the top pill to expand the active view. Switch between tabs using the carousel or configured global shortcuts in Settings.',
      },
      {
        heading: 'Fullscreen awareness',
        body: 'Ripple monitors active fullscreen windows and automatically stays out of the way during fullscreen video playback or games.',
      },
    ],
  },
  {
    slug: 'development',
    group: 'Development',
    title: 'Development Setup',
    summary: 'Building the Electron app and C# native helper locally.',
    blocks: [
      {
        heading: 'Clone and install',
        body: 'Ripple uses Electron Forge, Vite, React, and a C# helper compiled via scripts/build_helper.mjs.',
        code: 'git clone https://github.com/Rajibul-Hossain/ripple.git\ncd ripple\nnpm install\nnpm start',
      },
      {
        heading: 'Running tests',
        body: 'Unit tests cover services, stores, hooks, and platform helpers using Vitest.',
        code: 'npm test',
      },
    ],
  },
];