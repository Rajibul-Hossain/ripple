import { useRef } from 'react';

const short_labels = {
  media: 'Media',
  dashboard: 'Home',
  timer: 'Timer',
  launchers: 'Apps',
  search: 'Search',
  ai: 'Gemini',
  clipboard: 'Clips',
  tasks: 'Tasks',
  shelf: 'Shelf',
  settings: 'Settings',
  vision: 'Vision',
};

export function TabGlyph({ id, size = 13 }) {
  switch (id) {
    case 'media':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M9 18V6.5l10-2V16"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx="6.5"
            cy="18"
            r="2.5"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="16.5"
            cy="16"
            r="2.5"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      );
    case 'dashboard':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="8.5"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M12 7.5V12l3 2"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'timer':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M9.5 3h5M12 3v2.5M18.2 7.2l1.3-1.3"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle
            cx="12"
            cy="13.5"
            r="7"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M12 13.5 15 10.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'launchers':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="4"
            y="4"
            width="6.5"
            height="6.5"
            rx="1.6"
            stroke="currentColor"
            strokeWidth="2"
          />
          <rect
            x="13.5"
            y="4"
            width="6.5"
            height="6.5"
            rx="1.6"
            stroke="currentColor"
            strokeWidth="2"
          />
          <rect
            x="4"
            y="13.5"
            width="6.5"
            height="6.5"
            rx="1.6"
            stroke="currentColor"
            strokeWidth="2"
          />
          <rect
            x="13.5"
            y="13.5"
            width="6.5"
            height="6.5"
            rx="1.6"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      );
    case 'search':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="11"
            cy="11"
            r="6.5"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="m16 16 4 4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'ai':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 3c1.2 4.8 4.2 7.8 9 9-4.8 1.2-7.8 4.2-9 9-1.2-4.8-4.2-7.8-9-9 4.8-1.2 7.8-4.2 9-9Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'clipboard':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="5.5"
            y="5"
            width="13"
            height="15.5"
            rx="2.2"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M9 5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'tasks':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="8.5"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="m8.6 12.2 2.3 2.3 4.6-4.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'shelf':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 13.5V17a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 17v-3.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M12 4.5v9.5m0 0-3.5-3.5M12 14l3.5-3.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'vision':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4.5 9V6.5a2 2 0 0 1 2-2H9M15 4.5h2.5a2 2 0 0 1 2 2V9M19.5 15v2.5a2 2 0 0 1-2 2H15M9 19.5H6.5a2 2 0 0 1-2-2V15"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle
            cx="12"
            cy="12"
            r="2.6"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      );
    case 'settings':
    default:
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 7h10M18 7h2M4 17h4M12 17h8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle
            cx="16"
            cy="7"
            r="2.2"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="10"
            cy="17"
            r="2.2"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      );
  }
}

export default function TabDock({
  visible_tabs,
  active_tab,
  on_select_tab,
  on_step_tab,
}) {
  const wheel_lock = useRef(0);

  if (!Array.isArray(visible_tabs) || visible_tabs.length <= 1) {
    return null;
  }

  const handle_wheel = (e) => {
    const dominant =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(dominant) < 10) return;

    const now = performance.now();
    if (now - wheel_lock.current < 180) return;
    wheel_lock.current = now;
    on_step_tab?.(dominant > 0 ? 1 : -1);
  };

  return (
    <nav
      className="tab_dock"
      aria-label="Island tabs"
      data-no-swipe="true"
      onWheel={handle_wheel}
    >
      <div className="tab_dock_rail" role="tablist">
        {visible_tabs.map((tab, index) => {
          const is_active = index === active_tab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={is_active}
              aria-label={tab.label}
              title={tab.label}
              className={`tab_dock_btn${is_active ? ' is_active' : ''}`}
              onClick={() => on_select_tab?.(index)}
            >
              <TabGlyph id={tab.id} size={13} />
              {is_active && (
                <span className="tab_dock_label">
                  {short_labels[tab.id] ?? tab.label}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
