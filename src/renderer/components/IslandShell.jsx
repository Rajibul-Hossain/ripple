import { useCallback, useEffect, useRef, useState } from 'react';
import { get_island_dims, use_app_store } from '../store/use_app_store.js';
import { use_swipe } from '../hooks/use_swipe.js';
import TabCarousel from './TabCarousel.jsx';

export default function IslandShell({
  pill_left = '12:00',
  pill_right = '--°',
  standby_right = '--%',
  show_border = false,
  alert_node = null,
  render_tab,
}) {
  const expanded = use_app_store((s) => s.expanded);
  const peeked = use_app_store((s) => s.peeked);
  const hidden = use_app_store((s) => s.hidden);
  const active_tab = use_app_store((s) => s.active_tab);
  const standby_mode = use_app_store((s) => s.standby_mode);
  const large_standby = use_app_store((s) => s.large_standby);
  const hide_inactive = use_app_store((s) => s.hide_inactive);

  const set_expanded = use_app_store((s) => s.set_expanded);
  const set_peeked = use_app_store((s) => s.set_peeked);
  const set_hidden = use_app_store((s) => s.set_hidden);
  const step_tab = use_app_store((s) => s.step_tab);

  const [blurring, set_blurring] = useState(false);
  const blur_timer = useRef(null);
  const leave_timer = useRef(null);
  const idle_timer = useRef(null);
  const hovered_ref = useRef(false);

  const trigger_blur = useCallback(() => {
    set_blurring(true);
    clearTimeout(blur_timer.current);
    blur_timer.current = setTimeout(() => set_blurring(false), 160);
  }, []);

  const handle_step = useCallback(
    (delta) => {
      trigger_blur();
      step_tab(delta);
    },
    [step_tab, trigger_blur],
  );

  const handle_collapse = useCallback(() => {
    clearTimeout(leave_timer.current);
    set_expanded(false);
    set_peeked(false);
    window.ripple?.set_ignore_mouse(true);
  }, [set_expanded, set_peeked]);

  const { drag_x, dragging, bind } = use_swipe({
    enabled: expanded,
    on_step: handle_step,
    on_escape: handle_collapse,
  });

  useEffect(() => {
    clearTimeout(idle_timer.current);
    if (!hide_inactive || expanded || peeked || alert_node) {
      set_hidden(false);
      return;
    }

    idle_timer.current = setTimeout(() => {
      if (!hovered_ref.current) {
        set_hidden(true);
      }
    }, 4000);

    return () => clearTimeout(idle_timer.current);
  }, [hide_inactive, expanded, peeked, alert_node, set_hidden]);

  useEffect(() => {
    if (!expanded) return;
    window.addEventListener('blur', handle_collapse);
    return () => window.removeEventListener('blur', handle_collapse);
  }, [expanded, handle_collapse]);

  useEffect(() => {
    return () => {
      clearTimeout(blur_timer.current);
      clearTimeout(leave_timer.current);
      clearTimeout(idle_timer.current);
    };
  }, []);

  const on_mouse_enter = () => {
    hovered_ref.current = true;
    clearTimeout(leave_timer.current);
    clearTimeout(idle_timer.current);
    window.ripple?.set_ignore_mouse(false);
    if (!expanded) {
      set_peeked(true);
    }
  };

  const on_mouse_leave = () => {
    hovered_ref.current = false;
    if (dragging || document.activeElement?.tagName === 'SELECT') return;

    clearTimeout(leave_timer.current);
    const delay = expanded ? 220 : 120;

    leave_timer.current = setTimeout(() => {
      if (hovered_ref.current) return;
      set_expanded(false);
      set_peeked(false);
      window.ripple?.set_ignore_mouse(true);
    }, delay);
  };

  const on_box_click = () => {
    if (expanded) return;
    clearTimeout(leave_timer.current);
    trigger_blur();
    set_expanded(true);
  };

  const on_change_capture = (e) => {
    if (e.target?.tagName === 'SELECT') {
      e.target.blur();
    }
  };

  const dims = get_island_dims({
    expanded,
    peeked,
    active_tab,
    standby_mode,
    large_standby,
  });

  const show_alert_pill = !expanded && Boolean(alert_node);
  const box_width = show_alert_pill ? Math.max(dims.width, 288) : dims.width;
  const show_pill_info = !expanded && (peeked || standby_mode);
  const right_text = peeked ? pill_right : standby_right;
  const is_hidden = hidden && !expanded && !peeked && !show_alert_pill;

  const box_classes = [
    'island_box',
    expanded ? 'is_expanded' : 'is_collapsed',
    show_border ? 'has_border' : '',
    dragging ? 'is_dragging' : '',
    is_hidden ? 'is_hidden' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="island_stage">
      <div
        className={`island_hover_zone${is_hidden ? ' is_wake_zone' : ''}`}
        onMouseEnter={on_mouse_enter}
        onMouseLeave={on_mouse_leave}
      >
        <div
          className={box_classes}
          style={{
            width: box_width,
            height: dims.height,
            borderRadius: dims.radius,
          }}
          onClick={on_box_click}
          onChangeCapture={on_change_capture}
          {...bind}
        >
          {expanded ? (
            <TabCarousel
              active_tab={active_tab}
              drag_x={drag_x}
              dragging={dragging}
              blurring={blurring}
              render_tab={render_tab}
            />
          ) : (
            <>
              <div
                className={`island_pill_content${standby_mode && large_standby ? ' is_large' : ''}${show_pill_info ? ' is_visible' : ''}`}
              >
                <span>{pill_left}</span>
                <span>{right_text}</span>
              </div>
              {show_alert_pill && alert_node}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
