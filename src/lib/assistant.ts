/**
 * Pogovorni del: prepozna namen, dan, del dneva in dejavnost po pravilih ter odgovori iz napovedi.
 * To ni jezikovni model. Česar pravila ne pokrijejo, asistent pošteno vrne kot nejasno.
 */
import type { ActivityId, Extreme } from '../voice/catalog';
import type { Day, Hour, Place, View } from './types';
import {
  ACT, ACT_IDS, LEVEL_SL, bestDay, boraRegion, computeAlerts, isBora, isThunder, levelOf, maxBy, outdoorWindow, planDay, planWeek, reasonSl, turns,
  waterBalance, needsWater, wetHours, type DayPlan,
} from './analysis';
import { between, cap, clock, condSl, dateSl, dayKey, dayName, deg, dirFrom, fmt, kmh, mm, onDay, pct, tidy, weekday, windLevel, WIND_SL } from './text';
import { confidence } from '../personality/context';
import { clean, greet, sayAlert, sayBriefing, sayDay, sayExt, sayGust, sayMm, sayNow, sayPct, sayTurns, sayVerdict, sayWin, type Say } from './speech';

export interface Reply { text: string; basis?: string; say: string[]; date?: string;
  /** Dnevi, na katere se odgovor nanaša. */ dates?: string[]; /** Pogovorna tema za modul osebnosti. */ topic?: string; /** Klepet brez vremenskih podatkov. */ chat?: boolean; /** Osebnost naj ne dodaja ničesar. */ plain?: boolean;
  place?: Place; understood: boolean; ask?: string[] }
export interface Ctx { intent?: string; activity?: ActivityId; date?: string }

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

const ACT_RE: [ActivityId, RegExp][] = [
  ['picnic', /\bpiknik|\bpicnic/], ['peka', /\bpic[aeo]\b|\bpizz|\bpeko\b|\bpeci\b/], ['bbq', /\bzar\b|\bzara\b|\bzaru\b|\brostilj|\bbbq|\bbarbecue/],
  ['mowing', /\bkos(im|it|nj|ij|i)|\bpokos|\bmow/], ['watering', /\bzali[jv]|\bwater/], ['gardening', /\bvrtnar|\bsadi(m|ti|l)|\bposadi|\bdelo na vrtu|\bdela na vrtu|\bgarden/],
  ['cycling', /\bkoles|\bbicikl|\bcycl/], ['tennis', /\btenis|\btennis/], ['hiking', /\bpohod|\bhrib|\bv gore\b|\bplanin|\bhik/], ['sea', /\bmorj|\bplaz[aoi]|\bkopa(nj|ti|m|l)|\bbeach|\bsea\b/],
  ['photo', /\bfoto|\bslika(nj|ti|m|l)/], ['fishing', /\bribol|\bribar|\bfishing/], ['walking', /\bsprehod|\bwalk/], ['running', /\btek\b|\bteka\b|\bteku\b|\bteci\b|\bteka(l|ti|m)|\btecem|\brunning/],
  ['event', /\bdogod(ek|k)|\bporok|\bzabav|\bevent/],
];
const WD_RE = [/\bnedelj|\bsunday/, /\bponedelj|\bmonday/, /\btor(ek|ka|ku|kom)\b|\btuesday/, /\bsred[aoi]\b|\bwednesday/, /\bcetrt(ek|ka|ku|kom)\b|\bthursday/, /\bpet(ek|ka|ku|kom)\b|\bfriday/, /\bsobot|\bsaturday/];
const NUM: Record<string, number> = { dva: 2, dve: 2, tri: 3, treh: 3, stiri: 4, pet: 5, sest: 6, sedem: 7 };

export interface Parsed { days: Day[]; explicit: boolean; span: boolean; part?: [number, number]; partSl?: string; activity?: ActivityId; past: boolean }
export function parse(q: string, v: View): Parsed {
  const found = new Map<number, Day>();
  const put = (d?: Day) => { if (d) found.set(v.days.indexOf(d), d); };
  let span = false;
  if (/\bdanes|\bdanasnj|\bnocoj|\btoday|\btonight/.test(q)) put(v.days[0]);
  if (/\bjutri|\bjutrisnj|\btomorrow/.test(q)) put(v.days[1]);
  if (/\bpojutrisnj/.test(q)) put(v.days[2]);
  if (/\bvikend|\bkon(ec|cu|ca) tedna|\bweekend/.test(q)) { span = true; v.days.filter((d) => [0, 6].includes(weekday(d.date))).forEach(put); }
  WD_RE.forEach((re, i) => { if (re.test(q)) put(v.days.find((d) => weekday(d.date) === i)); });
  const m = q.match(/\b(\d+|dva|dve|tri|treh|stiri|pet|sest|sedem)\s+(dni|dneh|dneva|dnevi|days)\b/);
  if (m) { span = true; v.days.slice(0, Math.min(7, Math.max(1, NUM[m[1]] ?? +m[1]))).forEach(put); }
  if (/\b(ta|tem|tega|celoten|cel|ves|naslednji|this) (teden|tednu|tedna|week)\b|\btedensk|\b7 dnevn/.test(q) && !/\bkon/.test(q)) { span = true; v.days.forEach(put); }
  const parts: [RegExp, [number, number], string][] = [
    [/\bzjutraj|\bjutro\b|\bjutranj|\bmorning/, [6, 10], 'zjutraj'], [/\bdopoldn|\bpred poldne/, [8, 12], 'dopoldne'], [/\bpopoldn|\bafternoon/, [12, 18], 'popoldne'],
    [/\bzvecer|\bvecer|\bnocoj|\bevening|\btonight/, [18, 23], 'zvečer'], [/\bponoci|\bnoc\b/, [22, 24], 'ponoči']];
  const p = parts.find(([re]) => re.test(q));
  const at = q.match(/\bob (\d{1,2})\b/), hr = at ? +at[1] : NaN;
  const days = [...found].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return {
    days, explicit: days.length > 0, span, part: hr < 24 ? [hr, hr + 1] : p?.[1], partSl: hr < 24 ? `ob ${hr}. uri` : p?.[2],
    activity: ACT_RE.find(([, re]) => re.test(q))?.[0], past: /\bvceraj|\bprejsnj|\blani\b|\byesterday/.test(q),
  };
}

