import { parseExpr, type Expr } from "../investigate/expr";
import { circle, COLORS, line, text, type Skeleton } from "../probability/shapes";
import { arrow, point, polygon, seg, type P } from "./figures";
import { nice } from "./nice";

export interface Complex {
  re: number;
  im: number;
}
export const cx = (re: number, im = 0): Complex => ({ re, im });
export const abs = (z: Complex) => Math.hypot(z.re, z.im);
/** Argument in degrees, 0 ≤ θ < 360. */
export const arg = (z: Complex) => ((Math.atan2(z.im, z.re) * 180) / Math.PI + 360) % 360;
export const polar = (r: number, deg: number) => cx(r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180));
const mul = (a: Complex, b: Complex) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const div = (a: Complex, b: Complex) => {
  const d = b.re ** 2 + b.im ** 2;
  if (d === 0) throw new Error("חלוקה באפס");
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};

function run(e: Expr): Complex {
  switch (e.t) {
    case "num":
      return cx(e.v);
    case "const":
      return cx(e.name === "pi" ? Math.PI : Math.E);
    case "var":
      if (e.name === "i") return cx(0, 1);
      throw new Error(`לא מכיר את ${e.name}`);
    case "neg":
      return mul(cx(-1), run(e.a));
    case "bin": {
      const a = run(e.a);
      const b = run(e.b);
      if (e.op === "+") return cx(a.re + b.re, a.im + b.im);
      if (e.op === "-") return cx(a.re - b.re, a.im - b.im);
      if (e.op === "*") return mul(a, b);
      if (e.op === "/") return div(a, b);
      if (b.im !== 0 || !Number.isInteger(b.re)) throw new Error("אפשר להעלות רק בחזקה שלמה");
      return polar(abs(a) ** b.re, arg(a) * b.re);
    }
    case "call": {
      const a = run(e.args[0]);
      if (a.im !== 0) throw new Error("הפונקציה פועלת כאן רק על מספר ממשי");
      if (e.fn === "sqrt") return a.re < 0 ? cx(0, Math.sqrt(-a.re)) : cx(Math.sqrt(a.re));
      if (e.fn === "sin" || e.fn === "cos") return cx(Math[e.fn]((a.re * Math.PI) / 180));
      throw new Error(`לא מכיר את ${e.fn}`);
    }
  }
}

/** Reads "3+2i", "(1+i)^4/2", "√3-i", or "2cis60" / "2 cis 60°" (degrees). */
export function parseComplex(raw: string): Complex {
  const s = raw.trim().replace(/°/g, "").replace(/−/g, "-");
  if (!s) throw new Error("חסר מספר");
  const m = /^(.*?)\*?\s*cis\s*\(?\s*(-?[\d./]+)\s*\)?$/i.exec(s);
  const fix = (x: string) => x.replace(/√\s*(\d+|\([^)]*\))/g, (_, y: string) => `sqrt(${y.replace(/^\(|\)$/g, "")})`).replace(/(\d|\))\s*i(?![a-z])/g, "$1*i").replace(/i(?=\d|\()/g, "i*");
  try {
    if (m) return polar(m[1].trim() ? run(parseExpr(fix(m[1]))).re : 1, run(parseExpr(m[2])).re);
    return run(parseExpr(fix(s)));
  } catch (e) {
    const text = (e as Error).message;
    throw new Error(/[א-ת]/.test(text) ? text : `לא הצלחתי לקרוא את "${raw}". אפשר לכתוב למשל 3+2i או 2cis60`);
  }
}

export function algebraic(z: Complex): string {
  const [a, b] = [nice(z.re), nice(z.im)];
  if (b.latex === "0") return a.latex;
  const size = b.latex.replace(/^-/, "");
  const im = `${size === "1" ? "" : size}i`;
  if (a.latex === "0") return `${b.latex.startsWith("-") ? "-" : ""}${im}`;
  return `${a.latex} ${b.latex.startsWith("-") ? "-" : "+"} ${im}`;
}

