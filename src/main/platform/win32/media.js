import { spawn } from 'node:child_process';

const valid_actions = new Set(['play_pause', 'next', 'prev']);
const cold_timeout_ms = 6500;
const request_timeout_ms = 2500;
const artist_cache_ttl_ms = 30 * 60 * 1000;
const artist_miss_ttl_ms = 5 * 60 * 1000;
const max_artist_cache = 100;

export const empty_media = Object.freeze({
  active: false,
  playing: false,
  title: '',
  artist: '',
  album: '',
  app: '',
  art: '',
});

export function extract_primary_artist(raw_artist) {
  if (typeof raw_artist !== 'string') return '';
  const cleaned = raw_artist
    .split(/\s*(?:,|&|;|feat\.|ft\.|featuring|\bx\b)\s*/i)[0]
    .trim();
  return cleaned.slice(0, 80);
}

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

export function create_win_media({
  helper_client = null,
  script_path = '',
  spawn_fn = spawn,
  fetch_fn = globalThis.fetch,
} = {}) {
  let proc = null;
  let warm = false;
  let buffer = '';
  let disposed = false;
  let pending = null;
  let queue = Promise.resolve();

  const artist_cache = new Map();
  const inflight_artists = new Set();

  function lookup_artist_art(raw_artist) {
    const primary = extract_primary_artist(raw_artist);
    if (!primary || typeof fetch_fn !== 'function') return '';
    const key = primary.toLowerCase();
    const now = Date.now();
    const cached = artist_cache.get(key);

    if (cached && now < cached.expires_at) {
      return cached.url;
    }

    if (!inflight_artists.has(key)) {
      inflight_artists.add(key);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);

      Promise.resolve()
        .then(() =>
          fetch_fn(
            `https://api.deezer.com/search/artist?q=${encodeURIComponent(primary)}&limit=1`,
            { signal: ctrl.signal },
          ),
        )
        .then((res) => (res?.ok ? res.json() : null))
        .then((json) => {
          const hit = Array.isArray(json?.data) ? json.data[0] : null;
          const candidate =
            hit?.picture_medium || hit?.picture_big || hit?.picture || '';
          const safe_url =
            typeof candidate === 'string' && candidate.startsWith('https://')
              ? candidate
              : '';
          if (artist_cache.size >= max_artist_cache) {
            const oldest = artist_cache.keys().next().value;
            if (oldest !== undefined) artist_cache.delete(oldest);
          }
          artist_cache.set(key, {
            url: safe_url,
            expires_at:
              Date.now() +
              (safe_url ? artist_cache_ttl_ms : artist_miss_ttl_ms),
          });
        })
        .catch(() => {
          artist_cache.set(key, {
            url: '',
            expires_at: Date.now() + artist_miss_ttl_ms,
          });
        })
        .finally(() => {
          clearTimeout(timer);
          inflight_artists.delete(key);
        });
    }

    return cached?.url || '';
  }

  function enrich_state(state) {
    if (!state?.active) return state;
    const artist_art = lookup_artist_art(state.artist);
    return artist_art ? { ...state, artist_art } : state;
  }

  function settle_pending(val) {
    if (!pending) return;
    const cur = pending;
    pending = null;
    clearTimeout(cur.timer);
    cur.resolve(val);
  }

  function cleanup_proc() {
    proc = null;
    warm = false;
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
    warm = false;
    buffer = '';

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let idx = buffer.indexOf('\n');
      while (idx !== -1) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        if (line.trim()) {
          warm = true;
          settle_pending(enrich_state(parse_media_line(line)));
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

    if (helper_client) {
      return helper_client
        .request_media(cmd)
        .then((raw) => enrich_state(normalize_media_state(raw)))
        .catch(() => ({ ...empty_media }));
    }

    const task = queue.then(() => {
      return new Promise((resolve) => {
        const child = ensure_proc();
        if (!child || !child.stdin?.writable) {
          resolve({ ...empty_media });
          return;
        }

        const timeout = warm ? request_timeout_ms : cold_timeout_ms;
        const timer = setTimeout(() => {
          settle_pending({ ...empty_media });
        }, timeout);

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
    warm = false;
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
