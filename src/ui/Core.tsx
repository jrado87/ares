/** Jedro zagonskega zaslona. Obroč kaže, koliko zvoka je že za nami, žarki in valovi pa njegovo izmerjeno glasnost. */
import { useEffect, useRef } from 'react';
import { introFrame } from '../voice/intro';
const TAU = Math.PI * 2, SIZE = 320, RAYS = 96, CYAN = '111, 227, 245', BLUE = '63, 140, 255', AMBER = '255, 154, 77';
export function Core({ still, out }: { still: boolean; out: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), leaving = useRef(out); leaving.current = out;
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, k = Math.min(devicePixelRatio || 1, 2); c.width = c.height = SIZE * k; g.scale(k, k); g.translate(SIZE / 2, SIZE / 2); g.lineCap = 'round';
    const line = (rgb: string, a: number, w: number) => { g.strokeStyle = `rgba(${rgb}, ${a})`; g.lineWidth = w; };
    const arc = (r: number, a: number, b: number) => { g.beginPath(); g.arc(0, 0, r, a, b); g.stroke(); };
    let low = 0, mid = 0, high = 0, slow = 0, turn = 0, p = 0, last = performance.now(), id = 0; const waves: number[] = [], rays = new Float32Array(RAYS);
    const draw = (now: number) => {
      const dt = Math.min(.05, (now - last) / 1000); last = now; const f = introFrame(), ease = 1 - Math.exp(-dt * 16);
      low += ((f?.low ?? 0) - low) * ease; mid += ((f?.mid ?? 0) - mid) * ease; high += ((f?.high ?? 0) - high) * ease; if (f) p = f.p; else if (leaving.current) p = 1;
      // Nov val ob izrazitem poskoku glasnosti.
      const all = (low + mid + high) / 3; if (!still && f && all - slow > .16 && (waves.at(-1) ?? 1) > .12) waves.push(0); slow += (all - slow) * (1 - Math.exp(-dt * 3));
      turn += still ? 0 : dt * (.12 + 1.5 * mid);
      g.clearRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
      const glow = g.createRadialGradient(0, 0, 8, 0, 0, 78 + 34 * low); glow.addColorStop(0, `rgba(${BLUE}, ${.16 + .42 * low})`); glow.addColorStop(1, `rgba(${BLUE}, 0)`); g.fillStyle = glow; g.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
      for (let i = waves.length - 1; i >= 0; i--) { waves[i] += dt / .9; if (waves[i] >= 1) { waves.splice(i, 1); continue; } line(CYAN, .5 * (1 - waves[i]) ** 2, 1.5); arc(66 + 92 * waves[i], 0, TAU); }
      // Izobare okrog jedra: nizki toni jih razmaknejo, srednji nagubajo.
      for (let j = 0; j < 3; j++) { line(j === 1 ? CYAN : BLUE, .3 + .4 * low, 1.1); g.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, r = 58 + j * (6 + 4 * low) + (1 + 6 * mid) * Math.sin(3 * a + turn * (j + 1) + j) * Math.cos(2 * a - turn * .7); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }
      line(CYAN, .85, 2.4); for (let i = 0; i < 3; i++) arc(96, turn + i * TAU / 3, turn + i * TAU / 3 + .5 + .9 * mid);
      line(BLUE, .7, 1.4); for (let i = 0; i < 5; i++) arc(103, -turn * 1.6 + i * TAU / 5, -turn * 1.6 + i * TAU / 5 + .35 + .5 * high);
      for (let i = 0; i < RAYS; i++) {
        const s = Math.abs(((i / RAYS) * 2 + 1) % 2 - 1), band = s < .33 ? low : s < .66 ? mid : high, goal = still ? 0 : band * (.55 + .45 * Math.sin(i * 12.9 + turn * 9)); rays[i] += (goal - rays[i]) * ease;
        const a = i / RAYS * TAU - Math.PI / 2, on = i / RAYS <= p, x = Math.cos(a), y = Math.sin(a), r = 114, l = 4 + 24 * rays[i]; line(on ? CYAN : BLUE, on ? .9 : .28, 1.6); g.beginPath(); g.moveTo(x * r, y * r); g.lineTo(x * (r + l), y * (r + l)); g.stroke();
      }
      if (p > 0) { line(AMBER, .95, 2); arc(109, -Math.PI / 2, -Math.PI / 2 + p * TAU); const a = p * TAU - Math.PI / 2; g.fillStyle = `rgb(${AMBER})`; g.beginPath(); g.arc(Math.cos(a) * 109, Math.sin(a) * 109, 3.4, 0, TAU); g.fill(); }
      id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw); return () => cancelAnimationFrame(id);
  }, [still]);
  return <canvas ref={ref} className="core" aria-hidden="true" />;
}
