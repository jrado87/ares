import type { Current, Day, Forecast, Hour, Place, View } from './types';

const HOURLY = ['temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'dew_point_2m', 'precipitation_probability', 'precipitation',
  'snowfall', 'weather_code', 'pressure_msl', 'cloud_cover', 'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'uv_index', 'is_day', 'cape',
  'et0_fao_evapotranspiration'];
const DAILY = ['weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max', 'precipitation_sum', 'snowfall_sum',
  'wind_speed_10m_max', 'wind_gusts_10m_max', 'wind_direction_10m_dominant', 'uv_index_max', 'sunrise', 'sunset'];
const CURRENT = ['temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'precipitation', 'weather_code', 'cloud_cover', 'pressure_msl',
  'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'is_day'];

export const FRESH_MIN = 90;

export async function getJson(url: string, timeout = 15000): Promise<any> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(res.status === 429 ? 'Open-Meteo je za vaše omrežje dosegel omejitev brezplačnih zahtev; dnevna se ponastavi čez noč.' : `Vir je odgovoril z napako ${res.status}.`);
  return res.json();
}

const n = (v: unknown) => (typeof v === 'number' ? v : NaN);

export function forecastUrl(p: Place) {
  const q = new URLSearchParams({
    latitude: p.lat.toFixed(4), longitude: p.lon.toFixed(4), hourly: HOURLY.join(), daily: DAILY.join(), current: CURRENT.join(),
    timezone: 'auto', past_days: '1', forecast_days: '7', wind_speed_unit: 'kmh',
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

/** Vir da kodo vremena in oblačnost ločeno, zato se včasih ne ujemata (»delno oblačno« pri 86 %). Suhim kodam 0–3 stopnjo določi oblačnost; padavin, megle in neviht ne spreminjamo. */
export const skyCode = (code: number, cloud: number) => (!(code >= 0 && code <= 3) || !Number.isFinite(cloud) ? code : cloud <= 12 ? 0 : cloud <= 40 ? 1 : cloud <= 80 ? 2 : 3);

export function parseForecast(raw: any, place: Place, fetchedAt: number): Forecast {
  const H = raw?.hourly, D = raw?.daily, C = raw?.current;
  if (!Array.isArray(H?.time) || !Array.isArray(D?.time) || !C) throw new Error('Odgovor vira ni popoln.');
  const hours: Hour[] = H.time.map((t: string, i: number) => ({
    t, date: t.slice(0, 10), h: +t.slice(11, 13), temp: n(H.temperature_2m[i]), feels: n(H.apparent_temperature[i]), rh: n(H.relative_humidity_2m[i]),
    dew: n(H.dew_point_2m[i]), pp: n(H.precipitation_probability[i]), mm: n(H.precipitation[i]), snow: n(H.snowfall[i]), code: skyCode(n(H.weather_code[i]), n(H.cloud_cover[i])),
    pressure: n(H.pressure_msl[i]), cloud: n(H.cloud_cover[i]), wind: n(H.wind_speed_10m[i]), dir: n(H.wind_direction_10m[i]), gust: n(H.wind_gusts_10m[i]),
    uv: n(H.uv_index?.[i]), isDay: H.is_day[i] === 1, cape: n(H.cape?.[i]), et0: n(H.et0_fao_evapotranspiration?.[i]),
  }));
  const meanRh = (date: string) => { const a = hours.filter((h) => h.date === date && Number.isFinite(h.rh)); return a.length ? a.reduce((t, h) => t + h.rh, 0) / a.length : NaN; };
  // Dnevna koda pomeni najslabšo uro; za suh dan je zgovornejša povprečna oblačnost podnevi.
  const dayCloud = (date: string) => { const a = hours.filter((h) => h.date === date && h.isDay && Number.isFinite(h.cloud)); return a.length ? a.reduce((t, h) => t + h.cloud, 0) / a.length : NaN; };
  const days: Day[] = D.time.map((date: string, i: number) => ({
    date, code: skyCode(n(D.weather_code[i]), dayCloud(date)), tmax: n(D.temperature_2m_max[i]), tmin: n(D.temperature_2m_min[i]), pp: n(D.precipitation_probability_max[i]),
    mm: n(D.precipitation_sum[i]), snow: n(D.snowfall_sum[i]), wind: n(D.wind_speed_10m_max[i]), gust: n(D.wind_gusts_10m_max[i]),
    dir: n(D.wind_direction_10m_dominant[i]), rh: meanRh(date), uv: n(D.uv_index_max[i]),
    sunrise: D.sunrise[i] ?? '', sunset: D.sunset[i] ?? '', hours: hours.filter((h) => h.date === date),
  }));
  const at = hours.find((h) => h.t.slice(0, 13) === C.time.slice(0, 13));
  const current: Current = {
    t: C.time, temp: n(C.temperature_2m), feels: n(C.apparent_temperature), rh: n(C.relative_humidity_2m), mm: n(C.precipitation), code: skyCode(n(C.weather_code), n(C.cloud_cover)),
    cloud: n(C.cloud_cover), pressure: n(C.pressure_msl), wind: n(C.wind_speed_10m), dir: n(C.wind_direction_10m), gust: n(C.wind_gusts_10m),
    isDay: C.is_day === 1, uv: at?.uv ?? NaN,
  };
  return { place, fetchedAt, offset: raw.utc_offset_seconds ?? 0, tz: raw.timezone ?? '', current, hours, days };
}

export async function fetchForecast(place: Place): Promise<Forecast> {
  const fc = parseForecast(await getJson(forecastUrl(place)), place, Date.now());
  // Morje je dodatek: v notranjosti ali ob napaki ga preprosto ni.
  try {
    const m = await getJson(`https://marine-api.open-meteo.com/v1/marine?latitude=${place.lat.toFixed(3)}&longitude=${place.lon.toFixed(3)}&current=wave_height,sea_surface_temperature`, 6000);
    const temp = n(m?.current?.sea_surface_temperature), wave = n(m?.current?.wave_height);
    if (!Number.isNaN(temp)) fc.sea = { temp, wave };
  } catch { /* brez podatkov o morju */ }
  return fc;
}

export const localIso = (ms: number, offsetSec: number) => new Date(ms + offsetSec * 1000).toISOString().slice(0, 16);

/** Vrne null, če je shranjena napoved že v celoti pretekla. */
export function makeView(fc: Forecast, ms = Date.now()): View | null {
  const now = localIso(ms, fc.offset), hourKey = now.slice(0, 13) + ':00';
  const days = fc.days.filter((d) => d.date >= now.slice(0, 10));
  const ahead = fc.hours.filter((h) => h.t >= hourKey);
  if (!days.length || !ahead.length) return null;
  const ageMin = Math.max(0, Math.round((ms - fc.fetchedAt) / 60000));
  const liveIsForecast = ageMin > FRESH_MIN;
  return { ...fc, now, days, ahead, ageMin, liveIsForecast, live: liveIsForecast ? { ...ahead[0], t: ahead[0].t } : fc.current };
}

export async function searchPlaces(q: string): Promise<Place[]> {
  const r = await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=sl&format=json`);
  return (r.results ?? []).map((x: any) => ({
    id: `g${x.id}`, name: x.name, region: [x.admin1, x.country].filter(Boolean).join(', '), lat: x.latitude, lon: x.longitude,
  }));
}
