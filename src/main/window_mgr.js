import { BrowserWindow, screen } from 'electron';
import { window_cfg } from '../shared/constants.js';
import { get_primary_pos } from './platform/win32/window_pos.js';

let island_win = null;
let current_h = window_cfg.canvas_h;

function clamp_window_height(raw_h) {
  const display = screen.getPrimaryDisplay();
  const max_h = Math.max(
    window_cfg.canvas_h,
    display.workArea.height - window_cfg.top_offset,
  );
  const parsed = Math.round(Number(raw_h));
  if (!Number.isFinite(parsed)) return window_cfg.canvas_h;
  return Math.max(
    window_cfg.canvas_h,
    Math.min(window_cfg.canvas_h_tall, max_h, parsed),
  );
}

export function get_island_window() {
  return island_win;
}

export function set_island_height(raw_h) {
  const next_h = clamp_window_height(raw_h);
  if (next_h === current_h) return current_h;
  current_h = next_h;
  if (!island_win || island_win.isDestroyed()) return current_h;
  const { x, y } = get_primary_pos(screen, window_cfg.canvas_w);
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
  current_h = clamp_window_height(current_h);
  const { x, y } = get_primary_pos(screen, window_cfg.canvas_w);
  island_win.setBounds({
    x,
    y,
    width: window_cfg.canvas_w,
    height: current_h,
  });
}

export function toggle_island_window() {
  if (!island_win || island_win.isDestroyed()) return false;
  if (island_win.isVisible()) {
    island_win.hide();
    return false;
  }
  reposition_island();
  island_win.showInactive();
  return true;
}

export function create_island_window({ preload_path, dev_url, html_path }) {
  current_h = window_cfg.canvas_h;
  const { x, y } = get_primary_pos(screen, window_cfg.canvas_w);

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
  island_win.setIgnoreMouseEvents(true, { forward: true });

  island_win.once('ready-to-show', () => {
    island_win.showInactive();
  });

  const on_display_change = () => reposition_island();
  screen.on('display-metrics-changed', on_display_change);
  screen.on('display-added', on_display_change);
  screen.on('display-removed', on_display_change);

  island_win.on('closed', () => {
    screen.removeListener('display-metrics-changed', on_display_change);
    screen.removeListener('display-added', on_display_change);
    screen.removeListener('display-removed', on_display_change);
    island_win = null;
    current_h = window_cfg.canvas_h;
  });

  if (dev_url) {
    island_win.loadURL(dev_url);
  } else {
    island_win.loadFile(html_path);
  }

  return island_win;
}
