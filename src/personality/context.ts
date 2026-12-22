/** Iz napovedi in že sestavljenega odgovora razbere okoliščine. Osebnost podatke samo bere, nikoli jih ne spreminja. */
import type { ActivityId, AlertType } from '../voice/catalog';
import type { Day, View } from '../lib/types';
import { type Alert, computeAlerts, isBora, isThunder, maxBy } from '../lib/analysis';
import { condOf, dayDiff, weekday } from '../lib/text';
import type { Category, Tip } from './library';

export type Severe = 'severeWind' | 'severeStorm' | 'severeTemp' | 'severeSnow';
export interface Context { categories: Category[]; tags: Set<string>; severe: Severe | null; alerts: Alert[]; tip: Tip | null; confidence: number }

const SEVERE: Partial<Record<AlertType, Severe>> = { gust: 'severeWind', bora: 'severeWind', wind: 'severeWind', rain: 'severeStorm', thunder: 'severeStorm', heat: 'severeTemp', cold: 'severeTemp', snow: 'severeSnow' };
/** Resno je opozorilo druge ali tretje stopnje in vsaka napovedana nevihta v obravnavanih dneh. */
export function severeAlerts(v: View, dates: string[]): Alert[] {
  return computeAlerts(v).filter((x) => (x.level >= 2 || x.type === 'thunder') && x.dates.some((d) => dates.includes(d))).sort((x, y) => y.level - x.level).slice(0, 2);
}
/** Groba lastna ocena zanesljivosti (0–100): pada z oddaljenostjo dneva, neodločno verjetnostjo padavin in nevihtnim ozračjem. */
export function confidence(d: Day, v: View): number {
  const lead = [92, 88, 80, 71, 61, 51, 43][Math.min(6, Math.max(0, dayDiff(d.date, v.now)))];
  const wavering = d.pp >= 30 && d.pp <= 70 ? 14 : 0, contradictory = (d.pp >= 60 && d.mm < .5) || (d.pp < 30 && d.mm >= 2) ? 10 : 0;
  return Math.max(10, lead - wavering - contradictory - (d.hours.some((h) => h.cape >= 1000 || isThunder(h.code)) ? 10 : 0));
}
/** Vremenske skupine dneva po pomembnosti. */
export function dayCategories(d: Day, v: View): Category[] {
  const c: Category[] = [], hs = d.hours.filter((h) => h.t >= v.now.slice(0, 13)), day = hs.length ? hs : d.hours, g = maxBy(day, (h) => h.gust), code = condOf(d.code);
  const mm = day.reduce((s, h) => s + (h.mm || 0), 0), pp = Math.max(...day.map((h) => h.pp || 0));
  if (day.some((h) => h.snow > 0)) c.push('snow'); else if (mm >= .5 && pp >= 50) c.push('rain');
  if (isBora(v.place, g.dir, g.gust) && g.gust >= 50) c.push('bora'); else if (g.gust >= 50) c.push('wind');
  if (code === 'fog') c.push('fog');
  if (d.tmax >= 31) c.push('heat'); else if (d.tmax <= 5) c.push('cold');
  if (confidence(d, v) < 50) c.push('uncertain');
  if (!c.length) c.push(d.code === 3 ? 'grey' : g.gust < 15 ? 'calm' : 'fine');
  return c;
}
const TIP: Partial<Record<Category, Tip>> = { rain: 'rain', bora: 'wind', wind: 'wind', cold: 'cold', heat: 'heat', fog: 'fog', snow: 'snow', fine: 'fine', uncertain: 'uncertain' };

export function contextFor(say: string[], v: View, o: { date?: string; topic?: Category; dates?: string[] } = {}): Context {
  const find = (re: RegExp) => { for (const s of say) { const m = s.match(re); if (m) return m; } return null; };
  const d = v.days.find((x) => x.date === o.date) ?? v.days[0], h = +v.now.slice(11, 13), wd = weekday(d.date), weather = dayCategories(d, v), gust = Math.max(...d.hours.map((x) => x.gust));
  const tags = new Set<string>();
  if (d === v.days[0]) tags.add('today'); if (wd === 0 || wd === 6) tags.add('weekend');
  tags.add(h < 5 ? 'night' : h < 11 ? 'morning' : h < 18 ? 'day' : 'evening');
  if (weather.includes('rain') || weather.includes('snow')) tags.add('rainy'); if (gust >= 40) tags.add('windy'); if (d.tmax >= 20) tags.add('warm'); if (d.tmax <= 14) tags.add('chilly');
  const alerts = severeAlerts(v, o.dates ?? [d.date]), spoken = find(/^alert\.(\w+)\./)?.[1] as AlertType | undefined;
  // Tudi blažje opozorilo, ki je že izrečeno, prepove šale.
  const severe = (alerts[0] && SEVERE[alerts[0].type]) ?? (spoken && (SEVERE[spoken] ?? 'severeTemp')) ?? null;

  const act = find(/^(?:best|verdict|never)\.(\w+)/)?.[1] as ActivityId | undefined;
  const good = !!find(/^(best\.|verdict\.\w+\.(excellent|good)$)/), bad = !!find(/^(never\.|nowin\.|verdict\.\w+\.poor$)/);
  // Kadar ni govora o dejavnosti, »dobro« in »slabo« pomenita primernost dneva za čas zunaj.
  if (act ? good : !weather.some((c) => ['rain', 'snow', 'bora', 'wind', 'cold', 'heat', 'fog'].includes(c))) tags.add('good');
  if (!tags.has('good')) tags.add('bad');

  let categories: Category[];
  if (o.topic) categories = [o.topic];
  else if (find(/^compare$/)) categories = ['compare'];
  else if (find(/^unclear$/)) categories = ['unclear'];
  else if (find(/^nowater$/)) categories = ['nowater']; else if (find(/^water$/)) categories = ['water'];
  else if (act) categories = act === 'watering' ? [good ? 'water' : 'nowater'] : good ? [act, 'good'] : bad ? [act, 'bad'] : [act, ...weather];
  else if (bad) categories = ['bad'];
  else if (find(/^noalerts$/)) categories = ['noalerts'];
  else if (find(/^worse\./)) categories = ['worse']; else if (find(/^better\./)) categories = ['better']; else if (find(/^steady$/)) categories = ['steady'];
  else if (find(/^(rainfrom\.|ext\.wet|wet\.umbrella)/)) categories = ['rain'];
  else if (find(/^ext\.calm/)) categories = ['calm'];
  else if (find(/^(gust\.|ext\.windy|windpeak)/) && gust >= 40) categories = [weather.includes('bora') ? 'bora' : 'wind'];
  else if (find(/^(dry\.|ext\.(dry|sunny))/) && !weather.includes('rain')) categories = weather.includes('fine') || weather.includes('calm') ? ['fine'] : [weather[0]];
  else categories = say.length ? weather : ['trivia'];
  // Zelo negotova napoved zasluži opombo tudi, kadar vprašanje ni o tem.
  const conf = confidence(d, v); if (!o.topic && conf < 50 && !['unclear', 'water', 'nowater', 'noalerts', 'steady', 'compare'].includes(categories[0])) categories = [...categories, 'uncertain'];
  const tip = conf < 50 && !severe ? 'uncertain' : bad && act ? 'indoor' : TIP[categories[0]] ?? null;
  return { categories, tags, severe, alerts, tip, confidence: conf };
}
