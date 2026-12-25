import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import icons from '../catalog/icons.json'; import { TOKENS, color, totalDur, type Project, type Scene, SIZES } from '../model.ts'; import { renderAt, renderPoster } from '../render.ts'; import { thumbEnv } from '../media.ts'; import { ensureFonts } from '../fonts.ts'; import { edit, endGesture, get, set, useS } from '../store.ts';
type Node = [string, Record<string, string>];
export const Icon = ({ n, s = 18 }: { n: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{((icons as unknown as Record<string, Node[]>)[n] ?? []).map(([T, a], i) => { const E = T as 'path'; return <E key={i} {...a} />; })}</svg>;
export const Btn = ({ i, label, text, on, kind = '', ...r }: { i?: string; label: string; text?: boolean; on?: boolean; kind?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" className={`btn ${kind}`} title={label} aria-label={label} aria-pressed={on} {...r}>{i && <Icon n={i} />}{text && <span>{label}</span>}</button>;
export const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="field"><span>{label}</span>{children}</label>;
/** Número editable: confirma con Intro o al salir, flechas para ajustar. */
export function Num({ label, v, on, step = 1, min = -1e5, max = 1e5, unit = '', extra }: { label: string; v: number; on(v: number): void; step?: number; min?: number; max?: number; unit?: string; extra?: ReactNode }) {
  const [tx, setTx] = useState<string | null>(null), f = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',');
  const put = (n: number) => { if (Number.isFinite(n)) on(Math.min(max, Math.max(min, n))); };
  return <div className="field num"><label><span>{label}{unit && ` (${unit})`}</span><input inputMode="decimal" value={tx ?? f(v)} onChange={e => setTx(e.target.value)} onFocus={e => e.target.select()} onBlur={() => { if (tx != null) { put(parseFloat(tx.replace(',', '.'))); setTx(null); } endGesture(); }}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (d) { e.preventDefault(); setTx(null); put(v + d * step * (e.shiftKey ? 10 : 1)); } }} /></label>{extra}</div>;
}
export const Range = ({ label, v, on, min, max, step = 1, show }: { label: string; v: number; on(v: number): void; min: number; max: number; step?: number; show?: string }) => <label className="field range"><span>{label}<b>{show ?? v}</b></span><input type="range" min={min} max={max} step={step} value={v} onChange={e => on(+e.target.value)} onPointerUp={endGesture} /></label>;
export const Sel = ({ label, v, on, opts }: { label: string; v: string; on(v: string): void; opts: readonly (readonly [string, string])[] }) => <Field label={label}><select value={v} onChange={e => on(e.target.value)}>{opts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Field>;
const TN = ['Fondo', 'Texto', 'Principal', 'Acento', 'Contraste'];
export function Color({ label, v, on, none }: { label: string; v: string; on(v: string): void; none?: boolean }) {
  const th = useS(s => s.project!.theme);
  return <div className="field color" role="group" aria-label={label}><span>{label}</span><div className="sw">{TOKENS.map((k, i) => <button type="button" key={k} style={{ background: th.palette[i] }} aria-pressed={v === k} title={`${TN[i]} del tema`} aria-label={`${label}: ${TN[i]} del tema`} onClick={() => on(k)} />)}{none && <button type="button" className="none" aria-pressed={!v} aria-label={`${label}: ninguno`} title="Ninguno" onClick={() => on('')}><Icon n="x" s={12} /></button>}<input type="color" aria-label={`${label}: otro color`} title="Otro color" value={/^#[0-9a-f]{6}$/i.test(color(v, th)) ? color(v, th) : '#888888'} onChange={e => on(e.target.value)} onBlur={endGesture} /></div></div>;
}
/** Miniatura dibujada con el mismo renderizador que la exportación. */
export function Thumb({ p, s, w = 220 }: { p: Project; s: Scene; w?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), [W, H] = SIZES[p.aspect], h = Math.round((w * H) / W);
  useEffect(() => { let live = true, id = 0; const draw = () => { cancelAnimationFrame(id); id = requestAnimationFrame(() => { const c = ref.current?.getContext('2d'); if (!live || !c) return; const k = (w * 1.5) / W; c.setTransform(k, 0, 0, k, 0, 0); renderPoster(c, p, s, thumbEnv(p, draw)); }); }; ensureFonts({ ...p, scenes: [s] }).then(draw); return () => { live = false; cancelAnimationFrame(id); }; }, [s, p.theme, p.aspect, p.assets, w]);
  return <canvas ref={ref} width={w * 1.5} height={h * 1.5} style={{ aspectRatio: `${W}/${H}` }} className="thumb" aria-hidden="true" />;
}
export function Dialog({ title, onClose, children, wide }: { title: string; onClose(): void; children: ReactNode; wide?: boolean }) {
  const r = useRef<HTMLDialogElement>(null); useEffect(() => { r.current?.showModal(); }, []);
  return <dialog ref={r} className={wide ? 'wide' : ''} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }}><header><h2>{title}</h2><Btn i="x" label="Cerrar" onClick={onClose} /></header>{children}</dialog>;
}
// ───── móvil ─────
const mq = matchMedia('(max-width: 860px), (pointer: coarse) and (max-height: 560px)');
/** Interfaz de teléfono: pantalla estrecha, o tumbada y táctil. */
export const useMobile = () => useSyncExternalStore(f => { mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, () => mq.matches);
let pointer = 'mouse'; addEventListener('pointerdown', e => { pointer = e.pointerType; }, true); export const lastPointer = () => pointer;

// ───── probar antes de aplicar ─────
/** Con ratón o teclado, pasar por encima enseña el cambio en el lienzo y el clic lo aplica. Con el dedo, el primer toque lo enseña y el segundo (o «Aplicar») lo aplica. */
export function peek(label: string, f: (p: Project) => Project, play?: (p: Project) => [number, number] | undefined) {
  const apply = () => { set({ peek: null }); endGesture(); edit(f); }, clear = () => { const k = get().peek; if (k && !k.touch) set({ peek: null }); };
  const show = (touch: boolean) => { const project = f(get().project!); set({ playing: false, peek: { project, label, touch, apply, play: matchMedia('(prefers-reduced-motion: reduce)').matches ? undefined : play?.(project) } }); };
  return { onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === 'mouse') show(false); }, onPointerLeave: clear, onBlur: clear, onFocus: (e: React.FocusEvent) => { if (pointer !== 'touch' && e.currentTarget.matches(':focus-visible')) show(false); }, onClick: (e: React.MouseEvent) => { if (e.detail && pointer === 'touch' && get().peek?.label !== label) show(true); else apply(); } };
}
/** Opciones con muestra propia, que se prueban en el lienzo antes de elegirlas. */
export function Picks({ label, v, opts, cls = '' }: { label: string; v: string; cls?: string; opts: { k: string; n: string; pic?: ReactNode; style?: React.CSSProperties; on: ReturnType<typeof peek> }[] }) {
  return <div className={`picks ${cls}`} role="group" aria-label={label}>{opts.map(o => <button type="button" key={o.k} aria-pressed={v === o.k} aria-label={`${label}: ${o.n}`} {...o.on}>{o.pic}<span style={o.style}>{o.n}</span></button>)}</div>;
}
/** Reproduce un proyecto con el motor real, en bucle y sin sonido. Se detiene fuera de pantalla y con movimiento reducido. */
export function Demo({ p, play = true, from = 0 }: { p: Project; play?: boolean; from?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), [W, H] = SIZES[p.aspect];
  useEffect(() => {
    const cv = ref.current!, c = cv.getContext('2d')!; let id = 0, on = true, seen = true, a = performance.now(), T = from; const tot = totalDur(p), still = !play || matchMedia('(prefers-reduced-motion: reduce)').matches, env = thumbEnv(p, () => draw());
    const draw = () => { const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0); if (still) { let acc = 0; renderPoster(c, p, p.scenes.find(s => (acc += s.dur) > from) ?? p.scenes[0], env); } else renderAt(c, p, T, env); };
    const f = (n: number) => { if (!on) return; if (seen) { T = (T + Math.min(100, n - a) * 120) % tot; draw(); } a = n; id = requestAnimationFrame(f); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); io.observe(cv); void ensureFonts(p).then(() => { if (!on) return; draw(); if (!still) id = requestAnimationFrame(f); }); return () => { on = false; cancelAnimationFrame(id); io.disconnect(); };
  }, [p, play, from]);
  return <canvas ref={ref} width={W * 0.6} height={H * 0.6} className="thumb" style={{ aspectRatio: `${W}/${H}` }} aria-hidden="true" />;
}

