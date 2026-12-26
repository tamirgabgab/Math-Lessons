import { heights } from "../analysis/riemann";
import type { ProfileId } from "../profiles/profiles";
import { axes, clipped, curve, niceStep, planeOf, rounded, type Box, type Fn, type Plane } from "../sim/plane";
import { dot, INK, line, path, poly, rect, text, type P } from "../sim/svg";
import { random } from "../sim/trials";
import type { Fact } from "../sim/types";
import { student, Z } from "../stats/laws";

/** One half of a comparison. `point` can be dragged, and `read` gives the value of the slider at a place of the picture. */
interface Drawn { svg: string; point?: P; read?: (px: number) => number }
interface Side { title: string; latex?: string; draw: (t: number, box: Box) => Drawn }
export interface Pair {
  id: string;
  title: string;
  /** What to look at, without the answer. */
  about: string;
  group: string;
  profiles: ProfileId[];
  slider: { label: string; min: number; max: number; step: number; start: number; text?: (t: number) => string };
  /** The first stands on the right, where reading starts. */
  sides: [Side, Side];
  /** Covered until they are clicked. */
  facts: (t: number) => Fact[];
}

const r = String.raw;
const { blue, red, green, orange, purple, soft } = INK;
const D = 2 * Math.PI;
/** Axes of a half, with fewer marks because it is narrow. */
const half = (left: number, right: number, bottom: number, top: number, box: Box): Plane => ({ ...planeOf(left, right, bottom, top, box), step: niceStep(right - left, 5) });
const on = (p: Plane, svg: string) => axes(p) + clipped(svg, p.box);
const at = (p: Plane, x: number, y: number): P => [p.X(x), p.Y(y)];
const fact = (id: string, label: string, value: number | string, digits = 3): Fact => ({ id, label, value: typeof value === "string" ? value : rounded(value, digits) });
const both = (label: [string, string], value: [number | string, number | string], digits = 3) => [fact("first", label[0], value[0], digits), fact("second", label[1], value[1], digits)];
/** The area under a curve. */
const under = (f: Fn, p: Plane, a: number, b: number, color: string, opacity = 0.25) =>
  poly([at(p, a, 0), ...Array.from({ length: 81 }, (_, i) => at(p, a + ((b - a) * i) / 80, f(a + ((b - a) * i) / 80))), at(p, b, 0)], { color: "none", fill: color, opacity }, true);
/** A graph with a point that moves on it. */
const moving = (f: Fn, window: [number, number, number, number], color: string, more?: (t: number, p: Plane) => string, joined = false) => (t: number, box: Box): Drawn => {
  const p = half(...window, box);
  const y = f(t);
  const seen = Number.isFinite(y) && y >= p.bottom && y <= p.top;
  return { svg: on(p, (more?.(t, p) ?? "") + curve(f, p, color, p.left, p.right, joined)), point: seen ? at(p, t, y) : undefined, read: p.toX };
};
const drop = (f: Fn, color: string = soft) => (t: number, p: Plane) => line(at(p, t, 0), at(p, t, f(t)), { color, dashed: true, width: 1.6 });
const tangentTo = (f: Fn, df: Fn, color: string) => (t: number, p: Plane) => line(at(p, t - 9, f(t) - 9 * df(t)), at(p, t + 9, f(t) + 9 * df(t)), { color, width: 2.2 });
/** Bars that stand beside each other, with the last one marked. */
const bars = (values: number[], top: number, count: number, color: string, marks = true) => (box: Box): Drawn => {
  const w = box.w / count;
  const base = box.y + box.h - 18;
  const k = (base - box.y - 16) / top;
  return {
    svg: line([box.x, base], [box.x + box.w, base], { color: soft, width: 1.5 }) + values.map((v, i) => {
      const last = i === values.length - 1;
      return rect(box.x + i * w + 2, base - v * k, w - 4, v * k, { color, fill: color, opacity: last ? 0.6 : 0.22, width: 1.4 }) + (marks ? text(box.x + (i + 0.5) * w, base + 12, String(i + 1), { size: 13, color: soft }) : "") + (last ? text(box.x + (i + 0.5) * w, base - v * k - 11, String(Number(v.toFixed(3))), { size: 15, bold: true, color }) : "");
    }).join(""),
  };
};

const cube: Fn = (x) => x ** 3 - 3 * x;
const dcube: Fn = (x) => 3 * x ** 2 - 3;
const square: Fn = (x) => x * x;
const parabola: Fn = (x) => x * x - 1;

export const sumOf = (f: Fn, a: number, b: number, n: number, kind: "left" | "right") => heights(f, a, b, n, kind).reduce((s, h) => s + h, 0) * ((b - a) / n);
const rects = (f: Fn, kind: "left" | "right", color: string, parts: (t: number) => number) => (t: number, box: Box): Drawn => {
  const p = half(-0.3, 2.3, -0.5, 4.8, box);
  const n = parts(t);
  const w = 2 / n;
  return { svg: on(p, heights(f, 0, 2, n, kind).map((h, i) => rect(p.X(i * w), p.Y(h), p.X(w) - p.X(0), p.Y(0) - p.Y(h), { color, fill: color, opacity: 0.22, width: n > 50 ? 0.7 : 1.3 })).join("") + curve(f, p, INK.line)) };
};

