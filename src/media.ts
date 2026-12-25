import { ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, Conversion, Input, Mp4OutputFormat, Output, WebMOutputFormat } from 'mediabunny';
import { TPS, gainAt, layerEnd, locate, sec, srcTime, tpf, uid, valueAt, type Asset, type AudioLayer, type Layer, type License, type Project, type Scene, type VideoLayer } from './model.ts';
import { getMediaBlob, putMediaBlob } from './db.ts'; import type { Env } from './render.ts';

export const inputOf = (b: Blob) => new Input({ formats: ALL_FORMATS, source: new BlobSource(b) });
const posterOf = (s: CanvasImageSource, w: number, h: number) => { const k = Math.min(1, 640 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, w * k); c.height = Math.max(1, h * k); c.getContext('2d')!.drawImage(s, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.8); };
const USER: License = { source: 'Aportado por el usuario', license: 'Uso bajo responsabilidad del usuario' };
/** Inspecciona un archivo de verdad (no se fía de la extensión) y lo guarda. */
export async function importFile(pid: string, f: File | Blob, name = (f as File).name ?? 'Grabación', id = uid(), license = USER): Promise<Asset> {
  const a: Asset = { id, name, kind: 'image', mime: f.type, size: f.size, dur: 0, w: 0, h: 0, license };
  if (/^image\//.test(f.type)) {
    const u = URL.createObjectURL(f); try { const i = new Image(); i.src = u; await i.decode(); a.w = i.naturalWidth || 800; a.h = i.naturalHeight || 800; a.poster = posterOf(i, a.w, a.h); } catch { throw new Error(`«${name}» no se puede leer como imagen. Prueba a guardarla en PNG o JPEG.`); } finally { URL.revokeObjectURL(u); }
  } else {
    const inp = inputOf(f);
    try {
      const v = await inp.getPrimaryVideoTrack().catch(() => { throw new Error(`«${name}» está dañado o tiene un formato que no se reconoce. Prueba con MP4 (H.264) o WebM.`); }), au = await inp.getPrimaryAudioTrack();
      if (!v && !au) throw new Error(`«${name}» no contiene vídeo ni audio.`);
      a.dur = sec(await inp.computeDuration()); a.hasAudio = !!au; a.kind = v ? 'video' : 'audio';
      if (v) {
        if (!(await v.canDecode())) throw new Error(`Este navegador no puede descodificar el vídeo de «${name}». Conviértelo a MP4 H.264 y vuelve a importarlo.`);
        a.w = await v.getDisplayWidth(); a.h = await v.getDisplayHeight(); a.fps = Math.round((await v.computePacketStats(120)).averagePacketRate * 100) / 100;
        const s = new CanvasSink(v), t0 = await v.getFirstTimestamp(), w = await s.getCanvas(t0 + Math.min(1, toS(a.dur) / 3)) ?? await s.getCanvas(t0); if (w) a.poster = posterOf(w.canvas as CanvasImageSource, a.w, a.h);
      }
    } finally { inp.dispose(); }
  }
  try { await putMediaBlob(pid, id, f); } catch (e) { if ((e as Error).name === 'QuotaExceededError') throw new Error('No queda espacio en el navegador para este archivo. Borra proyectos que no uses o libera disco y vuelve a intentarlo.'); throw e; }
  return a;
}
const toS = (t: number) => t / TPS;
/** Las grabaciones de MediaRecorder no traen duración ni índice: se reempaquetan sin recodificar. */
export async function fixRecording(b: Blob): Promise<Blob> {
  try { const out = new Output({ format: /mp4/.test(b.type) ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(), target: new BufferTarget() }), inp = inputOf(b), c = await Conversion.init({ input: inp, output: out }); await c.execute(); inp.dispose(); return new Blob([(out.target as BufferTarget).buffer!], { type: b.type.split(';')[0] }); } catch { return b; }
}

