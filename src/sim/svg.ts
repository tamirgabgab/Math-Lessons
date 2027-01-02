import { latexToSvg } from "../math/latexToSvg";

/** Small helpers that write SVG markup. Coordinates are rounded to keep the strings short. */
export const INK = { line: "#1e1e1e", soft: "#868e96", grid: "#e9ecef", blue: "#1971c2", red: "#e03131", green: "#2f9e44", orange: "#e8590c", purple: "#6741d9" };

export type P = readonly [number, number];
const n = (v: number) => String(Math.round(v * 100) / 100);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface Stroke { color?: string; width?: number; dashed?: boolean; fill?: string; opacity?: number }
const style = ({ color = INK.line, width = 2, dashed, fill = "none", opacity = 1 }: Stroke) =>
  `stroke="${color}" stroke-width="${width}" fill="${fill}"${dashed ? ' stroke-dasharray="7 6"' : ""}${opacity < 1 ? ` fill-opacity="${opacity}"` : ""} stroke-linejoin="round" stroke-linecap="round"`;

export const line = (a: P, b: P, s: Stroke = {}) => `<line x1="${n(a[0])}" y1="${n(a[1])}" x2="${n(b[0])}" y2="${n(b[1])}" ${style(s)}/>`;
export const circle = (c: P, r: number, s: Stroke = {}) => `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(r)}" ${style(s)}/>`;
export const dot = (c: P, color: string = INK.line, r = 5) => circle(c, r, { color, fill: color, width: 1 });
export const path = (d: string, s: Stroke = {}) => `<path d="${d}" ${style(s)}/>`;
export const poly = (ps: readonly P[], s: Stroke = {}, close = false) => path(ps.map((p, i) => `${i ? "L" : "M"}${n(p[0])} ${n(p[1])}`).join("") + (close ? "Z" : ""), s);
export const rect = (x: number, y: number, w: number, h: number, s: Stroke = {}) => `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, w))}" height="${n(Math.max(0, h))}" ${style(s)}/>`;

/** Hebrew is written with `rtl`, so that numbers and punctuation inside it stay in place. */
export function text(x: number, y: number, value: string, { size = 17, color = INK.line, anchor = "middle", bold = false }: { size?: number; color?: string; anchor?: "start" | "middle" | "end"; bold?: boolean } = {}) {
  const rtl = /[\u0590-\u05FF]/.test(value);
  // with direction="rtl" the start of the text is its right side
  const side = rtl && anchor !== "middle" ? (anchor === "start" ? "end" : "start") : anchor;
  // the white outline keeps a label readable on top of a line
  return `<text x="${n(x)}" y="${n(y)}" font-family="Rubik, Arial, sans-serif" font-size="${size}"${bold ? ' font-weight="500"' : ""} fill="${color}" stroke="#ffffff" stroke-width="4" paint-order="stroke" stroke-linejoin="round" text-anchor="${side}" dominant-baseline="central"${rtl ? ' direction="rtl"' : ""}>${esc(value)}</text>`;
}

/** A point on a circle; degrees go counter-clockwise, as in maths. */
export const at = (c: P, r: number, deg: number): P => [c[0] + r * Math.cos((deg * Math.PI) / 180), c[1] - r * Math.sin((deg * Math.PI) / 180)];
export const angleOf = (c: P, p: P) => norm((Math.atan2(c[1] - p[1], p[0] - c[0]) * 180) / Math.PI);
export const norm = (deg: number) => ((deg % 360) + 360) % 360;

/** An arc that starts at `from` degrees and goes `sweep` degrees counter-clockwise. `wedge` closes it at the centre. */
export function arc(c: P, r: number, from: number, sweep: number, s: Stroke = {}, wedge = false): string {
  if (sweep >= 359.99) return circle(c, r, s);
  const [a, b] = [at(c, r, from), at(c, r, from + sweep)];
  return path(`${wedge ? `M${n(c[0])} ${n(c[1])}L` : "M"}${n(a[0])} ${n(a[1])}A${n(r)} ${n(r)} 0 ${sweep > 180 ? 1 : 0} 0 ${n(b[0])} ${n(b[1])}${wedge ? "Z" : ""}`, s);
}

const formulas = new Map<string, { svg: string; width: number; height: number }>();
/** A formula with its top left corner at (x, y). It is drawn once and kept, because pictures are redrawn on every frame. */
export function formula(x: number, y: number, latex: string, color: string = INK.line, size = 17): string {
  const key = `${size}|${color}|${latex}`;
  let f = formulas.get(key);
  if (!f) {
    // numbers that are dragged give a new formula at every place
    if (formulas.size > 300) formulas.clear();
    formulas.set(key, (f = latexToSvg(latex, { fontSize: size, color })));
  }
  return `<g transform="translate(${n(x)} ${n(y)})"><rect x="-5" y="-3" width="${n(f.width + 10)}" height="${n(f.height + 6)}" rx="4" fill="#ffffff" fill-opacity="0.85"/>${f.svg}</g>`;
}

/** 3 → ³, -19 → ⁻¹⁹ */
export const raised = (n: number) => [...String(n)].map((c) => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(c)]).join("");

/** Numbers inside a Hebrew sentence keep their own direction. */
export const ltr = (s: string) => `\u2066${s}\u2069`;