/** The Taylor polynomial of sin around 0. */
export const sinTaylor = (degree: number): Fn => (x) => { let [s, term] = [0, x]; for (let k = 1; k <= degree; k += 2) { s += term; term *= (-x * x) / ((k + 1) * (k + 2)); } return s; };

const partial = (term: Fn, n: number) => { let s = 0; for (let k = 1; k <= n; k++) s += term(k); return s; };
const sums = (term: Fn, color: string, limit?: number) => (t: number, box: Box): Drawn => {
  const p = half(-4, 104, -0.4, 5.8, box);
  let s = 0;
  const points = Array.from({ length: Math.round(t) }, (_, i) => dot(at(p, i + 1, (s += term(i + 1))), color, 2.4)).join("");
  return { svg: on(p, (limit ? line(at(p, p.left, limit), at(p, p.right, limit), { color: green, dashed: true }) : "") + points) };
};

const root = 1.324717957244746;
const search: Fn = (x) => x ** 3 - x - 1;
export const halves = (n: number): [number, number] => { let [a, b] = [1, 2]; for (let i = 0; i < n; i++) { const m = (a + b) / 2; if (search(m) > 0) b = m; else a = m; } return [a, b]; };
export const newton = (n: number): number[] => { const xs = [2]; for (let i = 0; i < n; i++) { const x = xs[i]; xs.push(x - search(x) / (3 * x * x - 1)); } return xs; };
/** A very small error is written as a power of ten. */
const tiny = (v: number) => (v < 1e-14 ? "פחות מ-10⁻¹⁴" : v < 1e-3 ? `≈ ${(v / 10 ** Math.floor(Math.log10(v))).toFixed(1)}·10${String(Math.floor(Math.log10(v))).replace(/-/g, "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)])}` : rounded(v, 4));

const choose = (n: number, k: number) => { if (k < 0 || k > n) return 0; let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return c; };
/** Four draws from a bag of N, where 40% are red. */
export const draws = (N: number, back: boolean): number[] => { const R = Math.round(0.4 * N); const q = R / N; return [0, 1, 2, 3, 4].map((k) => (back ? choose(4, k) * q ** k * (1 - q) ** (4 - k) : (choose(R, k) * choose(N - R, 4 - k)) / choose(N, 4))); };
const varianceOf = (ps: number[]) => { const m = ps.reduce((s, p, k) => s + k * p, 0); return ps.reduce((s, p, k) => s + (k - m) ** 2 * p, 0); };
const chances = (ps: number[], color: string) => (box: Box): Drawn => {
  const p = half(-0.7, 4.7, -0.04, 0.5, box);
  return { svg: axes({ ...p, step: 1 }) + ps.map((v, k) => rect(p.X(k - 0.32), p.Y(v), p.X(0.64) - p.X(0), p.Y(0) - p.Y(v), { color, fill: color, opacity: 0.35, width: 1.4 }) + text(p.X(k), p.Y(v) - 10, v.toFixed(3), { size: 13, color })).join("") + text(p.X(0), p.Y(0) + 14, "0", { size: 13, color: soft }) };
};

const bell = (m: number, s: number): Fn => (x) => Math.exp(-(((x - m) / s) ** 2) / 2) / (s * Math.sqrt(D));
const means = (k: number, color: string) => (t: number, box: Box): Drawn => {
  const s = 12 / Math.sqrt(k * Math.round(t));
  const p = half(26, 74, -0.02, 0.36, box);
  const f = bell(50, s);
  return { svg: on(p, under(f, p, 50 - s, 50 + s, color) + curve(f, p, color)) };
};
const critical = (df: number | null, color: string) => (_: number, box: Box): Drawn => {
  const law = df ? student(df) : Z;
  const p = half(-5.4, 5.4, -0.03, 0.44, box);
  const c = Math.min(5.4, law.quantile(0.975));
  return { svg: on(p, under(law.pdf, p, c, 5.4, red, 0.45) + under(law.pdf, p, -5.4, -c, red, 0.45) + curve(law.pdf, p, color)) };
};

const N_SAMPLES = 20;
/** The same twenty samples for both levels: the mean of n values of N(50, 10²). */
export const sampleMeans = (n: number): number[] => { const next = random(19); return Array.from({ length: N_SAMPLES }, () => 50 + (10 / Math.sqrt(n)) * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(D * next())); };
export const misses = (n: number, z: number) => sampleMeans(n).filter((m) => Math.abs(m - 50) > (z * 10) / Math.sqrt(n)).length;
const intervals = (z: number, color: string) => (t: number, box: Box): Drawn => {
  const n = Math.round(t);
  const p = half(35, 65, 0, N_SAMPLES + 1, box);
  const e = (z * 10) / Math.sqrt(n);
  const low = box.y + box.h;
  const marks = [40, 45, 50, 55, 60].map((x) => line([p.X(x), box.y], [p.X(x), low - 18], { color: INK.grid, width: 1 }) + text(p.X(x), low - 6, String(x), { size: 13, color: soft })).join("");
  return { svg: marks + line([p.X(50), box.y], [p.X(50), low - 18], { color: green, width: 2.4 }) + sampleMeans(n).map((m, i) => {
    const y = box.y + 6 + (i * (box.h - 34)) / (N_SAMPLES - 1);
    const c = Math.abs(m - 50) > e ? red : color;
    return clipped(line([p.X(m - e), y], [p.X(m + e), y], { color: c, width: 2.4 }) + dot([p.X(m), y], c, 2.6), box);
  }).join("") };
};

