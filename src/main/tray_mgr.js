import fs from 'node:fs';
import { Menu, Tray, app, nativeImage } from 'electron';
import {
  get_island_window,
  reposition_island,
  toggle_island_window,
} from './window_mgr.js';

let tray = null;

function create_fallback_icon() {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.max(4.5, Math.min(10.5, x));
      const d = Math.hypot(x - cx, y - 7.5);
      const idx = (y * size + x) * 4;

      if (d <= 3.1) {
        buf[idx] = 245;
        buf[idx + 1] = 245;
        buf[idx + 2] = 245;
        buf[idx + 3] = 255;
      } else if (d <= 4.1) {
        buf[idx] = 25;
        buf[idx + 1] = 25;
        buf[idx + 2] = 25;
        buf[idx + 3] = 255;
      }
    }
  }

  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

function load_tray_icon(icon_path) {
  if (typeof icon_path === 'string' && icon_path && fs.existsSync(icon_path)) {
    const img = nativeImage.createFromPath(icon_path);
    if (!img.isEmpty()) {
      return img.resize({ width: 16, height: 16, quality: 'best' });
    }
  }
  return create_fallback_icon();
}

export function create_tray({
  is_dev = false,
  icon_path = '',
  on_check_updates = null,
  on_quit = null,
} = {}) {
  tray = new Tray(load_tray_icon(icon_path));
  tray.setToolTip(`Ripple v${app.getVersion()}`);

  const items = [
    { label: 'Show / Hide Ripple', click: () => toggle_island_window() },
    { label: 'Reset Position', click: () => reposition_island() },
  ];

  if (typeof on_check_updates === 'function') {
    items.push({
      label: 'Check for Updates',
      click: () => on_check_updates(),
    });
  }

  if (is_dev) {
    items.push({
      label: 'Toggle DevTools',
      click: () => {
        const win = get_island_window();
        if (!win || win.isDestroyed()) return;
        if (win.webContents.isDevToolsOpened()) {
          win.webContents.closeDevTools();
        } else {
          win.webContents.openDevTools({ mode: 'detach' });
        }
      },
    });
  }

  items.push(
    { type: 'separator' },
    {
      label: 'Quit Ripple',
      click: () => {
        if (typeof on_quit === 'function') {
          on_quit();
        } else {
          app.quit();
        }
      },
    },
  );

  tray.setContextMenu(Menu.buildFromTemplate(items));
  tray.on('click', () => toggle_island_window());

  return tray;
}

export function destroy_tray() {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}
