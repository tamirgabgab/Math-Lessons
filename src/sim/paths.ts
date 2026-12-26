import { decide } from "../approach/solve";
import { readProblem } from "../approach/base";
import { decimal, nice } from "../draw/nice";
import { evaluate } from "../investigate/expr";
import { tex } from "../multi/common";
import { field, level, levels, type Fn2 } from "./contour";
import { pickExample, type Example } from "./examples";
import { axes, clipped, exactly, planeOf, toY, type Box, type Plane } from "./plane";
import { circle, dot, formula, INK, path, poly, text, type P } from "./svg";
import type { Sim } from "./types";

/** A function of two variables near a point: the way in decides what the values go to. */
type State = { f: string; at: string; shape: "line" | "up" | "side"; angle: number; k: number; t: number; fan: boolean };

const r = String.raw;
const EXAMPLES: Example<State>[] = [
  { title: "xy/(x² + y²), תלוי בכיוון", against: true, state: { f: r`\frac{xy}{x^2+y^2}`, at: "(0,0)", shape: "line", angle: 45 } },
  { title: "x²y/(x⁴ + y²), ישרים לא מספיקים", against: true, state: { f: r`\frac{x^2y}{x^4+y^2}`, at: "(0,0)", shape: "up", k: 1 } },
  { title: "x²y/(x² + y²), יש גבול", state: { f: r`\frac{x^2y}{x^2+y^2}`, at: "(0,0)", shape: "line", angle: 45 } },
  { title: "sin(x² + y²)/(x² + y²)", state: { f: r`\frac{\sin(x^2+y^2)}{x^2+y^2}`, at: "(0,0)", shape: "line", angle: 30 } },
  { title: "(x² − y²)/(x² + y²)", against: true, state: { f: r`\frac{x^2-y^2}{x^2+y^2}`, at: "(0,0)", shape: "line", angle: 20 } },
  { title: "xy²/(x² + y⁴), מסלול x = ky²", against: true, state: { f: r`\frac{xy^2}{x^2+y^4}`, at: "(0,0)", shape: "side", k: 1 } },
];
const LEFT: Box = { x: 14, y: 46, w: 306, h: 306 };
const RIGHT: Box = { x: 366, y: 46, w: 258, h: 306 };
const SHADES = ["#74c0fc", "#66d9e8", "#63e6be", "#8ce99a", "#c0eb75", "#ffe066", "#ffc078", "#ffa8a8"];

interface Scene { f: Fn2; latex: string; whole: string; map: string; p: Plane; q: Plane; at: [number, number]; names: [string, string] }
const known = new Map<string, Scene>();
function scene(s: State): Scene {
  const key = `${s.f}|${s.at}`;
  const old = known.get(key);
  if (old) return old;
  const problem = readProblem(s.f, s.at, "");
  const f: Fn2 = (x, y) => evaluate(problem.F, { x, y });
  const p = planeOf(-1.08, 1.08, -1.08, 1.08, LEFT);
  // an even number of cells would put a corner on the point itself
  const grid = field(f, { left: p.left, right: p.right, bottom: p.bottom, top: p.top, nx: 91, ny: 91 });
  const cuts = levels(grid);
  const map = cuts.map((c, i) => {
    const d = level(grid, c).map((chain) => chain.map(([x, y], j) => `${j ? "L" : "M"}${p.X(x).toFixed(1)} ${p.Y(y).toFixed(1)}`).join("")).join("");
    return d ? path(d, { color: SHADES[Math.round((i * (SHADES.length - 1)) / Math.max(1, cuts.length - 1))], width: 1.8 }) : "";
  }).join("");
  // the heights that most of the picture has
  const values = Array.from({ length: 900 }, (_, i) => { const a = i * 2.39996; const d = Math.sqrt((i + 0.5) / 900); return f(d * Math.cos(a), d * Math.sin(a)); }).filter(Number.isFinite).sort((a, b) => a - b);
  let [low, high] = [values[Math.floor(values.length * 0.03)] ?? -1, values[Math.floor(values.length * 0.97)] ?? 1];
  low = Math.min(low, 0);
  high = Math.max(high, 0);
  const pad = (high - low) * 0.12 || 1;
  let whole = "לא הוכרע";
  try {
    const { limit } = decide(problem.F, problem.names);
    whole = limit === null ? "לא קיים" : limit === Infinity ? "∞" : limit === -Infinity ? "−∞" : exactly(limit);
  } catch {
    // the simulation shows the values also when the limit isn't decided
  }
  if (known.size > 24) known.clear();
  const made: Scene = { f, latex: `f(x,y)=${tex(problem.f)}`, whole, map, p, q: planeOf(-0.04, 1.04, low - pad, high + pad, RIGHT), at: problem.at, names: problem.names };
  known.set(key, made);
  return made;
}

