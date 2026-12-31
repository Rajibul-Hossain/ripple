import type { FeatureItem } from '@/types/content';

export const VERIFIED_FEATURES: FeatureItem[] = [
  {
    id: 'ripple-vision',
    eyebrow: 'Ripple Vision · Circle to Search',
    title: 'Circle anything on screen. Search it instantly.',
    description:
      'Press Alt + Shift + V to freeze your active display, draw a 60fps Catmull-Rom spline lasso around anything on screen, and fly the crop straight into the expanded Island.',
    detail:
      'Runs a 3-layer pipeline: offline WinRT OCR and top-5 dominant hex swatches locally, embedded Google Lens inside the Island, and 1-click Gemini or Shelf handoff.',
    mediaSrc: '/screenshots/ripple-vision.png',
    mediaAlt: 'Ripple Vision Circle to Search lasso and results drawer',
    placeholderNote: 'Drop capture at public/screenshots/ripple-vision.png',
    surface: 'dark',
  },
  {
    id: 'ripple-lookup',
    eyebrow: 'Ripple Lookup',
    title: 'Inspect words, code, and images without losing focus.',
    description:
      'Hold 3 fingers on a Precision Touchpad or press Ctrl + Alt + Space to morph seamlessly from Quick to Details to Deep over any Windows app.',
    detail:
      'Combines Dictionary and Wikipedia with instant offline cards for hex colors, unit conversions, math, Unix timestamps, code identifiers, and WinRT OCR over non-selectable images.',
    mediaSrc: '/screenshots/ripple-lookup.png',
    mediaAlt: 'Ripple Lookup popover card over Windows desktop',
    placeholderNote: 'Drop capture at public/screenshots/ripple-lookup.png',
    surface: 'light',
  },
  {
    id: 'adaptive-shell',
    eyebrow: 'Pill Mode & Notch Mode',
    title: 'Float as a pill or anchor flush to the top bezel.',
    description:
      'Switch between a floating Dynamic Island and Notch Mode with concave SVG bezel shoulders, priority live activities, and unified animated borders.',
    detail:
      'Includes Default, Invisible, Sleek Black, and Windows 95 themes, multi-monitor pinning, and automatic fullscreen hiding.',
    mediaSrc: '/screenshots/island-notch.png',
    mediaAlt: 'Ripple Pill Mode and Notch Mode on Windows',
    placeholderNote: 'Drop capture at public/screenshots/island-notch.png',
    surface: 'dark',
  },
  {
    id: 'hardware-hud',
    eyebrow: 'Native C# Win32 Helper',
    title: 'Hardware HUD, privacy dots, and live audio metering.',
    description:
      'Event-driven Core Audio volume, WMI brightness, and Windows ConsentStore webcam/mic privacy dots run through a single native C# helper at 0% idle CPU.',
    detail:
      'Includes on-demand stereo peak metering for the live equalizer and native SMTC media controls for Spotify, browsers, and local players.',
    mediaSrc: '/screenshots/hardware-hud.png',
    mediaAlt: 'Ripple Volume HUD, privacy dots, and live equalizer',
    placeholderNote: 'Drop capture at public/screenshots/hardware-hud.png',
    surface: 'light',
  },
  {
    id: 'shelf-clipboard',
    eyebrow: 'Magnetic Drop Shelf & Clipboard',
    title: 'Park files at the top edge. Reach every copy.',
    description:
      'Drag local files, screenshots, browser images, or links onto the magnetic Drop Shelf with native Windows icons and one-drag OS drag-out into any window.',
    detail:
      'Paired with real-time clipboard history, external-copy pill toasts, and one-click re-copy.',
    mediaSrc: '/screenshots/clipboard-shelf.png',
    mediaAlt: 'Ripple Clipboard history and magnetic Drop Shelf',
    placeholderNote: 'Drop capture at public/screenshots/clipboard-shelf.png',
    surface: 'dark',
  },
];
