import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const cold_timeout_ms = 4000;
const request_timeout_ms = 2000;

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
  let fs_listener = null;
  let drag_listener = null;
  let fs_cfg = { enabled: false, exclude_pid: 0, ripple_hwnd: '0' };
  let drag_cfg = { enabled: false, ripple_hwnd: '0' };

  function settle_media(val) {
    if (!pending_media) return;
    const cur = pending_media;
    pending_media = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function cleanup_proc() {
    proc = null;
    warm = false;
    buffer = '';
    settle_media(null);
    drag_listener?.(false);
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
    }
  }

  function ensure_proc({ sync_fs = true, sync_drag = true } = {}) {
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

  function dispose() {
    disposed = true;
    fs_cfg = { enabled: false, exclude_pid: 0, ripple_hwnd: '0' };
    drag_cfg = { enabled: false, ripple_hwnd: '0' };
    fs_listener = null;
    drag_listener = null;
    const child = proc;
    proc = null;
    warm = false;
    settle_media(null);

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
    dispose,
  };
}
