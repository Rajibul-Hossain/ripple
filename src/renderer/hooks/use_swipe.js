import { useCallback, useEffect, useRef, useState } from 'react';

const interactive_tags = new Set([
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'BUTTON',
  'A',
  'LABEL',
  'OPTION',
]);

export function is_interactive_node(node) {
  let cur = node;
  while (cur && cur.nodeType === 1) {
    if (interactive_tags.has(cur.tagName)) return true;
    if (cur.getAttribute?.('data-no-swipe') === 'true') return true;
    if (cur.isContentEditable) return true;
    cur = cur.parentElement;
  }
  return false;
}

export function should_lock_horizontal(dx, dy, deadzone = 8) {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  return ax >= deadzone && ax > ay * 1.15;
}

export function calc_swipe_delta(dx, elapsed_ms, threshold = 50) {
  if (Math.abs(dx) >= threshold) {
    return dx < 0 ? 1 : -1;
  }
  const velocity = elapsed_ms > 0 ? Math.abs(dx) / elapsed_ms : 0;
  if (Math.abs(dx) >= 24 && velocity >= 0.45) {
    return dx < 0 ? 1 : -1;
  }
  return 0;
}

export function use_swipe({ enabled, on_step, on_escape }) {
  const [drag_x, set_drag_x] = useState(0);
  const [dragging, set_dragging] = useState(false);

  const gesture = useRef({
    active: false,
    locked: false,
    pointer_id: null,
    start_x: 0,
    start_y: 0,
    start_t: 0,
    dx: 0,
  });

  const last_wheel_t = useRef(0);

  useEffect(() => {
    if (!enabled) {
      gesture.current.active = false;
      gesture.current.locked = false;
      gesture.current.dx = 0;
      set_dragging(false);
      set_drag_x(0);
      return;
    }

    const on_keydown = (e) => {
      if (e.key === 'Escape') {
        on_escape?.();
        return;
      }
      if (is_interactive_node(document.activeElement)) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        on_step(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        on_step(1);
      }
    };

    window.addEventListener('keydown', on_keydown);
    return () => window.removeEventListener('keydown', on_keydown);
  }, [enabled, on_step, on_escape]);

  const on_pointer_down = useCallback(
    (e) => {
      if (!enabled || e.button !== 0) return;
      if (is_interactive_node(e.target)) return;

      gesture.current = {
        active: true,
        locked: false,
        pointer_id: e.pointerId,
        start_x: e.clientX,
        start_y: e.clientY,
        start_t: performance.now(),
        dx: 0,
      };
    },
    [enabled],
  );

  const on_pointer_move = useCallback((e) => {
    const g = gesture.current;
    if (!g.active || e.pointerId !== g.pointer_id) return;

    const dx = e.clientX - g.start_x;
    const dy = e.clientY - g.start_y;

    if (!g.locked) {
      if (Math.abs(dy) >= 10 && Math.abs(dy) > Math.abs(dx)) {
        g.active = false;
        return;
      }
      if (!should_lock_horizontal(dx, dy)) return;
      g.locked = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      set_dragging(true);
    }

    g.dx = dx;
    set_drag_x(dx);
  }, []);

  const finish_drag = useCallback(
    (e) => {
      const g = gesture.current;
      if (!g.active || e.pointerId !== g.pointer_id) return;

      const was_locked = g.locked;
      const dx = g.dx;
      const elapsed = performance.now() - g.start_t;

      g.active = false;
      g.locked = false;
      g.dx = 0;

      if (was_locked) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
        set_dragging(false);
        set_drag_x(0);
        const delta = calc_swipe_delta(dx, elapsed);
        if (delta !== 0) on_step(delta);
      }
    },
    [on_step],
  );

  const on_wheel = useCallback(
    (e) => {
      if (!enabled) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      if (Math.abs(e.deltaX) < 24) return;

      const now = performance.now();
      if (now - last_wheel_t.current < 320) return;
      last_wheel_t.current = now;

      on_step(e.deltaX > 0 ? 1 : -1);
    },
    [enabled, on_step],
  );

  return {
    drag_x,
    dragging,
    bind: {
      onPointerDown: on_pointer_down,
      onPointerMove: on_pointer_move,
      onPointerUp: finish_drag,
      onPointerCancel: finish_drag,
      onWheel: on_wheel,
    },
  };
}
