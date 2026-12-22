// Združi posnetke v en paket: node scripts/pack-voice.mjs en|sl <mapa-s-posnetki> catalog.json
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const [lang, dir, cat] = process.argv.slice(2), keys = Object.keys(JSON.parse(readFileSync(cat, 'utf8'))), clips = {}, parts = []; let at = 0;
for (const k of keys) { const f = `${dir}/${k}.mp3`; if (!existsSync(f)) throw new Error(`Manjka posnetek ${k}`); const b = readFileSync(f); clips[k] = [at, b.length]; at += b.length; parts.push(b); }
mkdirSync(`public/voice/${lang}`, { recursive: true });
writeFileSync(`public/voice/${lang}/voice.bin`, Buffer.concat(parts)); writeFileSync(`public/voice/${lang}/index.json`, JSON.stringify({ size: at, clips }));
console.log(keys.length, 'posnetkov,', (at / 1e6).toFixed(1), 'MB');
