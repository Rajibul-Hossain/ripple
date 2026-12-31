import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { ipc } from './shared/constants.js';

contextBridge.exposeInMainWorld(
  'ripple',
  Object.freeze({
    set_ignore_mouse: (ignore) =>
      ipcRenderer.send(ipc.set_ignore_mouse, Boolean(ignore)),
    set_window_height: (height) =>
      ipcRenderer.invoke(ipc.set_window_height, height),
    toggle_window: () => ipcRenderer.invoke(ipc.toggle_window),
    focus_window: () => ipcRenderer.invoke(ipc.focus_window),
    on_window_blur: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = () => cb();
      ipcRenderer.on(ipc.window_blurred, listener);
      return () => ipcRenderer.removeListener(ipc.window_blurred, listener);
    },
    on_shortcut_toggle: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = () => cb();
      ipcRenderer.on(ipc.shortcut_toggle, listener);
      return () => ipcRenderer.removeListener(ipc.shortcut_toggle, listener);
    },
    on_drag_arm: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, active) => cb(Boolean(active));
      ipcRenderer.on(ipc.drag_arm, listener);
      return () => ipcRenderer.removeListener(ipc.drag_arm, listener);
    },
    on_hw_hud: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on('ripple:hw-hud', listener);
      return () => ipcRenderer.removeListener('ripple:hw-hud', listener);
    },
    get_privacy_state: () => ipcRenderer.invoke('ripple:get-privacy'),
    on_privacy_state: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on('ripple:privacy-state', listener);
      return () => ipcRenderer.removeListener('ripple:privacy-state', listener);
    },
    get_connectivity_state: () => ipcRenderer.invoke('ripple:get-connectivity'),
    on_connectivity_state: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on('ripple:connectivity-state', listener);
      return () =>
        ipcRenderer.removeListener('ripple:connectivity-state', listener);
    },
    get_os_context: () => ipcRenderer.invoke('ripple:get-os-context'),
    on_os_context: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on('ripple:os-context', listener);
      return () => ipcRenderer.removeListener('ripple:os-context', listener);
    },
    get_dialog_targets: () => ipcRenderer.invoke('ripple:get-dialog-targets'),
    warp_dialog: (payload) =>
      ipcRenderer.invoke('ripple:warp-dialog', payload ?? {}),
    get_changelog_state: () => ipcRenderer.invoke('ripple:get-changelog-state'),
    mark_changelog_seen: (version) =>
      ipcRenderer.invoke('ripple:mark-changelog-seen', version),
    open_system_panel: (panel) =>
      ipcRenderer.invoke('ripple:open-system-panel', panel),
    on_audio_meter: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on('ripple:audio-meter', listener);
      return () => ipcRenderer.removeListener('ripple:audio-meter', listener);
    },
    set_audio_meter: (enabled) =>
      ipcRenderer.send('ripple:set-audio-meter', Boolean(enabled)),
    get_path_for_file: (file) => {
      try {
        return webUtils.getPathForFile(file) || '';
      } catch {
        return '';
      }
    },
    get_platform: () => ipcRenderer.invoke(ipc.get_platform),
    get_app_version: () => ipcRenderer.invoke(ipc.get_app_version),
    get_update_state: () => ipcRenderer.invoke(ipc.get_update_state),
    check_updates: () => ipcRenderer.invoke(ipc.check_updates),
    install_update: () => ipcRenderer.invoke(ipc.install_update),
    on_update_state: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on(ipc.update_state, listener);
      return () => ipcRenderer.removeListener(ipc.update_state, listener);
    },
    get_displays: () => ipcRenderer.invoke(ipc.get_displays),
    get_shortcut_status: () => ipcRenderer.invoke(ipc.get_shortcut_status),
    get_vision_shortcut_status: () =>
      ipcRenderer.invoke(ipc.get_vision_shortcut_status),
    get_settings: () => ipcRenderer.invoke(ipc.get_settings),
    update_settings: (patch) => ipcRenderer.invoke(ipc.update_settings, patch),
    reset_settings: () => ipcRenderer.invoke(ipc.reset_settings),
    get_weather: (opts) => ipcRenderer.invoke(ipc.get_weather, opts ?? {}),
    get_media: () => ipcRenderer.invoke(ipc.get_media),
    control_media: (action) => ipcRenderer.invoke(ipc.control_media, action),
    open_launcher: (uri) => ipcRenderer.invoke(ipc.open_launcher, uri),
    open_search: (query) => ipcRenderer.invoke(ipc.open_search, query),
    get_launchers: () => ipcRenderer.invoke(ipc.get_launchers),
    add_launcher: (pin) => ipcRenderer.invoke(ipc.add_launcher, pin),
    remove_launcher: (id) => ipcRenderer.invoke(ipc.remove_launcher, id),
    move_launcher: (id, delta) =>
      ipcRenderer.invoke(ipc.move_launcher, { id, delta }),
    reset_launchers: () => ipcRenderer.invoke(ipc.reset_launchers),
    get_clipboard: () => ipcRenderer.invoke(ipc.get_clipboard),
    copy_clipboard: (text) => ipcRenderer.invoke(ipc.copy_clipboard, text),
    remove_clipboard: (id) => ipcRenderer.invoke(ipc.remove_clipboard, id),
    clear_clipboard: () => ipcRenderer.invoke(ipc.clear_clipboard),
    on_clipboard_update: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on(ipc.clipboard_updated, listener);
      return () => ipcRenderer.removeListener(ipc.clipboard_updated, listener);
    },
    get_tasks: () => ipcRenderer.invoke(ipc.get_tasks),
    add_task: (text) => ipcRenderer.invoke(ipc.add_task, text),
    toggle_task: (id) => ipcRenderer.invoke(ipc.toggle_task, id),
    remove_task: (id) => ipcRenderer.invoke(ipc.remove_task, id),
    clear_done_tasks: () => ipcRenderer.invoke(ipc.clear_done_tasks),
    sync_gemini_view: (payload) =>
      ipcRenderer.invoke(ipc.gemini_sync, payload ?? {}),
    gemini_action: (action) => ipcRenderer.invoke(ipc.gemini_action, action),
    on_gemini_state: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on(ipc.gemini_state, listener);
      return () => ipcRenderer.removeListener(ipc.gemini_state, listener);
    },
    get_shelf: () => ipcRenderer.invoke(ipc.shelf_get),
    add_shelf_files: (paths) => ipcRenderer.invoke(ipc.shelf_add_files, paths),
    add_shelf_text: (text) => ipcRenderer.invoke(ipc.shelf_add_text, text),
    add_shelf_buffer: (payload) =>
      ipcRenderer.invoke(ipc.shelf_add_buffer, payload ?? {}),
    remove_shelf_item: (id) => ipcRenderer.invoke(ipc.shelf_remove, id),
    clear_shelf: () => ipcRenderer.invoke(ipc.shelf_clear),
    reveal_shelf_item: (id) => ipcRenderer.invoke(ipc.shelf_reveal, id),
    start_shelf_drag: (id) => ipcRenderer.send(ipc.shelf_start_drag, id),
    on_shelf_update: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, items) => cb(items);
      ipcRenderer.on(ipc.shelf_updated, listener);
      return () => ipcRenderer.removeListener(ipc.shelf_updated, listener);
    },
    on_lookup_state: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on(ipc.lookup_state, listener);
      return () => ipcRenderer.removeListener(ipc.lookup_state, listener);
    },
    lookup_action: (action) =>
      ipcRenderer.invoke(ipc.lookup_action, action ?? {}),
    lookup_set_ignore_mouse: (ignore) =>
      ipcRenderer.send(ipc.lookup_set_ignore_mouse, Boolean(ignore)),
    on_lookup_open_gemini: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on(ipc.lookup_open_gemini, listener);
      return () => ipcRenderer.removeListener(ipc.lookup_open_gemini, listener);
    },
    vision_trigger: () => ipcRenderer.invoke(ipc.vision_trigger),
    vision_cancel: () => ipcRenderer.send(ipc.vision_cancel),
    vision_submit_crop: (payload) =>
      ipcRenderer.invoke(ipc.vision_submit_crop, payload ?? {}),
    vision_action: (payload) =>
      ipcRenderer.invoke(ipc.vision_action, payload ?? {}),
    vision_sync_lens: (payload) =>
      ipcRenderer.invoke(ipc.vision_lens_sync, payload ?? {}),
    vision_lens_action: (action) =>
      ipcRenderer.invoke(ipc.vision_lens_action, action),
    on_vision_start: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on(ipc.vision_start, listener);
      return () => ipcRenderer.removeListener(ipc.vision_start, listener);
    },
    on_vision_result: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on(ipc.vision_result, listener);
      return () => ipcRenderer.removeListener(ipc.vision_result, listener);
    },
    on_vision_lens_state: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on(ipc.vision_lens_state, listener);
      return () => ipcRenderer.removeListener(ipc.vision_lens_state, listener);
    },
  }),
);
