import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../src/model.ts'; import { parseSubs, toSrt, distribute } from '../src/srt.ts';
const { sec } = M;
const clip = () => M.mkVideo({ assetId: 'a', dur: sec(12) });
const withArrow = () => { const c = clip(), a = M.mkAnn('flecha', [[0, 0], [1, 1]], { anchor: c.id, start: sec(2), dur: sec(3) }); return { c, a, s: M.mkScene({ dur: sec(12), layers: [c, a] }) }; };

test('ticks exactos en todas las cadencias', () => { for (const f of [24, 25, 30, 50, 60]) assert.equal(M.TPS % f, 0); });
test('la anotación anclada sigue al clip al recortar, mover y cambiar velocidad', () => {
  const { c, a, s } = withArrow();
  assert.deepEqual(M.range(s, a), { start: sec(2), end: sec(5) });
  const trim = { ...s, layers: [M.cutHead(c, sec(1)), a] }; assert.deepEqual(M.range(trim, a), { start: sec(2), end: sec(5) });
  const cut = M.sliceScene(s, sec(1), sec(12)); assert.deepEqual(M.range(cut, a), { start: sec(1), end: sec(4) });
  const fast = { ...s, layers: [M.setSpeed(c, 2), a] }; assert.deepEqual(M.range(fast, a), { start: sec(1), end: sec(2.5) });
  const moved = { ...s, dur: sec(20), layers: [{ ...c, start: sec(3) }, a] }; assert.deepEqual(M.range(moved, a), { start: sec(5), end: sec(8) });
});
test('dividir un clip reparte la anotación sin perder tiempo', () => {
  const { c, s } = withArrow(), n = M.splitLayer(s, c.id, sec(4)), anns = n.layers.filter(l => l.type === 'ann');
  assert.deepEqual(anns.map(l => M.range(n, l)), [{ start: sec(2), end: sec(4) }, { start: sec(4), end: sec(5) }]);
  const n2 = M.splitLayer(s, c.id, sec(6)); assert.equal(n2.layers.filter(l => l.type === 'ann').length, 1);
});
test('dividir escena conserva duración total, origen y subtítulos', () => {
  const { s } = withArrow(); s.captions = [{ id: 'c', start: sec(3), dur: sec(2), text: 'hola' }];
  const p = M.splitScene(M.mkProject({ scenes: [s] }), s.id, sec(4));
  assert.equal(M.totalDur(p), sec(12)); assert.equal((p.scenes[1].layers[0] as M.VideoLayer).srcIn, sec(4));
  assert.deepEqual(p.scenes.map(x => x.captions[0].dur), [sec(1), sec(1)]);
  const ids = p.scenes.flatMap(x => x.layers.map(l => l.id)); assert.equal(new Set(ids).size, ids.length);
  assert.equal((p.scenes[1].layers[1] as M.AnnLayer).anchor, p.scenes[1].layers[0].id);
});
test('duplicar escena no comparte identificadores y reancla', () => { const { s } = withArrow(), d = M.cloneScene(s); assert.notEqual(d.layers[0].id, s.layers[0].id); assert.equal((d.layers[1] as M.AnnLayer).anchor, d.layers[0].id); assert.deepEqual(M.range(d, d.layers[1]), M.range(s, s.layers[1])); });
test('fotogramas clave: interpolación y corte de cabeza sin salto', () => {
  const l = M.mkShape('rect', { kf: { x: [{ t: 0, v: 0, ease: 'lineal' }, { t: 100, v: 100, ease: 'lineal' }] }, dur: 200 });
  assert.equal(M.valueAt(l, 'x', 50), 50); const c = M.cutHead(l, 40); assert.equal(M.valueAt(c, 'x', 0), 40); assert.equal(M.valueAt(c, 'x', 60), 100);
});
test('localizar respeta escenas ocultas y límites', () => {
  const p = M.mkProject({ scenes: [M.mkScene({ dur: 10 }), M.mkScene({ dur: 10, hidden: true }), M.mkScene({ dur: 10 })] });
  assert.equal(M.locate(p, 10)!.scene.id, p.scenes[2].id); assert.equal(M.locate(p, 99)!.t, 10); assert.equal(M.sceneStart(p, p.scenes[1].id), -1);
});
test('subtítulos: ida y vuelta, CRLF y reparto entre escenas', () => {
  const caps = parseSubs('\uFEFF1\r\n00:00:01,000 --> 00:00:03,500\r\n<i>Presión</i> alta\r\n\r\n2\r\n01:02.5 --> 01:03.000\r\nFin');
  assert.equal(caps.length, 2); assert.equal(caps[0].text, 'Presión alta'); assert.equal(caps[1].start, sec(62.5));
  const p = distribute(M.mkProject({ scenes: [M.mkScene({ dur: sec(2) }), M.mkScene({ dur: sec(5) })] }), [caps[0]]);
  assert.match(toSrt(p), /00:00:02,000 --> 00:00:03,500/);
});
test('cambio de proporción mantiene fondos completos', () => { const p = M.reformat(M.mkProject({ scenes: [M.mkScene({ layers: [M.mkShape('rect', { w: 1920, h: 1080 }), M.mkText('a')] })] }), '9:16'); assert.equal(p.scenes[0].layers[0].h, 1920); assert.ok(p.scenes[0].layers[1].w <= 1080); });
test('migración completa campos ausentes y rechaza versiones futuras', () => {
  const old = { id: 'x', name: 'Viejo', scenes: [{ id: 's', layers: [{ id: 't', type: 'text', text: 'Hola' }] }] }, p = M.migrate(old);
  assert.equal(p.schemaVersion, M.SCHEMA); assert.equal((p.scenes[0].layers[0] as M.TextLayer).size, 48); assert.equal(p.scenes[0].layers[0].id, 't');
  assert.throws(() => M.migrate({ ...old, schemaVersion: 99 }), /más nueva/); assert.throws(() => M.migrate({}), /no contiene/);
});
