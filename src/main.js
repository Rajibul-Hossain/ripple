import {
  app,
  autoUpdater,
  BrowserWindow,
  clipboard,
  dialog,
  safeStorage,
  session,
  shell,
  WebContentsView,
} from 'electron';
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
import { create_gemini_view_svc } from './main/services/gemini_view_svc.js';
import { create_startup_svc } from './main/services/startup_svc.js';
import { create_updater_svc } from './main/services/updater_svc.js';
import { create_platform_media } from './main/platform/index.js';

if (started) {
  app.quit();
}

const got_lock = app.requestSingleInstanceLock();
if (!got_lock) {
  app.quit();
}

let is_quitting = false;
let media_svc = null;
let clipboard_svc = null;
let gemini_view_svc = null;
let updater_svc = null;

function init_window() {
  const win = create_island_window({
    preload_path: path.join(__dirname, 'preload.cjs'),
    dev_url: MAIN_WINDOW_VITE_DEV_SERVER_URL,
    html_path: path.join(
      __dirname,
      `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`,
    ),
  });

  win.webContents.on('before-input-event', (event, input) => {
    if (
      input.type === 'keyDown' &&
      input.alt &&
      (input.key === 'F4' || input.code === 'F4')
    ) {
      event.preventDefault();
    }
  });

  win.on('close', (event) => {
    if (!is_quitting) {
      event.preventDefault();
    }
  });

  win.on('blur', () => {
    if (gemini_view_svc?.is_auth_open()) return;
    gemini_view_svc?.hide();
    if (!win.isDestroyed()) {
      win.webContents.send(ipc.window_blurred);
    }
  });

  return win;
}

app.on('second-instance', () => {
  const win = get_island_window();
  if (win && !win.isDestroyed()) {
    win.showInactive();
  }
});

app.whenReady().then(async () => {
  const data_dir = app.getPath('userData');
  const store_svc = create_store_svc(data_dir);
  const secret_svc = create_secret_svc(data_dir, safeStorage);
  const weather_svc = create_weather_svc();
  const launcher_svc = create_launcher_svc({
    data_dir,
    open_external_fn: (uri) => shell.openExternal(uri),
  });
  const tasks_svc = create_tasks_svc(data_dir);
  const startup_svc = create_startup_svc({ app_api: app });

  updater_svc = create_updater_svc({
    auto_updater: autoUpdater,
    dialog_api: dialog,
    app_api: app,
    on_before_quit_for_update: () => {
      is_quitting = true;
    },
  });

  gemini_view_svc = create_gemini_view_svc({
    WebContentsView,
    session,
    shell,
    get_window: get_island_window,
    on_state: (state) => {
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send(ipc.gemini_state, state);
      }
    },
    on_escape: () => {
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send(ipc.window_blurred);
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

  const saved_settings = await store_svc.get_settings();
  startup_svc.apply(saved_settings.auto_start);

  register_ipc_handlers({
    store_svc,
    secret_svc,
    weather_svc,
    media_svc,
    launcher_svc,
    clipboard_svc,
    tasks_svc,
    gemini_view_svc,
    startup_svc,
  });

  init_window();
  clipboard_svc.start();
  updater_svc.start();
  create_tray({
    is_dev: Boolean(MAIN_WINDOW_VITE_DEV_SERVER_URL),
    on_check_updates: () => updater_svc?.check_for_updates(),
    on_quit: () => {
      is_quitting = true;
      app.quit();
    },
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      init_window();
    }
  });
});

app.on('before-quit', () => {
  is_quitting = true;
  updater_svc?.dispose();
  gemini_view_svc?.dispose();
  clipboard_svc?.stop();
  media_svc?.dispose();
  destroy_tray();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
