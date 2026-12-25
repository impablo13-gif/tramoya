import { SIZES, cloneLayers, mkAudio, mkImage, mkScene, mkVideo, patchScene, putMedia, range, sec, snapF, splitLayer, splitScene, sliceScene, sceneStart, srcTime, kfTime, type AnnLayer, type Asset, type Layer, type Project } from '../model.ts';
import { forgetImage, forgetUrl, importFile } from '../media.ts'; import { addLayers, clock, curScene, edit, editLayers, editScene, fail, get, goScene, set, toast } from '../store.ts';
export const addAsset = (a: Asset) => edit(p => ({ ...p, assets: { ...p.assets, [a.id]: a } }), 'asset');
export async function importFiles(fs: (File | Blob)[], then?: (a: Asset) => void, name?: string): Promise<Asset[]> {
  const p = get().project; if (!p) return []; const out: Asset[] = [];
  for (const f of fs) { try { toast(`Importando ${name ?? (f as File).name}…`); const a = await importFile(p.id, f, name); addAsset(a); out.push(a); then?.(a); } catch (e) { fail(e); } }
  if (out.length) toast(out.length === 1 ? `«${out[0].name}» añadido` : `${out.length} archivos añadidos`); return out;
}
/** Vuelve a vincular un archivo perdido conservando el identificador, así todo lo editado sigue valiendo. */
export async function relink(a: Asset, f: File) { const p = get().project!; try { const n = await importFile(p.id, f, a.name, a.id, a.license); if (n.kind !== a.kind) throw new Error(`«${f.name}» no es del mismo tipo que «${a.name}».`); forgetUrl(p.id, a.id); forgetImage(p.id, a.id); addAsset(n); toast('Archivo vinculado'); } catch (e) { fail(e); } }
/** Coloca un medio: rellena el marco seleccionado o vacío; si no hay, crea una capa nueva. */
export function placeAsset(a: Asset, at?: { x: number; y: number }) {
  const s = curScene()!, st = get(), [W, H] = SIZES[st.project!.aspect];
  if (a.kind === 'audio') return addLayers([mkAudio({ name: a.name, assetId: a.id, start: 0, dur: Math.min(a.dur, s.dur) })]);
  const slot = s.layers.find(l => st.sel.includes(l.id) && (l.type === 'image' || l.type === 'video')) ?? s.layers.find(l => (l.type === 'image' || l.type === 'video') && !l.assetId && !l.locked);
  if (slot) { editLayers([slot.id], l => putMedia(l, a)); return set({ sel: [slot.id] }); }
  const k = Math.min((W * 0.6) / a.w, (H * 0.6) / a.h), w = a.w * k, h = a.h * k, o = { name: a.name, assetId: a.id, w, h, x: (at?.x ?? W / 2) - w / 2, y: (at?.y ?? H / 2) - h / 2 };
  addLayers([a.kind === 'video' ? mkVideo(o) : mkImage(o)]);
}
/** Vídeo rápido: una escena por clip, a pantalla completa. */
export function clipsToScenes(as: Asset[]) {
  const vis = as.filter(a => a.kind !== 'audio'); for (const a of as) if (a.kind === 'audio') edit(p => ({ ...p, audio: [...p.audio, mkAudio({ name: a.name, assetId: a.id, dur: a.dur })] })); if (!vis.length) return;
  edit(p => { const [w, h] = SIZES[p.aspect], o = { x: 0, y: 0, w, h }, ns = vis.map(a => mkScene({ name: a.name.replace(/\.\w+$/, ''), bg: '#000000', dur: a.kind === 'video' ? Math.max(p.fps ? 120000 / p.fps : 4000, snapF(a.dur, p)) : sec(4), layers: [a.kind === 'video' ? mkVideo({ ...o, name: a.name, assetId: a.id, fit: 'contain' }) : mkImage({ ...o, name: a.name, assetId: a.id })] })), blank = p.scenes.length === 1 && !p.scenes[0].layers.length, i = p.scenes.findIndex(s => s.id === get().sceneId) + 1; return { ...p, scenes: blank ? ns : [...p.scenes.slice(0, i), ...ns, ...p.scenes.slice(i)] }; });
}
export function selectLayer(id: string, add = false) { const s = curScene()!, l = s.layers.find(x => x.id === id), st = get(); const g = l?.group ? s.layers.filter(x => x.group === l.group).map(x => x.id) : [id]; set({ sel: add ? (st.sel.includes(id) ? st.sel.filter(x => !g.includes(x)) : [...st.sel, ...g]) : g }); if (l) { const r = range(s, l); if (r.end > r.start && (clock.t < r.start || clock.t >= r.end)) clock.set(Math.ceil(r.start)); } }
export const removeSel = () => { const ids = get().sel; if (!ids.length) return; edit(p => ({ ...patchScene(p, get().sceneId, s => ({ ...s, layers: s.layers.filter(l => !(ids.includes(l.id) && !l.locked) && !(l.type === 'ann' && l.anchor && ids.includes(l.anchor))) })), audio: p.audio.filter(a => !ids.includes(a.id)) })); };
let clip: Layer[] = [];
export const copySel = () => { const s = curScene()!, ids = get().sel; clip = s.layers.filter(l => ids.includes(l.id) || (l.type === 'ann' && !!l.anchor && ids.includes(l.anchor))); if (clip.length) toast(clip.length === 1 ? 'Objeto copiado' : `${clip.length} objetos copiados`); };
export function paste() { if (!clip.length) return; const s = curScene()!, all = cloneLayers(clip), ns = all.map(l => (l.type === 'ann' ? (l.anchor && ![...s.layers, ...all].some(x => x.id === l.anchor) ? { ...l, anchor: null, start: 0, dur: null } : l) : { ...l, x: l.x + 30, y: l.y + 30, start: Math.min(l.start, Math.max(0, s.dur - 4000)) })); addLayers(ns); }

