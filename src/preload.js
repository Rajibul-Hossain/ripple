import { contextBridge, ipcRenderer } from 'electron';
import { ipc } from './shared/constants.js';

contextBridge.exposeInMainWorld(
  'ripple',
  Object.freeze({
    set_ignore_mouse: (ignore) =>
      ipcRenderer.send(ipc.set_ignore_mouse, Boolean(ignore)),
    toggle_window: () => ipcRenderer.invoke(ipc.toggle_window),
    get_platform: () => ipcRenderer.invoke(ipc.get_platform),
    get_settings: () => ipcRenderer.invoke(ipc.get_settings),
    update_settings: (patch) => ipcRenderer.invoke(ipc.update_settings, patch),
    reset_settings: () => ipcRenderer.invoke(ipc.reset_settings),
    set_api_key: (provider, key) =>
      ipcRenderer.invoke(ipc.set_api_key, { provider, key }),
    get_api_key_hint: (provider) =>
      ipcRenderer.invoke(ipc.get_api_key_hint, provider),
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
    send_ai_message: (payload) =>
      ipcRenderer.invoke(ipc.send_ai_message, payload ?? {}),
    cancel_ai_stream: () => ipcRenderer.invoke(ipc.cancel_ai_stream),
    get_ai_key_status: () => ipcRenderer.invoke(ipc.get_ai_key_status),
    set_ai_key: (provider_id, key) =>
      ipcRenderer.invoke(ipc.set_ai_key, { provider_id, key }),
    delete_ai_key: (provider_id) =>
      ipcRenderer.invoke(ipc.delete_ai_key, provider_id),
    on_ai_stream: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, payload) => cb(payload);
      ipcRenderer.on(ipc.ai_stream, listener);
      return () => ipcRenderer.removeListener(ipc.ai_stream, listener);
    },
  }),
);
