import fs from 'node:fs/promises';
import path from 'node:path';
import { is_allowed_launcher_uri } from '../../shared/validators.js';
import { resolve_search_target } from '../../shared/search_utils.js';
import {
  clone_default_pins,
  max_launcher_pins,
  sanitize_launcher_pin,
} from '../../shared/launcher_presets.js';

export function create_launcher_svc({
  open_external_fn,
  data_dir = '',
  now_fn = Date.now,
} = {}) {
  const file_path = data_dir ? path.join(data_dir, 'launchers.json') : '';
  let loaded = false;
  let pins = clone_default_pins();
  let seq = 0;
  let queue = Promise.resolve();

  async function ensure_loaded() {
    if (loaded) return;
    loaded = true;
    if (!file_path) return;

    try {
      const raw = await fs.readFile(file_path, 'utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        pins = clone_default_pins();
        return;
      }

      const seen = new Set();
      pins = parsed
        .map(sanitize_launcher_pin)
        .filter((item) => {
          if (!item || seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        })
        .slice(0, max_launcher_pins);
    } catch {
      pins = clone_default_pins();
    }
  }

  async function persist(next_pins) {
    if (file_path) {
      await fs.mkdir(data_dir, { recursive: true });
      const tmp_path = `${file_path}.tmp`;
      await fs.writeFile(
        tmp_path,
        `${JSON.stringify(next_pins, null, 2)}\n`,
        'utf8',
      );
      await fs.rename(tmp_path, file_path);
    }
    pins = next_pins;
  }

  function snapshot() {
    return pins.map((item) => ({ ...item }));
  }

  function enqueue(fn) {
    const res = queue.then(async () => {
      await ensure_loaded();
      return fn();
    });
    queue = res.catch(() => {});
    return res;
  }

  async function open_uri(raw_uri) {
    if (typeof open_external_fn !== 'function') {
      return { ok: false, uri: '', error: 'Shell launcher unavailable' };
    }

    const uri = typeof raw_uri === 'string' ? raw_uri.trim() : '';
    if (!is_allowed_launcher_uri(uri)) {
      return { ok: false, uri: '', error: 'Blocked or invalid launcher URI' };
    }

    try {
      await open_external_fn(uri);
      return { ok: true, uri, error: '' };
    } catch (err) {
      return {
        ok: false,
        uri: '',
        error: err?.message || 'Failed to launch target',
      };
    }
  }

  async function open_search(raw_query) {
    if (typeof open_external_fn !== 'function') {
      return {
        ok: false,
        kind: '',
        url: '',
        label: '',
        error: 'Shell launcher unavailable',
      };
    }

    const target = resolve_search_target(raw_query);
    if (!target) {
      return {
        ok: false,
        kind: '',
        url: '',
        label: '',
        error: 'Enter a search query or URL',
      };
    }

    try {
      await open_external_fn(target.url);
      return { ok: true, ...target, error: '' };
    } catch (err) {
      return {
        ok: false,
        kind: target.kind,
        url: target.url,
        label: target.label,
        error: err?.message || 'Failed to open browser',
      };
    }
  }

  function get_pins() {
    return enqueue(() => snapshot());
  }

  function add_pin(payload) {
    return enqueue(async () => {
      if (pins.length >= max_launcher_pins) {
        return {
          ok: false,
          pin: null,
          pins: snapshot(),
          error: `Maximum ${max_launcher_pins} launcher pins reached`,
        };
      }

      const pin = sanitize_launcher_pin({
        ...payload,
        id: `pin_${now_fn()}_${++seq}`,
      });

      if (!pin) {
        return {
          ok: false,
          pin: null,
          pins: snapshot(),
          error: 'Enter a valid name and allowed URL or app URI',
        };
      }

      const next = [...pins, pin];
      await persist(next);
      return { ok: true, pin: { ...pin }, pins: snapshot(), error: '' };
    });
  }

  function remove_pin(id) {
    return enqueue(async () => {
      if (typeof id !== 'string') {
        return { ok: false, pins: snapshot() };
      }
      const next = pins.filter((item) => item.id !== id);
      if (next.length === pins.length) {
        return { ok: false, pins: snapshot() };
      }
      await persist(next);
      return { ok: true, pins: snapshot() };
    });
  }

  function move_pin(id, delta) {
    return enqueue(async () => {
      if (typeof id !== 'string' || !Number.isFinite(delta) || delta === 0) {
        return { ok: false, pins: snapshot() };
      }
      const idx = pins.findIndex((item) => item.id === id);
      const target = idx + (delta < 0 ? -1 : 1);
      if (idx < 0 || target < 0 || target >= pins.length) {
        return { ok: false, pins: snapshot() };
      }

      const next = pins.slice();
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      await persist(next);
      return { ok: true, pins: snapshot() };
    });
  }

  function reset_pins() {
    return enqueue(async () => {
      const defaults = clone_default_pins();
      await persist(defaults);
      return { ok: true, pins: snapshot() };
    });
  }

  return {
    open_uri,
    open_search,
    get_pins,
    add_pin,
    remove_pin,
    move_pin,
    reset_pins,
  };
}
