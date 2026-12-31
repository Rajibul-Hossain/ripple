export const context_priorities = Object.freeze({
  file_dialog: 100,
  audio_rewind: 80,
  touch_bar: 70,
  browser_radar: 50,
  app_pair: 30,
});

export function normalize_os_context(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      hwnd: 0,
      pid: 0,
      proc: '',
      title: '',
      class_name: '',
      is_file_dialog: false,
      dialog_kind: '',
      url: '',
      ts: Date.now(),
    };
  }

  return {
    hwnd: Number.isFinite(Number(raw.hwnd)) ? Number(raw.hwnd) : 0,
    pid: Number.isFinite(Number(raw.pid)) ? Number(raw.pid) : 0,
    proc: typeof raw.proc === 'string' ? raw.proc.trim().toLowerCase() : '',
    title: typeof raw.title === 'string' ? raw.title.trim() : '',
    class_name:
      typeof raw.class_name === 'string' ? raw.class_name.trim() : '',
    is_file_dialog: Boolean(raw.is_file_dialog),
    dialog_kind:
      raw.dialog_kind === 'open' || raw.dialog_kind === 'save'
        ? raw.dialog_kind
        : '',
    url: typeof raw.url === 'string' ? raw.url.trim() : '',
    ts: Number.isFinite(Number(raw.ts)) ? Number(raw.ts) : Date.now(),
  };
}

export function create_context_registry(initial_plugins = []) {
  const plugins = new Map();

  function register(plugin) {
    if (!plugin || typeof plugin.id !== 'string' || !plugin.id.trim()) {
      throw new Error('Context plugin requires a non-empty string id');
    }
    if (typeof plugin.match !== 'function') {
      throw new Error(`Context plugin "${plugin.id}" requires a match() fn`);
    }
    plugins.set(plugin.id, {
      priority: context_priorities[plugin.id] ?? 10,
      ...plugin,
    });
  }

  function unregister(id) {
    plugins.delete(id);
  }

  function list() {
    return [...plugins.values()].sort((a, b) => b.priority - a.priority);
  }

  function resolve(ctx, state = {}, enabled_map = null) {
    if (!ctx) return null;

    for (const plugin of list()) {
      if (enabled_map && enabled_map[plugin.id] === false) continue;

      let matched = false;
      try {
        matched = Boolean(plugin.match(ctx, state));
      } catch {
        matched = false;
      }
      if (!matched) continue;

      const pill =
        typeof plugin.build_pill === 'function'
          ? plugin.build_pill(ctx, state)
          : null;
      const panel =
        typeof plugin.build_panel === 'function'
          ? plugin.build_panel(ctx, state)
          : null;

      if (!pill && !panel) continue;

      return {
        id: plugin.id,
        priority: plugin.priority,
        pill,
        panel,
      };
    }

    return null;
  }

  for (const p of initial_plugins) {
    register(p);
  }

  return {
    register,
    unregister,
    list,
    resolve,
  };
}