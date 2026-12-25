import { TPS, sec, uid, visibleScenes, type Caption, type Project } from './model.ts';
const stamp = (t: number, sep: string) => { const ms = Math.round((t / TPS) * 1000), p = (n: number, k = 2) => String(n).padStart(k, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`; };
export function allCaptions(p: Project): Caption[] {
  let a = 0; const out: Caption[] = [];
  for (const s of visibleScenes(p)) { for (const c of [...s.captions].sort((x, y) => x.start - y.start)) if (c.start < s.dur) out.push({ ...c, start: a + c.start, dur: Math.min(c.dur, s.dur - c.start) }); a += s.dur; }
  return out;
}
export const toSrt = (p: Project) => allCaptions(p).map((c, i) => `${i + 1}\n${stamp(c.start, ',')} --> ${stamp(c.start + c.dur, ',')}\n${c.text}\n`).join('\n');
export const toVtt = (p: Project) => 'WEBVTT\n\n' + allCaptions(p).map(c => `${stamp(c.start, '.')} --> ${stamp(c.start + c.dur, '.')}\n${c.text}\n`).join('\n');
/** Lee SRT o WebVTT. Tolera BOM, CRLF, horas omitidas y ajustes de cue. */
export function parseSubs(txt: string): Caption[] {
  const T = String.raw`(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})`, re = new RegExp(`${T}\\s*-->\\s*${T}`), out: Caption[] = [];
  const at = (m: RegExpMatchArray, i: number) => sec(+(m[i] ?? 0) * 3600 + +m[i + 1] * 60 + +m[i + 2] + +m[i + 3].padEnd(3, '0') / 1000);
  for (const b of txt.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
    const ls = b.split('\n'), i = ls.findIndex(l => re.test(l));
    if (i < 0) continue;
    const m = ls[i].match(re)!, s = at(m, 1), e = at(m, 5), text = ls.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim();
    if (text && e > s) out.push({ id: uid(), start: s, dur: e - s, text });
  }
  return out;
}
/** Reparte subtítulos en tiempo global entre las escenas (parte los que cruzan un corte). */
export function distribute(p: Project, caps: Caption[]): Project {
  let a = 0; const add = new Map<string, Caption[]>();
  for (const s of visibleScenes(p)) { const b = a + s.dur; add.set(s.id, caps.filter(c => c.start < b && c.start + c.dur > a).map(c => { const st = Math.max(a, c.start); return { id: uid(), text: c.text, start: st - a, dur: Math.min(b, c.start + c.dur) - st }; })); a = b; }
  return { ...p, scenes: p.scenes.map(s => (add.has(s.id) ? { ...s, captions: add.get(s.id)! } : s)) };
}
