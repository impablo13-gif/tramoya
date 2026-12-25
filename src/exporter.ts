import { AudioBufferSink, AudioBufferSource, BufferTarget, CanvasSink, CanvasSource, Mp4OutputFormat, Output, canEncodeAudio, canEncodeVideo, type WrappedCanvas } from 'mediabunny';
import { SIZES, TPS, gainAt, layerEnd, posterTime, activeAt, sceneStart, srcTime, toSec, totalDur, tpf, visibleScenes, type AudioLayer, type Project, type Scene, type VideoLayer } from './model.ts';
import { renderAt, renderPoster, layoutText, type Env } from './render.ts'; import { ensureFonts } from './fonts.ts'; import { getMediaBlob } from './db.ts'; import { inputOf } from './media.ts';
export interface Progress { (done: number, label: string): void }
const check = (s?: AbortSignal) => { if (s?.aborted) throw new DOMException('Exportación cancelada', 'AbortError'); };

/** Lo que conviene revisar antes de exportar. */
export async function preflight(p: Project): Promise<string[]> {
  const w: string[] = [], vs = visibleScenes(p); if (!vs.length) w.push('Todas las escenas están ocultas.');
  for (const f of await ensureFonts(p)) w.push(`La fuente «${f}» no está disponible y se sustituirá.`);
  const empty = vs.filter(s => s.layers.some(l => (l.type === 'image' || l.type === 'video') && !l.hidden && !l.assetId)); if (empty.length) w.push(`Hay marcos sin imagen o vídeo en: ${empty.map(s => s.name).join(', ')}.`);
  for (const a of Object.values(p.assets)) if (used(p, a.id) && !(await getMediaBlob(p.id, a.id))) w.push(`Falta el archivo «${a.name}». Vuelve a vincularlo en Medios.`);
  for (const s of vs) for (const l of s.layers) if (l.type === 'video' && l.assetId) { const a = p.assets[l.assetId]; if (a && srcTime(l, layerEnd(l, s.dur)) > a.dur + TPS / 10) w.push(`«${a.name}» termina antes que la escena «${s.name}»: se mantendrá su último fotograma.`); }
  return w;
}
const used = (p: Project, id: string) => p.audio.some(a => a.assetId === id) || p.scenes.some(s => s.layers.some(l => 'assetId' in l && l.assetId === id));

