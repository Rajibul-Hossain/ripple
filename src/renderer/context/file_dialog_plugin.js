import { context_priorities } from './context_registry.js';

const max_attach_files = 6;

function norm_path_key(p) {
  return String(p || '')
    .trim()
    .replace(/[\\/]+$/, '')
    .toLowerCase();
}

export function build_dialog_attach_files(recent_files = [], shelf_items = []) {
  const seen = new Set();
  const merged = [];

  if (Array.isArray(recent_files)) {
    for (const item of recent_files) {
      if (!item || typeof item.path !== 'string' || !item.path.trim()) continue;
      const key = norm_path_key(item.path);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push({
        path: item.path.trim(),
        name: item.name || item.path.trim().split(/[\\/]/).pop() || 'File',
        ext: typeof item.ext === 'string' ? item.ext : '',
        source: item.source || 'Recent',
      });
      if (merged.length >= max_attach_files) return merged;
    }
  }

  if (Array.isArray(shelf_items)) {
    for (const item of shelf_items) {
      if (
        !item ||
        item.kind !== 'file' ||
        typeof item.path !== 'string' ||
        !item.path.trim()
      ) {
        continue;
      }
      const key = norm_path_key(item.path);
      if (seen.has(key)) continue;
      seen.add(key);
      const name =
        item.name || item.path.trim().split(/[\\/]/).pop() || 'Shelf File';
      const dot = name.lastIndexOf('.');
      merged.push({
        path: item.path.trim(),
        name,
        ext: dot > 0 ? name.slice(dot + 1).toLowerCase() : '',
        source: 'Shelf',
      });
      if (merged.length >= max_attach_files) break;
    }
  }

  return merged;
}

export const file_dialog_plugin = Object.freeze({
  id: 'file_dialog',
  priority: context_priorities.file_dialog,

  match(ctx, state = {}) {
    if (!ctx?.is_file_dialog || !ctx.hwnd || ctx.hwnd <= 0) return false;
    if (state?.dismissed_hwnd && state.dismissed_hwnd === ctx.hwnd) {
      return false;
    }
    return true;
  },

  build_panel(ctx, state = {}) {
    const is_save = ctx.dialog_kind === 'save';
    const folders = Array.isArray(state?.dialog_targets?.folders)
      ? state.dialog_targets.folders
      : [];
    const files = is_save
      ? []
      : build_dialog_attach_files(
          state?.dialog_targets?.recent_files,
          state?.shelf_items,
        );

    return {
      hwnd: ctx.hwnd,
      dialog_kind: is_save ? 'save' : 'open',
      title: ctx.title || (is_save ? 'Save As' : 'Open'),
      proc: ctx.proc || '',
      folders,
      files,
      loading: Boolean(state?.dialog_loading),
      width: 412,
      height: !is_save && files.length > 0 ? 152 : 104,
      radius: 26,
    };
  },
});
