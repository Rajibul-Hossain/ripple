import { describe, expect, it, vi } from 'vitest';
import {
  c_to_f,
  create_weather_svc,
  describe_wmo_code,
  format_temp,
} from '../../src/main/services/weather_svc.js';

function ok_json(body) {
  return Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
  });
}

describe('weather helpers', () => {
  it('converts and rounds Celsius and Fahrenheit temperatures', () => {
    expect(c_to_f(0)).toBe(32);
    expect(c_to_f(25)).toBe(77);
    expect(format_temp(24.6, 'C')).toBe(25);
    expect(format_temp(25, 'F')).toBe(77);
    expect(format_temp(Number.NaN, 'C')).toBeNull();
  });

  it('maps WMO weather codes to concise condition labels', () => {
    expect(describe_wmo_code(0)).toBe('Clear');
    expect(describe_wmo_code(2)).toBe('Partly Cloudy');
    expect(describe_wmo_code(63)).toBe('Rain');
    expect(describe_wmo_code(95)).toBe('Thunderstorm');
    expect(describe_wmo_code(999)).toBe('Unknown');
  });
});

describe('create_weather_svc', () => {
  it('auto-detects location and timezone when weather_location is blank', async () => {
    const fetch_fn = vi.fn((url) => {
      if (url.includes('get.geojs.io')) {
        return ok_json({
          city: 'Kolkata',
          latitude: '22.5726',
          longitude: '88.3639',
          timezone: 'Asia/Kolkata',
        });
      }
      return ok_json({
        timezone: 'Asia/Kolkata',
        current: { temperature_2m: 24.4, weather_code: 0, is_day: 1 },
      });
    });

    const svc = create_weather_svc({ fetch_fn, now_fn: () => 1000 });
    const res = await svc.get_weather({ location: '', unit: 'C' });

    expect(res).toMatchObject({
      ok: true,
      temp: 24,
      unit: 'C',
      label: 'Clear',
      location: 'Kolkata',
      timezone: 'Asia/Kolkata',
      is_day: true,
    });
    expect(fetch_fn).toHaveBeenCalledTimes(2);
  });

  it('geocodes manual locations, caches for TTL, and converts units without refetching', async () => {
    let clock = 5000;
    const fetch_fn = vi.fn((url) => {
      if (url.includes('geocoding-api.open-meteo.com')) {
        return ok_json({
          results: [
            {
              name: 'Tokyo',
              latitude: 35.6895,
              longitude: 139.6917,
              timezone: 'Asia/Tokyo',
            },
          ],
        });
      }
      return ok_json({
        timezone: 'Asia/Tokyo',
        current: { temperature_2m: 10, weather_code: 3, is_day: 0 },
      });
    });

    const svc = create_weather_svc({
      fetch_fn,
      now_fn: () => clock,
      ttl_ms: 60_000,
    });

    const res_c = await svc.get_weather({ location: 'Tokyo', unit: 'C' });
    expect(res_c).toMatchObject({
      ok: true,
      temp: 10,
      unit: 'C',
      label: 'Overcast',
      location: 'Tokyo',
      timezone: 'Asia/Tokyo',
      is_day: false,
    });

    clock += 10_000;
    const res_f = await svc.get_weather({ location: 'tokyo', unit: 'F' });
    expect(res_f.temp).toBe(50);
    expect(res_f.unit).toBe('F');
    expect(fetch_fn).toHaveBeenCalledTimes(2);
  });

  it('returns clean error envelope when a location is not found', async () => {
    const fetch_fn = vi.fn(() => ok_json({ results: [] }));
    const svc = create_weather_svc({ fetch_fn });

    const res = await svc.get_weather({
      location: 'AtlantisFakeCity',
      unit: 'C',
    });
    expect(res.ok).toBe(false);
    expect(res.temp).toBeNull();
    expect(res.error).toContain('Location not found');
  });

  it('falls back to stale cached data when a forced refresh fails offline', async () => {
    let calls = 0;
    const fetch_fn = vi.fn((url) => {
      calls += 1;
      if (calls > 2) return Promise.reject(new Error('Network offline'));
      if (url.includes('geocoding-api.open-meteo.com')) {
        return ok_json({
          results: [
            {
              name: 'London',
              latitude: 51.5,
              longitude: -0.12,
              timezone: 'Europe/London',
            },
          ],
        });
      }
      return ok_json({
        timezone: 'Europe/London',
        current: { temperature_2m: 12, weather_code: 61, is_day: 1 },
      });
    });

    const svc = create_weather_svc({ fetch_fn });
    const first = await svc.get_weather({ location: 'London', unit: 'C' });
    expect(first.ok).toBe(true);

    const retry = await svc.get_weather({
      location: 'London',
      unit: 'C',
      force: true,
    });
    expect(retry.ok).toBe(true);
    expect(retry.temp).toBe(12);
    expect(retry.timezone).toBe('Europe/London');
  });
});
