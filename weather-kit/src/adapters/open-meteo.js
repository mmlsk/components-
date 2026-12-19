/*!
 * Weather Kit — Open-Meteo adapter (free, no API key)
 * https://open-meteo.com/en/docs
 *
 *   import { fetchOpenMeteo } from 'weather-kit/adapters/open-meteo';
 *   const wx = await fetchOpenMeteo({ latitude: 38.72, longitude: -9.14 });
 *   Object.assign(document.querySelector('wk-weather-now'), wx.now);
 */

/** Map a WMO weather code (+ day flag, wind) to a Weather Kit condition. */
export function wmoToCondition(code, isDay = 1, windKmh = 0) {
  if (windKmh >= 118) return 'hurricane';
  let c;
  if (code === 0) c = isDay ? 'clear' : 'clear-night';
  else if (code <= 2) c = isDay ? 'partly-cloudy' : 'partly-cloudy-night';
  else if (code === 3) c = 'cloudy';
  else if (code === 45 || code === 48) c = 'fog';
  else if (code >= 51 && code <= 57) c = 'drizzle';
  else if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) c = 'rain';
  else if ((code >= 71 && code <= 77) || code === 85 || code === 86) c = windKmh >= 40 ? 'blizzard' : 'snow';
  else if (code === 95) c = 'storm';
  else if (code === 96 || code === 99) c = 'hail';
  else c = 'cloudy';
  if (windKmh >= 50 && ['clear', 'partly-cloudy', 'cloudy', 'clear-night', 'partly-cloudy-night'].includes(c)) c = 'wind';
  return c;
}

const hhmm = (iso) => iso.slice(11, 16);

/**
 * Fetch current + hourly + daily data and return props ready for every component.
 * @returns {{ now, hours, days, curve, precip, sun, wind, uv, humidity, pressure, visibility, feels, raw }}
 */
export async function fetchOpenMeteo({ latitude, longitude, city = '', timezone = 'auto', days = 7, signal } = {}) {
  const q = new URLSearchParams({
    latitude, longitude, timezone, forecast_days: days, wind_speed_unit: 'kmh',
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,visibility',
    hourly: 'temperature_2m,weather_code,precipitation_probability,is_day,pressure_msl',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max',
    minutely_15: 'precipitation',
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const d = await res.json();
  const c = d.current, H = d.hourly, D = d.daily;
  const i0 = Math.max(0, H.time.findIndex((t) => t >= c.time.slice(0, 13)));
  const condition = wmoToCondition(c.weather_code, c.is_day, c.wind_speed_10m);
  const hours = H.time.slice(i0, i0 + 24).map((t, k) => ({
    time: hhmm(t), temp: H.temperature_2m[i0 + k], pop: H.precipitation_probability?.[i0 + k] ?? 0,
    condition: wmoToCondition(H.weather_code[i0 + k], H.is_day[i0 + k]),
  }));
  const dayNames = D.time.map((t) => new Date(t + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' }));
  const p3 = H.pressure_msl[Math.min(i0 + 3, H.pressure_msl.length - 1)] - H.pressure_msl[Math.max(i0 - 3, 0)];
  return {
    now: {
      city, condition, temp: c.temperature_2m, high: D.temperature_2m_max[0], low: D.temperature_2m_min[0],
      humidity: c.relative_humidity_2m, wind: c.wind_speed_10m, uv: Math.round(c.uv_index ?? D.uv_index_max[0]),
    },
    hours,
    days: D.time.map((_, k) => ({ day: dayNames[k], condition: wmoToCondition(D.weather_code[k], 1), min: D.temperature_2m_min[k], max: D.temperature_2m_max[k], pop: D.precipitation_probability_max?.[k] ?? 0 })),
    curve: hours.slice(0, 12).map((h) => ({ time: h.time.slice(0, 2), temp: h.temp })),
    precip: (d.minutely_15?.precipitation || []).slice(0, 5).map((mm) => mm * 4), // mm per 15 min → mm/h
    sun: { sunrise: hhmm(D.sunrise[0]), sunset: hhmm(D.sunset[0]) },
    wind: { speed: c.wind_speed_10m, direction: c.wind_direction_10m, gust: c.wind_gusts_10m },
    uv: { value: c.uv_index ?? D.uv_index_max[0] },
    humidity: { value: c.relative_humidity_2m, temp: c.temperature_2m },
    pressure: { value: c.pressure_msl, trend: p3 > 1 ? 'rising' : p3 < -1 ? 'falling' : 'steady' },
    visibility: { value: (c.visibility ?? 10000) / 1000 },
    feels: { temp: c.temperature_2m, humidity: c.relative_humidity_2m, wind: c.wind_speed_10m },
    raw: d,
  };
}

/** Convenience: hydrate every <wk-*> element inside `root` that has a data-wk="<key>" attribute. */
export function hydrate(root, data) {
  root.querySelectorAll('[data-wk]').forEach((el) => {
    const v = data[el.dataset.wk];
    if (Array.isArray(v)) { const prop = { hours: 'hours', days: 'days', curve: 'points', precip: 'values' }[el.dataset.wk]; el[prop] = v; }
    else if (v) Object.assign(el, v);
  });
}
