import type { ActivityId, AlertType, Level, ReasonId } from '../voice/catalog';
import type { Day, Hour, Place, View } from './types';
import { dateSl, dayDiff, dayName, deg, fmt, kmh, mm, onDay, tidy } from './text';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** 1 do vrednosti `ok`, nato linearno do 0 pri `bad`. */
const fall = (v: number, ok: number, bad: number) => (Number.isFinite(v) ? clamp((bad - v) / (bad - ok)) : 1);
const sum = (a: number[]) => a.reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
const mean = (a: number[]) => (a.length ? sum(a) / a.length : NaN);
export const isThunder = (c: number) => c >= 95;

/* ---------- Burja ---------- */
/** Burja je krajevno ime: uporabimo ga samo ob vzhodnem Jadranu in v Vipavski dolini. */
export const boraRegion = (p: Place) => p.lat > 42 && p.lat < 46.1 && p.lon > 13.4 && p.lon < 18.5 && p.lon < 13.4 + (46.6 - p.lat) * 1.45;
export const isBora = (p: Place, dir: number, gust: number) => boraRegion(p) && dir >= 15 && dir <= 95 && gust >= 40;

/* ---------- Dejavnosti ---------- */
interface Rule {
  sl: string; za: string; crit: string; len: number; from: number; to: number;
  t: [number, number, number, number]; // slabo pod, dobro od, dobro do, slabo nad
  wind: [number, number]; gust: [number, number]; rain: number; wet?: number; light?: boolean; sun?: number; cloudy?: number; uv?: boolean; golden?: boolean;
}
export const ACT: Record<ActivityId, Rule> = {
  picnic: { sl: 'Piknik', za: 'piknik', crit: 'Suho, 17–28 °C, šibek veter', len: 4, from: 10, to: 20, t: [8, 17, 28, 36], wind: [15, 35], gust: [30, 55], rain: 1, wet: .5, light: true, sun: .25, uv: true },
  peka: { sl: 'Peka pice na vrtu', za: 'peko pice na vrtu', crit: 'Suho in malo vetra zaradi ognja', len: 4, from: 9, to: 21, t: [-2, 10, 28, 37], wind: [12, 28], gust: [22, 42], rain: 1, wet: .2 },
  bbq: { sl: 'Žar', za: 'žar', crit: 'Suho, prijetno toplo, malo vetra', len: 3, from: 11, to: 22, t: [3, 15, 29, 37], wind: [13, 30], gust: [25, 45], rain: 1, wet: .15 },
  gardening: { sl: 'Vrtnarjenje', za: 'vrtnarjenje', crit: 'Brez dežja, 8–25 °C, tla niso razmočena', len: 3, from: 7, to: 20, t: [1, 9, 25, 33], wind: [22, 45], gust: [38, 65], rain: .85, wet: .5, light: true, uv: true },
  mowing: { sl: 'Košnja trave', za: 'košnjo', crit: 'Suha trava, dan po dežju ni primeren', len: 2, from: 9, to: 20, t: [4, 10, 27, 34], wind: [22, 45], gust: [38, 65], rain: 1, wet: 1, light: true },
  watering: { sl: 'Zalivanje', za: 'zalivanje', crit: 'Izhlapevanje presega padavine; zgodaj ali zvečer', len: 2, from: 5, to: 22, t: [3, 8, 24, 36], wind: [15, 40], gust: [30, 60], rain: 1 },
  cycling: { sl: 'Kolesarjenje', za: 'kolesarjenje', crit: 'Suha cesta, 12–26 °C, sunki pod 35 km/h', len: 3, from: 7, to: 20, t: [2, 12, 26, 35], wind: [16, 36], gust: [32, 58], rain: 1, wet: .3, light: true, uv: true },
  running: { sl: 'Tek', za: 'tek', crit: '5–18 °C, zmeren veter, brez močnega dežja', len: 2, from: 6, to: 21, t: [-6, 4, 18, 30], wind: [20, 45], gust: [38, 65], rain: .7, wet: .1 },
  tennis: { sl: 'Tenis', za: 'tenis', crit: 'Suho igrišče, 13–27 °C, veter pod 15 km/h', len: 2, from: 8, to: 21, t: [4, 13, 27, 35], wind: [14, 30], gust: [25, 45], rain: 1, wet: .7, uv: true },
  walking: { sl: 'Sprehod', za: 'sprehod', crit: 'Brez dežja, 8–26 °C, znosen veter', len: 2, from: 7, to: 21, t: [-5, 8, 26, 35], wind: [22, 48], gust: [40, 68], rain: .8, light: true },
  hiking: { sl: 'Pohodništvo', za: 'pohodništvo', crit: 'Stabilno, brez neviht, 6–23 °C', len: 5, from: 6, to: 19, t: [-6, 6, 23, 32], wind: [22, 45], gust: [38, 62], rain: 1, wet: .3, light: true, uv: true },
  sea: { sl: 'Izlet na morje', za: 'izlet na morje', crit: 'Sončno, toplo, brez burje', len: 5, from: 9, to: 20, t: [8, 22, 32, 39], wind: [16, 34], gust: [30, 50], rain: 1, light: true, sun: .45 },
  photo: { sl: 'Fotografiranje', za: 'fotografiranje', crit: 'Nizko sonce in razgibano nebo', len: 2, from: 5, to: 21, t: [-12, 2, 30, 38], wind: [25, 50], gust: [42, 70], rain: .75, light: true, golden: true, cloudy: .4 },
  fishing: { sl: 'Ribolov', za: 'ribolov', crit: 'Malo vetra, brez neviht', len: 4, from: 5, to: 21, t: [-2, 9, 27, 36], wind: [15, 32], gust: [28, 48], rain: .55 },
  event: { sl: 'Zunanji dogodek', za: 'zunanji dogodek', crit: 'Zanesljivo suho, sunki pod 30 km/h', len: 5, from: 10, to: 23, t: [6, 16, 28, 36], wind: [15, 32], gust: [28, 48], rain: 1, wet: .4 },
};
export const ACT_IDS = Object.keys(ACT) as ActivityId[];

