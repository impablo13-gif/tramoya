// Modelo único del proyecto. Lógica pura: sin DOM, probada con `node --test`.
// Tiempo: enteros en ticks de 1/120000 s, divisible exacto por 24, 25, 30, 50 y 60 fps.
export const TPS = 120000;
export const SCHEMA = 1;
export const sec = (s: number) => Math.round(s * TPS);
export const toSec = (t: number) => t / TPS;
export const uid = () => crypto.randomUUID().slice(0, 13);

export type Aspect = '16:9' | '9:16' | '1:1';
export const SIZES: Record<Aspect, [number, number]> = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] };
export type Ease = 'lineal' | 'suave' | 'entrada' | 'salida' | 'mantener';
export interface Keyframe { t: number; v: number; ease: Ease }
export type KfProp = 'x' | 'y' | 'w' | 'h' | 'rot' | 'opacity' | 'volume';
export type AnimKind = 'ninguna' | 'fundido' | 'subir' | 'deslizar' | 'zoom' | 'palabras' | 'maquina';
export interface Anim { kind: AnimKind; dur: number }

/** Recorte con forma. Centro y tamaño relativos a la capa (0..1); `feather` en píxeles del lienzo. */
export interface Mask { shape: string; x: number; y: number; w: number; h: number; feather: number; invert: boolean }
export const mkMask = (shape: string): Mask => ({ shape, x: 0.5, y: 0.5, w: 1, h: 1, feather: 0, invert: false });
export interface Base {
  id: string; name: string;
  /** Píxeles del lienzo de referencia (SIZES). En `ann`, x/y son desplazamiento normalizado. */
  x: number; y: number; w: number; h: number; rot: number; opacity: number;
  /** Relativo a la escena. En anotaciones ancladas a un clip, tiempo del archivo de origen. */
  start: number;
  /** null = hasta el final de la escena */
  dur: number | null;
  hidden?: boolean; locked?: boolean; group?: string;
  kf: Partial<Record<KfProp, Keyframe[]>>;
  animIn: Anim; animOut: Anim; mask?: Mask;
}
export interface Adjust { brillo: number; contraste: number; saturacion: number; tono: number; sepia: number; gris: number; desenfoque: number }
export const ADJ0: Adjust = { brillo: 100, contraste: 100, saturacion: 100, tono: 0, sepia: 0, gris: 0, desenfoque: 0 };
export interface Crop { x: number; y: number; w: number; h: number }
export type TextFx = 'ninguno' | 'contorno' | 'hueco' | 'sombra' | 'etiqueta' | 'degradado' | 'neon' | 'relieve' | 'subrayado';
export interface TextLayer extends Base { type: 'text'; text: string; font: string; size: number; weight: number; italic: boolean; color: string; align: 'left' | 'center' | 'right'; valign: 'top' | 'middle' | 'bottom'; lh: number; tracking: number; fit: boolean; fx: TextFx; fxColor: string }
export interface ShapeLayer extends Base { type: 'shape'; shape: string; fill: string; fill2?: string; stroke: string; strokeW: number; radius: number }
export interface IconLayer extends Base { type: 'icon'; icon: string; color: string; strokeW: number }
interface Visual { assetId: string; fit: 'cover' | 'contain'; radius: number; crop: Crop; adj: Adjust }
export interface ImageLayer extends Base, Visual { type: 'image' }
interface Timed { assetId: string; srcIn: number; speed: number; volume: number; fadeIn: number; fadeOut: number }
export interface VideoLayer extends Base, Visual, Timed { type: 'video' }
export interface AudioLayer extends Base, Timed { type: 'audio' }
export interface CourtLayer extends Base { type: 'court'; half: boolean; vertical: boolean; look: 'parquet' | 'azul' | 'verde' | 'limpia'; L: number; W: number }
export interface ChartLayer extends Base { type: 'chart'; chart: 'barras' | 'lineas' | 'anillo'; data: { label: string; value: number }[]; color: string; text: string; font: string }
export interface TableLayer extends Base { type: 'table'; rows: string[][]; color: string; text: string; font: string; size: number }
export type AnnTool = 'lapiz' | 'flecha' | 'curva' | 'pase' | 'conduccion' | 'movimiento' | 'linea' | 'discontinua' | 'zona' | 'rect' | 'circulo' | 'aro' | 'cono' | 'etiqueta' | 'ficha' | 'rival' | 'portero' | 'balon' | 'foco' | 'lupa';
export interface AnnLayer extends Base { type: 'ann'; tool: AnnTool; pts: [number, number][]; color: string; width: number; fillOpacity: number; text: string; draw: boolean; anchor: string | null }
export type Layer = TextLayer | ShapeLayer | IconLayer | ImageLayer | VideoLayer | AudioLayer | CourtLayer | ChartLayer | TableLayer | AnnLayer;

