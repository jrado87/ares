import type { CondId, DayKey } from '../voice/catalog';
export const fmt = (v: number, d = 0) => {
  if (!Number.isFinite(v)) return '–';
  const s = v.toFixed(d);
  return (+s === 0 ? s.replace('-', '') : s).replace('.', ',').replace('-', '−');
};
export const deg = (v: number) => `${fmt(v)} °C`;
export const kmh = (v: number) => `${fmt(v)} km/h`;
export const mm = (v: number) => `${fmt(v, v > 0 && v < 10 ? 1 : 0)} mm`;
export const pct = (v: number) => `${fmt(v)} %`;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const parse = (d: string) => new Date(d.slice(0, 10) + 'T12:00:00Z');
export const weekday = (d: string) => parse(d).getUTCDay();
export const addDays = (d: string, k: number) => { const x = parse(d); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
export const dayDiff = (a: string, b: string) => Math.round((+parse(a) - +parse(b)) / 864e5);
const NOM = ['nedelja', 'ponedeljek', 'torek', 'sreda', 'četrtek', 'petek', 'sobota'];
const ACC = ['nedeljo', 'ponedeljek', 'torek', 'sredo', 'četrtek', 'petek', 'soboto'];
export const SHORT = ['ned', 'pon', 'tor', 'sre', 'čet', 'pet', 'sob'];
export const dateSl = (d: string) => `${+d.slice(8, 10)}. ${+d.slice(5, 7)}.`;
export const clock = (iso: string) => (iso ? `${+iso.slice(11, 13)}.${iso.slice(14, 16)}` : '–');
/** »danes«, »jutri«, »petek« */
export const dayName = (d: string, now: string) => { const k = dayDiff(d, now); return k === 0 ? 'danes' : k === 1 ? 'jutri' : NOM[weekday(d)]; };
/** »danes«, »jutri«, »v petek« */
export const onDay = (d: string, now: string) => { const k = dayDiff(d, now); return k === 0 ? 'danes' : k === 1 ? 'jutri' : `v ${ACC[weekday(d)]}`; };
export const dayKey = (d: string, now: string): DayKey => { const k = dayDiff(d, now); return k === 0 ? 'today' : k === 1 ? 'tomorrow' : (weekday(d) as DayKey); };
export const between = (a: number, b: number) => `med ${a}. in ${b}. uro`;

export const DIRS = ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'];
const FROM = ['severa', 'severovzhoda', 'vzhoda', 'jugovzhoda', 'juga', 'jugozahoda', 'zahoda', 'severozahoda'];
export const dirIx = (d: number) => ((Math.round(d / 45) % 8) + 8) % 8;
export const dirName = (d: number) => (Number.isFinite(d) ? DIRS[dirIx(d)] : '–');
export const dirFrom = (d: number) => (Number.isFinite(d) ? FROM[dirIx(d)] : 'neznane smeri');

export const windLevel = (k: number) => (k < 6 ? 0 : k < 20 ? 1 : k < 35 ? 2 : k < 50 ? 3 : k < 62 ? 4 : 5);
export const WIND_SL = ['skoraj brezvetrje', 'šibek veter', 'zmeren veter', 'okrepljen veter', 'močan veter', 'viharen veter'];

export function condOf(code: number): CondId {
  if (code === 0) return 'clear'; if (code === 1) return 'mostlyClear'; if (code === 2) return 'partly';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 55) return 'drizzle';
  if ([56, 57, 66, 67].includes(code)) return 'freezing';
  if (code === 61) return 'rainLight'; if (code === 63) return 'rain'; if (code === 65) return 'rainHeavy';
  if (code === 71 || code === 77) return 'snowLight'; if (code === 73 || code === 85) return 'snow'; if (code === 75 || code === 86) return 'snowHeavy';
  if (code >= 80 && code <= 82) return 'showers';
  if (code === 95) return 'thunder'; if (code > 95) return 'hail';
  return 'overcast';
}
export const COND_SL: Record<CondId, string> = {
  clear: 'jasno', mostlyClear: 'pretežno jasno', partly: 'delno oblačno', overcast: 'oblačno', fog: 'megla', drizzle: 'pršenje', rainLight: 'rahel dež',
  rain: 'dež', rainHeavy: 'močan dež', freezing: 'žled', snowLight: 'rahlo sneženje', snow: 'sneženje', snowHeavy: 'močno sneženje', showers: 'plohe',
  thunder: 'nevihte', hail: 'nevihte s točo',
};
export const condSl = (code: number) => (Number.isFinite(code) ? COND_SL[condOf(code)] : 'ni podatka');
/** Polnoč zapišemo z besedo namesto »0. ura«. */
export const tidy = (s: string) => s.replace(/\bob 0\. uri/g, 'opolnoči').replace(/\b(po|okoli|od) 0\. ur[ei]/g, '$1 polnoči').replace(/ 24\. uro/g, ' polnočjo');
