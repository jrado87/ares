// Iz public/icon.svg naredi ikone PNG. Potrebuje nameščen Chrome: node scripts/icons.mjs
import { chromium } from 'playwright-core'; import { readFileSync } from 'node:fs';
const svg = readFileSync('public/icon.svg', 'utf8'), b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage();
for (const [file, size, mask] of [['icon-192', 192], ['icon-512', 512], ['icon-maskable', 512, true]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>body{margin:0;background:${mask ? '#07121e' : 'transparent'};display:grid;place-items:center;height:100vh}svg{width:${mask ? 74 : 100}%}</style>${svg}`);
  await p.screenshot({ path: `public/${file}.png`, omitBackground: true });
}
await b.close();
