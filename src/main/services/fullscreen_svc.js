import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function read_native_hwnd(buf) {
  if (!Buffer.isBuffer(buf)) return '0';
  if (buf.length >= 8) return buf.readBigInt64LE(0).toString();
  if (buf.length >= 4) return String(buf.readInt32LE(0));
  return '0';
}

export function resolve_fullscreen_script({
  is_packaged = false,
  resources_path = '',
  cwd = process.cwd(),
} = {}) {
  if (is_packaged && resources_path) {
    return path.join(resources_path, 'win_fullscreen.ps1');
  }
  return path.join(cwd, 'scripts', 'win_fullscreen.ps1');
}

export function create_fullscreen_svc({
  platform = process.platform,
  helper_client = null,
  is_packaged = false,
  resources_path = '',
  cwd = process.cwd(),
  pid = process.pid,
  get_hwnd = () => '0',
  on_change = null,
  spawn_fn = spawn,
  exists_sync = fs.existsSync,
} = {}) {
  let enabled = false;
  let is_fullscreen = false;
  let child = null;
  let buf = '';

  function emit(next) {
    const val = Boolean(next);
    if (val === is_fullscreen) return;
    is_fullscreen = val;
    on_change?.(is_fullscreen);
  }

  if (helper_client) {
    helper_client.on_fullscreen_change((val) => {
      if (enabled) emit(val);
    });
  }

  function stop_proc() {
    if (child) {
      try {
        child.kill();
      } catch {
        // Process already exited
      }
      child = null;
    }
    buf = '';
  }

  function start_proc() {
    if (child || platform !== 'win32') return false;
    const script_path = resolve_fullscreen_script({
      is_packaged,
      resources_path,
      cwd,
    });
    if (!exists_sync(script_path)) return false;

    const hwnd = String(get_hwnd?.() || '0');
    child = spawn_fn(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        script_path,
        '-ExcludePid',
        String(pid),
        '-RippleHwnd',
        hwnd,
      ],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
    );

    child.stdout?.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const raw of lines) {
        const trimmed = raw.trim();
        if (trimmed === '1') emit(true);
        else if (trimmed === '0') emit(false);
      }
    });

    child.on('exit', () => {
      child = null;
    });

    child.on('error', () => {
      child = null;
    });

    return true;
  }

  function set_enabled(next) {
    const flag = Boolean(next);
    enabled = flag;

    if (helper_client) {
      if (!flag || platform !== 'win32') {
        helper_client.set_fullscreen_watch({ enabled: false });
        emit(false);
        return false;
      }
      return helper_client.set_fullscreen_watch({
        enabled: true,
        exclude_pid: pid,
        ripple_hwnd: String(get_hwnd?.() || '0'),
      });
    }

    if (!flag) {
      stop_proc();
      emit(false);
      return false;
    }
    return start_proc();
  }

  function get_state() {
    return { enabled, is_fullscreen };
  }

  function dispose() {
    enabled = false;
    if (helper_client) {
      helper_client.set_fullscreen_watch({ enabled: false });
      helper_client.on_fullscreen_change(null);
    } else {
      stop_proc();
    }
    is_fullscreen = false;
  }

  return { set_enabled, get_state, dispose };
}
