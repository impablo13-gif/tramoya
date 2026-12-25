// Vías alternativas del motor (las que usa Safari en iPhone) comparadas con las nativas, y máscaras.
import { boot, assert, ok, OUT } from './lib.mjs';
const { b, p, errs } = await boot();
try {
  const r = await p.evaluate(async () => {
    const M = await import('/src/model.ts'), R = await import('/src/render.ts'), P = M.mkProject({}), src = new OffscreenCanvas(320, 180), q = src.getContext('2d');
    for (let x = 0; x < 320; x++) for (let y = 0; y < 180; y += 30) { q.fillStyle = `hsl(${x * 1.125} ${40 + y / 3}% ${20 + y / 3}%)`; q.fillRect(x, y, 1, 30); }
    const paint = l => { const c = document.createElement('canvas'); c.width = 320; c.height = 180; const k = c.getContext('2d'); k.scale(1 / 6, 1 / 6); R.renderScene(k, P, M.mkScene({ bg: '#ffffff', layers: [l] }), 0, { image: () => src, frame: () => src, clean: true }, true); return k.getImageData(0, 0, 320, 180).data; };
    const img = o => M.mkImage({ x: 0, y: 0, w: 1920, h: 1080, assetId: 'x', ...o }), diff = (a, z) => a.reduce((s, v, i) => s + Math.abs(v - z[i]), 0) / a.length, out = { color: {} };
    for (const [n, a] of Object.entries({ vivo: { saturacion: 160, contraste: 120 }, sepia: { sepia: 80, brillo: 110 }, gris: { gris: 100 }, tono: { tono: 90 }, desenfoque: { desenfoque: 20 } })) { const l = img({ adj: { ...M.ADJ0, ...a } }); R.tech.filter = true; const x = paint(l); R.tech.filter = false; out.color[n] = diff(x, paint(l)); R.tech.filter = true; out[n + 'Cambia'] = diff(x, paint(img({}))); }
    const m = o => ({ ...M.mkMask('elipse'), x: .5, y: .5, w: .5, h: .5, feather: 0, invert: false, ...o }), px = (d, x, y) => [...d.slice((y * 320 + x) * 4, (y * 320 + x) * 4 + 3)], W = c => c.every(v => v > 250), plain = paint(img({}));
    const hard = paint(img({ mask: m({}) })), inv = paint(img({ mask: m({ invert: true }) })), soft = paint(img({ mask: m({ feather: 120 }) }));
    out.dura = [W(px(hard, 20, 20)), diff(px(hard, 160, 90), px(plain, 160, 90)) < 3]; out.invertida = [W(px(inv, 160, 90)), diff(px(inv, 20, 20), px(plain, 20, 20)) < 3];
    const lin = Array.from({ length: 120 }, (_, i) => px(soft, 40 + i, 90).reduce((s, v) => s + v, 0)), hl = Array.from({ length: 120 }, (_, i) => px(hard, 40 + i, 90).reduce((s, v) => s + v, 0)), jump = a => Math.max(...a.slice(1).map((v, i) => Math.abs(v - a[i]))); out.salto = [jump(hl), jump(lin)]; return out;
  });
  for (const [n, d] of Object.entries(r.color)) assert.ok(d < (n === 'desenfoque' ? 7 : 2), `${n}: ${d.toFixed(2)}`); for (const n of ['vivo', 'sepia', 'gris', 'tono', 'desenfoque']) assert.ok(r[n + 'Cambia'] > 3, n + ' no cambia nada'); ok('color sin `filter` igual al nativo (diferencia media ' + Object.values(r.color).map(d => d.toFixed(2)).join(' / ') + ' de 255)');
  assert.deepEqual([r.dura, r.invertida], [[true, true], [true, true]]); assert.ok(r.salto[1] < r.salto[0] / 3, 'borde suave ' + r.salto); ok('máscara dura, invertida y con borde suave');
  assert.deepEqual(errs, []);
} catch (e) { await p.screenshot({ path: `${OUT}/fallo-6.png` }); console.error('FALLO 6:', e.message.slice(0, 900), errs.slice(0, 5)); process.exitCode = 1; } finally { await b.close(); }
