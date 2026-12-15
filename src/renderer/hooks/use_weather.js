import { useCallback, useEffect, useRef, useState } from 'react';

const refresh_interval_ms = 15 * 60 * 1000;

export const empty_weather = Object.freeze({
  ok: false,
  temp: null,
  unit: 'C',
  label: '',
  code: null,
  is_day: true,
  location: '',
  timezone: '',
  error: '',
});

export function format_temp_badge(weather) {
  if (!weather || !Number.isFinite(weather.temp)) return '--°';
  return `${weather.temp}°`;
}

export function format_temp_full(weather) {
  if (!weather || !Number.isFinite(weather.temp)) return '--°';
  return `${weather.temp}°${weather.unit === 'F' ? 'F' : 'C'}`;
}

export async function fetch_weather_safe(
  api,
  { location = '', unit = 'C', force = false } = {},
) {
  if (!api?.get_weather) {
    return { ...empty_weather, unit: unit === 'F' ? 'F' : 'C' };
  }

  try {
    const res = await api.get_weather({ location, unit, force });
    if (!res || typeof res !== 'object') {
      return {
        ...empty_weather,
        unit: unit === 'F' ? 'F' : 'C',
        error: 'Invalid weather response',
      };
    }
    return { ...empty_weather, ...res };
  } catch (err) {
    return {
      ...empty_weather,
      unit: unit === 'F' ? 'F' : 'C',
      error: err?.message || 'Failed to fetch weather',
    };
  }
}

export function use_weather({
  location = '',
  unit = 'C',
  enabled = true,
} = {}) {
  const [weather, set_weather] = useState(() => ({ ...empty_weather, unit }));
  const [loading, set_loading] = useState(false);
  const req_seq = useRef(0);

  const load = useCallback(
    async (force = false) => {
      if (!enabled) return;
      const seq = ++req_seq.current;
      set_loading(true);
      const res = await fetch_weather_safe(window.ripple, {
        location,
        unit,
        force,
      });
      if (seq !== req_seq.current) return;
      set_weather(res);
      set_loading(false);
    },
    [enabled, location, unit],
  );

  useEffect(() => {
    if (!enabled) return;
    load(false);
    const timer = setInterval(() => load(false), refresh_interval_ms);
    return () => {
      req_seq.current += 1;
      clearInterval(timer);
    };
  }, [enabled, load]);

  return {
    weather,
    loading,
    refresh: () => load(true),
  };
}
