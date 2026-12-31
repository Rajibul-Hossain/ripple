import fs from 'node:fs';
import { Menu, Tray, app, nativeImage } from 'electron';
import {
  get_island_window,
  reposition_island,
  toggle_island_window,
} from './window_mgr.js';

let tray = null;
let tray_opts = null;
let update_state = null;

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

function build_update_item() {
  if (!tray_opts) return null;
  const status = update_state?.status;

  if (status === 'ready' && typeof tray_opts.on_install_update === 'function') {
    const ver = update_state.release_name
      ? ` (${update_state.release_name})`
      : '';
    return {
      label: `Restart to Update${ver}`,
      click: () => tray_opts.on_install_update(),
    };
  }

  if (status === 'downloading') {
    return { label: 'Downloading Update...', enabled: false };
  }

  if (status === 'checking') {
    return { label: 'Checking for Updates...', enabled: false };
  }

  if (typeof tray_opts.on_check_updates === 'function') {
    return {
      label: 'Check for Updates',
      click: () => tray_opts.on_check_updates(),
    };
  }

  return null;
}

function rebuild_menu() {
  if (!tray || tray.isDestroyed() || !tray_opts) return;

  const items = [
    { label: 'Show / Hide Ripple', click: () => toggle_island_window() },
  ];

  if (typeof tray_opts.on_trigger_vision === 'function') {
    items.push({
      label: 'Ripple Vision (Circle to Search)',
      click: () => tray_opts.on_trigger_vision(),
    });
  }

  items.push({ label: 'Reset Position', click: () => reposition_island() });

  const update_item = build_update_item();
  if (update_item) items.push(update_item);

  if (tray_opts.is_dev) {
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
        if (typeof tray_opts.on_quit === 'function') {
          tray_opts.on_quit();
        } else {
          app.quit();
        }
      },
    },
  );

  tray.setContextMenu(Menu.buildFromTemplate(items));
}

export function set_tray_update_state(next_state) {
  update_state = next_state || null;
  rebuild_menu();
}

export function create_tray({
  is_dev = false,
  icon_path = '',
  on_trigger_vision = null,
  on_check_updates = null,
  on_install_update = null,
  on_quit = null,
} = {}) {
  tray_opts = {
    is_dev,
    on_trigger_vision,
    on_check_updates,
    on_install_update,
    on_quit,
  };

  tray = new Tray(load_tray_icon(icon_path));
  tray.setToolTip(`Ripple v${app.getVersion()}`);
  rebuild_menu();
  tray.on('click', () => toggle_island_window());

  return tray;
}

export function destroy_tray() {
  if (tray) {
    tray.destroy();
    tray = null;
  }
  tray_opts = null;
  update_state = null;
}
