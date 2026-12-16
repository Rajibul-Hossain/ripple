import { valid_themes } from '../../shared/defaults.js';
import { is_safe_https_url, is_valid_color } from '../../shared/validators.js';

const managed_vars = [
  '--island-bg',
  '--island-text',
  '--island-muted',
  '--island-btn-bg',
  '--island-btn-text',
  '--island-bg-image',
  '--border-accent',
  '--border-speed',
];

const speed_map = {
  slow: '5.5s',
  normal: '3s',
  fast: '1.4s',
};

export function resolve_theme_name(theme) {
  return valid_themes.includes(theme) ? theme : 'default';
}

export function build_theme_overrides(settings = {}) {
  const vars = {};

  if (
    typeof settings.island_color === 'string' &&
    settings.island_color.trim()
  ) {
    const bg = settings.island_color.trim();
    if (is_valid_color(bg)) {
      vars['--island-bg'] = bg;
    }
  }

  if (typeof settings.text_color === 'string' && settings.text_color.trim()) {
    const fg = settings.text_color.trim();
    if (is_valid_color(fg)) {
      vars['--island-text'] = fg;
      vars['--island-muted'] = `color-mix(in srgb, ${fg} 58%, transparent)`;
      vars['--island-btn-bg'] = fg;
      vars['--island-btn-text'] = vars['--island-bg'] || '#000000';
    }
  }

  if (
    typeof settings.bg_image_url === 'string' &&
    settings.bg_image_url.trim()
  ) {
    const url = settings.bg_image_url.trim();
    if (is_safe_https_url(url)) {
      const safe_href = new URL(url).href.replace(/["\\]/g, '');
      vars['--island-bg-image'] =
        `linear-gradient(rgba(0, 0, 0, 0.32), rgba(0, 0, 0, 0.32)), url("${safe_href}")`;
    }
  }

  if (
    typeof settings.border_color === 'string' &&
    settings.border_color.trim()
  ) {
    const bc = settings.border_color.trim();
    if (is_valid_color(bc)) {
      vars['--border-accent'] = bc;
    }
  }

  if (
    typeof settings.border_speed === 'string' &&
    speed_map[settings.border_speed]
  ) {
    vars['--border-speed'] = speed_map[settings.border_speed];
  }

  return vars;
}

export function apply_theme_to_root(
  settings = {},
  root = globalThis.document?.documentElement,
) {
  if (!root) return;

  const theme = resolve_theme_name(settings.theme);
  root.setAttribute('data-theme', theme);

  const overrides = build_theme_overrides(settings);
  for (const prop of managed_vars) {
    if (overrides[prop]) {
      root.style.setProperty(prop, overrides[prop]);
    } else {
      root.style.removeProperty(prop);
    }
  }
}
