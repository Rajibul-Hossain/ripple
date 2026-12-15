import { describe, expect, it, vi } from 'vitest';
import {
  fetch_weather_safe,
  format_temp_badge,
  format_temp_full,
} from '../../src/renderer/hooks/use_weather.js';

describe('weather formatting helpers', () => {
  it('formats valid temperatures and handles missing readings', () => {
    expect(format_temp_badge({ temp: 28, unit: 'C' })).toBe('28°');
    expect(format_temp_full({ temp: 28, unit: 'C' })).toBe('28°C');
    expect(format_temp_full({ temp: 82, unit: 'F' })).toBe('82°F');
    expect(format_temp_badge({ temp: null, unit: 'C' })).toBe('--°');
    expect(format_temp_full(null)).toBe('--°');
  });
});

describe('fetch_weather_safe', () => {
  it('returns weather payload including timezone from IPC bridge', async () => {
    const api = {
      get_weather: vi.fn().mockResolvedValue({
        ok: true,
        temp: 26,
        unit: 'C',
        label: 'Clear',
        location: 'Kolkata',
        timezone: 'Asia/Kolkata',
      }),
    };

    const res = await fetch_weather_safe(api, {
      location: 'Kolkata',
      unit: 'C',
    });
    expect(api.get_weather).toHaveBeenCalledWith({
      location: 'Kolkata',
      unit: 'C',
      force: false,
    });
    expect(res).toMatchObject({
      ok: true,
      temp: 26,
      location: 'Kolkata',
      timezone: 'Asia/Kolkata',
    });
  });

  it('returns safe fallback envelope when IPC throws or bridge is absent', async () => {
    const missing = await fetch_weather_safe(null, { unit: 'F' });
    expect(missing.ok).toBe(false);
    expect(missing.unit).toBe('F');

    const failing = await fetch_weather_safe(
      { get_weather: vi.fn().mockRejectedValue(new Error('IPC offline')) },
      { location: 'Tokyo', unit: 'C' },
    );
    expect(failing.ok).toBe(false);
    expect(failing.error).toBe('IPC offline');
  });
});
