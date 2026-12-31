import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import IslandShell from './components/IslandShell.jsx';
import BatteryAlert from './components/BatteryAlert.jsx';
import VisionDrawer from './components/VisionDrawer.jsx';
import WarpBar from './components/WarpBar.jsx';
import WhatsNewModal from './components/WhatsNewModal.jsx';
import MediaTab from './tabs/MediaTab.jsx';
import DashboardTab from './tabs/DashboardTab.jsx';
import TimerTab from './tabs/TimerTab.jsx';
import LaunchersTab from './tabs/LaunchersTab.jsx';
import SearchTab from './tabs/SearchTab.jsx';
import AITab from './tabs/AITab.jsx';
import ClipboardTab from './tabs/ClipboardTab.jsx';
import TasksTab from './tabs/TasksTab.jsx';
import ShelfTab from './tabs/ShelfTab.jsx';
import SettingsTab from './tabs/SettingsTab.jsx';
import { file_dialog_plugin } from './context/file_dialog_plugin.js';
import {
  get_release_note,
  should_show_whats_new,
} from '../shared/changelog.js';
import { use_app_store } from './store/use_app_store.js';
import { use_settings_store } from './store/use_settings_store.js';
import {
  get_timer_pill_state,
  use_timer_store,
} from './store/use_timer_store.js';
import { use_clock } from './hooks/use_clock.js';
import { format_temp_badge, use_weather } from './hooks/use_weather.js';
import { use_battery } from './hooks/use_battery.js';
import { use_media } from './hooks/use_media.js';
import { use_hardware } from './hooks/use_hardware.js';
import { use_context } from './hooks/use_context.js';
import { use_clipboard } from './hooks/use_clipboard.js';
import { use_tasks } from './hooks/use_tasks.js';
import { use_shelf } from './hooks/use_shelf.js';
import { apply_theme_to_root } from './utils/theme_utils.js';
import { play_timer_chime } from './utils/timer_sound.js';

const context_plugins = Object.freeze([file_dialog_plugin]);
const empty_dialog_targets = Object.freeze({ folders: [], recent_files: [] });

