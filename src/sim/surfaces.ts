import { evaluate, type Expr } from "../investigate/expr";
import { partial, readConstraint, readSurface, tex } from "../multi/common";
import { nice } from "../draw/nice";
import { field, level, levels, type Field, type Fn2 } from "./contour";
import { pickExample, type Example } from "./examples";
import { arrow } from "./linear";
import { axes, clipped, exactly, planeOf, rounded, snap, toY, type Box, type Plane } from "./plane";
import { dot, formula, INK, line, path, poly, text, type P } from "./svg";
import type { Sim } from "./types";

/** Two simulations about functions of two variables: the gradient on the level curves, and an extreme value under a constraint. */
export interface Surface { expr: Expr; f: Fn2; grad: (x: number, y: number) => P; latex: string }
const known = new Map<string, Surface>();
const make = (expr: Expr): Surface => {
  const [fx, fy] = [partial(expr, "x"), partial(expr, "y")];
  return { expr, f: (x, y) => evaluate(expr, { x, y }), grad: (x, y) => [evaluate(fx, { x, y }), evaluate(fy, { x, y })], latex: tex(expr) };
};
export function surface(latex: string): Surface {
  let s = known.get(latex);
  if (!s) known.set(latex, (s = make(readSurface(latex))));
  return s;
}
const bounds = new Map<string, Surface & { c: number }>();
function constraint(latex: string) {
  let s = bounds.get(latex);
  if (!s) {
    const { g, c } = readConstraint(latex);
    bounds.set(latex, (s = { ...make(g), c }));
  }
  return s;
}

/** Axes with the same unit on both, or a right angle wouldn't look right. */
export const square = (box: Box, size: number): Plane => planeOf(-size, size, (-size * box.h) / box.w, (size * box.h) / box.w, box);
const gridOf = (p: Plane, n: number) => ({ left: p.left, right: p.right, bottom: p.bottom, top: p.top, nx: n, ny: Math.round((n * p.box.h) / p.box.w) });
export const cached = <T>() => {
  const kept = new Map<string, T>();
  return (key: string, get: () => T): T => {
    if (!kept.has(key)) {
      // moving a slider must not collect pictures forever
      if (kept.size > 40) kept.clear();
      kept.set(key, get());
    }
    return kept.get(key)!;
  };
};
const fields = cached<{ field: Field; map: string; steep: number }>();

export const SHADES = ["#74c0fc", "#66d9e8", "#63e6be", "#8ce99a", "#c0eb75", "#ffe066", "#ffc078", "#ffa8a8"];
const chainsPath = (chains: P[][], p: Plane, color: string, width: number, dashed = false) => {
  const d = chains.map((c) => c.map(([x, y], i) => `${i ? "L" : "M"}${p.X(x).toFixed(1)} ${p.Y(y).toFixed(1)}`).join("")).join("");
  return d ? path(d, { color, width, dashed }) : "";
};
/** The level curves of f, from blue (low) to red (high), and how long a typical gradient is. */
export const mapOf = (latex: string, p: Plane, size: number) => fields(`${latex}|${size}|${p.box.w}`, () => {
  const s = surface(latex);
  const whole = field(s.f, gridOf(p, 96));
  const at = levels(whole);
  const lengths: number[] = [];
  for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
    const n = Math.hypot(...s.grad(p.left + ((p.right - p.left) * i) / 12, p.bottom + ((p.top - p.bottom) * j) / 12));
    if (Number.isFinite(n)) lengths.push(n);
  }
  lengths.sort((a, b) => a - b);
  return { field: whole, map: at.map((c, i) => chainsPath(level(whole, c), p, SHADES[Math.round((i * (SHADES.length - 1)) / Math.max(1, at.length - 1))], 2)).join(""), steep: lengths[Math.floor(lengths.length * 0.8)] || 1 };
});
/** An arrow of a gradient. Its length on the picture grows with the gradient, but it never leaves the picture. */
export const gradientArrow = (p: Plane, at: P, g: P, color: string, scale: number, most: number) => {
  const n = Math.hypot(...g);
  if (!(n > 1e-9)) return "";
  const long = Math.min(most, Math.max(26, n * scale));
  const from: P = [p.X(at[0]), p.Y(at[1])];
  return arrow(from, [from[0] + (g[0] / n) * long, from[1] - (g[1] / n) * long], color, 3.5);
};
export const pair = (v: readonly number[]) => `(${v.map((x) => { const n = nice(x); return n.exact ? n.text : String(Number(x.toFixed(2))); }).join(", ")})`;
export const clean = (v: number) => (Math.abs(v) < 5e-7 ? 0 : v);