// ───── secciones plegables del inspector ─────
/** En móvil cada botón de la barra enseña solo su grupo de ajustes. */
export const Only = createContext<string | null>(null);
const secKey = 'tramoya.secciones', secs: Record<string, boolean> = (() => { try { return JSON.parse(localStorage.getItem(secKey) ?? '{}'); } catch { return {}; } })();
export function Sec({ t, g, closed, children }: { t: string; g: string; closed?: boolean; children: ReactNode }) {
  const only = useContext(Only), [open, setOpen] = useState(secs[t] ?? !closed); if (only) return only === g ? <section>{<h3>{t}</h3>}{children}</section> : null;
  return <section className={open ? '' : 'shut'}><h3><button type="button" aria-expanded={open} onClick={() => { secs[t] = !open; localStorage.setItem(secKey, JSON.stringify(secs)); setOpen(!open); }}>{t}<Icon n="chevron-down" s={16} /></button></h3>{open && children}</section>;
}
export const fmt = (t: number, fps?: number) => { const s = t / 120000, m = Math.floor(s / 60), q = Math.floor(s % 60 + 1e-6); return `${m}:${String(q).padStart(2, '0')}` + (fps ? `.${String(Math.floor((s - Math.floor(s + 1e-6)) * fps + 1e-3)).padStart(2, '0')}` : ''); };
export const pick = (accept: string, multiple = false) => new Promise<File[]>(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.hidden = true; const end = (f: File[]) => { i.remove(); ok(f); }; i.onchange = () => end([...(i.files ?? [])]); i.oncancel = () => end([]); document.body.append(i); i.click(); });
