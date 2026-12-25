// Estado del editor. Historial global: cada edición guarda la instantánea anterior (inmutable, comparte estructura),
// así deshacer funciona igual desde cualquier vista.
import { useSyncExternalStore } from 'react';
import { locate, patchLayers, patchScene, posterTime, sceneStart, snapF, totalDur, tpf, type AnnTool, type Layer, type Project, type Scene } from './model.ts';
import { Conflict, checkpoint, loadProject, saveProject } from './db.ts';
export type View = 'presentaciones' | 'rapido' | 'avanzado';
export interface State { project: Project | null; view: View; sceneId: string; sel: string[]; tool: AnnTool | null; toolStyle: { color: string; width: number; draw: boolean; secs: number; anchor: boolean }; playing: boolean; editing: string | null; saved: 'guardado' | 'guardando' | 'pendiente' | 'conflicto' | 'error'; toast: { msg: string; bad?: boolean } | null; panel: string; /** hoja abierta en móvil */ sheet: string; insp: boolean; /** cambio que se está probando sin aplicar */ peek: Peek | null; /** capas que acaban de cambiar */ flash: { ids: string[]; n: number }; undoN: number; redoN: number }
export interface Peek { project: Project; label: string; touch: boolean; play?: [number, number]; apply(): void }
let st: State = { project: null, view: 'presentaciones', sceneId: '', sel: [], tool: null, toolStyle: { color: '#FFD23F', width: 10, draw: true, secs: 3, anchor: true }, playing: false, editing: null, saved: 'guardado', toast: null, panel: 'plantillas', sheet: '', insp: true, peek: null, flash: { ids: [], n: 0 }, undoN: 0, redoN: 0 };
const subs = new Set<() => void>(); export const get = () => st;
export const set = (p: Partial<State>) => { st = { ...st, ...p }; subs.forEach(f => f()); };
export const useS = <T,>(f: (s: State) => T): T => useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => f(st));
let tt = 0; export const toast = (msg: string, bad = false) => { set({ toast: { msg, bad } }); clearTimeout(tt); tt = window.setTimeout(() => set({ toast: null }), bad ? 9000 : 4000); };
export const fail = (e: unknown) => { console.error(e); toast((e as Error)?.message || 'Algo no ha funcionado. Inténtalo otra vez.', true); };

// ───── reloj: fuera de React para no repintar la interfaz 60 veces por segundo ─────
let t = 0; const ts = new Set<() => void>();
export const clock = { get t() { return t; }, sub(f: () => void) { ts.add(f); return () => { ts.delete(f); }; }, set(v: number) { t = Math.max(0, v); ts.forEach(f => f()); }, ping() { ts.forEach(f => f()); } };
export const curScene = (s: State = st): Scene | undefined => s.project?.scenes.find(x => x.id === s.sceneId) ?? s.project?.scenes[0];
export const globalT = () => { const p = st.project; if (!p) return 0; const a = sceneStart(p, st.sceneId); return a < 0 ? 0 : a + t; };
export function seekGlobal(T: number) { const p = st.project; if (!p) return; const l = locate(p, Math.max(0, Math.min(totalDur(p) - tpf(p), snapF(T, p)))); if (!l) return; if (l.scene.id !== st.sceneId) set({ sceneId: l.scene.id, sel: [] }); clock.set(l.t); }
export function goScene(id: string, at?: number) { const s = st.project?.scenes.find(x => x.id === id); if (!s) return; set({ sceneId: id, sel: [], editing: null }); clock.set(at ?? (st.view === 'presentaciones' ? posterTime(s) : 0)); }

