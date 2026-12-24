import { BrowserWindow, screen } from 'electron';

export const lookup_canvas_cfg = {
  width: 420,
  height: 440,
  edge_margin: 12,
  anchor_gap: 14,
};

export function compute_lookup_position({
  anchor_x,
  anchor_y,
  anchor_w = 0,
  anchor_h = 0,
  work_area,
}) {
  const { width, height, edge_margin, anchor_gap } = lookup_canvas_cfg;
  const center_x = anchor_x + Math.round(anchor_w / 2);

  let x = Math.round(center_x - width / 2);
  x = Math.max(
    work_area.x + edge_margin,
    Math.min(x, work_area.x + work_area.width - width - edge_margin),
  );

  const space_below =
    work_area.y + work_area.height - (anchor_y + anchor_h + anchor_gap);
  const space_above = anchor_y - anchor_gap - work_area.y;

  let placement = 'below';
  let y = anchor_y + anchor_h + anchor_gap;

  if (space_below < 240 && space_above > space_below) {
    placement = 'above';
    y = anchor_y - anchor_gap - height;
  }

  y = Math.max(
    work_area.y + edge_margin,
    Math.min(y, work_area.y + work_area.height - height - edge_margin),
  );

  return { x, y, placement };
}

export function create_lookup_window_mgr({
  preload_path,
  dev_url,
  html_path,
  ipc_state_channel,
}) {
  let win = null;
  let visible = false;

  function ensure_window() {
    if (win && !win.isDestroyed()) return win;

    win = new BrowserWindow({
      width: lookup_canvas_cfg.width,
      height: lookup_canvas_cfg.height,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      closable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      focusable: false,
      hasShadow: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: preload_path,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setIgnoreMouseEvents(true, { forward: true });

    if (dev_url) {
      const sep = dev_url.includes('?') ? '&' : '?';
      win.loadURL(`${dev_url}${sep}view=lookup`);
    } else {
      win.loadFile(html_path, { query: { view: 'lookup' } });
    }

    win.on('closed', () => {
      win = null;
      visible = false;
    });

    return win;
  }

  function show_at_physical({ x, y, w = 0, h = 0, interactive = false }) {
    const target = ensure_window();
    if (!target || target.isDestroyed()) return 'below';

    const dip_pt = screen.screenToDipPoint({
      x: Math.round(x || 0),
      y: Math.round(y || 0),
    });
    const display = screen.getDisplayNearestPoint(dip_pt);
    const scale = display.scaleFactor || 1;

    const pos = compute_lookup_position({
      anchor_x: dip_pt.x,
      anchor_y: dip_pt.y,
      anchor_w: Math.round((w || 0) / scale),
      anchor_h: Math.round((h || 0) / scale),
      work_area: display.workArea,
    });

    target.setBounds(
      {
        x: pos.x,
        y: pos.y,
        width: lookup_canvas_cfg.width,
        height: lookup_canvas_cfg.height,
      },
      false,
    );

    target.setIgnoreMouseEvents(!interactive, { forward: true });
    if (!visible) {
      target.showInactive();
      visible = true;
    } else {
      target.moveTop();
    }

    return pos.placement;
  }

  function set_interactive(interactive) {
    if (!win || win.isDestroyed()) return;
    win.setIgnoreMouseEvents(!interactive, { forward: true });
  }

  function send_state(payload) {
    if (!win || win.isDestroyed()) return;
    win.webContents.send(ipc_state_channel, payload);
  }

  function hide() {
    visible = false;
    if (!win || win.isDestroyed()) return;
    win.setIgnoreMouseEvents(true, { forward: true });
    win.hide();
  }

  function is_visible() {
    return visible;
  }

  function get_hwnd() {
    if (!win || win.isDestroyed()) return '0';
    try {
      const buf = win.getNativeWindowHandle();
      if (buf.length >= 8) return buf.readBigUInt64LE(0).toString();
      return String(buf.readUInt32LE(0));
    } catch {
      return '0';
    }
  }

  function destroy() {
    visible = false;
    if (!win || win.isDestroyed()) return;
    win.destroy();
    win = null;
  }

  return {
    warm: ensure_window,
    show_at_physical,
    set_interactive,
    send_state,
    hide,
    is_visible,
    get_hwnd,
    destroy,
  };
}