const urls = new Map<string, Promise<string | null>>();
export const mediaUrl = (pid: string, id: string) => { const k = pid + id; let u = urls.get(k); if (!u) urls.set(k, (u = getMediaBlob(pid, id).then(b => (b ? URL.createObjectURL(b) : null)))); return u; };
export const forgetUrl = (pid: string, id: string) => { const k = pid + id; urls.get(k)?.then(u => u && URL.revokeObjectURL(u)); urls.delete(k); };
const images = new Map<string, HTMLImageElement>();
/** Imagen lista para dibujar o null; `ready` avisa al terminar de cargar. */
export function imageFor(p: Project, id: string, ready: () => void): CanvasImageSource | null {
  const k = p.id + id; let i = images.get(k);
  if (!i) { i = new Image(); images.set(k, i); const im = i; im.addEventListener('load', ready); mediaUrl(p.id, id).then(u => { if (u) im.src = u; else images.delete(k); }); }
  else if (!i.complete) i.addEventListener('load', ready, { once: true });
  return i.complete && i.naturalWidth ? i : null;
}
export const forgetImage = (pid: string, id: string) => images.delete(pid + id);
const posters = new Map<string, HTMLImageElement>();
/** Entorno para miniaturas: los vídeos se representan con su imagen de portada. */
export const thumbEnv = (p: Project, ready: () => void): Env => ({
  clean: true, image: id => imageFor(p, id, ready),
  frame: l => { const s = p.assets[l.assetId]?.poster; if (!s) return null; let i = posters.get(s); if (!i) { i = new Image(); i.src = s; posters.set(s, i); } if (!i.complete) { i.addEventListener('load', ready, { once: true }); return null; } return i; },
});

