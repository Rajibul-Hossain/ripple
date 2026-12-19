import { BrowserWindow, screen } from 'electron';
import { ipc, window_cfg } from '../shared/constants.js';
import {
  compute_island_pos,
  list_displays,
  resolve_display,
} from './services/display_svc.js';
import { read_native_hwnd } from './services/fullscreen_svc.js';

let island_win = null;
let current_h = window_cfg.canvas_h;
let display_mode = 'primary';
let notch_mode = false;
let last_display_id = null;
let cursor_timer = null;
let user_hidden = false;
let fullscreen_hidden = false;
let renderer_ignore_mouse = true;
let drag_armed = false;
let drag_release_timer = null;

function apply_mouse_ignore() {
  if (!island_win || island_win.isDestroyed()) return;
  const should_ignore = !drag_armed && renderer_ignore_mouse;
  island_win.setIgnoreMouseEvents(should_ignore, { forward: true });
}

function get_target_display() {
  return resolve_display(screen, display_mode);
}

function clamp_window_height(raw_h, display = get_target_display()) {
  const area_h =
    (notch_mode ? display?.bounds?.height : display?.workArea?.height) ??
    display?.workArea?.height ??
    window_cfg.canvas_h_tall;
  const top_pad = notch_mode ? 0 : window_cfg.top_offset;
  const max_h = Math.max(window_cfg.canvas_h, area_h - top_pad);
  const parsed = Math.round(Number(raw_h));
  if (!Number.isFinite(parsed)) return window_cfg.canvas_h;
  return Math.max(
    window_cfg.canvas_h,
    Math.min(window_cfg.canvas_h_tall, max_h, parsed),
  );
}

function stop_cursor_watcher() {
  clearInterval(cursor_timer);
  cursor_timer = null;
}

function sync_cursor_watcher() {
  stop_cursor_watcher();
  if (display_mode !== 'cursor') return;
  if (!island_win || island_win.isDestroyed()) return;
  if ((screen.getAllDisplays?.().length ?? 1) <= 1) return;

  cursor_timer = setInterval(() => {
    if (!island_win || island_win.isDestroyed()) return;
    if (!island_win.isVisible() || island_win.isFocused()) return;
    const target = resolve_display(screen, 'cursor');
    if (target && target.id !== last_display_id) {
      reposition_island();
    }
  }, 450);
}

export function get_island_window() {
  return island_win;
}

export function get_island_hwnd() {
  if (!island_win || island_win.isDestroyed()) return '0';
  try {
    return read_native_hwnd(island_win.getNativeWindowHandle());
  } catch {
    return '0';
  }
}

export function get_connected_displays() {
  return list_displays(screen);
}

export function set_island_ignore_mouse(ignore) {
  renderer_ignore_mouse = Boolean(ignore);
  apply_mouse_ignore();
}

export function set_drag_armed(active) {
  const next = Boolean(active);
  clearTimeout(drag_release_timer);
  drag_release_timer = null;

  if (next) {
    if (drag_armed) return;
    drag_armed = true;
    apply_mouse_ignore();
    if (island_win && !island_win.isDestroyed()) {
      island_win.webContents.send(ipc.drag_arm, true);
    }
    return;
  }

  if (!drag_armed) return;
  drag_release_timer = setTimeout(() => {
    drag_release_timer = null;
    drag_armed = false;
    apply_mouse_ignore();
    if (island_win && !island_win.isDestroyed()) {
      island_win.webContents.send(ipc.drag_arm, false);
    }
  }, 220);
}

export function set_display_mode(mode = 'primary') {
  display_mode =
    typeof mode === 'string' && mode.trim() ? mode.trim() : 'primary';
  reposition_island();
  sync_cursor_watcher();
}

export function set_notch_mode(enabled = false) {
  notch_mode = Boolean(enabled);
  reposition_island();
}

