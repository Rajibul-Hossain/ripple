import { tabs } from './constants.js';
import {
  default_settings,
  valid_border_speeds,
  valid_border_styles,
  valid_shortcuts,
  valid_themes,
  valid_time_formats,
  valid_vision_shortcuts,
  valid_weather_units,
} from './defaults.js';

const hex_re = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const named_color_re = /^[a-zA-Z]{3,24}$/;
const rgb_hsl_re = /^(rgb|rgba|hsl|hsla)\(\s*[0-9.,\%\s/+-]+\)$/;
const display_id_re = /^\d{1,24}$/;

const allowed_launcher_protocols = new Set([
  'https:',
  'http:',
  'discord:',
  'spotify:',
  'sms:',
  'tel:',
  'mailto:',
  'ms-chat:',
]);

export function is_valid_color(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed === '') return true;
  return (
    hex_re.test(trimmed) ||
    named_color_re.test(trimmed) ||
    rgb_hsl_re.test(trimmed)
  );
}

export function is_safe_https_url(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed === '') return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function is_allowed_launcher_uri(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return allowed_launcher_protocols.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function is_valid_display_mode(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return (
    trimmed === 'primary' || trimmed === 'cursor' || display_id_re.test(trimmed)
  );
}

export function sanitize_settings(patch, base = default_settings) {
  const next = { ...default_settings, ...base };
  if (typeof next.lookup_enabled !== 'boolean') {
    next.lookup_enabled = default_settings.lookup_enabled;
  }
  if (!valid_vision_shortcuts.includes(next.vision_shortcut)) {
    next.vision_shortcut = default_settings.vision_shortcut;
  }
  if (!patch || typeof patch !== 'object') return next;

  if (valid_time_formats.includes(patch.time_format)) {
    next.time_format = patch.time_format;
  }

  if (
    Number.isInteger(patch.default_tab) &&
    patch.default_tab >= 0 &&
    patch.default_tab < tabs.length
  ) {
    next.default_tab = patch.default_tab;
  }

  if (valid_themes.includes(patch.theme)) {
    next.theme = patch.theme;
  }

  if (valid_shortcuts.includes(patch.global_shortcut)) {
    next.global_shortcut = patch.global_shortcut;
  }

  if (valid_vision_shortcuts.includes(patch.vision_shortcut)) {
    next.vision_shortcut = patch.vision_shortcut;
  }

  if (is_valid_display_mode(patch.display_mode)) {
    next.display_mode = patch.display_mode.trim();
  }

  for (const key of [
    'lookup_enabled',
    'auto_start',
    'hide_fullscreen',
    'track_peek',
    'notch_mode',
    'hide_inactive',
    'low_battery_alerts',
    'standby_mode',
    'large_standby',
  ]) {
    if (typeof patch[key] === 'boolean') {
      next[key] = patch[key];
    }
  }

  if (valid_border_styles.includes(patch.border_style)) {
    next.border_style = patch.border_style;
    next.island_border = patch.border_style !== 'off';
  } else if (typeof patch.island_border === 'boolean') {
    next.island_border = patch.island_border;
    if (!patch.island_border) {
      next.border_style = 'off';
    } else if (next.border_style === 'off') {
      next.border_style = 'solid';
    }
  }

  if (is_valid_color(patch.border_color)) {
    const color = patch.border_color.trim();
    next.border_color = color || default_settings.border_color;
  }

  if (valid_border_speeds.includes(patch.border_speed)) {
    next.border_speed = patch.border_speed;
  }

  if (is_valid_color(patch.island_color)) {
    next.island_color = patch.island_color.trim();
  }

  if (is_valid_color(patch.text_color)) {
    next.text_color = patch.text_color.trim();
  }

  if (is_safe_https_url(patch.bg_image_url)) {
    next.bg_image_url = patch.bg_image_url.trim();
  }

  if (typeof patch.weather_location === 'string') {
    next.weather_location = patch.weather_location.trim().slice(0, 80);
  }

  if (valid_weather_units.includes(patch.weather_unit)) {
    next.weather_unit = patch.weather_unit;
  }

  return next;
}