import {
  app,
  autoUpdater,
  BrowserWindow,
  clipboard,
  dialog,
  globalShortcut,
  nativeImage,
  session,
  shell,
  WebContentsView,
} from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { ipc } from './shared/constants.js';
import {
  create_island_window,
  focus_island_window,
  get_island_hwnd,
  get_island_window,
  set_drag_armed,
  set_fullscreen_hidden,
} from './main/window_mgr.js';
import { create_lookup_window_mgr } from './main/lookup_window_mgr.js';
import { create_vision_window_mgr } from './main/vision_window.js';
import {
  create_tray,
  destroy_tray,
  set_tray_update_state,
} from './main/tray_mgr.js';
import { register_ipc_handlers } from './main/ipc_handlers.js';
import { create_store_svc } from './main/services/store_svc.js';
import { create_weather_svc } from './main/services/weather_svc.js';
import { create_launcher_svc } from './main/services/launcher_svc.js';
import { create_clipboard_svc } from './main/services/clipboard_svc.js';
import { create_tasks_svc } from './main/services/tasks_svc.js';
import { create_dialog_warp_svc } from './main/services/dialog_warp_svc.js';
import { create_gemini_view_svc } from './main/services/gemini_view_svc.js';
import { create_lens_view_svc } from './main/services/lens_view_svc.js';
import { create_shelf_svc } from './main/services/shelf_svc.js';
import { create_lookup_data_svc } from './main/services/lookup_data_svc.js';
import { create_lookup_svc } from './main/services/lookup_svc.js';
import {
  create_vision_svc,
  default_vision_shortcut,
} from './main/services/vision_svc.js';
import { create_startup_svc } from './main/services/startup_svc.js';
import { create_updater_svc } from './main/services/updater_svc.js';
import { create_shortcut_svc } from './main/services/shortcut_svc.js';
import { create_fullscreen_svc } from './main/services/fullscreen_svc.js';
import { create_platform_media } from './main/platform/index.js';
import {
  create_win_helper_client,
  resolve_win_helper_exe,
} from './main/platform/win32/helper_client.js';

if (started) {
  app.quit();
}

const got_lock = app.requestSingleInstanceLock();
if (!got_lock) {
  app.quit();
}

let is_quitting = false;
let win_helper = null;
let media_svc = null;
let clipboard_svc = null;
let dialog_warp_svc = null;
let gemini_view_svc = null;
let lens_view_svc = null;
let shelf_svc = null;
let lookup_svc = null;
let vision_svc = null;
let updater_svc = null;
let shortcut_svc = null;
let fullscreen_svc = null;
let last_privacy_state = null;
let last_connectivity_state = null;
let last_os_context = null;

function resolve_tray_icon_path() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'icon.ico');
  }
  return path.join(app.getAppPath(), 'src', 'renderer', 'assets', 'icon.ico');
}