const EXT: [RegExp, Extreme, (d: Day) => number, string, (d: Day) => string][] = [
  [/\bnajmanj (je |bo |bi bilo )?vet|\bnajmanj piha|\bnajsibkejs\w* vet/, 'calm', (d) => -d.gust - d.wind, 'najmanj vetra', (d) => `sunki do ${kmh(d.gust)}`],
  [/\bnajvec (je |bo )?vet|\bnajmocnejs\w* (vet|burj|sunk)|\bnajbolj (vetrov|piha)|\bnajvec burj/, 'windy', (d) => d.gust, 'najmočnejši veter', (d) => `sunki do ${kmh(d.gust)}`],
  [/\bnajmanj (dez|padav|moker)|\bnajbolj suh/, 'dry', (d) => -d.mm - d.pp / 50, 'najmanj padavin', (d) => `${mm(d.mm)}, verjetnost ${pct(d.pp)}`],
  [/\bnajvec (dez|padav)|\bnajbolj (moker|dezev)|\bnajvecja verjetnost (dez|padav)|\bnajmocnejs\w* (dez|padav)/, 'wet', (d) => d.mm + d.pp / 50, 'največ padavin', (d) => `${mm(d.mm)}, verjetnost ${pct(d.pp)}`],
  [/\bnajtopl|\bnajbolj (topel|vroc)|\bnajvisj\w* temp|\bnajvec stopinj/, 'warm', (d) => d.tmax, 'najtopleje', (d) => `do ${deg(d.tmax)}`],
  [/\bnajhladn|\bnajbolj (mrzel|hlad)|\bnajmrzl|\bnajnizj\w* temp/, 'cool', (d) => -d.tmin, 'najhladneje', (d) => `do ${deg(d.tmin)}`],
  [/\bnajbolj (soncn|jas)|\bnajvec sonc|\bnajlepsi|\bnajlepse/, 'sunny', (d) => -avg(d.hours.filter((h) => h.isDay), 'cloud') - d.pp / 2, 'najlepše', (d) => `${condSl(d.code)}, oblačnost podnevi ${pct(avg(d.hours.filter((h) => h.isDay), 'cloud'))}`],
];
const avg = (hs: Hour[], k: keyof Hour) => (hs.length ? hs.reduce((s, h) => s + (h[k] as number), 0) / hs.length : NaN);

const INTENTS: [string, RegExp][] = [
  ['help', /\bkaj (vse )?(znas|zmores|lahko)|\bpomoc\b|\bhelp\b/], ['who', /\bkdo si\b|\bkako ti je ime|\bjarvis kdo|\bsi (ai|umetna)|\bwho are you/],
  ['thanks', /\bhval[ao]|\bthank/], ['insult', /\bneumn|\bbedak|\bidiot|\bbutast|\bnesposob|\bzanic\b|\bstupid|\buseless/], ['praise', /\b(si|res) (super|car|odlic|genial|dober|pameten|zakon)|\bbravo|\bdobro opravlj|\bwell done|\bgood job/],
  ['sure', /\bzanesljiv|\bprepric|\bzagotovo|\bgotov|\bverjam|\bhow sure|\bconfiden/],
  ['dontcare', /\bvseeno mi je|\b(me )?ne briga|\bme ne moti|\bbriga me|\b(ni|ne bo) (noben |nobenega )?(problem|tezav|panik)|\bdon t care/], ['goout', /\b(grem|gremo|lahko|smem)\b.*\bven\b|\bgo out/],
  ['isgood', /\b(bo|je) .*\b(lepo|dobro|v redu)\b|\bweather be good/], ['joke', /\bsal[aoe]|\bpovej kaj (smesn|zabavn)|\bjoke/],
  ['compare', /\bprimerj|\brazlik|\bcompare/], ['h48', /\b48 ur|\bnaslednj\w* (dva dni|dveh dneh)|\bspreminja/],
  ['turn', /\bposlabsa|\bizboljsa|\bspremeni|\bdo kdaj/], ['briefing', /\bporocil|\bpovzetek|\bbriefing|\bpovzemi/],
  ['alerts', /\bopozoril|\bnevarn|\balarm/], ['bora', /\bburj/], ['thunder', /\bnevih|\bgrme|\bstrel|\btoc[aoe]\b|\bthunder/], ['snow', /\bsne[gz]|\bsnow/],
  ['clothes', /\bdezni|\bjakn|\boblec|\boblek|\bplasc|\bumbrella/], ['frost', /\bpozeb|\bslan[aoe]\b|\bzmrz|\bzmrzal/],
  ['sun', /\bvzhod sonc|\bzahod|\bsoncni (vzhod|zahod)|\bsonce (vzide|zaide)|\bsvit|\bsun(rise|set)/], ['uv', /\buv\b|\bsoncn\w* krem|\bopek/],
  ['humidity', /\bvlag|\bvlazn/], ['pressure', /\btlak/], ['seaTemp', /\btemperatur\w* morj|\bvalov/], ['fog', /\bmegl/],
  ['rain', /\bdez|\bpadav|\bmokro|\bplohe|\brain/], ['wind', /\bvet(er|r)|\bpiha|\bsunk|\bwind/], ['temp', /\btemperatur|\bstopinj|\btopl|\bhlad|\bmraz|\bvroc|\bmrz|\btemp/],
  ['clouds', /\boblac|\bsonc|\bjasn|\bsunny/], ['best', /\bnajbolj|\bnajprimern|\bnajugodn|\bopravil|\baktivnost|\bdejavnost|\bna prostem|\bven\b|\bzunaj/],
  ['now', /\btrenutn|\bzdaj|\bsedaj|\bnow\b/], ['summary', /\bvreme|\bkaj bo\b|\bnapoved|\bkaksn|\bkako bo|\bkaj nas caka|\bweather|\bforecast/],
];

