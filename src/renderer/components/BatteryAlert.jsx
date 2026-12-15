export default function BatteryAlert({ level, on_dismiss }) {
  const handle_dismiss = (e) => {
    e.stopPropagation();
    on_dismiss?.();
  };

  return (
    <div className="battery_alert" role="alert" data-no-swipe="true">
      <div className="battery_alert_left">
        <svg
          className="battery_alert_icon"
          width="16"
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
            x="2.5"
            y="2.8"
            width="3.5"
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
        <span>Low Battery</span>
      </div>

      <div className="battery_alert_right">
        <span className="battery_alert_pct">
          {Number.isFinite(level) ? `${level}%` : '--%'}
        </span>
        <button
          type="button"
          className="battery_alert_close"
          aria-label="Dismiss low battery alert"
          onClick={handle_dismiss}
        >
          ×
        </button>
      </div>
    </div>
  );
}
