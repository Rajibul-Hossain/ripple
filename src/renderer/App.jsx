import { useCallback, useEffect } from 'react';
import IslandShell from './components/IslandShell.jsx';
import BatteryAlert from './components/BatteryAlert.jsx';
import MediaTab from './tabs/MediaTab.jsx';
import DashboardTab from './tabs/DashboardTab.jsx';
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

  const settings = use_settings_store((s) => s.settings);
  const loaded = use_settings_store((s) => s.loaded);
  const load_settings = use_settings_store((s) => s.load_settings);

  useEffect(() => {
    load_settings();
  }, [load_settings]);

  useEffect(() => {
    apply_theme_to_root(settings);
  }, [settings]);

  const { weather, loading: loading_weather, refresh: refresh_weather } = use_weather({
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
    ]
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
      pill_event={power_event}
      render_tab={render_tab}
    />
  );
}