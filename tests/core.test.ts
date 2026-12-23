import { measure } from '../src/voice/levels';
import { skyCode } from '../src/lib/weather';
import { describe, expect, it } from 'vitest';
import { answer, briefingText, norm, parse, type Ctx } from '../src/lib/assistant';
import { ACT_IDS, bestDay, computeAlerts, planWeek, turns } from '../src/lib/analysis';
import { sayBriefing, sayDay } from '../src/lib/speech';
import { buildCatalog } from '../src/voice/catalog';
import { buildCatalogSl } from '../src/voice/catalog-sl';
import { makeView, parseForecast } from '../src/lib/weather';
import { KOPER, WEEK, rawFixture, view, type DaySpec } from './fixture';

const v = view(WEEK), cat = buildCatalog();
const ask = (q: string, ctx: Ctx = {}, w = v) => answer(q, w, ctx, { sir: true, places: [KOPER, { id: 'lj', name: 'Ljubljana', lat: 46.05, lon: 14.5 }] });

describe('razumevanje', () => {
  it('prepozna dneve in dele dneva', () => {
    expect(parse(norm('Bo jutri popoldne deževalo?'), v)).toMatchObject({ partSl: 'popoldne', days: [{ date: '2026-06-02' }] });
    expect(parse(norm('konec tedna'), v).days.map((d) => d.date)).toEqual(['2026-06-06', '2026-06-07']);
    expect(parse(norm('naslednje tri dni'), v).days).toHaveLength(3);
    expect(parse(norm('v četrtek'), v).days[0].date).toBe('2026-06-04');
  });
  const cases: [string, RegExp][] = [
    ['Bo jutri deževalo?', /so padavine verjetne.*14\. ure/], ['Kateri dan bo ta teden najboljši za piknik?', /piknik je sobota/], ['Kdaj naj pokosim travo?', /najboljši dan za košnjo/],
    ['Bo konec tedna močna burja?', /Burje v napovedi ni|burje v napovedi ni/], ['Bo v sredo burja?', /burja bo močna/], ['Kateri dan bo najboljši za kolesarjenje?', /kolesarjenje/], ['Ali bo jutri primerno za tenis?', /tenis/],
    ['Pripravi vremensko poročilo za naslednje tri dni.', /Danes.*Jutri.*V sredo/s], ['Analiziraj naslednjih 48 ur.', /48 urah/], ['Ali naj danes zalijem vrt?', /zali/], ['Bo sobota primerna za izlet na morje?', /izlet na morje/],
    ['Kateri dan bo najmanj vetra?', /najmanj vetra bo v soboto/i], ['Primerjaj jutri in petek.', /Petek bo/], ['Kdaj se bo vreme poslabšalo?', /poslabšajo jutri/], ['Kdaj bo največja verjetnost padavin?', /jutri/], ['Kakšno bo vreme v četrtek?', /V četrtek|v četrtek/],
  ];
  it.each(cases)('%s', (q, re) => { const r = ask(q); expect(r.understood).toBe(true); expect(r.text).toMatch(re); });
  it('ob nejasnem vprašanju prosi za pojasnilo', () => { expect(ask('Koliko stane avto?').understood).toBe(false); expect(ask('asdf').text).toMatch(/nisem razumel/); });
  it('nadaljuje prejšnjo temo', () => { const c: Ctx = {}; ask('Ali bo jutri primerno za tenis?', c); expect(ask('Kaj pa v sredo?', c).text).toMatch(/tenis/); });
  it('ne odgovarja za drug kraj', () => expect(ask('Kakšno bo vreme v Ljubljani?').place?.name).toBe('Ljubljana'));
  it('brez podatkov ne ugiba', () => expect(answer('Bo jutri dež?', null, {}).say).toEqual(['nodata']));
});

describe('analiza', () => {
  it('sobota je najboljša za piknik, burna sreda najslabša', () => {
    const w = planWeek('picnic', v); expect(bestDay('picnic', v)!.day.date).toBe('2026-06-06'); expect(w[2].score).toBeLessThan(20);
  });
  it('burjo imenuje samo ob vzhodnem Jadranu', () => {
    expect(computeAlerts(v).map((a) => a.type)).toContain('bora');
    const paris = computeAlerts(view(WEEK, 9, { id: 'p', name: 'Pariz', lat: 48.85, lon: 2.35 })).map((a) => a.type);
    expect(paris).toContain('gust'); expect(paris).not.toContain('bora');
  });
  it('miren teden nima opozoril', () => expect(computeAlerts(view(Array(7).fill({})))).toEqual([]));
  it('zazna nevihte, sneg, vročino, mraz, pozebo in močan dež', () => {
    const t = (s: DaySpec[]) => computeAlerts(view(s)).map((a) => a.type);
    expect(t([{}, { rain: [14, 18, 8], code: 95 }])).toEqual(expect.arrayContaining(['thunder', 'rain']));
    expect(t([{ t: [-3, 1] }, { t: [-4, 1], rain: [8, 14, 1], snow: 2, code: 73 }])).toEqual(expect.arrayContaining(['snow', 'frost']));
    expect(t(Array(4).fill({ t: [22, 36] }))).toContain('heat'); expect(t(Array(3).fill({ t: [-14, -4] }))).toContain('cold');
    expect(t([{ t: [12, 26] }, { t: [8, 15] }])).toContain('swing');
  });
  it('najde poslabšanje jutri okoli 14. ure', () => { const w = turns(v.ahead).find((x) => x.kind === 'worse')!; expect(w.hour.date).toBe('2026-06-02'); expect(w.hour.h).toBeGreaterThanOrEqual(12); expect(w.hour.h).toBeLessThanOrEqual(15); });
});

