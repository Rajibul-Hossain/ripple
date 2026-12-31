import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const cold_timeout_ms = 4000;
const request_timeout_ms = 2000;
const uia_timeout_ms = 260;
const copy_timeout_ms = 900;
const screen_timeout_ms = 2600;
const vision_ocr_timeout_ms = 2600;
const dlg_folders_timeout_ms = 1400;
const dlg_warp_timeout_ms = 1600;
const pair_timeout_ms = 1200;

const empty_meter = Object.freeze({ peak: 0, left: 0, right: 0 });

export function resolve_win_helper_exe({
  is_packaged = false,
  resources_path = process.resourcesPath,
  cwd = process.cwd(),
} = {}) {
  if (is_packaged && resources_path) {
    return path.join(resources_path, 'ripple_helper.exe');
  }
  return path.join(cwd, 'build', 'win32', 'ripple_helper.exe');
}

export function create_win_helper_client({
  exe_path,
  spawn_fn = spawn,
  exists_sync = fs.existsSync,
} = {}) {
  let proc = null;
  let warm = false;
  let buffer = '';
  let disposed = false;
  let pending_media = null;
  let media_queue = Promise.resolve();
  let pending_capture = null;
  let pending_copy = null;
  let pending_screen = null;
  let pending_vision_ocr = null;
  let pending_dlg_folders = null;
  let pending_dlg_warp = null;
  let pending_pair = null;
  let fs_listener = null;
  let drag_listener = null;
  let lookup_listener = null;
  let hw_listener = null;
  let privacy_listener = null;
  let conn_listener = null;
  let meter_listener = null;
  let ctx_listener = null;
  let fs_cfg = { enabled: false, exclude_pid: 0, ripple_hwnd: '0' };
  let drag_cfg = { enabled: false, ripple_hwnd: '0' };
  let lookup_cfg = { enabled: false, ripple_hwnd: '0' };
  let ctx_cfg = { enabled: false, exclude_pid: 0, ripple_hwnd: '0' };
  let hw_enabled = false;
  let privacy_enabled = false;
  let conn_enabled = false;
  let meter_enabled = false;

  function settle_media(val) {
    if (!pending_media) return;
    const cur = pending_media;
    pending_media = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function settle_capture(val) {
    if (!pending_capture) return;
    const cur = pending_capture;
    pending_capture = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function settle_copy(val) {
    if (!pending_copy) return;
    const cur = pending_copy;
    pending_copy = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function settle_screen(val) {
    if (!pending_screen) return;
    const cur = pending_screen;
    pending_screen = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function settle_vision_ocr(val) {
    if (!pending_vision_ocr) return;
    const cur = pending_vision_ocr;
    pending_vision_ocr = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function settle_dlg_folders(val) {
    if (!pending_dlg_folders) return;
    const cur = pending_dlg_folders;
    pending_dlg_folders = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function settle_dlg_warp(val) {
    if (!pending_dlg_warp) return;
    const cur = pending_dlg_warp;
    pending_dlg_warp = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function settle_pair(val) {
    if (!pending_pair) return;
    const cur = pending_pair;
    pending_pair = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function cleanup_proc() {
    proc = null;
    warm = false;
    buffer = '';
    settle_media(null);
    settle_capture(null);
    settle_copy(false);
    settle_screen(null);
    settle_vision_ocr(null);
    settle_dlg_folders([]);
    settle_dlg_warp({ ok: false, error: 'helper_closed' });
    settle_pair({ ok: false, error: 'helper_closed' });
    drag_listener?.(false);
    meter_listener?.(empty_meter);
  }

  function write_line(child, line) {
    if (!child || child.killed || !child.stdin?.writable) return false;
    try {
      child.stdin.write(`${line}\n`);
      return true;
    } catch {
      return false;
    }
  }

  function sync_fullscreen_cmd(child) {
    if (!child) return false;
    if (fs_cfg.enabled) {
      return write_line(
        child,
        `fs:on ${fs_cfg.exclude_pid} ${fs_cfg.ripple_hwnd}`,
      );
    }
    return write_line(child, 'fs:off');
  }

  function sync_drag_cmd(child) {
    if (!child) return false;
    if (drag_cfg.enabled && drag_cfg.ripple_hwnd !== '0') {
      return write_line(child, `drag:on ${drag_cfg.ripple_hwnd}`);
    }
    return write_line(child, 'drag:off');
  }

  function sync_lookup_cmd(child) {
    if (!child) return false;
    if (lookup_cfg.enabled) {
      return write_line(child, `lookup:on ${lookup_cfg.ripple_hwnd}`);
    }
    return write_line(child, 'lookup:off');
  }

  function sync_ctx_cmd(child) {
    if (!child) return false;
    if (ctx_cfg.enabled) {
      return write_line(
        child,
        `ctx:on ${ctx_cfg.exclude_pid} ${ctx_cfg.ripple_hwnd}`,
      );
    }
    return write_line(child, 'ctx:off');
  }

  function sync_hw_cmd(child) {
    if (!child) return false;
    return write_line(child, hw_enabled ? 'hw:on' : 'hw:off');
  }

  function sync_privacy_cmd(child) {
    if (!child) return false;
    return write_line(child, privacy_enabled ? 'privacy:on' : 'privacy:off');
  }

  function sync_conn_cmd(child) {
    if (!child) return false;
    return write_line(child, conn_enabled ? 'conn:on' : 'conn:off');
  }

  function sync_meter_cmd(child) {
    if (!child) return false;
    return write_line(child, meter_enabled ? 'meter:on' : 'meter:off');
  }

  function handle_line(raw_line) {
    const trimmed = raw_line.trim();
    if (!trimmed) return;

    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      return;
    }

    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'media') {
      warm = true;
      settle_media(msg);
      return;
    }

    if (msg.type === 'fullscreen') {
      fs_listener?.(Boolean(msg.value));
      return;
    }

    if (msg.type === 'drag_arm') {
      drag_listener?.(Boolean(msg.active));
      return;
    }

    if (msg.type === 'hw_hud') {
      hw_listener?.(msg);
      return;
    }

    if (msg.type === 'privacy') {
      privacy_listener?.(msg);
      return;
    }

    if (msg.type === 'connectivity') {
      conn_listener?.(msg);
      return;
    }

    if (msg.type === 'audio_meter') {
      meter_listener?.(msg);
      return;
    }

    if (msg.type === 'os_context') {
      ctx_listener?.(msg);
      return;
    }

    if (msg.type === 'dlg_folders') {
      settle_dlg_folders(Array.isArray(msg.folders) ? msg.folders : []);
      return;
    }

    if (msg.type === 'dlg_warp') {
      settle_dlg_warp(msg);
      return;
    }

    if (msg.type === 'pair_res') {
      settle_pair(msg);
      return;
    }

    if (msg.type === 'lookup_capture') {
      settle_capture(msg);
      return;
    }

    if (msg.type === 'lookup_copy') {
      settle_copy(Boolean(msg.ok));
      return;
    }

    if (msg.type === 'lookup_screen') {
      settle_screen(msg);
      return;
    }

    if (msg.type === 'vision_ocr') {
      settle_vision_ocr(msg);
      return;
    }

    if (
      msg.type === 'lookup_caps' ||
      msg.type === 'lookup_start' ||
      msg.type === 'lookup_depth' ||
      msg.type === 'lookup_end' ||
      msg.type === 'lookup_mouse_down'
    ) {
      lookup_listener?.(msg);
    }
  }

  function ensure_proc({
    sync_fs = true,
    sync_drag = true,
    sync_lookup = true,
    sync_ctx = true,
    sync_hw = true,
    sync_privacy = true,
    sync_conn = true,
    sync_meter = true,
  } = {}) {
    if (disposed || !exe_path || !exists_sync(exe_path)) return null;
    if (proc && !proc.killed) return proc;

    const child = spawn_fn(exe_path, [], {
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });

    proc = child;
    warm = false;
    buffer = '';

    child.stdout?.setEncoding?.('utf8');
    child.stdout?.on('data', (chunk) => {
      buffer += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
      let idx = buffer.indexOf('\n');
      while (idx !== -1) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        handle_line(line);
        idx = buffer.indexOf('\n');
      }
    });

    child.on('error', cleanup_proc);
    child.on('exit', cleanup_proc);

    if (sync_fs && fs_cfg.enabled) {
      sync_fullscreen_cmd(child);
    }
    if (sync_drag && drag_cfg.enabled) {
      sync_drag_cmd(child);
    }
    if (sync_lookup && lookup_cfg.enabled) {
      sync_lookup_cmd(child);
    }
    if (sync_ctx && ctx_cfg.enabled) {
      sync_ctx_cmd(child);
    }
    if (sync_hw && hw_enabled) {
      sync_hw_cmd(child);
    }
    if (sync_privacy && privacy_enabled) {
      sync_privacy_cmd(child);
    }
    if (sync_conn && conn_enabled) {
      sync_conn_cmd(child);
    }
    if (sync_meter && meter_enabled) {
      sync_meter_cmd(child);
    }

    return child;
  }

  function request_media(cmd = 'state') {
    if (disposed) return Promise.resolve(null);

    const task = media_queue.then(() => {
      return new Promise((resolve) => {
        const child = ensure_proc();
        if (!child || !child.stdin?.writable) {
          resolve(null);
          return;
        }

        const timeout = warm ? request_timeout_ms : cold_timeout_ms;
        const timer = setTimeout(() => {
          settle_media(null);
        }, timeout);

        pending_media = { resolve, timer };

        if (!write_line(child, `media:${cmd}`)) {
          settle_media(null);
        }
      });
    });

    media_queue = task.catch(() => null);
    return task;
  }

  function on_fullscreen_change(cb) {
    fs_listener = typeof cb === 'function' ? cb : null;
  }

  function set_fullscreen_watch({
    enabled = false,
    exclude_pid = 0,
    ripple_hwnd = '0',
  } = {}) {
    fs_cfg = {
      enabled: Boolean(enabled),
      exclude_pid: Number.isFinite(Number(exclude_pid))
        ? Math.trunc(Number(exclude_pid))
        : 0,
      ripple_hwnd: String(ripple_hwnd || '0'),
    };

    if (!fs_cfg.enabled) {
      if (proc && !proc.killed) {
        write_line(proc, 'fs:off');
      }
      return false;
    }

    const child = ensure_proc({ sync_fs: false });
    if (!child) return false;
    return sync_fullscreen_cmd(child);
  }

  function on_drag_arm(cb) {
    drag_listener = typeof cb === 'function' ? cb : null;
  }

  function set_drag_watch({ enabled = false, ripple_hwnd = '0' } = {}) {
    drag_cfg = {
      enabled: Boolean(enabled),
      ripple_hwnd: String(ripple_hwnd || '0'),
    };

    if (!drag_cfg.enabled || drag_cfg.ripple_hwnd === '0') {
      if (proc && !proc.killed) {
        write_line(proc, 'drag:off');
      }
      return false;
    }

    const child = ensure_proc({ sync_drag: false });
    if (!child) return false;
    return sync_drag_cmd(child);
  }

  function on_os_context(cb) {
    ctx_listener = typeof cb === 'function' ? cb : null;
  }

  function set_context_watch({
    enabled = false,
    exclude_pid = 0,
    ripple_hwnd = '0',
  } = {}) {
    ctx_cfg = {
      enabled: Boolean(enabled),
      exclude_pid: Number.isFinite(Number(exclude_pid))
        ? Math.trunc(Number(exclude_pid))
        : 0,
      ripple_hwnd: String(ripple_hwnd || '0'),
    };

    if (!ctx_cfg.enabled) {
      if (proc && !proc.killed) {
        write_line(proc, 'ctx:off');
      }
      return false;
    }

    const child = ensure_proc({ sync_ctx: false });
    if (!child) return false;
    return sync_ctx_cmd(child);
  }

  function request_os_context_snap() {
    if (!proc || proc.killed) return false;
    return write_line(proc, 'ctx:snap');
  }

  function request_explorer_folders() {
    if (disposed) return Promise.resolve([]);
    return new Promise((resolve) => {
      const child = ensure_proc();
      if (!child || !child.stdin?.writable) {
        resolve([]);
        return;
      }
      settle_dlg_folders([]);
      const timer = setTimeout(
        () => settle_dlg_folders([]),
        dlg_folders_timeout_ms,
      );
      pending_dlg_folders = { resolve, timer };
      if (!write_line(child, 'dlg:folders')) {
        settle_dlg_folders([]);
      }
    });
  }

  function request_dialog_warp({
    hwnd = 0,
    target_path = '',
    is_file = false,
    preserve_name = false,
  } = {}) {
    const clean_path =
      typeof target_path === 'string' ? target_path.trim() : '';
    const num_hwnd = Number(hwnd);
    if (
      disposed ||
      !clean_path ||
      !Number.isFinite(num_hwnd) ||
      num_hwnd <= 0
    ) {
      return Promise.resolve({ ok: false, error: 'invalid_args' });
    }

    return new Promise((resolve) => {
      const child = ensure_proc();
      if (!child || !child.stdin?.writable) {
        resolve({ ok: false, error: 'helper_unavailable' });
        return;
      }
      settle_dlg_warp({ ok: false, error: 'superseded' });
      const timer = setTimeout(
        () => settle_dlg_warp({ ok: false, error: 'timeout' }),
        dlg_warp_timeout_ms,
      );
      pending_dlg_warp = { resolve, timer };
      const b64 = Buffer.from(clean_path, 'utf8').toString('base64');
      const cmd = `dlg:warp ${Math.trunc(num_hwnd)} ${is_file ? 1 : 0} ${preserve_name ? 1 : 0} ${b64}`;
      if (!write_line(child, cmd)) {
        settle_dlg_warp({ ok: false, error: 'write_failed' });
      }
    });
  }

  function request_pair_action({
    action = '',
    primary_hwnd = 0,
    companion_hwnd = 0,
  } = {}) {
    const prim = Number(primary_hwnd);
    const comp = Number(companion_hwnd);
    if (disposed || !action) {
      return Promise.resolve({ ok: false, error: 'invalid_args' });
    }

    let cmd = '';
    if (action === 'peek' && Number.isFinite(comp) && comp > 0) {
      cmd = `pair:peek ${Math.trunc(comp)} ${Number.isFinite(prim) && prim > 0 ? Math.trunc(prim) : 0}`;
    } else if (action === 'unpeek' && Number.isFinite(comp) && comp > 0) {
      cmd = `pair:unpeek ${Math.trunc(comp)} ${Number.isFinite(prim) && prim > 0 ? Math.trunc(prim) : 0}`;
    } else if (
      action === 'split' &&
      Number.isFinite(prim) &&
      prim > 0 &&
      Number.isFinite(comp) &&
      comp > 0
    ) {
      cmd = `pair:split ${Math.trunc(prim)} ${Math.trunc(comp)}`;
    } else if (action === 'unsplit' && Number.isFinite(prim) && prim > 0) {
      cmd = `pair:unsplit ${Math.trunc(prim)}`;
    } else {
      return Promise.resolve({ ok: false, error: 'invalid_args' });
    }

    return new Promise((resolve) => {
      const child = ensure_proc();
      if (!child || !child.stdin?.writable) {
        resolve({ ok: false, error: 'helper_unavailable' });
        return;
      }
      settle_pair({ ok: false, error: 'superseded' });
      const timer = setTimeout(
        () => settle_pair({ ok: false, error: 'timeout' }),
        pair_timeout_ms,
      );
      pending_pair = { resolve, timer };
      if (!write_line(child, cmd)) {
        settle_pair({ ok: false, error: 'write_failed' });
      }
    });
  }

  function on_hw_hud(cb) {
    hw_listener = typeof cb === 'function' ? cb : null;
  }

  function set_hw_watch(enabled) {
    hw_enabled = Boolean(enabled);
    if (!hw_enabled) {
      if (proc && !proc.killed) write_line(proc, 'hw:off');
      return false;
    }
    const child = ensure_proc({ sync_hw: false });
    if (!child) return false;
    return sync_hw_cmd(child);
  }

  function on_privacy_state(cb) {
    privacy_listener = typeof cb === 'function' ? cb : null;
  }

  function set_privacy_watch(enabled) {
    privacy_enabled = Boolean(enabled);
    if (!privacy_enabled) {
      if (proc && !proc.killed) write_line(proc, 'privacy:off');
      return false;
    }
    const child = ensure_proc({ sync_privacy: false });
    if (!child) return false;
    return sync_privacy_cmd(child);
  }

  function on_connectivity_state(cb) {
    conn_listener = typeof cb === 'function' ? cb : null;
  }

  function set_connectivity_watch(enabled) {
    conn_enabled = Boolean(enabled);
    if (!conn_enabled) {
      if (proc && !proc.killed) write_line(proc, 'conn:off');
      return false;
    }
    const child = ensure_proc({ sync_conn: false });
    if (!child) return false;
    return sync_conn_cmd(child);
  }

  function on_audio_meter(cb) {
    meter_listener = typeof cb === 'function' ? cb : null;
  }

  function set_audio_meter(enabled) {
    meter_enabled = Boolean(enabled);
    if (!meter_enabled) {
      if (proc && !proc.killed) write_line(proc, 'meter:off');
      return false;
    }
    const child = ensure_proc({ sync_meter: false });
    if (!child) return false;
    return sync_meter_cmd(child);
  }

  function on_lookup_event(cb) {
    lookup_listener = typeof cb === 'function' ? cb : null;
  }

  function set_lookup_watch({ enabled = false, ripple_hwnd = '0' } = {}) {
    lookup_cfg = {
      enabled: Boolean(enabled),
      ripple_hwnd: String(ripple_hwnd || '0'),
    };

    if (!lookup_cfg.enabled) {
      if (proc && !proc.killed) {
        write_line(proc, 'lookup:off');
      }
      return false;
    }

    const child = ensure_proc({ sync_lookup: false });
    if (!child) return false;
    return sync_lookup_cmd(child);
  }

  function request_lookup_capture(exclude_hwnd = '0') {
    if (disposed) return Promise.resolve(null);
    return new Promise((resolve) => {
      const child = ensure_proc();
      if (!child || !child.stdin?.writable) {
        resolve(null);
        return;
      }
      settle_capture(null);
      const timer = setTimeout(() => settle_capture(null), uia_timeout_ms);
      pending_capture = { resolve, timer };
      if (!write_line(child, `lookup:capture ${String(exclude_hwnd || '0')}`)) {
        settle_capture(null);
      }
    });
  }

  function request_lookup_copy() {
    if (disposed) return Promise.resolve(false);
    return new Promise((resolve) => {
      const child = ensure_proc();
      if (!child || !child.stdin?.writable) {
        resolve(false);
        return;
      }
      settle_copy(false);
      const timer = setTimeout(() => settle_copy(false), copy_timeout_ms);
      pending_copy = { resolve, timer };
      if (!write_line(child, 'lookup:send_copy')) {
        settle_copy(false);
      }
    });
  }

  function request_lookup_screen({ x = 0, y = 0, allow_visual = false } = {}) {
    if (disposed) return Promise.resolve(null);
    return new Promise((resolve) => {
      const child = ensure_proc();
      if (!child || !child.stdin?.writable) {
        resolve(null);
        return;
      }
      settle_screen(null);
      const timer = setTimeout(() => settle_screen(null), screen_timeout_ms);
      pending_screen = { resolve, timer };
      const cmd = `lookup:screen ${Math.round(x)} ${Math.round(y)} ${allow_visual ? 1 : 0}`;
      if (!write_line(child, cmd)) {
        settle_screen(null);
      }
    });
  }

  function request_vision_ocr(file_path) {
    if (disposed || !file_path) return Promise.resolve(null);
    return new Promise((resolve) => {
      const child = ensure_proc();
      if (!child || !child.stdin?.writable) {
        resolve(null);
        return;
      }
      settle_vision_ocr(null);
      const timer = setTimeout(
        () => settle_vision_ocr(null),
        vision_ocr_timeout_ms,
      );
      pending_vision_ocr = { resolve, timer };
      if (!write_line(child, `vision:ocr ${file_path}`)) {
        settle_vision_ocr(null);
      }
    });
  }

  function reset_lookup() {
    if (!proc || proc.killed) return false;
    return write_line(proc, 'lookup:reset');
  }

  function set_lookup_dismiss_watch(active) {
    if (!proc || proc.killed) return false;
    return write_line(
      proc,
      active ? 'lookup:dismiss_on' : 'lookup:dismiss_off',
    );
  }

  function dispose() {
    disposed = true;
    fs_cfg = { enabled: false, exclude_pid: 0, ripple_hwnd: '0' };
    drag_cfg = { enabled: false, ripple_hwnd: '0' };
    lookup_cfg = { enabled: false, ripple_hwnd: '0' };
    ctx_cfg = { enabled: false, exclude_pid: 0, ripple_hwnd: '0' };
    hw_enabled = false;
    privacy_enabled = false;
    conn_enabled = false;
    meter_enabled = false;
    fs_listener = null;
    drag_listener = null;
    lookup_listener = null;
    ctx_listener = null;
    hw_listener = null;
    privacy_listener = null;
    conn_listener = null;
    meter_listener = null;
    const child = proc;
    proc = null;
    warm = false;
    settle_media(null);
    settle_capture(null);
    settle_copy(false);
    settle_screen(null);
    settle_vision_ocr(null);
    settle_dlg_folders([]);
    settle_dlg_warp({ ok: false, error: 'disposed' });
    settle_pair({ ok: false, error: 'disposed' });

    if (!child || child.killed) return;
    try {
      child.stdin?.write('quit\n');
      child.stdin?.end();
    } catch {
      // Stdin already closed.
    }
    try {
      child.kill();
    } catch {
      // Process already exited.
    }
  }

  return {
    request_media,
    on_fullscreen_change,
    set_fullscreen_watch,
    on_drag_arm,
    set_drag_watch,
    on_os_context,
    set_context_watch,
    request_os_context_snap,
    request_explorer_folders,
    request_dialog_warp,
    request_pair_action,
    on_hw_hud,
    set_hw_watch,
    on_privacy_state,
    set_privacy_watch,
    on_connectivity_state,
    set_connectivity_watch,
    on_audio_meter,
    set_audio_meter,
    on_lookup_event,
    set_lookup_watch,
    request_lookup_capture,
    request_lookup_copy,
    request_lookup_screen,
    request_vision_ocr,
    reset_lookup,
    set_lookup_dismiss_watch,
    dispose,
  };
}
