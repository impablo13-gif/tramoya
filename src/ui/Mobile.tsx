// Interfaz de teléfono: barra inferior según lo que se está haciendo y hojas que suben desde abajo sin tapar el lienzo.
import { useRef, useState, type ReactNode } from 'react';
import type { Layer } from '../model.ts'; import { curScene, get, set, useS } from '../store.ts'; import { duplicateSel, removeSel, splitHere, trimHere } from './actions.ts';
import { Btn, Icon, Only } from './kit.tsx'; import { PANELS, PanelBody } from './Panels.tsx'; import { Inspector } from './Inspector.tsx'; import { Dock } from './Dock.tsx';
type Item = [string, string, string];
const SCENE: Item[] = [['escena', 'settings-2', 'Escena'], ['transicion', 'blend', 'Transición'], ['subtitulos', 'captions', 'Subtítulos']];
const GROUPS: Item[] = [['contenido', 'sliders-horizontal', 'Editar'], ['tiempo', 'clock', 'Tiempo'], ['posicion', 'move', 'Posición'], ['animacion', 'sparkles', 'Animar'], ['mascara', 'crop', 'Máscara'], ['color', 'palette', 'Color']];
const groupsFor = (l: Layer) => GROUPS.filter(([k]) => (l.type === 'audio' ? k === 'tiempo' : l.type === 'ann' ? ['contenido', 'tiempo', 'animacion'].includes(k) : k !== 'color' || l.type === 'image' || l.type === 'video'));
const useSel = () => { const s = useS(curScene)!, au = useS(x => x.project!.audio), sel = useS(x => x.sel); return [...s.layers, ...au].find(l => l.id === sel[0]); };
/** El muelle de telestración aparece al elegir la herramienta o una marca ya dibujada. */
export const useDock = () => { const p = useS(s => s.panel), l = useSel(); return p === 'telestrar' || l?.type === 'ann'; };
export function Low({ strip }: { strip: ReactNode }) {
  const sheet = useS(s => s.sheet), l = useSel(), [h, setH] = useState(0), box = useRef<HTMLDivElement>(null), group = GROUPS.some(g => g[0] === sheet), item = [...PANELS, ...SCENE, ...GROUPS].find(x => x[0] === sheet);
  const close = () => set({ sheet: '', tool: null });
  const grip = (e: React.PointerEvent) => { const y0 = e.clientY, h0 = box.current!.offsetHeight, id = e.pointerId, mv = (q: PointerEvent) => q.pointerId === id && setH(Math.max(90, Math.min(innerHeight * 0.75, h0 + y0 - q.clientY))), up = (q: PointerEvent) => { if (q.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (h0 + y0 - q.clientY < 170) { setH(0); close(); } }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); };
  if (sheet === 'telestrar') return <div className="low"><Dock onSettings={() => set({ sheet: 'contenido' })} /></div>;
  if (!item || (group && !l)) return <div className="low">{strip}</div>;
  return <div className="low sheet" ref={box} style={h ? { height: h } : undefined} role="region" aria-label={item[2]}><header onPointerDown={e => { if (!(e.target as HTMLElement).closest('button')) grip(e); }}><i /><h2>{item[2]}{group && l ? <small>{l.name}</small> : null}</h2><Btn i="x" label="Cerrar panel" onClick={close} /></header><div className="sheetin" key={sheet}>{PANELS.includes(item) ? <PanelBody k={sheet} /> : <Only.Provider value={sheet}><Inspector /></Only.Provider>}</div></div>;
}
export function LowBar() {
  const sheet = useS(s => s.sheet), view = useS(s => s.view), l = useSel(), open = (k: string) => set({ sheet: get().sheet === k ? '' : k, tool: null, peek: null, playing: false });
  const B = ([k, i, n]: Item, on?: () => void, pressed?: boolean) => <button type="button" key={k} aria-pressed={on ? undefined : (pressed ?? sheet === k)} onClick={on ?? (() => open(k))}><Icon n={i} s={21} /><span>{n}</span></button>;
  const P = (k: string) => PANELS.find(x => x[0] === k)!, cut = view === 'presentaciones' ? [] : [B(['dividir', 'scissors', 'Dividir'], splitHere)];
  if (l && sheet !== 'telestrar') return <nav className="lowbar" aria-label={`Acciones de ${l.name}`} key="sel">{B(['listo', 'check', 'Listo'], () => set({ sel: [], sheet: '' }))}{groupsFor(l).map(g => (g[0] === 'tiempo' && l.type === 'ann' ? B(g, () => open('telestrar')) : B(g)))}{view === 'avanzado' && cut}{l.type !== 'audio' && B(['duplicar', 'copy', 'Duplicar'], duplicateSel)}{B(['eliminar', 'trash', 'Eliminar'], () => { removeSel(); set({ sheet: '' }); })}</nav>;
  const keys = view === 'presentaciones' ? ['plantillas', 'texto', 'elementos', 'medios', 'telestrar', 'tema', 'capas'] : ['medios', 'texto', 'telestrar', 'elementos', 'plantillas', 'tema', 'capas'];
  return <nav className="lowbar" aria-label="Herramientas" key="gen">{cut}{view === 'rapido' && <>{B(['antes', 'arrow-right-to-line', 'Quitar antes'], () => trimHere('antes'))}{B(['despues', 'arrow-left-to-line', 'Quitar después'], () => trimHere('despues'))}</>}{keys.map(k => B(P(k)))}{SCENE.map(x => B(x))}</nav>;
}
