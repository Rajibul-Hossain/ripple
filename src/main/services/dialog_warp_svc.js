import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const ignored_names = new Set(['desktop.ini', 'thumbs.db', '.ds_store']);
const ignored_exts = new Set(['.tmp', '.crdownload', '.part', '.opdownload']);
const default_recent_window_ms = 2 * 60 * 60 * 1000;
const max_recent_files = 4;
const max_folders = 8;

function norm_key(p) {
  return path
    .resolve(p)
    .replace(/[\\/]+$/, '')
    .toLowerCase();
}

function short_folder_label(dir_path) {
  const clean = dir_path.replace(/[\\/]+$/, '');
  const base = path.basename(clean);
  return base || clean;
}

function is_ignored_file(name) {
  if (!name || name.startsWith('~$') || name.startsWith('.')) return true;
  const lower = name.toLowerCase();
  if (ignored_names.has(lower)) return true;
  const ext = path.extname(lower);
  return ignored_exts.has(ext);
}

async function dir_exists(dir_path) {
  try {
    const st = await fs.stat(dir_path);
    return st.isDirectory();
  } catch {
    return false;
  }
}

async function scan_recent_in_dir(dir_path, source_label, cutoff_ms) {
  let entries;
  try {
    entries = await fs.readdir(dir_path, { withFileTypes: true });
  } catch {
    return [];
  }

  const files = [];
  for (const entry of entries) {
    if (!entry.isFile() || is_ignored_file(entry.name)) continue;
    const full_path = path.join(dir_path, entry.name);
    try {
      const st = await fs.stat(full_path);
      if (st.mtimeMs < cutoff_ms) continue;
      files.push({
        path: full_path,
        name: entry.name,
        ext: path.extname(entry.name).replace(/^\./, '').toLowerCase(),
        size: st.size,
        mtime_ms: Math.round(st.mtimeMs),
        source: source_label,
      });
    } catch {
      // File disappeared or locked between readdir and stat.
    }
  }
  return files;
}

export function create_dialog_warp_svc({
  helper_client = null,
  home_dir = os.homedir(),
  recent_window_ms = default_recent_window_ms,
  now_fn = () => Date.now(),
} = {}) {
  const quick_dirs = [
    { label: 'Downloads', path: path.join(home_dir, 'Downloads') },
    {
      label: 'Screenshots',
      path: path.join(home_dir, 'Pictures', 'Screenshots'),
    },
    { label: 'Desktop', path: path.join(home_dir, 'Desktop') },
    { label: 'Documents', path: path.join(home_dir, 'Documents') },
  ];

  async function get_targets() {
    const cutoff_ms = now_fn() - recent_window_ms;

    const [explorer_paths, dl_files, ss_files, desk_files, quick_checks] =
      await Promise.all([
        helper_client?.request_explorer_folders?.().catch(() => []) ?? [],
        scan_recent_in_dir(
          path.join(home_dir, 'Downloads'),
          'Downloads',
          cutoff_ms,
        ),
        scan_recent_in_dir(
          path.join(home_dir, 'Pictures', 'Screenshots'),
          'Screenshots',
          cutoff_ms,
        ),
        scan_recent_in_dir(
          path.join(home_dir, 'Desktop'),
          'Desktop',
          cutoff_ms,
        ),
        Promise.all(
          quick_dirs.map(async (q) => ({
            ...q,
            exists: await dir_exists(q.path),
          })),
        ),
      ]);

    const seen_folders = new Set();
    const folders = [];

    if (Array.isArray(explorer_paths)) {
      for (const raw_p of explorer_paths) {
        if (typeof raw_p !== 'string' || !raw_p.trim()) continue;
        const clean = raw_p.trim();
        const key = norm_key(clean);
        if (seen_folders.has(key)) continue;
        seen_folders.add(key);
        folders.push({
          path: clean,
          label: short_folder_label(clean),
          source: 'explorer',
        });
        if (folders.length >= max_folders) break;
      }
    }

    for (const q of quick_checks) {
      if (!q.exists || folders.length >= max_folders) continue;
      const key = norm_key(q.path);
      if (seen_folders.has(key)) continue;
      seen_folders.add(key);
      folders.push({
        path: q.path,
        label: q.label,
        source: 'quick',
      });
    }

    const recent_files = [...dl_files, ...ss_files, ...desk_files]
      .sort((a, b) => b.mtime_ms - a.mtime_ms)
      .slice(0, max_recent_files);

    return {
      folders,
      recent_files,
      ts: now_fn(),
    };
  }

  async function warp({
    hwnd = 0,
    target_path = '',
    is_file = false,
    dialog_kind = 'open',
  } = {}) {
    const clean_path =
      typeof target_path === 'string' ? target_path.trim() : '';
    const num_hwnd = Number(hwnd);
    if (!clean_path || !Number.isFinite(num_hwnd) || num_hwnd <= 0) {
      return { ok: false, error: 'invalid_args' };
    }

    const preserve_name = !is_file && dialog_kind === 'save';
    if (!helper_client?.request_dialog_warp) {
      return { ok: false, error: 'helper_unavailable' };
    }

    return helper_client.request_dialog_warp({
      hwnd: num_hwnd,
      target_path: clean_path,
      is_file: Boolean(is_file),
      preserve_name,
    });
  }

  return {
    get_targets,
    warp,
  };
}
