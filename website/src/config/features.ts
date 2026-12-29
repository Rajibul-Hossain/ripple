import type { FeatureItem } from '@/types/content';

export const VERIFIED_FEATURES: FeatureItem[] = [
  {
    id: 'island-shell',
    eyebrow: 'Dynamic Desktop Companion',
    title: 'Always within reach. Never in the way.',
    description:
      'Ripple sits quietly at the top of your Windows display and expands smoothly when you need media controls, clipboard history, tasks, or quick utilities.',
    detail:
      'Built with native Win32 positioning and fullscreen awareness so it stays out of your way during games and full-screen video.',
    mediaAlt: 'Ripple compact pill expanding on a Windows desktop',
    placeholderNote: 'Drop real capture at public/screenshots/island-shell.png',
    surface: 'light',
  },
  {
    id: 'media-controls',
    eyebrow: 'Media & Audio',
    title: 'Control playback without switching windows.',
    description:
      'View active track details, live equalizer motion, and native Windows media controls directly from the island.',
    detail:
      'Backed by a lightweight C# native helper hooked into Windows media and audio APIs for instant response.',
    mediaAlt: 'Ripple Media tab showing active playback controls',
    placeholderNote: 'Drop real capture at public/screenshots/media-tab.png',
    surface: 'dark',
  },
  {
    id: 'clipboard-shelf',
    eyebrow: 'Clipboard & File Shelf',
    title: 'Keep what you copy and drag right at the top.',
    description:
      'Access recent clipboard entries in a focused dark panel and drop files onto the temporary shelf while moving between apps.',
    detail:
      'Designed for fast multi-window workflows with keyboard shortcuts and drag-and-drop portal support.',
    mediaAlt: 'Ripple Clipboard and Shelf panels',
    placeholderNote: 'Drop real capture at public/screenshots/clipboard-shelf.png',
    surface: 'light',
  },
  {
    id: 'lookup-vision',
    eyebrow: 'Lookup & Screen Vision',
    title: 'Inspect, look up, and act on anything on screen.',
    description:
      'Trigger instant word lookup from selected text or invoke the screen vision lasso to inspect visual content without leaving your workflow.',
    detail:
      'Combines native selection capture with dedicated lookup and vision overlays.',
    mediaAlt: 'Ripple Word Lookup and Vision Overlay in action',
    placeholderNote: 'Drop real capture at public/screenshots/lookup-vision.png',
    surface: 'dark',
  },
];