import { is_allowed_launcher_uri } from './validators.js';

const explicit_scheme_re = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const bare_domain_re =
  /^(localhost(:\d{1,5})?([/?#].*)?|([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,24}(:\d{1,5})?([/?#].*)?)$/;
const hex_color_re = /^#[0-9a-fA-F]{6}$/;

export const max_launcher_pins = 12;

export const pin_color_swatches = [
  '#1DB954',
  '#5865F2',
  '#FF0033',
  '#EA4335',
  '#25D366',
  '#38BDF8',
  '#A78BFA',
  '#F59E0B',
  '#EC4899',
  '#10A37F',
];

export const valid_launcher_icons = new Set([
  'spotify',
  'discord',
  'youtube',
  'github',
  'gmail',
  'whatsapp',
  'spark',
  'code',
  'doc',
  'media',
  'social',
  'globe',
]);

const brand_rules = [
  { match: ['spotify'], icon: 'spotify', color: '#1DB954' },
  { match: ['discord'], icon: 'discord', color: '#5865F2' },
  { match: ['youtube', 'youtu.be'], icon: 'youtube', color: '#FF0033' },
  { match: ['github'], icon: 'github', color: '#A78BFA' },
  {
    match: ['mail.google', 'gmail', 'outlook', 'mailto:'],
    icon: 'gmail',
    color: '#EA4335',
  },
  {
    match: ['whatsapp', 'telegram', 'sms:'],
    icon: 'whatsapp',
    color: '#25D366',
  },
  {
    match: ['chatgpt', 'openai', 'gemini', 'claude', 'perplexity'],
    icon: 'spark',
    color: '#10A37F',
  },
  {
    match: ['vscode', 'localhost', 'codepen', 'vercel', 'firebase'],
    icon: 'code',
    color: '#38BDF8',
  },
  {
    match: ['notion', 'docs.google', 'overleaf', 'drive.google'],
    icon: 'doc',
    color: '#F59E0B',
  },
  {
    match: ['figma', 'instagram', 'dribbble', 'netflix', 'twitch'],
    icon: 'media',
    color: '#EC4899',
  },
  {
    match: ['reddit', 'x.com', 'twitter', 'linkedin'],
    icon: 'social',
    color: '#F97316',
  },
];

export const default_launcher_pins = Object.freeze([
  Object.freeze({
    id: 'pin_spotify',
    label: 'Spotify',
    uri: 'spotify://',
    icon: 'spotify',
    color: '#1DB954',
  }),
  Object.freeze({
    id: 'pin_discord',
    label: 'Discord',
    uri: 'discord://',
    icon: 'discord',
    color: '#5865F2',
  }),
  Object.freeze({
    id: 'pin_youtube',
    label: 'YouTube',
    uri: 'https://www.youtube.com',
    icon: 'youtube',
    color: '#FF0033',
  }),
  Object.freeze({
    id: 'pin_github',
    label: 'GitHub',
    uri: 'https://github.com',
    icon: 'github',
    color: '#A78BFA',
  }),
  Object.freeze({
    id: 'pin_gmail',
    label: 'Gmail',
    uri: 'https://mail.google.com',
    icon: 'gmail',
    color: '#EA4335',
  }),
  Object.freeze({
    id: 'pin_whatsapp',
    label: 'WhatsApp',
    uri: 'https://web.whatsapp.com',
    icon: 'whatsapp',
    color: '#25D366',
  }),
]);

export function clone_default_pins() {
  return default_launcher_pins.map((item) => ({ ...item }));
}

export function normalize_launcher_uri(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 240);
  if (!trimmed || /\s/.test(trimmed)) return '';

  if (bare_domain_re.test(trimmed)) {
    const prefix = trimmed.toLowerCase().startsWith('localhost')
      ? 'http://'
      : 'https://';
    return `${prefix}${trimmed}`;
  }

  if (explicit_scheme_re.test(trimmed)) {
    return trimmed;
  }

  return '';
}

export function detect_brand_meta(uri = '', label = '') {
  const hay = `${uri} ${label}`.toLowerCase();
  for (const rule of brand_rules) {
    if (rule.match.some((needle) => hay.includes(needle))) {
      return { icon: rule.icon, color: rule.color };
    }
  }
  return { icon: 'globe', color: '#60A5FA' };
}

export function sanitize_launcher_pin(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 64) : '';
  const label =
    typeof raw.label === 'string' ? raw.label.trim().slice(0, 24) : '';
  const uri = normalize_launcher_uri(raw.uri);

  if (!id || !label || !uri || !is_allowed_launcher_uri(uri)) return null;

  const detected = detect_brand_meta(uri, label);
  const icon =
    typeof raw.icon === 'string' && valid_launcher_icons.has(raw.icon)
      ? raw.icon
      : detected.icon;
  const color =
    typeof raw.color === 'string' && hex_color_re.test(raw.color)
      ? raw.color
      : detected.color;

  return { id, label, uri, icon, color };
}
