export const window_cfg = {
  canvas_w: 440,
  canvas_h: 340,
  top_offset: 8,
};

export const ipc = {
  set_ignore_mouse: 'win:set-ignore-mouse',
  toggle_window: 'win:toggle',
  window_blurred: 'win:blurred',
  get_platform: 'app:get-platform',
  get_settings: 'settings:get',
  update_settings: 'settings:update',
  reset_settings: 'settings:reset',
  set_api_key: 'secrets:set-key',
  get_api_key_hint: 'secrets:get-hint',
  get_weather: 'weather:get',
  get_media: 'media:get',
  control_media: 'media:control',
  open_launcher: 'launcher:open-uri',
  open_search: 'launcher:open-search',
  get_launchers: 'launcher:get-pins',
  add_launcher: 'launcher:add-pin',
  remove_launcher: 'launcher:remove-pin',
  move_launcher: 'launcher:move-pin',
  reset_launchers: 'launcher:reset-pins',
  get_clipboard: 'clipboard:get',
  copy_clipboard: 'clipboard:copy',
  remove_clipboard: 'clipboard:remove',
  clear_clipboard: 'clipboard:clear',
  clipboard_updated: 'clipboard:updated',
  get_tasks: 'tasks:get',
  add_task: 'tasks:add',
  toggle_task: 'tasks:toggle',
  remove_task: 'tasks:remove',
  clear_done_tasks: 'tasks:clear-done',
  gemini_sync: 'gemini:sync',
  gemini_action: 'gemini:action',
  gemini_state: 'gemini:state',
};

export const tabs = [
  { id: 'media', label: 'Now Playing' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'launchers', label: 'Launchers' },
  { id: 'search', label: 'Search' },
  { id: 'ai', label: 'Gemini' },
  { id: 'clipboard', label: 'Clipboard' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'settings', label: 'Settings' },
];

export const default_tab_index = 1;
