// Genera src/catalog/icons.json con el subconjunto de Lucide (ISC) que usa la app.
import { readFileSync, writeFileSync } from 'node:fs';
const all = JSON.parse(readFileSync('node_modules/lucide-static/icon-nodes.json', 'utf8'));
const src = readFileSync('src/catalog/iconlist.ts', 'utf8');
const want = [...new Set([...src.matchAll(/(?:^|`)([a-z0-9-]+)\|/gm)].map(m => m[1]).concat(src.match(/UI = '([^']+)'/)[1].split(' ')))];
const miss = want.filter(k => !all[k]); if (miss.length) { console.error('No existen:', miss.join(' ')); process.exit(1); }
writeFileSync('src/catalog/icons.json', JSON.stringify(Object.fromEntries(want.map(k => [k, all[k]]))));
console.log(want.length, 'iconos');
