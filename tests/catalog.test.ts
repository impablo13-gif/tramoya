import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { ELEMENTS, PALETTES, PAIRS, TEXT_FX, TRANSITIONS, search } from '../src/catalog/catalog.ts'; import { TEMPLATES, fromTemplate } from '../src/catalog/templates.ts'; import { FONTS } from '../src/fonts.ts';
import { sceneStart, range } from '../src/model.ts';
test('metas de catálogo de la primera entrega', () => {
  assert.ok(ELEMENTS.length >= 250, `elementos: ${ELEMENTS.length}`); assert.equal(new Set(ELEMENTS.map(e => e.id)).size, ELEMENTS.length, 'duplicados');
  const by = (m: string) => TEMPLATES.filter(t => t.mode === m).length; assert.deepEqual([by('Presentación'), by('Vídeo')], [12, 12]); assert.equal(new Set(TEMPLATES.map(t => t.id)).size, 24);
  assert.equal(PALETTES.length, 24); assert.equal(PAIRS.length, 12); assert.equal(Object.keys(FONTS).length, 12); assert.equal(TEXT_FX.length - 1, 8); assert.equal(TRANSITIONS.length - 1, 6);
});
test('procedencia al 100 % e iconos existentes', () => { const ic = JSON.parse(readFileSync('src/catalog/icons.json', 'utf8')); for (const e of ELEMENTS) { assert.ok(e.source && e.license, e.id); if (e.id.startsWith('icono:')) assert.ok(ic[e.id.slice(6)], e.id); } });
test('las plantillas usan fuentes, paletas e iconos que existen', () => { const ic = JSON.parse(readFileSync('src/catalog/icons.json', 'utf8')); for (const t of TEMPLATES) { const p = fromTemplate(t); assert.ok(FONTS[t.t] && FONTS[t.c], t.id); assert.ok(p.theme.palette.length === 5); for (const s of p.scenes) { assert.ok(sceneStart(p, s.id) >= 0); for (const l of s.layers) { assert.ok(range(s, l).end > range(s, l).start, `${t.id}/${s.name}/${l.name}`); if (l.type === 'icon') assert.ok(ic[l.icon], l.icon); } } } });
test('contraste texto/fondo de cada paleta ≥ 4,5', () => { const L = (h: string) => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }; for (const p of PALETTES) { const [a, b] = [L(p.c[0]), L(p.c[1])].sort((x, y) => y - x); assert.ok((a + 0.05) / (b + 0.05) >= 4.5, p.name); } });
test('búsquedas de muestra', () => {
  const T = (q: string) => search(TEMPLATES, q)[0]?.id, E = (q: string) => search(ELEMENTS, q)[0]?.id;
  assert.equal(T('ponencia táctica'), 'ponencia-tactica'); assert.equal(T('entrevista vertical'), 'entrevista-vertical'); assert.equal(T('título deportivo'), 'titulo-deportivo'); assert.equal(E('flecha curva'), 'marca:curva');
  assert.ok(search(TEMPLATES, 'charla').length); assert.ok(search(ELEMENTS, 'cancha').length); assert.equal(search(TEMPLATES, 'zxqw').length, 0);
});
