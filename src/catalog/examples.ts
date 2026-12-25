// Proyectos de ejemplo originales. Muestran lo que una plantilla no enseña: jugadas dibujadas en el tiempo, notas y transiciones.
import { mkAnn, mkChart, mkCourt, mkIcon, mkProject, mkScene, mkShape, mkText, sec, type AnnTool, type Layer, type Project, type TextLayer, type Theme, type TransKind } from '../model.ts';
import { ANN_STYLE, anim } from './catalog.ts';
const T = (text: string, x: number, y: number, w: number, h: number, o: Partial<TextLayer> = {}) => mkText(text, { x, y, w, h, name: text.replace(/[*=\n]/g, ' ').slice(0, 24), ...o });
const TI: Partial<TextLayer> = { font: '@titulo', weight: 760, lh: 0.98, tracking: -0.025 };
const tr = (kind: TransKind, dir: 'izq' | 'arr' = 'izq') => ({ kind, dur: sec(0.7), dir });
const at = (s: number) => ({ start: sec(s) });

/** La jugada de la portada: seis acciones encadenadas sobre la pista. */
export function playScene() {
  const X = 560, Y = 150, W = 1300, H = 780, m = (u: number, v: number): [number, number] => [(X + u * W) / 1920, (Y + v * H) / 1080];
  const chip = (t: AnnTool, text: string, u: number, v: number, dir = 1) => { const [a, b] = m(u, v); return mkAnn(t, [[a, b], [a + 0.03 * dir, b]], { ...ANN_STYLE[t], text, width: 11, draw: false, color: t === 'rival' ? '#17191F' : t === 'portero' ? '#0F8A62' : '#2350E6', name: `${t === 'rival' ? 'Rival' : 'Jugador'} ${text}` }); };
  const go = (t: AnnTool, s: number, a: [number, number], b: [number, number], color = '#FFFFFF') => mkAnn(t, [m(...a), m(...b)], { ...at(s), color, width: 8, name: { pase: 'Pase', movimiento: 'Desmarque', conduccion: 'Conducción' }[t as 'pase'] });
  const step = (n: number, t: string, s: number) => T(t, 90, 470 + n * 118, 420, 100, { size: 38, weight: 600, lh: 1.18, valign: 'top', ...at(s), animIn: anim('subir', 0.4) });
  return mkScene({ name: 'La jugada', dur: sec(8), bg: '@bg', notes: 'Para el vídeo tras el segundo pase y pregunta qué ve el ala.', transition: tr('empujar'), layers: [
    T('Salida\npor el pívot', 90, 150, 440, 250, { ...TI, size: 88 }), mkCourt({ x: X, y: Y, w: W, h: H, look: 'parquet' }),
    mkAnn('zona', [m(0.66, 0.6), m(0.93, 0.6), m(0.93, 0.93), m(0.66, 0.93)], { ...at(4.6), color: '#FFC83D', width: 6, fillOpacity: 0.4, name: 'Espacio libre' }),
    go('pase', 0.6, [0.09, 0.5], [0.2, 0.27]), go('movimiento', 1.5, [0.58, 0.16], [0.44, 0.1], '#FFC83D'), go('pase', 2.4, [0.25, 0.26], [0.6, 0.48]), go('movimiento', 3.3, [0.25, 0.79], [0.7, 0.8], '#FFC83D'), go('pase', 4.4, [0.64, 0.54], [0.73, 0.74]),
    chip('portero', '1', 0.06, 0.5), chip('ficha', '5', 0.22, 0.24), chip('ficha', '8', 0.22, 0.79), chip('ficha', '10', 0.6, 0.16, -1), chip('ficha', '9', 0.63, 0.5, -1),
    chip('rival', '4', 0.34, 0.34, -1), chip('rival', '7', 0.34, 0.68, -1), chip('rival', '6', 0.51, 0.27, -1), chip('rival', '3', 0.71, 0.4, -1), chip('rival', '1', 0.94, 0.5, -1),
    step(0, 'El 10 baja y se lleva a su par', 1.5), step(1, 'Pase directo al pívot', 2.4), step(2, 'El 8 corre al ==espacio libre==', 3.3)] });
}
const COURT: Theme = { palette: ['#F6F1E7', '#17191F', '#2350E6', '#E8452C', '#FFC83D'], titulo: 'Bricolage Grotesque', cuerpo: 'Figtree' };
const talk = (): Project => mkProject({ name: 'Salir de la presión', theme: COURT, scenes: [
  mkScene({ name: 'Portada', dur: sec(4), bg: '@a1', notes: 'Preséntate y pregunta quién sufrió una presión alta el último partido.', layers: [mkCourt({ x: 980, y: -150, w: 1500, h: 1380, look: 'limpia', rot: -14, opacity: 0.35 }), T('Salir de\nla presión', 120, 300, 1300, 460, { ...TI, size: 220, color: '#FFFFFF', animIn: anim('subir') }), T('Tres pases para girar un partido de fútbol sala', 128, 830, 1000, 80, { size: 46, color: '#FFFFFF', animIn: anim('fundido') })] }),
  playScene(),
  mkScene({ name: 'Qué entrenar', dur: sec(6), bg: '@fg', transition: tr('barrido'), notes: 'Una idea por minuto. No leas la lámina.', layers: [...['Fijar antes de pasar', 'Atacar la espalda', 'Llegar, no esperar'].map((t, i) => T(t, 120, 130 + i * 290, 1680, 240, { ...TI, size: 170, color: i === 1 ? '@a3' : '@bg', ...at(0.3 + i * 0.6), animIn: anim('deslizar', 0.5) }))] }),
  mkScene({ name: 'Dónde se pierde', dur: sec(6), transition: tr('fundido'), notes: 'Cambia estos números por los tuyos: son de muestra.', layers: [T('¿Dónde perdemos el balón?', 120, 90, 1600, 130, { ...TI, size: 100 }), mkChart({ x: 120, y: 280, w: 1680, h: 640, data: [{ label: 'Salida', value: 9 }, { label: 'Banda', value: 14 }, { label: 'Medio', value: 6 }, { label: 'Pívot', value: 4 }], color: '@a1', animIn: anim('subir', 0.9) }), T('Datos de muestra', 120, 960, 600, 50, { size: 30 })] }),
  mkScene({ name: 'Cierre', dur: sec(4), bg: '@a3', transition: tr('iris'), notes: 'Deja la pregunta en pantalla durante el debate.', layers: [T('¿Y si el pívot no baja?', 120, 330, 1500, 420, { ...TI, size: 200, color: '@fg', animIn: anim('palabras', 1.2) })] }) ] });