describe('govor', () => {
  it('vsak izrečeni stavek obstaja v glasovnem paketu', () => {
    const rnd = (a: number, b: number) => a + Math.random() * (b - a), missing = new Set<string>(); let n = 0;
    const qs = ['bo dež?', 'veter jutri', 'burja', 'opozorila', '48 ur', 'primerjaj danes in soboto za tenis', 'ta teden vreme', 'najtoplejši dan', 'dežnik?', 'pozeba', 'nevihte', 'sneg', 'temperatura', 'zalivanje danes', 'kdaj se izboljša', 'kaj znaš', 'hvala', 'kateri dan najboljši za opravila'];
    for (let k = 0; k < 120; k++) {
      const spec = Array.from({ length: 7 }, (): DaySpec => { const lo = rnd(-20, 25), a = Math.floor(rnd(0, 20)); return { t: [lo, lo + rnd(2, 14)], gust: rnd(3, 150), dir: rnd(0, 360), cloud: rnd(0, 100), code: [51, 61, 65, 66, 73, 80, 95, 99][Math.floor(rnd(0, 8))], snow: rnd(0, 3), rain: Math.random() < .5 ? [a, a + 4, rnd(0, 12)] : undefined }; });
      const w = view(spec, Math.floor(rnd(0, 24)));
      const all = [...sayBriefing(w, computeAlerts(w), k % 2 === 0), ...w.days.flatMap((d) => sayDay(d, w).filter((x): x is string => !!x)), ...[...qs, ...ACT_IDS.map((id) => ['piknik', 'pico', 'žar', 'vrtnarjenje', 'kosim', 'zalivam', 'kolo', 'tek', 'tenis', 'sprehod', 'pohod', 'morje', 'fotografiranje', 'ribolov', 'dogodek'][ACT_IDS.indexOf(id)])].flatMap((q) => ask(q, {}, w).say)];
      all.forEach((id) => { n++; if (!(id in cat)) missing.add(id); });
    }
    expect(n).toBeGreaterThan(2000); expect([...missing]).toEqual([]);
  });
  it('poročilo ima vse zahtevane dele', () => expect(briefingText(v).map((x) => x.heading)).toHaveLength(7));
});

describe('besednjaka', () => { it('oba jezika imata iste stavke', () => { const own = (c: object) => Object.keys(c).filter((k) => !/^[qs]\./.test(k)).sort(); expect(own(buildCatalogSl())).toEqual(own(cat)); }); });

describe('stari podatki', () => {
  const fc = parseForecast(rawFixture('2026-05-31', [{}, ...WEEK]), KOPER, Date.parse('2026-06-01T07:00:00Z'));
  it('trenutne vrednosti po 90 minutah označi kot napoved', () => { expect(makeView(fc, Date.parse('2026-06-01T08:00:00Z'))!.liveIsForecast).toBe(false); expect(makeView(fc, Date.parse('2026-06-01T12:00:00Z'))!.liveIsForecast).toBe(true); });
  it('izloči pretekle dneve in zavrne pretečeno napoved', () => { expect(makeView(fc, Date.parse('2026-06-03T12:00:00Z'))!.days[0].date).toBe('2026-06-03'); expect(makeView(fc, Date.parse('2026-07-03T12:00:00Z'))).toBeNull(); });
  it('nepopoln odgovor vira zavrne', () => expect(() => parseForecast({ hourly: {} }, KOPER, 0)).toThrow());
});

describe('oblačnost in opis neba', () => {
  it('se ujemata, padavine in megla ostanejo', () => {
    expect(skyCode(2, 86)).toBe(3); expect(skyCode(3, 20)).toBe(1); expect(skyCode(1, 5)).toBe(0); expect(skyCode(2, 60)).toBe(2);
    for (const c of [45, 61, 95]) expect(skyCode(c, 10)).toBe(c); expect(skyCode(2, NaN)).toBe(2); expect(skyCode(NaN, 50)).toBeNaN();
  });
});
describe('glasnost za zagonsko animacijo', () => {
  it('loči nizke in visoke tone ter sledi času', () => {
    const rate = 22050, x = Float32Array.from({ length: rate * 2 }, (_, i) => Math.sin(2 * Math.PI * (i < rate ? 60 : 6000) * i / rate)), l = measure(x, rate);
    expect(l.low).toHaveLength(60); expect(l.low[15]).toBeGreaterThan(.9); expect(l.low[45]).toBeLessThan(.4); expect(l.high[45]).toBeGreaterThan(.9); expect(l.high[15]).toBeLessThan(.4);
  });
  it('tišina ne povzroči napake', () => { expect([...measure(new Float32Array(22050), 22050).mid].every((v) => v === 0)).toBe(true); });
});
