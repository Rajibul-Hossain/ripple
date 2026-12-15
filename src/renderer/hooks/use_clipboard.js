import { useCallback, useEffect, useRef, useState } from 'react';

export function normalize_clip_items(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item) =>
        item && typeof item.id === 'string' && typeof item.text === 'string',
    )
    .map((item) => ({
      id: item.id,
      text: item.text,
      preview:
        typeof item.preview === 'string' ? item.preview : item.text.trim(),
      copied_at: Number.isFinite(item.copied_at) ? item.copied_at : 0,
    }));
}

export function format_clip_age(copied_at, now = Date.now()) {
  if (!Number.isFinite(copied_at) || copied_at <= 0) return '';
  const diff_sec = Math.max(0, Math.floor((now - copied_at) / 1000));
  if (diff_sec < 10) return 'now';
  if (diff_sec < 60) return `${diff_sec}s`;
  const diff_min = Math.floor(diff_sec / 60);
  if (diff_min < 60) return `${diff_min}m`;
  const diff_hr = Math.floor(diff_min / 60);
  if (diff_hr < 24) return `${diff_hr}h`;
  return `${Math.floor(diff_hr / 24)}d`;
}

export async function fetch_clipboard_safe(api) {
  if (!api?.get_clipboard) return [];
  try {
    return normalize_clip_items(await api.get_clipboard());
  } catch {
    return [];
  }
}

export async function mutate_clipboard_safe(fn) {
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn();
    return Array.isArray(res) ? normalize_clip_items(res) : null;
  } catch {
    return null;
  }
}

export function use_clipboard({ on_external_copy = null } = {}) {
  const [items, set_items] = useState([]);
  const [busy, set_busy] = useState(false);
  const on_copy_ref = useRef(on_external_copy);

  useEffect(() => {
    on_copy_ref.current = on_external_copy;
  }, [on_external_copy]);

  useEffect(() => {
    let active = true;

    fetch_clipboard_safe(window.ripple).then((list) => {
      if (active) set_items(list);
    });

    const unsub = window.ripple?.on_clipboard_update?.((payload) => {
      if (!active || !payload || typeof payload !== 'object') return;
      if (Array.isArray(payload.items)) {
        set_items(normalize_clip_items(payload.items));
      }
      if (payload.notify && payload.latest) {
        on_copy_ref.current?.(payload.latest);
      }
    });

    return () => {
      active = false;
      unsub?.();
    };
  }, []);

  const copy_item = useCallback(async (text) => {
    set_busy(true);
    const next = await mutate_clipboard_safe(() =>
      window.ripple?.copy_clipboard(text),
    );
    if (next) set_items(next);
    set_busy(false);
    return Boolean(next);
  }, []);

  const remove_item = useCallback(async (id) => {
    set_busy(true);
    const next = await mutate_clipboard_safe(() =>
      window.ripple?.remove_clipboard(id),
    );
    if (next) set_items(next);
    set_busy(false);
    return Boolean(next);
  }, []);

  const clear_all = useCallback(async () => {
    set_busy(true);
    const next = await mutate_clipboard_safe(() =>
      window.ripple?.clear_clipboard(),
    );
    if (next) set_items(next);
    set_busy(false);
    return Boolean(next);
  }, []);

  return {
    items,
    busy,
    copy_item,
    remove_item,
    clear_all,
  };
}
