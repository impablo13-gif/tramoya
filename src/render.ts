// Renderizador único: lo usan la vista previa, las miniaturas, el presentador y todas las exportaciones.
import { ADJ0, SIZES, activeAt, color, ease, fontOf, kfTime, locate, posterTime, range, srcTime, tpf, valueAt, type Mask, type Adjust, type AnnLayer, type ChartLayer, type Crop, type ImageLayer, type Layer, type Project, type Scene, type TableLayer, type TextLayer, type Theme, type Transition, type VideoLayer } from './model.ts';
import { cssFont } from './fonts.ts'; import { shapePath } from './shapes.ts'; import { drawCourt } from './court.ts'; import icons from './catalog/icons.json';
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export interface Env {
  image(assetId: string): CanvasImageSource | null;
  frame(l: VideoLayer, srcTicks: number): CanvasImageSource | null;
  /** true en exportación: sin ayudas de edición */ clean?: boolean;
  /** último fotograma ya dibujado de la escena anterior */ outgoing?: CanvasImageSource | null;
}
type Node = [string, Record<string, string>];
const iconCache = new Map<string, Path2D>();
export function iconPath(id: string): Path2D {
  let p = iconCache.get(id); if (p) return p; p = new Path2D();
  for (const [tag, a] of ((icons as unknown as Record<string, Node[]>)[id] ?? [])) {
    const n = (k: string) => +(a[k] ?? 0);
    if (tag === 'path') p.addPath(new Path2D(a.d));
    else if (tag === 'circle') { p.moveTo(n('cx') + n('r'), n('cy')); p.arc(n('cx'), n('cy'), n('r'), 0, 2 * Math.PI); }
    else if (tag === 'ellipse') { p.moveTo(n('cx') + n('rx'), n('cy')); p.ellipse(n('cx'), n('cy'), n('rx'), n('ry'), 0, 0, 2 * Math.PI); }
    else if (tag === 'line') { p.moveTo(n('x1'), n('y1')); p.lineTo(n('x2'), n('y2')); }
    else if (tag === 'rect') p.roundRect(n('x'), n('y'), n('width'), n('height'), n('rx') || n('ry'));
    else { const q = a.points.trim().split(/[\s,]+/).map(Number); for (let i = 0; i < q.length; i += 2) i ? p.lineTo(q[i], q[i + 1]) : p.moveTo(q[0], q[1]); if (tag === 'polygon') p.closePath(); }
  }
  iconCache.set(id, p); return p;
}
const alpha = (c: string, a: number) => (/^#[0-9a-f]{6}$/i.test(c) ? c + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0') : c);
const lum = (c: string) => { const n = parseInt(c.slice(1, 7), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
/** Safari no tiene `filter` en Canvas: ahí el color se calcula píxel a píxel. Modificable para probarlo en cualquier navegador. */
export const tech = { filter: typeof CanvasRenderingContext2D === 'undefined' || 'filter' in CanvasRenderingContext2D.prototype };
const neutral = (a: Adjust) => (Object.keys(ADJ0) as (keyof Adjust)[]).every(k => a[k] === ADJ0[k]);
type M3 = number[]; // 3 filas de [r, g, b, constante]
const mul = (b: M3, a: M3): M3 => Array.from({ length: 12 }, (_, i) => { const r = (i >> 2) * 4, c = i % 4; return b[r] * a[c] + b[r + 1] * a[4 + c] + b[r + 2] * a[8 + c] + (c === 3 ? b[r + 3] : 0); });
/** Misma secuencia y coeficientes que las funciones de filtro de CSS. */
export function colorMatrix(a: Adjust): M3 {
  const diag = (k: number, o = 0): M3 => [k, 0, 0, o, 0, k, 0, o, 0, 0, k, o], S = a.saturacion / 100, t = (a.tono * Math.PI) / 180, C = Math.cos(t), N = Math.sin(t), p = 1 - Math.min(1, a.sepia / 100), g = 1 - Math.min(1, a.gris / 100);
  const lumMix = (s: number): M3 => [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0];
  const hue: M3 = [0.213 + C * 0.787 - N * 0.213, 0.715 - C * 0.715 - N * 0.715, 0.072 - C * 0.072 + N * 0.928, 0, 0.213 - C * 0.213 + N * 0.143, 0.715 + C * 0.285 + N * 0.14, 0.072 - C * 0.072 - N * 0.283, 0, 0.213 - C * 0.213 - N * 0.787, 0.715 - C * 0.715 + N * 0.715, 0.072 + C * 0.928 + N * 0.072, 0];
  const sepia: M3 = [0.393 + 0.607 * p, 0.769 - 0.769 * p, 0.189 - 0.189 * p, 0, 0.349 - 0.349 * p, 0.686 + 0.314 * p, 0.168 - 0.168 * p, 0, 0.272 - 0.272 * p, 0.534 - 0.534 * p, 0.131 + 0.869 * p, 0];
  return [diag(a.contraste / 100, 127.5 * (1 - a.contraste / 100)), lumMix(S), hue, sepia, lumMix(g)].reduce((m, x) => mul(x, m), diag(a.brillo / 100));
}
function adjust(src: OffscreenCanvas, a: Adjust, blur: number): OffscreenCanvas {
  const c = src.getContext('2d')!, w = src.width, h = src.height;
  if (blur > 0.5) { // desenfoque: reducir y volver a ampliar en dos pasos
    const k = Math.max(1, blur * 1.6), s = scratch(w / k, h / k), m = scratch((w / k) * 2, (h / k) * 2); for (const [o, i] of [[s, src], [m, s]] as const) { const q = o.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(i, 0, 0, o.width, o.height); } c.clearRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; c.drawImage(m, 0, 0, w, h);
  }
  if (neutral({ ...a, desenfoque: 0 })) return src;
  const im = c.getImageData(0, 0, w, h), d = im.data, [a0, a1, a2, a3, b0, b1, b2, b3, c0, c1, c2, c3] = colorMatrix(a);
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; d[i] = a0 * r + a1 * g + a2 * b + a3; d[i + 1] = b0 * r + b1 * g + b2 * b + b3; d[i + 2] = c0 * r + c1 * g + c2 * b + c3; }
  c.putImageData(im, 0, 0); return src;
}
const adjFilter = (a: Adjust, k: number) => (a === ADJ0 || neutral(a) ? 'none' : `brightness(${a.brillo}%) contrast(${a.contraste}%) saturate(${a.saturacion}%) hue-rotate(${a.tono}deg) sepia(${a.sepia}%) grayscale(${a.gris}%)${a.desenfoque ? ` blur(${a.desenfoque * k}px)` : ''}`);

// ───── texto ─────
export interface Line { runs: { s: string; b: boolean; a: boolean; x: number; w: number }[]; w: number; y: number }
/** Marcas en línea: **negrita** y ==acento==. "- " al principio de línea crea una viñeta. */
export function layoutText(c: Ctx, l: TextLayer, th: Theme, w: number, h: number): { size: number; lines: Line[]; height: number } {
  const fam = fontOf(l.font, th), at = (size: number) => {
    c.letterSpacing = `${l.tracking * size}px`;
    const font = (b: boolean) => { c.font = cssFont(fam, size, b ? Math.min(900, Math.max(700, l.weight + 200)) : l.weight, l.italic); };
    const lines: Line[] = []; let b = false, a = false, maxW = 0;
    for (const raw of l.text.split('\n')) {
      const bullet = /^- /.test(raw), ind = bullet ? size * 0.9 : 0; let cur: Line = { runs: [], w: ind, y: 0 };
      if (bullet) { font(false); cur.runs.push({ s: '•', b: false, a: true, x: size * 0.15, w: 0 }); }
      const flush = () => { lines.push(cur); maxW = Math.max(maxW, cur.w); cur = { runs: [], w: ind, y: 0 }; };
      for (const tk of (bullet ? raw.slice(2) : raw).split(/(\*\*|==|\s+)/)) {
        if (tk === '**') { b = !b; continue; } if (tk === '==') { a = !a; continue; } if (!tk) continue;
        font(b); const tw = c.measureText(tk).width, sp = /^\s+$/.test(tk);
        if (!sp && cur.w + tw > w + 0.5 && cur.w > ind) flush();
        if (sp && cur.w === ind) continue;
        cur.runs.push({ s: tk, b, a, x: cur.w, w: tw }); cur.w += tw;
      }
      flush();
    }
    lines.forEach((ln, i) => { ln.y = i * size * l.lh; const last = ln.runs[ln.runs.length - 1]; if (last && /^\s+$/.test(last.s)) { ln.w -= last.w; ln.runs.pop(); } });
    return { size, lines, height: lines.length * size * l.lh, maxW };
  };
  let r = at(l.size);
  if (l.fit) for (let s = l.size; s > l.size * 0.3 && (r.height > h + 1 || r.maxW > w + 1); ) { s *= 0.94; r = at(s); }
  return r;
}
function drawText(c: Ctx, l: TextLayer, th: Theme, w: number, h: number, inP: number) {
  const { size, lines, height } = layoutText(c, l, th, w, h), fam = fontOf(l.font, th), col = color(l.color, th), fxc = color(l.fxColor, th);
  const y0 = l.valign === 'middle' ? (h - height) / 2 : l.valign === 'bottom' ? h - height : 0;
  const words = lines.reduce((n, ln) => n + ln.runs.filter(r => r.s.trim()).length, 0), chars = lines.reduce((n, ln) => n + ln.runs.reduce((m, r) => m + r.s.length, 0), 0);
  let wi = 0, ci = 0; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (const ln of lines) {
    const x0 = l.align === 'center' ? (w - ln.w) / 2 : l.align === 'right' ? w - ln.w : 0, y = y0 + ln.y + (size * l.lh) / 2;
    if (l.fx === 'etiqueta' && ln.w && inP > 0) { c.fillStyle = fxc; c.fillRect(x0 - size * 0.25, y - (size * l.lh) / 2, ln.w + size * 0.5, size * l.lh + 0.5); }
    if (l.fx === 'subrayado' && ln.w) { c.fillStyle = fxc; c.fillRect(x0, y + size * 0.28, ln.w * Math.min(1, inP), size * 0.16); }
    for (const r of ln.runs) {
      let s = r.s, dy = 0, op = 1;
      if (l.animIn.kind === 'palabras' && s.trim()) { const p = Math.max(0, Math.min(1, inP * (words + 2) - wi++)); op = p; dy = (1 - p) * size * 0.4; }
      if (l.animIn.kind === 'maquina') { s = s.slice(0, Math.max(0, Math.round(inP * chars) - ci)); ci += r.s.length; }
      if (!s || !op) continue;
      c.save(); c.globalAlpha *= op; c.letterSpacing = `${l.tracking * size}px`; c.font = cssFont(fam, size, r.b ? Math.min(900, Math.max(700, l.weight + 200)) : l.weight, l.italic);
      const x = x0 + r.x, yy = y + dy + size * 0.04, k = size / 100; c.fillStyle = r.a ? fxc : col;
      if (l.fx === 'sombra') { c.shadowColor = 'rgba(0,0,0,.45)'; const m = c.getTransform().a; c.shadowBlur = 14 * k * m; c.shadowOffsetY = 6 * k * m; }
      if (l.fx === 'neon') { const m = c.getTransform().a; c.shadowColor = fxc; c.shadowBlur = 40 * k * m; c.fillText(s, x, yy); c.shadowBlur = 14 * k * m; }
      if (l.fx === 'relieve') { const f = c.fillStyle; c.fillStyle = fxc; for (let i = 8; i > 0; i--) c.fillText(s, x + i * k, yy + i * k); c.fillStyle = f; }
      if (l.fx === 'contorno') { c.strokeStyle = fxc; c.lineWidth = 12 * k; c.strokeText(s, x, yy); }
      if (l.fx === 'degradado') { const g = c.createLinearGradient(0, y0, w * 0.6, y0 + height); g.addColorStop(0, col); g.addColorStop(1, fxc); c.fillStyle = g; }
      if (l.fx === 'hueco') { c.strokeStyle = col; c.lineWidth = 3 * k; c.strokeText(s, x, yy); } else c.fillText(s, x, yy);
      c.restore();
    }
  }
}
// ───── medios ─────
const dims = (s: CanvasImageSource): [number, number] => { const o = s as HTMLVideoElement & HTMLImageElement; return [o.videoWidth || o.naturalWidth || (o.width as number), o.videoHeight || o.naturalHeight || (o.height as number)]; };
/** Rectángulo de origen (0..1) y destino (px de la capa) de un medio con recorte y ajuste. */
export function fitRects(crop: Crop, fit: 'cover' | 'contain', sw: number, sh: number, w: number, h: number) {
  let s = { ...crop }, d = { x: 0, y: 0, w, h }; const ar = (s.w * sw) / (s.h * sh), br = w / h;
  if (fit === 'cover') { if (ar > br) { const n = (s.w * br) / ar; s.x += (s.w - n) / 2; s.w = n; } else { const n = (s.h * ar) / br; s.y += (s.h - n) / 2; s.h = n; } }
  else if (ar > br) { d.h = w / ar; d.y = (h - d.h) / 2; } else { d.w = h * ar; d.x = (w - d.w) / 2; }
  return { s, d };
}
function drawMedia(c: Ctx, l: ImageLayer | VideoLayer, src: CanvasImageSource | null, w: number, h: number, env: Env, th: Theme, sm: number) {
  c.save(); if (l.radius) { c.beginPath(); c.roundRect(0, 0, w, h, Math.min(l.radius, w / 2, h / 2)); c.clip(); }
  const [sw, sh] = src ? dims(src) : [0, 0];
  if (src && sw && sh) { const { s, d } = fitRects(l.crop, l.fit, sw, sh, w, h); const put = (o: Ctx, x: number, y: number) => o.drawImage(src, s.x * sw, s.y * sh, s.w * sw, s.h * sh, x, y, d.w, d.h);
    if (tech.filter) { c.filter = adjFilter(l.adj, sm); put(c, d.x, d.y); c.filter = 'none'; } else if (neutral(l.adj)) put(c, d.x, d.y); else { const o = scratch(d.w * sm, d.h * sm), q = o.getContext('2d', { willReadFrequently: true })!; q.scale(sm, sm); put(q, 0, 0); c.drawImage(adjust(o, l.adj, l.adj.desenfoque * sm), d.x, d.y, d.w, d.h); } }
  else {
    c.fillStyle = alpha(color('@fg', th), 0.14); c.fillRect(0, 0, w, h);
    const full = w * h > 1.5e6, r = Math.min(w, h) * (full ? 0.08 : 0.13); c.translate(w / 2, h * (full ? 0.24 : 0.5)); c.fillStyle = color('@a1', th); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
    c.fillStyle = color('@bg', th); if (l.type === 'video') { c.beginPath(); c.moveTo(-r * 0.3, -r * 0.45); c.lineTo(r * 0.5, 0); c.lineTo(-r * 0.3, r * 0.45); c.fill(); } else { c.beginPath(); c.moveTo(-r * 0.55, r * 0.4); c.lineTo(-r * 0.1, -r * 0.35); c.lineTo(r * 0.15, r * 0.05); c.lineTo(r * 0.3, -r * 0.15); c.lineTo(r * 0.55, r * 0.4); c.fill(); }
    if (!env.clean && w > 420) { c.fillStyle = color('@fg', th); c.font = cssFont(th.cuerpo, 26, 500, false); c.textAlign = 'center'; c.fillText(l.assetId ? 'Archivo no disponible: vuelve a vincularlo en Medios' : l.type === 'video' ? 'Pon aquí tu vídeo' : 'Pon aquí tu imagen', 0, r + 44); }
  }
  c.restore();
}
// ───── datos ─────
function drawChart(c: Ctx, l: ChartLayer, th: Theme, w: number, h: number, p: number) {
  const n = l.data.length; if (!n) return; const max = Math.max(1e-9, ...l.data.map(d => d.value)), tx = color(l.text, th), col = color(l.color, th), fs = Math.min(h * 0.07, (w / n) * 0.22, 40), fam = fontOf(l.font, th);
  const f = (v: number) => v.toLocaleString('es-ES', { maximumFractionDigits: 1 }); c.font = cssFont(fam, fs, 600, false); c.textAlign = 'center'; c.textBaseline = 'middle';
  if (l.chart === 'anillo') {
    const tot = l.data.reduce((a, d) => a + Math.max(0, d.value), 0) || 1, r = Math.min(h, w * 0.55) / 2; let a = -Math.PI / 2; const cs = [col, color('@a2', th), color('@a3', th), tx];
    l.data.forEach((d, i) => { const b = a + (Math.max(0, d.value) / tot) * 2 * Math.PI * p, k = i % 4, op = 1 - Math.floor(i / 4) * 0.4; c.globalAlpha *= op; c.strokeStyle = cs[k]; c.lineWidth = r * 0.36; c.beginPath(); c.arc(r, h / 2, r * 0.8, a, b); c.stroke(); a = b; const y = h / 2 + (i - (n - 1) / 2) * fs * 1.8; c.fillStyle = cs[k]; c.fillRect(r * 2 + 40, y - fs * 0.35, fs * 0.7, fs * 0.7); c.globalAlpha /= op; c.fillStyle = tx; c.textAlign = 'left'; c.fillText(`${d.label}  ${f(d.value)}`, r * 2 + 40 + fs * 1.1, y); });
    return;
  }
  const bh = h - fs * 3.4, X = (i: number) => (w / n) * (i + 0.5), Y = (v: number) => fs * 1.7 + bh * (1 - (Math.max(0, v) / max) * p);
  c.strokeStyle = alpha(tx, 0.3); c.lineWidth = 2; c.beginPath(); c.moveTo(0, fs * 1.7 + bh); c.lineTo(w, fs * 1.7 + bh); c.stroke();
  if (l.chart === 'lineas') { c.strokeStyle = col; c.lineWidth = Math.max(4, h * 0.012); c.lineJoin = 'round'; c.beginPath(); l.data.forEach((d, i) => (i ? c.lineTo(X(i), Y(d.value)) : c.moveTo(X(i), Y(d.value)))); c.stroke(); }
  l.data.forEach((d, i) => { c.fillStyle = col; if (l.chart === 'barras') { const bw = (w / n) * 0.62; c.beginPath(); c.roundRect(X(i) - bw / 2, Y(d.value), bw, fs * 1.7 + bh - Y(d.value), [Math.min(10, bw / 6), Math.min(10, bw / 6), 0, 0]); c.fill(); } else { c.beginPath(); c.arc(X(i), Y(d.value), h * 0.02, 0, 7); c.fill(); } c.fillStyle = tx; c.fillText(f(d.value), X(i), Y(d.value) - fs * 0.9); c.fillText(d.label, X(i), h - fs * 0.7, (w / n) * 0.95); });
}
function drawTable(c: Ctx, l: TableLayer, th: Theme, w: number, h: number) {
  const nr = l.rows.length, nc = Math.max(1, ...l.rows.map(r => r.length)), rh = h / Math.max(1, nr), cw = w / nc, tx = color(l.text, th), col = color(l.color, th), s = Math.min(l.size, rh * 0.62); c.textBaseline = 'middle';
  l.rows.forEach((r, i) => { if (!i) { c.fillStyle = col; c.fillRect(0, 0, w, rh); } else { c.fillStyle = alpha(tx, 0.22); c.fillRect(0, (i + 1) * rh - 1, w, 2); } r.forEach((v, j) => { c.fillStyle = i ? tx : lum(col) > 0.6 ? '#14202A' : '#FFFFFF'; c.font = cssFont(fontOf(l.font, th), s, i ? 500 : 700, false); c.fillText(v, j * cw + s * 0.6, (i + 0.52) * rh, cw - s); }); });
}
// ───── telestración ─────
type Pt = [number, number]; type MapFn = (u: number, v: number) => Pt;
/** Del espacio de la anotación (0..1 del lienzo, o del fotograma del clip) a píxeles del lienzo. */
export function annMap(p: Project, s: Scene, l: AnnLayer, t: number): { map: MapFn; inv: MapFn; k: number } {
  const [W, H] = SIZES[p.aspect], tl = kfTime(s, l, t), ox = valueAt(l, 'x', tl), oy = valueAt(l, 'y', tl), c = l.anchor ? s.layers.find(x => x.id === l.anchor) : null;
  if (c?.type !== 'video') return { map: (u, v) => [(u + ox) * W, (v + oy) * H], inv: (x, y) => [x / W - ox, y / H - oy], k: 1 };
  const g = geom(c, t - c.start), a = p.assets[c.assetId], { s: r, d } = fitRects(c.crop, c.fit, a?.w || 16, a?.h || 9, g.w, g.h), cs = Math.cos(g.rot), sn = Math.sin(g.rot), cx = g.x + g.w / 2, cy = g.y + g.h / 2;
  return {
    map: (u, v) => { const x = d.x + ((u + ox - r.x) / r.w) * d.w - g.w / 2, y = d.y + ((v + oy - r.y) / r.h) * d.h - g.h / 2; return [cx + x * cs - y * sn, cy + x * sn + y * cs]; },
    inv: (X, Y) => { const dx = X - cx, dy = Y - cy, x = dx * cs + dy * sn + g.w / 2, y = -dx * sn + dy * cs + g.h / 2; return [((x - d.x) / d.w) * r.w + r.x - ox, ((y - d.y) / d.h) * r.h + r.y - oy]; },
    k: d.w / r.w / W,
  };
}
export const geom = (l: Layer, tl: number) => ({ x: valueAt(l, 'x', tl), y: valueAt(l, 'y', tl), w: valueAt(l, 'w', tl), h: valueAt(l, 'h', tl), rot: (valueAt(l, 'rot', tl) * Math.PI) / 180 });
const curvePts = (a: Pt, m: Pt, b: Pt, n = 40): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, c = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2]; return [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]]; });
function partial(ps: Pt[], p: number): Pt[] {
  if (p >= 1 || ps.length < 2) return ps; let tot = 0; for (let i = 1; i < ps.length; i++) tot += Math.hypot(ps[i][0] - ps[i - 1][0], ps[i][1] - ps[i - 1][1]);
  let left = tot * p; const out = [ps[0]]; for (let i = 1; i < ps.length; i++) { const d = Math.hypot(ps[i][0] - ps[i - 1][0], ps[i][1] - ps[i - 1][1]); if (d >= left) { const k = d ? left / d : 0; out.push([ps[i - 1][0] + (ps[i][0] - ps[i - 1][0]) * k, ps[i - 1][1] + (ps[i][1] - ps[i - 1][1]) * k]); break; } out.push(ps[i]); left -= d; } return out;
}
function wavy(ps: Pt[], amp: number, wl: number): Pt[] {
  const out: Pt[] = []; let s = 0, tot = 0; for (let i = 1; i < ps.length; i++) tot += Math.hypot(ps[i][0] - ps[i - 1][0], ps[i][1] - ps[i - 1][1]);
  for (let i = 1; i < ps.length; i++) { const [a, b] = [ps[i - 1], ps[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / (d || 1), ny = (b[0] - a[0]) / (d || 1), n = Math.max(1, Math.ceil(d / 4)); for (let j = 0; j < n; j++) { const q = (j / n) * d, e = Math.min(1, (s + q) / wl, (tot - s - q) / (wl * 1.3)), o = Math.sin(((s + q) / wl) * 2 * Math.PI) * amp * Math.max(0, e); out.push([a[0] + ((b[0] - a[0]) * j) / n + nx * o, a[1] + ((b[1] - a[1]) * j) / n + ny * o]); } s += d; } out.push(ps[ps.length - 1]); return out;
}
const trace = (c: Ctx, ps: Pt[]) => { c.beginPath(); ps.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
export function drawAnn(c: Ctx, p: Project, s: Scene, l: AnnLayer, t: number, prog: number) {
  const { map, k } = annMap(p, s, l, t), P = l.pts.map(([u, v]) => map(u, v)), th = p.theme, col = color(l.color, th), lw = l.width * k, [W, H] = SIZES[p.aspect];
  if (!P.length) return; const a = P[0], b = P[P.length - 1], g = l.draw ? 1 - (1 - prog) ** 3 : 1, dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw;
  const halo = (f: () => void) => { c.save(); const m = c.getTransform().a; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = lw * 0.9 * m; c.shadowOffsetY = lw * 0.25 * m; f(); c.restore(); };
  const label = (txt: string, x: number, y: number, size: number, box = true) => { if (!txt) return; c.save(); c.font = cssFont(th.cuerpo, size, 700, false); c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(txt).width; if (box) { c.fillStyle = col; c.beginPath(); c.roundRect(x - w / 2 - size * 0.5, y - size * 0.75, w + size, size * 1.5, size * 0.25); c.fill(); } c.fillStyle = lum(col) > 0.55 ? '#14202A' : '#FFFFFF'; c.fillText(txt, x, y + size * 0.05); c.restore(); };
  switch (l.tool) {
    case 'lapiz': halo(() => { const q = partial(P, g); if (q.length === 1) { c.beginPath(); c.arc(a[0], a[1], lw / 2, 0, 7); c.fill(); } else { trace(c, q); c.stroke(); } }); break;
    case 'flecha': case 'curva': case 'pase': case 'conduccion': case 'movimiento': case 'linea': case 'discontinua': {
      const line = P.length > 2 ? curvePts(a, P[1], b) : [a, b] as Pt[], q = partial(line, g), e = q[q.length - 1], pr = q[Math.max(0, q.length - 4)], ang = Math.atan2(e[1] - pr[1], e[0] - pr[0]), head = l.tool !== 'linea' && l.tool !== 'discontinua', hs = Math.min(lw * 3.4, dist * 0.5), tip: Pt = [e[0] - Math.cos(ang) * hs * 0.7, e[1] - Math.sin(ang) * hs * 0.7];
      halo(() => { const body = head ? [...q.slice(0, -1).filter(z => Math.hypot(z[0] - e[0], z[1] - e[1]) > hs * 0.7), tip] : q; if (l.tool === 'pase' || l.tool === 'discontinua') c.setLineDash([lw * 2.2, lw * 2]); trace(c, l.tool === 'conduccion' && body.length > 1 ? wavy(body, lw * 1.1, lw * 5) : body); c.stroke(); c.setLineDash([]); if (head) { c.beginPath(); c.moveTo(e[0], e[1]); for (const d of [2.6, -2.6]) c.lineTo(e[0] + Math.cos(ang + d) * hs, e[1] + Math.sin(ang + d) * hs); c.closePath(); c.fill(); } }); break; }
    case 'zona': case 'rect': case 'circulo': {
      const path = () => { if (l.tool === 'zona') { trace(c, P); c.closePath(); } else if (l.tool === 'rect') trace(c, [a, map(l.pts[1][0], l.pts[0][1]), b, map(l.pts[0][0], l.pts[1][1]), a]); else { c.beginPath(); c.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, 7); } };
      c.save(); c.globalAlpha *= l.fillOpacity * g; path(); c.fill(); c.restore(); c.save(); c.globalAlpha *= g; halo(() => { path(); c.stroke(); }); c.restore(); label(l.text, P.reduce((q, z) => q + z[0], 0) / P.length, P.reduce((q, z) => q + z[1], 0) / P.length, lw * 3.2, false); break; }
    case 'aro': { const r = Math.max(lw, dist) * (0.6 + 0.4 * g); c.save(); c.globalAlpha *= l.fillOpacity; c.beginPath(); c.ellipse(a[0], a[1], r, r * 0.38, 0, 0, 7); c.fill(); c.restore(); halo(() => { c.beginPath(); c.ellipse(a[0], a[1], r, r * 0.38, 0, 0, 7 * g); c.stroke(); }); label(l.text, a[0], a[1] + r * 0.38 + lw * 3.4, lw * 2.6); break; }
    case 'cono': { const an = Math.atan2(b[1] - a[1], b[0] - a[0]), gr = c.createRadialGradient(a[0], a[1], 0, a[0], a[1], Math.max(1, dist * g)); gr.addColorStop(0, alpha(col, Math.min(1, l.fillOpacity * 2.6))); gr.addColorStop(1, alpha(col, 0.04)); c.fillStyle = gr; c.beginPath(); c.moveTo(a[0], a[1]); c.arc(a[0], a[1], dist * g, an - 0.42, an + 0.42); c.closePath(); c.fill(); break; }
    case 'etiqueta': c.save(); c.globalAlpha *= g; label(l.text || 'Etiqueta', a[0], a[1], lw * 3.6); c.restore(); break;
    case 'ficha': case 'rival': case 'portero': { // ficha cenital: hombros + cabeza orientada hacia el segundo punto
      const r = lw * 3, an = Math.atan2(b[1] - a[1], b[0] - a[0]), ink = lum(col) > 0.55 ? '#14202A' : '#FFFFFF'; c.save(); c.globalAlpha *= g; c.translate(a[0], a[1]); halo(() => { c.save(); c.rotate(dist > 1 ? an : 0); c.beginPath(); c.moveTo(r * 1.5, 0); c.lineTo(r * 0.82, r * 0.62); c.lineTo(r * 0.82, -r * 0.62); c.closePath(); c.fill(); c.restore(); c.beginPath(); if (l.tool === 'rival') { c.moveTo(0, -r * 1.08); c.lineTo(r * 1.08, 0); c.lineTo(0, r * 1.08); c.lineTo(-r * 1.08, 0); c.closePath(); } else if (l.tool === 'portero') c.roundRect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8, r * 0.3); else c.arc(0, 0, r, 0, 7); c.fill(); }); c.strokeStyle = ink; c.lineWidth = r * 0.1; c.stroke(); c.fillStyle = ink; c.font = cssFont(th.cuerpo, r * 1.05, 800, false); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(l.text, 0, r * 0.06, r * 1.6); c.restore(); break; }
    case 'balon': { const r = lw * 1.3; c.save(); c.globalAlpha *= g; halo(() => { c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(a[0], a[1], r, 0, 7); c.fill(); }); c.translate(a[0], a[1]); c.fillStyle = '#14202A'; c.beginPath(); for (let i = 0; i < 5; i++) { const q = -Math.PI / 2 + i * 1.2566; c.lineTo(Math.cos(q) * r * 0.42, Math.sin(q) * r * 0.42); } c.fill(); c.strokeStyle = '#14202A'; c.lineWidth = r * 0.12; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); c.restore(); break; }
    case 'foco': { const r = Math.max(20, dist); c.save(); c.globalAlpha *= g; const gr = c.createRadialGradient(a[0], a[1], r * 0.82, a[0], a[1], r); gr.addColorStop(0, 'rgba(8,16,20,0)'); gr.addColorStop(1, 'rgba(8,16,20,.68)'); c.fillStyle = gr; c.fillRect(-W, -H, W * 3, H * 3); c.lineWidth = lw * 0.5; c.beginPath(); c.arc(a[0], a[1], r * 0.88, 0, 7); c.stroke(); c.restore(); break; }
    case 'lupa': { const r = Math.max(30, dist), m = c.getTransform().a; c.save(); c.globalAlpha *= g; c.beginPath(); c.arc(a[0], a[1], r, 0, 7); c.save(); c.clip(); const z = 2, q = r / z; c.drawImage(c.canvas as CanvasImageSource, (a[0] - q) * m, (a[1] - q) * m, 2 * q * m, 2 * q * m, a[0] - r, a[1] - r, 2 * r, 2 * r); c.restore(); halo(() => c.stroke()); c.restore(); break; }
  }
}
// ───── máscaras ─────
function maskPath(m: Mask, w: number, h: number): Path2D {
  const p = new Path2D(), mw = Math.max(1, m.w * w), mh = Math.max(1, m.h * h); if (m.invert) p.rect(-w, -h, w * 3, h * 3); p.addPath(shapePath(m.shape, mw, mh), new DOMMatrix([1, 0, 0, 1, m.x * w - mw / 2, m.y * h - mh / 2])); return p;
}
/** Dibuja `f` recortado por la máscara. El borde suave sale de una sombra, que funciona igual en todos los navegadores. */
function masked(c: Ctx, m: Mask, w: number, h: number, sm: number, f: (o: Ctx) => void) {
  if (m.feather < 0.5) { c.save(); c.clip(maskPath(m, w, h), 'evenodd'); f(c); c.restore(); return; }
  const o = scratch(w * sm, h * sm), q = o.getContext('2d')!, a = scratch(w * sm, h * sm), k = a.getContext('2d')!, off = (w * sm + h * sm) * 4; q.scale(sm, sm); f(q);
  k.scale(sm, sm); k.shadowColor = '#000'; k.shadowBlur = m.feather * sm; k.shadowOffsetX = off; k.translate(-off / sm, 0); k.fill(maskPath(m, w, h), 'evenodd');
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.filter = 'none'; q.globalCompositeOperation = 'destination-in'; q.drawImage(a, 0, 0); c.drawImage(o, 0, 0, w, h);
}
// ───── composición ─────
/** `still`: láminas, miniaturas y PDF. Animaciones ya terminadas. El contexto debe estar escalado de forma uniforme. */
export function renderScene(c: Ctx, p: Project, s: Scene, t: number, env: Env, still = false) {
  const [W, H] = SIZES[p.aspect], th = p.theme, sm = c.getTransform().a;
  c.save(); c.globalAlpha = 1; c.fillStyle = color(s.bg, th); c.fillRect(0, 0, W, H);
  for (const l of s.layers) {
    if (l.type === 'audio' || !activeAt(s, l, t)) continue;
    const tl = kfTime(s, l, t), r = range(s, l), kin = l.animIn.kind, ip = still || kin === 'ninguna' ? 1 : Math.min(1, Math.max(0, (t - r.start) / Math.max(1, l.animIn.dur))), op = still || l.animOut.kind === 'ninguna' ? 1 : Math.min(1, Math.max(0, (r.end - t) / Math.max(1, l.animOut.dur)));
    const e = 1 - (1 - ip) ** 3, eo = 1 - (1 - op) ** 3, tx = kin === 'palabras' || kin === 'maquina';
    c.save(); c.globalAlpha = valueAt(l, 'opacity', tl) * (tx ? 1 : e) * eo;
    if (l.type === 'ann') { drawAnn(c, p, s, l, t, still ? 1 : Math.min(1, Math.max(0, (t - r.start) / 60000))); c.restore(); continue; }
    const g = geom(l, tl), off = (k: string, q: number, inn: number) => { if (k === 'subir') c.translate(0, (1 - q) * 90); else if (k === 'deslizar') c.translate((1 - q) * -160 * inn, 0); };
    off(kin, e, 1); off(l.animOut.kind, eo, -1);
    c.translate(g.x + g.w / 2, g.y + g.h / 2); if (g.rot) c.rotate(g.rot);
    const z = (kin === 'zoom' ? 0.7 + 0.3 * e : 1) * (l.animOut.kind === 'zoom' ? 0.7 + 0.3 * eo : 1); if (z !== 1) c.scale(z, z); c.translate(-g.w / 2, -g.h / 2);
    const body = (c: Ctx) => { switch (l.type) {
      case 'text': drawText(c, l, th, g.w, g.h, tx ? ip : 1); break;
      case 'shape': { const q = shapePath(l.shape, g.w, g.h, l.radius); if (l.fill) { if (l.fill2) { const gr = c.createLinearGradient(0, 0, g.w, g.h); gr.addColorStop(0, color(l.fill, th)); gr.addColorStop(1, color(l.fill2, th)); c.fillStyle = gr; } else c.fillStyle = color(l.fill, th); c.fill(q, 'evenodd'); } if (l.strokeW && l.stroke) { c.strokeStyle = color(l.stroke, th); c.lineWidth = l.strokeW; c.stroke(q); } break; }
      case 'icon': { const k = Math.min(g.w, g.h) / 24; c.translate((g.w - 24 * k) / 2, (g.h - 24 * k) / 2); c.scale(k, k); c.strokeStyle = color(l.color, th); c.lineWidth = l.strokeW; c.lineCap = c.lineJoin = 'round'; c.stroke(iconPath(l.icon)); break; }
      case 'image': drawMedia(c, l, l.assetId ? env.image(l.assetId) : null, g.w, g.h, env, th, sm); break;
      case 'video': drawMedia(c, l, l.assetId ? env.frame(l, srcTime(l, t)) : null, g.w, g.h, env, th, sm); break;
      case 'court': drawCourt(c, l, g.w, g.h); break;
      case 'chart': drawChart(c, l, th, g.w, g.h, e); break;
      case 'table': drawTable(c, l, th, g.w, g.h); break;
    } };
    if (l.mask) masked(c, l.mask, g.w, g.h, sm, body); else body(c);
    c.restore();
  }
  const cap = s.captions.find(q => t >= q.start && t < q.start + q.dur);
  if (cap) { const w = W * 0.8, size = Math.min(W, H) * 0.045; const l = { ...CAP, text: cap.text, size, w, h: size * 4 }; c.save(); c.translate((W - w) / 2, H * 0.94 - size * 4); drawText(c, l, { ...th }, w, size * 4, 1); c.restore(); }
  c.restore();
}
const CAP = { type: 'text', font: '@cuerpo', weight: 650, italic: false, color: '#FFFFFF', align: 'center', valign: 'bottom', lh: 1.3, tracking: 0, fit: true, fx: 'etiqueta', fxColor: '#0B1A20', animIn: { kind: 'ninguna', dur: 1 } } as unknown as TextLayer;