export type TransKind = 'corte' | 'fundido' | 'barrido' | 'deslizar' | 'empujar' | 'zoom' | 'iris';
export interface Transition { kind: TransKind; dur: number; dir: 'izq' | 'der' | 'arr' | 'aba' }
export interface Caption { id: string; start: number; dur: number; text: string }
export interface Scene { id: string; name: string; dur: number; bg: string; layers: Layer[]; notes: string; hidden?: boolean; section?: string; transition: Transition; captions: Caption[]; poster?: number }
export interface License { source: string; license: string; url?: string; author?: string }
export interface Asset { id: string; name: string; kind: 'image' | 'video' | 'audio'; mime: string; size: number; dur: number; w: number; h: number; fps?: number; hasAudio?: boolean; poster?: string; license: License }
export interface Theme { palette: [string, string, string, string, string]; titulo: string; cuerpo: string }
export interface Project { id: string; schemaVersion: number; revision: number; name: string; aspect: Aspect; fps: number; theme: Theme; assets: Record<string, Asset>; scenes: Scene[]; audio: AudioLayer[]; createdAt: number; updatedAt: number }

export const TOKENS = ['@bg', '@fg', '@a1', '@a2', '@a3'] as const;
export const color = (c: string, th: Theme) => { const i = (TOKENS as readonly string[]).indexOf(c); return i < 0 ? c : th.palette[i]; };
export const fontOf = (f: string, th: Theme) => (f === '@titulo' ? th.titulo : f === '@cuerpo' ? th.cuerpo : f);

