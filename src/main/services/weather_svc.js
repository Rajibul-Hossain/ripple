const geo_ip_url = 'https://get.geojs.io/v1/ip/geo.json';
const geocode_url = 'https://geocoding-api.open-meteo.com/v1/search';
const forecast_url = 'https://api.open-meteo.com/v1/forecast';
const default_ttl_ms = 15 * 60 * 1000;
const request_timeout_ms = 7000;

export function c_to_f(temp_c) {
  return (temp_c * 9) / 5 + 32;
}

export function format_temp(temp_c, unit = 'C') {
  if (!Number.isFinite(temp_c)) return null;
  const val = unit === 'F' ? c_to_f(temp_c) : temp_c;
  return Math.round(val);
}

export function describe_wmo_code(code) {
  if (code === 0) return 'Clear';
  if (code === 1 || code === 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snow';
  if (code >= 95 && code <= 99) return 'Thunderstorm';
  return 'Unknown';
}

async function fetch_json(url, fetch_fn, timeout_ms = request_timeout_ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout_ms);

  try {
    const res = await fetch_fn(url, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function create_weather_svc({
  fetch_fn = globalThis.fetch,
  now_fn = Date.now,
  ttl_ms = default_ttl_ms,
} = {}) {
  const cache = new Map();

  async function resolve_location(raw_location) {
    const query = typeof raw_location === 'string' ? raw_location.trim() : '';

    if (query) {
      const url = `${geocode_url}?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
      const data = await fetch_json(url, fetch_fn);
      const hit = Array.isArray(data?.results) ? data.results[0] : null;
      if (
        !hit ||
        !Number.isFinite(hit.latitude) ||
        !Number.isFinite(hit.longitude)
      ) {
        throw new Error(`Location not found: ${query}`);
      }
      return {
        name: hit.name || query,
        lat: hit.latitude,
        lon: hit.longitude,
        timezone: typeof hit.timezone === 'string' ? hit.timezone : '',
      };
    }

    const ip_data = await fetch_json(geo_ip_url, fetch_fn);
    const lat = Number(ip_data?.latitude);
    const lon = Number(ip_data?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw new Error('Could not auto-detect location');
    }

    return {
      name:
        typeof ip_data?.city === 'string' && ip_data.city
          ? ip_data.city
          : 'Local',
      lat,
      lon,
      timezone: typeof ip_data?.timezone === 'string' ? ip_data.timezone : '',
    };
  }

  function to_response(entry, unit) {
    const normalized_unit = unit === 'F' ? 'F' : 'C';
    return {
      ok: true,
      temp: format_temp(entry.temp_c, normalized_unit),
      temp_c: entry.temp_c,
      unit: normalized_unit,
      label: describe_wmo_code(entry.code),
      code: entry.code,
      is_day: entry.is_day,
      location: entry.location,
      timezone: entry.timezone,
      updated_at: entry.updated_at,
      error: '',
    };
  }

  async function get_weather({
    location = '',
    unit = 'C',
    force = false,
  } = {}) {
    const normalized_unit = unit === 'F' ? 'F' : 'C';
    const loc_str = typeof location === 'string' ? location.trim() : '';
    const cache_key = loc_str ? loc_str.toLowerCase() : '__auto__';
    const now = now_fn();

    const cached = cache.get(cache_key);
    if (!force && cached && now - cached.updated_at < ttl_ms) {
      return to_response(cached, normalized_unit);
    }

    try {
      const place = await resolve_location(loc_str);
      const url = `${forecast_url}?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,weather_code,is_day&timezone=auto`;
      const data = await fetch_json(url, fetch_fn);
      const cur = data?.current;

      if (!cur || !Number.isFinite(cur.temperature_2m)) {
        throw new Error('Weather data unavailable');
      }

      const entry = {
        temp_c: cur.temperature_2m,
        code: Number.isInteger(cur.weather_code) ? cur.weather_code : -1,
        is_day: cur.is_day !== 0,
        location: place.name,
        timezone:
          typeof data?.timezone === 'string' && data.timezone
            ? data.timezone
            : place.timezone,
        updated_at: now_fn(),
      };

      cache.set(cache_key, entry);
      return to_response(entry, normalized_unit);
    } catch (err) {
      if (cached) {
        return to_response(cached, normalized_unit);
      }
      return {
        ok: false,
        temp: null,
        temp_c: null,
        unit: normalized_unit,
        label: '',
        code: null,
        is_day: true,
        location: loc_str,
        timezone: '',
        updated_at: 0,
        error: err?.message || 'Failed to fetch weather',
      };
    }
  }

  function clear_cache() {
    cache.clear();
  }

  return {
    get_weather,
    clear_cache,
  };
}