export interface Scored { score: number; why: ReasonId }
export function scoreHour(id: ActivityId, h: Hour, v: View): Scored {
  const r = ACT[id], f: [ReasonId, number][] = [];
  const t = Number.isFinite(h.feels) ? h.feels : h.temp;
  f.push(t < r.t[1] ? ['cold', clamp((t - r.t[0]) / (r.t[1] - r.t[0]))] : ['heat', fall(t, r.t[2], r.t[3])]);
  f.push(['wind', fall(h.wind, ...r.wind)], ['gust', fall(h.gust, ...r.gust)]);
  const risk = Math.max((h.pp || 0) / 100 * (h.mm > 0 || h.pp > 50 ? 1 : .6), h.mm >= .2 ? .55 + Math.min(.45, h.mm / 3) : 0);
  f.push(['rain', 1 - r.rain * clamp((risk - .1) / .6)]);
  if (isThunder(h.code)) f.push(['thunder', 0]);
  if (r.wet) {
    const i = v.hours.indexOf(h), past = v.hours.slice(Math.max(0, i - 14), i);
    // Novejši dež šteje več; sušenje pospešita veter in nizka vlaga.
    const wet = past.reduce((s, p, k) => s + (p.mm || 0) * ((k + 1) / past.length), 0) * (h.rh > 85 ? 1.3 : h.rh < 55 ? .6 : 1) + (id === 'mowing' && h.rh > 90 ? 1.2 : 0);
    f.push(['wet', 1 - r.wet * clamp((wet - .3) / 3)]);
  }
  if (id === 'watering') f.push(['heat', h.h >= 10 && h.h < 18 ? .55 : 1]);
  if (r.light && !h.isDay) f.push(['dark', .1]);
  if (r.sun) f.push(['cloud', 1 - r.sun * clamp((h.cloud - 40) / 60)]);
  if (r.uv) f.push(['uv', 1 - .35 * clamp((h.uv - 6) / 4)]);
  if (r.cloudy) f.push(['cloud', h.cloud > 92 ? 1 - r.cloudy : h.cloud < 8 ? 1 - r.cloudy / 3 : 1]);
  if (r.golden) {
    const d = v.days.find((x) => x.date === h.date);
    if (d?.sunrise && d.sunset) {
      const at = (s: string) => +s.slice(11, 13) + +s.slice(14, 16) / 60;
      const off = Math.min(Math.abs(h.h + .5 - at(d.sunrise) - .5), Math.abs(h.h + .5 - at(d.sunset) + .5));
      f.push(['cloud', off < 1.3 ? 1 : .72]);
    }
  }
  const worst = f.reduce((a, b) => (b[1] < a[1] ? b : a));
  return { score: Math.round(100 * f.reduce((p, x) => p * x[1], 1)), why: worst[1] > .93 ? 'none' : worst[0] };
}

