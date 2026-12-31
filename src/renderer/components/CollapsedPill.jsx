import { BluetoothGlyph, WifiGlyph } from './ConnIcons.jsx';
import Equalizer from './Equalizer.jsx';
import '../styles/pill.css';

function PillSpotifyGlyph({ size = 12 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.58 14.42a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.55-1.15a.75.75 0 1 1-.34-1.46c4.58-1.05 8.5-.6 11.67 1.33.36.22.47.68.25 1.03Zm1.47-3.27a.94.94 0 0 1-1.29.31c-3.23-1.99-8.15-2.56-11.97-1.4a.94.94 0 0 1-.55-1.8c4.36-1.32 9.79-.68 13.5 1.6.44.27.58.85.31 1.29Zm.13-3.4c-3.87-2.3-10.26-2.51-13.96-1.39a1.12 1.12 0 1 1-.65-2.15c4.24-1.29 11.3-1.04 15.75 1.6a1.12 1.12 0 0 1-1.14 1.94Z" />
    </svg>
  );
}

function MediaPillRow({
  art,
  is_spotify,
  title,
  show_title,
  playing,
  meter = null,
}) {
  return (
    <div className="pill_activity">
      <div className="pill_media_thumb">
        {art ? (
          <img className="pill_media_art" src={art} alt="" draggable={false} />
        ) : (
          <span
            className={`pill_media_fallback${is_spotify ? ' is_spotify' : ''}`}
            aria-hidden="true"
          >
            {is_spotify ? (
              <PillSpotifyGlyph size={14} />
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                <path
                  d="M9 18V6.5l10-2V16"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx="6.5"
                  cy="18"
                  r="2.5"
                  stroke="currentColor"
                  strokeWidth="2.2"
                />
                <circle
                  cx="16.5"
                  cy="16"
                  r="2.5"
                  stroke="currentColor"
                  strokeWidth="2.2"
                />
              </svg>
            )}
          </span>
        )}

        {is_spotify && art && (
          <span className="pill_spotify_badge" aria-hidden="true">
            <PillSpotifyGlyph size={9} />
          </span>
        )}
      </div>

      {show_title && <span className="pill_media_title">{title}</span>}

      <div className={is_spotify ? 'pill_eq_spotify' : ''}>
        <Equalizer playing={playing} size="sm" meter={meter} />
      </div>
    </div>
  );
}

function PowerPill({ payload }) {
  const is_full = payload.kind === 'full_charge';
  const level = Number.isFinite(payload.level)
    ? payload.level
    : is_full
      ? 100
      : 60;
  const fill_w = Math.max(
    2.2,
    (Math.max(0, Math.min(100, level)) / 100) * 10.5,
  );

  return (
    <div className="pill_power">
      <div className="pill_power_left">
        <svg
          className="pill_power_icon"
          width="18"
          height="11"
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
          <rect
            className={`pill_power_fill${is_full ? '' : ' is_charging'}`}
            x="2.6"
            y="2.8"
            width={is_full ? 10.5 : fill_w}
            height="5.4"
            rx="0.8"
            fill="currentColor"
          />
          <path
            d="M16.5 3.6v3.8"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
        <span className="pill_power_label">{payload.label}</span>
      </div>

      <div className="pill_power_right">
        <svg
          className="pill_power_icon"
          width="11"
          height="13"
          viewBox="0 0 12 14"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M7 0.8 1.6 8h3.7L4.8 13.2 10.4 6H6.7L7 0.8Z" />
        </svg>
        <span className="pill_power_pct">{payload.detail}</span>
      </div>
    </div>
  );
}

