import { chromium } from 'playwright-core'; import { execFileSync } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import assert from 'node:assert/strict';
export const URL0 = process.env.TRAMOYA_URL ?? 'http://localhost:5210/', OUT = 'salidas', FX = 'salidas/fixtures/'; mkdirSync(OUT, { recursive: true }); export { assert };
export async function boot(o = {}) {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', ...(o.args ?? [])] }), cx = await b.newContext({ viewport: { width: 1440, height: 860 }, acceptDownloads: true, locale: 'es-ES', permissions: o.permissions ?? [], ...o.context }), p = await cx.newPage(), errs = []; if (o.init) await p.addInitScript(o.init);
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.setDefaultTimeout(15000); await p.goto(URL0); return { b, cx, p, errs };
}
export const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
export async function upload(p, trigger, ...files) { const [c] = await Promise.all([p.waitForEvent('filechooser'), trigger()]); await c.setFiles(files.map(f => FX + f)); }
/** Estado interno del editor (solo servidor de desarrollo: mismo módulo que usa la interfaz). */
export const st = (p, f, a) => p.evaluate(`(async()=>{const S=await import('/src/store.ts'),M=await import('/src/model.ts');return (${f})(S,M,${JSON.stringify(a ?? null)})})()`);
export const saved = p => p.getByText('Guardado', { exact: true }).waitFor();
export async function exportAs(p, kind, file) { await btn(p, 'Exportar').click(); await p.getByRole('radio', { name: kind }).click(); const [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), btn(p, 'Exportar ahora').click()]); await d.saveAs(`${OUT}/${file}`); const w = await p.locator('dialog .alert li').allTextContents(); await btn(p, 'Cerrar').click(); return w; }
export const probe = f => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,codec_type,width,height,r_frame_rate,nb_read_frames,duration,start_time:format=duration', '-of', 'json', `${OUT}/${f}`]).toString());
/** Fotogramas en RGB crudo a tamaño reducido. */
export const frames = (f, w, h, vf = '') => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', `${OUT}/${f}`, '-vf', `${vf}scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 2 ** 30 }), n = w * h * 3; return Array.from({ length: b.length / n }, (_, i) => b.subarray(i * n, (i + 1) * n)); };
export const pcm = f => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', `${OUT}/${f}`, '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 2 ** 30 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
export const ok = m => console.log('  ✓', m);