export interface Window { date: string; from: number; to: number; score: number; why: ReasonId; hours: Hour[] }
export const levelOf = (s: number): Level => (s >= 78 ? 'excellent' : s >= 58 ? 'good' : s >= 38 ? 'acceptable' : 'poor');
export const LEVEL_SL: Record<Level, string> = { excellent: 'odlično', good: 'dobro', acceptable: 'sprejemljivo', poor: 'neprimerno' };

function common(s: Scored[]): ReasonId {
  const w = new Map<ReasonId, number>();
  s.forEach((x) => w.set(x.why, (w.get(x.why) ?? 0) + (x.why === 'none' ? 20 : 101 - x.score)));
  return [...w].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'none';
}

/** Najboljše strnjeno okno za dejavnost v danem dnevu; pretekle ure se ne upoštevajo. */
export function bestWindow(id: ActivityId, day: Day, v: View, part?: [number, number]): Window | null {
  const r = ACT[id];
  const lo = Math.max(r.from, part?.[0] ?? 0), hi = Math.min(r.to, part?.[1] ?? 24);
  const hs = day.hours.filter((h) => h.h >= lo && h.h < hi && h.t >= v.now.slice(0, 13));
  const len = Math.min(r.len, hs.length);
  if (!len || (len < r.len && !part && len < 2)) return null;
  const sc = hs.map((h) => scoreHour(id, h, v));
  let best: Window | null = null;
  for (let i = 0; i + len <= hs.length; i++) {
    const s = sc.slice(i, i + len), low = Math.min(...s.map((x) => x.score));
    const score = Math.round(mean(s.map((x) => x.score)) * .6 + low * .4);
    if (!best || score > best.score) best = { date: day.date, from: hs[i].h, to: hs[i].h + len, score, why: common(s), hours: hs.slice(i, i + len) };
  }
  if (!best || best.score < 38) return best;
  // Okno razširimo, dokler sosednje ure ostajajo podobno dobre.
  let a = hs.indexOf(best.hours[0]), b = a + len;
  while (b < hs.length && b - a < 6 && sc[b].score >= best.score - 6) b++;
  while (a > 0 && b - a < 6 && sc[a - 1].score >= best.score - 6) a--;
  return { ...best, from: hs[a].h, to: hs[b - 1].h + 1, hours: hs.slice(a, b) };
}

/** Vodna bilanca vrta (mm): padavine prejšnjih in naslednjih 24 h minus izhlapevanje ET₀. */
export function waterBalance(day: Day, v: View) {
  const i = v.hours.findIndex((h) => h.date === day.date), at = Math.max(24, i + (day.date === v.now.slice(0, 10) ? +v.now.slice(11, 13) : 6));
  const past = v.hours.slice(at - 24, at), next = v.hours.slice(at, at + 24);
  const rain = sum(past.map((h) => h.mm)) + sum(next.map((h) => h.mm * (Number.isFinite(h.pp) ? h.pp / 100 : 1)));
  const et0 = sum([...past, ...next].map((h) => h.et0));
  return { rain, et0, need: et0 - rain, rainNext: sum(next.map((h) => h.mm)) };
}
export const needsWater = (day: Day, v: View) => waterBalance(day, v).need >= 3 && day.tmax >= 8;

export interface DayPlan { day: Day; win: Window | null; score: number }
export function planDay(id: ActivityId, day: Day, v: View, part?: [number, number]): DayPlan {
  let win = bestWindow(id, day, v, part);
  if (id === 'watering' && win) {
    const b = waterBalance(day, v), k = clamp((b.need - .5) / 3.5);
    win = { ...win, score: Math.round(win.score * k), why: k < .6 ? (b.rainNext > 2 ? 'soon' : 'wet') : win.why };
  }
  if (id === 'sea' && win && v.sea && v.sea.wave > .8 && day === v.days[0]) win = { ...win, score: Math.round(win.score * .7), why: 'sea' };
  return { day, win, score: win?.score ?? 0 };
}
export const planWeek = (id: ActivityId, v: View, days = v.days) => days.map((d) => planDay(id, d, v));
export const bestDay = (id: ActivityId, v: View, days = v.days) =>
  planWeek(id, v, days).reduce<DayPlan | null>((a, b) => (b.win && (!a || b.score > a.score + 2) ? b : a), null);