const degreesText = (d: number) => String(Number(d.toFixed(2)));
export const polarForm = (z: Complex) => `${nice(abs(z)).latex} \\operatorname{cis}\\left(${degreesText(arg(z))}^{\\circ}\\right)`;

/** The n solutions of zⁿ = w, by growing angle. */
export function roots(w: Complex, n: number): Complex[] {
  const r = abs(w) ** (1 / n);
  return Array.from({ length: n }, (_, k) => polar(r, arg(w) / n + (360 * k) / n));
}

export interface GaussConfig {
  points: { label: string; z: Complex }[];
  vectors: boolean;
  conjugates: boolean;
  /** Joins the points in order (the roots of zⁿ = w make a regular polygon). */
  polygon: boolean;
  /** |z − centre| = r */
  circles: { centre: Complex; r: number }[];
}

export function buildGauss({ points, vectors, conjugates, polygon: join, circles }: GaussConfig): Skeleton[] {
  const all = points.flatMap(({ z }) => (conjugates ? [z, cx(z.re, -z.im)] : [z]));
  const reach = Math.max(1, ...all.flatMap((z) => [Math.abs(z.re), Math.abs(z.im)]), ...circles.flatMap((c) => [Math.abs(c.centre.re) + c.r, Math.abs(c.centre.im) + c.r]));
  const half = 190;
  const step = [1, 2, 5, 10, 20, 50, 100, 1000].find((s) => reach / s <= 6) ?? 10 ** Math.ceil(Math.log10(reach / 5));
  const k = (half - 25) / reach;
  const at = (z: Complex): P => [z.re * k, -z.im * k];
  const out: Skeleton[] = [
    arrow([-half, 0], [half, 0], { color: COLORS.ink, width: 1 }),
    arrow([0, half], [0, -half], { color: COLORS.ink, width: 1 }),
    text(half + 8, 0, "Re", { size: 18, anchor: "left" }),
    text(0, -half - 14, "Im", { size: 18 }),
  ];
  for (let v = step; v <= reach + 1e-9; v += step) {
    for (const s of [v, -v]) {
      out.push(line(s * k, -4, s * k, 4, { width: 1 }), line(-4, -s * k, 4, -s * k, { width: 1 }));
      out.push(text(s * k, 16, String(s), { size: 14, color: COLORS.muted }));
      out.push(text(-10, -s * k, `${s === 1 ? "" : s === -1 ? "-" : s}i`, { size: 14, color: COLORS.muted, anchor: "right" }));
    }
  }
  for (const c of circles) {
    const [x, y] = at(c.centre);
    out.push(circle(x, y, c.r * k, { stroke: COLORS.sets[2] }), point([x, y], COLORS.sets[2]));
  }
  if (join && points.length > 2) out.push(polygon(points.map((p) => at(p.z)), { color: COLORS.sets[0], width: 1, dashed: true }));
  const label = (p: P, value: string, color: string) => {
    const d = Math.hypot(...p);
    // on an axis (or at the origin) the label goes to the side, away from the numbers of the axis
    if (Math.abs(p[0]) < 12) return text(p[0] + 18, p[1] + (p[1] > 0 ? 12 : -10), value, { size: 18, color });
    if (Math.abs(p[1]) < 12) return text(p[0] + 6, p[1] - 20, value, { size: 18, color });
    return text(p[0] + (p[0] / d) * 20, p[1] + (p[1] / d) * 18, value, { size: 18, color });
  };
  for (const { label: name, z } of points) {
    const p = at(z);
    if (vectors && Math.hypot(...p) > 1) out.push(arrow([0, 0], p));
    out.push(point(p, COLORS.sets[0]), label(p, name, COLORS.sets[0]));
    if (conjugates && Math.abs(z.im) > 1e-9) {
      const q = at(cx(z.re, -z.im));
      if (vectors) out.push(arrow([0, 0], q, { color: COLORS.sets[1] }));
      out.push(seg(p, q, { dashed: true, width: 1, color: COLORS.grid }), point(q, COLORS.sets[1]), label(q, `${name}\u0305`, COLORS.sets[1]));
    }
  }
  return out;
}
