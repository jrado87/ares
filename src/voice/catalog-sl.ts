/** Slovenski besednjak z istimi ključi kot angleški. Števila so izpisana, da so skloni in naglasi pravilni. */
import { ACTIVITY_EN, ALERT_EN, COND_EN, DAY_KEYS, DIR_EN, EXTREMES, GUST, LEVELS, MM, PCT, REASON_EN, TEMP, WINDOW_LEN, WINDOW_START, WIND_EN, type ActivityId, type AlertType, type CondId, type DayKey, type Extreme, type Level, type ReasonId } from './catalog.ts';
import { personalityClips } from '../personality/engine.ts';

const ONE = ['nič', 'ena', 'dve', 'tri', 'štiri', 'pet', 'šest', 'sedem', 'osem', 'devet', 'deset', 'enajst', 'dvanajst', 'trinajst', 'štirinajst', 'petnajst', 'šestnajst', 'sedemnajst', 'osemnajst', 'devetnajst'];
const TEN = ['', '', 'dvajset', 'trideset', 'štirideset', 'petdeset', 'šestdeset', 'sedemdeset', 'osemdeset', 'devetdeset'];
export function numSl(n: number): string {
  if (n < 0) return `minus ${numSl(-n)}`;
  if (n >= 100) return n === 100 ? 'sto' : `sto ${numSl(n - 100)}`;
  if (n < 20) return ONE[n];
  const u = n % 10, t = TEN[Math.floor(n / 10)];
  return u ? `${u === 1 ? 'ena' : u === 2 ? 'dva' : ONE[u]}in${t}` : t;
}
const deg = (n: number) => { const a = Math.abs(n); return `${numSl(n)} ${a === 1 ? 'stopinja' : a === 2 ? 'stopinji' : a === 3 || a === 4 ? 'stopinje' : 'stopinj'}`; };
const are = (n: number) => { const a = Math.abs(n); return a === 2 ? 'sta' : a === 3 || a === 4 ? 'so' : 'je'; };
const fell = (n: number) => (n === 1 ? 'bo padel' : n === 2 ? 'bosta padla' : n === 3 || n === 4 ? 'bodo padli' : 'bo padlo');
const mil = (n: number) => (n === 1 ? 'en milimeter' : n === 2 ? 'dva milimetra' : n === 3 ? 'trije milimetri' : n === 4 ? 'štirje milimetri' : `${numSl(n)} milimetrov`);
const ORD = ['', 'prv', 'drug', 'tretj', 'četrt', 'pet', 'šest', 'sedm', 'osm', 'devet', 'deset', 'enajst', 'dvanajst', 'trinajst', 'štirinajst', 'petnajst', 'šestnajst', 'sedemnajst', 'osemnajst', 'devetnajst', 'dvajset', 'enaindvajset', 'dvaindvajset', 'triindvajset'];
const gen = (h: number) => (h === 0 ? 'polnoči' : `${ORD[h]}e ure`), loc = (h: number) => (h === 0 ? 'polnoči' : `${ORD[h]}i uri`);

