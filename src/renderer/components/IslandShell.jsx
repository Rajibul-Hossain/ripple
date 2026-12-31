import { useCallback, useEffect, useRef, useState } from 'react';
import { tabs, window_cfg } from '../../shared/constants.js';
import { get_island_dims, use_app_store } from '../store/use_app_store.js';
import { use_swipe } from '../hooks/use_swipe.js';
import { resolve_pill_activity } from '../utils/pill_activity.js';
import CollapsedPill, { PrivacyDots } from './CollapsedPill.jsx';
import DropPortal from './DropPortal.jsx';
import TabCarousel from './TabCarousel.jsx';

function NotchEar({ side }) {
  return (
    <svg
      className={`island_notch_ear is_${side}`}
      width="11"
      height="10"
      viewBox="0 0 11 10"
      aria-hidden="true"
    >
      <path
        className="island_notch_ear_fill"
        d="M 0 0 H 11 V 10 H 10 A 10 10 0 0 0 0 0 Z"
        fill="currentColor"
      />
      <path
        className="island_notch_ear_stroke"
        d="M 0 0 A 10 10 0 0 1 10 10"
        fill="none"
        strokeWidth="2"
      />
    </svg>
  );
}

function is_form_control_focused() {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable
  );
}

export default function IslandShell({
  pill_left = '12:00',
  pill_right = '--°',
  standby_right = '--%',
  show_border = false,
  border_style,
  notch_mode = false,
  alert_node = null,
  context_overlay = null,
  media = null,
  timer = null,
  battery = null,
  pill_event = null,
  hw_hud = null,
  privacy = null,
  connectivity = null,
  audio_meter = null,
  ai_busy = false,
  web_view_active = false,
  drag_armed = false,
  dragging_out = false,
  shelf_count = 0,
  on_shelf_tab = false,
  on_shelf_drop = null,
  on_dragging_change = null,
  render_tab,
}) {
  const expanded = use_app_store((s) => s.expanded);
  const peeked = use_app_store((s) => s.peeked);
  const hidden = use_app_store((s) => s.hidden);
  const active_tab = use_app_store((s) => s.active_tab);
  const visible_tabs = use_app_store((s) => s.visible_tabs);
  const show_tab_dock = use_app_store((s) => s.show_tab_dock);
  const standby_mode = use_app_store((s) => s.standby_mode);
  const large_standby = use_app_store((s) => s.large_standby);
  const hide_inactive = use_app_store((s) => s.hide_inactive);

  const set_expanded = use_app_store((s) => s.set_expanded);
  const set_peeked = use_app_store((s) => s.set_peeked);
  const set_hidden = use_app_store((s) => s.set_hidden);
  const set_tab = use_app_store((s) => s.set_tab);
  const set_tab_by_id = use_app_store((s) => s.set_tab_by_id);
  const step_tab = use_app_store((s) => s.step_tab);

  const [dom_drag_over, set_dom_drag_over] = useState(false);
  const [blurring, set_blurring] = useState(false);

  const blur_timer = useRef(null);
  const leave_timer = useRef(null);
  const idle_timer = useRef(null);
  const resize_timer = useRef(null);
  const drag_depth = useRef(0);
  const last_win_h = useRef(window_cfg.canvas_h);
  const hovered_ref = useRef(false);
  const ai_busy_ref = useRef(ai_busy);
  const web_view_ref = useRef(web_view_active);
  const expanded_ref = useRef(expanded);

  const drop_portal_open =
    !dragging_out &&
    !(expanded && on_shelf_tab) &&
    (drag_armed || dom_drag_over);
  const context_overlay_open =
    Boolean(context_overlay?.node) && !expanded && !drop_portal_open;
  const is_shell_expanded =
    expanded || drop_portal_open || context_overlay_open;

  useEffect(() => {
    ai_busy_ref.current = ai_busy;
  }, [ai_busy]);

  useEffect(() => {
    web_view_ref.current = web_view_active;
  }, [web_view_active]);

  useEffect(() => {
    expanded_ref.current = expanded;
  }, [expanded]);

  useEffect(() => {
    if ((drop_portal_open || context_overlay_open) && web_view_active) {
      window.ripple?.sync_gemini_view?.({ visible: false });
      window.ripple?.vision_sync_lens?.({ visible: false });
    }
  }, [drop_portal_open, context_overlay_open, web_view_active]);

  useEffect(() => {
    if (
      !context_overlay_open &&
      !expanded &&
      !drop_portal_open &&
      !hovered_ref.current
    ) {
      window.ripple?.set_ignore_mouse(true);
    }
  }, [context_overlay_open, expanded, drop_portal_open]);

  const activity = resolve_pill_activity({
    alert_active: Boolean(alert_node),
    pill_event,
    hw_hud,
    ai_busy,
    timer,
    media,
    battery,
    peeked,
    standby_mode,
    large_standby,
  });

  const privacy_count = (privacy?.cam ? 1 : 0) + (privacy?.mic ? 1 : 0);
  const has_privacy_dot = privacy_count > 0;
  const privacy_extra_w =
    privacy_count === 2 ? 78 : privacy_count === 1 ? 42 : 0;

  const dims = drop_portal_open
    ? { width: 396, height: 144, radius: 26 }
    : context_overlay_open
      ? {
          width: context_overlay.width ?? 412,
          height: context_overlay.height ?? 148,
          radius: context_overlay.radius ?? 26,
        }
      : expanded
        ? get_island_dims({
            expanded: true,
            peeked: false,
            active_tab,
            standby_mode,
            large_standby,
            visible_tabs,
            show_tab_dock,
          })
        : {
            width: activity.width + privacy_extra_w,
            height: activity.height,
            radius: activity.radius,
          };

  const target_win_h =
    expanded && !drop_portal_open && dims.height > 300
      ? window_cfg.canvas_h_tall
      : window_cfg.canvas_h;

  useEffect(() => {
    clearTimeout(resize_timer.current);
    if (target_win_h === last_win_h.current) return undefined;

    if (target_win_h > last_win_h.current) {
      last_win_h.current = target_win_h;
      window.ripple?.set_window_height?.(target_win_h);
      return undefined;
    }

    resize_timer.current = setTimeout(() => {
      last_win_h.current = target_win_h;
      window.ripple?.set_window_height?.(target_win_h);
    }, 520);

    return () => clearTimeout(resize_timer.current);
  }, [target_win_h]);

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

  const handle_select_tab = useCallback(
    (index) => {
      if (index === active_tab) return;
      trigger_blur();
      set_tab(index);
    },
    [active_tab, set_tab, trigger_blur],
  );

  const handle_collapse = useCallback(() => {
    clearTimeout(leave_timer.current);
    set_dom_drag_over(false);
    drag_depth.current = 0;
    window.ripple?.sync_gemini_view?.({ visible: false });
    window.ripple?.vision_sync_lens?.({ visible: false });
    set_expanded(false);
    set_peeked(false);
    window.ripple?.set_ignore_mouse(true);
  }, [set_expanded, set_peeked]);

  useEffect(() => {
    const unsub = window.ripple?.on_shortcut_toggle?.(() => {
      clearTimeout(leave_timer.current);
      if (expanded_ref.current) {
        handle_collapse();
        return;
      }
      window.ripple?.set_ignore_mouse(false);
      window.ripple?.focus_window?.();
      trigger_blur();
      set_expanded(true);
    });
    return () => unsub?.();
  }, [handle_collapse, trigger_blur, set_expanded]);

  const { drag_x, dragging, bind } = use_swipe({
    enabled:
      expanded &&
      !drop_portal_open &&
      !context_overlay_open &&
      visible_tabs.length > 1,
    on_step: handle_step,
    on_escape: handle_collapse,
  });

  useEffect(() => {
    on_dragging_change?.(dragging);
  }, [dragging, on_dragging_change]);

  useEffect(() => {
    clearTimeout(idle_timer.current);
    if (
      !hide_inactive ||
      expanded ||
      drop_portal_open ||
      context_overlay_open ||
      peeked ||
      has_privacy_dot ||
      activity.wake
    ) {
      set_hidden(false);
      return;
    }

    idle_timer.current = setTimeout(() => {
      if (!hovered_ref.current) {
        set_hidden(true);
      }
    }, 4000);

    return () => clearTimeout(idle_timer.current);
  }, [
    hide_inactive,
    expanded,
    drop_portal_open,
    context_overlay_open,
    peeked,
    has_privacy_dot,
    activity.wake,
    set_hidden,
  ]);

  useEffect(() => {
    if (!expanded) return undefined;
    const unsub_win_blur = window.ripple?.on_window_blur?.(handle_collapse);
    if (web_view_active) {
      return () => unsub_win_blur?.();
    }
    window.addEventListener('blur', handle_collapse);
    return () => {
      window.removeEventListener('blur', handle_collapse);
      unsub_win_blur?.();
    };
  }, [expanded, web_view_active, handle_collapse]);

  useEffect(() => {
    return () => {
      clearTimeout(blur_timer.current);
      clearTimeout(leave_timer.current);
      clearTimeout(idle_timer.current);
      clearTimeout(resize_timer.current);
    };
  }, []);

  const on_mouse_enter = () => {
    hovered_ref.current = true;
    clearTimeout(leave_timer.current);
    clearTimeout(idle_timer.current);
    window.ripple?.set_ignore_mouse(false);
    if (!expanded && !drop_portal_open && !context_overlay_open) {
      set_peeked(true);
    }
  };

  const schedule_leave_collapse = useCallback(
    (delay) => {
      clearTimeout(leave_timer.current);
      leave_timer.current = setTimeout(() => {
        if (
          hovered_ref.current ||
          is_form_control_focused() ||
          ai_busy_ref.current ||
          web_view_ref.current
        ) {
          return;
        }
        set_expanded(false);
        set_peeked(false);
        window.ripple?.set_ignore_mouse(true);
      }, delay);
    },
    [set_expanded, set_peeked],
  );

  const on_mouse_leave = () => {
    hovered_ref.current = false;
    if (context_overlay_open) {
      clearTimeout(leave_timer.current);
      window.ripple?.set_ignore_mouse(true);
      return;
    }
    if (
      dragging ||
      drop_portal_open ||
      is_form_control_focused() ||
      ai_busy_ref.current ||
      web_view_ref.current
    ) {
      return;
    }
    schedule_leave_collapse(expanded ? 220 : 120);
  };

  const on_blur_capture = () => {
    if (
      !expanded ||
      hovered_ref.current ||
      ai_busy_ref.current ||
      web_view_ref.current
    ) {
      return;
    }
    schedule_leave_collapse(180);
  };

  const on_box_click = () => {
    if (expanded || drop_portal_open || context_overlay_open) return;
    clearTimeout(leave_timer.current);
    if (
      activity.mode === 'toast' &&
      activity.payload?.kind === 'update_ready'
    ) {
      window.ripple?.install_update?.();
      return;
    }
    if (activity.target_tab !== null) {
      const target_id = tabs[activity.target_tab]?.id;
      if (target_id) set_tab_by_id(target_id);
    }
    trigger_blur();
    set_expanded(true);
  };

  const on_change_capture = (e) => {
    if (e.target?.tagName === 'SELECT') {
      e.target.blur();
    }
  };

  const on_box_drag_enter = (e) => {
    if (dragging_out || (expanded && on_shelf_tab)) return;
    e.preventDefault();
    drag_depth.current += 1;
    set_dom_drag_over(true);
  };

  const on_box_drag_over = (e) => {
    if (dragging_out || (expanded && on_shelf_tab)) return;
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const on_box_drag_leave = () => {
    if (dragging_out || (expanded && on_shelf_tab)) return;
    drag_depth.current = Math.max(0, drag_depth.current - 1);
    if (drag_depth.current === 0) {
      set_dom_drag_over(false);
    }
  };

  const handle_portal_drop = async (data_transfer) => {
    drag_depth.current = 0;
    set_dom_drag_over(false);
    window.ripple?.set_ignore_mouse(false);
    await on_shelf_drop?.(data_transfer);
  };

  const on_box_drop = (e) => {
    if (dragging_out || (expanded && on_shelf_tab)) return;
    e.preventDefault();
    handle_portal_drop(e.dataTransfer);
  };

  const is_hidden =
    hidden &&
    !expanded &&
    !drop_portal_open &&
    !context_overlay_open &&
    !peeked &&
    !has_privacy_dot &&
    !activity.wake;
  const glow_cls =
    !expanded && !drop_portal_open && !context_overlay_open
      ? activity.glow === 'green_full'
        ? 'has_glow_full'
        : activity.glow === 'green_loop'
          ? 'has_glow_loop'
          : activity.glow === 'amber_loop'
            ? 'has_glow_amber'
            : ''
      : '';

  const active_border =
    border_style !== undefined ? border_style : show_border ? 'solid' : 'off';

  const notch_clip_border =
    notch_mode && (active_border === 'orbit' || active_border === 'rainbow');

  let notch_rim_kind = '';
  if (notch_mode) {
    if (active_border === 'solid' || active_border === 'pulse') {
      notch_rim_kind = active_border;
    } else if (active_border === 'off' && glow_cls === 'has_glow_full') {
      notch_rim_kind = 'glow_full';
    } else if (active_border === 'off' && glow_cls === 'has_glow_loop') {
      notch_rim_kind = 'glow_loop';
    } else if (active_border === 'off' && glow_cls === 'has_glow_amber') {
      notch_rim_kind = 'glow_amber';
    } else if (active_border === 'off' && show_border) {
      notch_rim_kind = 'subtle';
    }
  }

  const box_classes = [
    'island_box',
    is_shell_expanded ? 'is_expanded' : 'is_collapsed',
    notch_mode ? 'is_notch' : '',
    !notch_mode && show_border && active_border === 'off' ? 'has_border' : '',
    !is_shell_expanded && privacy_count > 0
      ? `has_privacy_${privacy_count}`
      : '',
    glow_cls,
    dragging ? 'is_dragging' : '',
    is_hidden ? 'is_hidden' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const hover_classes = [
    'island_hover_zone',
    notch_mode ? 'is_notch' : '',
    notch_mode && glow_cls === 'has_glow_loop' ? 'is_glow_loop' : '',
    notch_mode && glow_cls === 'has_glow_full' ? 'is_glow_full' : '',
    notch_mode && glow_cls === 'has_glow_amber' ? 'is_glow_amber' : '',
    notch_mode && notch_rim_kind ? `rim_${notch_rim_kind}` : '',
    is_hidden ? 'is_wake_zone' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const box_radius = notch_mode
    ? `0 0 ${dims.radius}px ${dims.radius}px`
    : dims.radius;

  return (
    <div className={`island_stage${notch_mode ? ' is_notch' : ''}`}>
      <div
        className={hover_classes}
        onMouseEnter={on_mouse_enter}
        onMouseLeave={on_mouse_leave}
      >
        {notch_mode && <NotchEar side="left" />}

        <div
          className={box_classes}
          style={{
            width: dims.width,
            height: dims.height,
            borderRadius: box_radius,
          }}
          onClick={on_box_click}
          onChangeCapture={on_change_capture}
          onBlurCapture={on_blur_capture}
          onDragEnter={on_box_drag_enter}
          onDragOver={on_box_drag_over}
          onDragLeave={on_box_drag_leave}
          onDrop={on_box_drop}
          {...bind}
        >
          {notch_mode ? (
            notch_clip_border ? (
              <span className="island_notch_border_clip" aria-hidden="true">
                <span className={`island_anim_border is_${active_border}`} />
              </span>
            ) : (
              notch_rim_kind && (
                <span
                  className={`island_notch_rim is_${notch_rim_kind}`}
                  aria-hidden="true"
                />
              )
            )
          ) : (
            active_border !== 'off' && (
              <span
                className={`island_anim_border is_${active_border}`}
                aria-hidden="true"
              />
            )
          )}

          {drop_portal_open ? (
            <DropPortal item_count={shelf_count} on_drop={handle_portal_drop} />
          ) : context_overlay_open ? (
            context_overlay.node
          ) : expanded ? (
            <TabCarousel
              visible_tabs={visible_tabs}
              active_tab={active_tab}
              drag_x={drag_x}
              dragging={dragging}
              blurring={blurring}
              show_dock={show_tab_dock}
              on_select_tab={handle_select_tab}
              on_step_tab={handle_step}
              render_tab={render_tab}
            />
          ) : (
            <>
              <CollapsedPill
                activity={activity}
                pill_left={pill_left}
                pill_right={pill_right}
                standby_right={standby_right}
                is_large={standby_mode && large_standby}
                alert_node={alert_node}
                audio_meter={audio_meter}
                connectivity={connectivity}
              />
              <PrivacyDots privacy={privacy} />
            </>
          )}
        </div>

        {notch_mode && <NotchEar side="right" />}
      </div>
    </div>
  );
}
