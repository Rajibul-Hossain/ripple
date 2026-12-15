import { useState } from 'react';

const launcher_items = [
  { id: 'spotify', label: 'Spotify', uri: 'spotify://' },
  { id: 'discord', label: 'Discord', uri: 'discord://' },
  { id: 'youtube', label: 'YouTube', uri: 'https://www.youtube.com' },
  { id: 'github', label: 'GitHub', uri: 'https://github.com' },
  { id: 'gmail', label: 'Gmail', uri: 'https://mail.google.com' },
  { id: 'whatsapp', label: 'WhatsApp', uri: 'https://web.whatsapp.com' },
];

function LauncherIcon({ id }) {
  if (id === 'spotify') {
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="9.2"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M7.5 9.8c3-.8 6.5-.5 9.2.9M8.3 13c2.4-.6 5.2-.3 7.3.7M9.2 16c1.8-.4 3.8-.2 5.4.5"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (id === 'discord') {
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M8.5 7.5c2.3-.5 4.7-.5 7 0l1.4 1.3c1.2 2.4 1.6 5.1 1.1 7.7-1.5 1.1-3.1 1.7-4.7 2l-.9-1.5m-1.8 0-.9 1.5c-1.6-.3-3.2-.9-4.7-2-.5-2.6-.1-5.3 1.1-7.7L8.5 7.5Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle cx="9.6" cy="13.2" r="1.1" fill="currentColor" />
        <circle cx="14.4" cy="13.2" r="1.1" fill="currentColor" />
      </svg>
    );
  }

  if (id === 'youtube') {
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="6"
          width="18"
          height="12"
          rx="3.2"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path d="M10.2 9.4 15.2 12l-5 2.6V9.4Z" fill="currentColor" />
      </svg>
    );
  }

  if (id === 'github') {
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M9 18.5c-3.5 1-3.5-1.8-5-2.2m10 4v-3.1c0-.9-.3-1.5-.9-1.9 2.7-.3 5.4-1.3 5.4-5.8 0-1.3-.5-2.3-1.2-3.1.1-.3.5-1.5-.1-3.1 0 0-1-.3-3.2 1.2a11 11 0 0 0-6 0C5.8 3 4.8 3.3 4.8 3.3c-.6 1.6-.2 2.8-.1 3.1-.8.8-1.2 1.8-1.2 3.1 0 4.5 2.7 5.5 5.4 5.8-.5.4-.8 1-.9 1.9v3.1"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (id === 'gmail') {
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3.2"
          y="5.5"
          width="17.6"
          height="13"
          rx="2.4"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="m4.5 7 7.5 5.5L19.5 7"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5.2 18.8 6.4 15A7.6 7.6 0 1 1 9 17.6l-3.8 1.2Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 9.8c.3 1.8 1.9 3.4 3.7 3.7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function LaunchersTab({ on_launched }) {
  const [busy_id, set_busy_id] = useState('');
  const [err, set_err] = useState('');

  const handle_open = async (item) => {
    if (busy_id) return;
    set_busy_id(item.id);
    set_err('');

    try {
      const res = await window.ripple?.open_launcher(item.uri);
      if (res?.ok) {
        on_launched?.(item.label);
      } else {
        set_err(res?.error || `Could not open ${item.label}`);
      }
    } catch (e) {
      set_err(e?.message || `Could not open ${item.label}`);
    } finally {
      set_busy_id('');
    }
  };

  return (
    <div className="launch_wrap">
      <div className="launch_grid">
        {launcher_items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="launch_tile"
            disabled={Boolean(busy_id)}
            title={item.uri}
            onClick={() => handle_open(item)}
          >
            <span className="launch_icon">
              <LauncherIcon id={item.id} />
            </span>
            <span className="launch_name">{item.label}</span>
          </button>
        ))}
      </div>
      {err && <div className="launch_err">{err}</div>}
    </div>
  );
}
