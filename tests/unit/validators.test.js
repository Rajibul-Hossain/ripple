import { describe, expect, it } from 'vitest';
import { default_settings } from '../../src/shared/defaults.js';
import {
  is_allowed_launcher_uri,
  is_safe_https_url,
  is_valid_color,
  is_valid_display_mode,
  sanitize_settings,
} from '../../src/shared/validators.js';

describe('is_valid_color', () => {
  it('accepts empty strings, hex codes, named CSS colors, and rgb/hsl', () => {
    expect(is_valid_color('')).toBe(true);
    expect(is_valid_color('#000')).toBe(true);
    expect(is_valid_color('#1a2b3c')).toBe(true);
    expect(is_valid_color('yellow')).toBe(true);
    expect(is_valid_color('rgba(0, 0, 0, 0.5)')).toBe(true);
  });

  it('rejects CSS injection payloads and malformed values', () => {
    expect(is_valid_color('red; background: url(https://evil.test)')).toBe(
      false,
    );
    expect(is_valid_color('#12345')).toBe(false);
    expect(is_valid_color('url(evil.png)')).toBe(false);
    expect(is_valid_color(123)).toBe(false);
  });
});

describe('is_safe_https_url', () => {
  it('accepts blank or valid https URLs only', () => {
    expect(is_safe_https_url('')).toBe(true);
    expect(is_safe_https_url('https://images.example.com/bg.jpg')).toBe(true);
    expect(is_safe_https_url('http://insecure.example.com/bg.jpg')).toBe(false);
    expect(is_safe_https_url('javascript:alert(1)')).toBe(false);
    expect(is_safe_https_url('file:///C:/Windows/win.ini')).toBe(false);
  });
});

describe('is_allowed_launcher_uri', () => {
  it('allows only safe desktop and web URI protocols', () => {
    expect(is_allowed_launcher_uri('discord://')).toBe(true);
    expect(is_allowed_launcher_uri('spotify://')).toBe(true);
    expect(is_allowed_launcher_uri('https://github.com')).toBe(true);
    expect(is_allowed_launcher_uri('tel:+123456')).toBe(true);
    expect(is_allowed_launcher_uri('file:///C:/Windows/System32/cmd.exe')).toBe(
      false,
    );
    expect(is_allowed_launcher_uri('javascript:alert(1)')).toBe(false);
  });
});

describe('is_valid_display_mode', () => {
  it('accepts primary, cursor, and numeric display IDs', () => {
    expect(is_valid_display_mode('primary')).toBe(true);
    expect(is_valid_display_mode('cursor')).toBe(true);
    expect(is_valid_display_mode('2528732444')).toBe(true);
    expect(is_valid_display_mode('monitor-1')).toBe(false);
    expect(is_valid_display_mode('')).toBe(false);
  });
});

describe('sanitize_settings', () => {
  it('merges valid partial updates and drops invalid or unknown keys', () => {
    const res = sanitize_settings({
      theme: 'win95',
      notch_mode: true,
      island_color: 'yellow',
      text_color: 'black',
      default_tab: 4,
      standby_mode: true,
      weather_unit: 'F',
      bg_image_url: 'javascript:alert(1)',
      unknown_key: 'dropped',
    });

    expect(res.theme).toBe('win95');
    expect(res.notch_mode).toBe(true);
    expect(res.island_color).toBe('yellow');
    expect(res.text_color).toBe('black');
    expect(res.default_tab).toBe(4);
    expect(res.standby_mode).toBe(true);
    expect(res.weather_unit).toBe('F');
    expect(res.bg_image_url).toBe(default_settings.bg_image_url);
    expect('unknown_key' in res).toBe(false);
  });

  it('rejects out-of-range default_tab and invalid enum values', () => {
    const res = sanitize_settings({
      theme: 'neon_fake',
      notch_mode: 'yes',
      default_tab: 99,
      time_format: '48h',
      global_shortcut: 'Ctrl+Invalid',
      display_mode: 'bad-id',
      border_style: 'glow_fake',
    });

    expect(res).toEqual(default_settings);
  });
});
