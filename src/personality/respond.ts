/**
 * Plast med podatki in uporabnikom. Vrstni red je vedno: dejstva in razlaga, (ob resnem vremenu najprej nasvet), pripomba, priporočilo.
 * Dejanski del odgovora pride iz lib/assistant.ts nespremenjen.
 */
import type { Place, View } from '../lib/types';
import { answer, norm, type Ctx, type Reply } from '../lib/assistant';
import { ADVICE, computeAlerts } from '../lib/analysis';
import { dayKey } from '../lib/text';
import { sayBriefing } from '../lib/speech';
import { contextFor, dayCategories, severeAlerts } from './context';
import { choose, quip, textOf, type Level, type Memory } from './engine';
import type { Category } from './library';

export interface Voiced extends Reply { warn?: string; quip?: string; tip?: string; severe?: boolean }
export interface Session { ctx: Ctx; mem: Memory; last?: string }
export const newSession = (mem: Memory): Session => ({ ctx: {}, mem });

export function respond(q: string, v: View | null, s: Session, o: { sir: boolean; places?: Place[]; level: Level }, rnd = Math.random): Voiced {
  const r = answer(q, v, s.ctx, o), key = norm(q), again = s.last === key; s.last = key;
  if (!v || r.place || r.plain) return r;
  const c = contextFor(r.say, v, { date: r.date, dates: r.dates, topic: (again && r.understood ? 'repeat' : r.topic) as Category | undefined });
  if (c.severe) {
    // Opozorilo in nasvet sta vedno pred vsem drugim; lahkotne stavke iz dejanskega dela izločimo.
    const id = r.say.length ? quip(c, o.level, s.mem, rnd) : null, facts = r.say.filter((x) => !/umbrella$|hat$/.test(x));
    const unsaid = c.alerts.filter((a) => !facts.some((x) => x.startsWith(`alert.${a.type}.`))), warn = unsaid.length ? [...unsaid.flatMap((a) => [`alert.${a.type}.${dayKey(a.date, v.now)}`, `advice.${a.type}`]), ...(facts.includes('own') ? [] : ['own'])] : [];
    const unread = c.alerts.filter((a) => !r.text.includes(a.text)), tips = c.alerts.map((a) => ADVICE[a.type]).filter((t) => !r.text.includes(t));
    return { ...r, severe: true, warn: unread.length ? `${unread.map((a) => `${a.title}. ${a.text}`).join(' ')} Moj izračun, ne uradno opozorilo.` : undefined, tip: tips.join(' ') || undefined, quip: id ? textOf(id) : undefined, say: r.say.length ? [...warn, ...facts, ...(id ? [id] : [])] : [] };
  }
  // Neposredno ogovarjanje brez pripombe bi bilo čudno, zato se tam oglasi vedno, razen pri strokovni stopnji.
  const id = quip(c, o.level, s.mem, rnd, !!r.topic || again), tip = r.understood && !r.chat && c.tip && !r.say.some((x) => x.startsWith('advice.') || /umbrella|hat$/.test(x)) ? `tip.${c.tip}` : null;
  // Izjava brez vsebine za govor (npr. tlak) ostane brez zvoka: glas ne sme povedati samo šale.
  const say = r.say.length ? [...r.say, id, tip].filter((x): x is string => !!x) : r.chat && id ? [id] : [];
  return { ...r, say, quip: id ? textOf(id) : undefined, tip: tip ? textOf(tip) : undefined };
}

export interface Briefing { open: string | null; close: string | null; tip: string | null; severe: boolean; mood: Category }
/** Osebni del dnevnega poročila; izbere se enkrat na prevzeto napoved, da se besedilo med branjem ne menja. */
export function briefingPersona(v: View, level: Level, mem: Memory, rnd = Math.random): Briefing {
  const near = v.days.slice(0, 2), severe = severeAlerts(v, near.map((d) => d.date)).length > 0, h = +v.now.slice(11, 13), focus = h >= 19 && near[1] ? near[1] : near[0];
  const c = contextFor([], v, { date: focus.date, topic: dayCategories(focus, v)[0], dates: near.map((d) => d.date) }), pro = level === 'pro';
  const open = severe || pro ? null : choose([h < 5 ? 'night' : h < 11 ? 'morning' : h < 18 ? 'day' : 'evening'], c.tags, level, mem, rnd);
  const close = severe ? quip(c, level, mem, rnd) : pro ? null : choose([c.categories[0], c.tags.has('good') ? 'closeGood' : 'closeBad'], c.tags, level, mem, rnd);
  return { open, close, tip: severe ? null : c.tip ? `tip.${c.tip}` : null, severe, mood: c.categories[0] };
}
export function voicedBriefing(v: View, sir: boolean, b: Briefing): string[] {
  const s = sayBriefing(v, computeAlerts(v), sir);
  return [s[0], b.open, ...s.slice(1), b.close, b.tip].filter((x): x is string => !!x);
}
/** Govor za dan ali priporočilo v načrtovalcu, z morebitno pripombo. */
export function flavour(say: string[], v: View, date: string | undefined, level: Level, mem: Memory, rnd = Math.random) {
  return quip(contextFor(say, v, { date }), level, mem, rnd);
}
