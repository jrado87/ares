import { describe, expect, it } from 'vitest';
import { answer } from '../src/lib/assistant';
import { LIBRARY, type Entry } from '../src/personality/library';
import { LIBRARY_SL } from '../src/personality/library-sl';
import { LEVELS, forLang, textOf, type Level } from '../src/personality/engine';
import { briefingPersona, newSession, respond, voicedBriefing } from '../src/personality/respond';
import { confidence } from '../src/personality/context';
import { buildCatalog } from '../src/voice/catalog';
import { buildCatalogSl } from '../src/voice/catalog-sl';
import { WEEK, view, type DaySpec } from './fixture';

const v = view(WEEK), cat = buildCatalog(), catSl = buildCatalogSl(), all = Object.keys(LEVELS) as Level[];
const seeded = (n: number) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const run = (q: string, level: Level = 'unfiltered', w = v, s = newSession({ recent: [] }), rnd = seeded(7)) => respond(q, w, s, { sir: true, level }, rnd);
const QS = ['Bo jutri deževalo?', 'Lahko jutri pripravim žar?', 'Kdaj naj pokosim travo?', 'Kakšno bo vreme v soboto?', 'Primerjaj jutri in petek', 'Kateri dan bo najmanj vetra?', 'Analiziraj naslednjih 48 ur', 'UV danes'];
const group = (r: { say: string[] }) => r.say.find((x) => x.startsWith('s.'))?.split('.')[1];

