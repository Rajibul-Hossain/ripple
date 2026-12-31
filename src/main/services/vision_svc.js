import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  clipboard,
  desktopCapturer,
  globalShortcut,
  ipcMain,
  nativeImage,
} from 'electron';
import { ipc } from '../../shared/constants.js';
import {
  analyze_ocr_text,
  extract_palette_from_image,
} from './vision_intel.js';

export const default_vision_shortcut = 'Alt+Shift+V';

export function create_vision_svc({
  window_mgr,
  lens_view_svc = null,
  helper_client = null,
  get_island_window,
  focus_island,
  on_ask_gemini = null,
  clipboard_api = clipboard,
  desktop_capturer = desktopCapturer,
  global_shortcut = globalShortcut,
  ipc_main = ipcMain,
  native_image = nativeImage,
  ipc_channels = ipc,
}) {
  let active_accelerator = 'off';
  let is_capturing = false;
  let initialized = false;
  let last_crop = null;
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

  async function run_background_ocr(png_buffer, captured_at) {
    let ocr_text = '';
    let tmp_path = '';

    try {
      if (typeof helper_client?.request_vision_ocr === 'function') {
        tmp_path = path.join(
          os.tmpdir(),
          `ripple-vision-ocr-${captured_at}.png`,
        );
        await fs.writeFile(tmp_path, png_buffer);
        const res = await helper_client.request_vision_ocr(tmp_path);
        ocr_text = typeof res?.text === 'string' ? res.text.trim() : '';
      }
    } catch {
      ocr_text = '';
    } finally {
      if (tmp_path) {
        fs.unlink(tmp_path).catch(() => {});
      }
    }

    if (!last_crop || last_crop.captured_at !== captured_at) return;

    const entities = analyze_ocr_text(ocr_text);
    last_crop.ocr_text = ocr_text;
    last_crop.entities = entities;

    const island_win = get_island_window?.();
    if (island_win && !island_win.isDestroyed()) {
      island_win.webContents.send(ipc_channels.vision_result, {
        crop_data_url: last_crop.data_url,
        rect: last_crop.rect,
        size: last_crop.size,
        captured_at,
        palette: last_crop.palette,
        ocr_text,
        entities,
        ocr_loading: false,
      });
    }
  }

  async function trigger() {
    if (is_capturing || window_mgr.is_visible()) return;
    is_capturing = true;

    try {
      lens_view_svc?.hide?.();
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

    ipc_main.handle(
      ipc_channels.vision_submit_crop,
      async (_event, payload) => {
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

        const captured_at = Date.now();
        const png_buffer = image.toPNG();
        const size = image.getSize();
        const palette = extract_palette_from_image(image, 5);
        const can_ocr = typeof helper_client?.request_vision_ocr === 'function';

        lens_view_svc?.reset_crop_cache?.();

        last_crop = {
          data_url: payload.data_url,
          image,
          png_buffer,
          rect: payload.rect || null,
          size,
          captured_at,
          palette,
          ocr_text: '',
          entities: [],
        };

        const island_win = get_island_window?.();
        if (island_win && !island_win.isDestroyed()) {
          island_win.webContents.send(ipc_channels.vision_result, {
            crop_data_url: payload.data_url,
            rect: last_crop.rect,
            size,
            captured_at,
            palette,
            ocr_text: '',
            entities: [],
            ocr_loading: can_ocr,
          });
          focus_island?.();
        }

        if (can_ocr) {
          void run_background_ocr(png_buffer, captured_at);
        }

        return { ok: true };
      },
    );

    ipc_main.handle(
      ipc_channels.vision_action,
      async (_event, payload = {}) => {
        if (!last_crop) return { ok: false, error: 'No active capture' };

        if (payload.type === 'copy_image') {
          clipboard_api.writeImage(last_crop.image);
          return { ok: true };
        }

        if (payload.type === 'save_temp') {
          const file_path = path.join(
            os.tmpdir(),
            `ripple-vision-${last_crop.captured_at}.png`,
          );
          await fs.writeFile(file_path, last_crop.png_buffer);
          return { ok: true, file_path };
        }

        if (payload.type === 'ask_gemini') {
          clipboard_api.writeImage(last_crop.image);
          lens_view_svc?.hide?.();
          await on_ask_gemini?.({
            data_url: last_crop.data_url,
            prompt: typeof payload.prompt === 'string' ? payload.prompt : '',
          });
          return { ok: true };
        }

        return { ok: false, error: 'Unknown vision action' };
      },
    );

    ipc_main.handle(ipc_channels.vision_lens_sync, (_event, payload = {}) => {
      if (!lens_view_svc) return { ok: false };
      return lens_view_svc.sync(payload);
    });

    ipc_main.handle(ipc_channels.vision_lens_action, (_event, kind) => {
      if (!lens_view_svc) return { ok: false };
      return lens_view_svc.action(kind);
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
    lens_view_svc?.hide?.();
    if (initialized) {
      ipc_main.removeHandler(ipc_channels.vision_trigger);
      ipc_main.removeHandler(ipc_channels.vision_submit_crop);
      ipc_main.removeHandler(ipc_channels.vision_action);
      ipc_main.removeHandler(ipc_channels.vision_lens_sync);
      ipc_main.removeHandler(ipc_channels.vision_lens_action);
      ipc_main.removeListener(ipc_channels.vision_cancel, on_cancel);
      initialized = false;
    }
    last_crop = null;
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
