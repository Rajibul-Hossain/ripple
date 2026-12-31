import { format_temp_full } from '../hooks/use_weather.js';
import { BluetoothGlyph, WifiGlyph } from '../components/ConnIcons.jsx';

function WeatherIcon({ code, is_day }) {
  if (code === 0) {
    return is_day ? (
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" />
        <path
          d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    ) : (
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (code >= 51 && code <= 82) {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M6.5 15h11a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8.2 6.8 4 4 0 0 0 6.5 15Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M9 18.5 8 21M13 18.5 12 21M17 18.5 16 21"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6.5 17h11a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8.2 8.8 4 4 0 0 0 6.5 17Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BatteryIcon({ level, charging }) {
  const fill_w = Number.isFinite(level)
    ? Math.max(1.2, (level / 100) * 10.5)
    : 0;

  return (
    <svg
      width="16"
      height="10"
      viewBox="0 0 18 11"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="0.75"
        y="1"
        width="14.5"
        height="9"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      {fill_w > 0 && (
        <rect
          x="2.6"
          y="2.8"
          width={fill_w}
          height="5.4"
          rx="0.8"
          fill="currentColor"
        />
      )}
      <path
        d="M16.5 3.6v3.8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {charging && (
        <path
          d="M8.7 2.2 6.5 5.8h2l-.7 3 2.5-3.8h-2l.4-2.8Z"
          fill="var(--island-bg)"
          stroke="currentColor"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function build_wifi_title(wifi) {
  if (!wifi?.connected) return 'Offline · Open Wi-Fi settings';
  if (wifi.kind === 'ethernet') {
    return 'Ethernet connected · Open network settings';
  }
  const name = wifi.ssid || 'Wi-Fi';
  return wifi.signal >= 0
    ? `${name} · ${wifi.signal}% · Open Wi-Fi settings`
    : `${name} · Open Wi-Fi settings`;
}

function build_bt_title(bt) {
  if (!bt?.on) return 'Bluetooth off · Open Bluetooth settings';
  if (!bt.devices?.length) return 'Bluetooth on · No devices connected';
  const lines = bt.devices.map((d) =>
    d.battery >= 0 ? `${d.name} (${d.battery}%)` : d.name,
  );
  return `Bluetooth · ${lines.join(', ')}`;
}

export default function DashboardTab({
  clock,
  weather,
  loading_weather,
  on_refresh_weather,
  battery,
  battery_label,
  is_low_battery,
  connectivity = null,
  on_open_panel = null,
}) {
  const badge_classes = [
    'battery_badge',
    battery?.charging ? 'is_charging' : '',
    is_low_battery ? 'is_low' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const meta_parts = [weather?.location, weather?.label].filter(Boolean);
  const meta_text = loading_weather
    ? 'Updating weather...'
    : meta_parts.length > 0
      ? meta_parts.join(' · ')
      : weather?.error || '';

  const conn_ready = Boolean(connectivity?.ready);
  const wifi = connectivity?.wifi;
  const bt = connectivity?.bt;
  const bt_devices = bt?.devices ?? [];
  const primary_bt = bt_devices[0] ?? null;

  const bt_label = primary_bt
    ? primary_bt.battery >= 0
      ? `${primary_bt.battery}%`
      : bt_devices.length > 1
        ? `${bt_devices.length}`
        : primary_bt.name
    : '';

  return (
    <div className="dash_wrap">
      <div className="dash_top" data-no-swipe="true">
        <button
          type="button"
          className="dash_weather_btn"
          onClick={on_refresh_weather}
          disabled={loading_weather}
          title={meta_text || 'Refresh weather'}
        >
          <WeatherIcon code={weather?.code} is_day={weather?.is_day} />
          <span>{format_temp_full(weather)}</span>
        </button>

        <div className="dash_status_group">
          {conn_ready && (
            <>
              <button
                type="button"
                className={`dash_conn_btn${wifi.connected ? ' is_online' : ' is_offline'}`}
                aria-label={build_wifi_title(wifi)}
                title={build_wifi_title(wifi)}
                onClick={() =>
                  on_open_panel?.(
                    wifi.kind === 'ethernet' ? 'ethernet' : 'wifi',
                  )
                }
              >
                <WifiGlyph
                  connected={wifi.connected}
                  kind={wifi.kind}
                  signal={wifi.signal}
                  size={13}
                />
                {!wifi.connected && <span className="dash_conn_text">Off</span>}
              </button>

              <button
                type="button"
                className={[
                  'dash_conn_btn',
                  bt.on ? 'is_bt_on' : 'is_bt_off',
                  bt_devices.length > 0 ? 'is_bt_linked' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-label={build_bt_title(bt)}
                title={build_bt_title(bt)}
                onClick={() => on_open_panel?.('bluetooth')}
              >
                <BluetoothGlyph
                  on={bt.on}
                  connected={bt_devices.length > 0}
                  size={13}
                />
                {bt_label && <span className="dash_conn_text">{bt_label}</span>}
              </button>
            </>
          )}

          <div
            className={badge_classes}
            title={battery?.charging ? 'Charging' : 'On battery'}
          >
            <BatteryIcon level={battery?.level} charging={battery?.charging} />
            <span>{battery_label}</span>
          </div>
        </div>
      </div>

      <div className="dash_center">
        <div className="dash_time_row">
          <span className="dash_time">{clock.time}</span>
          {clock.period && <span className="dash_period">{clock.period}</span>}
        </div>
        <div className="dash_date">{clock.date_label}</div>
        {meta_text && <div className="dash_meta">{meta_text}</div>}
      </div>
    </div>
  );
}
