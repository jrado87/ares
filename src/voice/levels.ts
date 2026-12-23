/** Izmeri glasnost posnetka po tonskih pasovih, da se zagonska animacija giblje z zvokom, ki se res predvaja. */
export const FPS = 30;
const RATE = 22050;
export interface Levels { low: Float32Array; mid: Float32Array; high: Float32Array }

/** Pasove ločita dva preprosta nizkoprepustna filtra (približno 180 in 2200 Hz). */
export function measure(x: Float32Array, rate: number): Levels {
  const step = rate / FPS, n = Math.floor(x.length / step), out: Levels = { low: new Float32Array(n), mid: new Float32Array(n), high: new Float32Array(n) };
  const ka = 1 - Math.exp(-2 * Math.PI * 180 / rate), kb = 1 - Math.exp(-2 * Math.PI * 2200 / rate); let a = 0, b = 0, i = 0;
  for (let f = 0; f < n; f++) {
    let l = 0, m = 0, h = 0; const end = Math.floor((f + 1) * step), count = end - i;
    for (; i < end; i++) { const v = x[i]; a += ka * (v - a); b += kb * (v - b); l += a * a; m += (b - a) ** 2; h += (v - b) ** 2; }
    out.low[f] = Math.sqrt(l / count); out.mid[f] = Math.sqrt(m / count); out.high[f] = Math.sqrt(h / count);
  }
  for (const k of ['low', 'mid', 'high'] as const) { const top = out[k].reduce((p, c) => Math.max(p, c), 0); if (top > 0) out[k] = out[k].map((v) => Math.sqrt(v / top)); }
  return out;
}
export async function analyse(file: Blob, seconds: number): Promise<Levels> {
  const buf = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer());
  return measure(buf.getChannelData(0).subarray(0, seconds * RATE), RATE);
}
