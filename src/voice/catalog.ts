/**
 * Celoten besednjak govora. Vsak posnetek je cel stavek, zato ostane intonacija naravna.
 * Isti seznam uporabljata aplikacija (za sestavo poročila) in scripts/voice (za izdelavo paketa).
 */
import { personalityClips } from '../personality/engine.ts';
export const ACTIVITY_EN = {
  picnic: 'a picnic', peka: 'baking pizza outdoors', bbq: 'a barbecue', gardening: 'gardening',
  mowing: 'mowing the lawn', watering: 'watering the garden', cycling: 'cycling', running: 'running',
  tennis: 'tennis', walking: 'a walk', hiking: 'hiking', sea: 'a trip to the sea',
  photo: 'photography', fishing: 'fishing', event: 'an outdoor event',
} as const;
export type ActivityId = keyof typeof ACTIVITY_EN;

/** Dan: danes, jutri ali dan v tednu (0 = nedelja). */
export type DayKey = 'today' | 'tomorrow' | 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const DAY_KEYS: DayKey[] = ['today', 'tomorrow', 0, 1, 2, 3, 4, 5, 6];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const day = (d: DayKey) => (d === 'today' ? 'Today' : d === 'tomorrow' ? 'Tomorrow' : WD[d]);
const onDay = (d: DayKey) => (typeof d === 'number' ? `on ${WD[d]}` : d);

export const COND_EN = {
  clear: 'clear skies', mostlyClear: 'mostly clear skies', partly: 'partly cloudy skies', overcast: 'overcast skies',
  fog: 'fog', drizzle: 'drizzle', rainLight: 'light rain', rain: 'rain', rainHeavy: 'heavy rain',
  freezing: 'freezing rain', snowLight: 'light snow', snow: 'snow', snowHeavy: 'heavy snow',
  showers: 'showers', thunder: 'thunderstorms', hail: 'thunderstorms with hail',
} as const;
export type CondId = keyof typeof COND_EN;

export const ALERT_EN = {
  rain: ['heavy rain', 'Do check the gutters.'],
  thunder: ['thunderstorms', 'I would stay indoors while they pass.'],
  wind: ['strong wind', 'Loose items outside should be secured.'],
  gust: ['dangerous gusts', 'Please secure everything outdoors, and avoid exposed areas.'],
  bora: ['a strong bora', 'I recommend securing anything you would like to keep.'],
  heat: ['a spell of intense heat', 'Shade and water are strongly advised.'],
  cold: ['a spell of severe cold', 'Dress accordingly.'],
  frost: ['frost', 'Sensitive plants should be covered.'],
  snow: ['snow', 'Allow extra time for travel.'],
  swing: ['a sudden change in temperature', 'Layers would be prudent.'],
} as const;
export type AlertType = keyof typeof ALERT_EN;

const num = (n: number) => (n < 0 ? `minus ${-n}` : `${n}`);
const deg = (n: number) => `${num(n)} degree${Math.abs(n) === 1 ? '' : 's'}`;
export function hourEn(h: number) {
  const W = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
  h = ((h % 24) + 24) % 24;
  if (h === 0) return 'midnight';
  if (h === 12) return 'noon';
  if (h < 12) return `${W[h]} in the morning`;
  return `${W[h - 12]} in the ${h < 18 ? 'afternoon' : 'evening'}`;
}

const range = (a: number, b: number, s = 1) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s);
export const TEMP = range(-25, 44);
export const GUST = range(20, 180, 5);
export const PCT = range(10, 100, 10);
export const MM = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100];
export const WINDOW_START = range(5, 20);
export const WINDOW_LEN = range(2, 6);
export const LEVELS = ['excellent', 'good', 'acceptable', 'poor'] as const;
export type Level = (typeof LEVELS)[number];
export const REASON_EN = {
  rain: 'The main obstacle is rain.', wind: 'The main obstacle is wind.', gust: 'The gusts are the main concern.',
  cold: 'It is simply rather cold.', heat: 'The heat is the main concern.', wet: 'The ground is likely to be too wet.',
  thunder: 'Thunderstorms rule it out.', dark: 'Daylight is the limiting factor.', cloud: 'The light would be rather flat.',
  uv: 'Mind the strong sun.', sea: 'The sea is rather unwelcoming.', soon: 'Rain will do that job for you.', none: 'I see no meaningful objection.',
} as const;
export type ReasonId = keyof typeof REASON_EN;
export const WIND_EN = ['nearly calm', 'light', 'moderate', 'fresh', 'strong', 'at gale strength'] as const;
export const DIR_EN = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;
export const EXTREMES = {
  calm: 'should be the calmest day.', windy: 'should be the windiest day.', dry: 'should be the driest day.',
  wet: 'should be the wettest day.', warm: 'should be the warmest day.', cool: 'should be the coldest day.',
  sunny: 'should be the brightest day.',
} as const;
export type Extreme = keyof typeof EXTREMES;

