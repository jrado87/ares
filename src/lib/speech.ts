/** Sestavi govor iz stavkov v katalogu. Vrednosti zunaj obsega izpusti, da glas nikoli ne pove napačne številke. */
import { EXTREMES, GUST, MM, TEMP, WINDOW_LEN, WINDOW_START, type ActivityId, type AlertType, type Extreme } from '../voice/catalog';
import type { Day, View } from './types';
import { condOf, dayKey, dirIx, windLevel } from './text';
import { levelOf, maxBy, outdoorWindow, turns, wetHours, type Alert, type DayPlan, type Window } from './analysis';

export type Say = (string | null | undefined | false)[];
export const clean = (s: Say) => s.filter((x): x is string => !!x);
const temp = (k: string, t: number) => { const r = Math.round(t); return r >= TEMP[0] && r <= TEMP[TEMP.length - 1] ? `${k}.${r === 0 ? 0 : r}` : null; };
export const sayGust = (g: number) => { const r = Math.round(g / 5) * 5; return r >= GUST[0] && r <= GUST[GUST.length - 1] ? `gust.${r}` : null; };
/** Količino izreče le, če je najbližji posnetek dovolj natančen. */
export const sayMm = (m: number) => { if (m < .6) return null; const b = MM.reduce((a, x) => (Math.abs(x - m) < Math.abs(a - m) ? x : a)); return Math.abs(b - m) > Math.max(.6, m * .1) ? null : `mm.${b}`; };
export const sayPct = (p: number) => (p < 10 ? null : `pct.${Math.min(100, Math.round(p / 10) * 10)}`);
export const sayWind = (k: number, dir: number) => { const l = windLevel(k); return !Number.isFinite(k) || !Number.isFinite(dir) ? null : l === 0 ? 'wind.calm' : `wind.${l}.${dirIx(dir)}`; };
export const sayExt = (e: Extreme, d: string, v: View) => (e in EXTREMES ? `ext.${e}.${dayKey(d, v.now)}` : null);
export function sayWin(w: Window | null) {
  if (!w) return null;
  const to = Math.min(23, w.to), len = to - w.from;
  return WINDOW_START.includes(w.from) && WINDOW_LEN.includes(len) ? `win.${w.from}.${to}` : null;
}
export const sayAlert = (a: Alert, v: View): Say => [`alert.${a.type as AlertType}.${dayKey(a.date, v.now)}`, `advice.${a.type}`];
export const sayVerdict = (id: ActivityId, p: DayPlan): Say => [`verdict.${id}.${p.win ? levelOf(p.score) : 'poor'}`, p.score >= 38 && sayWin(p.win), p.win && `why.${p.win.why}`];

export function greet(v: View | null, sir: boolean, h = v ? +v.now.slice(11, 13) : new Date().getHours()) {
  const part = h < 5 ? 'night' : h < 11 ? 'morning' : h < 18 ? 'day' : 'evening';
  return `greet.${part}${sir ? '.sir' : ''}`;
}
export const place = (v: View) => (v.place.name === 'Koper' ? 'koper' : 'place');

export function sayDay(d: Day, v: View): Say {
  const k = dayKey(d.date, v.now), hs = d.hours.filter((h) => h.t >= v.now.slice(0, 13)), wet = wetHours(hs), g = maxBy(hs, (h) => h.gust);
  return [`exp.${k}.${condOf(d.code)}`, temp('high', d.tmax), temp('low', d.tmin),
    ...(d.mm < .3 && d.pp < 30 ? [`dry.${k}`] : [wet[0] && typeof k === 'string' && `rainfrom.${k}.${wet[0].h}`, sayPct(d.pp), sayMm(d.mm)]),
    g.gust >= 40 ? sayGust(g.gust) : `calmwind.${k}`];
}
export function sayNow(v: View): Say {
  const c = v.live;
  return [v.liveIsForecast && 'offline', temp('now', c.temp), Math.abs(c.feels - c.temp) >= 3 && temp('feels', c.feels), `cond.${condOf(c.code)}`, sayWind(c.wind, c.dir)];
}
export function sayTurns(v: View): Say {
  const t = turns(v.ahead.slice(0, 48)).slice(0, 2);
  if (!t.length) return ['steady'];
  return t.map((x) => { const k = dayKey(x.hour.date, v.now); return typeof k === 'string' && `${x.kind}.${k}.${x.hour.h}`; });
}
export function sayTrend(v: View): Say {
  const [a, b] = v.days; if (!b) return [];
  const d = b.tmax - a.tmax;
  return [d >= 4 ? 'temp.warmer2' : d >= 1.5 ? 'temp.warmer1' : d > -1.5 ? 'temp.same' : d > -4 ? 'temp.cooler1' : 'temp.cooler2'];
}
export function sayBriefing(v: View, alerts: Alert[], sir: boolean): string[] {
  const [a, b] = v.days, rest = a.hours.filter((h) => h.t >= v.now.slice(0, 13)), wet = wetHours(rest);
  const w = outdoorWindow(a, v), rainy = wet.length > 0, g = Math.max(...rest.map((h) => h.gust));
  const soon = alerts.filter((x) => x.dates[0] <= (b ?? a).date);
  return clean([greet(v, sir), place(v), ...sayNow(v),
    ...(rainy ? [`rainfrom.today.${wet[0].h}`, sayPct(Math.max(...rest.map((h) => h.pp))), sayMm(rest.reduce((s, h) => s + (h.mm || 0), 0))] : ['dry.today']),
    g >= 40 && sayGust(g), w ? sayWin(w) : rest.length > 3 && 'nowin.today',
    b && `exp.tomorrow.${condOf(b.code)}`, b && temp('high', b.tmax), ...sayTrend(v), b && b.gust >= 45 && sayGust(b.gust),
    ...(soon.length ? [...soon.slice(0, 2).flatMap((x) => sayAlert(x, v)), 'own'] : ['noalerts'])]);
}