const NIGHT: Theme = { palette: ['#141519', '#F6F1E7', '#E8452C', '#FFC83D', '#5C7CFF'], titulo: 'Anton', cuerpo: 'Archivo' };
const N: Partial<TextLayer> = { font: '@titulo', weight: 400, lh: 1.02 };
const recap = (): Project => mkProject({ name: 'Resumen de la jornada', aspect: '9:16', theme: NIGHT, scenes: [
  mkScene({ name: 'Título', dur: sec(2.5), bg: '@a1', layers: [T('Final', 70, 560, 940, 420, { ...N, size: 390, color: '#FFFFFF', animIn: anim('zoom', 0.4) }), T('Jornada 12', 80, 1010, 900, 110, { size: 76, weight: 700, color: '#FFFFFF', ...at(0.4), animIn: anim('subir', 0.4) })] }),
  mkScene({ name: 'Marcador', dur: sec(3.5), transition: tr('empujar', 'arr'), layers: [mkShape('rect', { x: 0, y: 0, w: 1080, h: 960, fill: '@a3', name: 'Campo local' }), T('4', 80, 150, 920, 700, { ...N, size: 720, align: 'center', color: '#FFFFFF', animIn: anim('subir', 0.5) }), T('2', 80, 1080, 920, 700, { ...N, size: 720, align: 'center', color: '@fg', ...at(0.4), animIn: anim('subir', 0.5) }), T('Local', 80, 60, 500, 80, { size: 54, weight: 700, color: '#FFFFFF' }), T('Visitante', 80, 1000, 500, 80, { size: 54, weight: 700 })] }),
  mkScene({ name: 'Goles', dur: sec(4), transition: tr('barrido', 'arr'), layers: [T('Los goles', 80, 160, 920, 200, { ...N, size: 170, color: '@a2' }), ...[["6'", 'Llegada al segundo palo'], ["18'", 'Saque de esquina'], ["27'", 'Contraataque'], ["39'", 'Portero-jugador']].flatMap(([a, b], i): Layer[] => [T(a, 80, 520 + i * 290, 250, 150, { ...N, size: 130, color: '@a1', ...at(0.3 + i * 0.35), animIn: anim('subir', 0.35) }), T(b, 340, 540 + i * 290, 660, 130, { size: 58, weight: 600, valign: 'middle', ...at(0.4 + i * 0.35), animIn: anim('fundido', 0.35) })])] }),
  mkScene({ name: 'Próximo', dur: sec(3), bg: '@a2', transition: tr('iris'), layers: [T('Sábado', 70, 640, 940, 330, { ...N, size: 290, color: '@bg', animIn: anim('subir', 0.4) }), T('18:00, en casa', 80, 1010, 900, 110, { size: 78, weight: 700, color: '@bg', ...at(0.4), animIn: anim('subir', 0.4) })] }) ] });

