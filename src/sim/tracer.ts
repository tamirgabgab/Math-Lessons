import { readPath } from "../fields/common";
import { readPolar } from "../curves/polar";
import { derive, evaluate, type Expr } from "../investigate/expr";
import { need, nice, readNumber } from "../draw/nice";
import { pickExample, type Example } from "./examples";
import { axes, clipped, exactly, planeOf, rounded, toY, type Plane } from "./plane";
import { circle, dot, formula, INK, line, ltr, poly, text, type P } from "./svg";
import type { Control, Sim } from "./types";

/** A point draws a curve x(t), y(t) or r(θ). A cycloid and its relatives also show the wheel that draws them. */
type State = { kind: string; latex: string; from: string; to: string; t: number; tangent: boolean; area: boolean; wheel: string };
const r = String.raw;
const TAU = 2 * Math.PI;
const EXAMPLES: Example<State>[] = [
  { title: "ציקלואידה: גלגל שמתגלגל על ישר", state: { kind: "xy", latex: r`(t-\sin t,1-\cos t)`, from: "0", to: "4π", t: 4, wheel: "line" } },
  { title: "קרדיואידה: גלגל סביב גלגל", state: { kind: "xy", latex: r`(2\cos t-\cos 2t,2\sin t-\sin 2t)`, from: "0", to: "2π", t: 2, wheel: "out" } },
  { title: "אסטרואידה: גלגל בתוך גלגל", state: { kind: "xy", latex: r`(\cos^3 t,\sin^3 t)`, from: "0", to: "2π", t: 1, wheel: "in" } },
  { title: "אליפסה", state: { kind: "xy", latex: r`(3\cos t,2\sin t)`, from: "0", to: "2π", t: 1, wheel: "none" } },
  { title: "עקומה שחותכת את עצמה", state: { kind: "xy", latex: "(t^2,t^3-3t)", from: "-2", to: "2", t: 0.6, wheel: "none" } },
  { title: "ליסז׳ו", state: { kind: "xy", latex: r`(\sin 3t,\sin 2t)`, from: "0", to: "2π", t: 1, wheel: "none" } },
  { title: "קוטבית: קרדיואידה", state: { kind: "polar", latex: r`r=1+\cos\theta`, from: "0", to: "2π", t: 1, wheel: "none" } },
  { title: "קוטבית: לימסון עם לולאה", state: { kind: "polar", latex: r`r=1+2\cos\theta`, from: "0", to: "2π", t: 2.6, wheel: "none" } },
  { title: "קוטבית: ורד עם 3 עלים", state: { kind: "polar", latex: r`r=2\cos 3\theta`, from: "0", to: "π", t: 0.7, wheel: "none" } },
  { title: "קוטבית: ורד עם 4 עלים", state: { kind: "polar", latex: r`r=2\sin 2\theta`, from: "0", to: "2π", t: 2, wheel: "none" } },
  { title: "קוטבית: ספירלה", state: { kind: "polar", latex: r`r=\frac{\theta}{2}`, from: "0", to: "4π", t: 7, wheel: "none" } },
];
interface Known { x: (t: number) => number; y: (t: number) => number; dx: (t: number) => number; dy: (t: number) => number; R: ((t: number) => number) | null; from: number; to: number; plane: Plane; tex: string }
const cache = new Map<string, Known>();
const N = 480;
function known(s: State): Known {
  const key = [s.kind, s.latex, s.from, s.to, s.wheel].join("|");
  const old = cache.get(key);
  if (old) return old;
  const [from, to] = [need(s.from, "מ-"), need(s.to, "עד")];
  if (!(from < to)) throw new Error("הטווח צריך להיות מהקטן לגדול");
  const v = s.kind === "polar" ? "θ" : "t";
  const fn = (e: Expr) => (t: number) => evaluate(e, { [v]: t });
  let k: Omit<Known, "plane" | "from" | "to" | "tex">;
  if (s.kind === "polar") {
    const e = readPolar(s.latex);
    const [R, D] = [fn(e), fn(derive(e, "θ"))];
    k = { R, x: (t) => R(t) * Math.cos(t), y: (t) => R(t) * Math.sin(t), dx: (t) => D(t) * Math.cos(t) - R(t) * Math.sin(t), dy: (t) => D(t) * Math.sin(t) + R(t) * Math.cos(t) };
  } else {
    const [a, b] = readPath(s.latex, 2);
    k = { R: null, x: fn(a), y: fn(b), dx: fn(derive(a, "t")), dy: fn(derive(b, "t")) };
  }
  const ps = Array.from({ length: N + 1 }, (_, i) => { const t = from + ((to - from) * i) / N; return [k.x(t), k.y(t)] as const; }).filter(([a, b]) => Number.isFinite(a + b) && Math.hypot(a, b) < 60);
  if (ps.length < 10) throw new Error("העקומה לא מוגדרת בטווח הזה");
  const wheel = s.wheel === "line" ? [[-1.2, -0.3], [to + 1.2, 2.2]] : s.wheel === "out" ? [[-3, -3], [3, 3]] : s.wheel === "in" ? [[-1, -1], [1, 1]] : [[0, 0]];
  const all = [...ps, ...wheel];
  const [x0, x1, y0, y1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  // the same length on both axes, so that a circle looks like one
  const ratio = 592 / 346;
  const high = Math.max((y1 - y0) * 1.16, ((x1 - x0) * 1.08) / ratio, 0.5);
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const made: Known = { ...k, from, to, plane: planeOf(cx - (high * ratio) / 2, cx + (high * ratio) / 2, cy - high / 2, cy + high / 2), tex: s.kind === "polar" ? `r=${s.latex.split("=").pop()}` : r`\left(x,\,y\right)=${s.latex}` };
  if (cache.size > 12) cache.clear();
  cache.set(key, made);
  return made;
}
const point = (k: Known, t: number): P => [k.plane.X(k.x(t)), k.plane.Y(k.y(t))];
function trace(k: Known, from: number, to: number): P[] {
  const n = Math.max(2, Math.ceil((N * (to - from)) / (k.to - k.from)));
  return Array.from({ length: n + 1 }, (_, i) => point(k, from + ((to - from) * i) / n)).filter(([a, b]) => Number.isFinite(a + b) && Math.abs(a) < 4000 && Math.abs(b) < 4000);
}
function sum(g: (t: number) => number, from: number, to: number) {
  const n = 1200;
  let s = 0;
  for (let i = 0; i < n; i++) s += g(from + ((to - from) * (i + 0.5)) / n);
  return (s * (to - from)) / n;
}
/** The wheel, its centre and the fixed circle. */
function wheelOf(s: State, k: Known, t: number): string {
  const { X, Y } = k.plane;
  const unit = X(1) - X(0);
  const P_ = point(k, t);
  const draw = (x: number, y: number, R: number) => circle([X(x), Y(y)], R * unit, { color: INK.orange, width: 2 }) + line([X(x), Y(y)], P_, { color: INK.orange, width: 2 }) + dot([X(x), Y(y)], INK.orange, 3);
  if (s.wheel === "line") return draw(t, 1, 1);
  if (s.wheel === "out") return circle([X(0), Y(0)], unit, { color: INK.soft, width: 2 }) + draw(2 * Math.cos(t), 2 * Math.sin(t), 1);
  if (s.wheel === "in") return circle([X(0), Y(0)], unit, { color: INK.soft, width: 2 }) + draw(0.75 * Math.cos(t), 0.75 * Math.sin(t), 0.25);
  return "";
}
const num = (v: number) => rounded(v, 2).replace("≈ ", "");

export const tracerSim: Sim<State> = {
  id: "tracer",
  title: "נקודה שמציירת עקומה",
  about: "עקומה פרמטרית או קוטבית שנבנית מנקודה אחת, עם המשיק, האורך והשטח שנוצרו עד עכשיו",
  play: "מזיזה את הנקודה לאורך העקומה",
  initial: { kind: "xy", latex: r`(t-\sin t,1-\cos t)`, from: "0", to: "4π", t: 4, tangent: true, area: false, wheel: "line" },
  draw(s) {
    const k = known(s);
    const t = Math.max(k.from, Math.min(k.to, s.t));
    const { X, Y } = k.plane;
    const O: P = [X(0), Y(0)];
    const p = point(k, t);
    const [dx, dy] = [k.dx(t), k.dy(t)];
    const speed = Math.hypot(dx, dy);
    const v = s.kind === "polar" ? "θ" : "t";
    const so = trace(k, k.from, t);
    const long = 90 / (speed || 1);
    const R = k.R?.(t);
    // the direction of the angle, also when r is negative
    const ray = R === undefined ? "" : line(O, [O[0] + 1000 * Math.cos(t), O[1] - 1000 * Math.sin(t)], { color: INK.soft, width: 1.5, dashed: true }) + line(O, p, { color: R < 0 ? INK.purple : INK.green, width: 3 });
    const swept = s.area && so.length > 1 ? poly([...(s.kind === "polar" ? [O] : [[so[0][0], Y(0)] as P]), ...so, ...(s.kind === "polar" ? [] : [[p[0], Y(0)] as P])], { fill: "#d0ebff", color: "transparent", width: 0 }, true) : "";
    const length = sum((u) => Math.hypot(k.dx(u), k.dy(u)), k.from, t);
    const area = s.kind === "polar" ? sum((u) => k.R!(u) ** 2 / 2, k.from, t) : sum((u) => k.y(u) * k.dx(u), k.from, t);
    return {
      svg: [
        axes(k.plane),
        clipped([
          swept,
          poly(trace(k, k.from, k.to), { color: "#ced4da", width: 2 }),
          wheelOf(s, k, t),
          ray,
          poly(so, { color: INK.blue, width: 3.5 }),
          s.tangent && speed > 1e-6 ? line([p[0] - long * dx, p[1] + long * dy], [p[0] + long * dx, p[1] - long * dy], { color: INK.red, width: 2.5 }) : "",
        ].join("")),
        formula(32, 18, k.tex, INK.blue, 16),
        speed < 1e-6 && s.tangent ? text(604, 24, "שתי הנגזרות מתאפסות: אין כאן כיוון מהנוסחה", { size: 14, color: INK.red, anchor: "end" }) : "",
      ].join(""),
      handles: [{ id: "p", label: "הנקודה שמציירת", x: p[0], y: p[1], color: INK.red }],
      facts: [
        { id: "at", label: `הנקודה כש-${ltr(`${v} = ${nice(t, 2).text}`)}`, value: ltr(`${R === undefined ? "" : `r = ${num(R)},  `}(${num(k.x(t))}, ${num(k.y(t))})`) },
        { id: "slope", label: "שיפוע המשיק", value: speed < 1e-6 ? "לא מוגדר מהנוסחה" : Math.abs(dx) < 1e-6 * speed ? "המשיק אנכי" : ltr(rounded(dy / dx, 3)) },
        { id: "length", label: "אורך הדרך עד עכשיו", value: exactly(length) },
        { id: "area", label: s.kind === "polar" ? "השטח שהקרן עברה (½∫r²dθ)" : "השטח עם סימן מתחת לעקומה (∫y dx)", value: ltr(exactly(area)) },
      ],
      hint: R !== undefined && R < 0 ? "r שלילי: הנקודה נמצאת בצד ההפוך לכיוון של הזווית" : "גוררים את הנקודה לאורך העקומה, או מפעילים",
    };
  },
  controls: (s) => {
    let ends: [number, number] = [0, TAU];
    try { const k = known(s); ends = [k.from, k.to]; } catch { /* the note of the drawing says what is wrong */ }
    const polar = s.kind === "polar";
    return [
      pickExample(s, EXAMPLES, ["kind", "latex"], "עקומה שלי"),
      { kind: "choice", label: "סוג", value: s.kind, options: [["xy", "פרמטרית"], ["polar", "קוטבית"]], set: (kind) => (kind === s.kind ? s : { ...s, ...EXAMPLES[kind === "polar" ? 6 : 0].state, kind }) },
      { kind: "text", label: polar ? "r לפי θ" : "(x(t), y(t))", value: s.latex, wide: true, set: (latex) => ({ ...s, latex, wheel: "none" }) },
      { kind: "text", label: "מ-", value: s.from, set: (from) => ({ ...s, from }) },
      { kind: "text", label: "עד", value: s.to, set: (to) => ({ ...s, to }) },
      { kind: "slider", label: polar ? "הזווית θ" : "הפרמטר t", value: Math.max(ends[0], Math.min(ends[1], s.t)), text: nice(s.t, 2).text, min: ends[0], max: ends[1], step: (ends[1] - ends[0]) / 240, set: (t) => ({ ...s, t }) },
      { kind: "check", label: "משיק", value: s.tangent, set: (tangent) => ({ ...s, tangent }) },
      { kind: "check", label: "שטח", value: s.area, set: (area) => ({ ...s, area }) },
    ] as Control<State>[];
  },
  drag(s, _id, sx, sy) {
    const k = known(s);
    const [x, y] = [k.plane.toX(sx), toY(k.plane, sy)];
    // the closest point, and among equals the one that is closest in time, so that a crossing is passed straight
    let [best, at] = [Infinity, s.t];
    for (let i = 0; i <= 960; i++) {
      const t = k.from + ((k.to - k.from) * i) / 960;
      const far = Math.hypot(k.x(t) - x, k.y(t) - y) + (0.04 * (k.plane.top - k.plane.bottom) * Math.abs(t - s.t)) / (k.to - k.from);
      if (far < best) [best, at] = [far, t];
    }
    return { ...s, t: at };
  },
  start: (s) => { const to = readNumber(s.to) ?? 0; return s.t >= to - 1e-9 ? { ...s, t: readNumber(s.from) ?? 0 } : s; },
  step(s, dt) {
    const k = known(s);
    const t = s.t + (dt * (k.to - k.from)) / 8;
    return t >= k.to ? { state: { ...s, t: k.to }, done: true } : { state: { ...s, t }, done: false };
  },
};
