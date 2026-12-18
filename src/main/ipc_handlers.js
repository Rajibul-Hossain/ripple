import { app, BrowserWindow, ipcMain } from 'electron';
import { ipc } from '../shared/constants.js';
import {
  focus_island_window,
  get_connected_displays,
  set_display_mode,
  set_island_height,
  toggle_island_window,
} from './window_mgr.js';

const media_actions = new Set(['play_pause', 'next', 'prev']);
const gemini_actions = new Set([
  'back',
  'reload',
  'open_external',
  'reset_session',
]);

export function register_ipc_handlers({
  store_svc,
  secret_svc,
  weather_svc,
  media_svc,
  launcher_svc,
  clipboard_svc,
  tasks_svc,
  gemini_view_svc,
  startup_svc,
  shortcut_svc,
  fullscreen_svc,
  updater_svc,
}) {
  ipcMain.on(ipc.set_ignore_mouse, (event, ignore) => {
    if (typeof ignore !== 'boolean') return;
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    win.setIgnoreMouseEvents(ignore, { forward: true });
  });

  ipcMain.handle(ipc.set_window_height, (_event, height) => {
    return set_island_height(height);
  });

  ipcMain.handle(ipc.toggle_window, () => toggle_island_window());
  ipcMain.handle(ipc.focus_window, () => focus_island_window());
  ipcMain.handle(ipc.get_platform, () => process.platform);
  ipcMain.handle(ipc.get_app_version, () => app.getVersion());
  ipcMain.handle(ipc.get_update_state, () => {
    return (
      updater_svc?.get_state() ?? {
        status: 'unsupported',
        current_version: app.getVersion(),
        release_name: '',
        error: '',
      }
    );
  });
  ipcMain.handle(ipc.check_updates, () => {
    return Boolean(updater_svc?.check_for_updates({ source: 'settings' }));
  });
  ipcMain.handle(ipc.install_update, () => {
    return Boolean(updater_svc?.install_update());
  });
  ipcMain.handle(ipc.get_displays, () => get_connected_displays());
  ipcMain.handle(ipc.get_shortcut_status, () => {
    return (
      shortcut_svc?.get_status() ?? {
        accelerator: 'off',
        registered: false,
        error: '',
      }
    );
  });

  ipcMain.handle(ipc.get_settings, () => store_svc.get_settings());

  ipcMain.handle(ipc.update_settings, async (_event, patch) => {
    const saved = await store_svc.update_settings(patch);
    if (patch && typeof patch.auto_start === 'boolean') {
      startup_svc?.apply(saved.auto_start);
    }
    if (patch && typeof patch.global_shortcut === 'string') {
      shortcut_svc?.apply(saved.global_shortcut);
    }
    if (patch && typeof patch.display_mode === 'string') {
      set_display_mode(saved.display_mode);
    }
    if (patch && typeof patch.hide_fullscreen === 'boolean') {
      fullscreen_svc?.set_enabled(saved.hide_fullscreen);
    }
    return saved;
  });

  ipcMain.handle(ipc.reset_settings, async () => {
    const saved = await store_svc.reset_settings();
    startup_svc?.apply(saved.auto_start);
    shortcut_svc?.apply(saved.global_shortcut);
    set_display_mode(saved.display_mode);
    fullscreen_svc?.set_enabled(saved.hide_fullscreen);
    return saved;
  });

  ipcMain.handle(ipc.set_api_key, async (_event, payload) => {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, hint: '', error: 'Invalid API key payload' };
    }
    try {
      const hint = await secret_svc.set_key(
        payload.provider,
        payload.key ?? '',
      );
      return { ok: true, hint, error: '' };
    } catch (err) {
      return {
        ok: false,
        hint: '',
        error: err.message || 'Failed to save API key',
      };
    }
  });

  ipcMain.handle(ipc.get_api_key_hint, async (_event, provider) => {
    try {
      return await secret_svc.get_key_hint(provider);
    } catch {
      return '';
    }
  });

  ipcMain.handle(ipc.get_weather, async (_event, payload) => {
    const cfg = await store_svc.get_settings();
    const opts = payload && typeof payload === 'object' ? payload : {};
    const location =
      typeof opts.location === 'string'
        ? opts.location.trim().slice(0, 80)
        : cfg.weather_location;
    const unit =
      opts.unit === 'F' || opts.unit === 'C' ? opts.unit : cfg.weather_unit;
    const force = Boolean(opts.force);

    return weather_svc.get_weather({ location, unit, force });
  });

  ipcMain.handle(ipc.get_media, () => media_svc.get_state());

  ipcMain.handle(ipc.control_media, (_event, action) => {
    if (typeof action !== 'string' || !media_actions.has(action)) {
      return media_svc.get_state();
    }
    return media_svc.control(action);
  });

  ipcMain.handle(ipc.open_launcher, (_event, uri) => {
    return launcher_svc.open_uri(typeof uri === 'string' ? uri : '');
  });

  ipcMain.handle(ipc.open_search, (_event, query) => {
    return launcher_svc.open_search(typeof query === 'string' ? query : '');
  });

  ipcMain.handle(ipc.get_launchers, () => launcher_svc.get_pins());

  ipcMain.handle(ipc.add_launcher, (_event, payload) => {
    return launcher_svc.add_pin(
      payload && typeof payload === 'object' ? payload : {},
    );
  });

  ipcMain.handle(ipc.remove_launcher, (_event, id) => {
    return launcher_svc.remove_pin(typeof id === 'string' ? id : '');
  });

  ipcMain.handle(ipc.move_launcher, (_event, payload) => {
    const opts = payload && typeof payload === 'object' ? payload : {};
    return launcher_svc.move_pin(opts.id, opts.delta);
  });

  ipcMain.handle(ipc.reset_launchers, () => launcher_svc.reset_pins());

  ipcMain.handle(ipc.get_clipboard, () => clipboard_svc.get_history());

  ipcMain.handle(ipc.copy_clipboard, (_event, text) => {
    return clipboard_svc.copy_item(typeof text === 'string' ? text : '');
  });

  ipcMain.handle(ipc.remove_clipboard, (_event, id) => {
    return clipboard_svc.remove_item(typeof id === 'string' ? id : '');
  });

  ipcMain.handle(ipc.clear_clipboard, () => clipboard_svc.clear());

  ipcMain.handle(ipc.get_tasks, () => tasks_svc.get_tasks());

  ipcMain.handle(ipc.add_task, (_event, text) => {
    return tasks_svc.add_task(typeof text === 'string' ? text : '');
  });

  ipcMain.handle(ipc.toggle_task, (_event, id) => {
    return tasks_svc.toggle_task(typeof id === 'string' ? id : '');
  });

  ipcMain.handle(ipc.remove_task, (_event, id) => {
    return tasks_svc.remove_task(typeof id === 'string' ? id : '');
  });

  ipcMain.handle(ipc.clear_done_tasks, () => tasks_svc.clear_done());

  ipcMain.handle(ipc.gemini_sync, (_event, payload) => {
    const opts = payload && typeof payload === 'object' ? payload : {};
    return gemini_view_svc?.sync(opts);
  });

  ipcMain.handle(ipc.gemini_action, (_event, action) => {
    if (typeof action !== 'string' || !gemini_actions.has(action)) {
      return { ok: false, state: gemini_view_svc?.get_state() };
    }
    return gemini_view_svc?.action(action);
  });
}
