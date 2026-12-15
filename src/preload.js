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
  }),
);
