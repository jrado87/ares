/** Izbor odziva: stopnja humorja odloči, ali in kako ostro; okoliščine odločijo, o čem; spomin prepreči ponavljanje. */
import { LIBRARY, TIPS, type Category, type Entry, type Tip, type Tone } from './library.ts';
import { LIBRARY_SL } from './library-sl.ts';
import type { Context } from './context.ts';

export type Level = 'pro' | 'balanced' | 'sarcastic' | 'unfiltered';
/** chance: kako pogosto se oglasi; max: najostrejši dovoljeni ton; taste: teža tonov 1–3. */
export const LEVELS: Record<Level, { sl: string; hint: string; chance: number; max: Tone; taste: [number, number, number] }> = {
  pro: { sl: 'Profesionalni', hint: 'Podatki in priporočila, brez pripomb', chance: 0, max: 1, taste: [1, 0, 0] },
  balanced: { sl: 'Uglajeni', hint: 'Tu in tam diskretna ironija', chance: .4, max: 1, taste: [1, 0, 0] },
  sarcastic: { sl: 'Sarkastični', hint: 'Suh humor ob večini odgovorov', chance: .8, max: 2, taste: [1, 2.5, 0] },
  unfiltered: { sl: 'Slovenski satirik', hint: 'Največ pikrih pripomb, v obeh jezikih', chance: 1, max: 3, taste: [.6, 1.5, 3] },
};
export interface Memory { recent: string[]; save?: (ids: string[]) => void }
const KEEP = 140;
export type Lang = 'en' | 'sl';
const BOOKS = { q: LIBRARY, s: LIBRARY_SL } as const;
/** Pripomba je par »s.skupina.n|q.skupina.n«: vsak jezik ima svojo šalo za iste okoliščine. Vse drugo je v obeh jezikih isti stavek. */
export const forLang = (id: string, lang: Lang) => { const [sl, en] = id.split('|'); return lang === 'en' && en ? en : sl; };
export const textOf = (id: string, lang: Lang = 'sl') => {
  const [kind, group, i] = forLang(id, lang).split('.');
  return kind === 'tip' ? TIPS[group as Tip][lang === 'en' ? 0 : 1] : (BOOKS[kind as 'q' | 's'][group as Category] as readonly Entry[])[+i][1];
};
/** Stavki osebnosti za glasovni paket posameznega jezika. */
export function personalityClips(lang: Lang): Record<string, string> {
  const c: Record<string, string> = {}, k = lang === 'en' ? 'q' : 's';
  for (const [g, list] of Object.entries(BOOKS[k])) list.forEach((e: Entry, i: number) => (c[`${k}.${g}.${i}`] = e[1]));
  for (const t of Object.keys(TIPS) as Tip[]) c[`tip.${t}`] = TIPS[t][lang === 'en' ? 0 : 1];
  return c;
}
/** Uteženi izbor iz skupin; vrne null, če nič ne ustreza. */
export function choose(categories: Category[], tags: Set<string>, level: Level, mem: Memory, rnd = Math.random): string | null {
  const sl = pickFrom('s', categories, tags, level, mem, rnd), en = pickFrom('q', categories, tags, level, mem, rnd);
  return sl && en ? `${sl}|${en}` : null;
}
function pickFrom(book: 'q' | 's', categories: Category[], tags: Set<string>, level: Level, mem: Memory, rnd: () => number): string | null {
  const L = LEVELS[level], pool: { id: string; w: number; age: number }[] = [];
  categories.forEach((c, rank) => (BOOKS[book][c] as readonly Entry[]).forEach(([tone, , need = []], i) => {
    if (tone > L.max || !need.every((t) => tags.has(t))) return;
    const id = `${book}.${c}.${i}`;
    pool.push({ id, w: L.taste[tone - 1] * (1 + need.length * 1.5) / (1 + rank * .8), age: mem.recent.lastIndexOf(id) });
  }));
  if (!pool.length) return null;
  // Najprej še neuporabljeni; ko jih zmanjka, polovica najdlje neuporabljenih.
  const fresh = pool.filter((p) => p.age < 0), from = fresh.length ? fresh : [...pool].sort((a, b) => a.age - b.age).slice(0, Math.ceil(pool.length / 2));
  let r = rnd() * from.reduce((s, p) => s + p.w, 0);
  const pick = from.find((p) => (r -= p.w) < 0) ?? from[from.length - 1];
  mem.recent = [...mem.recent.filter((x) => x !== pick.id), pick.id].slice(-KEEP); mem.save?.(mem.recent);
  return pick.id;
}
/** Pripomba za okoliščine. V resnih razmerah pride v poštev samo zadržana skupina, in to redkeje. */
export function quip(c: Context, level: Level, mem: Memory, rnd = Math.random, always = false): string | null {
  const L = LEVELS[level];
  if (!L.chance) return null;
  if (c.severe) return L.max >= 2 && rnd() < L.chance * .6 ? choose([c.severe], c.tags, level, mem, rnd) : null;
  return always || rnd() < L.chance ? choose(c.categories, c.tags, level, mem, rnd) : null;
}
