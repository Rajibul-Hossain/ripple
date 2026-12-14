import { BrowserWindow, ipcMain } from 'electron';
import { ipc } from '../shared/constants.js';
import { toggle_island_window } from './window_mgr.js';

export function register_ipc_handlers() {
  ipcMain.on(ipc.set_ignore_mouse, (event, ignore) => {
    if (typeof ignore !== 'boolean') return;
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    win.setIgnoreMouseEvents(ignore, { forward: true });
  });

  ipcMain.handle(ipc.toggle_window, () => toggle_island_window());
  ipcMain.handle(ipc.get_platform, () => process.platform);
}
