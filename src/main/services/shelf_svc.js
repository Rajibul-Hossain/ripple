import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const image_exts = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'bmp',
  'avif',
  'ico',
  'svg',
]);

const ext_to_mime = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  pdf: 'application/pdf',
  txt: 'text/plain',
  md: 'text/markdown',
  json: 'application/json',
  csv: 'text/csv',
  zip: 'application/zip',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};

const mime_to_ext = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/svg+xml': 'svg',
  'text/plain': 'txt',
  'application/pdf': 'pdf',
};

function make_id() {
  return crypto.randomBytes(6).toString('hex');
}

export function sanitize_filename(raw, fallback_ext = '') {
  const base = path.basename(String(raw || '').trim());
  const cleaned = base
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 96);

  if (cleaned) return cleaned;
  return fallback_ext ? `drop.${fallback_ext}` : 'drop.bin';
}

export function detect_ext(name, mime = '') {
  const raw_ext = path
    .extname(String(name || ''))
    .replace(/^\./, '')
    .toLowerCase();
  if (raw_ext && raw_ext.length <= 10) return raw_ext;
  const clean_mime = String(mime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  return mime_to_ext[clean_mime] || '';
}

export function guess_mime(ext, fallback = 'application/octet-stream') {
  return ext_to_mime[ext] || fallback;
}

function is_http_url(text) {
  try {
    const parsed = new URL(text);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function is_inside_dir(parent_dir, target_path) {
  const rel = path.relative(
    path.resolve(parent_dir),
    path.resolve(target_path),
  );
  return Boolean(rel && !rel.startsWith('..') && !path.isAbsolute(rel));
}

function to_public_item(item) {
  return {
    id: item.id,
    kind: item.kind,
    name: item.name,
    ext: item.ext,
    size: item.size,
    mime: item.mime,
    text: item.text || '',
    source: item.source || 'pc',
    managed: Boolean(item.managed),
    created_at: item.created_at,
    icon_url: item.icon_url || '',
  };
}

export function create_shelf_svc({
  data_dir,
  on_change = null,
  get_file_icon = null,
  create_fallback_icon = null,
  reveal_fn = null,
  max_items = 24,
  max_buffer_bytes = 25 * 1024 * 1024,
} = {}) {
  const meta_path = path.join(data_dir, 'shelf.json');
  const shelf_dir = path.join(data_dir, 'shelf_files');

  let items = [];
  let write_queue = Promise.resolve();
  let fallback_icon = null;
  const drag_icons = new Map();

  function ensure_shelf_dir() {
    fs.mkdirSync(shelf_dir, { recursive: true });
  }

  function safe_unlink_managed(item) {
    if (!item?.managed || !item.file_path) return;
    if (!is_inside_dir(shelf_dir, item.file_path)) return;
    fs.promises.unlink(item.file_path).catch(() => {});
  }

  function persist() {
    const snapshot = items.map((item) => ({
      id: item.id,
      kind: item.kind,
      name: item.name,
      ext: item.ext,
      size: item.size,
      mime: item.mime,
      text: item.text || '',
      source: item.source || 'pc',
      managed: Boolean(item.managed),
      file_path: item.file_path,
      created_at: item.created_at,
    }));

    const task = write_queue
      .catch(() => {})
      .then(async () => {
        await fs.promises.mkdir(data_dir, { recursive: true });
        await fs.promises.writeFile(
          meta_path,
          JSON.stringify(snapshot, null, 2),
          'utf8',
        );
      });

    write_queue = task;
    return task;
  }

  function emit_change() {
    on_change?.(get_items());
  }

  function warm_icon(item) {
    if (typeof get_file_icon !== 'function' || !item?.file_path) return;
    Promise.resolve()
      .then(() => get_file_icon(item.file_path))
      .then((img) => {
        if (!img || img.isEmpty?.()) return;
        const live = items.find((entry) => entry.id === item.id);
        if (!live) return;
        drag_icons.set(item.id, img);
        if (typeof img.toDataURL === 'function') {
          live.icon_url = img.toDataURL();
          emit_change();
        }
      })
      .catch(() => {});
  }

  function trim_overflow() {
    if (items.length <= max_items) return;
    const evicted = items.splice(max_items);
    for (const old of evicted) {
      drag_icons.delete(old.id);
      safe_unlink_managed(old);
    }
  }

  function load_initial() {
    try {
      if (!fs.existsSync(meta_path)) return;
      const raw = JSON.parse(fs.readFileSync(meta_path, 'utf8'));
      if (!Array.isArray(raw)) return;

      const valid = [];
      for (const entry of raw) {
        if (!entry || typeof entry.file_path !== 'string') continue;
        if (!fs.existsSync(entry.file_path)) continue;
        const item = {
          id: typeof entry.id === 'string' && entry.id ? entry.id : make_id(),
          kind: typeof entry.kind === 'string' ? entry.kind : 'file',
          name:
            typeof entry.name === 'string'
              ? entry.name
              : path.basename(entry.file_path),
          ext:
            typeof entry.ext === 'string'
              ? entry.ext
              : detect_ext(entry.file_path),
          size: Number.isFinite(entry.size) ? entry.size : 0,
          mime:
            typeof entry.mime === 'string'
              ? entry.mime
              : 'application/octet-stream',
          text: typeof entry.text === 'string' ? entry.text : '',
          source: entry.source === 'phone' ? 'phone' : 'pc',
          managed: Boolean(entry.managed),
          file_path: entry.file_path,
          created_at: Number.isFinite(entry.created_at)
            ? entry.created_at
            : Date.now(),
          icon_url: '',
        };
        valid.push(item);
      }

      items = valid.slice(0, max_items);
      for (const item of items) {
        warm_icon(item);
      }
    } catch {
      items = [];
    }
  }

  load_initial();

  function get_shelf_dir() {
    ensure_shelf_dir();
    return shelf_dir;
  }

  function get_items() {
    let pruned = false;
    items = items.filter((item) => {
      if (item.file_path && fs.existsSync(item.file_path)) return true;
      drag_icons.delete(item.id);
      pruned = true;
      return false;
    });
    if (pruned) {
      persist();
    }
    return items.map(to_public_item);
  }

  function get_internal_item(id) {
    if (typeof id !== 'string' || !id) return null;
    const found = items.find((item) => item.id === id) || null;
    if (!found) return null;
    if (!found.file_path || !fs.existsSync(found.file_path)) {
      remove_item(id);
      return null;
    }
    return found;
  }

  function upsert_item(next_item) {
    const existing_idx = items.findIndex(
      (entry) =>
        entry.file_path.toLowerCase() === next_item.file_path.toLowerCase(),
    );

    if (existing_idx !== -1) {
      const [existing] = items.splice(existing_idx, 1);
      existing.created_at = Date.now();
      existing.size = next_item.size;
      items.unshift(existing);
      return existing;
    }

    items.unshift(next_item);
    trim_overflow();
    warm_icon(next_item);
    return next_item;
  }

  async function add_files(file_paths, { source = 'pc' } = {}) {
    const list = Array.isArray(file_paths) ? file_paths : [];
    const added = [];

    for (const raw_path of list) {
      if (typeof raw_path !== 'string' || !raw_path.trim()) continue;
      const resolved = path.resolve(raw_path.trim());
      let stat;
      try {
        stat = await fs.promises.stat(resolved);
      } catch {
        continue;
      }

      const is_dir = stat.isDirectory();
      const name = path.basename(resolved) || resolved;
      const ext = is_dir ? '' : detect_ext(name);
      const kind = is_dir ? 'folder' : image_exts.has(ext) ? 'image' : 'file';

      const item = upsert_item({
        id: make_id(),
        kind,
        name,
        ext,
        size: is_dir ? 0 : stat.size,
        mime: is_dir ? 'inode/directory' : guess_mime(ext),
        text: '',
        source: source === 'phone' ? 'phone' : 'pc',
        managed: false,
        file_path: resolved,
        created_at: Date.now(),
        icon_url: '',
      });
      added.push(to_public_item(item));
    }

    if (added.length > 0) {
      await persist();
      emit_change();
    }

    return { ok: added.length > 0, added, items: get_items() };
  }

  async function add_text(raw_text, { source = 'pc' } = {}) {
    const text = typeof raw_text === 'string' ? raw_text.trim() : '';
    if (!text) {
      return { ok: false, error: 'Empty text drop', items: get_items() };
    }

    const clipped = text.slice(0, 64 * 1024);
    const is_link = is_http_url(clipped);
    const id = make_id();

    let base_label = 'snippet';
    if (is_link) {
      try {
        base_label = new URL(clipped).hostname.replace(/^www\./, '') || 'link';
      } catch {
        base_label = 'link';
      }
    } else {
      const first_line = clipped.split(/\r?\n/)[0].trim().slice(0, 36);
      base_label = first_line || 'snippet';
    }

    const safe_base = sanitize_filename(base_label, 'txt').replace(
      /\.txt$/i,
      '',
    );
    const display_name = `${safe_base}.txt`;
    ensure_shelf_dir();
    const staged_path = path.join(shelf_dir, `${id}_${display_name}`);

    await fs.promises.writeFile(staged_path, clipped, 'utf8');
    const stat = await fs.promises.stat(staged_path);

    const item = upsert_item({
      id,
      kind: is_link ? 'link' : 'text',
      name: is_link ? clipped.slice(0, 72) : display_name,
      ext: 'txt',
      size: stat.size,
      mime: 'text/plain',
      text: clipped.slice(0, 2000),
      source: source === 'phone' ? 'phone' : 'pc',
      managed: true,
      file_path: staged_path,
      created_at: Date.now(),
      icon_url: '',
    });

    await persist();
    emit_change();
    return { ok: true, item: to_public_item(item), items: get_items() };
  }

  async function add_buffer({
    name = '',
    mime = 'application/octet-stream',
    base64 = '',
    source = 'pc',
  } = {}) {
    if (typeof base64 !== 'string' || !base64.trim()) {
      return { ok: false, error: 'Empty file payload', items: get_items() };
    }

    const clean_b64 = base64.replace(/^data:[^;]+;base64,/, '').trim();
    const buf = Buffer.from(clean_b64, 'base64');
    if (buf.length === 0) {
      return { ok: false, error: 'Invalid file payload', items: get_items() };
    }
    if (buf.length > max_buffer_bytes) {
      return {
        ok: false,
        error: 'Virtual drop exceeds 25 MB limit',
        items: get_items(),
      };
    }

    const ext = detect_ext(name, mime);
    const display_name = sanitize_filename(
      name || (ext ? `drop.${ext}` : 'drop.bin'),
      ext,
    );
    const id = make_id();
    ensure_shelf_dir();
    const staged_path = path.join(shelf_dir, `${id}_${display_name}`);

    await fs.promises.writeFile(staged_path, buf);

    const kind = image_exts.has(ext) ? 'image' : 'file';
    const item = upsert_item({
      id,
      kind,
      name: display_name,
      ext,
      size: buf.length,
      mime: guess_mime(ext, mime || 'application/octet-stream'),
      text: '',
      source: source === 'phone' ? 'phone' : 'pc',
      managed: true,
      file_path: staged_path,
      created_at: Date.now(),
      icon_url: '',
    });

    await persist();
    emit_change();
    return { ok: true, item: to_public_item(item), items: get_items() };
  }

  async function register_staged_file({
    file_path,
    name = '',
    mime = '',
    source = 'phone',
  } = {}) {
    if (typeof file_path !== 'string' || !file_path.trim()) {
      return { ok: false, error: 'Missing file path', items: get_items() };
    }
    const resolved = path.resolve(file_path);
    let stat;
    try {
      stat = await fs.promises.stat(resolved);
    } catch {
      return { ok: false, error: 'Staged file missing', items: get_items() };
    }

    const display_name = sanitize_filename(name || path.basename(resolved));
    const ext = detect_ext(display_name, mime);
    const kind = image_exts.has(ext) ? 'image' : 'file';

    const item = upsert_item({
      id: make_id(),
      kind,
      name: display_name,
      ext,
      size: stat.size,
      mime: guess_mime(ext, mime || 'application/octet-stream'),
      text: '',
      source: source === 'phone' ? 'phone' : 'pc',
      managed: is_inside_dir(shelf_dir, resolved),
      file_path: resolved,
      created_at: Date.now(),
      icon_url: '',
    });

    await persist();
    emit_change();
    return { ok: true, item: to_public_item(item), items: get_items() };
  }

  async function remove_item(id) {
    const idx = items.findIndex((entry) => entry.id === id);
    if (idx === -1) return get_items();
    const [removed] = items.splice(idx, 1);
    drag_icons.delete(removed.id);
    safe_unlink_managed(removed);
    await persist();
    emit_change();
    return get_items();
  }

  async function clear() {
    const old = items;
    items = [];
    drag_icons.clear();
    for (const entry of old) {
      safe_unlink_managed(entry);
    }
    await persist();
    emit_change();
    return [];
  }

  function reveal_item(id) {
    const item = get_internal_item(id);
    if (!item || typeof reveal_fn !== 'function') return false;
    reveal_fn(item.file_path);
    return true;
  }

  function resolve_drag_icon(id) {
    const cached = drag_icons.get(id);
    if (cached && !cached.isEmpty?.()) return cached;
    if (!fallback_icon && typeof create_fallback_icon === 'function') {
      fallback_icon = create_fallback_icon();
    }
    return fallback_icon;
  }

  function start_drag(web_contents, id) {
    if (!web_contents || typeof web_contents.startDrag !== 'function') {
      return false;
    }
    const item = get_internal_item(id);
    if (!item) return false;

    const icon = resolve_drag_icon(id);
    if (!icon || icon.isEmpty?.()) return false;

    web_contents.startDrag({
      file: item.file_path,
      icon,
    });
    return true;
  }

  return {
    get_shelf_dir,
    get_items,
    get_internal_item,
    add_files,
    add_text,
    add_buffer,
    register_staged_file,
    remove_item,
    clear,
    reveal_item,
    start_drag,
  };
}