async function loadImages(p: Project) {
  const m = new Map<string, ImageBitmap | HTMLImageElement>();
  for (const a of Object.values(p.assets)) if (a.kind === 'image' && used(p, a.id)) { const b = await getMediaBlob(p.id, a.id); if (!b) continue; if (/svg/.test(a.mime)) { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); m.set(a.id, i); } else m.set(a.id, await createImageBitmap(b)); }
  return m;
}
/** Descodifica cada clip en orden de presentación: fotogramas exactos por marca de tiempo, también con cadencia variable. */
class Frames {
  private p: Project; private open = new Map<string, { sink: CanvasSink; t0: number; dispose(): void } | null>(); private it = new Map<string, { gen: AsyncGenerator<WrappedCanvas | null>; n: number }>(); cur = new Map<string, CanvasImageSource | null>();
  constructor(p: Project) { this.p = p; }
  private async src(l: VideoLayer) {
    if (!this.open.has(l.id)) { const b = await getMediaBlob(this.p.id, l.assetId); if (!b) this.open.set(l.id, null); else { const i = inputOf(b), v = (await i.getPrimaryVideoTrack())!; this.open.set(l.id, { sink: new CanvasSink(v, { poolSize: 3 }), t0: await v.getFirstTimestamp(), dispose: () => i.dispose() }); } }
    return this.open.get(l.id)!;
  }
  at(l: VideoLayer, t: number) { return toSec(Math.max(0, Math.min(srcTime(l, t), (this.p.assets[l.assetId]?.dur ?? 0) - 1))) + 0.0005; }
  async one(l: VideoLayer, t: number) { const s = await this.src(l); this.cur.set(l.id, s ? ((await s.sink.getCanvas(Math.max(s.t0, this.at(l, t)))) ?? null)?.canvas as CanvasImageSource ?? null : null); }
  /** Avanza la capa hasta el fotograma n de la escena; `times` da los instantes pendientes. */
  async next(l: VideoLayer, times: () => number[]) {
    let g = this.it.get(l.id);
    if (!g) { const s = await this.src(l); if (!s) { this.cur.set(l.id, null); return; } g = { gen: s.sink.canvasesAtTimestamps(times().map(t => Math.max(s.t0, this.at(l, t)))), n: 0 }; this.it.set(l.id, g); }
    const r = await g.gen.next(); if (!r.done && r.value) this.cur.set(l.id, r.value.canvas as CanvasImageSource);
  }
  async end(s: Scene) { for (const l of s.layers) { await this.it.get(l.id)?.gen.return(undefined); this.it.delete(l.id); this.open.get(l.id)?.dispose(); this.open.delete(l.id); this.cur.delete(l.id); } }
  dispose() { for (const g of this.it.values()) void g.gen.return(undefined); for (const o of this.open.values()) o?.dispose(); }
}
/** Mezcla todo el audio. Solo descodifica los tramos usados. */
export async function mixAudio(p: Project, sig?: AbortSignal): Promise<AudioBuffer | null> {
  const tot = totalDur(p), jobs: { l: VideoLayer | AudioLayer; at: number; end: number }[] = [];
  for (const s of visibleScenes(p)) for (const l of s.layers) if ((l.type === 'audio' || l.type === 'video') && l.assetId && !l.hidden && p.assets[l.assetId]?.hasAudio) jobs.push({ l, at: sceneStart(p, s.id), end: layerEnd(l, s.dur) });
  for (const l of p.audio) if (l.assetId && !l.hidden) jobs.push({ l, at: 0, end: layerEnd(l, tot) });
  if (!jobs.length) return null;
  // shortcut: mezcla entera en memoria (~23 MB por minuto); por encima de ~1 h conviene mezclar por bloques.
  const cx = new OfflineAudioContext(2, Math.ceil(toSec(tot) * 48000), 48000), lim = cx.createDynamicsCompressor(); lim.threshold.value = -1.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1; lim.connect(cx.destination);
  for (const { l, at, end } of jobs) {
    check(sig); const b = await getMediaBlob(p.id, l.assetId); if (!b) continue; const inp = inputOf(b), tr = await inp.getPrimaryAudioTrack(); if (!tr || end <= l.start) { inp.dispose(); continue; }
        const g = cx.createGain(), n = Math.max(2, Math.ceil((toSec(end - l.start)) * 50)), curve = Float32Array.from({ length: n }, (_, i) => gainAt(l, l.start + ((end - l.start) * i) / (n - 1), end)), t0 = toSec(at + l.start), s0 = toSec(l.srcIn), s1 = toSec(srcTime(l, end));
    // Sin AudioDecoder (iPhone con Safari anterior a la 26) se descodifica el archivo entero con Web Audio.
    let whole: AudioBuffer | null = null; if (!(await tr.canDecode())) try { whole = await cx.decodeAudioData(await b.arrayBuffer()); } catch { inp.dispose(); throw new Error(`No se puede descodificar el audio de «${p.assets[l.assetId].name}». Silencia ese clip o conviértelo a MP4 con audio AAC.`); }
    g.gain.setValueCurveAtTime(curve, t0, Math.max(0.001, toSec(end - l.start))); g.connect(lim);
    if (whole) { const n2 = cx.createBufferSource(); n2.buffer = whole; n2.playbackRate.value = l.speed; n2.connect(g); if (s0 < whole.duration) n2.start(t0, s0, Math.max(0.001, s1 - s0)); inp.dispose(); continue; }
    for await (const w of new AudioBufferSink(tr).buffers(s0, s1)) { check(sig); const a = Math.max(s0, w.timestamp), z = Math.min(s1, w.timestamp + w.duration); if (z <= a) continue; const n2 = cx.createBufferSource(); n2.buffer = w.buffer; n2.playbackRate.value = l.speed; n2.connect(g); n2.start(t0 + (a - s0) / l.speed, a - w.timestamp, z - a); }
    inp.dispose();
  }
  return cx.startRendering();
}
export interface VideoOpts { height: 720 | 1080; mbps: number; signal?: AbortSignal; onProgress?: Progress }
export async function exportMp4(p: Project, o: VideoOpts): Promise<Blob> {
  const [W, H] = SIZES[p.aspect], k = o.height / Math.min(W, H), w = Math.round((W * k) / 2) * 2, h = Math.round((H * k) / 2) * 2, bitrate = o.mbps * 1e6;
  if (!(await canEncodeVideo('avc', { width: w, height: h, bitrate }))) throw new Error('Este navegador no puede codificar H.264 a esta resolución. Prueba con 720p, o abre Tramoya en Chrome o Edge actualizados.');
  o.onProgress?.(0, 'Mezclando audio'); await ensureFonts(p); const audio = await mixAudio(p, o.signal);
  const aac = () => canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 });
  // Navegadores sin codificador AAC (iPhone con Safari anterior a la 26, Firefox): se carga uno propio.
  if (audio && !(await aac())) (await import('@mediabunny/aac-encoder')).registerAacEncoder();
  if (audio && !(await aac())) throw new Error('Este navegador no puede codificar audio AAC. Abre Tramoya en Chrome o Edge en Windows para exportar con sonido.');
  const cv = new OffscreenCanvas(w, h), c = cv.getContext('2d', { alpha: false })!, imgs = await loadImages(p), fr = new Frames(p), out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const env: Env = { clean: true, image: id => imgs.get(id) ?? null, frame: l => fr.cur.get(l.id) ?? null, outgoing: null };
  const vs = new CanvasSource(cv, { codec: 'avc', bitrate, keyFrameInterval: 2 }), as = audio ? new AudioBufferSource({ codec: 'aac', bitrate: 192000 }) : null;
  try {
    out.addVideoTrack(vs, { frameRate: p.fps }); if (as) out.addAudioTrack(as); await out.start();
    const step = tpf(p), total = Math.round(totalDur(p) / step), list = visibleScenes(p); let n = 0, base = 0, aAt = 0; const last = performance.now(); let tick = last;
    const feed = async (until: number) => { if (!audio || !as) return; const end = Math.min(audio.length, Math.ceil(until * 48000)); while (aAt < end) { const len = Math.min(48000, end - aAt), b = new AudioBuffer({ numberOfChannels: 2, length: len, sampleRate: 48000 }); for (let ch = 0; ch < 2; ch++) b.copyToChannel(audio.getChannelData(ch).subarray(aAt, aAt + len), ch); await as.add(b); aAt += len; } };
    for (const s of list) {
      const end = base + s.dur, first = n;
      for (; n * step < end - 0.5 && n < total; n++) {
        check(o.signal); const T = n * step, t = T - base;
        for (const l of s.layers) if (l.type === 'video' && l.assetId && activeAt(s, l, t)) await fr.next(l, () => { const q: number[] = []; for (let i = n; i * step < end - 0.5 && i < total; i++) if (activeAt(s, l, i * step - base)) q.push(i * step - base); return q; });
        c.setTransform(w / W, 0, 0, w / W, 0, 0); renderAt(c, p, T, env); await vs.add((n * step) / TPS, step / TPS); await feed((T + step) / TPS);
        if (performance.now() - tick > 100) { tick = performance.now(); o.onProgress?.(n / total, `Fotograma ${n} de ${total}`); await new Promise(r => setTimeout(r)); }
      }
      if (n > first) env.outgoing = await createImageBitmap(cv); await fr.end(s); base = end;
    }
    vs.close(); if (audio && as) { await feed(audio.duration); as.close(); } o.onProgress?.(1, 'Cerrando el archivo'); await out.finalize(); return new Blob([out.target.buffer!], { type: 'video/mp4' });
  } catch (e) { await out.cancel().catch(() => {}); throw e; } finally { fr.dispose(); for (const i of imgs.values()) if (i instanceof ImageBitmap) i.close(); }
}
/** Láminas en imagen: usa el fotograma representativo de cada escena, vídeo incluido. */
async function* stills(p: Project, scale: number, sig?: AbortSignal): AsyncGenerator<{ s: Scene; cv: OffscreenCanvas }> {
  await ensureFonts(p); const [W, H] = SIZES[p.aspect], imgs = await loadImages(p), fr = new Frames(p), env: Env = { clean: true, image: id => imgs.get(id) ?? null, frame: l => fr.cur.get(l.id) ?? null };
  try { for (const s of visibleScenes(p)) { check(sig); const t = posterTime(s), cv = new OffscreenCanvas(W * scale, H * scale), c = cv.getContext('2d', { alpha: false })!; for (const l of s.layers) if (l.type === 'video' && l.assetId && activeAt(s, l, t)) await fr.one(l, t); c.scale(scale, scale); renderPoster(c, p, s, env); await fr.end(s); yield { s, cv }; } } finally { fr.dispose(); }
}
/** PDF paginado: imagen fiel de cada lámina y capa de texto invisible, seleccionable y buscable. */
export async function exportPdf(p: Project, sig?: AbortSignal, onProgress?: Progress): Promise<Blob> {
  const { jsPDF } = await import('jspdf'), [W, H] = SIZES[p.aspect], q = 0.5, doc = new jsPDF({ unit: 'pt', format: [W * q, H * q], orientation: W > H ? 'l' : 'p', compress: true, putOnlyUsedFonts: true }); doc.setProperties({ title: p.name, creator: 'Tramoya' }); const m = new OffscreenCanvas(8, 8).getContext('2d')!;
  const vs = visibleScenes(p); let i = 0;
  for await (const { s, cv } of stills(p, 1.25, sig)) {
    if (i) doc.addPage([W * q, H * q], W > H ? 'l' : 'p'); doc.addImage(new Uint8Array(await (await cv.convertToBlob({ type: 'image/jpeg', quality: 0.93 })).arrayBuffer()), 'JPEG', 0, 0, W * q, H * q);
    const t = posterTime(s); for (const l of s.layers) if (l.type === 'text' && activeAt(s, l, t)) { const r = layoutText(m, l, p.theme, l.w, l.h), y0 = l.valign === 'middle' ? (l.h - r.height) / 2 : l.valign === 'bottom' ? l.h - r.height : 0; doc.setFontSize(r.size * q); for (const ln of r.lines) { const tx = ln.runs.map(x => x.s).join(''); if (tx.trim()) doc.text(tx, (l.x + (l.align === 'center' ? (l.w - ln.w) / 2 : l.align === 'right' ? l.w - ln.w : 0)) * q, (l.y + y0 + ln.y + r.size) * q, { renderingMode: 'invisible' }); } }
      else if (l.type === 'table' && activeAt(s, l, t)) { doc.setFontSize(l.size * q); l.rows.forEach((r, a) => r.forEach((v, b) => v && doc.text(v, (l.x + (b * l.w) / r.length + l.size * 0.6) * q, (l.y + ((a + 0.6) * l.h) / l.rows.length) * q, { renderingMode: 'invisible' }))); }
    onProgress?.(++i / vs.length, `Lámina ${i} de ${vs.length}`);
  }
  return doc.output('blob');
}
export async function exportPngs(p: Project, sig?: AbortSignal, onProgress?: Progress): Promise<Blob> {
  const { zipSync } = await import('fflate'), z: Record<string, Uint8Array> = {}, n = visibleScenes(p).length; let i = 0;
  for await (const { s, cv } of stills(p, 1, sig)) { z[`${String(++i).padStart(2, '0')} ${s.name.replace(/[\\/:*?"<>|]/g, '')}.png`] = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); onProgress?.(i / n, `Lámina ${i} de ${n}`); }
  return new Blob([zipSync(z, { level: 0 }) as BlobPart], { type: 'application/zip' });
}
export function download(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
export const fileName = (p: Project, ext: string) => `${p.name.replace(/[\\/:*?"<>|]/g, '').trim() || 'Tramoya'}.${ext}`;
