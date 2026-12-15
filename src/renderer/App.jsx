import { useCallback, useEffect, useRef, useState } from 'react';
import IslandShell from './components/IslandShell.jsx';
import BatteryAlert from './components/BatteryAlert.jsx';
import MediaTab from './tabs/MediaTab.jsx';
import DashboardTab from './tabs/DashboardTab.jsx';
import LaunchersTab from './tabs/LaunchersTab.jsx';
import SearchTab from './tabs/SearchTab.jsx';
import SettingsTab from './tabs/SettingsTab.jsx';
import { use_app_store } from './store/use_app_store.js';
import { use_settings_store } from './store/use_settings_store.js';
import { use_clock } from './hooks/use_clock.js';
import { format_temp_badge, use_weather } from './hooks/use_weather.js';
import { use_battery } from './hooks/use_battery.js';
import { use_media } from './hooks/use_media.js';
import { apply_theme_to_root } from './utils/theme_utils.js';

export default function App() {
  const expanded = use_app_store((s) => s.expanded);
  const active_tab = use_app_store((s) => s.active_tab);
  const set_expanded = use_app_store((s) => s.set_expanded);
  const set_peeked = use_app_store((s) => s.set_peeked);

  const settings = use_settings_store((s) => s.settings);
  const loaded = use_settings_store((s) => s.loaded);
  const load_settings = use_settings_store((s) => s.load_settings);

  const [pill_toast, set_pill_toast] = useState(null);
  const toast_timer = useRef(null);

  useEffect(() => {
    load_settings();
  }, [load_settings]);

  useEffect(() => {
    apply_theme_to_root(settings);
  }, [settings]);

  useEffect(() => {
    return () => clearTimeout(toast_timer.current);
  }, []);

  const trigger_toast = useCallback((evt, duration_ms = 2400) => {
    clearTimeout(toast_timer.current);
    set_pill_toast({ ...evt, id: Date.now() });
    toast_timer.current = setTimeout(() => set_pill_toast(null), duration_ms);
  }, []);

  const collapse_island = useCallback(() => {
    set_expanded(false);
    set_peeked(false);
    window.ripple?.set_ignore_mouse(true);
  }, [set_expanded, set_peeked]);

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
  } = use_media({ expanded, active_tab });

  const render_tab = useCallback(
    (tab) => {
      if (tab.id === 'media') {
        return (
          <MediaTab
            media={media}
            app_label={media_app}
            busy={media_busy}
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
          />
        );
      }
      if (tab.id === 'launchers') {
        return (
          <LaunchersTab
            is_active={expanded && active_tab === 2}
            on_launched={on_launched}
          />
        );
      }
      if (tab.id === 'search') {
        return (
          <SearchTab
            is_active={expanded && active_tab === 3}
            on_searched={on_searched}
          />
        );
      }
      if (tab.id === 'settings') {
        return <SettingsTab />;
      }
      return null;
    },
    [
      media,
      media_app,
      media_busy,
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
      on_launched,
      on_searched,
      expanded,
      active_tab,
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
      alert_node={alert_node}
      media={media}
      battery={battery}
      pill_event={power_event || pill_toast}
      render_tab={render_tab}
    />
  );
}