/**
 * The partial derivatives at a point, or null, and the slope in the direction of a vector of length 1.
 * `g` is the gradient when it really gives the slope in every direction; √|xy| has partial derivatives at 0, and they don't.
 */
export function slopesAt(F: Surface, x: number, y: number): { partials: P | null; g: P | null; along: (u: P) => number } {
  const z = F.f(x, y);
  const raw = F.grad(x, y);
  // a formula of a derivative can fail at a point where the derivative exists, and the other way round
  const e = 1e-5;
  const [l, r, b, t] = [(z - F.f(x - e, y)) / e, (F.f(x + e, y) - z) / e, (z - F.f(x, y - e)) / e, (F.f(x, y + e) - z) / e];
  const smooth = Math.abs(l - r) < 1e-2 * (1 + Math.abs(l)) && Math.abs(b - t) < 1e-2 * (1 + Math.abs(b));
  const partials: P | null = !smooth ? null : raw.every(Number.isFinite) ? [clean(raw[0]), clean(raw[1])] : [clean((l + r) / 2), clean((b + t) / 2)];
  const by = (d: P, u: P) => clean(d[0] * u[0] + d[1] * u[1]);
  const step = (u: P, h: number) => (F.f(x + h * u[0], y + h * u[1]) - z) / h;
  const g = partials && [25, 65, 115, 155, 205, 245, 295, 335].every((deg) => { const u: P = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]; return Math.abs(step(u, e) - by(partials, u)) < 2e-2 * (1 + Math.hypot(...partials)); }) ? partials : null;
  return {
    partials,
    g,
    along: (u) => {
      if (g) return by(g, u);
      const [far, near] = [step(u, e), step(u, e / 100)];
      return Math.abs(near) > 3 * Math.abs(far) + 1 ? Math.sign(near) * Infinity : clean(far);
    },
  };
}
export const slopeText = (v: number) => (Number.isFinite(v) ? rounded(v) : Number.isNaN(v) ? "לא מוגדרת בכיוון הזה" : "אינסופית");
export const noGradient = (partials: P | null) => (partials ? "יש כאן נגזרות חלקיות, אבל הפונקציה לא דיפרנציאבילית: השיפוע בכיוון u הוא לא המכפלה בגרדיאנט." : "אין כאן נגזרות חלקיות, ולכן אין גרדיאנט. הנוסחה של מכפלה בגרדיאנט לא עובדת.");

// ---------- the gradient on the level curves ----------

type Level = { f: string; size: number; x: number; y: number; t: number; all: boolean };
const LEVELS: Example<Level>[] = [
  { title: "x² + y²", state: { f: "x^2+y^2", size: 4, x: 1.5, y: 1 } },
  { title: "x² + 4y²", state: { f: "x^2+4y^2", size: 4, x: 2, y: 0.5 } },
  { title: "xy, אוכף", state: { f: "xy", size: 4, x: 1.5, y: 1 } },
  { title: "x³ − 3x + y²", state: { f: "x^3-3x+y^2", size: 3, x: 0.5, y: 1 } },
  { title: "2x + y, מישור", state: { f: "2x+y", size: 4, x: 0, y: 0 } },
  { title: "שפיץ בראשית, אין גרדיאנט", against: true, state: { f: "\\sqrt{x^2+y^2}", size: 3, x: 0, y: 0 } },
];
const LEVEL_BOX: Box = { x: 10, y: 10, w: 620, h: 360 };
const RAY = 78;

