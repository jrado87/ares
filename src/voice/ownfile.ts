/** Datoteke, ki jih uporabnik izbere na telefonu. Ostanejo v shrambi brskalnika in se nikamor ne pošljejo. */
const key = (box: string) => box.replace('ares-', '');
export async function readOwn(box: string): Promise<Blob | null> {
  const r = 'caches' in window ? await (await caches.open(box)).match(key(box)) : undefined; return r ? r.blob() : null;
}
export async function saveOwnFile(box: string, f: File, maxMb: number): Promise<void> {
  if (f.size > maxMb * 1e6) throw new Error(`Datoteka je prevelika. Največ je ${maxMb} MB.`);
  const u = URL.createObjectURL(f);
  try { await new Promise<void>((ok, no) => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => ok(); a.onerror = () => no(new Error('Te datoteke brskalnik ne zna predvajati. Izberite MP3, M4A, OGG ali WAV.')); a.src = u; }); } finally { URL.revokeObjectURL(u); }
  try { await (await caches.open(box)).put(key(box), new Response(f, { headers: { 'content-type': f.type || 'audio/mpeg' } })); } catch { throw new Error('Datoteke ni bilo mogoče shraniti. Morda na napravi zmanjkuje prostora.'); }
}
