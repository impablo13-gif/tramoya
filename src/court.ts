// Pista de fútbol sala en metros (Regla 1): 40×20, líneas de 8 cm, círculo central r=3,
// áreas con cuartos de círculo r=6 desde los postes unidos por 3,16 m, puntos a 6 y 10 m, portería 3×2.
import type { CourtLayer } from './model.ts';
const LOOK = { parquet: ['#D9A866', '#FFFFFF', '#B98545'], azul: ['#1F6FB2', '#FFFFFF', '#1A5C94'], verde: ['#2F8F5B', '#FFFFFF', '#26774B'], limpia: ['#FFFFFF', '#22343D', '#E9EEEC'] } as const;
export function drawCourt(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, l: CourtLayer, w: number, h: number) {
  const { L, W } = l, m = 2, lenM = (l.half ? L / 2 : L) + (l.half ? m : 2 * m), widM = W + 2 * m;
  const [bw, bh] = l.vertical ? [widM, lenM] : [lenM, widM], k = Math.min(w / bw, h / bh), [floor, line, out] = LOOK[l.look];
  c.save();
  c.translate((w - bw * k) / 2, (h - bh * k) / 2); c.scale(k, k);
  if (l.vertical) { c.translate(0, lenM); c.rotate(-Math.PI / 2); }
  c.beginPath(); c.rect(0, 0, lenM, widM); c.clip();
  c.fillStyle = out; c.fillRect(0, 0, lenM, widM); c.translate(m, m);
  c.fillStyle = floor; c.fillRect(0, 0, L, W);
  if (l.look === 'parquet') { // lamas: vectores deterministas, sin textura externa
    for (let i = 0; i * 0.5 < W; i++) for (let j = -1; j * 4 < L; j++) { const x = j * 4 + ((i * 1.7) % 4), v = (Math.sin(i * 12.9 + j * 78.2) + 1) / 2; c.fillStyle = `rgba(90,50,10,${0.03 + v * 0.1})`; c.fillRect(Math.max(0, x), i * 0.5, 3.96, 0.47); }
  }
  c.strokeStyle = line; c.fillStyle = line; c.lineWidth = Math.max(0.08, 1.4 / k); c.lineJoin = 'round';
  const dot = (x: number, y: number, r = 0.12) => { c.beginPath(); c.arc(x, y, Math.max(r, 2 / k), 0, 7); c.fill(); };
  c.strokeRect(0, 0, L, W);
  c.beginPath(); c.moveTo(L / 2, 0); c.lineTo(L / 2, W); c.stroke(); c.beginPath(); c.arc(L / 2, W / 2, 3, 0, 7); c.stroke(); dot(L / 2, W / 2);
  for (const s of [0, 1]) {
    c.save(); if (s) { c.translate(L, W); c.rotate(Math.PI); }
    // Centro de los arcos: cara exterior de cada poste (portería de 3 m entre postes + 8 cm por poste)
    const p1 = W / 2 - 1.58, p2 = W / 2 + 1.58;
    c.beginPath(); c.arc(0, p1, 6, -Math.PI / 2, 0); c.lineTo(6, p2); c.arc(0, p2, 6, 0, Math.PI / 2); c.stroke();
    dot(6, W / 2); dot(10, W / 2);
    c.beginPath(); c.arc(0, 0, 0.25, 0, Math.PI / 2); c.stroke(); c.beginPath(); c.arc(0, W, 0.25, -Math.PI / 2, 0); c.stroke();
    for (const x of [L / 2 - 5, L / 2 - 10]) { c.beginPath(); c.moveTo(x, W - 0.4); c.lineTo(x, W + 0.4); c.stroke(); }
    c.save(); c.lineWidth *= 1.6; c.strokeRect(-1, W / 2 - 1.5, 1, 3); c.restore();
    c.restore();
  }
  c.restore();
}
