import { useCallback, useEffect, useRef, useState } from 'react';
import { ingest_data_transfer } from '../utils/drop_extract.js';

const MIN_DRAG_DISTANCE_PX = 8;
const DRAG_DATA_TYPES = new Set([
  'Files',
  'text/uri-list',
  'text/plain',
  'text/html',
]);

export function has_draggable_payload(data_transfer) {
  if (!data_transfer) return false;
  if (data_transfer.files && data_transfer.files.length > 0) return true;
  if (data_transfer.items && data_transfer.items.length > 0) {
    for (let i = 0; i < data_transfer.items.length; i += 1) {
      const item = data_transfer.items[i];
      if (item && (item.kind === 'file' || item.kind === 'string')) {
        return true;
      }
    }
  }
  const types = Array.from(data_transfer.types || []);
  return types.some((t) => DRAG_DATA_TYPES.has(t));
}

export function use_shelf() {
  const [items, set_items] = useState([]);
  const [drag_armed, set_drag_armed] = useState(false);
  const [dragging_out, set_dragging_out] = useState(false);
  const [status_note, set_status_note] = useState('');

  const note_timer = useRef(null);
  const drag_out_timer = useRef(null);
  const pointer_down_ref = useRef(null);
  const moved_past_threshold_ref = useRef(false);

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
      if (!active) return;
      if (!armed) {
        set_drag_armed(false);
        return;
      }
      if (moved_past_threshold_ref.current) {
        set_drag_armed(true);
      }
    });

    const on_pointer_down = (e) => {
      if (e.button !== 0) return;
      pointer_down_ref.current = { x: e.clientX, y: e.clientY };
      moved_past_threshold_ref.current = false;
    };

    const on_pointer_move = (e) => {
      const start = pointer_down_ref.current;
      if (!start || moved_past_threshold_ref.current) return;
      if (
        Math.hypot(e.clientX - start.x, e.clientY - start.y) >=
        MIN_DRAG_DISTANCE_PX
      ) {
        moved_past_threshold_ref.current = true;
      }
    };

    const on_pointer_up = () => {
      pointer_down_ref.current = null;
      moved_past_threshold_ref.current = false;
      if (active) set_drag_armed(false);
    };

    window.addEventListener('pointerdown', on_pointer_down, { passive: true });
    window.addEventListener('pointermove', on_pointer_move, { passive: true });
    window.addEventListener('pointerup', on_pointer_up, { passive: true });
    window.addEventListener('blur', on_pointer_up, { passive: true });

    return () => {
      active = false;
      clearTimeout(note_timer.current);
      clearTimeout(drag_out_timer.current);
      unsub_shelf?.();
      unsub_drag?.();
      window.removeEventListener('pointerdown', on_pointer_down);
      window.removeEventListener('pointermove', on_pointer_move);
      window.removeEventListener('pointerup', on_pointer_up);
      window.removeEventListener('blur', on_pointer_up);
    };
  }, []);

  const handle_drop = useCallback(
    async (data_transfer) => {
      if (!has_draggable_payload(data_transfer)) {
        return { ok: false, error: 'No file or text to stage' };
      }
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
