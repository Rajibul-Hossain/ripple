import { spawn } from 'node:child_process';

const valid_actions = new Set(['play_pause', 'next', 'prev']);
const request_timeout_ms = 2500;

export const empty_media = Object.freeze({
  active: false,
  playing: false,
  title: '',
  artist: '',
  album: '',
  app: '',
  art: '',
});

export function normalize_media_state(raw) {
  if (!raw || typeof raw !== 'object' || !raw.active) {
    return { ...empty_media };
  }

  const title =
    typeof raw.title === 'string' ? raw.title.trim().slice(0, 160) : '';
  const artist =
    typeof raw.artist === 'string' ? raw.artist.trim().slice(0, 120) : '';
  const album =
    typeof raw.album === 'string' ? raw.album.trim().slice(0, 120) : '';
  const app = typeof raw.app === 'string' ? raw.app.trim().slice(0, 80) : '';
  const art =
    typeof raw.art === 'string' && raw.art.startsWith('data:image/')
      ? raw.art
      : '';

  if (!title && !artist) {
    return { ...empty_media };
  }

  return {
    active: true,
    playing: Boolean(raw.playing),
    title,
    artist,
    album,
    app,
    art,
  };
}

export function parse_media_line(line) {
  if (typeof line !== 'string') return { ...empty_media };
  const trimmed = line.trim();
  if (!trimmed) return { ...empty_media };
  try {
    return normalize_media_state(JSON.parse(trimmed));
  } catch {
    return { ...empty_media };
  }
}

export function create_win_media({ script_path, spawn_fn = spawn } = {}) {
  let proc = null;
  let buffer = '';
  let disposed = false;
  let pending = null;
  let queue = Promise.resolve();

  function settle_pending(val) {
    if (!pending) return;
    const cur = pending;
    pending = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function cleanup_proc() {
    proc = null;
    buffer = '';
    settle_pending({ ...empty_media });
  }

  function ensure_proc() {
    if (disposed || !script_path) return null;
    if (proc && !proc.killed) return proc;

    const child = spawn_fn(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        script_path,
      ],
      {
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
      },
    );

    proc = child;
    buffer = '';

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let idx = buffer.indexOf('\n');
      while (idx !== -1) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        if (line.trim()) {
          settle_pending(parse_media_line(line));
        }
        idx = buffer.indexOf('\n');
      }
    });

    child.on('error', cleanup_proc);
    child.on('exit', cleanup_proc);

    return child;
  }

  function run_command(cmd) {
    if (disposed) return Promise.resolve({ ...empty_media });

    const task = queue.then(() => {
      return new Promise((resolve) => {
        const child = ensure_proc();
        if (!child || !child.stdin?.writable) {
          resolve({ ...empty_media });
          return;
        }

        const timer = setTimeout(() => {
          settle_pending({ ...empty_media });
        }, request_timeout_ms);

        pending = { resolve, timer };

        try {
          child.stdin.write(`${cmd}\n`);
        } catch {
          settle_pending({ ...empty_media });
        }
      });
    });

    queue = task.catch(() => ({ ...empty_media }));
    return task;
  }

  function get_state() {
    return run_command('state');
  }

  function control(action) {
    if (!valid_actions.has(action)) {
      return Promise.resolve({ ...empty_media });
    }
    return run_command(action);
  }

  function dispose() {
    disposed = true;
    const child = proc;
    proc = null;
    settle_pending({ ...empty_media });

    if (!child || child.killed) return;
    try {
      child.stdin?.write('quit\n');
      child.stdin?.end();
    } catch {
      // Process stdin already closed.
    }
    try {
      child.kill();
    } catch {
      // Process already exited.
    }
  }

  return {
    get_state,
    control,
    dispose,
  };
}
