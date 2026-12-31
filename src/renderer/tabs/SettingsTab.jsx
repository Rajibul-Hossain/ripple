import { useEffect, useState } from 'react';
import { tabs } from '../../shared/constants.js';
import { border_color_presets, locked_tab_ids } from '../../shared/defaults.js';
import {
  is_safe_https_url,
  is_valid_color,
  resolve_visible_tabs,
  sanitize_tab_order,
} from '../../shared/validators.js';
import { TabGlyph } from '../components/TabDock.jsx';
import { use_settings_store } from '../store/use_settings_store.js';

const tab_by_id = new Map(tabs.map((tab) => [tab.id, tab]));
const canonical_index_by_id = new Map(tabs.map((tab, idx) => [tab.id, idx]));
const locked_set = new Set(locked_tab_ids);

const theme_options = [
  { value: 'default', label: 'Default' },
  { value: 'milky_glass', label: 'Milky Glass' },
  { value: 'botanical_frost', label: 'Botanical Frost' },
  { value: 'clay_soft', label: 'Soft Clay' },
  { value: 'amber_crt', label: 'Amber Terminal' },
  { value: 'sleek_black', label: 'Sleek Black' },
  { value: 'invisible', label: 'Invisible' },
  { value: 'win95', label: 'Windows 95' },
];

const border_style_options = [
  { value: 'off', label: 'Off' },
  { value: 'solid', label: 'Solid' },
  { value: 'orbit', label: 'Orbit Glow' },
  { value: 'rainbow', label: 'Rainbow' },
  { value: 'pulse', label: 'Pulse' },
];

const border_speed_options = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
];

const shortcut_options = [
  { value: 'off', label: 'Off' },
  { value: 'CommandOrControl+Shift+Space', label: 'Ctrl + Shift + Space' },
  { value: 'Alt+Space', label: 'Alt + Space' },
  { value: 'Alt+R', label: 'Alt + R' },
  { value: 'CommandOrControl+Alt+R', label: 'Ctrl + Alt + R' },
];

const vision_shortcut_options = [
  { value: 'off', label: 'Off' },
  { value: 'Alt+Shift+V', label: 'Alt + Shift + V' },
  { value: 'CommandOrControl+Alt+V', label: 'Ctrl + Alt + V' },
  { value: 'Alt+Shift+S', label: 'Alt + Shift + S' },
  { value: 'Alt+V', label: 'Alt + V' },
];

function Toggle({ label, checked, disabled = false, on_change }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      className={`settings_toggle${checked ? ' is_on' : ''}`}
      onClick={() => !disabled && on_change(!checked)}
    />
  );
}

function get_update_copy(update_state) {
  if (!update_state) return { btn: 'Check for Updates', busy: false, msg: '' };
  switch (update_state.status) {
    case 'checking':
      return { btn: 'Checking...', busy: true, msg: 'Checking for updates...' };
    case 'downloading':
      return {
        btn: 'Downloading...',
        busy: true,
        msg: 'Downloading update in background...',
      };
    case 'ready':
      return {
        btn: 'Restart to Update',
        busy: false,
        msg: `${update_state.release_name || 'Update'} ready to install`,
      };
    case 'up_to_date':
      return {
        btn: 'Check for Updates',
        busy: false,
        msg: `Ripple v${update_state.current_version} is up to date`,
      };
    case 'unsupported':
      return {
        btn: 'Check for Updates',
        busy: false,
        msg: 'Auto-updates available in installed builds',
      };
    case 'error':
      return {
        btn: 'Retry Update',
        busy: false,
        msg: update_state.error || 'Update check failed',
      };
    default:
      return { btn: 'Check for Updates', busy: false, msg: '' };
  }
}

