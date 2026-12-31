import { BrowserWindow, screen } from 'electron';

export function create_vision_window_mgr({
  preload_path,
  dev_url,
  html_path,
  ipc_start_channel,
}) {
  let win = null;
  let ready_promise = null;
  let visible = false;

  function ensure_window() {
    if (win && !win.isDestroyed()) return win;

    const target = new BrowserWindow({
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      closable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      focusable: true,
      hasShadow: false,
      enableLargerThanScreen: true,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: preload_path,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        spellcheck: false,
      },
    });

    target.setAlwaysOnTop(true, 'screen-saver');
    target.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

    ready_promise = new Promise((resolve) => {
      target.webContents.once('did-finish-load', () => resolve(true));
      target.webContents.once('did-fail-load', (_event, code, desc, url) => {
        console.error(
          `[vision_window] did-fail-load (${code}: ${desc}) -> ${url}`,
        );
        resolve(false);
      });
    });

    if (dev_url) {
      const sep = dev_url.includes('?') ? '&' : '?';
      target.loadURL(`${dev_url}${sep}view=vision`);
    } else {
      target.loadFile(html_path, { query: { view: 'vision' } });
    }

    target.on('closed', () => {
      win = null;
      ready_promise = null;
      visible = false;
    });

    win = target;
    return target;
  }

  function get_cursor_display() {
    const cursor = screen.getCursorScreenPoint();
    return screen.getDisplayNearestPoint(cursor);
  }

  async function show_on_display(display, payload) {
    const target = ensure_window();
    if (!target || target.isDestroyed()) return false;

    if (ready_promise) {
      const loaded = await ready_promise;
      if (!loaded || target.isDestroyed()) return false;
    }

    const { x, y, width, height } = display.bounds;

    // Applying bounds twice stabilizes Windows per-monitor DPI transitions
    target.setBounds({ x, y, width, height }, false);
    target.setBounds({ x, y, width, height }, false);

    target.webContents.send(ipc_start_channel, {
      ...payload,
      bounds: { x, y, width, height },
      scale_factor: display.scaleFactor || 1,
    });

    target.show();
    target.focus();
    visible = true;
    return true;
  }

  function hide() {
    visible = false;
    if (!win || win.isDestroyed()) return;
    if (win.isVisible()) {
      win.hide();
    }
  }

  function is_visible() {
    return visible && Boolean(win && !win.isDestroyed() && win.isVisible());
  }

  function destroy() {
    visible = false;
    ready_promise = null;
    if (!win || win.isDestroyed()) return;
    win.destroy();
    win = null;
  }

  return {
    warm: ensure_window,
    get_cursor_display,
    show_on_display,
    hide,
    is_visible,
    destroy,
  };
}
