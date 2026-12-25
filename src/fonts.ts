import { fontOf, type Project } from './model.ts';
/** nombre → [familia CSS, estilo, ¿cursiva real?]. Todas con licencia SIL OFL 1.1, servidas desde la propia app. */
export const FONTS: Record<string, [string, string, boolean]> = {
  'Bricolage Grotesque': ['"Bricolage Grotesque Variable"', 'con carácter titular', false], Figtree: ['"Figtree Variable"', 'limpia texto', true], Archivo: ['"Archivo Variable"', 'informativa texto', true], Oswald: ['"Oswald Variable"', 'condensada deportiva', false], Anton: ['Anton', 'impacto deportiva titular', false], 'Barlow Condensed': ['"Barlow Condensed"', 'condensada técnica', false],
  Fraunces: ['"Fraunces Variable"', 'serifa expresiva', true], 'Playfair Display': ['"Playfair Display Variable"', 'serifa elegante', true], Lora: ['"Lora Variable"', 'serifa lectura', true], 'Space Grotesk': ['"Space Grotesk Variable"', 'geométrica tecnológica', false], Caveat: ['"Caveat Variable"', 'manuscrita', false], 'JetBrains Mono': ['"JetBrains Mono Variable"', 'monoespaciada código', false],
};
export const cssFont = (name: string, size: number, weight: number, italic: boolean) => `${italic && FONTS[name]?.[2] ? 'italic ' : ''}${weight} ${size}px ${FONTS[name]?.[0] ?? `"${name}"`}, "Segoe UI", sans-serif`;
const done = new Set<string>();
/** Carga las fuentes que usa el proyecto. Devuelve las que no existen (se verán con la de reserva). */
export async function ensureFonts(p: Project): Promise<string[]> {
  const need = new Map<string, string>(), add = (f: string, w: number, i: boolean) => { const n = fontOf(f, p.theme); need.set(cssFont(n, 20, w, i), n); };
  add('@cuerpo', 500, false); add('@cuerpo', 700, false); add('@cuerpo', 800, false);
  for (const s of p.scenes) for (const l of s.layers) if (l.type === 'text') { add(l.font, l.weight, l.italic); add(l.font, Math.min(900, Math.max(700, l.weight + 200)), l.italic); } else if (l.type === 'chart' || l.type === 'table') { add(l.font, 500, false); add(l.font, 600, false); }
  await Promise.all([...need.keys()].filter(k => !done.has(k)).map(async k => { await document.fonts.load(k, 'Aáñ€ő'); done.add(k); }));
  return [...new Set(need.values())].filter(n => !FONTS[n]);
}
