import { contextBridge, ipcRenderer } from 'electron';
import { ipc } from './shared/constants.js';

contextBridge.exposeInMainWorld(
  'ripple',
  Object.freeze({
    set_ignore_mouse: (ignore) =>
      ipcRenderer.send(ipc.set_ignore_mouse, Boolean(ignore)),
    toggle_window: () => ipcRenderer.invoke(ipc.toggle_window),
    get_platform: () => ipcRenderer.invoke(ipc.get_platform),
  }),
);
