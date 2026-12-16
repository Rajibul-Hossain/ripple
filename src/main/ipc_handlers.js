import { BrowserWindow, ipcMain } from 'electron';
import { ipc } from '../shared/constants.js';
import { toggle_island_window } from './window_mgr.js';

const media_actions = new Set(['play_pause', 'next', 'prev']);

export function register_ipc_handlers({
  store_svc,
  secret_svc,
  weather_svc,
  media_svc,
  launcher_svc,
  clipboard_svc,
  tasks_svc,
  ai_svc,
  ai_key_svc,
}) {
  ipcMain.on(ipc.set_ignore_mouse, (event, ignore) => {
    if (typeof ignore !== 'boolean') return;
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    win.setIgnoreMouseEvents(ignore, { forward: true });
  });

  ipcMain.handle(ipc.toggle_window, () => toggle_island_window());
  ipcMain.handle(ipc.get_platform, () => process.platform);

  ipcMain.handle(ipc.get_settings, () => store_svc.get_settings());

  ipcMain.handle(ipc.update_settings, (_event, patch) => {
    return store_svc.update_settings(patch);
  });

  ipcMain.handle(ipc.reset_settings, () => store_svc.reset_settings());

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

  ipcMain.handle(ipc.send_ai_message, (_event, payload) => {
    const opts = payload && typeof payload === 'object' ? payload : {};
    return ai_svc?.send_message(opts);
  });

  ipcMain.handle(ipc.cancel_ai_stream, () => Boolean(ai_svc?.cancel()));

  ipcMain.handle(ipc.get_ai_key_status, async () => {
    const status = (await ai_key_svc?.get_status()) || {};
    if (typeof secret_svc?.get_key_hint === 'function') {
      for (const id of Object.keys(status)) {
        if (!status[id].has_key) {
          try {
            const hint = await secret_svc.get_key_hint(id);
            if (hint) {
              status[id] = { ...status[id], has_key: true };
            }
          } catch {
            // Provider not tracked in secret_svc
          }
        }
      }
    }
    return status;
  });

  ipcMain.handle(ipc.set_ai_key, (_event, payload) => {
    const opts = payload && typeof payload === 'object' ? payload : {};
    return ai_key_svc?.set_key(opts.provider_id, opts.key);
  });

  ipcMain.handle(ipc.delete_ai_key, async (_event, provider_id) => {
    const res = await ai_key_svc?.delete_key(provider_id);
    if (typeof secret_svc?.set_key === 'function') {
      try {
        await secret_svc.set_key(provider_id, '');
      } catch {
        // Provider not tracked in secret_svc
      }
    }
    return res;
  });
}