const daySummary = (d: Day, v: View) =>
  `${cap(onDay(d.date, v.now))} (${dateSl(d.date)}): ${condSl(d.code)}, od ${deg(d.tmin)} do ${deg(d.tmax)}, padavine ${mm(d.mm)} (${pct(d.pp)}), sunki do ${kmh(d.gust)}.`;

export function briefingText(v: View): { heading: string; text: string }[] {
  const [a, b] = v.days, c = v.live, rest = a.hours.filter((h) => h.t >= v.now.slice(0, 13)), wet = wetHours(rest);
  const w = outdoorWindow(a, v), al = computeAlerts(v), ts = turns(v.ahead.slice(0, 36)), g = maxBy(rest, (h) => h.gust);
  const total = rest.reduce((s, h) => s + (h.mm || 0), 0);
  const out = [
    { heading: v.liveIsForecast ? 'Zdaj, po shranjeni napovedi' : 'Trenutno', text: `${deg(c.temp)}, ${condSl(c.code)}. Občutek je ${deg(c.feels)}, ${WIND_SL[windLevel(c.wind)]} z ${dirFrom(c.dir)}.`.replace(' z s', ' s s') },
    { heading: 'Razvoj danes', text: rest.length < 3 ? 'Dan se izteka, bistvenih sprememb ni več pričakovati.' : `Do konca dneva od ${deg(Math.min(...rest.map((h) => h.temp)))} do ${deg(Math.max(...rest.map((h) => h.temp)))}. ${turnText(ts.filter((t) => t.hour.date === a.date).slice(0, 2), v)}` },
    { heading: 'Padavine', text: wet.length ? `Verjetne od ${wet[0].h}. ure, skupaj okoli ${mm(total)}, verjetnost do ${pct(Math.max(...rest.map((h) => h.pp)))}.` : `Do konca dneva jih ni pričakovati (verjetnost do ${pct(Math.max(...rest.map((h) => h.pp)))}).` },
    { heading: 'Veter', text: `Sunki do ${kmh(g.gust)} okoli ${g.h}. ure${isBora(v.place, g.dir, g.gust) ? ', piha burja' : ''}.` },
    { heading: 'Najboljši čas zunaj', text: w ? `${cap(between(w.from, w.to))}.` : 'Danes ni več okna, ki bi ga z mirno vestjo priporočil.' },
  ];
  if (b) out.push({ heading: 'Jutri', text: `${cap(condSl(b.code))}, od ${deg(b.tmin)} do ${deg(b.tmax)}, padavine ${mm(b.mm)}, sunki do ${kmh(b.gust)}. ${b.tmax - a.tmax >= 1.5 ? 'Topleje kot danes.' : b.tmax - a.tmax <= -1.5 ? 'Hladneje kot danes.' : 'Temperatura bo podobna današnji.'}` });
  out.push({ heading: 'Opozorila (lasten izračun)', text: al.length ? al.slice(0, 3).map((x) => `${x.title}: ${x.text}`).join(' ') : 'Po mojih izračunih jih ni.' });
  return out.map((x) => ({ ...x, text: tidy(x.text) }));
}

function turnText(ts: ReturnType<typeof turns>, v: View) {
  if (!ts.length) return 'Izrazite spremembe ni na vidiku.';
  return ts.map((t) => `Razmere se ${t.kind === 'worse' ? 'poslabšajo' : 'izboljšajo'} ${onDay(t.hour.date, v.now)} po ${t.hour.h}. uri, predvsem zaradi ${t.kind === 'worse' ? (t.cause === 'rain' ? 'padavin' : 'močnejšega vetra') : t.cause === 'rain' ? 'manj padavin' : 'slabšega vetra'}.`).join(' ');
}