export const duplicateSel = () => { const k = clip; const s = curScene()!, ids = get().sel; clip = s.layers.filter(l => ids.includes(l.id)); paste(); clip = k; };
export function splitHere() {
  const { view, sel, sceneId, project: p } = get(), t = snapF(clock.t, p!), s = curScene()!;
  if (view === 'avanzado' && sel.length) { const g = p!.audio.find(a => a.id === sel[0]); if (g) { const T = sceneStart(p!, sceneId) + t; return edit(q => { const tmp = splitLayer(mkScene({ dur: Infinity, layers: [g] }), g.id, T); return { ...q, audio: q.audio.flatMap(a => (a.id === g.id ? (tmp.layers as typeof q.audio) : [a])) }; }); } return editScene(x => sel.reduce((q, id) => splitLayer(q, id, t), x)); }
  if (t <= 0 || t >= s.dur) return toast('Lleva el cabezal al punto donde quieres dividir.'); edit(q => splitScene(q, sceneId, t));
}
export function trimHere(side: 'antes' | 'despues') { const p = get().project!, t = snapF(clock.t, p), s = curScene()!; if (t <= 0 || t >= s.dur) return toast('Lleva el cabezal al punto de corte.'); editScene(x => (side === 'antes' ? sliceScene(x, t, x.dur) : sliceScene(x, 0, t))); clock.set(side === 'antes' ? 0 : t - 120000 / p.fps); }
export function moveScene(id: string, to: number) { edit(p => { const i = p.scenes.findIndex(s => s.id === id), a = [...p.scenes]; const [s] = a.splice(i, 1); a.splice(Math.max(0, Math.min(a.length, to)), 0, s); return { ...p, scenes: a }; }); }
export function insertScenes(ns: Project['scenes']) { edit(p => { const i = p.scenes.findIndex(s => s.id === get().sceneId) + 1, blank = p.scenes.length === 1 && !p.scenes[0].layers.length; return { ...p, scenes: blank ? ns : [...p.scenes.slice(0, i), ...ns, ...p.scenes.slice(i)] }; }); goScene(ns[0].id); set({ sheet: '' }); }
export const removeScene = (id: string) => { const p = get().project!; if (p.scenes.length === 1) return toast('El proyecto necesita al menos una escena.'); edit(q => ({ ...q, scenes: q.scenes.filter(s => s.id !== id) })); };
/** Congela el fotograma actual del clip seleccionado: divide y deja la segunda parte casi parada. */
export function freeze(secs = 2) { const { sel, project: p } = get(), s = curScene()!, l = s.layers.find(x => x.id === sel[0]); if (l?.type !== 'video') return; const t = snapF(clock.t, p!), d = sec(secs), r = range(s, l); if (t < r.start || t >= r.end) return toast('Lleva el cabezal dentro del clip.');
  editScene(x => { const cut = t > r.start ? splitLayer(x, l.id, t) : x, tail = t > r.start ? cut.layers.find(q => q.type === 'video' && q.id !== l.id && q.start === t && q.assetId === l.assetId)! : l; const fz = mkVideo({ ...l, ...cloneLayers([l])[0], id: crypto.randomUUID().slice(0, 13), name: l.name + ' (congelado)', start: t, dur: d, srcIn: Math.round(srcTime(l, t)), speed: 0.0001, volume: 0, kf: {}, animIn: { kind: 'ninguna', dur: 1 }, animOut: { kind: 'ninguna', dur: 1 } } as Partial<Extract<Layer, { type: 'video' }>>);
    const i = cut.layers.findIndex(q => q.id === tail.id); return { ...cut, dur: cut.dur + d, layers: [...cut.layers.slice(0, i), fz, ...cut.layers.slice(i)].map(q => (q.id === tail.id ? { ...q, start: q.start + d } : q)) }; }); }
export const localT = (l: Layer) => { const s = curScene()!; return s.layers.some(x => x.id === l.id) ? Math.round(kfTime(s, l, clock.t)) : 0; };
/** Tramo visible de una marca, en tiempo de escena. Si va anclada a un clip se traduce al tiempo de su archivo. */
export function annAt(l: AnnLayer, a: number, b: number) { const c = curScene()!.layers.find(x => x.id === l.anchor), host = c?.type === 'video' ? c : null, sp = host?.speed ?? 1; editLayers([l.id], x => ({ ...x, start: Math.round(host ? host.srcIn + (a - host.start) * sp : a), dur: Math.round((b - a) * sp) }) as Layer, 'anntime'); }