// ───── historial y edición ─────
let past: Project[] = [], future: Project[] = [], lastKey = '', lastAt = 0;
/** `key` agrupa cambios seguidos del mismo gesto (arrastrar, escribir) en un solo paso de deshacer. */
export function edit(f: (p: Project) => Project, key = '') {
  const p = st.project; if (!p) return; const n = f(p); if (n === p) return; const now = Date.now();
  if (!key || key !== lastKey || now - lastAt > 1200) { past.push(p); if (past.length > 200) past.shift(); }
  lastKey = key; lastAt = now; future = []; apply({ ...n, updatedAt: now });
}
export const endGesture = () => { lastKey = ''; };
function apply(p: Project) {
  const s = p.scenes.find(x => x.id === st.sceneId) ?? p.scenes[Math.min(p.scenes.length - 1, Math.max(0, st.project?.scenes.findIndex(x => x.id === st.sceneId) ?? 0))];
  const ids = new Set([...s.layers, ...p.audio].map(l => l.id)); set({ peek: null, project: p, sceneId: s.id, sel: st.sel.filter(i => ids.has(i)), undoN: past.length, redoN: future.length }); if (t > s.dur) t = Math.max(0, s.dur - tpf(p)); clock.ping(); schedule();
}
export function undo() { const p = past.pop(); if (p && st.project) { const q = st.project; future.push(q); lastKey = ''; apply(p); reveal(q, p); } }
export function redo() { const p = future.pop(); if (p && st.project) { const q = st.project; past.push(q); lastKey = ''; apply(p); reveal(q, p); } }
/** Tras deshacer o rehacer, lleva a la escena que ha cambiado y resalta sus capas. */
function reveal(a: Project, b: Project) {
  const ch = b.scenes.filter(s => !a.scenes.includes(s)); if (ch.length && !ch.some(s => s.id === st.sceneId)) goScene(ch[0].id);
  const s = curScene()!, old = a.scenes.find(x => x.id === s.id); if (old && old !== s) flash(s.layers.filter(l => !old.layers.includes(l)).map(l => l.id));
}
export const flash = (ids: string[]) => set({ flash: { ids, n: st.flash.n + 1 } });
export const editScene = (f: (s: Scene) => Scene, key = '', id = st.sceneId) => edit(p => patchScene(p, id, f), key);
/** Edita capas por id, estén en la escena actual o en el audio del proyecto. */
export const editLayers = (ids: string[], f: (l: Layer) => Layer, key = '') => edit(p => ({ ...patchScene(p, st.sceneId, s => patchLayers(s, ids, f)), audio: p.audio.map(a => (ids.includes(a.id) ? (f(a) as typeof a) : a)) }), key);
export const addLayers = (ls: Layer[]) => { editScene(s => ({ ...s, layers: [...s.layers, ...ls] })); set({ sel: ls.map(l => l.id), sheet: st.sheet === 'telestrar' ? st.sheet : '' }); flash(ls.map(l => l.id)); };

// ───── autoguardado ─────
let rev = 0, timer = 0, busy = false, dirty = false, lastCp = 0;
const schedule = () => { dirty = true; if (st.saved !== 'conflicto') { set({ saved: 'pendiente' }); clearTimeout(timer); timer = window.setTimeout(flush, 500); } };
export async function flush(force = false) {
  const p0 = st.project; if (!p0 || !dirty || busy) return; busy = true; dirty = false; set({ saved: 'guardando' });
  try { const p = { ...p0, revision: rev + 1 }; await saveProject(p, rev, force === true); rev = p.revision; if (Date.now() - lastCp > 180000) { lastCp = Date.now(); void checkpoint(p).catch(() => {}); } set({ saved: dirty ? 'pendiente' : 'guardado' }); }
  catch (e) { dirty = true; if (e instanceof Conflict) set({ saved: 'conflicto' }); else { set({ saved: 'error' }); toast((e as Error).name === 'QuotaExceededError' ? 'No queda espacio para guardar. Exporta el proyecto como copia y libera espacio.' : 'No se ha podido guardar. Se reintentará con el próximo cambio.', true); } }
  finally { busy = false; if (dirty && st.saved === 'pendiente') { clearTimeout(timer); timer = window.setTimeout(flush, 300); } }
}
/** Resuelve un conflicto quedándose con lo que hay en esta pestaña. */
export const forceSave = async () => { rev = (await loadProject(st.project!.id))?.revision ?? rev; dirty = true; await flush(true); };
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void flush(); });
addEventListener('beforeunload', e => { if (dirty || busy) { void flush(); e.preventDefault(); } });
export function openProject(p: Project, view: View = st.view) { past = []; future = []; rev = p.revision; dirty = false; lastKey = ''; lastCp = 0; const blank = p.scenes.length === 1 && !p.scenes[0].layers.length; set({ panel: blank ? (view === 'presentaciones' ? 'plantillas' : 'medios') : '', sheet: '', peek: null, project: p, view, sceneId: p.scenes[0].id, sel: [], playing: false, editing: null, tool: null, saved: 'guardado', undoN: 0, redoN: 0 }); clock.set(view === 'presentaciones' ? posterTime(p.scenes[0]) : 0); }
export const closeProject = async () => { await flush(); set({ project: null, playing: false }); };
export function setView(v: View) { set({ view: v, playing: false, peek: null, sheet: '' }); clock.ping(); }