export function reasonSl(why: ReasonId, w: Window | null, id: ActivityId): string {
  const hs = w?.hours ?? [], mx = (k: keyof Hour) => Math.max(...hs.map((h) => h[k] as number).filter(Number.isFinite), 0);
  const t = mean(hs.map((h) => h.feels));
  switch (why) {
    case 'rain': return `moti možnost padavin (do ${fmt(mx('pp'))} %, ${mm(sum(hs.map((h) => h.mm)))})`;
    case 'wind': return `moti veter (do ${kmh(mx('wind'))})`;
    case 'gust': return `motijo sunki vetra (do ${kmh(mx('gust'))})`;
    case 'cold': return `${w && w.score >= 58 ? 'nekoliko hladno bo' : 'za to je hladno'} (občutek okoli ${deg(t)})`;
    case 'heat': return `${w && w.score >= 58 ? 'nekoliko vroče bo' : 'za to je vroče'} (občutek okoli ${deg(t)})`;
    case 'wet': return id === 'watering' ? 'tla so še dovolj vlažna' : 'tla bodo še mokra';
    case 'thunder': return 'napovedane so nevihte';
    case 'dark': return 'primanjkuje dnevne svetlobe';
    case 'cloud': return id === 'photo' ? 'svetloba bo manj zanimiva' : 'bo precej oblačno';
    case 'uv': return `UV-indeks doseže ${fmt(mx('uv'))}, zato je potrebna zaščita`;
    case 'sea': return 'morje je razburkano';
    case 'soon': return 'delo bo opravil dež';
    default: return 'v napovedi ni bistvenih ovir';
  }
}

/** Splošno okno za bivanje na prostem (merila sprehoda). */
export const outdoorWindow = (day: Day, v: View) => { const w = bestWindow('walking', day, v); return w && w.score >= 50 ? w : null; };

/* ---------- Trendi ---------- */
export function roughness(h: Hour) {
  return clamp((h.pp || 0) / 100) * 30 + Math.min(35, (h.mm || 0) * 14) + clamp((h.gust - 30) / 60) * 40 + (isThunder(h.code) ? 30 : 0) + clamp((h.cloud - 50) / 50) * 6;
}
export interface Turn { kind: 'worse' | 'better'; hour: Hour; delta: number; cause: 'rain' | 'wind' }
/** Prvi izrazit prehod na slabše ali boljše, iz razlike povprečij treh ur pred točko in treh po njej. */
export function turns(hs: Hour[]): Turn[] {
  const out: Turn[] = [];
  for (let i = 2; i + 3 <= hs.length; i++) {
    const a = hs.slice(Math.max(0, i - 3), i), b = hs.slice(i, i + 3);
    const d = mean(b.map(roughness)) - mean(a.map(roughness));
    if (Math.abs(d) < 15) continue;
    const kind = d > 0 ? 'worse' : 'better', last = out[out.length - 1];
    const rain = Math.abs(mean(b.map((h) => h.pp / 100 * 30 + Math.min(35, h.mm * 14))) - mean(a.map((h) => h.pp / 100 * 30 + Math.min(35, h.mm * 14))));
    const turn: Turn = { kind, hour: hs[i], delta: d, cause: rain > Math.abs(d) / 2 ? 'rain' : 'wind' };
    if (last?.kind === kind && i - hs.indexOf(last.hour) < 6) { if (Math.abs(d) > Math.abs(last.delta)) out[out.length - 1] = turn; } else out.push(turn);
  }
  return out;
}

export const wetHours = (hs: Hour[]) => hs.filter((h) => (h.pp >= 50 && h.mm > 0) || h.mm >= .3);
export const maxBy = <T,>(a: T[], f: (x: T) => number) => a.reduce((m, x) => (f(x) > f(m) || Number.isNaN(f(m)) ? x : m));