/** The place on the path, t = 1 far and t = 0 at the point. */
const place = (shape: State["shape"], v: number, t: number): [number, number] => {
  if (shape === "line") { const a = (v * Math.PI) / 180; return [t * Math.cos(a), t * Math.sin(a)]; }
  return shape === "up" ? [t, v * t * t] : [v * t * t, t];
};
const own = (s: State) => (s.shape === "line" ? s.angle : s.k);
/** Where the values go on the path. */
function goes(f: Fn2, s: State): number | null {
  const at = (t: number) => f(...place(s.shape, own(s), t));
  const [a, b, c] = [at(1e-2), at(1e-3), at(1e-4)];
  if (![a, b, c].every(Number.isFinite)) return null;
  if (Math.abs(c) > 5 * Math.abs(b) && Math.abs(b) > 5 * Math.abs(a)) return Math.sign(c) * Infinity;
  const L = c + (c - b) / 9;
  if (Math.abs(c - b) > 0.02 * (1 + Math.abs(b)) || Math.abs(b - a) > 0.3 * (1 + Math.abs(a))) return null;
  return Math.abs(L) < 1e-4 ? 0 : L;
}
const said = (v: number) => { const n = nice(v); return n.exact ? n.text : `≈ ${decimal(v, 3).text}`; };
const nameOf = (s: State, [x, y]: [string, string]) => {
  if (s.shape !== "line") { const [a, b] = s.shape === "up" ? [y, x] : [x, y]; return s.k === 0 ? `${a}=0` : `${a}=${s.k === 1 ? "" : s.k === -1 ? "-" : decimal(s.k, 2).text}${b}^2`; }
  if (s.angle % 180 === 90) return `${x}=0`;
  const m = Math.tan((s.angle * Math.PI) / 180);
  const n = Math.abs(m) < 1e-9 ? 0 : m;
  return n === 0 ? `${y}=0` : `${y}=${Math.abs(n - 1) < 1e-9 ? "" : Math.abs(n + 1) < 1e-9 ? "-" : decimal(n, 2).text}${x}`;
};