const CAFE: Theme = { palette: ['#F3E9DC', '#2B1A12', '#B4431F', '#1F5C4D', '#E9B44C'], titulo: 'Fraunces', cuerpo: 'Figtree' };
const cafe = (): Project => mkProject({ name: 'Café de filtro en tres pasos', aspect: '1:1', theme: CAFE, scenes: [
  mkScene({ name: 'Título', dur: sec(3), bg: '@a1', layers: [mkShape('circulo', { x: 520, y: 480, w: 820, h: 820, fill: '@fg', name: 'Taza', animIn: anim('zoom', 0.8) }), mkShape('circulo', { x: 600, y: 560, w: 660, h: 660, fill: '#5A3420', name: 'Café', animIn: anim('zoom', 1) }), T('Café de filtro en tres pasos', 80, 90, 860, 420, { ...TI, size: 128, weight: 650, color: '@bg', animIn: anim('subir') })] }),
  ...([['Muele', '15 g', 'Como sal gruesa', 'coffee', '@bg', '@fg'], ['Calienta', '93 °C', 'Justo antes de hervir', 'thermometer', '@a2', '@bg'], ['Vierte', '3 min', '250 ml, en círculos', 'timer', '@a3', '@fg']] as const).map(([a, n, c, i, bg, fg], k) => mkScene({ name: a, dur: sec(3), bg, transition: tr(k ? 'deslizar' : 'iris'), layers: [mkIcon(i, { x: 80, y: 84, w: 150, h: 150, color: fg, animIn: anim('zoom', 0.4) }), T(a, 270, 84, 730, 150, { ...TI, size: 104, weight: 600, color: fg, valign: 'middle' }), T(n, 80, 380, 940, 340, { ...TI, size: 300, weight: 700, color: fg, ...at(0.3), animIn: anim('subir', 0.5) }), T(c, 86, 830, 900, 120, { size: 64, weight: 500, color: fg, ...at(0.7), animIn: anim('fundido', 0.4) })] }))] });

export const EXAMPLES: { id: string; name: string; what: string; view: 'presentaciones' | 'rapido' | 'avanzado'; make(): Project }[] = [
  { id: 'presion', name: 'Salir de la presión', what: 'Ponencia con pizarra animada y notas', view: 'presentaciones', make: talk },
  { id: 'jornada', name: 'Resumen de la jornada', what: 'Vídeo vertical para redes', view: 'avanzado', make: recap },
  { id: 'cafe', name: 'Café de filtro en tres pasos', what: 'Tutorial corto en cuadrado', view: 'rapido', make: cafe },
];
