import { describe, expect, it } from 'vitest';
import {
  detect_battery_event,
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

describe('detect_battery_event', () => {
  it('stays silent on startup and marks already-full batteries as notified', () => {
    const boot_charging = detect_battery_event(
      null,
      { supported: true, level: 72, charging: true },
      false,
    );
    expect(boot_charging).toEqual({
      event: null,
      clear_event: false,
      full_notified: false,
    });

    const boot_full = detect_battery_event(
      null,
      { supported: true, level: 100, charging: true },
      false,
    );
    expect(boot_full).toEqual({
      event: null,
      clear_event: false,
      full_notified: true,
    });
  });

  it('does not emit one-shot toast while charging below 100 percent', () => {
    const plug_in = detect_battery_event(
      { supported: true, level: 64, charging: false },
      { supported: true, level: 64, charging: true },
      false,
    );
    expect(plug_in).toEqual({
      event: null,
      clear_event: false,
      full_notified: false,
    });

    const tick = detect_battery_event(
      { supported: true, level: 64, charging: true },
      { supported: true, level: 65, charging: true },
      false,
    );
    expect(tick).toEqual({
      event: null,
      clear_event: false,
      full_notified: false,
    });
  });

  it('emits full_charge strictly once at 100 percent and resets on unplug', () => {
    const hit_full = detect_battery_event(
      { supported: true, level: 99, charging: true },
      { supported: true, level: 100, charging: true },
      false,
    );
    expect(hit_full.event).toMatchObject({
      kind: 'full_charge',
      label: 'Fully Charged',
      detail: '100%',
      level: 100,
    });
    expect(hit_full.full_notified).toBe(true);

    const repeat = detect_battery_event(
      { supported: true, level: 100, charging: true },
      { supported: true, level: 100, charging: true },
      true,
    );
    expect(repeat.event).toBeNull();
    expect(repeat.full_notified).toBe(true);

    const unplug = detect_battery_event(
      { supported: true, level: 100, charging: true },
      { supported: true, level: 100, charging: false },
      true,
    );
    expect(unplug).toEqual({
      event: null,
      clear_event: true,
      full_notified: false,
    });
  });
});
