import type { CondId } from '../voice/catalog';
import { condOf } from '../lib/text';
/** Znak: dve izobari, ki se stekata v V, in sonce v dolini med njima. */
export const Emblem = ({ size = 32 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <g transform="matrix(1 0 0 -1 0 64)">
      <path d="M6 14c10 2 14 10 17 20s5 17 9 20c4-3 6-10 9-20s7-18 17-20" stroke="var(--cyan)" strokeWidth="3" strokeLinecap="round" />
      <path d="M17 11c6 4 9 11 11 18 1.500 5 2.500 8 4 10 1.500-2 2.500-5 4-10 2-7 5-14 11-18" stroke="var(--blue)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="15" r="4" fill="var(--amber)" />
    </g>
  </svg>
);
const Cloud = ({ y = 0 }: { y?: number }) => <path transform={`translate(0 ${y})`} d="M9 22h14a5 5 0 0 0 .6-9.960A7.500 7.500 0 0 0 9.400 13.500 4.300 4.300 0 0 0 9 22Z" />;
const Sun = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g className="i-sun"><circle cx={x} cy={y} r={r} />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d={`M${x} ${y - r - 2}v-2.200`} transform={`rotate(${a} ${x} ${y})`} />)}</g>
);
const Moon = ({ x = 0, y = 0, s = 1 }) => <path className="i-moon" transform={`translate(${x} ${y}) scale(${s})`} d="M21 18.500A8.500 8.500 0 1 1 13.500 7a7 7 0 0 0 7.500 11.500Z" />;
const drops = (n: number, snow = false) => Array.from({ length: n }, (_, i) => { const x = 11 + (i * 11) / Math.max(1, n - 1); return snow ? <circle key={i} className="i-snow" cx={x} cy={24.500 + (i % 2) * 3} r="1" /> : <path key={i} className="i-rain" d={`M${x} ${23 + (i % 2)}l-1.500 4`} />; });
export function WeatherIcon({ code, day = true, size = 32 }: { code: number; day?: boolean; size?: number }) {
  const c: CondId = condOf(code), S = day ? <Sun x={16} y={16} r={5.500} /> : <Moon />, low = !['clear', 'mostlyClear', 'partly', 'overcast', 'fog'].includes(c);
  return (
    <svg className="wicon" width={size} height={size} viewBox="0 0 32 32" fill="none" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {c === 'clear' && S}
      {(c === 'mostlyClear' || c === 'partly') && <>{day ? <Sun x={22} y={10} r={3.600} /> : <Moon x={11} y={-1} s={.7} />}<g className="i-cloud fill"><Cloud y={3} /></g></>}
      {c === 'overcast' && <><path className="i-cloud dim" d="M14 9.500a5.500 5.500 0 0 1 10 2.500 4 4 0 0 1 2.500 6.500" /><g className="i-cloud fill"><Cloud y={3} /></g></>}
      {c === 'fog' && <><g className="i-cloud"><Cloud y={-3} /></g><path className="i-cloud dim" d="M7 23h16M10 27h15" /></>}
      {low && <g className="i-cloud"><Cloud y={-2.500} /></g>}
      {c === 'drizzle' && drops(2)}{c === 'rainLight' && drops(3)}{(c === 'rain' || c === 'showers') && drops(4)}{c === 'rainHeavy' && drops(5)}
      {c === 'freezing' && <>{drops(2)}<path className="i-snow" d="M8 30h16" /></>}
      {c === 'snowLight' && drops(3, true)}{c === 'snow' && drops(4, true)}{c === 'snowHeavy' && drops(5, true)}
      {(c === 'thunder' || c === 'hail') && <path className="i-bolt" d="M17 20l-3.500 4.500h4L14.500 29" />}{c === 'hail' && drops(2, true)}
    </svg>
  );
}
const P: Record<string, string> = {
  now: 'M4 14a8 8 0 0 1 16 0M12 14l3-4M2 18h20', week: 'M4 6h16M4 12h10M4 18h13', plan: 'M4 5h4v4H4zM10 5h4v4h-4zM16 5h4v4h-4zM4 11h4v4H4zM10 11h4v4h-4zM4 17h4v3H4z',
  map: 'M3 7c4-3 6 2 9 0s5-3 9 0M3 12c4-3 6 2 9 0s5-3 9 0M3 17c4-3 6 2 9 0s5-3 9 0', chat: 'M4 5h16v11H11l-4 4v-4H4z', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  pin: 'M12 21c4-5 6-8 6-11a6 6 0 0 0-12 0c0 3 2 6 6 11ZM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', play: 'M8 5l11 7-11 7z', stop: 'M7 7h10v10H7z', close: 'M6 6l12 12M18 6L6 18', refresh: 'M19 8a8 8 0 1 0 1 6M20 4v5h-5',
  star: 'M12 4l2.400 5.200 5.600.7-4.100 3.900 1.100 5.600-5-2.800-5 2.800 1.100-5.600L4 9.900l5.600-.7z', send: 'M4 12h15M13 6l6 6-6 6', mic: 'M12 4a2.500 2.500 0 0 1 2.500 2.500v5a2.500 2.500 0 0 1-5 0v-5A2.500 2.500 0 0 1 12 4ZM6 11a6 6 0 0 0 12 0M12 17v3', warn: 'M12 4l9 16H3zM12 10v4M12 17v.1', plus: 'M12 6v12M6 12h12', minus: 'M6 12h12', chevron: 'M6 9l6 6 6-6', pause: 'M9 6v12M15 6v12',
  music: 'M9 18V6l10-2v11M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM19 15a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Z',
};
export const Icon = ({ n, size = 22 }: { n: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;
export const WindArrow = ({ dir, size = 16 }: { dir: number; size?: number }) => Number.isFinite(dir) ? <svg className="warrow" width={size} height={size} viewBox="0 0 16 16" style={{ transform: `rotate(${dir + 180}deg)` }} aria-hidden="true"><path d="M8 1.500L12 13 8 10.500 4 13z" /></svg> : null;