export const pathsSim: Sim<State> = {
  id: "paths",
  title: "מסלולים אל נקודה",
  about: "מתקרבים לנקודה בכיוונים שונים, ורואים אם ערכי הפונקציה שואפים לאותו מספר",
  play: "מסובב את כיוון ההתקרבות",
  initial: { f: r`\frac{xy}{x^2+y^2}`, at: "(0,0)", shape: "line", angle: 45, k: 1, t: 0.7, fan: true },
  draw(s) {
    const w = scene(s);
    const { p, q, f } = w;
    const on = (v: number, t: number) => { const [x, y] = place(s.shape, v, t); return [p.X(x), p.Y(y)] as P; };
    const curve = (v: number) => {
      const chains: P[][] = [[]];
      for (let i = 0; i <= 120; i++) {
        const t = 0.002 + (0.998 * i) / 120;
        const z = f(...place(s.shape, v, t));
        if (Number.isFinite(z) && Math.abs(q.Y(z)) < 5000) chains[chains.length - 1].push([q.X(t), q.Y(z)]); else if (chains[chains.length - 1].length) chains.push([]);
      }
      return chains.filter((c) => c.length > 1);
    };
    const v = own(s);
    const others = !s.fan ? [] : s.shape === "line" ? Array.from({ length: 12 }, (_, i) => i * 30) : [-3, -2, -1, -0.5, 0, 0.5, 1, 2, 3];
    const z = f(...place(s.shape, v, s.t));
    const L = goes(f, s);
    const spot = on(v, s.t);
    const far = s.shape === "line" ? 1 : Math.min(1, Math.sqrt(1 / Math.max(1, Math.abs(s.k))));
    const end = on(v, far);
    const [x, y] = w.names;
    const inside = (n: number) => Math.min(RIGHT.y + RIGHT.h, Math.max(RIGHT.y, n));
    return {
      svg: [
        clipped(w.map, LEFT),
        axes(p),
        clipped([
          ...others.map((o) => poly(Array.from({ length: 31 }, (_, i) => on(o, i / 30)), { color: INK.soft, width: 1.2, opacity: 0.55 })),
          poly(Array.from({ length: 61 }, (_, i) => on(v, i / 60)), { color: INK.red, width: 3.5 }),
        ].join(""), LEFT),
        circle([p.X(0), p.Y(0)], 5, { color: INK.line, fill: "#ffffff", width: 2 }),
        axes(q),
        clipped([...others.flatMap((o) => curve(o).map((c) => poly(c, { color: INK.soft, width: 1.2, opacity: 0.55 }))), ...curve(v).map((c) => poly(c, { color: INK.red, width: 3.5 }))].join(""), RIGHT),
        L !== null && Number.isFinite(L) ? circle([q.X(0), inside(q.Y(L))], 6, { color: INK.red, fill: "#ffffff", width: 2.5 }) : "",
        Number.isFinite(z) ? dot([q.X(s.t), inside(q.Y(z))], INK.blue, 6) : "",
        formula(LEFT.x, 6, w.latex, INK.line, 18),
        formula(RIGHT.x + 60, 10, nameOf(s, w.names), INK.red, 18),
        text(RIGHT.x + RIGHT.w / 2, RIGHT.y + RIGHT.h + 18, "הערך של f לאורך המסלול, לפי המרחק מהנקודה", { size: 13, color: INK.soft }),
        x === "u" ? text(LEFT.x + LEFT.w / 2, LEFT.y + LEFT.h + 18, `${x}, ${y}: המרחק מהנקודה בכל ציר`, { size: 13, color: INK.soft }) : "",
      ].join(""),
      handles: [
        { id: "u", label: "כיוון ההתקרבות", x: end[0], y: end[1], color: INK.red },
        { id: "p", label: "הנקודה על המסלול", x: spot[0], y: Math.min(LEFT.y + LEFT.h, Math.max(LEFT.y, spot[1])), color: INK.blue },
      ],
      facts: [
        { id: "f", label: "הערך בנקודה הכחולה", value: Number.isFinite(z) ? said(z) : "לא מוגדר" },
        { id: "along", label: "הגבול לאורך המסלול", value: L === null ? "אין" : Number.isFinite(L) ? said(L) : L > 0 ? "∞" : "−∞" },
        { id: "whole", label: "הגבול של f", value: w.whole },
      ],
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["f", "at"], "פונקציה שלי"),
    { kind: "tools", label: "המסלול", value: s.shape, options: [["line", "ישר"], ["up", "y = kx²"], ["side", "x = ky²"]], set: (shape) => ({ ...s, shape: shape as State["shape"] }) },
    s.shape === "line"
      ? { kind: "slider", label: "הכיוון", value: s.angle, text: `${s.angle}°`, min: 0, max: 360, step: 5, set: (angle) => ({ ...s, angle }) }
      : { kind: "slider", label: "k", value: s.k, text: decimal(s.k, 2).text, min: -3, max: 3, step: 0.25, set: (k) => ({ ...s, k }) },
    { kind: "slider", label: "המרחק מהנקודה", value: s.t, text: decimal(s.t, 2).text, min: 0.02, max: 1, step: 0.02, set: (t) => ({ ...s, t }) },
    { kind: "check", label: "עוד מסלולים ברקע", value: s.fan, set: (fan) => ({ ...s, fan }) },
    { kind: "text", label: "הפונקציה f(x, y)", value: s.f, wide: true, set: (f) => ({ ...s, f }) },
    { kind: "text", label: "הנקודה", value: s.at, set: (at) => ({ ...s, at }) },
  ],
  drag(s, handle, px, py) {
    const { p } = scene(s);
    const [x, y] = [p.toX(px), toY(p, py)];
    if (handle === "p") {
      const [a, b] = place(s.shape, own(s), 1);
      const t = s.shape === "line" ? x * a + y * b : s.shape === "up" ? x : y;
      return { ...s, t: Math.min(1, Math.max(0.02, Math.round(t * 50) / 50)) };
    }
    if (s.shape === "line") return { ...s, angle: ((Math.round((Math.atan2(y, x) * 180) / Math.PI / 5) * 5) % 360 + 360) % 360 };
    const [along, up] = s.shape === "up" ? [x, y] : [y, x];
    const k = up / Math.max(0.15, along) ** 2;
    return { ...s, k: Math.min(3, Math.max(-3, Math.round(k * 4) / 4)) };
  },
  start: (s) => (s.shape === "line" ? { ...s, angle: s.angle >= 360 ? 0 : s.angle } : { ...s, k: s.k >= 3 ? -3 : s.k }),
  step(s, dt) {
    if (s.shape === "line") return s.angle + 30 * dt >= 360 ? { state: { ...s, angle: 360 }, done: true } : { state: { ...s, angle: s.angle + 30 * dt }, done: false };
    return s.k + 0.6 * dt >= 3 ? { state: { ...s, k: 3 }, done: true } : { state: { ...s, k: s.k + 0.6 * dt }, done: false };
  },
};