function verdict(id: ActivityId, p: DayPlan, v: View): string {
  const r = ACT[id], d = onDay(p.day.date, v.now);
  if (!p.win) return `${cap(d)} za ${r.za} ni več dovolj ustreznih ur.`;
  const l = levelOf(p.score);
  if (l === 'poor') return `${cap(d)} ${r.za === 'zalivanje' ? 'zalivanje ni potrebno ali smiselno' : `razmere za ${r.za} niso primerne`}: ${reasonSl(p.win.why, p.win, id)}.`;
  return `${cap(d)} so razmere za ${r.za} ocenjene ${LEVEL_SL[l]} (${p.score}/100). Najboljši čas je ${between(p.win.from, p.win.to)}; ${reasonSl(p.win.why, p.win, id)}.`;
}
const basisOf = (p: DayPlan) => (p.win ? `občutek ${deg(avg(p.win.hours, 'feels'))}, verjetnost padavin do ${pct(Math.max(...p.win.hours.map((h) => h.pp)))}, sunki do ${kmh(Math.max(...p.win.hours.map((h) => h.gust)))}` : undefined);

export function answer(question: string, v: View | null, ctx: Ctx, opts: { sir: boolean; places?: Place[] } = { sir: true }): Reply {
  if (!v) return { text: 'Brez vremenskih podatkov bi samo ugibal, tega pa ne počnem. Povežite se in poskusite znova.', say: ['nodata'], understood: true };
  const q = norm(question).replace(/\b(ares|jarvis|sir|gospod)\b/g, '').replace(/\s+/g, ' ').trim();
  const p = parse(q, v), hit = INTENTS.filter(([, re]) => re.test(q)).map((x) => x[0]);
  const ext = EXT.find(([re]) => re.test(q));
  let intent = hit[0], act = p.activity;
  const defy = /\bvseeno (bom|grem|gremo|bomo)|\b(bom|grem|gremo) .*\bvseeno|\bpa bom\b|\bkljub temu\b|\banyway/.test(q);
  const R = (text: string, say: Say, extra: Partial<Reply> = {}): Reply => ({ text: tidy(text), say: clean(say), understood: true, dates: p.explicit ? p.days.map((d) => d.date) : undefined, ...extra });

  if (p.past) return R('Arhiva preteklega vremena ne vodim; poznam samo trenutno stanje in napoved za sedem dni.', ['unclear']);
  const other = opts.places?.find((x) => { const n = norm(x.name), stem = n.length > 5 ? n.slice(0, -2) : n.slice(0, Math.max(4, n.length - 1)); return x.name !== v.place.name && new RegExp(`\\b(v|na|za|pri) ${stem}`).test(q); });
  if (other) return R(`Ta napoved velja za kraj ${v.place.name}. Za ${other.name} moram najprej zamenjati lokacijo.`, [], { place: other });

  // Nadaljevanje: »kaj pa v petek?«
  if (!intent && !act && !ext && p.explicit && q.split(' ').length <= 5) { intent = ctx.intent ?? 'summary'; act = ctx.activity; if (['compare', 'h48', 'briefing'].includes(intent)) intent = 'summary'; }
  const target = p.days[0] ?? v.days[0];
  const remember = (i: string, a?: ActivityId) => { ctx.intent = i; ctx.activity = a; };

  if (intent === 'compare') {
    const [a, b] = p.days.length > 1 ? p.days : p.days.length === 1 && p.days[0] !== v.days[0] ? [v.days[0], p.days[0]] : [v.days[0], v.days[1]];
    if (!b) return R('Za primerjavo potrebujem dva dni znotraj sedemdnevne napovedi.', ['unclear'], { understood: false });
    remember('compare');
    const id: ActivityId = act ?? 'walking', x = planDay(id, a, v), y = planDay(id, b, v), dt = b.tmax - a.tmax, dg = b.gust - a.gust, dm = b.mm - a.mm;
    const bn = cap(dayName(b.date, v.now)), better = Math.abs(x.score - y.score) < 5 ? null : x.score > y.score ? a : b;
    return R(`${daySummary(a, v)} ${daySummary(b, v)} ${bn} bo ${Math.abs(dt) < 1 ? 'temperaturno podoben' : `${dt > 0 ? 'toplejši' : 'hladnejši'} za ${fmt(Math.abs(dt))} °C`}, ${Math.abs(dg) < 5 ? 's podobnim vetrom' : dg > 0 ? 'bolj vetroven' : 'manj vetroven'} in ${Math.abs(dm) < .5 ? 'glede padavin enak' : dm > 0 ? 'bolj moker' : 'bolj suh'}. Za ${act ? ACT[act].za : 'čas na prostem'} ${better ? `je boljša izbira ${dayName(better.date, v.now)}` : 'sta oba dneva približno enakovredna'}.`.replace(/(Sreda|Sobota|Nedelja) bo temperaturno podoben/, '$1 bo temperaturno podobna').replace(/(Sreda|Sobota|Nedelja) bo (toplejši|hladnejši)(.*?)(bolj|manj) vetroven/, (_, d, t, m, k) => `${d} bo ${t.replace('ši', 'ša')}${m}${k} vetrovna`),
      ['compare', ...sayDay(a, v).slice(0, 2), ...sayDay(b, v).slice(0, 2), better && act && `best.${act}.${dayKey(better.date, v.now)}`]);
  }
  if (intent === 'h48') {
    remember('h48');
    const hs = v.ahead.slice(0, 48), wet = wetHours(hs), g = maxBy(hs, (h) => h.gust), hot = maxBy(hs, (h) => h.temp), cold = maxBy(hs, (h) => -h.temp);
    return R((`V naslednjih 48 urah bo od ${deg(cold.temp)} do ${deg(hot.temp)}. ${turnText(turns(hs).slice(0, 3), v)} ${wet.length ? `Padavine: ${wet.length} ur z verjetnim dežjem ali snegom, prva ${onDay(wet[0].date, v.now)} ob ${wet[0].h}. uri, skupaj ${mm(hs.reduce((s, h) => s + (h.mm || 0), 0))}.` : 'Izrazitejših padavin ni v napovedi.'} Najmočnejši sunki, do ${kmh(g.gust)}, so predvideni ${onDay(g.date, v.now)} okoli ${g.h}. ure.`),
      ['next48', ...sayTurns(v), !wet.length ? 'dry.today' : typeof dayKey(wet[0].date, v.now) === 'string' && `rainfrom.${dayKey(wet[0].date, v.now)}.${wet[0].h}`, sayGust(g.gust)], { date: v.days[0].date });
  }
  if (intent === 'briefing') {
    remember('briefing');
    if (p.days.length > 1 || (p.explicit && p.days[0] !== v.days[0])) return R((`Poročilo. ${p.days.map((d) => daySummary(d, v)).join(' ')}`), [p.days.length > 3 && 'week', ...p.days.flatMap((d) => sayDay(d, v))], { date: p.days[0].date });
    return R(briefingText(v).map((x) => `${x.heading}: ${x.text}`).join('\n'), sayBriefing(v, computeAlerts(v), opts.sir));
  }

  if (ext && !act) {
    const [, e, f, label, fact] = ext, pool = p.days.length > 1 ? p.days : v.days, d = maxBy(pool, f);
    remember(e === 'calm' || e === 'windy' ? 'wind' : e === 'dry' || e === 'wet' ? 'rain' : 'temp');
    if (e === 'wet' && d.mm < .3) return R('V obravnavanih dneh praktično ni padavin, zato najbolj mokrega dneva ni.', [`dry.${dayKey(d.date, v.now)}`]);
    return R((`${cap(label)} bo ${onDay(d.date, v.now)}, ${dateSl(d.date)}: ${fact(d)}.`), [sayExt(e, d.date, v), (e === 'windy' || e === 'calm') && sayGust(d.gust), e === 'wet' && sayMm(d.mm)], { date: d.date });
  }

  // »Vseeno grem«: brez navedene dejavnosti se nanaša na prejšnje vprašanje.
  if (defy && !act && !/\bven\b/.test(q)) act = ctx.activity;
  if (defy && !act) { const d = target; return R((daySummary(d, v)), sayDay(d, v), { topic: 'defy', date: d.date }); }
  if (act) {
    remember('activity', act);
    if (defy) { const d = p.days[0] ?? v.days.find((x) => x.date === ctx.date) ?? v.days[0], pl = planDay(act, d, v, p.part); return R((verdict(act, pl, v)), sayVerdict(act, pl), { basis: basisOf(pl), date: d.date, topic: 'defy' }); }
    const pool = p.explicit ? p.days : v.days, r = ACT[act];
    if (act === 'watering' && pool.length === 1) {
      const d = pool[0], b = waterBalance(d, v), yes = needsWater(d, v), pl = planDay(act, d, v);
      const fact = `Bilanca padavin in izhlapevanja: ${fmt(b.rain, 1)} mm proti ${fmt(b.et0, 1)} mm`;
      return R((yes ? `${onDay(d.date, v.now)} je zalivanje smiselno.${pl.win ? ` Najprimerneje ${between(pl.win.from, pl.win.to)}, ko je izhlapevanje manjše.` : ''}` : `${onDay(d.date, v.now)} vrta ni treba zalivati${b.rainNext >= 2 ? `, saj je v naslednjem dnevu napovedanih ${mm(b.rainNext)}` : d.tmax < 8 ? '; prehladno je, da bi rastline to potrebovale' : ', izhlapelo je manj, kot je v tleh'}.`),
        [yes ? 'water' : 'nowater', yes && sayWin(pl.win), !yes && b.rainNext >= 2 && 'why.soon'], { basis: fact, date: d.date });
    }
    if (pool.length === 1) { ctx.date = pool[0].date; const pl = planDay(act, pool[0], v, p.part); return R((verdict(act, pl, v)), sayVerdict(act, pl), { basis: basisOf(pl), date: pool[0].date }); }
    const plans = planWeek(act, v, pool), top = bestDay(act, v, pool);
    if (!top || top.score < 38) {
      const w = maxBy(plans, (x) => x.score);
      return R((`v ${p.explicit ? 'izbranih dneh' : 'naslednjih sedmih dneh'} ne vidim dobre priložnosti za ${r.za}. ${w.win ? `Še najbližje je ${dayName(w.day.date, v.now)}, a ${reasonSl(w.win.why, w.win, act)}.` : ''}`), [!p.explicit && `never.${act}`, w.win && `why.${w.win.why}`], { date: w.day.date });
    }
    ctx.date = top.day.date;
    const second = plans.filter((x) => x !== plans.find((y) => y.day === top.day) && x.score >= 50).sort((a, b) => b.score - a.score)[0];
    return R((`najboljši dan za ${r.za} je ${dayName(top.day.date, v.now)}, ${dateSl(top.day.date)}, ${between(top.win!.from, top.win!.to)} (${LEVEL_SL[levelOf(top.score)]}, ${top.score}/100): ${reasonSl(top.win!.why, top.win, act)}.${second ? ` Druga možnost: ${dayName(second.day.date, v.now)} (${second.score}/100).` : ''}`),
      [`best.${act}.${dayKey(top.day.date, v.now)}`, sayWin(top.win), `why.${top.win!.why}`], { basis: basisOf(top), date: top.day.date });
  }

  const scope = p.explicit ? p.days : v.days.slice(0, 2);
  const hours = (d: Day) => { const hs = d.hours.filter((h) => h.t >= v.now.slice(0, 13) && (!p.part || (h.h >= p.part[0] && h.h < p.part[1]))); return hs.length ? hs : d.hours; };
  const when = (d: Day) => `${onDay(d.date, v.now)}${p.partSl ? ' ' + p.partSl : ''}`;
  const each = (f: (d: Day, hs: Hour[]) => string) => scope.map((d) => f(d, hours(d))).join(' ');
  const flat = scope.flatMap(hours);

  switch (intent) {
    case 'help': return R('Odgovarjam o vremenu za naslednjih sedem dni: dež, sneg, veter in burja, temperatura, UV, nevihte, opozorila, primerjava dni, poročila ter najboljši čas za 15 dejavnosti od piknika do ribolova. Vprašanja prepoznavam po pravilih, zato mi najbolj ustrezajo kratka in konkretna.', ['online'], { plain: true, ask: ['Analiziraj naslednjih 48 ur', 'Kdaj naj pokosim travo?', 'Primerjaj jutri in petek'] });
    case 'who': return R('Sem ARES, vremenski asistent. Ime zveni bojevito, največ pa se prepiram z oblaki. Nisem jezikovni model: vprašanja prepoznavam s pravili, sklepe pa računam iz napovedi na vaši napravi.', ['online'], { plain: true });
    case 'thanks': return R('Ni za kaj.', [], { topic: 'thanks', chat: true });
    case 'praise': return R('Lepo slišati.', [], { topic: 'praise', chat: true });
    case 'insult': return R('Zabeleženo.', [], { topic: 'insult', chat: true });
    case 'joke': return R('Vremenoslovje je edini poklic, v katerem lahko rečete »40 % možnosti« in imate vedno prav.', [], { plain: true });
    case 'sure': { const ds = p.explicit ? p.days : v.days; return R((`moja groba ocena zanesljivosti: ${ds.map((d) => `${dayName(d.date, v.now)} ${confidence(d, v)} %`).join(', ')}. Pada z oddaljenostjo dneva in z neodločno verjetnostjo padavin.`), [], { topic: 'uncertain', date: ds[0].date }); }
    case 'dontcare': return R((daySummary(target, v)), sayDay(target, v), { topic: 'dontcare', date: target.date });
    case 'goout': { const d = target, w = outdoorWindow(d, v); return R((`${daySummary(d, v)} ${w ? `Najboljši čas zunaj je ${between(w.from, w.to)}.` : 'Dobrega okna za čas zunaj ne vidim.'}`), [...sayDay(d, v).slice(0, 1), w ? sayWin(w) : `nowin.${dayKey(d.date, v.now)}`], { topic: 'goout', date: d.date }); }
    case 'isgood': { const d = p.days[0] ?? v.days[1] ?? v.days[0]; return R((daySummary(d, v)), sayDay(d, v), { topic: 'isgood', date: d.date }); }
    case 'turn': { remember('turn'); const ts = turns(v.ahead), want = /izbolj/.test(q) ? 'better' : /poslab/.test(q) ? 'worse' : null, pick = ts.filter((t) => (!want || t.kind === want) && (!p.explicit || p.days.some((d) => d.date === t.hour.date))).slice(0, want ? 1 : 2);
      return R((pick.length ? turnText(pick, v) : `${want === 'worse' ? 'izrazitega poslabšanja' : want === 'better' ? 'izrazitega izboljšanja' : 'izrazite spremembe'} v napovedi ne vidim.`), pick.length ? pick.map((t) => { const k = dayKey(t.hour.date, v.now); return typeof k === 'string' && `${t.kind}.${k}.${t.hour.h}`; }) : ['steady'], { date: pick[0]?.hour.date }); }
    case 'alerts': { const al = computeAlerts(v).filter((a) => !p.explicit || p.days.some((d) => a.dates.includes(d.date)));
      return R(al.length ? `Moji izračuni, ne uradna opozorila. ${al.map((a) => `${a.title}: ${a.text} ${a.advice}`).join(' ')}` : 'Po mojih izračunih nič ne presega pragov za opozorilo. Uradna opozorila objavlja ARSO.', al.length ? [...al.slice(0, 3).flatMap((a) => sayAlert(a, v)), 'own'] : ['noalerts'], { date: al[0]?.date }); }
    case 'bora': case 'wind': { remember(intent);
      const g = maxBy(flat, (h) => h.gust), region = boraRegion(v.place), blow = flat.filter((h) => isBora(v.place, h.dir, h.gust));
      let head = '';
      if (intent === 'bora') head = !region ? 'Burja je veter vzhodnega Jadrana, zato tu povem samo o vetru na splošno. ' : blow.length ? `${maxBy(blow, (h) => h.gust).gust >= 60 ? 'Da, burja bo močna' : 'Burja bo pihala, a ne močno'}: od ${onDay(blow[0].date, v.now)} od ${blow[0].h}. ure, sunki do ${kmh(maxBy(blow, (h) => h.gust).gust)}. `.replace('od danes od', 'danes od').replace('od jutri od', 'jutri od').replace('od v ', 'v ') : 'Burje v napovedi ni. ';
      return R((head + each((d, hs) => { const w = maxBy(hs, (h) => h.gust); return `${cap(when(d))}: ${WIND_SL[windLevel(maxBy(hs, (h) => h.wind).wind)]} z ${dirFrom(w.dir)}, sunki do ${kmh(w.gust)} okoli ${w.h}. ure.`.replace(' z s', ' s s'); })),
        [windLevel(g.wind) === 0 ? 'wind.calm' : null, g.gust < 40 ? `calmwind.${dayKey(g.date, v.now)}` : sayGust(g.gust), g.gust >= 40 && typeof dayKey(g.date, v.now) === 'string' && `windpeak.${dayKey(g.date, v.now)}.${g.h}`, g.gust >= 60 && 'windy.hat'], { date: g.date }); }
    case 'rain': case 'clothes': { remember('rain');
      const wet = wetHours(flat), k = dayKey(scope[0].date, v.now);
      const t = each((d, hs) => { const w = wetHours(hs), m = hs.reduce((s, h) => s + (h.mm || 0), 0), pm = Math.max(...hs.map((h) => h.pp)); return w.length ? `${cap(when(d))} so padavine verjetne (${pct(pm)}), od ${w[0].h}. ure, skupaj okoli ${mm(m)}.` : pm >= 30 ? `${cap(when(d))} je možnost padavin ${pct(pm)}, a količina je majhna (${mm(m)}).` : `${cap(when(d))} dežja ni pričakovati (${pct(pm)}).`; });
      const pack = intent === 'clothes' ? ` ${wet.length ? 'Dežnik vzemite s seboj.' : 'Dežnik ima lahko prosto.'} Občutek bo med ${deg(Math.min(...flat.map((h) => h.feels)))} in ${deg(Math.max(...flat.map((h) => h.feels)))}${Math.min(...flat.map((h) => h.feels)) < 8 ? ', zato bo topla jakna dobra družba' : ''}.` : '';
      return R((t + pack), wet.length ? [typeof dayKey(wet[0].date, v.now) === 'string' && `rainfrom.${dayKey(wet[0].date, v.now)}.${wet[0].h}`, sayPct(Math.max(...flat.map((h) => h.pp))), sayMm(flat.reduce((s, h) => s + (h.mm || 0), 0)), 'wet.umbrella'] : [`dry.${k}`, intent === 'clothes' && 'dry.umbrella'], { date: wet[0]?.date ?? scope[0].date }); }
    case 'snow': { remember('snow'); const pool = p.explicit ? p.days : v.days, s = pool.filter((d) => d.snow > 0);
      return R((s.length ? `sneg je v napovedi: ${s.map((d) => `${onDay(d.date, v.now)} okoli ${fmt(d.snow, 1)} cm`).join(', ')}.` : `snega ${p.explicit ? 'v tem času' : 'v naslednjih sedmih dneh'} ni v napovedi.`), s.length ? [`exp.${dayKey(s[0].date, v.now)}.snow`] : ['steady'].filter(() => false), { date: s[0]?.date }); }
    case 'thunder': { remember('thunder'); const pool = (p.explicit ? p.days : v.days), th = pool.flatMap((d) => d.hours).filter((h) => h.t >= v.now.slice(0, 13) && isThunder(h.code));
      return R((th.length ? `nevihte so možne ${onDay(th[0].date, v.now)} od ${th[0].h}. ure. Čas in kraj nevihte sta v modelu precej negotova.` : 'nevihte v napovedi niso predvidene.'), th.length ? [`alert.thunder.${dayKey(th[0].date, v.now)}`, 'advice.thunder', 'own'] : ['noalerts'], { date: th[0]?.date }); }
    case 'frost': { remember('frost'); const pool = p.explicit ? p.days : v.days, f = pool.filter((d) => d.tmin <= 0);
      return R((f.length ? `temperatura se spusti do ledišča ali pod njega: ${f.map((d) => `${onDay(d.date, v.now)} do ${deg(d.tmin)}`).join(', ')}.` : `ledišča ne dosežemo; najnižja je ${deg(Math.min(...pool.map((d) => d.tmin)))}.`), f.length ? [`alert.frost.${dayKey(f[0].date, v.now)}`, 'advice.frost'] : [], { date: f[0]?.date }); }
    case 'seaTemp': case 'fog': case 'uv': case 'humidity': case 'pressure': case 'clouds': case 'sun': {
      remember(intent);
      const text = intent === 'seaTemp' ? (v.sea ? `Morje ima okoli ${deg(v.sea.temp)}, valovi so visoki ${fmt(v.sea.wave, 1)} m. To je ocena modela, ne meritev boje.` : 'Za to lokacijo podatkov o morju ni.')
        : intent === 'fog' ? (() => { const f = flat.filter((h) => h.code === 45 || h.code === 48); return f.length ? `Megla je možna ${onDay(f[0].date, v.now)} od ${f[0].h}. ure.` : 'Megle v napovedi ni.'; })()
          : intent === 'uv' ? each((d) => `${cap(onDay(d.date, v.now))} UV-indeks doseže ${fmt(d.uv)}${d.uv >= 6 ? '; zaščita je nujna' : d.uv >= 3 ? '; zaščita je priporočljiva' : '; posebna zaščita ni potrebna'}.`)
            : intent === 'humidity' ? each((d, hs) => `${cap(when(d))} povprečna vlažnost ${pct(avg(hs, 'rh'))}.`)
              : intent === 'pressure' ? (() => { const f = v.ahead[Math.min(24, v.ahead.length - 1)].pressure, x = f - v.live.pressure; return `Tlak je ${fmt(v.live.pressure)} hPa in v 24 urah ${Math.abs(x) < 2 ? 'ostane skoraj enak' : `${x > 0 ? 'naraste' : 'pade'} za ${fmt(Math.abs(x))} hPa`}.`; })()
                : intent === 'clouds' ? each((d, hs) => { const day = hs.filter((h) => h.isDay); return `${cap(when(d))}: ${condSl(d.code)}, oblačnost podnevi okoli ${pct(avg(day.length ? day : hs, 'cloud'))}.`; })
                  : each((d) => `${cap(onDay(d.date, v.now))} sonce vzide ob ${clock(d.sunrise)} in zaide ob ${clock(d.sunset)}.`);
      return R((text), intent === 'clouds' ? scope.map((d) => sayDay(d, v)[0]) : [], { date: scope[0].date }); }
    case 'temp': { remember('temp'); const d = scope[0];
      return R((each((x, hs) => `${cap(when(x))} od ${deg(Math.min(...hs.map((h) => h.temp)))} do ${deg(Math.max(...hs.map((h) => h.temp)))}, občutek do ${deg(Math.max(...hs.map((h) => h.feels)))}.`)), p.part ? [] : sayDay(d, v).slice(1, 3), { date: d.date }); }
    case 'best': { remember('best'); const pool = p.explicit ? p.days : v.days, ws = pool.map((d) => ({ d, w: outdoorWindow(d, v) })).filter((x) => x.w), top = ws.length ? maxBy(ws, (x) => x.w!.score) : null;
      if (!top) return R((`${pool.length === 1 ? onDay(pool[0].date, v.now) : 'v tem obdobju'} ne najdem okna za zunanja opravila, ki bi ga lahko priporočil.`), [pool.length === 1 && `nowin.${dayKey(pool[0].date, v.now)}`]);
      return R((`za zunanja opravila je ${pool.length === 1 ? 'najboljši čas' : 'najprimernejši'} ${pool.length === 1 ? onDay(top.d.date, v.now) : `dan ${dayName(top.d.date, v.now)}`} ${between(top.w!.from, top.w!.to)}: ${reasonSl(top.w!.why, top.w, 'walking')}.`), [sayWin(top.w)], { date: top.d.date }); }
    case 'now': { remember('now'); const c = v.live; return R((`${v.liveIsForecast ? 'po shranjeni napovedi je zdaj' : 'trenutno je'} ${deg(c.temp)}, ${condSl(c.code)}, občutek ${deg(c.feels)}, veter ${kmh(c.wind)} s sunki do ${kmh(c.gust)}.`), sayNow(v)); }
    case 'summary': { remember('summary'); const ds = p.explicit ? p.days : v.days.slice(0, 2);
      if (p.part && ds.length === 1) { const hs = hours(ds[0]); return R((`${when(ds[0])}: ${condSl(maxBy(hs, (h) => h.code).code)}, od ${deg(Math.min(...hs.map((h) => h.temp)))} do ${deg(Math.max(...hs.map((h) => h.temp)))}, verjetnost padavin do ${pct(Math.max(...hs.map((h) => h.pp)))}, sunki do ${kmh(Math.max(...hs.map((h) => h.gust)))}.`), [], { date: ds[0].date }); }
      return R((ds.map((d) => daySummary(d, v)).join(' ')), [ds.length > 3 && 'week', ...ds.slice(0, 7).flatMap((d) => (ds.length > 3 ? sayDay(d, v).slice(0, 2) : sayDay(d, v)))], { date: target.date }); }
  }
  if (/^(zdravo|zivjo|pozdravljen|dober|dobro jutro|hej|hello|hi)\b/.test(q)) return R('Evo me. Nebo sem že prebral, konec je napet. Kaj vas zanima?', [greet(v, opts.sir), 'online'], { plain: true });
  return { text: 'Tega nisem razumel in ne bom ugibal. Prosim, vprašajte malo drugače, na primer z dnevom in dejavnostjo.', say: ['unclear'], understood: false, ask: ['Bo jutri deževalo?', 'Kateri dan bo najmanj vetra?', 'Pripravi poročilo za tri dni'] };
}
export { ACT_IDS };
