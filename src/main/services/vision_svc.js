import { desktopCapturer, globalShortcut, ipcMain, nativeImage } from 'electron';
import { ipc } from '../../shared/constants.js';

export const default_vision_shortcut = 'CommandOrControl+Shift+V';

export function create_vision_svc({
  window_mgr,
  helper_client = null,
  get_island_window,
  focus_island,
  desktop_capturer = desktopCapturer,
  global_shortcut = globalShortcut,
  ipc_main = ipcMain,
  native_image = nativeImage,
  ipc_channels = ipc,
}) {
  let active_accelerator = 'off';
  let is_capturing = false;
  let initialized = false;
  let status = {
    accelerator: 'off',
    registered: false,
    error: '',
  };

  function unregister_shortcut() {
    if (active_accelerator && active_accelerator !== 'off') {
      try {
        global_shortcut?.unregister?.(active_accelerator);
      } catch {
        // Ignore teardown errors
      }
    }
    active_accelerator = 'off';
  }

  function set_shortcut(raw_accelerator = default_vision_shortcut) {
    unregister_shortcut();

    const accel =
      typeof raw_accelerator === 'string' && raw_accelerator.trim()
        ? raw_accelerator.trim()
        : 'off';

    if (accel === 'off') {
      status = { accelerator: 'off', registered: false, error: '' };
      return status;
    }

    try {
      const ok = Boolean(
        global_shortcut.register(accel, () => {
          if (window_mgr.is_visible()) {
            cancel();
          } else {
            void trigger();
          }
        }),
      );

      if (ok) {
        active_accelerator = accel;
        status = { accelerator: accel, registered: true, error: '' };
      } else {
        status = {
          accelerator: accel,
          registered: false,
          error: `${accel} is already used by another app`,
        };
        console.warn(`[vision_svc] ${status.error}`);
      }
    } catch (err) {
      status = {
        accelerator: accel,
        registered: false,
        error: err?.message || `Failed to register ${accel}`,
      };
      console.warn(`[vision_svc] ${status.error}`);
    }

    return status;
  }

  async function capture_display(display) {
    if (typeof helper_client?.capture_display === 'function') {
      try {
        const native_url = await helper_client.capture_display(display.bounds);
        if (native_url) return native_url;
      } catch {
        // Fall through to desktopCapturer
      }
    }

    const scale = display.scaleFactor || 1;
    const width = Math.max(1, Math.round(display.bounds.width * scale));
    const height = Math.max(1, Math.round(display.bounds.height * scale));

    const sources = await desktop_capturer.getSources({
      types: ['screen'],
      thumbnailSize: { width, height },
      fetchWindowIcons: false,
    });

    if (!sources.length) return null;

    const matched =
      sources.find((s) => String(s.display_id) === String(display.id)) ||
      sources[0];

    const data_url = matched.thumbnail.toDataURL();
    return data_url?.startsWith('data:image/') ? data_url : null;
  }

  async function trigger() {
    if (is_capturing || window_mgr.is_visible()) return;
    is_capturing = true;

    try {
      const display = window_mgr.get_cursor_display();
      const frame_data_url = await capture_display(display);
      if (!frame_data_url) {
        console.warn('[vision_svc] Screen capture returned empty frame');
        return;
      }

      await window_mgr.show_on_display(display, {
        frame_data_url,
        captured_at: Date.now(),
      });
    } catch (err) {
      console.error('[vision_svc] Failed to trigger Ripple Vision:', err);
    } finally {
      is_capturing = false;
    }
  }

  function cancel() {
    window_mgr.hide();
  }

  function on_cancel() {
    cancel();
  }

  function register_ipc() {
    ipc_main.handle(ipc_channels.vision_trigger, async () => {
      await trigger();
      return { ok: true };
    });

    ipc_main.on(ipc_channels.vision_cancel, on_cancel);

    ipc_main.handle(ipc_channels.vision_submit_crop, async (_event, payload) => {
      window_mgr.hide();

      if (
        !payload ||
        typeof payload.data_url !== 'string' ||
        !payload.data_url.startsWith('data:image/')
      ) {
        return { ok: false, error: 'Invalid crop payload' };
      }

      const image = native_image.createFromDataURL(payload.data_url);
      if (image.isEmpty()) {
        return { ok: false, error: 'Empty crop image' };
      }

      const result = {
        crop_data_url: payload.data_url,
        rect: payload.rect || null,
        size: image.getSize(),
        captured_at: Date.now(),
        ocr_text: '',
        palette: [],
      };

      const island_win = get_island_window?.();
      if (island_win && !island_win.isDestroyed()) {
        island_win.webContents.send(ipc_channels.vision_result, result);
        focus_island?.();
      }

      return { ok: true };
    });
  }

  function start(accelerator = default_vision_shortcut) {
    if (initialized) return status;
    initialized = true;
    window_mgr.warm();
    register_ipc();
    return set_shortcut(accelerator);
  }

  function get_status() {
    return { ...status };
  }

  function dispose() {
    unregister_shortcut();
    if (initialized) {
      ipc_main.removeHandler(ipc_channels.vision_trigger);
      ipc_main.removeHandler(ipc_channels.vision_submit_crop);
      ipc_main.removeListener(ipc_channels.vision_cancel, on_cancel);
      initialized = false;
    }
    window_mgr.destroy();
  }

  return {
    start,
    set_shortcut,
    trigger,
    cancel,
    get_status,
    dispose,
  };
}