export default function App() {
  const expanded = use_app_store((s) => s.expanded);
  const active_tab = use_app_store((s) => s.active_tab);
  const visible_tabs = use_app_store((s) => s.visible_tabs);
  const set_expanded = use_app_store((s) => s.set_expanded);
  const set_peeked = use_app_store((s) => s.set_peeked);
  const set_tab_by_id = use_app_store((s) => s.set_tab_by_id);

  const safe_tab_idx =
    visible_tabs.length > 0
      ? Math.min(Math.max(0, active_tab), visible_tabs.length - 1)
      : 0;
  const active_tab_id = visible_tabs[safe_tab_idx]?.id ?? '';

  const settings = use_settings_store((s) => s.settings);
  const loaded = use_settings_store((s) => s.loaded);
  const load_settings = use_settings_store((s) => s.load_settings);

  const timer_mode = use_timer_store((s) => s.mode);
  const timer_running = use_timer_store((s) => s.running);
  const timer_finished = use_timer_store((s) => s.finished);
  const timer_duration_ms = use_timer_store((s) => s.timer_duration_ms);
  const timer_remaining_ms = use_timer_store((s) => s.timer_remaining_ms);
  const pomo_phase = use_timer_store((s) => s.pomo_phase);
  const pomo_cycle = use_timer_store((s) => s.pomo_cycle);
  const pomo_remaining_ms = use_timer_store((s) => s.pomo_remaining_ms);
  const sw_elapsed_ms = use_timer_store((s) => s.sw_elapsed_ms);

  const [pill_toast, set_pill_toast] = useState(null);
  const [active_hw_hud, set_active_hw_hud] = useState(null);
  const [carousel_dragging, set_carousel_dragging] = useState(false);
  const [vision_result, set_vision_result] = useState(null);
  const [dialog_targets, set_dialog_targets] = useState(empty_dialog_targets);
  const [dialog_loading, set_dialog_loading] = useState(false);
  const [dismissed_dialog_hwnd, set_dismissed_dialog_hwnd] = useState(0);
  const [warping_dialog, set_warping_dialog] = useState(false);
  const [warp_status, set_warp_status] = useState(null);
  const [whats_new_note, set_whats_new_note] = useState(null);

  const toast_timer = useRef(null);
  const hw_hud_timer = useRef(null);
  const warp_status_timer = useRef(null);
  const last_track_ref = useRef(null);
  const notified_update_ref = useRef('');
  const last_vision_ts_ref = useRef(0);

  useEffect(() => {
    load_settings();
  }, [load_settings]);

  useEffect(() => {
    apply_theme_to_root(settings);
  }, [settings]);

  useEffect(() => {
    let active = true;
    const check_post_update_notes = async () => {
      try {
        const ver = (await window.ripple?.get_app_version?.()) || '2.0.0';
        const seen_state = await window.ripple?.get_changelog_state?.();
        if (!active) return;
        if (
          should_show_whats_new({
            current_version: ver,
            last_seen_version: seen_state?.last_seen_version || '',
          })
        ) {
          set_whats_new_note(get_release_note(ver));
          window.ripple?.set_ignore_mouse?.(false);
          set_expanded(true);
        }
      } catch {
        // Ignore changelog read errors on startup.
      }
    };
    check_post_update_notes();
    return () => {
      active = false;
    };
  }, [set_expanded]);

  useEffect(() => {
    return () => {
      clearTimeout(toast_timer.current);
      clearTimeout(hw_hud_timer.current);
      clearTimeout(warp_status_timer.current);
    };
  }, []);

  const trigger_toast = useCallback((evt, duration_ms = 2400) => {
    clearTimeout(toast_timer.current);
    set_pill_toast({ ...evt, id: Date.now() });
    toast_timer.current = setTimeout(() => set_pill_toast(null), duration_ms);
  }, []);

  useEffect(() => {
    if (!timer_running) return undefined;

    const interval_ms = timer_mode === 'stopwatch' ? 50 : 250;
    const id = setInterval(() => {
      const res = use_timer_store.getState().tick(Date.now());
      if (res?.completed) {
        if (use_timer_store.getState().sound_enabled) {
          play_timer_chime(res.kind);
        }
        trigger_toast(
          {
            kind: 'timer_done',
            label: res.label,
            detail: res.detail,
            tab_id: 'timer',
          },
          4200,
        );
      }
    }, interval_ms);

    return () => clearInterval(id);
  }, [timer_running, timer_mode, trigger_toast]);

  const timer_pill = useMemo(
    () =>
      get_timer_pill_state({
        mode: timer_mode,
        running: timer_running,
        finished: timer_finished,
        timer_duration_ms,
        timer_remaining_ms,
        pomo_phase,
        pomo_cycle,
        pomo_remaining_ms,
        sw_elapsed_ms,
      }),
    [
      timer_mode,
      timer_running,
      timer_finished,
      timer_duration_ms,
      timer_remaining_ms,
      pomo_phase,
      pomo_cycle,
      pomo_remaining_ms,
      sw_elapsed_ms,
    ],
  );

  useEffect(() => {
    const unsub = window.ripple?.on_lookup_open_gemini?.(
      ({ term, is_image }) => {
        set_tab_by_id('ai');
        set_expanded(true);
        if (is_image) {
          trigger_toast(
            {
              kind: 'info',
              label: 'Sent to Gemini',
              detail: 'Image ready (Ctrl+V if composer did not auto-attach)',
              tab_id: 'ai',
            },
            3000,
          );
        } else if (term) {
          trigger_toast(
            {
              kind: 'info',
              label: 'Prompt Copied',
              detail: `Press Ctrl+V in Gemini for "${term}"`,
              tab_id: 'ai',
            },
            3000,
          );
        }
      },
    );
    return () => unsub?.();
  }, [set_tab_by_id, set_expanded, trigger_toast]);

  useEffect(() => {
    const unsub = window.ripple?.on_vision_result?.((payload) => {
      if (!payload) return;
      const is_new_capture = payload.captured_at !== last_vision_ts_ref.current;
      last_vision_ts_ref.current = payload.captured_at;

      set_vision_result((prev) =>
        !is_new_capture && prev ? { ...prev, ...payload } : payload,
      );

      if (is_new_capture) {
        set_tab_by_id('vision');
        set_expanded(true);
      }
    });
    return () => unsub?.();
  }, [set_tab_by_id, set_expanded]);

  const collapse_island = useCallback(() => {
    window.ripple?.vision_sync_lens?.({ visible: false });
    set_whats_new_note(null);
    set_expanded(false);
    set_peeked(false);
    window.ripple?.set_ignore_mouse(true);
  }, [set_expanded, set_peeked]);

  const handle_dismiss_whats_new = useCallback(
    async (version) => {
      const target_ver = version || whats_new_note?.version || '2.0.0';
      set_whats_new_note(null);
      try {
        await window.ripple?.mark_changelog_seen?.(target_ver);
      } catch {
        // Ignore persistence failure on dismiss.
      }
      set_expanded(false);
      set_peeked(false);
      window.ripple?.set_ignore_mouse(true);
    },
    [whats_new_note, set_expanded, set_peeked],
  );

  const handle_open_whats_new = useCallback(() => {
    set_whats_new_note(get_release_note(whats_new_note?.version || '2.0.0'));
    window.ripple?.set_ignore_mouse?.(false);
    set_expanded(true);
  }, [whats_new_note?.version, set_expanded]);

  const on_open_panel = useCallback(
    async (panel) => {
      await window.ripple?.open_system_panel?.(panel);
      collapse_island();
    },
    [collapse_island],
  );

  const on_connectivity_event = useCallback(
    (evt) => {
      trigger_toast(evt, 2800);
    },
    [trigger_toast],
  );

  const on_launched = useCallback(
    (label) => {
      collapse_island();
      trigger_toast({
        kind: 'launcher',
        label: 'Opened',
        detail: label,
        tab_id: 'launchers',
      });
    },
    [collapse_island, trigger_toast],
  );

  const on_searched = useCallback(
    (res) => {
      collapse_island();
      trigger_toast({
        kind: 'search',
        label: res.kind === 'url' ? 'Opened' : 'Searched',
        detail: res.label,
        tab_id: 'search',
      });
    },
    [collapse_island, trigger_toast],
  );

  const on_external_copy = useCallback(
    (latest) => {
      trigger_toast(
        {
          kind: 'clipboard',
          label: 'Copied',
          detail: latest.preview || latest.text,
          tab_id: 'clipboard',
        },
        2200,
      );
    },
    [trigger_toast],
  );

  const {
    weather,
    loading: loading_weather,
    refresh: refresh_weather,
  } = use_weather({
    location: settings.weather_location,
    unit: settings.weather_unit,
    enabled: loaded,
  });

  const clock = use_clock({
    time_format: settings.time_format,
    timezone: weather.timezone,
  });

  const {
    battery,
    label: battery_label,
    is_low: is_low_battery,
    show_alert,
    dismiss_alert,
    power_event,
  } = use_battery({
    low_battery_alerts: settings.low_battery_alerts,
  });

  const {
    media,
    busy: media_busy,
    app_label: media_app,
    play_pause,
    next_track,
    prev_track,
  } = use_media({ expanded, active_tab: active_tab_id === 'media' ? 0 : 1 });

  const { hw_hud, privacy, connectivity, audio_meter } = use_hardware({
    media_playing: Boolean(media?.active && media?.playing),
    on_connectivity_event,
  });

  useEffect(() => {
    if (!hw_hud) return;
    clearTimeout(hw_hud_timer.current);
    set_active_hw_hud(hw_hud);
    hw_hud_timer.current = setTimeout(() => {
      set_active_hw_hud(null);
    }, 1500);
  }, [hw_hud]);

  useEffect(() => {
    const unsub = window.ripple?.on_update_state?.((st) => {
      if (!st || st.status !== 'downloaded') return;
      const ver = st.version || 'latest';
      if (notified_update_ref.current === ver) return;
      notified_update_ref.current = ver;
      trigger_toast(
        {
          kind: 'update_ready',
          label: 'Update Ready',
          detail: st.version
            ? `v${st.version} · Click to restart`
            : 'Click to restart',
          tab_id: 'settings',
        },
        6000,
      );
    });
    return () => unsub?.();
  }, [trigger_toast]);

  useEffect(() => {
    const title = media?.title?.trim() || '';
    const artist = media?.artist?.trim() || '';
    const key = title ? `${title}::${artist}` : '';

    if (last_track_ref.current === null) {
      last_track_ref.current = key;
      return;
    }

    if (key === last_track_ref.current) return;
    last_track_ref.current = key;

    if (!key || !media?.playing || expanded || !settings.track_peek) return;

    const is_spotify = /spotify/i.test(media?.app || media_app || '');
    trigger_toast(
      {
        kind: 'track_peek',
        label: title,
        detail: artist,
        art: media?.art || media?.artist_art || '',
        playing: Boolean(media?.playing),
        is_spotify,
        tab_id: 'media',
      },
      3000,
    );
  }, [
    media?.title,
    media?.artist,
    media?.playing,
    media?.art,
    media?.artist_art,
    media?.app,
    media_app,
    expanded,
    settings.track_peek,
    trigger_toast,
  ]);

  const {
    items: clip_items,
    busy: clip_busy,
    copy_item: copy_clip,
    remove_item: remove_clip,
    clear_all: clear_clips,
  } = use_clipboard({ on_external_copy });

  const {
    tasks,
    stats: task_stats,
    busy: tasks_busy,
    err: tasks_err,
    set_err: set_tasks_err,
    add_task,
    toggle_task,
    remove_task,
    clear_done: clear_done_tasks,
  } = use_tasks();

  const {
    items: shelf_items,
    drag_armed,
    dragging_out,
    status_note: shelf_note,
    handle_drop: handle_shelf_drop,
    remove_item: remove_shelf_item,
    clear_items: clear_shelf_items,
    reveal_item: reveal_shelf_item,
    copy_text: copy_shelf_text,
    mark_drag_out_start,
  } = use_shelf();

  const context_plugin_state = useMemo(
    () => ({
      dialog_targets,
      dialog_loading,
      dismissed_hwnd: dismissed_dialog_hwnd,
      shelf_items,
    }),
    [dialog_targets, dialog_loading, dismissed_dialog_hwnd, shelf_items],
  );

  const { os_context, active_context } = use_context({
    plugins: context_plugins,
    plugin_state: context_plugin_state,
  });

  const refresh_dialog_targets = useCallback(async () => {
    if (!window.ripple?.get_dialog_targets) return;
    set_dialog_loading(true);
    try {
      const res = await window.ripple.get_dialog_targets();
      if (res && typeof res === 'object') {
        set_dialog_targets({
          folders: Array.isArray(res.folders) ? res.folders : [],
          recent_files: Array.isArray(res.recent_files) ? res.recent_files : [],
        });
      }
    } catch {
      // Keep previous targets if scan fails.
    } finally {
      set_dialog_loading(false);
    }
  }, []);

  useEffect(() => {
    if (os_context.is_file_dialog && os_context.hwnd > 0) {
      refresh_dialog_targets();
    } else {
      set_dismissed_dialog_hwnd(0);
      set_warp_status(null);
      clearTimeout(warp_status_timer.current);
    }
  }, [os_context.is_file_dialog, os_context.hwnd, refresh_dialog_targets]);

  const handle_warp_dialog = useCallback(
    async ({ hwnd, target_path, is_file, dialog_kind }) => {
      if (!window.ripple?.warp_dialog || warping_dialog) return;
      set_warping_dialog(true);
      clearTimeout(warp_status_timer.current);
      try {
        const res = await window.ripple.warp_dialog({
          hwnd,
          target_path,
          is_file,
          dialog_kind,
        });
        if (res?.ok) {
          set_warp_status({
            ok: true,
            text: is_file ? 'Attached' : 'Warped',
          });
        } else {
          set_warp_status({
            ok: false,
            text:
              res?.error === 'dialog_closed' ? 'Dialog closed' : 'Warp failed',
          });
        }
      } catch {
        set_warp_status({ ok: false, text: 'Warp failed' });
      } finally {
        set_warping_dialog(false);
        warp_status_timer.current = setTimeout(() => {
          set_warp_status(null);
        }, 1500);
      }
    },
    [warping_dialog],
  );

  const handle_dismiss_warp = useCallback((hwnd) => {
    set_dismissed_dialog_hwnd(hwnd || 0);
    window.ripple?.set_ignore_mouse(true);
  }, []);

  const context_overlay = useMemo(() => {
    if (whats_new_note) {
      return {
        width: 412,
        height: 216,
        radius: 26,
        node: (
          <WhatsNewModal
            note={whats_new_note}
            on_dismiss={handle_dismiss_whats_new}
          />
        ),
      };
    }

    if (active_context?.id !== 'file_dialog' || !active_context.panel) {
      return null;
    }
    const panel = active_context.panel;
    return {
      width: panel.width,
      height: panel.height,
      radius: panel.radius,
      node: (
        <WarpBar
          panel={panel}
          warping={warping_dialog}
          status={warp_status}
          on_warp={handle_warp_dialog}
          on_refresh={refresh_dialog_targets}
          on_dismiss={handle_dismiss_warp}
        />
      ),
    };
  }, [
    whats_new_note,
    handle_dismiss_whats_new,
    active_context,
    warping_dialog,
    warp_status,
    handle_warp_dialog,
    refresh_dialog_targets,
    handle_dismiss_warp,
  ]);

  const on_shelf_drop = useCallback(
    async (data_transfer) => {
      set_tab_by_id('shelf');
      set_expanded(true);
      await handle_shelf_drop(data_transfer);
    },
    [handle_shelf_drop, set_tab_by_id, set_expanded],
  );

  const render_tab = useCallback(
    (tab) => {
      if (tab.id === 'media') {
        return (
          <MediaTab
            media={media}
            app_label={media_app}
            busy={media_busy}
            meter={audio_meter}
            on_play_pause={play_pause}
            on_next={next_track}
            on_prev={prev_track}
          />
        );
      }
      if (tab.id === 'dashboard') {
        return (
          <DashboardTab
            clock={clock}
            weather={weather}
            loading_weather={loading_weather}
            on_refresh_weather={refresh_weather}
            battery={battery}
            battery_label={battery_label}
            is_low_battery={is_low_battery}
            connectivity={connectivity}
            on_open_panel={on_open_panel}
          />
        );
      }
      if (tab.id === 'timer') {
        return <TimerTab />;
      }
      if (tab.id === 'launchers') {
        return (
          <LaunchersTab
            is_active={expanded && active_tab_id === 'launchers'}
            on_launched={on_launched}
          />
        );
      }
      if (tab.id === 'search') {
        return (
          <SearchTab
            is_active={expanded && active_tab_id === 'search'}
            on_searched={on_searched}
          />
        );
      }
      if (tab.id === 'ai') {
        return (
          <AITab
            is_active={expanded && active_tab_id === 'ai'}
            is_dragging={carousel_dragging}
          />
        );
      }
      if (tab.id === 'clipboard') {
        return (
          <ClipboardTab
            items={clip_items}
            busy={clip_busy}
            is_active={expanded && active_tab_id === 'clipboard'}
            on_copy={copy_clip}
            on_remove={remove_clip}
            on_clear={clear_clips}
          />
        );
      }
      if (tab.id === 'tasks') {
        return (
          <TasksTab
            tasks={tasks}
            stats={task_stats}
            busy={tasks_busy}
            err={tasks_err}
            is_active={expanded && active_tab_id === 'tasks'}
            on_clear_err={() => set_tasks_err('')}
            on_add={add_task}
            on_toggle={toggle_task}
            on_remove={remove_task}
            on_clear_done={clear_done_tasks}
          />
        );
      }
      if (tab.id === 'shelf') {
        return (
          <ShelfTab
            items={shelf_items}
            status_note={shelf_note}
            on_drop_more={handle_shelf_drop}
            on_remove_item={remove_shelf_item}
            on_clear_items={clear_shelf_items}
            on_reveal_item={reveal_shelf_item}
            on_copy_text={copy_shelf_text}
            on_drag_out_start={mark_drag_out_start}
          />
        );
      }
      if (tab.id === 'settings') {
        return <SettingsTab on_open_whats_new={handle_open_whats_new} />;
      }
      if (tab.id === 'vision') {
        return (
          <VisionDrawer
            result={vision_result}
            is_active={expanded && active_tab_id === 'vision'}
            is_dragging={carousel_dragging}
            on_close={collapse_island}
            on_recapture={() => {
              collapse_island();
              setTimeout(() => window.ripple?.vision_trigger?.(), 60);
            }}
          />
        );
      }
      return null;
    },
    [
      media,
      media_app,
      media_busy,
      audio_meter,
      play_pause,
      next_track,
      prev_track,
      clock,
      weather,
      loading_weather,
      refresh_weather,
      battery,
      battery_label,
      is_low_battery,
      connectivity,
      on_open_panel,
      on_launched,
      on_searched,
      carousel_dragging,
      clip_items,
      clip_busy,
      copy_clip,
      remove_clip,
      clear_clips,
      tasks,
      task_stats,
      tasks_busy,
      tasks_err,
      set_tasks_err,
      add_task,
      toggle_task,
      remove_task,
      clear_done_tasks,
      shelf_items,
      shelf_note,
      handle_shelf_drop,
      remove_shelf_item,
      clear_shelf_items,
      reveal_shelf_item,
      copy_shelf_text,
      mark_drag_out_start,
      handle_open_whats_new,
      vision_result,
      collapse_island,
      expanded,
      active_tab_id,
    ],
  );

  const alert_node = show_alert ? (
    <BatteryAlert level={battery.level} on_dismiss={dismiss_alert} />
  ) : null;

  return (
    <IslandShell
      pill_left={clock.pill_time}
      pill_right={format_temp_badge(weather)}
      standby_right={battery_label}
      show_border={settings.island_border}
      border_style={settings.border_style}
      notch_mode={settings.notch_mode}
      alert_node={alert_node}
      context_overlay={context_overlay}
      media={media}
      timer={timer_pill}
      battery={battery}
      pill_event={power_event || pill_toast}
      hw_hud={active_hw_hud}
      privacy={privacy}
      connectivity={connectivity}
      audio_meter={audio_meter}
      web_view_active={
        expanded && (active_tab_id === 'ai' || active_tab_id === 'vision')
      }
      drag_armed={drag_armed}
      dragging_out={dragging_out}
      shelf_count={shelf_items.length}
      on_shelf_tab={active_tab_id === 'shelf'}
      on_shelf_drop={on_shelf_drop}
      on_dragging_change={set_carousel_dragging}
      render_tab={render_tab}
    />
  );
}
