// Convierte public/icono.svg en PNG (manifest) e ICO (acceso directo) con el Chrome instalado.
import { chromium } from 'playwright-core'; import { readFileSync, writeFileSync } from 'node:fs';
const b = await chromium.launch({ channel: 'chrome' }), svg = readFileSync('public/icono.svg', 'utf8'), out = {};
for (const s of [16, 32, 48, 192, 256, 512]) { const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<style>body{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`); out[s] = await p.screenshot({ omitBackground: true }); await p.close(); }
await b.close(); for (const s of [192, 512]) writeFileSync(`public/icono-${s}.png`, out[s]);
const L = [16, 32, 48, 256], h = Buffer.alloc(6 + 16 * L.length); h.writeUInt16LE(1, 2); h.writeUInt16LE(L.length, 4); let o = h.length;
L.forEach((s, i) => { const q = 6 + i * 16; h[q] = h[q + 1] = s % 256; h.writeUInt16LE(1, q + 4); h.writeUInt16LE(32, q + 6); h.writeUInt32LE(out[s].length, q + 8); h.writeUInt32LE(o, q + 12); o += out[s].length; });
writeFileSync('public/icono.ico', Buffer.concat([h, ...L.map(s => out[s])]));