/* ---------- Opozorila (lasten izračun) ---------- */
export interface Alert { type: AlertType; level: 1 | 2 | 3; date: string; dates: string[]; title: string; text: string; advice: string }
export const ADVICE: Record<AlertType, string> = {
  rain: 'Preverite odtoke in žlebove.', thunder: 'V času neviht ostanite v zaprtem prostoru.', wind: 'Pospravite lahke predmete.',
  gust: 'Zavarujte vse zunaj in se izogibajte izpostavljenim legam.', bora: 'Zavarujte predmete na prostem, tende in čoln.',
  heat: 'Napore prestavite na jutro, pijte dovolj vode.', cold: 'Zaščitite cevi in se toplo oblecite.', frost: 'Občutljive rastline pokrijte.',
  snow: 'Za pot si vzemite več časa.', swing: 'Oblecite se v plasteh.',
};
export const ALERT_SL: Record<AlertType, string> = {
  rain: 'Močne padavine', thunder: 'Nevihte', wind: 'Močan veter', gust: 'Nevarni sunki', bora: 'Močna burja', heat: 'Vročina', cold: 'Hud mraz',
  frost: 'Pozeba', snow: 'Sneg', swing: 'Nenadna sprememba temperature',
};
export function computeAlerts(v: View): Alert[] {
  const hits: { type: AlertType; level: 1 | 2 | 3; date: string; fact: string }[] = [];
  const add = (type: AlertType, level: number, date: string, fact: string) => hits.push({ type, level: level as 1 | 2 | 3, date, fact });
  v.days.forEach((d, i) => {
    const hs = d.hours.filter((h) => h.t >= v.now.slice(0, 13));
    if (!hs.length) return;
    const total = sum(hs.map((h) => h.mm)), peak = maxBy(hs, (h) => h.mm), g = maxBy(hs, (h) => h.gust), w = maxBy(hs, (h) => h.wind);
    if (total >= 30 || peak.mm >= 10) add('rain', total >= 80 || peak.mm >= 25 ? 3 : total >= 50 || peak.mm >= 15 ? 2 : 1, d.date, `${mm(total)}, najmočneje okoli ${peak.h}. ure`);
    const th = hs.filter((h) => isThunder(h.code) || (h.cape >= 1500 && h.pp >= 60 && h.mm >= 1));
    if (th.length) add('thunder', th.some((h) => h.code > 95 || h.cape >= 2500) ? 2 : 1, d.date, `možne od ${th[0].h}. ure`);
    if (isBora(v.place, g.dir, g.gust) && g.gust >= 60) add('bora', g.gust >= 110 ? 3 : g.gust >= 80 ? 2 : 1, d.date, `sunki do ${kmh(g.gust)} okoli ${g.h}. ure`);
    else if (g.gust >= 75) add('gust', g.gust >= 110 ? 3 : 2, d.date, `sunki do ${kmh(g.gust)} okoli ${g.h}. ure`);
    else if (w.wind >= 45) add('wind', 1, d.date, `do ${kmh(w.wind)} okoli ${w.h}. ure`);
    const run = (f: (x: Day) => boolean) => [i - 2, i - 1, i].some((s) => s >= 0 && s + 2 < v.days.length && v.days.slice(s, s + 3).every(f));
    if (d.tmax >= 35 || (d.tmax >= 32 && run((x) => x.tmax >= 32))) add('heat', d.tmax >= 38 ? 3 : d.tmax >= 35 ? 2 : 1, d.date, `do ${deg(d.tmax)}`);
    if (d.tmin <= -10 || (d.tmax <= 0 && run((x) => x.tmax <= 0))) add('cold', d.tmin <= -18 ? 3 : d.tmin <= -10 ? 2 : 1, d.date, `do ${deg(d.tmin)}`);
    else { const lo = Math.min(...hs.map((h) => h.temp)); if (lo <= 0) add('frost', 1, d.date, `do ${deg(lo)}`); }
    const snow = sum(hs.map((h) => h.snow)); if (snow >= 1) add('snow', snow >= 20 ? 3 : snow >= 8 ? 2 : 1, d.date, `okoli ${fmt(snow)} cm`);
    const prev = v.days[i - 1];
    if (prev && Math.abs(d.tmax - prev.tmax) >= 8) add('swing', 1, d.date, `najvišja ${d.tmax > prev.tmax ? 'višja' : 'nižja'} za ${fmt(Math.abs(d.tmax - prev.tmax))} °C`);
  });
  const out: Alert[] = [];
  for (const type of new Set(hits.map((h) => h.type))) {
    // Zaporedne dni z istim pojavom združimo v eno opozorilo.
    let group: typeof hits = [];
    const flush = () => {
      if (!group.length) return;
      const top = maxBy(group, (h) => h.level), first = group[0].date, last = group[group.length - 1].date;
      const span = first === last ? onDay(first, v.now) : `od ${dateSl(first)} do ${dateSl(last)}`;
      const peak = group.length > 1 ? ` Najizraziteje: ${dayName(top.date, v.now)}, ${top.fact}.` : '';
      out.push({ type, level: top.level, date: first, dates: group.map((g) => g.date), title: ALERT_SL[type], advice: ADVICE[type],
        text: tidy(`${span.charAt(0).toUpperCase() + span.slice(1)}${group.length > 1 ? '.' + peak : ': ' + top.fact + '.'}`) });
      group = [];
    };
    for (const h of hits.filter((x) => x.type === type)) { if (group.length && dayDiff(h.date, group[group.length - 1].date) > 1) flush(); group.push(h); }
    flush();
  }
  return out.sort((a, b) => (a.date === b.date ? b.level - a.level : a.date < b.date ? -1 : 1));
}