export const levelSim: Sim<Level> = {
  id: "level",
  title: "קווי גובה וגרדיאנט",
  about: "הגרדיאנט מאונך לקו הגובה, והנגזרת הכיוונית משתנה עם הכיוון",
  play: "מסובב את הכיוון סיבוב שלם",
  initial: { f: "x^2+y^2", size: 4, x: 1.5, y: 1, t: 60, all: true },
  draw(s) {
    const F = surface(s.f);
    const p = square(LEVEL_BOX, s.size);
    const { field: whole, map, steep } = mapOf(s.f, p, s.size);
    const z = F.f(s.x, s.y);
    const at: P = [p.X(s.x), p.Y(s.y)];
    const angle = (s.t * Math.PI) / 180;
    const u: P = [Math.cos(angle), Math.sin(angle)];
    const tip: P = [at[0] + u[0] * RAY, at[1] - u[1] * RAY];
    const handles = [
      { id: "p", label: "הנקודה P", x: at[0], y: at[1], color: INK.blue },
      { id: "u", label: "הכיוון u", x: Math.min(632, Math.max(8, tip[0])), y: Math.min(372, Math.max(8, tip[1])), color: INK.green },
    ];
    const name = formula(20, 16, `f(x,y)=${F.latex}`, INK.line, 18);
    if (!Number.isFinite(z)) return { svg: [axes(p), clipped(map, LEVEL_BOX), name].join(""), handles, facts: [], note: "הפונקציה לא מוגדרת בנקודה הזאת." };
    const { partials, g, along } = slopesAt(F, s.x, s.y);
    const slope = along(u);
    const size = g ? Math.hypot(...g) : NaN;
    const flat = g !== null && size < 1e-6;
    // the tangent of the level curve
    const side: P | null = g && !flat ? [g[1] / size, g[0] / size] : null;
    const corner = side && g ? (() => { const k = 11; const a: P = [(g[0] / size) * k, (-g[1] / size) * k]; const c: P = [side[0] * k, side[1] * k]; return poly([[at[0] + a[0], at[1] + a[1]], [at[0] + a[0] + c[0], at[1] + a[1] + c[1]], [at[0] + c[0], at[1] + c[1]]], { color: INK.red, width: 1.8 }); })() : "";
    return {
      svg: [
        axes(p),
        clipped([
          s.all ? map : "",
          chainsPath(level(whole, z), p, INK.blue, 3.5),
          side ? line([at[0] - side[0] * 90, at[1] - side[1] * 90], [at[0] + side[0] * 90, at[1] + side[1] * 90], { color: INK.soft, width: 1.8, dashed: true }) : "",
          corner,
          g ? gradientArrow(p, [s.x, s.y], g, INK.red, 80 / steep, 150) : "",
          arrow(at, tip, INK.green),
        ].join(""), LEVEL_BOX),
        text(tip[0] + u[0] * 20, tip[1] - u[1] * 20, "u", { size: 18, bold: true, color: INK.green }),
        text(at[0] - 14, at[1] + 18, "P", { size: 18, bold: true, color: INK.blue }),
        name,
      ].join(""),
      handles,
      facts: [
        { id: "f", label: "הערך f(P)", value: exactly(z) },
        { id: "grad", label: "הגרדיאנט ב-P", value: partials ? pair(partials) : "לא קיים" },
        ...(g ? [{ id: "size", label: "אורך הגרדיאנט", value: exactly(size) }] : []),
        { id: "slope", label: g ? "הנגזרת בכיוון u" : "קצב השינוי בכיוון u", value: slopeText(slope) },
      ],
      ...(!g ? { note: noGradient(partials) } : flat ? { hint: "הגרדיאנט מתאפס: זו נקודה קריטית. הנגזרת בכל כיוון היא 0." } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, LEVELS, ["f"]),
    { kind: "check", label: "מפת קווי הגובה", value: s.all, set: (all) => ({ ...s, all }) },
  ],
  drag(s, handle, px, py) {
    const p = square(LEVEL_BOX, s.size);
    if (handle === "p") {
      const inside = (v: number, most: number) => Math.min(most, Math.max(-most, v));
      return { ...s, x: inside(snap(p.toX(px), p), p.right), y: inside(snap(toY(p, py), p), Math.floor(p.top / (p.step / 10)) * (p.step / 10)) };
    }
    const deg = (Math.atan2(p.Y(s.y) - py, px - p.X(s.x)) * 180) / Math.PI;
    return { ...s, t: (Math.round(deg) + 360) % 360 };
  },
  start: (s) => (s.t >= 359.5 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = s.t + 45 * dt;
    return t >= 360 ? { state: { ...s, t: 360 }, done: true } : { state: { ...s, t }, done: false };
  },
};

// ---------- a constraint ----------

type Tied = { f: string; g: string; size: number; t: number };
const TIES: Example<Tied>[] = [
  { title: "x + 2y על מעגל", state: { f: "x+2y", g: "x^2+y^2=5", size: 4, t: 0.02 } },
  { title: "xy על אליפסה", state: { f: "xy", g: "\\frac{x^2}{8}+\\frac{y^2}{2}=1", size: 4, t: 0.02 } },
  { title: "x² + y² על ישר", state: { f: "x^2+y^2", g: "x+2y=5", size: 5, t: 0.1 } },
  { title: "x² + y² על היפרבולה", state: { f: "x^2+y^2", g: "xy=1", size: 4, t: 0.1 } },
  { title: "x³ + y על מעגל", state: { f: "x^3+y", g: "x^2+y^2=1", size: 2, t: 0.02 } },
  { title: "חוד: מינימום בלי למדא", against: true, state: { f: "x", g: "y^2-x^3=0", size: 2, t: 0.2 } },
];
const LEFT: Box = { x: 10, y: 10, w: 360, h: 360 };
const RIGHT: Box = { x: 412, y: 40, w: 214, h: 300 };
interface Track { points: P[]; /** The length up to each point, from 0 to 1. */ at: number[]; values: number[]; /** A new piece of the curve begins here. */ breaks: number[] }
const tracks = cached<Track>();
/** The constraint inside the picture, as one road. Its pieces come one after the other. */
export function trackOf(s: Pick<Tied, "f" | "g" | "size">): Track {
  return tracks(`${s.f}|${s.g}|${s.size}`, () => {
    const [F, G] = [surface(s.f), constraint(s.g)];
    const p = square(LEFT, s.size);
    const chains = level(field(G.f, gridOf(p, 160)), G.c).filter((c) => c.length > 3);
    // the crossings are found along straight sides: two steps of Newton put them on the curve
    const settle = ([x, y]: P): P => {
      for (let k = 0; k < 3; k++) {
        const [a, b] = G.grad(x, y);
        const n = a * a + b * b;
        if (!(n > 1e-6)) break;
        const d = (G.f(x, y) - G.c) / n;
        [x, y] = [x - a * d, y - b * d];
      }
      return [x, y];
    };
    const points: P[] = [], at: number[] = [], breaks: number[] = [];
    let run = 0;
    for (const chain of chains) {
      breaks.push(points.length);
      chain.map(settle).forEach((q, i) => {
        if (i) run += Math.hypot(q[0] - points[points.length - 1][0], q[1] - points[points.length - 1][1]);
        points.push(q);
        at.push(run);
      });
    }
    return { points, at: at.map((v) => v / (run || 1)), values: points.map(([x, y]) => F.f(x, y)), breaks };
  });
}
/** The place at the part t of the road. */
function placeOf(track: Track, s: Tied): P {
  const { points, at } = track;
  let i = at.findIndex((v) => v >= s.t);
  if (i < 0) i = at.length - 1;
  if (i === 0 || at[i] === at[i - 1]) return points[i];
  const k = (s.t - at[i - 1]) / (at[i] - at[i - 1]);
  const [a, b] = [points[i - 1], points[i]];
  const G = constraint(s.g);
  let q: P = [a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])];
  const g = G.grad(...q);
  const n = g[0] ** 2 + g[1] ** 2;
  if (n > 1e-6) { const d = (G.f(...q) - G.c) / n; q = [q[0] - g[0] * d, q[1] - g[1] * d]; }
  return q;
}