export function set_island_height(raw_h) {
  const display = get_target_display();
  const next_h = clamp_window_height(raw_h, display);
  if (next_h === current_h) return current_h;
  current_h = next_h;
  if (!island_win || island_win.isDestroyed()) return current_h;
  const { x, y } = compute_island_pos(
    display,
    window_cfg.canvas_w,
    window_cfg.top_offset,
    notch_mode,
  );
  last_display_id = display?.id ?? null;
  island_win.setBounds({
    x,
    y,
    width: window_cfg.canvas_w,
    height: current_h,
  });
  return current_h;
}

export function reposition_island() {
  if (!island_win || island_win.isDestroyed()) return;
  const display = get_target_display();
  current_h = clamp_window_height(current_h, display);
  const { x, y } = compute_island_pos(
    display,
    window_cfg.canvas_w,
    window_cfg.top_offset,
    notch_mode,
  );
  last_display_id = display?.id ?? null;
  island_win.setBounds({
    x,
    y,
    width: window_cfg.canvas_w,
    height: current_h,
  });
}

export function set_fullscreen_hidden(hidden) {
  fullscreen_hidden = Boolean(hidden);
  if (!island_win || island_win.isDestroyed()) return;
  if (fullscreen_hidden) {
    if (island_win.isVisible() && !island_win.isFocused()) {
      island_win.hide();
    }
  } else if (!user_hidden && !island_win.isVisible()) {
    reposition_island();
    island_win.showInactive();
  }
}

export function focus_island_window() {
  if (!island_win || island_win.isDestroyed()) return false;
  user_hidden = false;
  reposition_island();
  renderer_ignore_mouse = false;
  apply_mouse_ignore();
  island_win.show();
  island_win.focus();
  return true;
}

export function toggle_island_window() {
  if (!island_win || island_win.isDestroyed()) return false;
  if (island_win.isVisible()) {
    user_hidden = true;
    island_win.hide();
    return false;
  }
  user_hidden = false;
  reposition_island();
  island_win.showInactive();
  return true;
}

export function create_island_window({
  preload_path,
  dev_url,
  html_path,
  initial_display_mode = 'primary',
  initial_notch_mode = false,
}) {
  current_h = window_cfg.canvas_h;
  display_mode = initial_display_mode || 'primary';
  notch_mode = Boolean(initial_notch_mode);
  user_hidden = false;
  fullscreen_hidden = false;
  renderer_ignore_mouse = true;
  drag_armed = false;
  clearTimeout(drag_release_timer);
  drag_release_timer = null;

  const display = get_target_display();
  last_display_id = display?.id ?? null;
  const { x, y } = compute_island_pos(
    display,
    window_cfg.canvas_w,
    window_cfg.top_offset,
    notch_mode,
  );

  island_win = new BrowserWindow({
    x,
    y,
    width: window_cfg.canvas_w,
    height: current_h,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: preload_path,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  island_win.setAlwaysOnTop(true, 'screen-saver');
  island_win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  apply_mouse_ignore();

  island_win.once('ready-to-show', () => {
    if (!user_hidden && !fullscreen_hidden) {
      island_win.showInactive();
    }
    sync_cursor_watcher();
  });

  const on_display_change = () => {
    reposition_island();
    sync_cursor_watcher();
  };
  screen.on('display-metrics-changed', on_display_change);
  screen.on('display-added', on_display_change);
  screen.on('display-removed', on_display_change);

  island_win.on('closed', () => {
    stop_cursor_watcher();
    clearTimeout(drag_release_timer);
    drag_release_timer = null;
    drag_armed = false;
    renderer_ignore_mouse = true;
    screen.removeListener('display-metrics-changed', on_display_change);
    screen.removeListener('display-added', on_display_change);
    screen.removeListener('display-removed', on_display_change);
    island_win = null;
    current_h = window_cfg.canvas_h;
    last_display_id = null;
  });

  if (dev_url) {
    island_win.loadURL(dev_url);
  } else {
    island_win.loadFile(html_path);
  }

  return island_win;
}
