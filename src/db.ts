// Persistencia local en IndexedDB. Nada sale del equipo.
import { migrate, uid, type Project } from './model.ts';
const req = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = (t: IDBTransaction) => new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onerror = () => no(t.error); t.onabort = () => no(t.error ?? new DOMException('Operación cancelada', 'AbortError')); });
let dbp: Promise<IDBDatabase> | null = null;
const open = () => (dbp ??= new Promise((ok, no) => {
  const r = indexedDB.open('tramoya', 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('projects', { keyPath: 'id' }); d.createObjectStore('media', { keyPath: ['pid', 'id'] }).createIndex('pid', 'pid'); d.createObjectStore('checkpoints', { keyPath: ['pid', 'at'] }).createIndex('pid', 'pid'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); };
}));
export class Conflict extends Error {}
/** Guarda en una sola transacción. Si otra pestaña guardó una revisión distinta, no la pisa. */
export async function saveProject(p: Project, expected: number, force = false): Promise<void> {
  const t = (await open()).transaction('projects', 'readwrite', { durability: 'strict' }), s = t.objectStore('projects'), cur = (await req(s.get(p.id))) as Project | undefined;
  if (cur && cur.revision !== expected && !force) { t.abort(); throw new Conflict('El proyecto cambió en otra pestaña.'); }
  s.put(p); await done(t);
}
export const listProjects = async () => ((await req((await open()).transaction('projects').objectStore('projects').getAll())) as Project[]).sort((a, b) => b.updatedAt - a.updatedAt);
export const loadProject = async (id: string) => { const r = await req((await open()).transaction('projects').objectStore('projects').get(id)); return r ? migrate(r) : null; };
export async function deleteProject(id: string) {
  const t = (await open()).transaction(['projects', 'media', 'checkpoints'], 'readwrite'); t.objectStore('projects').delete(id);
  for (const n of ['media', 'checkpoints']) { const s = t.objectStore(n); for (const k of await req(s.index('pid').getAllKeys(id))) s.delete(k); }
  await done(t);
}
export async function putMediaBlob(pid: string, id: string, blob: Blob) { const t = (await open()).transaction('media', 'readwrite'); t.objectStore('media').put({ pid, id, blob }); await done(t); }
export const getMediaBlob = async (pid: string, id: string): Promise<Blob | null> => ((await req((await open()).transaction('media').objectStore('media').get([pid, id]))) as { blob: Blob } | undefined)?.blob ?? null;
export async function checkpoint(p: Project, keep = 12) {
  const t = (await open()).transaction('checkpoints', 'readwrite'), s = t.objectStore('checkpoints'); s.put({ pid: p.id, at: Date.now(), project: p });
  const ks = await req(s.index('pid').getAllKeys(p.id)); for (const k of ks.slice(0, Math.max(0, ks.length - keep))) s.delete(k); await done(t);
}
export const listCheckpoints = async (pid: string) => ((await req((await open()).transaction('checkpoints').objectStore('checkpoints').index('pid').getAll(pid))) as { at: number; project: Project }[]).reverse();

// ───── paquete portable .tramoya (zip con manifiesto y medios) ─────
export async function packProject(p: Project): Promise<{ blob: Blob; missing: string[] }> {
  const { Zip, ZipPassThrough, strToU8 } = await import('fflate'); const parts: Uint8Array[] = [], missing: string[] = [];
  const z = new Zip((e, d) => { if (e) throw e; parts.push(d); }), add = (n: string, d: Uint8Array) => { const f = new ZipPassThrough(n); z.add(f); f.push(d, true); };
  add('proyecto.json', strToU8(JSON.stringify(p)));
  for (const a of Object.values(p.assets)) { const b = await getMediaBlob(p.id, a.id); if (b) add('medios/' + a.id, new Uint8Array(await b.arrayBuffer())); else missing.push(a.name); }
  z.end(); return { blob: new Blob(parts as BlobPart[], { type: 'application/zip' }), missing };
}
export async function unpackProject(f: Blob): Promise<Project> {
  const { unzipSync, strFromU8 } = await import('fflate'); let z: Record<string, Uint8Array>;
  try { z = unzipSync(new Uint8Array(await f.arrayBuffer())); } catch { throw new Error('El archivo está dañado o no es un paquete .tramoya.'); }
  if (!z['proyecto.json']) throw new Error('El archivo no contiene un proyecto de Tramoya.');
  const p = { ...migrate(JSON.parse(strFromU8(z['proyecto.json']))), id: uid(), revision: 0, updatedAt: Date.now() };
  for (const a of Object.values(p.assets)) { const d = z['medios/' + a.id]; if (d) await putMediaBlob(p.id, a.id, new Blob([d as BlobPart], { type: a.mime })); }
  await saveProject(p, 0); return p;
}
