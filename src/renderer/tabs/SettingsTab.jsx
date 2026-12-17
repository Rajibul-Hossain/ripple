import { useEffect, useState } from 'react';
import { tabs } from '../../shared/constants.js';
import { border_color_presets } from '../../shared/defaults.js';
import { is_safe_https_url, is_valid_color } from '../../shared/validators.js';
import { use_settings_store } from '../store/use_settings_store.js';

const theme_options = [
  { value: 'default', label: 'Default' },
  { value: 'invisible', label: 'Invisible' },
  { value: 'sleek_black', label: 'Sleek Black' },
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

const provider_options = [
  { value: 'groq', label: 'Groq', default_model: 'llama-3.3-70b-versatile' },
  { value: 'openai', label: 'OpenAI', default_model: 'gpt-4o-mini' },
  { value: 'gemini', label: 'Gemini', default_model: 'gemini-2.5-flash' },
  { value: 'ollama', label: 'Ollama', default_model: 'llama3.2' },
];

function Toggle({ label, checked, on_change }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      className={`settings_toggle${checked ? ' is_on' : ''}`}
      onClick={() => on_change(!checked)}
    />
  );
}

export default function SettingsTab() {
  const settings = use_settings_store((s) => s.settings);
  const api_key_hint = use_settings_store((s) => s.api_key_hint);
  const error = use_settings_store((s) => s.error);
  const update_setting = use_settings_store((s) => s.update_setting);
  const reset_settings = use_settings_store((s) => s.reset_settings);
  const save_api_key = use_settings_store((s) => s.save_api_key);

  const [island_color, set_island_color] = useState(settings.island_color);
  const [text_color, set_text_color] = useState(settings.text_color);
  const [border_color, set_border_color] = useState(settings.border_color);
  const [bg_url, set_bg_url] = useState(settings.bg_image_url);
  const [location, set_location] = useState(settings.weather_location);
  const [ai_model, set_ai_model] = useState(settings.ai_model);
  const [api_key, set_api_key] = useState('');
  const [notice, set_notice] = useState('');

  useEffect(() => {
    set_island_color(settings.island_color);
    set_text_color(settings.text_color);
    set_border_color(settings.border_color);
    set_bg_url(settings.bg_image_url);
    set_location(settings.weather_location);
    set_ai_model(settings.ai_model);
  }, [
    settings.island_color,
    settings.text_color,
    settings.border_color,
    settings.bg_image_url,
    settings.weather_location,
    settings.ai_model,
  ]);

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

  const commit_model = () => {
    const trimmed = ai_model.trim();
    if (trimmed && trimmed !== settings.ai_model) {
      update_setting({ ai_model: trimmed });
    }
  };

  const on_provider_change = (provider) => {
    const preset = provider_options.find((p) => p.value === provider);
    update_setting({
      ai_provider: provider,
      ai_model: preset ? preset.default_model : settings.ai_model,
    });
    set_api_key('');
    set_notice('');
  };

  const on_save_key = async () => {
    const res = await save_api_key(api_key);
    if (res.ok) {
      set_api_key('');
      set_notice(res.hint ? 'API key encrypted and saved' : 'API key cleared');
    }
  };

  const on_reset = async () => {
    await reset_settings();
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
          <span className="settings_label">Default Tab (1-8)</span>
          <select
            aria-label="Default Tab"
            className="settings_select"
            value={settings.default_tab}
            onChange={(e) =>
              update_setting({ default_tab: Number(e.target.value) })
            }
          >
            {tabs.map((tab, idx) => (
              <option key={tab.id} value={idx}>
                {idx + 1}. {tab.label}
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
        <h3 className="settings_group_title">Integrations</h3>

        <div className="settings_row">
          <span className="settings_label">AI Provider</span>
          <select
            aria-label="AI Provider"
            className="settings_select"
            value={settings.ai_provider}
            onChange={(e) => on_provider_change(e.target.value)}
          >
            {provider_options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="settings_row">
          <span className="settings_label">AI Model</span>
          <input
            aria-label="AI Model"
            className="settings_input"
            value={ai_model}
            placeholder="llama-3.3-70b-versatile"
            onChange={(e) => set_ai_model(e.target.value)}
            onBlur={commit_model}
            onKeyDown={on_enter_blur}
          />
        </div>

        <div className="settings_row">
          <span className="settings_label">API Key</span>
          <div className="settings_key_row">
            <input
              type="password"
              aria-label="API Key"
              className="settings_input"
              value={api_key}
              placeholder={api_key_hint || 'Paste API key'}
              onChange={(e) => set_api_key(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') on_save_key();
              }}
            />
            <button
              type="button"
              className="settings_btn"
              onClick={on_save_key}
            >
              {api_key ? 'Save' : 'Clear'}
            </button>
          </div>
        </div>
      </div>

      <div className="settings_footer">
        <span className={`settings_status${error ? ' is_err' : ''}`}>
          {error || notice || 'Changes save automatically'}
        </span>
        <button type="button" className="settings_btn_ghost" onClick={on_reset}>
          Reset
        </button>
      </div>
    </div>
  );
}