const throwAt = (deg: number, color: string) => (t: number, box: Box): Drawn => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180) * 20, Math.sin((deg * Math.PI) / 180) * 20];
  const p = half(-2, 38, -3, 19, box);
  const T = s / 5;
  const x: Fn = (u) => c * u;
  const y: Fn = (u) => s * u - 5 * u * u;
  const now = Math.min(t, T);
  const way = (to: number) => Array.from({ length: 61 }, (_, i) => at(p, x((to * i) / 60), y((to * i) / 60)));
  return { svg: on(p, poly(way(T), { color: soft, dashed: true, width: 1.5 }) + poly(way(now), { color, width: 3 }) + dot(at(p, x(now), y(now)), color, 6)) };
};

/** y″ + 2ζy′ + y = 0 with y(0) = 1, y′(0) = 0. */
export const damped = (z: number): Fn => (t) => {
  if (z === 1) return (1 + t) * Math.exp(-t);
  const w = Math.sqrt(1 - z * z);
  return Math.exp(-z * t) * (Math.cos(w * t) + (z / w) * Math.sin(w * t));
};
const growing: Fn = (t) => 0.5 * Math.exp(t);
const limited: Fn = (t) => 10 / (1 + 19 * Math.exp(-t));

const FLAG: P[] = [[0, 0], [0, 2], [1.2, 2], [1.2, 1.5], [0.5, 1.5], [0.5, 1.2], [1, 1.2], [1, 0.7], [0.5, 0.7], [0.5, 0]];
/** A quarter turn, or part of it. */
const turned = (k: number) => ([x, y]: P): P => { const a = (k * Math.PI) / 2; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
const stretched = (k: number) => ([x, y]: P): P => [x * (1 + k), y];
export const twoSteps = (t: number, turnFirst: boolean) => (v: P): P => {
  const [a, b] = [Math.min(1, t), Math.max(0, t - 1)];
  return turnFirst ? stretched(b)(turned(a)(v)) : turned(b)(stretched(a)(v));
};
const shape = (turnFirst: boolean, color: string) => (t: number, box: Box): Drawn => {
  const p = half(-4.6, 4.6, -4.6, 4.6, box);
  return { svg: on(p, poly(FLAG.map((v) => at(p, ...v)), { color: soft, dashed: true, width: 1.4 }, true) + poly(FLAG.map((v) => at(p, ...twoSteps(t, turnFirst)(v))), { color, fill: color, opacity: 0.3, width: 2.4 }, true)) };
};

const levelCurve = (plus: boolean, c: number, p: Plane, color: string, width: number): string => {
  if (plus) return c < 0 ? "" : c < 1e-9 ? dot(at(p, 0, 0), color, 3) : poly(Array.from({ length: 97 }, (_, i) => at(p, Math.sqrt(c) * Math.cos((D * i) / 96), Math.sqrt(c) * Math.sin((D * i) / 96))), { color, width });
  if (Math.abs(c) < 1e-9) return line(at(p, -4, -4), at(p, 4, 4), { color, width }) + line(at(p, -4, 4), at(p, 4, -4), { color, width });
  const k = Math.sqrt(Math.abs(c));
  return [1, -1].map((side) => poly(Array.from({ length: 61 }, (_, i) => { const u = -2.6 + (5.2 * i) / 60; const [far, across] = [side * k * Math.cosh(u), k * Math.sinh(u)]; return c > 0 ? at(p, far, across) : at(p, across, far); }), { color, width })).join("");
};
const levelMap = (plus: boolean, color: string) => (t: number, box: Box): Drawn => {
  const p = half(-3.4, 3.4, -3.4, 3.4, box);
  return { svg: on(p, [-8, -6, -4, -2, 0, 2, 4, 6, 8].map((c) => levelCurve(plus, c, p, "#adb5bd", 1.2)).join("") + levelCurve(plus, t, p, color, 3.4)) };
};

/** The graph near 0, `t` times larger. */
const zoomed = (f: Fn, color: string) => (t: number, box: Box): Drawn => {
  const k = 2 / t;
  const p = half(-k, k, -0.35 * k, 1.65 * k, box);
  return { svg: on(p, curve(f, p, color)) };
};
const near = (f: Fn, color: string) => (t: number, box: Box): Drawn => {
  const p = half(-1, 1, -1.25, 1.25, box);
  const strip = rect(p.X(-t), box.y, p.X(t) - p.X(-t), box.h, { color: "none", fill: orange, opacity: 0.18 });
  const n = 2400;
  // both functions run wild near 0, so the points are close together there
  const wild = [1, -1].map((side) => path(Array.from({ length: n + 1 }, (_, i) => { const x = side / (1 + (i * 130) / n); const [a, b] = at(p, x, f(x)); return `${i ? "L" : "M"}${a.toFixed(1)} ${b.toFixed(1)}`; }).join(""), { color, width: 1.4 })).join("");
  return { svg: on(p, strip + wild) };
};
const charge: Fn = (t) => 1 - Math.exp(-t);
const degrees = (f: Fn): Fn => (x) => f((x * Math.PI) / 180);
const G = { calc: "נגזרות ופונקציות", int: "אינטגרלים וקירובים", seq: "סדרות וטורים", prob: "הסתברות וסטטיסטיקה", phys: "פיזיקה", lin: "אלגברה לינארית", more: "שני משתנים ומד״ר" };

export const PAIRS: readonly Pair[] = [
  {
    id: "derivative", title: "פונקציה והנגזרת שלה", about: "איפה הפונקציה עולה, ומה הסימן של הנגזרת שם", group: G.calc, profiles: ["u5", "u4", "calc1"],
    slider: { label: "x", min: -2.2, max: 2.2, step: 0.1, start: -1.5 },
    sides: [
      { title: "הפונקציה והמשיק", latex: "f(x)=x^3-3x", draw: moving(cube, [-2.6, 2.6, -5, 5], blue, tangentTo(cube, dcube, orange)) },
      { title: "הנגזרת", latex: "f'(x)=3x^2-3", draw: moving(dcube, [-2.6, 2.6, -5, 13], red, drop(dcube, orange)) },
    ],
    facts: (t) => both(["שיפוע המשיק", "הערך של f′"], [dcube(t), dcube(t)]),
  },
  {
    id: "reciprocal", title: "f לעומת אחד חלקי f", about: "מה קורה ל-1/f איפה ש-f מתאפסת, ואיפה שהיא גדולה", group: G.calc, profiles: ["u5", "calc1"],
    slider: { label: "x", min: -3, max: 3, step: 0.1, start: 2 },
    sides: [
      { title: "הפונקציה", latex: "f(x)=x^2-1", draw: moving(parabola, [-3.2, 3.2, -4, 8.5], blue, drop(parabola)) },
      { title: "אחד חלקי הפונקציה", latex: r`\frac{1}{f(x)}=\frac{1}{x^2-1}`, draw: moving((x) => 1 / parabola(x), [-3.2, 3.2, -4, 8.5], red, (_, p) => [-1, 1].map((x) => line(at(p, x, -9), at(p, x, 9), { color: orange, dashed: true, width: 1.6 })).join("")) },
    ],
    facts: (t) => both(["f(x)", "1/f(x)"], [parabola(t), Math.abs(parabola(t)) < 1e-9 ? "לא מוגדר" : 1 / parabola(t)]),
  },
  {
    id: "inside-outside", title: "f(ax) לעומת a·f(x)", about: "כפל בתוך הסוגריים מכווץ לרוחב, וכפל מבחוץ מותח לגובה", group: G.calc, profiles: ["u5", "calc1"],
    slider: { label: "a", min: 0.5, max: 3, step: 0.1, start: 2 },
    sides: [
      { title: "a בפנים", latex: r`y=\sin(ax)`, draw: (a, box) => { const p = half(-1, 7, -3.3, 3.3, box); return { svg: on(p, curve(Math.sin, p, "#adb5bd") + curve((x) => Math.sin(a * x), p, blue)) }; } },
      { title: "a בחוץ", latex: r`y=a\sin x`, draw: (a, box) => { const p = half(-1, 7, -3.3, 3.3, box); return { svg: on(p, curve(Math.sin, p, "#adb5bd") + curve((x) => a * Math.sin(x), p, red)) }; } },
    ],
    facts: (a) => [fact("first", "המחזור של sin(ax)", D / a), fact("second", "המקסימום של a·sin x", a)],
  },
  {
    id: "exp-log", title: "eˣ ו-ln x, הפוכות זו לזו", about: "אותו זוג מספרים בשני הגרפים, בסדר הפוך", group: G.calc, profiles: ["u5", "calc1"],
    slider: { label: "x", min: -2, max: 1.4, step: 0.1, start: 1 },
    sides: [
      { title: "המעריכית", latex: "y=e^x", draw: (t, box) => { const p = half(-3, 5, -3, 5, box); return { svg: on(p, line(at(p, -3, -3), at(p, 5, 5), { color: soft, dashed: true, width: 1.2 }) + curve(Math.exp, p, blue)), point: at(p, t, Math.exp(t)), read: p.toX }; } },
      { title: "הלוגריתם", latex: r`y=\ln x`, draw: (t, box) => { const p = half(-3, 5, -3, 5, box); return { svg: on(p, line(at(p, -3, -3), at(p, 5, 5), { color: soft, dashed: true, width: 1.2 }) + curve((x) => (x > 0 ? Math.log(x) : NaN), p, red)), point: at(p, Math.exp(t), t), read: (px) => Math.log(Math.max(0.05, p.toX(px))) }; } },
    ],
    facts: (t) => both(["הנקודה על eˣ", "הנקודה על ln x"], [`(${Number(t.toFixed(2))}, ${Number(Math.exp(t).toFixed(2))})`, `(${Number(Math.exp(t).toFixed(2))}, ${Number(t.toFixed(2))})`]),
  },
  {
    id: "sin-cos", title: "סינוס לעומת קוסינוס", about: "מי עולה ומי יורד, ומתי הם שווים", group: G.calc, profiles: ["u5", "u4", "calc1"],
    slider: { label: "הזווית", min: 0, max: 360, step: 5, start: 60, text: (t) => `${t}°` },
    sides: [
      { title: "סינוס", latex: r`y=\sin\alpha`, draw: moving(degrees(Math.sin), [-20, 380, -1.4, 1.4], blue, drop(degrees(Math.sin))) },
      { title: "קוסינוס", latex: r`y=\cos\alpha`, draw: moving(degrees(Math.cos), [-20, 380, -1.4, 1.4], red, drop(degrees(Math.cos))) },
    ],
    facts: (t) => both(["sin α", "cos α"], [degrees(Math.sin)(t), degrees(Math.cos)(t)]),
  },
  {
    id: "smooth-corner", title: "פרבולה לעומת ערך מוחלט", about: "מגדילים ליד 0 ובודקים מי מהגרפים נעשה ישר", group: G.calc, profiles: ["u5", "calc1"],
    slider: { label: "הגדלה", min: 1, max: 40, step: 1, start: 1, text: (t) => `פי ${t}` },
    sides: [
      { title: "פרבולה", latex: "f(x)=x^2", draw: zoomed(square, blue) },
      { title: "ערך מוחלט", latex: r`g(x)=\left|x\right|`, draw: zoomed(Math.abs, red) },
    ],
    facts: (t) => both(["השיפוע מ-0 לקצה, x²", "השיפוע מ-0 לקצה, |x|"], [2 / t, 1]),
  },
  {
    id: "wild", title: "sin(1/x) לעומת x·sin(1/x)", about: "מצמצמים את הסביבה של 0 ובודקים בין אילו ערכים הפונקציה נעה", group: G.calc, profiles: ["calc1"],
    slider: { label: "רוחב הסביבה δ", min: 0.05, max: 1, step: 0.05, start: 0.6 },
    sides: [
      { title: "בלי כפל ב-x", latex: r`f(x)=\sin\frac{1}{x}`, draw: near((x) => Math.sin(1 / x), blue) },
      { title: "עם כפל ב-x", latex: r`g(x)=x\sin\frac{1}{x}`, draw: near((x) => x * Math.sin(1 / x), red) },
    ],
    // x·sin(1/x) is below x, and gets to sin(1) at the end of the widest strip
    facts: (t) => both(["הערך הגדול ביותר של f בסביבה", "g בסביבה קטנה מ-"], [1, t]),
  },
  {
    id: "riemann-n", title: "מעט מלבנים לעומת פי 4", about: "אותו שטח, עם n מלבנים ועם 4n מלבנים", group: G.int, profiles: ["u5", "u4", "calc1"],
    slider: { label: "n", min: 1, max: 25, step: 1, start: 4 },
    sides: [
      { title: "n מלבנים", latex: "y=x^2", draw: rects(square, "left", blue, (t) => t) },
      { title: "4n מלבנים", latex: "y=x^2", draw: rects(square, "left", red, (t) => 4 * t) },
    ],
    facts: (t) => [...both(["הטעות עם n", "הטעות עם 4n"], [8 / 3 - sumOf(square, 0, 2, t, "left"), 8 / 3 - sumOf(square, 0, 2, 4 * t, "left")]), fact("exact", "השטח", "8/3")],
  },
  {
    id: "riemann-ends", title: "קצה שמאלי לעומת ימני", about: "מי מהסכומים קטן מהשטח ומי גדול ממנו", group: G.int, profiles: ["u5", "calc1"],
    slider: { label: "n", min: 1, max: 60, step: 1, start: 5 },
    sides: [
      { title: "קצה שמאלי", latex: "y=x^2", draw: rects(square, "left", blue, (t) => t) },
      { title: "קצה ימני", latex: "y=x^2", draw: rects(square, "right", red, (t) => t) },
    ],
    facts: (t) => [...both(["הסכום השמאלי", "הסכום הימני"], [sumOf(square, 0, 2, t, "left"), sumOf(square, 0, 2, t, "right")]), fact("gap", "ההפרש", 8 / t)],
  },
  {
    id: "taylor", title: "טיילור מסדר 3 לעומת סדר 9", about: "עד כמה אפשר להתרחק מ-0 בלי לטעות", group: G.int, profiles: ["calc1"],
    slider: { label: "x", min: 0, max: 6, step: 0.1, start: 2 },
    sides: [
      { title: "סדר 3", latex: r`\sin x\approx x-\frac{x^3}{3!}`, draw: moving(sinTaylor(3), [-1, 7, -3, 3], blue, (t, p) => curve(Math.sin, p, "#adb5bd") + line(at(p, t, Math.sin(t)), at(p, t, sinTaylor(3)(t)), { color: orange, width: 3 })) },
      { title: "סדר 9", latex: r`\sin x\approx x-\frac{x^3}{3!}+\dots+\frac{x^9}{9!}`, draw: moving(sinTaylor(9), [-1, 7, -3, 3], red, (t, p) => curve(Math.sin, p, "#adb5bd") + line(at(p, t, Math.sin(t)), at(p, t, sinTaylor(9)(t)), { color: orange, width: 3 })) },
    ],
    facts: (t) => both(["הטעות בסדר 3", "הטעות בסדר 9"], [tiny(Math.abs(sinTaylor(3)(t) - Math.sin(t))), tiny(Math.abs(sinTaylor(9)(t) - Math.sin(t)))]),
  },
  {
    id: "roots", title: "חצייה לעומת ניוטון", about: "כמה צעדים צריך כל אחת כדי להתקרב לשורש", group: G.int, profiles: ["calc1"],
    slider: { label: "מספר הצעדים", min: 0, max: 6, step: 1, start: 2 },
    sides: [
      { title: "שיטת החצייה", latex: "x^3-x-1=0", draw: (t, box) => { const p = half(0.9, 2.1, -1.8, 5.6, box); const [a, b] = halves(t); return { svg: on(p, rect(p.X(a), box.y, p.X(b) - p.X(a), box.h, { color: blue, fill: blue, opacity: 0.18, width: 1.2 }) + curve(search, p, INK.line)) + dot(at(p, (a + b) / 2, 0), blue, 5) }; } },
      { title: "ניוטון", latex: "x^3-x-1=0", draw: (t, box) => { const p = half(0.9, 2.1, -1.8, 5.6, box); const xs = newton(t); return { svg: on(p, curve(search, p, INK.line) + xs.slice(1).map((x, i) => line(at(p, xs[i], 0), at(p, xs[i], search(xs[i])), { color: soft, dashed: true, width: 1.3 }) + line(at(p, xs[i], search(xs[i])), at(p, x, 0), { color: red, width: 2 })).join("")) + dot(at(p, xs[t], 0), red, 5) }; } },
    ],
    facts: (t) => { const [a, b] = halves(t); return both(["הטעות בחצייה", "הטעות בניוטון"], [tiny(Math.abs((a + b) / 2 - root)), tiny(Math.abs(newton(t)[t] - root))]); },
  },
  {
    id: "growth", title: "סדרה חשבונית לעומת הנדסית", about: "מי גדלה מהר יותר בהתחלה, ומי מנצחת בסוף", group: G.seq, profiles: ["u5", "u4", "calc1"],
    slider: { label: "n", min: 1, max: 8, step: 1, start: 4 },
    sides: [
      { title: "חשבונית", latex: "a_n=1+8(n-1)", draw: (t, box) => bars(Array.from({ length: t }, (_, i) => 1 + 8 * i), 128, 8, blue)(box) },
      { title: "הנדסית", latex: r`b_n=1\cdot 2^{n-1}`, draw: (t, box) => bars(Array.from({ length: t }, (_, i) => 2 ** i), 128, 8, red)(box) },
    ],
    facts: (t) => both(["סכום החשבונית", "סכום ההנדסית"], [t * (1 + 4 * (t - 1)), 2 ** t - 1]),
  },
  {
    id: "harmonic", title: "הטור 1/n לעומת 1/n²", about: "בשניהם האיבר שואף לאפס. האם הסכום נעצר?", group: G.seq, profiles: ["calc1", "calc2"],
    slider: { label: "מספר האיברים", min: 1, max: 100, step: 1, start: 20 },
    sides: [
      { title: "הטור ההרמוני", latex: r`\sum\frac{1}{n}`, draw: sums((n) => 1 / n, blue) },
      { title: "אחד חלקי ריבועים", latex: r`\sum\frac{1}{n^2}`, draw: sums((n) => 1 / n ** 2, red, Math.PI ** 2 / 6) },
    ],
    facts: (t) => both(["הסכום של 1/n", "הסכום של 1/n²"], [partial((n) => 1 / n, t), partial((n) => 1 / n ** 2, t)]),
  },
  {
    id: "samples", title: "מדגם קטן לעומת פי 4", about: "הממוצע של n תצפיות ושל 4n תצפיות, עם μ=50 ו-σ=12", group: G.prob, profiles: ["prob"],
    slider: { label: "n", min: 1, max: 25, step: 1, start: 4 },
    sides: [
      { title: "ממוצע של n", latex: r`\bar X_n`, draw: means(1, blue) },
      { title: "ממוצע של 4n", latex: r`\bar X_{4n}`, draw: means(4, red) },
    ],
    facts: (t) => both(["סטיית התקן עם n", "סטיית התקן עם 4n"], [12 / Math.sqrt(t), 12 / Math.sqrt(4 * t)]),
  },
  {
    id: "draws", title: "עם החזרה לעומת בלי החזרה", about: "4 הוצאות משקית שבה 40% אדומים: כמה אדומים יוצאים", group: G.prob, profiles: ["u5", "prob"],
    slider: { label: "כדורים בשקית", min: 10, max: 100, step: 5, start: 10 },
    sides: [
      { title: "עם החזרה", draw: (t, box) => chances(draws(t, true), blue)(box) },
      { title: "בלי החזרה", draw: (t, box) => chances(draws(t, false), red)(box) },
    ],
    facts: (t) => both(["השונות עם החזרה", "השונות בלי החזרה"], [varianceOf(draws(t, true)), varianceOf(draws(t, false))]),
  },
  {
    id: "spread", title: "סטיית תקן קטנה לעומת גדולה", about: "אותו ממוצע 100, ואותו ציון. איזה אחוז נמצא מתחתיו?", group: G.prob, profiles: ["u5", "u4", "prob"],
    slider: { label: "הציון", min: 70, max: 130, step: 1, start: 110 },
    sides: [
      { title: "סטיית תקן 5", draw: (t, box) => { const p = half(65, 135, -0.006, 0.088, box); return { svg: on(p, under(bell(100, 5), p, 65, t, blue) + line(at(p, t, 0), at(p, t, 0.088), { color: orange, width: 2 }) + curve(bell(100, 5), p, blue)), point: at(p, t, 0), read: p.toX }; } },
      { title: "סטיית תקן 10", draw: (t, box) => { const p = half(65, 135, -0.006, 0.088, box); return { svg: on(p, under(bell(100, 10), p, 65, t, red) + line(at(p, t, 0), at(p, t, 0.088), { color: orange, width: 2 }) + curve(bell(100, 10), p, red)), point: at(p, t, 0), read: p.toX }; } },
    ],
    facts: (t) => both(["מתחת לציון, סטייה 5", "מתחת לציון, סטייה 10"], [`${(100 * Z.cdf((t - 100) / 5)).toFixed(1)}%`, `${(100 * Z.cdf((t - 100) / 10)).toFixed(1)}%`]),
  },
  {
    id: "t-normal", title: "נורמלית לעומת t", about: "הזנבות האדומים הם 5% בשתיהן. איפה הם מתחילים?", group: G.prob, profiles: ["prob"],
    slider: { label: "דרגות חופש", min: 1, max: 40, step: 1, start: 4 },
    sides: [
      { title: "נורמלית", latex: "N(0,1)", draw: critical(null, blue) },
      { title: "t", latex: "t_k", draw: (t, box) => critical(t, purple)(t, box) },
    ],
    facts: (t) => both(["הערך הקריטי, נורמלית", "הערך הקריטי, t"], [Z.quantile(0.975), student(t).quantile(0.975)]),
  },
  {
    id: "confidence", title: "רווח סמך 95% לעומת 99%", about: "אותם 20 מדגמים. הקו הירוק הוא התוחלת, ואדום הוא רווח שפספס אותה", group: G.prob, profiles: ["prob"],
    slider: { label: "גודל המדגם n", min: 5, max: 60, step: 1, start: 16 },
    sides: [
      { title: "ביטחון 95%", draw: intervals(1.96, blue) },
      { title: "ביטחון 99%", draw: intervals(2.576, purple) },
    ],
    facts: (t) => [...both(["אורך הרווח, 95%", "אורך הרווח, 99%"], [(39.2) / Math.sqrt(t), 51.52 / Math.sqrt(t)], 2), fact("missed", "פספסו", `${misses(t, 1.96)} מול ${misses(t, 2.576)}`)],
  },
  {
    id: "throw", title: "זריקה ב-30° לעומת 60°", about: "אותה מהירות, 20 מטר לשנייה. מי מגיע רחוק יותר?", group: G.phys, profiles: ["mech"],
    slider: { label: "הזמן", min: 0, max: 3.5, step: 0.05, start: 1, text: (t) => `${Number(t.toFixed(2))} שנ׳` },
    sides: [
      { title: "30°", draw: throwAt(30, blue) },
      { title: "60°", draw: throwAt(60, red) },
    ],
    facts: () => [...both(["הטווח ב-30°", "הטווח ב-60°"], [`${(20 * Math.sqrt(3)).toFixed(1)} מ׳`, `${(20 * Math.sqrt(3)).toFixed(1)} מ׳`]), fact("tall", "הגובה המרבי", "5 מ׳ מול 15 מ׳"), fact("time", "זמן המעוף", "2 שנ׳ מול 3.46 שנ׳")],
  },
  {
    id: "speed", title: "מהירות קבועה לעומת תאוצה קבועה", about: "גרף המקום של כל אחד. המשיק הוא המהירות", group: G.phys, profiles: ["mech"],
    slider: { label: "הזמן", min: 0, max: 6, step: 0.1, start: 2, text: (t) => `${Number(t.toFixed(1))} שנ׳` },
    sides: [
      { title: "מהירות קבועה", latex: "x=10t", draw: moving((t) => 10 * t, [-0.5, 6.5, -8, 78], blue, tangentTo((t) => 10 * t, () => 10, orange)) },
      { title: "תאוצה קבועה", latex: "x=2t^2", draw: moving((t) => 2 * t * t, [-0.5, 6.5, -8, 78], red, tangentTo((t) => 2 * t * t, (t) => 4 * t, orange)) },
    ],
    facts: (t) => [fact("places", "המקומות", `${Number((10 * t).toFixed(2))} מ׳ מול ${Number((2 * t * t).toFixed(2))} מ׳`), fact("speeds", "המהירויות", `10 מול ${Number((4 * t).toFixed(2))} מ׳/שנ׳`)],
  },
  {
    id: "capacitor", title: "טעינת קבל לעומת פריקה", about: "כמה זמן לוקח להגיע ל-63%, ומתי הטעינה כמעט מלאה", group: G.phys, profiles: ["elec"],
    slider: { label: "הזמן ב-τ", min: 0, max: 5, step: 0.1, start: 1, text: (t) => `${Number(t.toFixed(1))}τ` },
    sides: [
      { title: "טעינה", latex: r`V_C=V(1-e^{-t/\tau})`, draw: moving(charge, [-0.4, 5.4, -0.1, 1.15], blue, drop(charge)) },
      { title: "פריקה", latex: r`V_C=Ve^{-t/\tau}`, draw: moving((t) => Math.exp(-t), [-0.4, 5.4, -0.1, 1.15], red, drop((t) => Math.exp(-t))) },
    ],
    facts: (t) => both(["המתח בטעינה", "המתח בפריקה"], [`${(100 * charge(t)).toFixed(1)}%`, `${(100 * Math.exp(-t)).toFixed(1)}%`]),
  },
  {
    id: "damping", title: "ריסון חלש לעומת קריטי", about: "מי חוזר מהר יותר לאפס, ומי עובר לצד השני", group: G.phys, profiles: ["mech", "ode"],
    slider: { label: "הזמן", min: 0, max: 20, step: 0.1, start: 4 },
    sides: [
      { title: "ריסון חלש", latex: r`y''+0.2y'+y=0`, draw: moving(damped(0.1), [-1, 21, -1.15, 1.15], blue, drop(damped(0.1))) },
      { title: "ריסון קריטי", latex: r`y''+2y'+y=0`, draw: moving(damped(1), [-1, 21, -1.15, 1.15], red, drop(damped(1))) },
    ],
    facts: (t) => both(["y בריסון חלש", "y בריסון קריטי"], [damped(0.1)(t), damped(1)(t)]),
  },
  {
    id: "logistic", title: "גדילה חופשית לעומת גדילה עם גבול", about: "בהתחלה הן נראות אותו דבר. מתי הן נפרדות?", group: G.more, profiles: ["ode"],
    slider: { label: "הזמן", min: 0, max: 6, step: 0.1, start: 1 },
    sides: [
      { title: "מעריכית", latex: "y'=y", draw: moving(growing, [-0.5, 6.5, -1, 13], blue, drop(growing)) },
      { title: "לוגיסטית", latex: r`y'=y\left(1-\frac{y}{10}\right)`, draw: moving(limited, [-0.5, 6.5, -1, 13], red, (t, p) => line(at(p, -1, 10), at(p, 7, 10), { color: green, dashed: true, width: 1.6 }) + drop(limited)(t, p)) },
    ],
    facts: (t) => both(["y בגדילה חופשית", "y בגדילה עם גבול"], [growing(t), limited(t)]),
  },
  {
    id: "order", title: "AB לעומת BA", about: "אותן שתי פעולות בסדר הפוך: סיבוב ב-90° ומתיחה פי 2 לרוחב", group: G.lin, profiles: ["al"],
    slider: { label: "השלב", min: 0, max: 2, step: 0.05, start: 2, text: (t) => (t <= 0 ? "לפני" : t <= 1 ? "הפעולה הראשונה" : "הפעולה השנייה") },
    sides: [
      { title: "קודם סיבוב, אחר כך מתיחה", draw: shape(true, blue) },
      { title: "קודם מתיחה, אחר כך סיבוב", draw: shape(false, red) },
    ],
    facts: () => both(["לאן עובר (1, 0), סיבוב קודם", "לאן עובר (1, 0), מתיחה קודם"], ["(0, 1)", "(0, 2)"]),
  },
  {
    id: "levels", title: "קערה לעומת אוכף", about: "קווי הגובה של שני משטחים, באותו גובה c", group: G.more, profiles: ["calc2"],
    slider: { label: "c", min: -6, max: 8, step: 0.5, start: 4 },
    sides: [
      { title: "קערה", latex: "x^2+y^2=c", draw: levelMap(true, blue) },
      { title: "אוכף", latex: "x^2-y^2=c", draw: levelMap(false, red) },
    ],
    facts: (c) => both(["קו הגובה בקערה", "קו הגובה באוכף"], [c < 0 ? "אין" : c === 0 ? "נקודה" : `מעגל ברדיוס ${rounded(Math.sqrt(c), 2)}`, c === 0 ? "שני ישרים" : c > 0 ? "היפרבולה לרוחב" : "היפרבולה לגובה"]),
  },
];

export const pairOf = (id: string): Pair => PAIRS.find((p) => p.id === id) ?? PAIRS[0];

/** The pairs by subject, those of the lesson's profile first. A closed profile gets only its own. */
export function pairGroups(profile: ProfileId, closed: boolean): { title: string; mine: boolean; pairs: Pair[] }[] {
  const mine = PAIRS.filter((p) => p.profiles.includes(profile));
  const rest = closed ? [] : PAIRS.filter((p) => !mine.includes(p));
  const groups = (list: readonly Pair[], own: boolean) => [...new Set(list.map((p) => p.group))].map((title) => ({ title, mine: own, pairs: list.filter((p) => p.group === title) }));
  return [...groups(mine, true), ...groups(rest, false)];
}
