import { app, BrowserWindow, clipboard, safeStorage, shell } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { ipc } from './shared/constants.js';
import { create_island_window, get_island_window } from './main/window_mgr.js';
import { create_tray, destroy_tray } from './main/tray_mgr.js';
import { register_ipc_handlers } from './main/ipc_handlers.js';
import { create_store_svc } from './main/services/store_svc.js';
import { create_secret_svc } from './main/services/secret_svc.js';
import { create_weather_svc } from './main/services/weather_svc.js';
import { create_launcher_svc } from './main/services/launcher_svc.js';
import { create_clipboard_svc } from './main/services/clipboard_svc.js';
import { create_tasks_svc } from './main/services/tasks_svc.js';
import { create_ai_key_svc } from './main/services/ai_key_svc.js';
import { create_ai_svc } from './main/services/ai_svc.js';
import { create_platform_media } from './main/platform/index.js';

if (started) {
  app.quit();
}

const got_lock = app.requestSingleInstanceLock();
if (!got_lock) {
  app.quit();
}

let media_svc = null;
let clipboard_svc = null;
let ai_svc = null;

function init_window() {
  return create_island_window({
    preload_path: path.join(__dirname, 'preload.cjs'),
    dev_url: MAIN_WINDOW_VITE_DEV_SERVER_URL,
    html_path: path.join(
      __dirname,
      `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`,
    ),
  });
}

app.on('second-instance', () => {
  const win = get_island_window();
  if (win && !win.isDestroyed()) {
    win.showInactive();
  }
});

app.whenReady().then(() => {
  const data_dir = app.getPath('userData');
  const store_svc = create_store_svc(data_dir);
  const secret_svc = create_secret_svc(data_dir, safeStorage);
  const weather_svc = create_weather_svc();
  const launcher_svc = create_launcher_svc({
    data_dir,
    open_external_fn: (uri) => shell.openExternal(uri),
  });
  const tasks_svc = create_tasks_svc(data_dir);
  const ai_key_svc = create_ai_key_svc({
    file_path: path.join(data_dir, 'ai_keys.json'),
    safe_storage: safeStorage,
  });

  ai_svc = create_ai_svc({
    get_api_key: async (provider_id) => {
      const key = await ai_key_svc.get_key(provider_id);
      if (key) return key;
      if (typeof secret_svc.get_key === 'function') {
        try {
          return (await secret_svc.get_key(provider_id)) || '';
        } catch {
          return '';
        }
      }
      return '';
    },
    get_config: () => store_svc.get_settings(),
    on_stream_event: (evt) => {
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send(ipc.ai_stream, evt);
      }
    },
  });

  clipboard_svc = create_clipboard_svc({
    clipboard_api: clipboard,
    on_change: (payload) => {
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send(ipc.clipboard_updated, payload);
      }
    },
  });

  media_svc = create_platform_media({
    platform: process.platform,
    is_packaged: app.isPackaged,
    resources_path: process.resourcesPath,
    cwd: app.getAppPath(),
  });

  register_ipc_handlers({
    store_svc,
    secret_svc,
    weather_svc,
    media_svc,
    launcher_svc,
    clipboard_svc,
    tasks_svc,
    ai_svc,
    ai_key_svc,
  });
  init_window();
  clipboard_svc.start();
  create_tray(Boolean(MAIN_WINDOW_VITE_DEV_SERVER_URL));

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      init_window();
    }
  });
});

app.on('before-quit', () => {
  ai_svc?.cancel();
  clipboard_svc?.stop();
  media_svc?.dispose();
  destroy_tray();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
