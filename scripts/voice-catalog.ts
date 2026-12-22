// Izpiše vse stavke: node scripts/voice-catalog.ts en|sl izhod.json
import { writeFileSync } from 'node:fs';
import { buildCatalog } from '../src/voice/catalog.ts';
import { buildCatalogSl } from '../src/voice/catalog-sl.ts';
const c = process.argv[2] === 'sl' ? buildCatalogSl() : buildCatalog();
writeFileSync(process.argv[3], JSON.stringify(c));
console.log(Object.keys(c).length, 'stavkov');