export default function SettingsTab({ on_open_whats_new = null }) {
  const settings = use_settings_store((s) => s.settings);
  const error = use_settings_store((s) => s.error);
  const update_setting = use_settings_store((s) => s.update_setting);
  const reset_settings = use_settings_store((s) => s.reset_settings);

  const [island_color, set_island_color] = useState(settings.island_color);
  const [text_color, set_text_color] = useState(settings.text_color);
  const [border_color, set_border_color] = useState(settings.border_color);
  const [bg_url, set_bg_url] = useState(settings.bg_image_url);
  const [location, set_location] = useState(settings.weather_location);
  const [displays, set_displays] = useState([]);
  const [app_version, set_app_version] = useState('');
  const [update_state, set_update_state] = useState(null);
  const [shortcut_err, set_shortcut_err] = useState('');
  const [vision_shortcut_err, set_vision_shortcut_err] = useState('');
  const [notice, set_notice] = useState('');

  useEffect(() => {
    set_island_color(settings.island_color);
    set_text_color(settings.text_color);
    set_border_color(settings.border_color);
    set_bg_url(settings.bg_image_url);
    set_location(settings.weather_location);
  }, [
    settings.island_color,
    settings.text_color,
    settings.border_color,
    settings.bg_image_url,
    settings.weather_location,
  ]);

  useEffect(() => {
    let active = true;
    window.ripple?.get_app_version?.().then((ver) => {
      if (active && typeof ver === 'string') set_app_version(ver);
    });
    window.ripple?.get_displays?.().then((list) => {
      if (active && Array.isArray(list)) set_displays(list);
    });
    window.ripple?.get_update_state?.().then((st) => {
      if (active && st) set_update_state(st);
    });
    const unsub_update = window.ripple?.on_update_state?.((st) => {
      if (active && st) set_update_state(st);
    });
    return () => {
      active = false;
      unsub_update?.();
    };
  }, []);

  useEffect(() => {
    let active = true;
    window.ripple?.get_shortcut_status?.().then((st) => {
      if (!active || !st) return;
      set_shortcut_err(st.error || '');
    });
    return () => {
      active = false;
    };
  }, [settings.global_shortcut]);

  useEffect(() => {
    let active = true;
    window.ripple?.get_vision_shortcut_status?.().then((st) => {
      if (!active || !st) return;
      set_vision_shortcut_err(st.error || '');
    });
    return () => {
      active = false;
    };
  }, [settings.vision_shortcut]);

  const on_color_change = (field, raw, set_local) => {
    set_local(raw);
    if (is_valid_color(raw)) {
      update_setting({ [field]: raw.trim() });
    }
  };

  const commit_bg_url = () => {
    const trimmed = bg_url.trim();
    if (!is_safe_https_url(trimmed)) {
      set_notice('Background URL must start with https://');
      return;
    }
    set_notice('');
    if (trimmed !== settings.bg_image_url) {
      update_setting({ bg_image_url: trimmed });
    }
  };

  const commit_location = () => {
    const trimmed = location.trim();
    if (trimmed !== settings.weather_location) {
      update_setting({ weather_location: trimmed });
    }
  };

  const on_shortcut_change = async (val) => {
    set_notice('');
    await update_setting({ global_shortcut: val });
    const st = await window.ripple?.get_shortcut_status?.();
    set_shortcut_err(st?.error || '');
  };

  const on_vision_shortcut_change = async (val) => {
    set_notice('');
    await update_setting({ vision_shortcut: val });
    const st = await window.ripple?.get_vision_shortcut_status?.();
    set_vision_shortcut_err(st?.error || '');
  };

  const ordered_ids = sanitize_tab_order(settings.tab_order);
  const hidden_set = new Set(settings.hidden_tabs ?? []);
  const visible_tabs = resolve_visible_tabs(ordered_ids, settings.hidden_tabs);

  const on_move_tab = (tab_id, delta) => {
    const idx = ordered_ids.indexOf(tab_id);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= ordered_ids.length) return;
    const next_order = [...ordered_ids];
    [next_order[idx], next_order[target]] = [
      next_order[target],
      next_order[idx],
    ];
    update_setting({ tab_order: next_order });
  };

  const on_toggle_tab_visible = (tab_id, visible) => {
    if (locked_set.has(tab_id)) return;
    const next_hidden = new Set(hidden_set);
    if (visible) {
      next_hidden.delete(tab_id);
    } else {
      next_hidden.add(tab_id);
    }
    const hidden_list = Array.from(next_hidden);
    const patch = { hidden_tabs: hidden_list };

    const current_def_id = tabs[settings.default_tab]?.id;
    if (!visible && current_def_id === tab_id) {
      const next_vis = resolve_visible_tabs(ordered_ids, hidden_list);
      const fallback_idx = canonical_index_by_id.get(next_vis[0]?.id);
      if (Number.isInteger(fallback_idx)) {
        patch.default_tab = fallback_idx;
      }
    }

    update_setting(patch);
  };

  const on_update_action = async () => {
    set_notice('');
    if (update_state?.status === 'ready') {
      await window.ripple?.install_update?.();
      return;
    }
    await window.ripple?.check_updates?.();
  };

  const on_reset = async () => {
    await reset_settings();
    const [st, vst] = await Promise.all([
      window.ripple?.get_shortcut_status?.(),
      window.ripple?.get_vision_shortcut_status?.(),
    ]);
    set_shortcut_err(st?.error || '');
    set_vision_shortcut_err(vst?.error || '');
    set_notice('Settings reset to defaults');
  };

  const on_enter_blur = (e) => {
    if (e.key === 'Enter') e.currentTarget.blur();
  };

  const border_on = settings.border_style !== 'off';
  const border_animated =
    settings.border_style === 'orbit' ||
    settings.border_style === 'rainbow' ||
    settings.border_style === 'pulse';
  const show_border_color = border_on && settings.border_style !== 'rainbow';

  const update_copy = get_update_copy(update_state);
  const update_err = update_state?.status === 'error' ? update_copy.msg : '';
  const status_err = error || shortcut_err || vision_shortcut_err || update_err;
  const status_info =
    notice ||
    (update_state?.status &&
    update_state.status !== 'idle' &&
    update_state.status !== 'unsupported'
      ? update_copy.msg
      : '');

  const active_default_tab = visible_tabs.some(
    (tab) => canonical_index_by_id.get(tab.id) === settings.default_tab,
  )
    ? settings.default_tab
    : (canonical_index_by_id.get(visible_tabs[0]?.id) ?? 0);

  return (
    <div className="settings_wrap">
      <div className="settings_group">
        <h3 className="settings_group_title">General</h3>

        <div className="settings_row">
          <span className="settings_label">12/24 Hour Format</span>
          <div className="settings_segmented">
            <button
              type="button"
              className={`settings_seg_btn${settings.time_format === '12h' ? ' is_active' : ''}`}
              onClick={() => update_setting({ time_format: '12h' })}
            >
              12h
            </button>
            <button
              type="button"
              className={`settings_seg_btn${settings.time_format === '24h' ? ' is_active' : ''}`}
              onClick={() => update_setting({ time_format: '24h' })}
            >
              24h
            </button>
          </div>
        </div>

        <div className="settings_row">
          <span className="settings_label">Default Tab</span>
          <select
            aria-label="Default Tab"
            className="settings_select"
            value={active_default_tab}
            onChange={(e) =>
              update_setting({ default_tab: Number(e.target.value) })
            }
          >
            {visible_tabs.map((tab, idx) => (
              <option key={tab.id} value={canonical_index_by_id.get(tab.id)}>
                {idx + 1}. {tab.label}
              </option>
            ))}
          </select>
        </div>

        <div className="settings_row">
          <span className="settings_label">Global Shortcut</span>
          <select
            aria-label="Global Shortcut"
            className="settings_select"
            value={settings.global_shortcut}
            onChange={(e) => on_shortcut_change(e.target.value)}
          >
            {shortcut_options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="settings_row">
          <span className="settings_label">Vision Shortcut</span>
          <select
            aria-label="Vision Shortcut"
            className="settings_select"
            value={settings.vision_shortcut || 'Alt+Shift+V'}
            onChange={(e) => on_vision_shortcut_change(e.target.value)}
          >
            {vision_shortcut_options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="settings_row">
          <span className="settings_label">Display</span>
          <select
            aria-label="Display"
            className="settings_select"
            value={settings.display_mode}
            onChange={(e) => update_setting({ display_mode: e.target.value })}
          >
            <option value="primary">Primary Monitor</option>
            <option value="cursor">Follow Cursor</option>
            {displays.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="settings_row">
          <span className="settings_label">Launch at Startup</span>
          <Toggle
            label="Launch at Startup"
            checked={settings.auto_start}
            on_change={(val) => update_setting({ auto_start: val })}
          />
        </div>
      </div>

      <div className="settings_group">
        <h3 className="settings_group_title">Tabs &amp; Dock</h3>

        <div className="settings_row">
          <span className="settings_label">Bottom Navigation Dock</span>
          <Toggle
            label="Bottom Navigation Dock"
            checked={Boolean(settings.show_tab_dock)}
            on_change={(val) => update_setting({ show_tab_dock: val })}
          />
        </div>

        <div className="settings_tab_list" data-no-swipe="true">
          {ordered_ids.map((tab_id, idx) => {
            const tab = tab_by_id.get(tab_id);
            if (!tab) return null;
            const is_locked = locked_set.has(tab_id);
            const is_visible = is_locked || !hidden_set.has(tab_id);

            return (
              <div
                key={tab_id}
                className={`settings_tab_item${is_visible ? '' : ' is_hidden'}`}
              >
                <div className="settings_tab_info">
                  <span className="settings_tab_icon">
                    <TabGlyph id={tab_id} size={12} />
                  </span>
                  <span className="settings_tab_name">{tab.label}</span>
                  {is_locked && (
                    <span className="settings_tab_lock">Always on</span>
                  )}
                </div>

                <div className="settings_tab_controls">
                  <button
                    type="button"
                    className="settings_tab_move_btn"
                    aria-label={`Move ${tab.label} up`}
                    title="Move up"
                    disabled={idx === 0}
                    onClick={() => on_move_tab(tab_id, -1)}
                  >
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                      <path
                        d="M3 7.5 6 4.5l3 3"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="settings_tab_move_btn"
                    aria-label={`Move ${tab.label} down`}
                    title="Move down"
                    disabled={idx === ordered_ids.length - 1}
                    onClick={() => on_move_tab(tab_id, 1)}
                  >
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                      <path
                        d="M3 4.5 6 7.5l3-3"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <Toggle
                    label={`Show ${tab.label} tab`}
                    checked={is_visible}
                    disabled={is_locked}
                    on_change={(val) => on_toggle_tab_visible(tab_id, val)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="settings_group">
        <h3 className="settings_group_title">Island Style</h3>

        <div className="settings_row">
          <span className="settings_label">Theme</span>
          <select
            aria-label="Theme"
            className="settings_select"
            value={settings.theme}
            onChange={(e) => update_setting({ theme: e.target.value })}
          >
            {theme_options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="settings_row">
          <span className="settings_label">Notch Mode (Top Bezel)</span>
          <Toggle
            label="Notch Mode (Top Bezel)"
            checked={settings.notch_mode}
            on_change={(val) => update_setting({ notch_mode: val })}
          />
        </div>

        <div className="settings_row">
          <span className="settings_label">Border Animation</span>
          <select
            aria-label="Border Animation"
            className="settings_select"
            value={settings.border_style}
            onChange={(e) => update_setting({ border_style: e.target.value })}
          >
            {border_style_options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {show_border_color && (
          <div className="settings_row">
            <span className="settings_label">Border Color</span>
            <div className="settings_color_stack" data-no-swipe="true">
              <div className="settings_swatches">
                {border_color_presets.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Border color ${hex}`}
                    className={`settings_swatch${settings.border_color.toLowerCase() === hex ? ' is_active' : ''}`}
                    style={{ backgroundColor: hex }}
                    onClick={() => update_setting({ border_color: hex })}
                  />
                ))}
              </div>
              <input
                aria-label="Border Color"
                className="settings_input settings_color_input"
                value={border_color}
                placeholder="#38bdf8"
                onChange={(e) =>
                  on_color_change(
                    'border_color',
                    e.target.value,
                    set_border_color,
                  )
                }
              />
            </div>
          </div>
        )}

        {border_animated && (
          <div className="settings_row">
            <span className="settings_label">Border Speed</span>
            <div className="settings_segmented">
              {border_speed_options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`settings_seg_btn${settings.border_speed === opt.value ? ' is_active' : ''}`}
                  onClick={() => update_setting({ border_speed: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="settings_row">
          <span className="settings_label">Hide When Inactive</span>
          <Toggle
            label="Hide When Inactive"
            checked={settings.hide_inactive}
            on_change={(val) => update_setting({ hide_inactive: val })}
          />
        </div>
      </div>

      <div className="settings_group">
        <h3 className="settings_group_title">Colors &amp; Assets</h3>

        <div className="settings_row">
          <span className="settings_label">Island Color</span>
          <input
            aria-label="Island Color"
            className="settings_input"
            value={island_color}
            placeholder="#000000 or yellow"
            onChange={(e) =>
              on_color_change('island_color', e.target.value, set_island_color)
            }
          />
        </div>

        <div className="settings_row">
          <span className="settings_label">Text Color</span>
          <input
            aria-label="Text Color"
            className="settings_input"
            value={text_color}
            placeholder="#fafafa or black"
            onChange={(e) =>
              on_color_change('text_color', e.target.value, set_text_color)
            }
          />
        </div>

        <div className="settings_row">
          <span className="settings_label">Background Image URL</span>
          <input
            aria-label="Background Image URL"
            className="settings_input"
            value={bg_url}
            placeholder="https://..."
            onChange={(e) => set_bg_url(e.target.value)}
            onBlur={commit_bg_url}
            onKeyDown={on_enter_blur}
          />
        </div>
      </div>

      <div className="settings_group">
        <h3 className="settings_group_title">Features</h3>

        <div className="settings_row">
          <span className="settings_label">Ripple Lookup</span>
          <Toggle
            label="Ripple Lookup"
            checked={settings.lookup_enabled}
            on_change={(val) => update_setting({ lookup_enabled: val })}
          />
        </div>

        <div className="settings_row">
          <span className="settings_label">Hide in Fullscreen</span>
          <Toggle
            label="Hide in Fullscreen"
            checked={settings.hide_fullscreen}
            on_change={(val) => update_setting({ hide_fullscreen: val })}
          />
        </div>

        <div className="settings_row">
          <span className="settings_label">Track-Change Peek</span>
          <Toggle
            label="Track-Change Peek"
            checked={settings.track_peek}
            on_change={(val) => update_setting({ track_peek: val })}
          />
        </div>

        <div className="settings_row">
          <span className="settings_label">Low Battery Alerts</span>
          <Toggle
            label="Low Battery Alerts"
            checked={settings.low_battery_alerts}
            on_change={(val) => update_setting({ low_battery_alerts: val })}
          />
        </div>

        <div className="settings_row">
          <span className="settings_label">Standby Mode</span>
          <Toggle
            label="Standby Mode"
            checked={settings.standby_mode}
            on_change={(val) => update_setting({ standby_mode: val })}
          />
        </div>

        <div className="settings_row">
          <span className="settings_label">Large Standby Mode</span>
          <Toggle
            label="Large Standby Mode"
            checked={settings.large_standby}
            on_change={(val) => update_setting({ large_standby: val })}
          />
        </div>
      </div>

      <div className="settings_group">
        <h3 className="settings_group_title">Weather</h3>

        <div className="settings_row">
          <span className="settings_label">Location</span>
          <input
            aria-label="Weather Location"
            className="settings_input"
            value={location}
            placeholder="Auto (or city, e.g. Kolkata)"
            onChange={(e) => set_location(e.target.value)}
            onBlur={commit_location}
            onKeyDown={on_enter_blur}
          />
        </div>

        <div className="settings_row">
          <span className="settings_label">Unit</span>
          <div className="settings_segmented">
            <button
              type="button"
              className={`settings_seg_btn${settings.weather_unit === 'C' ? ' is_active' : ''}`}
              onClick={() => update_setting({ weather_unit: 'C' })}
            >
              °C
            </button>
            <button
              type="button"
              className={`settings_seg_btn${settings.weather_unit === 'F' ? ' is_active' : ''}`}
              onClick={() => update_setting({ weather_unit: 'F' })}
            >
              °F
            </button>
          </div>
        </div>
      </div>

      <div className="settings_group">
        <h3 className="settings_group_title">About &amp; Updates</h3>

        <div className="settings_row">
          <span className="settings_label">
            Ripple {app_version ? `v${app_version}` : ''}
          </span>
          <div className="settings_row_actions">
            {typeof on_open_whats_new === 'function' && (
              <button
                type="button"
                className="settings_btn_ghost"
                onClick={() => on_open_whats_new()}
              >
                What&apos;s New
              </button>
            )}
            <button
              type="button"
              className={
                update_state?.status === 'ready'
                  ? 'settings_btn'
                  : 'settings_btn_ghost'
              }
              disabled={update_copy.busy}
              onClick={on_update_action}
            >
              {update_copy.btn}
            </button>
          </div>
        </div>
      </div>

      <div className="settings_footer">
        <span className={`settings_status${status_err ? ' is_err' : ''}`}>
          {status_err || status_info || 'Changes save automatically'}
        </span>
        <button type="button" className="settings_btn_ghost" onClick={on_reset}>
          Reset
        </button>
      </div>
    </div>
  );
}
