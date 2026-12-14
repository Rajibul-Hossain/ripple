export const valid_themes = ['default', 'invisible', 'sleek_black', 'win95'];
export const valid_time_formats = ['12h', '24h'];
export const valid_weather_units = ['C', 'F'];
export const valid_ai_providers = ['groq', 'openai', 'gemini', 'ollama'];

export const default_settings = Object.freeze({
  time_format: '12h',
  default_tab: 1,
  theme: 'default',
  island_border: false,
  hide_inactive: false,
  island_color: '',
  text_color: '',
  bg_image_url: '',
  low_battery_alerts: true,
  standby_mode: false,
  large_standby: false,
  weather_location: '',
  weather_unit: 'C',
  ai_provider: 'groq',
  ai_model: 'llama-3.3-70b-versatile',
});

export const default_launchers = Object.freeze([
  { id: 'discord', label: 'discord', uri: 'discord://' },
  { id: 'spotify', label: 'spotify', uri: 'spotify://' },
  { id: 'sms', label: 'sms', uri: 'sms:' },
  { id: 'tel', label: 'tel', uri: 'tel:' },
]);