const scratch = (W: number, H: number) => new OffscreenCanvas(Math.max(1, Math.round(W)), Math.max(1, Math.round(H)));
/** Tiempo global con transiciones. La saliente queda congelada en su último fotograma: la duración total no cambia. */
export function renderAt(c: Ctx, p: Project, T: number, env: Env) {
  const loc = locate(p, T); if (!loc) return; const { scene: s, prev, t } = loc, tr = s.transition;
  if (tr.kind === 'corte' || !prev || t >= tr.dur || !tr.dur) return renderScene(c, p, s, t, env);
  const [W, H] = SIZES[p.aspect], m = c.getTransform().a, q = ease('suave', t / tr.dur);
  const mk = (f: (o: Ctx) => void) => { const o = scratch(W * m, H * m), oc = o.getContext('2d')!; oc.scale(m, m); f(oc); return o; };
  const A = env.outgoing ?? mk(o => renderScene(o, p, prev, prev.dur - tpf(p), env)), B = mk(o => renderScene(o, p, s, t, env));
  blend(c, p, tr, q, A, B);
}
/** Mezcla saliente y entrante; también la usa el presentador en directo. */
export function blend(c: Ctx, p: Project, tr: Transition, q: number, A: CanvasImageSource, B: CanvasImageSource) {
  const [W, H] = SIZES[p.aspect];
  const [dx, dy] = { izq: [-1, 0], der: [1, 0], arr: [0, -1], aba: [0, 1] }[tr.dir]; const put = (i: CanvasImageSource, X = 0, Y = 0) => c.drawImage(i, X, Y, W, H);
  c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
  switch (tr.kind) {
    case 'fundido': put(A); c.globalAlpha = q; put(B); break;
    case 'deslizar': put(A); put(B, -dx * W * (1 - q), -dy * H * (1 - q)); break;
    case 'empujar': put(A, dx * W * q, dy * H * q); put(B, -dx * W * (1 - q), -dy * H * (1 - q)); break;
    case 'barrido': put(A); c.beginPath(); c.rect(dx < 0 ? W * (1 - q) : 0, dy < 0 ? H * (1 - q) : 0, dx ? W * q : W, dy ? H * q : H); c.clip(); put(B); break;
    case 'zoom': put(B); c.globalAlpha = 1 - q; { const z = 1 + q * 0.6; c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2, -H / 2); } put(A); break;
    case 'iris': put(A); c.beginPath(); c.arc(W / 2, H / 2, (Math.hypot(W, H) / 2) * q, 0, 7); c.clip(); put(B); break;
  }
  c.restore();
}
export const renderPoster = (c: Ctx, p: Project, s: Scene, env: Env) => renderScene(c, p, s, posterTime(s), env, true);