const NONE: Anim = { kind: 'ninguna', dur: sec(0.5) };
export const base = (name: string): Base => ({ id: uid(), name, x: 0, y: 0, w: 400, h: 300, rot: 0, opacity: 1, start: 0, dur: null, kf: {}, animIn: NONE, animOut: NONE });
const visual = (): Visual => ({ assetId: '', fit: 'cover', radius: 0, crop: { x: 0, y: 0, w: 1, h: 1 }, adj: ADJ0 });
const timed = (): Timed => ({ assetId: '', srcIn: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 });
export const mkText = (text: string, o: Partial<TextLayer> = {}): TextLayer => ({ ...base('Texto'), type: 'text', text, font: '@cuerpo', size: 48, weight: 500, italic: false, color: '@fg', align: 'left', valign: 'top', lh: 1.2, tracking: 0, fit: true, fx: 'ninguno', fxColor: '@a1', w: 800, h: 120, ...o });
export const mkShape = (shape: string, o: Partial<ShapeLayer> = {}): ShapeLayer => ({ ...base('Forma'), type: 'shape', shape, fill: '@a1', stroke: '', strokeW: 0, radius: 0, ...o });
export const mkIcon = (icon: string, o: Partial<IconLayer> = {}): IconLayer => ({ ...base('Icono'), type: 'icon', icon, color: '@fg', strokeW: 1.75, w: 240, h: 240, ...o });
export const mkImage = (o: Partial<ImageLayer> = {}): ImageLayer => ({ ...base('Imagen'), ...visual(), type: 'image', w: 960, h: 540, ...o });
export const mkVideo = (o: Partial<VideoLayer> = {}): VideoLayer => ({ ...base('Vídeo'), ...visual(), ...timed(), type: 'video', w: 960, h: 540, ...o });
export const mkAudio = (o: Partial<AudioLayer> = {}): AudioLayer => ({ ...base('Audio'), ...timed(), type: 'audio', ...o });
export const mkCourt = (o: Partial<CourtLayer> = {}): CourtLayer => ({ ...base('Pista'), type: 'court', half: false, vertical: false, look: 'parquet', L: 40, W: 20, w: 1600, h: 860, ...o });
export const mkChart = (o: Partial<ChartLayer> = {}): ChartLayer => ({ ...base('Gráfico'), type: 'chart', chart: 'barras', data: [{ label: 'Uno', value: 4 }, { label: 'Dos', value: 7 }, { label: 'Tres', value: 5 }], color: '@a1', text: '@fg', font: '@cuerpo', w: 900, h: 560, ...o });
export const mkTable = (o: Partial<TableLayer> = {}): TableLayer => ({ ...base('Tabla'), type: 'table', rows: [['Concepto', 'Valor'], ['Uno', '10'], ['Dos', '20']], color: '@a1', text: '@fg', font: '@cuerpo', size: 34, w: 1000, h: 420, ...o });
export const mkAnn = (tool: AnnTool, pts: [number, number][], o: Partial<AnnLayer> = {}): AnnLayer => ({ ...base('Anotación'), type: 'ann', tool, pts, color: '#FFD23F', width: 10, fillOpacity: 0.28, text: '', draw: true, anchor: null, w: 0, h: 0, ...o });
export const mkScene = (o: Partial<Scene> = {}): Scene => ({ id: uid(), name: 'Escena', dur: sec(5), bg: '@bg', layers: [], notes: '', transition: { kind: 'corte', dur: sec(0.6), dir: 'izq' }, captions: [], ...o });
export const DEFAULT_THEME: Theme = { palette: ['#F4F6F4', '#17262E', '#0E7C7B', '#F2B705', '#C4324A'], titulo: 'Bricolage Grotesque', cuerpo: 'Figtree' };
export const mkProject = (o: Partial<Project> = {}): Project => ({ id: uid(), schemaVersion: SCHEMA, revision: 0, name: 'Proyecto sin título', aspect: '16:9', fps: 30, theme: DEFAULT_THEME, assets: {}, scenes: [mkScene()], audio: [], createdAt: Date.now(), updatedAt: Date.now(), ...o });

// ───────────── tiempo ─────────────
export const tpf = (p: Project) => TPS / p.fps;
export const snapF = (t: number, p: Project) => Math.round(t / tpf(p)) * tpf(p);
export const visibleScenes = (p: Project) => p.scenes.filter(s => !s.hidden);
export const totalDur = (p: Project) => visibleScenes(p).reduce((a, s) => a + s.dur, 0);
export function sceneStart(p: Project, id: string): number {
  let a = 0;
  for (const s of visibleScenes(p)) { if (s.id === id) return a; a += s.dur; }
  return -1;
}
export function locate(p: Project, T: number): { scene: Scene; prev: Scene | null; t: number } | null {
  let a = 0, prev: Scene | null = null;
  const vs = visibleScenes(p);
  for (const s of vs) { if (T < a + s.dur || s === vs[vs.length - 1]) return { scene: s, prev, t: Math.min(Math.max(0, T - a), s.dur) }; a += s.dur; prev = s; }
  return null;
}
export const layerEnd = (l: Layer, sceneDur: number) => (l.dur == null ? sceneDur : Math.min(sceneDur, l.start + l.dur));
/** Tramo visible en tiempo de escena. Política de anclaje: una anotación anclada a un clip
 *  guarda tiempos del archivo, así que recortar, mover o cambiar la velocidad la arrastra. */