function HwHudPill({ payload }) {
  const is_bright = payload.kind === 'brightness';
  const pct = is_bright || !payload.muted ? payload.value : 0;

  return (
    <div className="pill_hw_hud">
      {is_bright ? (
        <svg
          className="pill_hw_icon"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="4.2"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg
          className="pill_hw_icon"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M11 5L6.5 9H3.5v6h3L11 19V5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {payload.muted ? (
            <path
              d="M16 9.5l5 5M21 9.5l-5 5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}
        </svg>
      )}

      <div className="pill_hw_track" aria-hidden="true">
        <div
          className={`pill_hw_fill${payload.muted ? ' is_muted' : ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <span className="pill_hw_pct">{payload.muted ? 'Muted' : `${pct}%`}</span>
    </div>
  );
}

function TimerPill({ payload }) {
  const accent = payload.accent || 'amber';
  const progress = Math.max(0, Math.min(100, Number(payload.progress) || 0));
  const is_fast = payload.mode === 'stopwatch' && payload.running;

  return (
    <div
      className={`pill_timer accent_${accent}${payload.finished ? ' is_finished' : ''}`}
    >
      <div className="pill_timer_left">
        <span
          className={`pill_timer_dot${payload.running || payload.finished ? ' is_live' : ''}`}
        />
        <span className="pill_timer_label">{payload.label}</span>
      </div>

      <span className="pill_timer_digits">{payload.display}</span>

      <div className="pill_timer_track" aria-hidden="true">
        <div
          className={`pill_timer_fill${is_fast ? ' is_fast' : ''}`}
          style={{ width: `${payload.finished ? 100 : progress}%` }}
        />
      </div>
    </div>
  );
}

function ConnToastPill({ payload }) {
  const kind = payload.kind;
  const is_bt = kind === 'bt_connected' || kind === 'bt_disconnected';
  const tone =
    kind === 'bt_connected'
      ? 'is_bt_on'
      : kind === 'wifi_on'
        ? 'is_wifi_on'
        : kind === 'wifi_off'
          ? 'is_wifi_off'
          : 'is_muted';

  return (
    <div className={`pill_conn_toast ${tone}`}>
      <div className="pill_conn_toast_left">
        <span className="pill_conn_toast_icon" aria-hidden="true">
          {is_bt ? (
            <BluetoothGlyph
              on={kind === 'bt_connected'}
              connected={kind === 'bt_connected'}
              size={13}
            />
          ) : (
            <WifiGlyph connected={kind === 'wifi_on'} size={13} />
          )}
        </span>
        <span className="pill_conn_toast_label">{payload.label}</span>
      </div>
      {payload.detail && (
        <span className="pill_conn_toast_detail">{payload.detail}</span>
      )}
    </div>
  );
}

function PillConnBadges({ connectivity, idle = false }) {
  if (!connectivity?.ready) return null;
  const { wifi, bt } = connectivity;
  const bt_linked = Boolean(bt?.devices?.length);
  const wifi_cls = wifi.connected ? 'is_online' : 'is_offline';
  const bt_cls = bt_linked ? 'is_bt_linked' : bt.on ? 'is_bt_on' : 'is_bt_off';

  return (
    <span
      className={`pill_conn_badges${idle ? ' is_idle' : ''}`}
      aria-hidden="true"
    >
      <span className={`pill_conn_glyph ${wifi_cls}`}>
        <WifiGlyph
          connected={wifi.connected}
          kind={wifi.kind}
          signal={wifi.signal}
          size={idle ? 13 : 12}
        />
      </span>
      <span className={`pill_conn_glyph ${bt_cls}`}>
        <BluetoothGlyph
          on={bt.on}
          connected={bt_linked}
          size={idle ? 13 : 12}
        />
      </span>
    </span>
  );
}

export function PrivacyDots({ privacy }) {
  const cam = Boolean(privacy?.cam);
  const mic = Boolean(privacy?.mic);
  if (!cam && !mic) return null;

  const parts = [];
  if (cam) {
    parts.push(`Camera${privacy.cam_app ? `: ${privacy.cam_app}` : ' active'}`);
  }
  if (mic) {
    parts.push(`Mic${privacy.mic_app ? `: ${privacy.mic_app}` : ' active'}`);
  }

  return (
    <span
      className="pill_privacy_dots"
      title={parts.join(' · ')}
      aria-hidden="true"
    >
      {cam && (
        <span className="pill_privacy_item is_cam">
          <svg
            className="pill_privacy_icon"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.2-1.8a1.5 1.5 0 0 1 1.25-.7h2.9a1.5 1.5 0 0 1 1.25.7L15.9 6h1.6A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle
              cx="12"
              cy="12.8"
              r="3.2"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
          <span className="pill_privacy_dot is_cam" />
        </span>
      )}
      {mic && (
        <span className="pill_privacy_item is_mic">
          <svg
            className="pill_privacy_icon"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
          >
            <rect
              x="9"
              y="3"
              width="6"
              height="11"
              rx="3"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <span className="pill_privacy_dot is_mic" />
        </span>
      )}
    </span>
  );
}

export default function CollapsedPill({
  activity,
  pill_left,
  pill_right,
  standby_right,
  is_large,
  alert_node,
  audio_meter,
  connectivity,
}) {
  if (activity.mode === 'alert') {
    return alert_node;
  }

  if (activity.mode === 'charging') {
    return <PowerPill payload={activity.payload} />;
  }

  if (activity.mode === 'hw_hud') {
    return <HwHudPill payload={activity.payload} />;
  }

  if (activity.mode === 'timer') {
    return <TimerPill payload={activity.payload} />;
  }

  if (activity.mode === 'toast') {
    if (activity.payload.kind === 'full_charge') {
      return <PowerPill payload={activity.payload} />;
    }

    if (
      activity.payload.kind === 'bt_connected' ||
      activity.payload.kind === 'bt_disconnected' ||
      activity.payload.kind === 'wifi_on' ||
      activity.payload.kind === 'wifi_off'
    ) {
      return <ConnToastPill payload={activity.payload} />;
    }

    if (activity.payload.kind === 'track_peek') {
      const display_title = activity.payload.detail
        ? `${activity.payload.label} · ${activity.payload.detail}`
        : activity.payload.label;
      return (
        <MediaPillRow
          art={activity.payload.art}
          is_spotify={Boolean(activity.payload.is_spotify)}
          title={display_title}
          show_title
          playing={Boolean(activity.payload.playing)}
          meter={audio_meter}
        />
      );
    }

    return (
      <div className="pill_activity">
        <div className="pill_status_left">
          <span className="pill_status_dot" />
          <span className="pill_status_label">{activity.payload.label}</span>
        </div>
        {activity.payload.detail && (
          <span className="pill_status_detail">{activity.payload.detail}</span>
        )}
      </div>
    );
  }

  if (activity.mode === 'ai_busy') {
    return (
      <div className="pill_activity">
        <div className="pill_status_left">
          <span className="pill_status_dot is_pulsing" />
          <span className="pill_status_label">AI</span>
        </div>
        <span className="pill_status_detail">{activity.payload.label}</span>
      </div>
    );
  }

  if (activity.mode === 'media') {
    return (
      <MediaPillRow
        art={activity.payload.art}
        is_spotify={Boolean(activity.payload.is_spotify)}
        title={activity.payload.title}
        show_title={Boolean(activity.payload.show_title)}
        playing={Boolean(activity.payload.playing)}
        meter={audio_meter}
      />
    );
  }

  const show_info = activity.mode === 'peek' || activity.mode === 'standby';
  const right_text = activity.mode === 'peek' ? pill_right : standby_right;

  if (!show_info) {
    return (
      <div className="pill_idle_conn">
        <PillConnBadges connectivity={connectivity} idle />
      </div>
    );
  }

  return (
    <div
      className={`island_pill_content${is_large ? ' is_large' : ''} is_visible`}
    >
      <span>{pill_left}</span>
      <span className="island_pill_right_group">
        <PillConnBadges connectivity={connectivity} />
        <span>{right_text}</span>
      </span>
    </div>
  );
}