function create_drag_fallback_icon() {
  const size = 32;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const edge = x < 2 || y < 2 || x >= size - 2 || y >= size - 2;
      buf[idx] = edge ? 248 : 30;
      buf[idx + 1] = edge ? 189 : 24;
      buf[idx + 2] = edge ? 56 : 20;
      buf[idx + 3] = 240;
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

function init_window(
  initial_display_mode = 'primary',
  initial_notch_mode = false,
) {
  const win = create_island_window({
    preload_path: path.join(__dirname, 'preload.cjs'),
    dev_url: MAIN_WINDOW_VITE_DEV_SERVER_URL,
    html_path: path.join(
      __dirname,
      `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`,
    ),
    initial_display_mode,
    initial_notch_mode,
  });

  win.webContents.on('did-finish-load', () => {
    if (win.isDestroyed()) return;
    if (last_privacy_state) {
      win.webContents.send('ripple:privacy-state', last_privacy_state);
    }
    if (last_connectivity_state) {
      win.webContents.send(
        'ripple:connectivity-state',
        last_connectivity_state,
      );
    }
    if (last_os_context) {
      win.webContents.send('ripple:os-context', last_os_context);
    }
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
    lens_view_svc?.hide();
    if (!win.isDestroyed()) {
      win.webContents.send(ipc.window_blurred);
    }
    if (fullscreen_svc?.get_state().is_fullscreen) {
      set_fullscreen_hidden(true);
    }
  });

  const hwnd = get_island_hwnd();
  win_helper?.set_drag_watch({
    enabled: true,
    ripple_hwnd: hwnd,
  });
  win_helper?.set_context_watch({
    enabled: true,
    exclude_pid: process.pid,
    ripple_hwnd: hwnd,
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
  const weather_svc = create_weather_svc();
  const launcher_svc = create_launcher_svc({
    data_dir,
    open_external_fn: (uri) => shell.openExternal(uri),
  });
  const tasks_svc = create_tasks_svc(data_dir);
  const startup_svc = create_startup_svc({ app_api: app });

  shelf_svc = create_shelf_svc({
    data_dir,
    get_file_icon: (file_path) =>
      app.getFileIcon(file_path, { size: 'normal' }),
    create_fallback_icon: create_drag_fallback_icon,
    reveal_fn: (file_path) => shell.showItemInFolder(file_path),
    on_change: (items) => {
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send(ipc.shelf_updated, items);
      }
    },
  });

  if (process.platform === 'win32') {
    const exe_path = resolve_win_helper_exe({
      is_packaged: app.isPackaged,
      resources_path: process.resourcesPath,
      cwd: app.getAppPath(),
    });
    win_helper = create_win_helper_client({ exe_path });
    win_helper.on_drag_arm((active) => set_drag_armed(active));
    win_helper.on_hw_hud((payload) => {
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send('ripple:hw-hud', payload);
      }
    });
    win_helper.on_privacy_state((payload) => {
      last_privacy_state = payload;
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send('ripple:privacy-state', payload);
      }
    });
    win_helper.on_connectivity_state((payload) => {
      last_connectivity_state = payload;
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send('ripple:connectivity-state', payload);
      }
    });
    win_helper.on_os_context((payload) => {
      last_os_context = payload;
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send('ripple:os-context', payload);
      }
    });
    win_helper.on_audio_meter((payload) => {
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send('ripple:audio-meter', payload);
      }
    });
  }

  dialog_warp_svc = create_dialog_warp_svc({
    helper_client: win_helper,
  });

  updater_svc = create_updater_svc({
    auto_updater: autoUpdater,
    dialog_api: dialog,
    app_api: app,
    on_before_quit_for_update: () => {
      is_quitting = true;
    },
    on_state: (state) => {
      set_tray_update_state(state);
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send(ipc.update_state, state);
      }
    },
  });

  shortcut_svc = create_shortcut_svc({
    global_shortcut: globalShortcut,
    on_trigger: () => {
      const win = get_island_window();
      if (!win || win.isDestroyed()) return;
      win.webContents.send(ipc.shortcut_toggle);
    },
  });

  fullscreen_svc = create_fullscreen_svc({
    platform: process.platform,
    helper_client: win_helper,
    is_packaged: app.isPackaged,
    resources_path: process.resourcesPath,
    cwd: app.getAppPath(),
    pid: process.pid,
    get_hwnd: get_island_hwnd,
    on_change: (is_fs) => {
      set_fullscreen_hidden(is_fs);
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

  lens_view_svc = create_lens_view_svc({
    WebContentsView,
    shell,
    get_window: get_island_window,
    on_state: (state) => {
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send(ipc.vision_lens_state, state);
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

  const renderer_html_path = path.join(
    __dirname,
    `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`,
  );

  if (process.platform === 'win32') {
    const lookup_window_mgr = create_lookup_window_mgr({
      preload_path: path.join(__dirname, 'preload.cjs'),
      dev_url: MAIN_WINDOW_VITE_DEV_SERVER_URL,
      html_path: renderer_html_path,
      ipc_state_channel: ipc.lookup_state,
    });
    const lookup_data_svc = create_lookup_data_svc();
    lookup_svc = create_lookup_svc({
      helper_client: win_helper,
      window_mgr: lookup_window_mgr,
      data_svc: lookup_data_svc,
      clipboard_api: clipboard,
      clipboard_svc,
      native_image: nativeImage,
      global_shortcut: globalShortcut,
      get_island_hwnd,
      open_external: (url) => shell.openExternal(url),
      on_ask_gemini: async (term) => {
        const prompt = `Explain "${term}" concisely with key context and examples.`;
        await clipboard_svc?.copy_item(prompt);
        focus_island_window();
        const win = get_island_window();
        if (win && !win.isDestroyed()) {
          win.webContents.send(ipc.lookup_open_gemini, { term, prompt });
        }
      },
      on_ask_gemini_image: async () => {
        focus_island_window();
        const win = get_island_window();
        if (win && !win.isDestroyed()) {
          win.webContents.send(ipc.lookup_open_gemini, {
            term: 'Image',
            is_image: true,
          });
        }
      },
    });
  }

  const vision_window_mgr = create_vision_window_mgr({
    preload_path: path.join(__dirname, 'preload.cjs'),
    dev_url: MAIN_WINDOW_VITE_DEV_SERVER_URL,
    html_path: renderer_html_path,
    ipc_start_channel: ipc.vision_start,
  });

  vision_svc = create_vision_svc({
    window_mgr: vision_window_mgr,
    lens_view_svc,
    helper_client: win_helper,
    get_island_window,
    focus_island: focus_island_window,
    clipboard_api: clipboard,
    global_shortcut: globalShortcut,
    on_ask_gemini: async ({ data_url, prompt }) => {
      gemini_view_svc?.send_vision_payload?.({ data_url, prompt });
      focus_island_window();
      const win = get_island_window();
      if (win && !win.isDestroyed()) {
        win.webContents.send(ipc.lookup_open_gemini, {
          term: 'Ripple Vision',
          prompt,
          is_image: true,
        });
      }
    },
  });

  media_svc = create_platform_media({
    platform: process.platform,
    helper_client: win_helper,
    is_packaged: app.isPackaged,
    resources_path: process.resourcesPath,
    cwd: app.getAppPath(),
  });

  const saved_settings = await store_svc.get_settings();
  startup_svc.apply(saved_settings.auto_start);

  register_ipc_handlers({
    store_svc,
    weather_svc,
    media_svc,
    launcher_svc,
    clipboard_svc,
    tasks_svc,
    gemini_view_svc,
    shelf_svc,
    lookup_svc,
    vision_svc,
    dialog_warp_svc,
    startup_svc,
    shortcut_svc,
    fullscreen_svc,
    updater_svc,
    win_helper,
    get_connectivity_state: () => {
      if (!last_connectivity_state) {
        win_helper?.set_connectivity_watch(true);
      }
      return last_connectivity_state;
    },
    get_privacy_state: () => last_privacy_state,
    get_os_context: () => {
      if (!last_os_context) {
        win_helper?.request_os_context_snap?.();
      }
      return last_os_context;
    },
  });

  init_window(saved_settings.display_mode, saved_settings.notch_mode);
  lookup_svc?.set_enabled(saved_settings.lookup_enabled);
  vision_svc.start(saved_settings.vision_shortcut ?? default_vision_shortcut);
  win_helper?.set_hw_watch(true);
  win_helper?.set_privacy_watch(true);
  win_helper?.set_connectivity_watch(true);
  shortcut_svc.apply(saved_settings.global_shortcut);
  fullscreen_svc.set_enabled(saved_settings.hide_fullscreen);
  clipboard_svc.start();
  updater_svc.start();

  create_tray({
    is_dev: Boolean(MAIN_WINDOW_VITE_DEV_SERVER_URL),
    icon_path: resolve_tray_icon_path(),
    on_trigger_vision: () => vision_svc?.trigger(),
    on_check_updates: () => updater_svc?.check_for_updates({ source: 'tray' }),
    on_install_update: () => updater_svc?.install_update(),
    on_quit: () => {
      is_quitting = true;
      app.quit();
    },
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      init_window(saved_settings.display_mode, saved_settings.notch_mode);
    }
  });
});

app.on('will-quit', () => {
  vision_svc?.dispose();
  shortcut_svc?.dispose();
  globalShortcut.unregisterAll();
});

app.on('before-quit', () => {
  is_quitting = true;
  vision_svc?.dispose();
  lens_view_svc?.dispose();
  lookup_svc?.stop();
  shortcut_svc?.dispose();
  fullscreen_svc?.dispose();
  updater_svc?.dispose();
  gemini_view_svc?.dispose();
  clipboard_svc?.stop();
  media_svc?.dispose();
  win_helper?.dispose();
  destroy_tray();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