/** iPhone ignora `volume`: allí el nivel y los fundidos pasan por Web Audio. */
export const sound = { native: (() => { if (typeof document === 'undefined') return true; const v = document.createElement('video'); v.volume = 0.5; return v.volume === 0.5; })() };
let actx: AudioContext | null = null; const gains = new WeakMap<HTMLMediaElement, GainNode>();
function setGain(e: HTMLVideoElement, g: number, playing: boolean) {
  if (sound.native) { e.volume = g; return; }
  if (!playing && !gains.has(e)) return; actx ??= new AudioContext(); if (actx.state !== 'running') void actx.resume();
  let n = gains.get(e); if (!n) { n = actx.createGain(); actx.createMediaElementSource(e).connect(n).connect(actx.destination); gains.set(e, n); } n.gain.value = g;
}
/** Reproduce los elementos <video>/<audio> que necesita cada instante. Uno por capa: dos usos del mismo archivo no se pisan. */
export class Player {
  els = new Map<string, HTMLVideoElement>(); env: Env; muted = false;
  private pid: string; private redraw: () => void;
  constructor(pid: string, redraw: () => void, getP: () => Project) {
    this.pid = pid; this.redraw = redraw;
    this.env = { image: id => imageFor(getP(), id, redraw), frame: l => this.frame(l.id) ?? thumbEnv(getP(), redraw).frame(l, 0) };
  }
  private hold = new Map<string, HTMLCanvasElement>(); private want = new Set<string>(); private seekAt = new Map<string, number>();
  /** Mientras el vídeo salta a otro punto se mantiene el último fotograma en vez de mostrar un hueco. */
  private frame(id: string): CanvasImageSource | null {
    const e = this.els.get(id); let h = this.hold.get(id); if (!e || e.readyState < 2 || !e.videoWidth) return h ?? null;
    if (!h) { h = document.createElement('canvas'); this.hold.set(id, h); } const k = Math.min(1, 960 / e.videoWidth), w = Math.round(e.videoWidth * k), y = Math.round(e.videoHeight * k); if (h.width !== w || h.height !== y) { h.width = w; h.height = y; } h.getContext('2d')!.drawImage(e, 0, 0, w, y); return e;
  }
  /** false si algún medio en reproducción aún no tiene datos: el reloj debe esperar. */
  ready() { for (const id of this.want) { const e = this.els.get(id); if (e && !e.error && (e.readyState < 3 || e.seeking)) return false; } return true; }
  private el(l: VideoLayer | AudioLayer) {
    let e = this.els.get(l.id);
    if (e && e.dataset.asset !== l.assetId) { this.drop(l.id); e = undefined; }
    if (!e) { e = document.createElement('video'); e.playsInline = true; e.preload = 'auto'; e.preservesPitch = false; e.dataset.asset = l.assetId; this.els.set(l.id, e); const v = e; for (const n of ['seeked', 'loadeddata']) v.addEventListener(n, () => this.redraw()); v.muted = true; mediaUrl(this.pid, l.assetId).then(u => { if (u) { v.src = u; v.load(); } }); }
    return e;
  }
  private put(l: VideoLayer | AudioLayer, src: number, gain: number, playing: boolean) {
    // +1 ms: evita que el redondeo de `currentTime` muestre el fotograma anterior.
    const e = this.el(l), t = Math.max(0, toS(src)) + 0.001; setGain(e, gain, playing); e.muted = this.muted || !gain; if (e.playbackRate !== l.speed) e.playbackRate = Math.min(16, Math.max(0.0625, l.speed));
    const past = Number.isFinite(e.duration) && t >= e.duration;
    if (playing && !past) { this.want.add(l.id); const n = performance.now(); if (!e.seeking && Math.abs(e.currentTime - t) > 0.18 * Math.max(1, l.speed) && n - (this.seekAt.get(l.id) ?? 0) > 400) { e.currentTime = t; this.seekAt.set(l.id, n); } if (e.paused) e.play().catch(() => {}); }
    else { if (!e.paused) e.pause(); const q = past ? Math.max(0, e.duration - 0.02) : t; if (Math.abs(e.currentTime - q) > 0.004) e.currentTime = q; }
  }
  private scene(s: Scene, t: number, playing: boolean, used: Set<string>) {
    for (const l of s.layers) if ((l.type === 'video' || l.type === 'audio') && l.assetId && !l.hidden) { const end = layerEnd(l, s.dur); if (t >= l.start && t < end) { used.add(l.id); this.put(l, srcTime(l, t), gainAt(l, t, end), playing); } else if (playing && l.start - t > 0 && l.start - t < sec(1.5)) { used.add(l.id); this.put(l, l.srcIn, 0, false); } }
  }
  /** Escena suelta (presentador, láminas). */
  syncScene(s: Scene, t: number, playing: boolean) { this.want.clear(); const u = new Set<string>(); this.scene(s, t, playing, u); this.rest(u); }
  /** Proyecto completo: transiciones, audio global y precarga de la escena siguiente. */
  sync(p: Project, T: number, playing: boolean) {
    this.want.clear(); const u = new Set<string>(), loc = locate(p, T); if (!loc) return this.rest(u); const { scene, prev, t } = loc;
    this.scene(scene, t, playing, u);
    if (prev && scene.transition.kind !== 'corte' && t < scene.transition.dur) this.scene(prev, prev.dur - tpf(p), false, u);
    if (playing) { const n = locate(p, T + sec(1.5)); if (n && n.scene !== scene) this.scene(n.scene, 0, false, u); }
    const tot = p.scenes.reduce((a, s) => a + (s.hidden ? 0 : s.dur), 0);
    for (const l of p.audio) { const end = layerEnd(l, tot); if (l.assetId && !l.hidden && T >= l.start && T < end) { u.add(l.id); this.put(l, srcTime(l, T), gainAt(l, T, end), playing); } }
    this.rest(u);
  }
  private rest(u: Set<string>) { for (const [id, e] of this.els) if (!u.has(id)) { if (!e.paused) e.pause(); if (this.els.size > 10) this.drop(id); } }
  private drop(id: string) { const e = this.els.get(id); if (e) { e.pause(); gains.get(e)?.disconnect(); e.removeAttribute('src'); e.load(); this.els.delete(id); this.hold.delete(id); } }
  dispose() { for (const id of [...this.els.keys()]) this.drop(id); }
}
export const hasSound = (l: Layer, p: Project) => (l.type === 'audio' || (l.type === 'video' && !!p.assets[l.assetId]?.hasAudio)) && valueAt(l, 'volume', 0) >= 0;