describe('osebnost', () => {
  it('ima vsaj 150 različnih angleških in vsaj 200 slovenskih odzivov', () => {
    for (const [lib, min] of [[LIBRARY, 150], [LIBRARY_SL, 200]] as const) { const all = Object.values(lib).flatMap((g) => (g as readonly Entry[]).map((e) => e[1])); expect(all.length).toBeGreaterThanOrEqual(min); expect(new Set(all).size).toBe(all.length); }
  });
  it('oba jezika se oglasita o isti stvari, vsak s svojo pripombo', () => {
    const id = run('Lahko jutri popoldne pripravim žar?').say.find((x) => x.startsWith('s.'))!; expect(forLang(id, 'sl')).toMatch(/^s\./); expect(forLang(id, 'en')).toMatch(/^q\./); expect(cat[forLang(id, 'en')]).toBeTruthy(); expect(catSl[forLang(id, 'sl')]).toBe(run('Lahko jutri popoldne pripravim žar?').quip);
  });
  it('ne spreminja dejstev', () => { for (const q of QS) for (const l of all) expect(run(q, l).text).toBe(answer(q, v, {}, { sir: true }).text); });
  it('strokovna stopnja molči, sarkastična se oglasi pogosteje od uravnotežene', () => {
    const rate = (l: Level) => { let n = 0; const s = newSession({ recent: [] }), rnd = seeded(3); for (let i = 0; i < 240; i++) if (run(QS[i % QS.length], l, v, s, rnd).quip) n++; return n / 240; };
    expect(rate('pro')).toBe(0); const b = rate('balanced'), sa = rate('sarcastic'); expect(b).toBeGreaterThan(.15); expect(b).toBeLessThan(.6); expect(sa).toBeGreaterThan(b); expect(sa).toBeLessThan(.95);
  });
  it('najostrejših pripomb ne uporabi pod najvišjo stopnjo', () => {
    const s = newSession({ recent: [] }), rnd = seeded(5);
    for (let i = 0; i < 300; i++) { const id = run(QS[i % QS.length], 'sarcastic', v, s, rnd).say.find((x) => x.startsWith('s.')); if (id) { const [, g, k] = id.split('.'); expect(LIBRARY_SL[g as keyof typeof LIBRARY][+k.split('|')[0]][0]).toBeLessThanOrEqual(2); } }
  });
  it('ne ponavlja, dokler ima še kaj neuporabljenega, in ne dvakrat zapored', () => {
    const s = newSession({ recent: [] }), ids = ['Bo jutri deževalo?', 'Bo dež jutri popoldne?', 'jutri dež?', 'padavine jutri', 'dež jutri zvečer', 'dežuje jutri?'].map((q, i) => run(q, 'unfiltered', v, s, seeded(i + 1)).say.find((x) => x.startsWith('s.')));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('spomin preživi osvežitev napovedi', () => {
    let saved: string[] = []; const mem = { recent: [] as string[], save: (x: string[]) => { saved = x; } };
    const a = briefingPersona(v, 'sarcastic', mem, seeded(1)), b = briefingPersona(v, 'sarcastic', { recent: saved }, seeded(1)); expect(b.open).not.toBe(a.open); expect(b.close).not.toBe(a.close);
  });
  it('upošteva dejavnost, namen in prejšnje vprašanje', () => {
    const bb = run('Lahko jutri popoldne pripravim žar?'); expect(['bbq', 'rain']).toContain(group(bb)); expect(bb.text).toMatch(/žar/);
    const s = newSession({ recent: [] }); run('Bo jutri popoldne za kolesarjenje?', 'unfiltered', v, s); const d = run('Vseeno grem', 'unfiltered', v, s); expect(group(d)).toBe('defy'); expect(d.text).toMatch(/kolesarjenje/);
    expect(group(run('Dež me ne briga'))).toBe('dontcare'); expect(group(run('Lahko grem ven?'))).toBe('goout'); expect(group(run('Bo jutri lepo vreme?'))).toBe('isgood'); expect(group(run('hvala'))).toBe('thanks'); expect(group(run('Ma saj malo dežja ni problem'))).toBe('dontcare');
    const g = newSession({ recent: [] }); run('Lahko jutri pripravim žar?', 'unfiltered', v, g); expect(run('Vseeno grem ven', 'unfiltered', v, g).text).not.toMatch(/žar/);
    const r = newSession({ recent: [] }); run('Bo jutri deževalo?', 'unfiltered', v, r); expect(group(run('Bo jutri deževalo?', 'unfiltered', v, r))).toBe('repeat');
  });
  it('negotovost raste z oddaljenostjo in neodločno napovedjo', () => { expect(confidence(v.days[0], v)).toBeGreaterThan(confidence(v.days[6], v)); });
  it('ob nevarnem vremenu: najprej opozorilo, nato nasvet, šele na koncu kvečjemu zadržana opomba', () => {
    const wild: DaySpec[] = [{ gust: 98, dir: 60 }, { gust: 95, dir: 60 }, { rain: [10, 20, 9], code: 95 }, {}, {}, {}, {}], w = view(wild), allowed = /^severe/;
    for (const l of all) for (let n = 1; n < 60; n++) for (const q of ['Bo danes burja?', 'opozorila', 'Lahko danes pripravim žar?', 'Vseeno grem kolesarit danes', 'Bo v sredo nevihta?', 'Bo v sredo dež?', 'Lahko grem ven?', 'Dež me ne briga']) {
      const r = run(q, l, w,  newSession({ recent: [] }), seeded(n * 97)), g = group(r); if (g) { expect(g, `${q}: ${r.quip}`).toMatch(allowed); expect(r.say.at(-1)).toMatch(/^s\.severe\w+\.\d+\|q\.severe/); expect(l).not.toMatch(/pro|balanced/); }
      if (r.severe) { expect(r.warn ?? r.text).toMatch(/burja|Nevihte|padavine/i); expect(`${r.tip} ${r.text}`).toMatch(/Zavarujte|ostanite|odtoke/); expect(r.say.some((x) => /umbrella|hat$/.test(x))).toBe(false); if (r.say.length) { expect(r.say.some((x) => x.startsWith('alert.'))).toBe(true); expect(r.say.some((x) => x.startsWith('advice.'))).toBe(true); } }
    }
    const b = briefingPersona(w, 'unfiltered', { recent: [] }, seeded(2)), say = voicedBriefing(w, true, b); expect(b.open).toBeNull(); const al = say.findIndex((x) => x.startsWith('alert.')); expect(al).toBeGreaterThan(0); say.forEach((x, i) => { if (x.startsWith('s.')) { expect(x).toMatch(/severe/); expect(i).toBeGreaterThan(al); } });
  });
  it('vse, kar izreče, obstaja v glasovnem paketu', () => {
    const rnd = seeded(11), miss = new Set<string>(), s = newSession({ recent: [] });
    for (let k = 0; k < 150; k++) {
      const w = view(Array.from({ length: 7 }, (): DaySpec => { const lo = rnd() * 40 - 15, a = Math.floor(rnd() * 18); return { t: [lo, lo + 3 + rnd() * 10], gust: rnd() * 110, dir: rnd() * 360, cloud: rnd() * 100, code: [51, 61, 63, 73, 80, 95][Math.floor(rnd() * 6)], snow: rnd() < .2 ? 1 : 0, rain: rnd() < .4 ? [a, a + 4, rnd() * 5] : undefined }; }), Math.floor(rnd() * 24));
      const ids = [...QS, 'Vseeno grem', 'Dež me ne briga', 'Lahko grem ven?', 'Bo jutri lepo vreme?', 'hvala', 'bravo', 'bedak', 'Kako zanesljiva je napoved?', 'zalivanje danes', 'opozorila'].flatMap((q) => run(q, 'unfiltered', w, s, rnd).say).concat(voicedBriefing(w, k % 2 > 0, briefingPersona(w, 'unfiltered', s.mem, rnd)));
      ids.forEach((i) => { if (!(forLang(i, 'en') in cat) || !(forLang(i, 'sl') in catSl)) miss.add(i); if (/^(s|tip)\./.test(i)) expect(textOf(i)).toBeTruthy(); });
    }
    expect([...miss]).toEqual([]);
  });
});
