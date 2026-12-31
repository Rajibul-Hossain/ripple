import { useEffect, useMemo, useRef, useState } from 'react';
import {
  create_context_registry,
  normalize_os_context,
} from '../context/context_registry.js';

const max_recent_windows = 8;

function update_recent_windows(list, next_ctx) {
  if (!next_ctx?.hwnd || !next_ctx?.proc || next_ctx.is_file_dialog) {
    return list;
  }
  const filtered = list.filter((w) => w.hwnd !== next_ctx.hwnd);
  return [
    {
      hwnd: next_ctx.hwnd,
      pid: next_ctx.pid,
      proc: next_ctx.proc,
      title: next_ctx.title,
      ts: next_ctx.ts,
    },
    ...filtered,
  ].slice(0, max_recent_windows);
}

export function use_context({
  plugins = [],
  plugin_state = {},
  enabled_map = null,
} = {}) {
  const [os_context, set_os_context] = useState(() => normalize_os_context());
  const [recent_windows, set_recent_windows] = useState([]);
  const pair_scores_ref = useRef(new Map());
  const prev_hwnd_ref = useRef(0);

  const registry = useMemo(() => create_context_registry(plugins), [plugins]);

  useEffect(() => {
    let cancelled = false;

    const apply_context = (raw) => {
      if (cancelled || !raw || typeof raw !== 'object') return;
      const next = normalize_os_context(raw);
      set_os_context(next);

      if (next.hwnd && !next.is_file_dialog) {
        const prev_hwnd = prev_hwnd_ref.current;
        if (prev_hwnd && prev_hwnd !== next.hwnd) {
          const edge = `${prev_hwnd}->${next.hwnd}`;
          const rev = `${next.hwnd}->${prev_hwnd}`;
          const scores = pair_scores_ref.current;
          scores.set(edge, (scores.get(edge) ?? 0) + 1);
          scores.set(rev, (scores.get(rev) ?? 0) + 1);
        }
        prev_hwnd_ref.current = next.hwnd;
        set_recent_windows((prev) => update_recent_windows(prev, next));
      }
    };

    const unsub = window.ripple?.on_os_context?.(apply_context);

    window.ripple
      ?.get_os_context?.()
      .then((cached) => {
        if (cached) apply_context(cached);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  const resolved_plugin_state = useMemo(
    () => ({
      ...plugin_state,
      recent_windows,
      pair_scores: pair_scores_ref.current,
    }),
    [plugin_state, recent_windows],
  );

  const active_context = useMemo(
    () => registry.resolve(os_context, resolved_plugin_state, enabled_map),
    [registry, os_context, resolved_plugin_state, enabled_map],
  );

  return {
    os_context,
    active_context,
    recent_windows,
  };
}
