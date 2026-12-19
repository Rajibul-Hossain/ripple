import { useCallback, useEffect, useRef, useState } from 'react';
import { ingest_data_transfer } from '../utils/drop_extract.js';

export function use_shelf() {
  const [items, set_items] = useState([]);
  const [drag_armed, set_drag_armed] = useState(false);
  const [dragging_out, set_dragging_out] = useState(false);
  const [status_note, set_status_note] = useState('');

  const note_timer = useRef(null);
  const drag_out_timer = useRef(null);

  const flash_note = useCallback((text) => {
    clearTimeout(note_timer.current);
    set_status_note(text);
    if (!text) return;
    note_timer.current = setTimeout(() => set_status_note(''), 2400);
  }, []);

  useEffect(() => {
    let active = true;

    window.ripple?.get_shelf?.().then((list) => {
      if (active && Array.isArray(list)) set_items(list);
    });

    const unsub_shelf = window.ripple?.on_shelf_update?.((list) => {
      if (active && Array.isArray(list)) set_items(list);
    });

    const unsub_drag = window.ripple?.on_drag_arm?.((armed) => {
      if (active) set_drag_armed(Boolean(armed));
    });

    return () => {
      active = false;
      clearTimeout(note_timer.current);
      clearTimeout(drag_out_timer.current);
      unsub_shelf?.();
      unsub_drag?.();
    };
  }, []);

  const handle_drop = useCallback(
    async (data_transfer) => {
      const res = await ingest_data_transfer(data_transfer, window.ripple);
      if (!res.ok) {
        flash_note(res.error || 'Could not stage dropped item');
        return res;
      }
      flash_note(res.count === 1 ? 'Held on shelf' : `Held ${res.count} items`);
      return res;
    },
    [flash_note],
  );

  const remove_item = useCallback(async (id) => {
    const list = await window.ripple?.remove_shelf_item?.(id);
    if (Array.isArray(list)) set_items(list);
  }, []);

  const clear_items = useCallback(async () => {
    const list = await window.ripple?.clear_shelf?.();
    if (Array.isArray(list)) set_items(list);
  }, []);

  const reveal_item = useCallback((id) => {
    window.ripple?.reveal_shelf_item?.(id);
  }, []);

  const copy_text = useCallback(
    async (text, label = 'Copied') => {
      if (!text) return;
      await window.ripple?.copy_clipboard?.(text);
      flash_note(label);
    },
    [flash_note],
  );

  const mark_drag_out_start = useCallback(() => {
    set_dragging_out(true);
    clearTimeout(drag_out_timer.current);
    drag_out_timer.current = setTimeout(() => {
      set_dragging_out(false);
    }, 600);
  }, []);

  return {
    items,
    drag_armed,
    dragging_out,
    status_note,
    handle_drop,
    remove_item,
    clear_items,
    reveal_item,
    copy_text,
    mark_drag_out_start,
  };
}
