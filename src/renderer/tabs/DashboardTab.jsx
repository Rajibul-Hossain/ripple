import { format_temp_full } from '../hooks/use_weather.js';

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

export default function DashboardTab({
  clock,
  weather,
  loading_weather,
  on_refresh_weather,
  battery,
  battery_label,
  is_low_battery,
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

  return (
    <div className="dash_wrap">
      <div className="dash_top">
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

        <div
          className={badge_classes}
          title={battery?.charging ? 'Charging' : 'On battery'}
        >
          <BatteryIcon level={battery?.level} charging={battery?.charging} />
          <span>{battery_label}</span>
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
