import { circle, COLORS, text, type Skeleton } from "../probability/shapes";
import { angleMark, arc, arrow, onCircle, point, seg, type P } from "./figures";
import { nice } from "./nice";

export type SameValue = "sin" | "cos" | "tan";
const R = 150;
const O: P = [0, 0];
const norm = (d: number) => ((d % 360) + 360) % 360;

/** The other angle between 0° and 360° with the same value. */
export const partner = (deg: number, fn: SameValue) => norm(fn === "sin" ? 180 - deg : fn === "cos" ? -deg : deg + 180);

export function trigValues(deg: number) {
  const t = (norm(deg) * Math.PI) / 180;
  const [s, c] = [Math.sin(t), Math.cos(t)].map((v) => (Math.abs(v) < 1e-12 ? 0 : v));
  return { sin: s, cos: c, tan: c === 0 ? null : s / c };
}

/** General solution, in degrees and with the integer k. */
export function generalSolution(deg: number, fn: SameValue): string {
  const a = Number(norm(deg).toFixed(2));
  if (fn === "tan") return `x = ${a % 180}^{\\circ} + 180^{\\circ} k`;
  const b = Number(partner(deg, fn).toFixed(2));
  return a === b ? `x = ${a}^{\\circ} + 360^{\\circ} k` : `x = ${a}^{\\circ} + 360^{\\circ} k,\\quad x = ${b}^{\\circ} + 360^{\\circ} k`;
}

export function buildUnitCircle({ deg, same, values }: { deg: number; same: SameValue | null; values: boolean }): Skeleton[] {
  const a = norm(deg);
  const p = onCircle(O, R, a);
  const v = trigValues(a);
  const out: Skeleton[] = [
    circle(0, 0, R),
    arrow([-R - 40, 0], [R + 50, 0], { color: COLORS.ink, width: 1 }),
    arrow([0, R + 40], [0, -R - 50], { color: COLORS.ink, width: 1 }),
    text(R + 60, 0, "x", { size: 18 }),
    text(0, -R - 62, "y", { size: 18 }),
    ...[0, 90, 180, 270].map((d) => {
      const q = onCircle(O, R + 22, d);
      return text(q[0] + (d % 180 ? 24 : 0), q[1] + (d % 180 ? 0 : 14), `${d}°`, { size: 14, color: COLORS.muted });
    }),
    seg(O, p, { width: 2 }),
  ];
  // projections: cosine on the x axis, sine parallel to the y axis
  if (Math.abs(v.cos) > 1e-9) out.push(seg(O, [p[0], 0], { color: COLORS.sets[0], width: 4 }));
  if (Math.abs(v.sin) > 1e-9) out.push(seg([p[0], 0], p, { color: COLORS.sets[1], width: 4 }));
  const name = `${Number(a.toFixed(2))}°`;
  if (a > 0) out.push(a <= 180 ? angleMark(O, [R, 0], p, { r: 34, label: name, color: COLORS.ink })[0] : arc(O, 34, 34, 0, a, { width: 1 }));
  const q = onCircle(O, R + 28, a);
  out.push(point(p), text(q[0], q[1], name, { size: 18 }));
  if (values) {
    if (Math.abs(v.cos) > 1e-9) out.push(text(p[0] / 2, v.sin >= 0 ? 18 : -18, `cos = ${nice(v.cos).text}`, { size: 16, color: COLORS.sets[0] }));
    if (Math.abs(v.sin) > 1e-9) out.push(text(p[0] + (v.cos >= 0 ? 10 : -10), p[1] / 2, `sin = ${nice(v.sin).text}`, { size: 16, color: COLORS.sets[1], anchor: v.cos >= 0 ? "left" : "right" }));
  }
  if (same) {
    const b = partner(a, same);
    if (Math.abs(b - a) > 1e-9) {
      const m = onCircle(O, R, b);
      const t = onCircle(O, R + 28, b);
      out.push(seg(O, m, { color: COLORS.sets[2], dashed: true }), seg(p, m, { color: COLORS.sets[2], dashed: true, width: 1 }), point(m, COLORS.sets[2]));
      out.push(text(t[0], t[1], `${Number(b.toFixed(2))}°`, { size: 18, color: COLORS.sets[2] }));
    }
  }
  return out;
}
