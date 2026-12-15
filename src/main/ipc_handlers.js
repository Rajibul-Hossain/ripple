import { BrowserWindow, ipcMain } from 'electron';
import { ipc } from '../shared/constants.js';
import { toggle_island_window } from './window_mgr.js';

const media_actions = new Set(['play_pause', 'next', 'prev']);

export function register_ipc_handlers({
  store_svc,
  secret_svc,
  weather_svc,
  media_svc,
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
}