export const lagrangeSim: Sim<Tied> = {
  id: "lagrange",
  title: "כופלי לגרנז'",
  about: "הולכים על האילוץ. בקיצון קו הגובה של f משיק אליו, והגרדיאנטים מקבילים",
  play: "הולך לאורך האילוץ",
  initial: { f: "x+2y", g: "x^2+y^2=5", size: 4, t: 0.02 },
  draw(s) {
    const [F, G] = [surface(s.f), constraint(s.g)];
    const p = square(LEFT, s.size);
    const { field: whole, map, steep } = mapOf(s.f, p, s.size);
    const track = trackOf(s);
    const name = formula(18, 14, `f=${F.latex}`, INK.green, 16) + formula(18, 40, `${G.latex}=${tidyNumber(G.c)}`, INK.blue, 16);
    if (!track.points.length) return { svg: [axes(p), clipped(map, LEFT), name].join(""), handles: [], facts: [], note: "האילוץ לא עובר בתוך הציור." };
    const at = placeOf(track, s);
    const z = F.f(...at);
    const [gf, gg] = [F.grad(...at), G.grad(...at)];
    const [nf, ng] = [Math.hypot(...gf), Math.hypot(...gg)];
    const sharp = !(ng > 0.02);
    const cross = gf[0] * gg[1] - gf[1] * gg[0];
    const between = sharp || nf < 1e-6 ? NaN : (Math.asin(Math.min(1, Math.abs(cross) / (nf * ng))) * 180) / Math.PI;
    const parallel = between < 1.2;
    const good = track.values.filter(Number.isFinite);
    const [lo, hi] = [Math.min(...good), Math.max(...good)];
    const pad = (hi - lo || 1) * 0.12;
    const q = planeOf(0, 1, lo - pad, hi + pad, RIGHT);
    const road = track.breaks.map((from, k) => track.points.slice(from, track.breaks[k + 1] ?? track.points.length));
    const heights = track.breaks.map((from, k) => track.values.slice(from, track.breaks[k + 1] ?? track.points.length).map((v, i): P => [track.at[from + i], v]));
    const here: P = [p.X(at[0]), p.Y(at[1])];
    const zero = Math.min(RIGHT.y + RIGHT.h, Math.max(RIGHT.y, q.Y(0)));
    return {
      svg: [
        axes(p),
        clipped([
          map,
          chainsPath(level(whole, z), p, INK.green, 3),
          chainsPath(road, p, INK.blue, 4),
          sharp ? "" : gradientArrow(p, at, gg, INK.purple, 38, 62),
          gradientArrow(p, at, gf, INK.red, 80 / steep, 105),
        ].join(""), LEFT),
        name,
        line([RIGHT.x, zero], [RIGHT.x + RIGHT.w, zero], { color: INK.soft, width: 1.5 }),
        line([RIGHT.x, RIGHT.y], [RIGHT.x, RIGHT.y + RIGHT.h], { color: INK.soft, width: 1.5 }),
        chainsPath(heights, q, INK.green, 3),
        line([q.X(s.t), q.Y(z)], [q.X(s.t), zero], { color: INK.soft, width: 1.5, dashed: true }),
        dot([q.X(s.t), q.Y(z)], INK.red),
        text(RIGHT.x + RIGHT.w / 2, 20, "הערך של f לאורך האילוץ", { size: 15, color: INK.green }),
      ].join(""),
      handles: [{ id: "p", label: "הנקודה על האילוץ", x: Math.min(LEFT.x + LEFT.w, Math.max(LEFT.x, here[0])), y: Math.min(LEFT.y + LEFT.h, Math.max(LEFT.y, here[1])), color: INK.blue }],
      facts: [
        { id: "f", label: "הערך f(P)", value: rounded(z, 2) },
        { id: "angle", label: "הזווית בין הגרדיאנטים", value: sharp ? "אין: הגרדיאנט של g מתאפס" : Number.isNaN(between) ? "אין: הגרדיאנט של f מתאפס" : parallel ? "0°, מקבילים" : `${Math.round(between)}°` },
        { id: "range", label: "f על החלק שבציור", value: `${[lo, hi].map((v) => rounded(v, 2).replace("≈ ", "")).join(" … ")}` },
      ],
      ...(sharp ? { note: "כאן הגרדיאנט של g הוא אפס, ולכן המשפט לא חל. גם נקודה כזאת חשודה." } : parallel ? { hint: "הגרדיאנטים מקבילים וקו הגובה משיק לאילוץ: זו נקודה חשודה." } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, TIES, ["f", "g"]),
    { kind: "slider", label: "המקום על האילוץ", value: s.t, text: `${Math.round(s.t * 100)}%`, min: 0, max: 1, step: 0.002, set: (t) => ({ ...s, t }) },
  ],
  drag(s, _, px, py) {
    const p = square(LEFT, s.size);
    const { points, at } = trackOf(s);
    const [x, y] = [p.toX(px), toY(p, py)];
    let best = 0;
    points.forEach((q, i) => { if (Math.hypot(q[0] - x, q[1] - y) < Math.hypot(points[best][0] - x, points[best][1] - y)) best = i; });
    return points.length ? { ...s, t: at[best] } : s;
  },
  start: (s) => (s.t >= 0.999 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = s.t + dt / 10;
    return t >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t }, done: false };
  },
};
function tidyNumber(c: number) {
  const n = nice(c);
  return n.exact ? n.latex : String(Number(c.toFixed(3)));
}