export function buildCatalog(): Record<string, string> {
  const c: Record<string, string> = {
    'greet.morning.sir': 'Good morning, sir.', 'greet.morning': 'Good morning.',
    'greet.day.sir': 'Good afternoon, sir.', 'greet.day': 'Good afternoon.',
    'greet.evening.sir': 'Good evening, sir.', 'greet.evening': 'Good evening.',
    'greet.night.sir': 'You are up rather late, sir.', 'greet.night': 'You are up rather late.',
    online: 'The sky has been read, and the conclusions are ready.',
    'test.sir': 'Good evening, sir. I have consulted the clouds. They were vague, as usual, but the numbers were more forthcoming.',
    test: 'Good evening. I have consulted the clouds. They were vague, as usual, but the numbers were more forthcoming.',
    koper: 'This is the report for Koper.', place: 'This is the report for your selected location.',
    offline: 'I am working from a saved forecast, so do treat it with a little caution.',
    nodata: 'I have no forecast to work with, and I would rather not guess.',
    own: 'This is my own calculation, not an official warning.',
    noalerts: 'I see nothing that calls for a warning.',
    next48: 'Here are the next forty-eight hours.', compare: 'Here is the comparison.', week: 'Here is the week ahead.',
    steady: 'No significant change is expected.', unclear: 'I did not quite follow that. Could you rephrase it?',
    water: 'The garden would appreciate some water.', nowater: 'The garden can do without watering.',
    'dry.umbrella': 'The umbrella may have the day off.', 'wet.umbrella': 'An umbrella would be a sensible companion.',
    'windy.hat': 'I would leave the good hat at home.', 'cold.coat': 'A proper coat is advisable.',
    'close.calm': 'All in all, a civilised sort of day.', 'close.rough': 'It is not the weather at its most polite.',
    'close.end': 'That will be all for now.',
    'temp.warmer2': 'Tomorrow looks noticeably warmer.', 'temp.warmer1': 'Tomorrow looks slightly warmer.',
    'temp.same': 'Tomorrow should feel much the same.', 'temp.cooler1': 'Tomorrow looks slightly cooler.',
    'temp.cooler2': 'Tomorrow looks noticeably cooler.', 'wind.calm': 'The wind is nearly calm.',
  };
  for (const t of TEMP) {
    c[`now.${t}`] = `It is currently ${deg(t)}.`;
    c[`feels.${t}`] = `It feels closer to ${num(t)}.`;
    c[`high.${t}`] = `The high should be near ${deg(t)}.`;
    c[`low.${t}`] = `The low should be near ${deg(t)}.`;
  }
  for (const [k, v] of Object.entries(COND_EN)) {
    c[`cond.${k}`] = `At present, there ${/s$/.test(v) ? 'are' : 'is'} ${v}.`;
    for (const d of DAY_KEYS) c[`exp.${d}.${k}`] = `${day(d)}, expect ${v}.`;
  }
  WIND_EN.forEach((w, i) => { if (i) DIR_EN.forEach((d, j) => (c[`wind.${i}.${j}`] = `The wind is ${w}, from the ${d}.`)); });
  for (const g of GUST) c[`gust.${g}`] = `Gusts may reach ${g} kilometres per hour.`;
  for (const p of PCT) c[`pct.${p}`] = `The chance of precipitation peaks at ${p} percent.`;
  for (const m of MM) c[`mm.${m}`] = `Expect about ${m} millimetre${m === 1 ? '' : 's'} in total.`;
  for (const d of DAY_KEYS) {
    c[`dry.${d}`] = `No rain is expected ${onDay(d)}.`;
    c[`calmwind.${d}`] = `The wind should cause no trouble ${onDay(d)}.`;
    c[`nowin.${d}`] = `I find no outdoor window worth recommending ${onDay(d)}.`;
    for (const [k, v] of Object.entries(EXTREMES)) c[`ext.${k}.${d}`] = `${day(d)} ${v}`;
    for (const [a, v] of Object.entries(ACTIVITY_EN)) c[`best.${a}.${d}`] = `${day(d)} looks like the best choice for ${v}.`;
  }
  for (const d of ['today', 'tomorrow'] as const) for (const h of range(0, 23)) {
    c[`rainfrom.${d}.${h}`] = `Precipitation becomes likely ${d}, from around ${hourEn(h)}.`;
    c[`worse.${d}.${h}`] = `Conditions should deteriorate ${d}, after ${hourEn(h)}.`;
    c[`better.${d}.${h}`] = `Conditions should improve ${d}, after ${hourEn(h)}.`;
    c[`windpeak.${d}.${h}`] = `The wind peaks ${d}, at around ${hourEn(h)}.`;
  }
  for (const s of WINDOW_START) for (const l of WINDOW_LEN) if (s + l <= 23)
    c[`win.${s}.${s + l}`] = `The most favourable window is from ${hourEn(s)}, until ${hourEn(s + l)}.`;
  for (const [a, v] of Object.entries(ACTIVITY_EN)) {
    c[`never.${a}`] = `I see no good opportunity for ${v} this week.`;
    for (const l of LEVELS) c[`verdict.${a}.${l}`] = `Conditions for ${v} look ${l}.`;
  }
  for (const [k, v] of Object.entries(REASON_EN)) c[`why.${k}`] = v;
  for (const [k, [what, advice]] of Object.entries(ALERT_EN)) {
    c[`advice.${k}`] = advice;
    for (const d of DAY_KEYS) c[`alert.${k}.${d}`] = `A word of caution. The forecast suggests ${what} ${onDay(d)}.`;
  }
  return { ...c, ...personalityClips('en') };
}