export function range(s: Scene, l: Layer): { start: number; end: number } {
  if (l.type === 'ann' && l.anchor) {
    const c = s.layers.find((x): x is VideoLayer => x.id === l.anchor && x.type === 'video');
    if (!c) return { start: 0, end: 0 };
    const cr = range(s, c), at = (t: number) => c.start + (t - c.srcIn) / c.speed;
    return { start: Math.max(cr.start, at(l.start)), end: Math.min(cr.end, l.dur == null ? cr.end : at(l.start + l.dur)) };
  }
  return { start: l.start, end: layerEnd(l, s.dur) };
}
export const activeAt = (s: Scene, l: Layer, t: number) => { const r = range(s, l); return !l.hidden && t >= r.start && t < r.end; };
export const srcTime = (l: Timed & Base, t: number) => l.srcIn + (t - l.start) * l.speed;
/** Tiempo local que usan los fotogramas clave: relativo al inicio de la capa, o del archivo si está anclada. */
export function kfTime(s: Scene, l: Layer, t: number): number {
  if (l.type === 'ann' && l.anchor) { const c = s.layers.find(x => x.id === l.anchor); if (c?.type === 'video') return Math.round(srcTime(c, t) - l.start); }
  return t - l.start;
}
/** Fotograma representativo: el instante con más capas a la vista (o el que elija el usuario). */
export function posterTime(s: Scene): number {
  if (s.poster != null) return Math.min(s.poster, s.dur - 1);
  let best = 0, n = -1;
  for (const l of s.layers) { const r = range(s, l), t = Math.min(Math.max(0, r.start), s.dur - 1); const k = s.layers.filter(x => x.type !== 'audio' && activeAt(s, x, t)).length; if (k > n) { n = k; best = t; } }
  return best;
}
export function ease(k: Ease, x: number): number {
  switch (k) { case 'mantener': return 0; case 'entrada': return x * x * x; case 'salida': return 1 - (1 - x) ** 3; case 'suave': return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; default: return x; }
}
export function kfValue(ks: Keyframe[] | undefined, t: number, dflt: number): number {
  if (!ks?.length) return dflt;
  if (t <= ks[0].t) return ks[0].v;
  for (let i = 1; i < ks.length; i++) if (t < ks[i].t) { const a = ks[i - 1], b = ks[i]; return a.v + (b.v - a.v) * ease(a.ease, (t - a.t) / (b.t - a.t)); }
  return ks[ks.length - 1].v;
}
export const valueAt = (l: Layer, prop: KfProp, tl: number) => kfValue(l.kf[prop], tl, prop === 'volume' ? ('volume' in l ? l.volume : 1) : l[prop]);
/** Cambia un valor: si la propiedad está animada escribe el fotograma clave, si no, el valor fijo. */
export function setValue<T extends Layer>(l: T, prop: KfProp, v: number, tl: number): T {
  const ks = l.kf[prop];
  return ks?.length ? { ...l, kf: { ...l.kf, [prop]: putKf(ks, tl, v) } } : { ...l, [prop]: v };
}
export function putKf(ks: Keyframe[], t: number, v: number): Keyframe[] {
  const old = ks.find(k => k.t === t);
  return [...ks.filter(k => k.t !== t), { t, v, ease: old?.ease ?? 'suave' as Ease }].sort((a, b) => a.t - b.t);
}
export function gainAt(l: VideoLayer | AudioLayer, t: number, end: number): number {
  let g = valueAt(l, 'volume', t - l.start);
  if (l.fadeIn > 0) g *= Math.min(1, Math.max(0, (t - l.start) / l.fadeIn));
  if (l.fadeOut > 0) g *= Math.min(1, Math.max(0, (end - t) / l.fadeOut));
  return Math.max(0, Math.min(1, g));
}