const NOM = ['nedelja', 'ponedeljek', 'torek', 'sreda', 'četrtek', 'petek', 'sobota'], ACC = ['nedeljo', 'ponedeljek', 'torek', 'sredo', 'četrtek', 'petek', 'soboto'];
const word = (d: DayKey) => (d === 'today' ? 'danes' : d === 'tomorrow' ? 'jutri' : null);
const nom = (d: DayKey) => word(d) ?? NOM[d as number], acc = (d: DayKey) => word(d) ?? ACC[d as number], on = (d: DayKey) => word(d) ?? `v ${ACC[d as number]}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const ACT: Record<ActivityId, string> = { picnic: 'piknik', peka: 'peko pice na vrtu', bbq: 'žar', gardening: 'vrtnarjenje', mowing: 'košnjo', watering: 'zalivanje', cycling: 'kolesarjenje', running: 'tek', tennis: 'tenis', walking: 'sprehod', hiking: 'pohodništvo', sea: 'izlet na morje', photo: 'fotografiranje', fishing: 'ribolov', event: 'zunanji dogodek' };
/** [zdaj, napoved]: »Zunaj …« in »Jutri …«. */
const COND: Record<CondId, [string, string]> = {
  clear: ['je jasno', 'bo jasno'], mostlyClear: ['je pretežno jasno', 'bo pretežno jasno'], partly: ['je delno oblačno', 'bo delno oblačno'], overcast: ['je oblačno', 'bo oblačno'], fog: ['je megla', 'bo megleno'],
  drizzle: ['prši', 'bo pršilo'], rainLight: ['rahlo dežuje', 'bo rahlo deževalo'], rain: ['dežuje', 'bo deževalo'], rainHeavy: ['močno dežuje', 'bo močno deževalo'], freezing: ['dežuje in zmrzuje', 'bo dež zmrzoval, zato bo nevarno spolzko'],
  snowLight: ['rahlo sneži', 'bo rahlo snežilo'], snow: ['sneži', 'bo snežilo'], snowHeavy: ['močno sneži', 'bo močno snežilo'], showers: ['so plohe', 'bodo plohe'], thunder: ['so nevihte', 'bodo nevihte'], hail: ['so nevihte s točo', 'bodo nevihte s točo'],
};
const ALERT: Record<AlertType, [string, string]> = {
  rain: ['so napovedane močne padavine', 'Preverite odtoke in žlebove.'], thunder: ['so napovedane nevihte', 'Dokler ne minejo, ostanite v zaprtem prostoru.'], wind: ['je napovedan močan veter', 'Pospravite lahke predmete.'],
  gust: ['so napovedani nevarni sunki vetra', 'Zavarujte vse zunaj in se izogibajte izpostavljenim legam.'], bora: ['je napovedana močna burja', 'Zavarujte vse, kar bi radi obdržali.'], heat: ['je napovedana huda vročina', 'Poiščite senco in pijte dovolj vode.'],
  cold: ['je napovedan hud mraz', 'Toplo se oblecite.'], frost: ['je napovedana pozeba', 'Občutljive rastline pokrijte.'], snow: ['je napovedan sneg', 'Za pot si vzemite več časa.'], swing: ['je napovedana nenadna sprememba temperature', 'Oblecite se v plasteh.'],
};
const REASON: Record<ReasonId, string> = {
  rain: 'Glavna ovira je dež.', wind: 'Glavna ovira je veter.', gust: 'Največjo težavo predstavljajo sunki vetra.', cold: 'Preprosto je premrzlo.', heat: 'Glavna težava je vročina.', wet: 'Tla bodo verjetno še mokra.',
  thunder: 'Nevihte to možnost izključujejo.', dark: 'Zmanjka dnevne svetlobe.', cloud: 'Svetloba bo precej medla.', uv: 'Pazite na močno sonce.', sea: 'Morje je precej razburkano.', soon: 'To delo bo opravil dež.', none: 'Resnih ovir ne vidim.',
};
const LEVEL: Record<Level, string> = { excellent: 'odlične', good: 'dobre', acceptable: 'sprejemljive', poor: 'slabe' };
const WIND = ['', 'šibek', 'zmeren', 'okrepljen', 'močan', 'viharen'], DIR = ['severni', 'severovzhodni', 'vzhodni', 'jugovzhodni', 'južni', 'jugozahodni', 'zahodni', 'severozahodni'];
const EXT: Record<Extreme, string> = { calm: 'Najmanj vetra bo', windy: 'Najmočneje bo pihalo', dry: 'Najbolj suho bo', wet: 'Največ padavin bo', warm: 'Najtopleje bo', cool: 'Najhladneje bo', sunny: 'Najlepše bo' };

export function buildCatalogSl(): Record<string, string> {
  const c: Record<string, string> = {
    // Slovenski ARES ne pozdravlja uradno in ne uporablja nazivov; ključi .sir so tu le zaradi angleškega glasu.
    ...Object.fromEntries(Object.entries({ 'greet.morning': 'Jutro!', 'greet.day': 'Evo, sveže z neba.', 'greet.evening': 'Evo večerne izdaje.', 'greet.night': 'Aha, še nekdo, ki ne spi.', test: 'Evo me. Pregledal sem nebo in vaše načrte. Nebo je bolj urejeno.' }).flatMap(([k, t]) => [[k, t], [`${k}.sir`, t]])),
    online: 'Nebo sem že prebral. Konec je napet.',
    koper: 'Gremo v Koper.', place: 'Poglejmo vaš kraj.', offline: 'Tole je shranjena napoved, torej malo postana.', nodata: 'Napovedi nimam. Lahko bi si jo izmislil, pa si je ne bom.',
    own: 'To je moj lastni izračun, ne uradno opozorilo.', noalerts: 'Opozoril ni. Skoraj dolgčas.', next48: 'Dva dni naprej, gremo.', compare: 'Dvoboj dveh dni.', week: 'Teden na hitro.',
    steady: 'Nič posebnega se ne bo spremenilo.', unclear: 'Tole mi je ušlo. Poskusite še enkrat, malo drugače.', water: 'Vrt je žejen.', nowater: 'Vrt je že na svojem.',
    'dry.umbrella': 'Dežnik ima lahko prosto.', 'wet.umbrella': 'Dežnik gre z vami.', 'windy.hat': 'Klobuk naj ostane doma, če ga imate radi.', 'cold.coat': 'Plašč, in to ta debel.',
    'close.calm': 'Skratka, čisto spodoben dan.', 'close.rough': 'Vreme bo vstalo z levo nogo.', 'close.end': 'To je to.',
    'temp.warmer2': 'Jutri bo precej topleje.', 'temp.warmer1': 'Jutri bo malo topleje.', 'temp.same': 'Jutri bo pri temperaturi repriza.', 'temp.cooler1': 'Jutri bo malo hladneje.', 'temp.cooler2': 'Jutri bo precej hladneje.', 'wind.calm': 'Vetra skoraj ni.',
  };
  for (const t of TEMP) { c[`now.${t}`] = `Zunaj ${are(t)} ${deg(t)}.`; c[`feels.${t}`] = `Po občutku ${deg(t)}.`; c[`high.${t}`] = `Najvišja bo ${deg(t)}.`; c[`low.${t}`] = `Najnižja bo ${deg(t)}.`; }
  for (const k of Object.keys(COND_EN) as CondId[]) { c[`cond.${k}`] = `Zunaj ${COND[k][0]}.`; for (const d of DAY_KEYS) c[`exp.${d}.${k}`] = `${cap(on(d))} ${COND[k][1]}.`; }
  WIND_EN.forEach((_, i) => { if (i) DIR_EN.forEach((_d, j) => (c[`wind.${i}.${j}`] = `Piha ${WIND[i]} ${DIR[j]} veter.`)); });
  for (const g of GUST) c[`gust.${g}`] = `Sunki bodo dosegli do ${numSl(g)} kilometrov na uro.`;
  for (const p of PCT) c[`pct.${p}`] = `Možnost padavin: ${numSl(p)} odstotkov.`;
  for (const m of MM) c[`mm.${m}`] = `Vsega skupaj ${fell(m)} ${mil(m)}.`;
  for (const d of DAY_KEYS) {
    c[`dry.${d}`] = `${cap(on(d))} dežja ni pričakovati.`; c[`calmwind.${d}`] = `${cap(on(d))} veter ne bo povzročal težav.`; c[`nowin.${d}`] = `${cap(on(d))} ne najdem termina, ki bi ga lahko priporočil.`;
    for (const k of Object.keys(EXTREMES) as Extreme[]) c[`ext.${k}.${d}`] = `${EXT[k]} ${on(d)}.`;
    for (const a of Object.keys(ACTIVITY_EN) as ActivityId[]) c[`best.${a}.${d}`] = `Najboljši dan za ${ACT[a]} je ${nom(d)}.`;
  }
  for (const d of ['today', 'tomorrow'] as const) for (let h = 0; h < 24; h++) {
    c[`rainfrom.${d}.${h}`] = `${cap(on(d))} bodo padavine verjetne od ${gen(h)} naprej.`; c[`worse.${d}.${h}`] = `Razmere se bodo ${on(d)} po ${loc(h)} poslabšale.`;
    c[`better.${d}.${h}`] = `Razmere se bodo ${on(d)} po ${loc(h)} izboljšale.`; c[`windpeak.${d}.${h}`] = `Veter bo ${on(d)} najmočnejši okoli ${gen(h)}.`;
  }
  for (const s of WINDOW_START) for (const l of WINDOW_LEN) if (s + l <= 23) c[`win.${s}.${s + l}`] = `Najugodnejši čas je med ${ORD[s]}o in ${ORD[s + l]}o uro.`;
  for (const a of Object.keys(ACTIVITY_EN) as ActivityId[]) { c[`never.${a}`] = `Za ${ACT[a]} ta teden ne vidim dobre priložnosti.`; for (const l of LEVELS) c[`verdict.${a}.${l}`] = `Razmere za ${ACT[a]} bodo ${LEVEL[l]}.`; }
  for (const k of Object.keys(REASON_EN) as ReasonId[]) c[`why.${k}`] = REASON[k];
  for (const k of Object.keys(ALERT_EN) as AlertType[]) { c[`advice.${k}`] = ALERT[k][1]; for (const d of DAY_KEYS) c[`alert.${k}.${d}`] = `Opozorilo. Za ${acc(d)} ${ALERT[k][0]}.`; }
  return { ...c, ...personalityClips('sl') };
}
