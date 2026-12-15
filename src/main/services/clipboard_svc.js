const default_poll_ms = 800;
const default_max_items = 25;
const max_text_len = 4000;

export function make_clip_preview(text, max_len = 80) {
  if (typeof text !== 'string') return '';
  const single = text.replace(/\s+/g, ' ').trim();
  if (single.length <= max_len) return single;
  return `${single.slice(0, max_len - 1)}…`;
}

export function create_clipboard_svc({
  clipboard_api,
  on_change = null,
  poll_ms = default_poll_ms,
  max_items = default_max_items,
  now_fn = Date.now,
} = {}) {
  let items = [];
  let last_text = '';
  let timer = null;
  let seq = 0;

  function read_os_text() {
    if (typeof clipboard_api?.readText !== 'function') return '';
    try {
      const raw = clipboard_api.readText();
      return typeof raw === 'string' ? raw.slice(0, max_text_len) : '';
    } catch {
      return '';
    }
  }

  function get_history() {
    return items.map((entry) => ({ ...entry }));
  }

  function upsert_entry(text) {
    const existing_idx = items.findIndex((entry) => entry.text === text);
    const entry = {
      id:
        existing_idx >= 0
          ? items[existing_idx].id
          : `clip_${now_fn()}_${++seq}`,
      text,
      preview: make_clip_preview(text),
      copied_at: now_fn(),
    };

    if (existing_idx >= 0) {
      items.splice(existing_idx, 1);
    }

    items.unshift(entry);
    if (items.length > max_items) {
      items = items.slice(0, max_items);
    }

    return { ...entry };
  }

  function poll_once({ notify = true } = {}) {
    const cur = read_os_text();
    if (!cur.trim() || cur === last_text) return null;

    last_text = cur;
    const latest = upsert_entry(cur);
    on_change?.({ items: get_history(), latest, notify });
    return latest;
  }

  function start() {
    if (timer) return;
    poll_once({ notify: false });
    timer = setInterval(() => poll_once({ notify: true }), poll_ms);
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
  }

  function copy_item(raw_text) {
    if (typeof raw_text !== 'string') return get_history();
    const text = raw_text.slice(0, max_text_len);
    if (!text.trim()) return get_history();

    last_text = text;
    try {
      clipboard_api?.writeText?.(text);
    } catch {
      // Clipboard write unavailable
    }

    const latest = upsert_entry(text);
    on_change?.({ items: get_history(), latest, notify: false });
    return get_history();
  }

  function remove_item(id) {
    if (typeof id !== 'string') return get_history();
    items = items.filter((entry) => entry.id !== id);
    on_change?.({ items: get_history(), latest: null, notify: false });
    return get_history();
  }

  function clear() {
    items = [];
    const cur = read_os_text();
    if (cur) last_text = cur;
    on_change?.({ items: [], latest: null, notify: false });
    return [];
  }

  return {
    start,
    stop,
    poll_once,
    get_history,
    copy_item,
    remove_item,
    clear,
  };
}
