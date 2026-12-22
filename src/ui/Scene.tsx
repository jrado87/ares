/** Ozadje: vreme, kot ga opisujejo podatki. Riše največ 30 sličic na sekundo in se ustavi, ko aplikacija ni vidna. */
import { useEffect, useRef } from 'react';
import type { Current } from '../lib/types';
import { condOf } from '../lib/text';
type Pt = { x: number; y: number; z: number; s: number };
export function Scene({ c, fx }: { c: Current | null; fx: 'full' | 'calm' | 'off' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = c ? [condOf(c.code), Math.round(c.wind / 8), Math.round(c.cloud / 20), c.isDay, Math.round(c.dir / 30)].join() : '';
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!, still = fx !== 'full' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (fx === 'off') { g.clearRect(0, 0, cv.width, cv.height); return; }
    let w = 0, h = 0, raf = 0, last = 0, t = 0; const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const cond = c ? condOf(c.code) : 'clear', cloud = c ? c.cloud / 100 : 0, wind = c ? Math.min(90, c.wind || 0) : 8, day = c?.isDay ?? false;
    const wx = Math.sin(((c?.dir ?? 270) + 180) * Math.PI / 180) >= 0 ? 1 : -1;
    const snow = /snow/.test(cond), storm = /thunder|hail/.test(cond), wet = /rain|drizzle|showers|freezing/i.test(cond) || storm;
    const N = snow ? 70 : cond === 'drizzle' ? 40 : cond === 'rainHeavy' || storm ? 120 : wet ? 80 : 0;
    const rnd = (n: number): Pt[] => Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), z: .4 + Math.random() * .6, s: Math.random() }));
    const drops = rnd(N), stars = rnd(!day && cloud < .7 ? 70 : 0), gusts = rnd(Math.round(4 + wind / 4)), puffs = rnd(Math.round(cloud * 7));
    // Oblak narišemo enkrat in ga nato le premikamo.
    const puff = document.createElement('canvas'); puff.width = 256; puff.height = 128; { const p = puff.getContext('2d')!; for (let i = 0; i < 9; i++) { const x = 50 + Math.random() * 156, y = 50 + Math.random() * 34, r = 26 + Math.random() * 24, q = p.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, day ? 'rgba(120,160,190,.20)' : 'rgba(70,100,135,.20)'); q.addColorStop(1, 'rgba(60,90,120,0)'); p.fillStyle = q; p.fillRect(0, 0, 256, 128); } }
    const size = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const draw = () => {
      g.clearRect(0, 0, w, h);
      const warm = day && cloud < .75, q = g.createRadialGradient(w * .78, -h * .05, 0, w * .78, -h * .05, Math.max(w, h) * .8), a = 1 - cloud * .6;
      q.addColorStop(0, warm ? `rgba(255,170,95,${.20 * a})` : `rgba(60,130,255,${.17 * a})`); q.addColorStop(.35, warm ? `rgba(60,130,220,${.13 * a})` : `rgba(30,80,170,${.10 * a})`); q.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = q; g.fillRect(0, 0, w, h);
      for (const s of stars) { g.fillStyle = `rgba(190,225,255,${(.25 + .35 * Math.abs(Math.sin(t * .4 + s.s * 9))) * s.z})`; g.fillRect(s.x * w, s.y * h * .6, 1.3, 1.3); }
      for (const p of puffs) { const W = 340 * p.z + 160, x = (((p.x + t * .0035 * (1 + wind / 20) * p.z * wx) % 1) + 1) % 1; g.drawImage(puff, x * (w + W) - W, p.y * h * .33 - 30, W, W / 2); }
      g.lineWidth = 1;
      for (const p of gusts) { const L = 40 + wind * 2.2, x = (((p.x + t * .012 * (1 + wind / 9) * p.z * wx) % 1) + 1) % 1 * (w + L * 2) - L, y = p.y * h, lg = g.createLinearGradient(x, 0, x + L * wx, 0); lg.addColorStop(0, 'rgba(111,227,245,0)'); lg.addColorStop(1, `rgba(111,227,245,${Math.min(.3, .05 + wind / 260) * p.z})`); g.strokeStyle = lg; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L * wx / 2, y - 5 * Math.sin(p.s * 7 + t * .3), x + L * wx, y); g.stroke(); }
      if (snow) { g.fillStyle = 'rgba(225,242,255,.62)'; for (const p of drops) { const y = (p.y + t * .045 * p.z) % 1, x = (((p.x + Math.sin(t * .5 + p.s * 8) * .012 + t * wind * .0006 * wx) % 1) + 1) % 1; g.beginPath(); g.arc(x * w, y * h, 1 + p.z * 1.3, 0, 7); g.fill(); } }
      else if (N) { g.strokeStyle = 'rgba(125,195,255,.34)'; const L = cond === 'drizzle' ? 7 : 17, k = Math.min(.9, wind / 65) * wx; g.beginPath(); for (const p of drops) { const y = (p.y + t * .95 * p.z) % 1, x = (((p.x + y * k * .25) % 1) + 1) % 1; g.moveTo(x * w, y * h); g.lineTo(x * w - k * L, y * h - L * p.z); } g.stroke(); }
      if (cond === 'fog') for (let i = 0; i < 4; i++) { const y = h * (.2 + i * .2) + Math.sin(t * .15 + i) * 14, f = g.createLinearGradient(0, y - 60, 0, y + 60); f.addColorStop(0, 'rgba(120,150,170,0)'); f.addColorStop(.5, 'rgba(120,150,170,.10)'); f.addColorStop(1, 'rgba(120,150,170,0)'); g.fillStyle = f; g.fillRect(0, y - 60, w, 120); }
      if (storm && !still) { const b = t % 9; if (b < .5) { g.fillStyle = `rgba(150,190,255,${.10 * (1 - b / .5)})`; g.fillRect(0, 0, w, h); } }
    };
    const loop = (ms: number) => { raf = requestAnimationFrame(loop); if (ms - last < 32) return; t += Math.min(.1, (ms - last) / 1000); last = ms; draw(); };
    const start = () => { cancelAnimationFrame(raf); if (still) draw(); else if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    const ro = new ResizeObserver(() => { size(); draw(); }); ro.observe(cv); size(); start(); document.addEventListener('visibilitychange', start);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', start); };
  }, [key, fx]);
  return <canvas ref={ref} className="scene" aria-hidden="true" />;
}
