export interface Place { id: string; name: string; region?: string; lat: number; lon: number; auto?: boolean }
export interface Hour {
  t: string; date: string; h: number; temp: number; feels: number; rh: number; dew: number; pp: number; mm: number; snow: number;
  code: number; pressure: number; cloud: number; wind: number; dir: number; gust: number; uv: number; isDay: boolean; cape: number; et0: number;
}
export interface Day {
  date: string; code: number; tmax: number; tmin: number; pp: number; mm: number; snow: number; wind: number; gust: number; dir: number;
  rh: number; uv: number; sunrise: string; sunset: string; hours: Hour[];
}
export interface Current {
  t: string; temp: number; feels: number; rh: number; mm: number; code: number; cloud: number; pressure: number; wind: number; dir: number;
  gust: number; isDay: boolean; uv: number;
}
/** Shranjena napoved, kot je prišla od vira, s časom prejema. */
export interface Forecast { place: Place; fetchedAt: number; offset: number; tz: string; current: Current; hours: Hour[]; days: Day[]; sea?: { temp: number; wave: number } }
/** Pogled na napoved v določenem trenutku: pretekli dnevi in ure so izločeni. */
export interface View extends Forecast { now: string; days: Day[]; ahead: Hour[]; live: Current; liveIsForecast: boolean; ageMin: number }
