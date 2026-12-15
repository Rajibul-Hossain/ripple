import { useEffect, useState } from 'react';
import {
  detect_brand_meta,
  max_launcher_pins,
  pin_color_swatches,
} from '../../shared/launcher_presets.js';
import { use_launchers } from '../hooks/use_launchers.js';

function LauncherIcon({ id }) {
  if (id === 'spotify') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="9.2"
          stroke="currentColor"
          strokeWidth="1.9"
        />
        <path
          d="M7.5 9.8c3-.8 6.5-.5 9.2.9M8.3 13c2.4-.6 5.2-.3 7.3.7M9.2 16c1.8-.4 3.8-.2 5.4.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (id === 'discord') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M8.5 7.5c2.3-.5 4.7-.5 7 0l1.4 1.3c1.2 2.4 1.6 5.1 1.1 7.7-1.5 1.1-3.1 1.7-4.7 2l-.9-1.5m-1.8 0-.9 1.5c-1.6-.3-3.2-.9-4.7-2-.5-2.6-.1-5.3 1.1-7.7L8.5 7.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="9.6" cy="13.2" r="1.2" fill="currentColor" />
        <circle cx="14.4" cy="13.2" r="1.2" fill="currentColor" />
      </svg>
    );
  }

  if (id === 'youtube') {
    return (
      <svg
        width="15"
        height="15"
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
          strokeWidth="1.9"
        />
        <path d="M10.2 9.4 15.2 12l-5 2.6V9.4Z" fill="currentColor" />
      </svg>
    );
  }

  if (id === 'github') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M9 18.5c-3.5 1-3.5-1.8-5-2.2m10 4v-3.1c0-.9-.3-1.5-.9-1.9 2.7-.3 5.4-1.3 5.4-5.8 0-1.3-.5-2.3-1.2-3.1.1-.3.5-1.5-.1-3.1 0 0-1-.3-3.2 1.2a11 11 0 0 0-6 0C5.8 3 4.8 3.3 4.8 3.3c-.6 1.6-.2 2.8-.1 3.1-.8.8-1.2 1.8-1.2 3.1 0 4.5 2.7 5.5 5.4 5.8-.5.4-.8 1-.9 1.9v3.1"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (id === 'gmail') {
    return (
      <svg
        width="15"
        height="15"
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
          strokeWidth="1.9"
        />
        <path
          d="m4.5 7 7.5 5.5L19.5 7"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (id === 'whatsapp') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M5.2 18.8 6.4 15A7.6 7.6 0 1 1 9 17.6l-3.8 1.2Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 9.8c.3 1.8 1.9 3.4 3.7 3.7"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (id === 'spark') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 3.2 14.3 9.7 20.8 12l-6.5 2.3L12 20.8l-2.3-6.5L3.2 12l6.5-2.3L12 3.2Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (id === 'code') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M8.5 8 4 12l4.5 4M15.5 8 20 12l-4.5 4M13.5 6l-3 12"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (id === 'doc') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M7 4h7l4 4v12H7V4Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M10 12h5M10 16h5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (id === 'media') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3.5"
          y="5"
          width="17"
          height="14"
          rx="2.6"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path d="M10.2 9.2 15 12l-4.8 2.8V9.2Z" fill="currentColor" />
      </svg>
    );
  }

  if (id === 'social') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M16 12v1.2a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.2 6.9"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M3.8 12h16.4M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5M12 3.5C9.6 5.8 8.4 8.7 8.4 12s1.2 6.2 3.6 8.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export default function LaunchersTab({ is_active = true, on_launched }) {
  const {
    pins,
    busy,
    err,
    set_err,
    add_pin,
    remove_pin,
    move_pin,
    reset_pins,
  } = use_launchers();

  const [editing, set_editing] = useState(false);
  const [adding, set_adding] = useState(false);
  const [launching_id, set_launching_id] = useState('');
  const [label, set_label] = useState('');
  const [uri, set_uri] = useState('');
  const [picked_color, set_picked_color] = useState('');

  useEffect(() => {
    if (!is_active) {
      set_adding(false);
      set_editing(false);
      set_err('');
    }
  }, [is_active, set_err]);

  const detected = detect_brand_meta(uri, label);
  const active_color = picked_color || detected.color;

  const handle_open = async (pin) => {
    if (editing || launching_id) return;
    set_launching_id(pin.id);
    set_err('');
    try {
      const res = await window.ripple?.open_launcher(pin.uri);
      if (res?.ok) {
        on_launched?.(pin.label);
      } else {
        set_err(res?.error || `Could not open ${pin.label}`);
      }
    } catch (ex) {
      set_err(ex?.message || `Could not open ${pin.label}`);
    } finally {
      set_launching_id('');
    }
  };

  const handle_submit_pin = async (e) => {
    e.preventDefault();
    if (busy) return;
    const res = await add_pin({
      label,
      uri,
      icon: detected.icon,
      color: active_color,
    });
    if (res.ok) {
      set_label('');
      set_uri('');
      set_picked_color('');
      set_adding(false);
    }
  };

  if (adding) {
    return (
      <div className="launch_wrap" data-no-swipe="true">
        <div className="launch_head">
          <span className="launch_title">New Pin</span>
          <button
            type="button"
            className="launch_chip_btn"
            onClick={() => {
              set_adding(false);
              set_err('');
            }}
          >
            Back
          </button>
        </div>

        <form className="launch_form" onSubmit={handle_submit_pin}>
          <div className="launch_form_row">
            <span
              className="launch_icon"
              style={{ '--pin-color': active_color }}
            >
              <LauncherIcon id={detected.icon} />
            </span>
            <input
              type="text"
              aria-label="Launcher name"
              className="launch_input"
              value={label}
              maxLength={24}
              placeholder="Name (e.g. Notion)"
              onChange={(e) => {
                set_label(e.target.value);
                if (err) set_err('');
              }}
            />
          </div>

          <input
            type="text"
            aria-label="Launcher URL or app URI"
            className="launch_input"
            value={uri}
            placeholder="URL or URI (e.g. notion.so, spotify://)"
            onChange={(e) => {
              set_uri(e.target.value);
              if (err) set_err('');
            }}
          />

          <div className="launch_swatches">
            <div
              className="launch_swatch_list"
              role="group"
              aria-label="Pin accent color"
            >
              {pin_color_swatches.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select color ${hex}`}
                  className={`launch_swatch${active_color === hex ? ' is_active' : ''}`}
                  style={{ backgroundColor: hex }}
                  onClick={() => set_picked_color(hex)}
                />
              ))}
            </div>

            <button
              type="submit"
              className="launch_chip_btn is_primary"
              disabled={busy || !label.trim() || !uri.trim()}
            >
              Pin
            </button>
          </div>
        </form>

        {err && <div className="launch_err">{err}</div>}
      </div>
    );
  }

  return (
    <div className="launch_wrap" data-no-swipe={editing ? 'true' : undefined}>
      <div className="launch_head">
        <span className="launch_title">
          {editing
            ? `Edit Pins (${pins.length}/${max_launcher_pins})`
            : 'Launchers'}
        </span>
        <div className="launch_actions" data-no-swipe="true">
          {editing && (
            <>
              <button
                type="button"
                className="launch_chip_btn is_primary"
                disabled={busy || pins.length >= max_launcher_pins}
                onClick={() => {
                  set_err('');
                  set_adding(true);
                }}
              >
                + Add
              </button>
              <button
                type="button"
                className="launch_chip_btn"
                disabled={busy}
                onClick={() => reset_pins()}
              >
                Reset
              </button>
            </>
          )}
          <button
            type="button"
            className="launch_chip_btn"
            onClick={() => {
              set_editing((prev) => !prev);
              set_err('');
            }}
          >
            {editing ? 'Done' : 'Edit'}
          </button>
        </div>
      </div>

      {pins.length === 0 ? (
        <div className="launch_empty">No pins yet — click Edit to add one</div>
      ) : (
        <div className="launch_grid">
          {pins.map((pin, idx) => (
            <div
              key={pin.id}
              role={editing ? undefined : 'button'}
              tabIndex={editing ? undefined : 0}
              className={`launch_tile${editing ? ' is_editing' : ''}`}
              style={{ '--pin-color': pin.color }}
              title={pin.uri}
              onClick={() => handle_open(pin)}
              onKeyDown={(e) => {
                if (!editing && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  handle_open(pin);
                }
              }}
            >
              {editing && (
                <div className="launch_edit_bar">
                  <div className="launch_edit_group">
                    <button
                      type="button"
                      className="launch_mini_btn"
                      aria-label={`Move ${pin.label} left`}
                      disabled={busy || idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        move_pin(pin.id, -1);
                      }}
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      className="launch_mini_btn"
                      aria-label={`Move ${pin.label} right`}
                      disabled={busy || idx === pins.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        move_pin(pin.id, 1);
                      }}
                    >
                      ›
                    </button>
                  </div>
                  <button
                    type="button"
                    className="launch_mini_btn is_del"
                    aria-label={`Remove ${pin.label}`}
                    disabled={busy}
                    onClick={(e) => {
                      e.stopPropagation();
                      remove_pin(pin.id);
                    }}
                  >
                    ×
                  </button>
                </div>
              )}

              <span className="launch_icon">
                <LauncherIcon id={pin.icon} />
              </span>
              <span className="launch_name">{pin.label}</span>
            </div>
          ))}
        </div>
      )}

      {err && <div className="launch_err">{err}</div>}
    </div>
  );
}