// ───────────── operaciones de edición ─────────────
export function cloneLayers(ls: Layer[]): Layer[] {
  const m = new Map(ls.map(l => [l.id, uid()])), g = new Map<string, string>();
  return ls.map(l => {
    if (l.group && !g.has(l.group)) g.set(l.group, uid());
    const c = { ...l, id: m.get(l.id)!, ...(l.group ? { group: g.get(l.group) } : {}) } as Layer;
    if (c.type === 'ann' && c.anchor) c.anchor = m.get(c.anchor) ?? c.anchor;
    return c;
  });
}
export const cloneScene = (s: Scene): Scene => ({ ...s, id: uid(), layers: cloneLayers(s.layers), captions: s.captions.map(c => ({ ...c, id: uid() })) });
/** Quita `d` ticks del principio de una capa conservando lo que se ve después. */
export function cutHead<T extends Layer>(l: T, d: number): T {
  const kf: Base['kf'] = {};
  for (const [p, ks] of Object.entries(l.kf) as [KfProp, Keyframe[]][]) {
    if (!ks?.length) continue;
    const rest = ks.filter(k => k.t > d).map(k => ({ ...k, t: k.t - d }));
    kf[p] = [{ t: 0, v: kfValue(ks, d, 0), ease: ([...ks].reverse().find(k => k.t <= d) ?? ks[0]).ease }, ...rest];
  }
  const o = { ...l, start: l.start + d, dur: l.dur == null ? null : l.dur - d, kf };
  if (o.type === 'video' || o.type === 'audio') o.srcIn = Math.round(o.srcIn + d * o.speed);
  return o;
}
export function splitLayer(s: Scene, id: string, t: number): Scene {
  const i = s.layers.findIndex(l => l.id === id), l = s.layers[i];
  if (!l || (l.type === 'ann' && l.anchor)) return s;
  const r = range(s, l);
  if (t <= r.start || t >= r.end) return s;
  const a = { ...l, dur: t - l.start, animOut: NONE } as Layer, b = { ...cutHead(l, t - l.start), id: uid(), animIn: NONE } as Layer;
  // Las anotaciones ancladas se duplican en el segundo clip; cada copia solo se ve dentro de su tramo.
  const anns = s.layers.filter((x): x is AnnLayer => x.type === 'ann' && x.anchor === id && range(s, x).end > t).map(x => ({ ...x, id: uid(), anchor: b.id }));
  const layers = [...s.layers.slice(0, i), a, b, ...s.layers.slice(i + 1), ...anns];
  const next = { ...s, layers };
  return { ...next, layers: layers.filter(x => !(x.type === 'ann' && x.anchor === id && range(next, x).end <= range(next, x).start)) };
}
/** Subtramo [a,b) de una escena, con las capas recolocadas en el nuevo origen. */
export function sliceScene(s: Scene, a: number, b: number): Scene {
  const layers: Layer[] = [];
  for (const l of s.layers) {
    const r = range(s, l);
    if (r.end <= a || r.start >= b) continue;
    if (l.type === 'ann' && l.anchor) { layers.push(l); continue; }
    let c = l.start < a ? cutHead(l, a - l.start) : l;
    c = { ...c, start: c.start - a };
    if (c.dur != null) c.dur = Math.min(c.dur, b - a - c.start);
    layers.push(c);
  }
  const captions = s.captions.filter(c => c.start < b && c.start + c.dur > a).map(c => { const st = Math.max(a, c.start); return { ...c, start: st - a, dur: Math.min(b, c.start + c.dur) - st }; });
  return { ...s, dur: b - a, layers, captions, poster: s.poster != null && s.poster >= a && s.poster < b ? s.poster - a : undefined };
}
export function splitScene(p: Project, id: string, t: number): Project {
  const i = p.scenes.findIndex(s => s.id === id), s = p.scenes[i];
  if (!s || t <= 0 || t >= s.dur) return p;
  const b = { ...cloneScene(sliceScene(s, t, s.dur)), name: s.name + ' (2)', transition: { ...s.transition, kind: 'corte' as const } };
  return { ...p, scenes: [...p.scenes.slice(0, i), sliceScene(s, 0, t), b, ...p.scenes.slice(i + 1)] };
}
export function setSpeed<T extends VideoLayer | AudioLayer>(l: T, speed: number): T {
  const k = l.speed / speed, kf: Base['kf'] = {};
  for (const [p, ks] of Object.entries(l.kf) as [KfProp, Keyframe[]][]) kf[p] = ks.map(q => ({ ...q, t: Math.round(q.t * k) }));
  return { ...l, speed, kf, dur: l.dur == null ? null : Math.round(l.dur * k) };
}
export const patchScene = (p: Project, id: string, f: (s: Scene) => Scene): Project => ({ ...p, scenes: p.scenes.map(s => (s.id === id ? f(s) : s)) });
export const patchLayers = (s: Scene, ids: string[], f: (l: Layer) => Layer): Scene => ({ ...s, layers: s.layers.map(l => (ids.includes(l.id) ? f(l) : l)) });
/** Cambia de proporción: escala y centra el diseño; lo que cubría todo el lienzo lo sigue cubriendo. */
export function reformat(p: Project, aspect: Aspect): Project {
  const [w0, h0] = SIZES[p.aspect], [w1, h1] = SIZES[aspect], k = Math.min(w1 / w0, h1 / h0), dx = (w1 - w0 * k) / 2, dy = (h1 - h0 * k) / 2;
  const mv = (v: number, prop: KfProp) => (prop === 'x' ? v * k + dx : prop === 'y' ? v * k + dy : prop === 'w' || prop === 'h' ? v * k : v);
  return { ...p, aspect, scenes: p.scenes.map(s => ({ ...s, layers: s.layers.map(l => {
    if (l.type === 'ann') return l.anchor ? l : { ...l, pts: l.pts.map(([u, v]) => [(u * w0 * k + dx) / w1, (v * h0 * k + dy) / h1] as [number, number]), width: l.width * k };
    if (l.type === 'audio') return l;
    if (l.x <= 0 && l.y <= 0 && l.x + l.w >= w0 && l.y + l.h >= h0 && !Object.keys(l.kf).length) return { ...l, x: 0, y: 0, w: w1, h: h1 };
    const kf: Base['kf'] = {};
    for (const [q, ks] of Object.entries(l.kf) as [KfProp, Keyframe[]][]) kf[q] = ks.map(o => ({ ...o, v: mv(o.v, q) }));
    const o = { ...l, x: mv(l.x, 'x'), y: mv(l.y, 'y'), w: l.w * k, h: l.h * k, kf };
    if (o.type === 'text' || o.type === 'table') o.size *= k;
    if (o.mask) o.mask = { ...o.mask, feather: o.mask.feather * k };
    return o;
  }) })) };
}
/** Pone un medio en un marco (imagen o vídeo) conservando posición, tiempos y animación. */
export function putMedia(l: Layer, a: Asset): Layer {
  if (a.kind === 'audio') return l.type === 'audio' ? { ...l, assetId: a.id, srcIn: 0 } : l;
  if (l.type !== 'image' && l.type !== 'video') return l;
  const v = { id: l.id, name: a.name, x: l.x, y: l.y, w: l.w, h: l.h, rot: l.rot, opacity: l.opacity, start: l.start, dur: l.dur, kf: l.kf, animIn: l.animIn, animOut: l.animOut, group: l.group, fit: l.fit, radius: l.radius, crop: l.crop, adj: l.adj, mask: l.mask, assetId: a.id };
  return a.kind === 'video' ? mkVideo(v) : mkImage(v);
}
/** Valida y actualiza un proyecto guardado. Rechaza versiones futuras para no dañarlas. */
export function migrate(raw: unknown): Project {
  const p = raw as Partial<Project> & { schemaVersion?: number };
  if (!p || typeof p !== 'object' || !Array.isArray(p.scenes) || typeof p.id !== 'string') throw new Error('El archivo no contiene un proyecto de Tramoya.');
  if ((p.schemaVersion ?? 0) > SCHEMA) throw new Error('Este proyecto se creó con una versión más nueva de Tramoya. Actualiza la aplicación para abrirlo.');
  const d = mkProject();
  const lay = (l: Layer): Layer => { const mk = MAKERS[l.type]; if (!mk) throw new Error(`Capa desconocida: ${l.type}`); return { ...mk(), ...l } as Layer; };
  return { ...d, ...p, schemaVersion: SCHEMA, scenes: p.scenes.map(s => { const n = { ...mkScene(), ...s }; return { ...n, layers: n.layers.map(lay) }; }), audio: (p.audio ?? []).map(a => lay(a) as AudioLayer) };
}
const MAKERS: Record<Layer['type'], () => Layer> = { text: () => mkText(''), shape: () => mkShape('rect'), icon: () => mkIcon('star'), image: mkImage, video: mkVideo, audio: mkAudio, court: mkCourt, chart: mkChart, table: mkTable, ann: () => mkAnn('flecha', []) };

/** Ajustes que Vídeo rápido no muestra; se avisa para que simplificar la vista no los oculte. */
export function advancedCount(s: Scene): number {
  return s.layers.filter(l => Object.values(l.kf).some(k => k?.length) || l.start > 0 || l.dur != null).length;
}
