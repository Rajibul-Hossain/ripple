export const valid_themes = [
  'default',
  'invisible',
  'sleek_black',
  'win95',
  'milky_glass',
  'botanical_frost',
  'clay_soft',
  'amber_crt',
];
export const valid_time_formats = ['12h', '24h'];
export const valid_weather_units = ['C', 'F'];
export const valid_border_styles = [
  'off',
  'solid',
  'orbit',
  'rainbow',
  'pulse',
];
export const valid_border_speeds = ['slow', 'normal', 'fast'];
export const valid_shortcuts = [
  'off',
  'CommandOrControl+Shift+Space',
  'Alt+Space',
  'Alt+R',
  'CommandOrControl+Alt+R',
];
export const valid_vision_shortcuts = [
  'off',
  'Alt+Shift+V',
  'CommandOrControl+Alt+V',
  'Alt+Shift+S',
  'Alt+V',
];

export const default_tab_order = Object.freeze([
  'media',
  'dashboard',
  'launchers',
  'search',
  'ai',
  'clipboard',
  'tasks',
  'shelf',
  'settings',
  'vision',
  'timer',
]);

export const locked_tab_ids = Object.freeze(['settings']);

export const border_color_presets = Object.freeze([
  '#38bdf8',
  '#a855f7',
  '#1db954',
  '#f43f5e',
  '#f59e0b',
  '#fafafa',
]);

export const default_settings = Object.freeze({
  lookup_enabled: true,
  time_format: '12h',
  default_tab: 1,
  show_tab_dock: true,
  tab_order: default_tab_order,
  hidden_tabs: Object.freeze([]),
  auto_start: false,
  global_shortcut: 'CommandOrControl+Shift+Space',
  vision_shortcut: 'Alt+Shift+V',
  display_mode: 'primary',
  hide_fullscreen: true,
  track_peek: true,
  theme: 'default',
  notch_mode: false,
  island_border: false,
  border_style: 'off',
  border_color: '#38bdf8',
  border_speed: 'normal',
  hide_inactive: false,
  island_color: '',
  text_color: '',
  bg_image_url: '',
  low_battery_alerts: true,
  standby_mode: false,
  large_standby: false,
  weather_location: '',
  weather_unit: 'C',
});

export const default_launchers = Object.freeze([
  { id: 'discord', label: 'discord', uri: 'discord://' },
  { id: 'spotify', label: 'spotify', uri: 'spotify://' },
  { id: 'sms', label: 'sms', uri: 'sms:' },
  { id: 'tel', label: 'tel', uri: 'tel:' },
]);
