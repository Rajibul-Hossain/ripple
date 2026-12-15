import { describe, expect, it } from 'vitest';
import {
  format_battery_label,
  is_low_battery,
  normalize_battery,
  should_show_battery_alert,
} from '../../src/renderer/hooks/use_battery.js';

describe('normalize_battery', () => {
  it('converts 0..1 floats into clamped integer percentages', () => {
    expect(normalize_battery({ level: 0.846, charging: false })).toEqual({
      supported: true,
      level: 85,
      charging: false,
    });
    expect(normalize_battery({ level: 1.5, charging: true })).toEqual({
      supported: true,
      level: 100,
      charging: true,
    });
    expect(normalize_battery({ level: -0.2, charging: false })).toEqual({
      supported: true,
      level: 0,
      charging: false,
    });
  });

  it('returns unsupported state for missing or malformed input', () => {
    expect(normalize_battery(null)).toEqual({
      supported: false,
      level: null,
      charging: false,
    });
    expect(normalize_battery({ level: Number.NaN })).toEqual({
      supported: false,
      level: null,
      charging: false,
    });
  });
});

describe('format_battery_label', () => {
  it('formats supported levels and falls back to --% otherwise', () => {
    expect(
      format_battery_label({ supported: true, level: 74, charging: false }),
    ).toBe('74%');
    expect(
      format_battery_label({ supported: false, level: null, charging: false }),
    ).toBe('--%');
    expect(format_battery_label(null)).toBe('--%');
  });
});

describe('low battery alert evaluation', () => {
  it('triggers only when unplugged, enabled, and at or below threshold', () => {
    const low = { supported: true, level: 18, charging: false };
    const plugged = { supported: true, level: 12, charging: true };
    const healthy = { supported: true, level: 45, charging: false };

    expect(is_low_battery(low, { enabled: true, threshold: 20 })).toBe(true);
    expect(is_low_battery(low, { enabled: false, threshold: 20 })).toBe(false);
    expect(is_low_battery(plugged, { enabled: true, threshold: 20 })).toBe(
      false,
    );
    expect(is_low_battery(healthy, { enabled: true, threshold: 20 })).toBe(
      false,
    );
  });

  it('respects user dismissal until reset', () => {
    const low = { supported: true, level: 15, charging: false };
    expect(
      should_show_battery_alert(low, { enabled: true, dismissed: false }),
    ).toBe(true);
    expect(
      should_show_battery_alert(low, { enabled: true, dismissed: true }),
    ).toBe(false);
  });
});
