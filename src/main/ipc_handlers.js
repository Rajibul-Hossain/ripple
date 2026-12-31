import { app, ipcMain, shell } from 'electron';
import { ipc } from '../shared/constants.js';
import {
  focus_island_window,
  get_connected_displays,
  set_display_mode,
  set_island_height,
  set_island_ignore_mouse,
  set_notch_mode,
  toggle_island_window,
} from './window_mgr.js';

const media_actions = new Set(['play_pause', 'next', 'prev']);
const gemini_actions = new Set([
  'back',
  'reload',
  'open_external',
  'reset_session',
]);
const system_panel_uris = Object.freeze({
  wifi: 'ms-settings:network-wifi',
  ethernet: 'ms-settings:network-ethernet',
  bluetooth: 'ms-settings:bluetooth',
});

export function register_ipc_handlers({
  store_svc,
  weather_svc,
  media_svc,
  launcher_svc,
  clipboard_svc,
  tasks_svc,
  gemini_view_svc,
  shelf_svc,
  lookup_svc,
  vision_svc = null,
  dialog_warp_svc = null,
  startup_svc,
  shortcut_svc,
  fullscreen_svc,
  updater_svc,
  win_helper = null,
  get_connectivity_state = null,
  get_privacy_state = null,
  get_os_context = null,
  open_external_fn = (uri) => shell.openExternal(uri),
}) {
  ipcMain.on(ipc.set_ignore_mouse, (_event, ignore) => {
    if (typeof ignore !== 'boolean') return;
    set_island_ignore_mouse(ignore);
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
  ipcMain.handle(ipc.get_vision_shortcut_status, () => {
    return (
      vision_svc?.get_status() ?? {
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
    if (patch && typeof patch.vision_shortcut === 'string') {
      vision_svc?.set_shortcut(saved.vision_shortcut);
    }
    if (patch && typeof patch.display_mode === 'string') {
      set_display_mode(saved.display_mode);
    }
    if (patch && typeof patch.notch_mode === 'boolean') {
      set_notch_mode(saved.notch_mode);
    }
    if (patch && typeof patch.hide_fullscreen === 'boolean') {
      fullscreen_svc?.set_enabled(saved.hide_fullscreen);
    }
    if (patch && typeof patch.lookup_enabled === 'boolean') {
      lookup_svc?.set_enabled(saved.lookup_enabled);
    }
    return saved;
  });

  ipcMain.handle(ipc.reset_settings, async () => {
    const saved = await store_svc.reset_settings();
    startup_svc?.apply(saved.auto_start);
    shortcut_svc?.apply(saved.global_shortcut);
    vision_svc?.set_shortcut(saved.vision_shortcut);
    set_display_mode(saved.display_mode);
    set_notch_mode(saved.notch_mode);
    fullscreen_svc?.set_enabled(saved.hide_fullscreen);
    lookup_svc?.set_enabled(saved.lookup_enabled);
    return saved;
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

  ipcMain.handle(ipc.shelf_get, () => shelf_svc?.get_items() ?? []);

  ipcMain.handle(ipc.shelf_add_files, (_event, paths) => {
    return shelf_svc?.add_files(Array.isArray(paths) ? paths : []);
  });

  ipcMain.handle(ipc.shelf_add_text, (_event, text) => {
    return shelf_svc?.add_text(typeof text === 'string' ? text : '');
  });

  ipcMain.handle(ipc.shelf_add_buffer, (_event, payload) => {
    const opts = payload && typeof payload === 'object' ? payload : {};
    return shelf_svc?.add_buffer(opts);
  });

  ipcMain.handle(ipc.shelf_remove, (_event, id) => {
    return shelf_svc?.remove_item(typeof id === 'string' ? id : '');
  });

  ipcMain.handle(ipc.shelf_clear, () => shelf_svc?.clear() ?? []);

  ipcMain.handle(ipc.shelf_reveal, (_event, id) => {
    return Boolean(shelf_svc?.reveal_item(typeof id === 'string' ? id : ''));
  });

  ipcMain.on(ipc.shelf_start_drag, (event, id) => {
    if (typeof id !== 'string' || !id) return;
    shelf_svc?.start_drag(event.sender, id);
  });

  ipcMain.handle(ipc.lookup_action, (_event, action) => {
    return lookup_svc?.handle_action(
      action && typeof action === 'object' ? action : {},
    );
  });

  ipcMain.on(ipc.lookup_set_ignore_mouse, (_event, ignore) => {
    if (typeof ignore !== 'boolean') return;
    lookup_svc?.set_ignore_mouse(ignore);
  });

  ipcMain.on('ripple:set-audio-meter', (_event, enabled) => {
    if (typeof enabled !== 'boolean') return;
    win_helper?.set_audio_meter?.(enabled);
  });

  ipcMain.handle('ripple:get-connectivity', () => {
    return get_connectivity_state?.() ?? null;
  });

  ipcMain.handle('ripple:get-privacy', () => {
    return get_privacy_state?.() ?? null;
  });

  ipcMain.handle('ripple:get-os-context', () => {
    return get_os_context?.() ?? null;
  });

  ipcMain.handle('ripple:get-dialog-targets', () => {
    return (
      dialog_warp_svc?.get_targets() ?? {
        folders: [],
        recent_files: [],
        ts: Date.now(),
      }
    );
  });

  ipcMain.handle('ripple:warp-dialog', (_event, payload) => {
    const opts = payload && typeof payload === 'object' ? payload : {};
    return dialog_warp_svc?.warp(opts) ?? { ok: false, error: 'unavailable' };
  });

  ipcMain.handle('ripple:get-changelog-state', () => {
    return store_svc?.get_changelog_state?.() ?? { last_seen_version: '' };
  });

  ipcMain.handle('ripple:mark-changelog-seen', (_event, version) => {
    return (
      store_svc?.mark_changelog_seen?.(
        typeof version === 'string' ? version : app.getVersion(),
      ) ?? { last_seen_version: '' }
    );
  });

  ipcMain.handle('ripple:open-system-panel', async (_event, panel) => {
    if (process.platform !== 'win32') return false;
    const uri = typeof panel === 'string' ? system_panel_uris[panel] : '';
    if (!uri) return false;
    try {
      await open_external_fn(uri);
      return true;
    } catch {
      return false;
    }
  });
}
