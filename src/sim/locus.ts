import { circleQuad, curveOf, whole, type Curve, type Pt, type Quad } from "../analytic/curve";
import { minus as cminus, cx, readComplex, value } from "../complex/number";
import { locus as solveLocus } from "../complex/locus";
import type { Expr } from "../investigate/expr";
import { nice } from "../draw/nice";
import { NoWay } from "../steps/common";
import { field, level } from "./contour";
import { pickExample, type Example } from "./examples";
import { axes, clipped, exactly, planeOf, toY, type Plane } from "./plane";
import { circle, dot, INK, line, poly, text, type P } from "./svg";
import type { Control, Fact, Sim } from "./types";

/** A locus. The point is dragged by hand and leaves a mark wherever the condition holds, or moves by itself and draws the curve. */
type State = { kind: string; ax: number; ay: number; bx: number; by: number; k: number; cond: string; px: number; py: number; deg: number; found: string; t: number; size: number };
const KINDS = [
  ["equal", "מרחקים שווים מ-A ומ-B"], ["ratio", "יחס המרחקים קבוע: PA = k·PB"], ["sum", "סכום המרחקים קבוע: PA + PB = k"], ["directrix", "מרחק שווה מ-A ומהישר x = k"],
  ["circle", "מרחק קבוע מ-A: PA = k"], ["right", "זווית ישרה APB"], ["middle", "P אמצע AQ, ו-Q על מעגל"], ["chords", "P אמצע מיתר שעובר דרך A"], ["z", "תנאי על z, מספר מרוכב"],
] as const;
/** The point P isn't dragged in these: it is made from a point Q that moves on a circle around B. */
const DRIVEN = ["middle", "chords"];
const ZS: Example<State>[] = [
  { title: "|z-1| = |z+i|", state: { kind: "z", cond: "|z-1|=|z+i|", px: 3, py: 2 } },
  { title: "|z-3| = 2|z|", state: { kind: "z", cond: "|z-3|=2|z|", px: 2, py: 3 } },
  { title: "Re(z²) = 4", state: { kind: "z", cond: "Re(z^2)=4", px: 3, py: 3 } },
];
const EXAMPLES: Example<State>[] = [
  { title: "אנך אמצעי", state: { kind: "equal", ax: -3, ay: -1, bx: 3, by: 2, px: 2, py: -3 } },
  { title: "מעגל אפולוניוס", state: { kind: "ratio", ax: -3, ay: 0, bx: 3, by: 0, k: 2, px: 1, py: 3 } },
  { title: "אליפסה", state: { kind: "sum", ax: -3, ay: 0, bx: 3, by: 0, k: 10, px: 2, py: 2 } },
  { title: "פרבולה", state: { kind: "directrix", ax: 1, ay: 0, k: -1, px: 3, py: 1 } },
  { title: "מעגל תלס", state: { kind: "right", ax: -3, ay: 0, bx: 3, by: 0, px: 1, py: 1.5 } },
  { title: "אמצע קטע לנקודה על מעגל", state: { kind: "middle", ax: 6, ay: 0, bx: -1, by: 0, k: 3, deg: 60 } },
  { title: "אמצעי מיתרים דרך נקודה", state: { kind: "chords", ax: 2, ay: 0, bx: 0, by: 0, k: 4, deg: 60 } },
  ...ZS,
];
const num = (v: number) => String(Number(v.toFixed(2)));
const round = (v: number, step = 0.1) => Number((Math.round(v / step) * step).toFixed(4));

interface Rule {
  /** Zero on the locus. */
  g: (x: number, y: number) => number;
  /** What is measured at P, as it's shown above the picture, and whether the condition holds. */
  says: (x: number, y: number) => string;
  curve: Curve | null;
  /** When the curve isn't one that has a short equation. */
  name?: string;
  quad?: Quad;
  usesB: boolean;
  usesA: boolean;
}
const sides = new Map<string, readonly [Expr, Expr]>();
function readCondition(raw: string): readonly [Expr, Expr] {
  let out = sides.get(raw);
  if (!out) {
    const parts = raw.split("=");
    if (parts.length !== 2) throw new NoWay("כותבים תנאי עם סימן שוויון אחד, למשל |z-1|=2|z+i|");
    sides.set(raw, (out = [readComplex(parts[0]), readComplex(parts[1])]));
  }
  return out;
}
const tryCurve = (f: () => Curve | null | undefined): Curve | null => { try { return f() ?? null; } catch { return null; } };

export function ruleOf(s: State): Rule {
  const { ax, ay, bx, by, k } = s;
  const pa = (x: number, y: number) => Math.hypot(x - ax, y - ay);
  const pb = (x: number, y: number) => Math.hypot(x - bx, y - by);
  const both = { usesA: true, usesB: true };
  const quad = (q: Quad) => tryCurve(() => curveOf(q));
  switch (s.kind) {
    case "equal": case "ratio": {
      const m = s.kind === "equal" ? 1 : k;
      const q: Quad = [1 - m * m, 1 - m * m, -2 * ax + 2 * m * m * bx, -2 * ay + 2 * m * m * by, ax * ax + ay * ay - m * m * (bx * bx + by * by)];
      return { ...both, g: (x, y) => pa(x, y) - m * pb(x, y), says: (x, y) => `PA = ${num(pa(x, y))},   PB = ${num(pb(x, y))},   PA : PB = ${num(pa(x, y) / pb(x, y))}`, curve: quad(q) };
    }
    case "sum": {
      const c = Math.hypot(ax - bx, ay - by) / 2;
      const [a2, b2] = [(k / 2) ** 2, (k / 2) ** 2 - c * c];
      const m = { x: (ax + bx) / 2, y: (ay + by) / 2 };
      const flat = Math.abs(ay - by) < 1e-9;
      const straight = flat || Math.abs(ax - bx) < 1e-9;
      const [p, q] = flat ? [b2, a2] : [a2, b2];
      return {
        ...both, g: (x, y) => pa(x, y) + pb(x, y) - k, says: (x, y) => `PA = ${num(pa(x, y))},   PB = ${num(pb(x, y))},   PA + PB = ${num(pa(x, y) + pb(x, y))}`,
        curve: b2 > 1e-9 && straight ? quad([p, q, -2 * p * m.x, -2 * q * m.y, p * m.x ** 2 + q * m.y ** 2 - p * q]) : null,
        name: b2 > 1e-9 ? "אליפסה שהמוקדים שלה A ו-B" : b2 > -1e-9 ? "הקטע AB" : "אין נקודות כאלה: הסכום קטן מ-AB",
      };
    }
    case "directrix":
      return { usesA: true, usesB: false, g: (x, y) => pa(x, y) - Math.abs(x - k), says: (x, y) => `PA = ${num(pa(x, y))},   d(P,ℓ) = ${num(Math.abs(x - k))}`, curve: quad([0, 1, 2 * (k - ax), -2 * ay, ax * ax + ay * ay - k * k]) };
    case "circle":
      return { usesA: true, usesB: false, g: (x, y) => pa(x, y) - k, says: (x, y) => `PA = ${num(pa(x, y))}`, curve: quad(circleQuad({ x: ax, y: ay }, k * k)) };
    case "right": {
      const angle = (x: number, y: number) => { const d = (ax - x) * (bx - x) + (ay - y) * (by - y); return (Math.acos(Math.max(-1, Math.min(1, d / (pa(x, y) * pb(x, y))))) * 180) / Math.PI; };
      return { ...both, g: (x, y) => (x - ax) * (x - bx) + (y - ay) * (y - by), says: (x, y) => `∠APB = ${num(angle(x, y))}°`, curve: quad([1, 1, -ax - bx, -ay - by, ax * bx + ay * by]) };
    }
    case "middle":
      return { ...both, g: (x, y) => Math.hypot(x - (ax + bx) / 2, y - (ay + by) / 2) - k / 2, says: () => "AP = PQ", curve: quad(circleQuad({ x: (ax + bx) / 2, y: (ay + by) / 2 }, (k * k) / 4)) };
    case "chords": {
      const far = pa(bx, by) > k + 1e-9;
      return { ...both, g: (x, y) => ((x - ax) * (x - bx) + (y - ay) * (y - by) + (far && pb(x, y) > k ? 1e3 : 0)), says: () => "BP ⊥ AP", curve: quad([1, 1, -ax - bx, -ay - by, ax * bx + ay * by]), ...(far ? { name: "קשת של המעגל שהקוטר שלו AB, רק בתוך המעגל הנתון" } : {}) };
    }
    default: {
      const [L, R] = readCondition(s.cond);
      const at = (e: Expr, x: number, y: number) => value(e, cx(x, y));
      const real = [[1.3, 0.7], [-2.1, 1.9], [0.4, -2.6]].every(([x, y]) => Math.abs(cminus(at(L, x, y), at(R, x, y)).im) < 1e-9);
      if (!real) throw new NoWay("התנאי הזה הוא שתי משוואות, לחלק הממשי ולחלק המדומה, ולכן הפתרון הוא נקודות בודדות ולא קו");
      const g = (x: number, y: number) => at(L, x, y).re - at(R, x, y).re;
      const curve = tryCurve(() => solveLocus(L, R).curve);
      const q = curve ? null : hyperbola(g);
      return {
        usesA: false, usesB: false, g,
        says: (x, y) => { const [a, b] = [at(L, x, y), at(R, x, y)]; return `z = ${num(x)} ${y < 0 ? "-" : "+"} ${num(Math.abs(y)).replace(/^1$/, "")}i:   ${num(a.re)} ${Math.abs(a.re - b.re) < 0.005 ? "=" : "≠"} ${num(b.re)}`; },
        curve, ...(q ? { quad: q, name: "היפרבולה" } : { name: "קו שאין לו משוואה קצרה" }),
      };
    }
  }
}

const BRANCH = [["תחתון", "עליון"], ["שמאלי", "ימני"]];
const NAMES = { line: "ישר", circle: "מעגל", ellipse: "אליפסה", hyperbola: "היפרבולה", parabola: "פרבולה", graph: "עקומה" } as const;
/** x² + y² − 4x + 3 = 0, as text. */
export function quadText(q: Quad): string {
  const parts = whole(q).map((c, i) => [c, ["x²", "y²", "x", "y", ""][i]] as const).filter(([c]) => Math.abs(c) > 1e-9);
  const size = (c: number, v: string) => { const s = nice(Math.abs(c), 2).text; return s === "1" && v ? "" : /\D/.test(s) && v ? `(${s})` : s; };
  return `${parts.map(([c, v], i) => `${c < 0 ? (i ? " - " : "-") : i ? " + " : ""}${size(c, v)}${v}`).join("")} = 0`;
}

const equationText = (c: Exclude<Curve, { kind: "graph" }>) => {
  if (c.kind !== "ellipse" || Math.abs(c.c.x) + Math.abs(c.c.y) > 1e-9) return quadText(c.q);
  const over = (v: number) => { const t = nice(v, 2).text; return t.includes("/") ? `(${t})` : t; };
  return `x²/${over(c.a ** 2)} + y²/${over(c.b ** 2)} = 1`;
};
/** The coefficients of g when it is Ax² + By² + Cx + Dy + E, for a curve that has no name in the tools: a hyperbola. */
function hyperbola(g: Rule["g"]): Quad | null {
  const E = g(0, 0);
  const [a, b, c, d] = [g(1, 0), g(-1, 0), g(0, 1), g(0, -1)];
  const q: Quad = [(a + b) / 2 - E, (c + d) / 2 - E, (a - b) / 2, (c - d) / 2, E];
  const fits = [[2, 3], [-1.7, 0.6], [3.3, -2.9]].every(([x, y]) => Math.abs(g(x, y) - (q[0] * x * x + q[1] * y * y + q[2] * x + q[3] * y + E)) < 1e-7);
  return fits && q[0] * q[1] < 0 ? q : null;
}

const planeFor = (size: number): Plane => { const w = 592 / 346; return planeOf(-size * w, size * w, -size, size); };
/** The locus itself, as chains of points on the picture's axes. */
export function chainsOf(rule: Rule, p: Plane): P[][] {
  const g = { left: p.left, right: p.right, bottom: p.bottom, top: p.top, nx: 111, ny: 65 };
  return level(field(rule.g, g), 0).filter((c) => c.length > 1).sort((a, b) => b.length - a.length);
}
const kept = new Map<string, P[][]>();
function curves(s: State, rule: Rule, p: Plane): P[][] {
  const key = [s.kind, s.ax, s.ay, s.bx, s.by, s.k, s.cond, s.size].join("|");
  let out = kept.get(key);
  if (!out) { if (kept.size > 30) kept.clear(); kept.set(key, (out = chainsOf(rule, p))); }
  return out;
}
/** The point Q on the circle, and P that is made from it. */
export function driven(s: State, deg = s.deg): { q: Pt; p: Pt } {
  const a = (deg * Math.PI) / 180;
  const q = { x: s.bx + s.k * Math.cos(a), y: s.by + s.k * Math.sin(a) };
  if (s.kind === "middle") return { q, p: { x: (s.ax + q.x) / 2, y: (s.ay + q.y) / 2 } };
  const u = { x: q.x - s.ax, y: q.y - s.ay };
  const t = ((s.bx - s.ax) * u.x + (s.by - s.ay) * u.y) / (u.x ** 2 + u.y ** 2 || 1);
  return { q, p: { x: s.ax + t * u.x, y: s.ay + t * u.y } };
}
const marks = (s: State): P[] => (s.found ? s.found.split(";").map((x) => x.split(",").map(Number) as unknown as P) : []);
const withMark = (found: string, x: number, y: number) => { const list = found ? found.split(";") : []; const next = `${num(x)},${num(y)}`; return list.includes(next) || list.length >= 160 ? found : [...list, next].join(";"); };
/** Where the way from one point to the other crosses the locus. */
export function crossing(g: Rule["g"], a: P, b: P): P | null {
  let [lo, hi] = [g(...a), g(...b)];
  if (!Number.isFinite(lo + hi) || lo * hi > 0) return null;
  let [p, q] = [a, b];
  for (let i = 0; i < 30; i++) {
    const m: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const v = g(...m);
    if (v * lo > 0) { p = m; lo = v; } else { q = m; hi = v; }
  }
  return q;
}
/** A point beside the locus, moved onto it. */
function onto(g: Rule["g"], [x, y]: P): P {
  const e = 1e-5;
  const [v, dx, dy] = [g(x, y), (g(x + e, y) - g(x - e, y)) / (2 * e), (g(x, y + e) - g(x, y - e)) / (2 * e)];
  const n = dx * dx + dy * dy;
  const by = v / n;
  return Number.isFinite(by) && Math.abs(by) * Math.sqrt(n) < 0.1 ? [x - by * dx, y - by * dy] : [x, y];
}
/** The part t of a chain, by length. */
function along(chains: P[][], t: number): { done: P[][]; at: P } | null {
  const total = chains.reduce((n, c) => n + c.length - 1, 0);
  if (!total) return null;
  let left = Math.min(1, t) * total;
  const done: P[][] = [];
  for (const c of chains) {
    if (left >= c.length - 1 && c !== chains[chains.length - 1]) { done.push(c); left -= c.length - 1; continue; }
    const i = Math.min(c.length - 2, Math.floor(left));
    const f = Math.min(1, left - i);
    const at: P = [c[i][0] + f * (c[i + 1][0] - c[i][0]), c[i][1] + f * (c[i + 1][1] - c[i][1])];
    return { done: [...done, [...c.slice(0, i + 1), at]], at };
  }
  return null;
}

export const locusSim: Sim<State> = {
  id: "locus",
  title: "מקום גאומטרי",
  about: "גוררים את P ובודקים איפה התנאי מתקיים: כל מקום כזה מסומן. ״הפעל״ מזיז את P לבד, והיא משרטטת את הקו",
  play: "הנקודה P זזה לבד לאורך המקום הגאומטרי ומשרטטת אותו",
  initial: { kind: "equal", ax: -3, ay: -1, bx: 3, by: 2, k: 2, cond: "|z-1|=|z+i|", px: 2, py: -3, deg: 60, found: "", t: 0, size: 5 },
  draw(s, shown) {
    const p = planeFor(s.size);
    const to = ([x, y]: P): P => [p.X(x), p.Y(y)];
    let rule: Rule;
    try { rule = ruleOf(s); } catch (e) { return { svg: axes(p), handles: [], facts: [], note: /[א-ת]/.test((e as Error).message) ? (e as Error).message : "לא הצלחתי לקרוא את התנאי. אפשר לכתוב למשל |z-1|=2|z+i|" }; }
    const isDriven = DRIVEN.includes(s.kind);
    const chains = isDriven ? [] : curves(s, rule, p);
    const run = s.t > 0 && !isDriven ? along(chains, s.t) : null;
    const d = isDriven ? driven(s) : null;
    const now: P = run ? onto(rule.g, run.at) : d ? [d.p.x, d.p.y] : [s.px, s.py];
    const px = 1 / (p.X(1) - p.X(0));
    // near the locus: the value of the condition is small compared with how fast it changes
    const slope = Math.hypot(rule.g(now[0] + px, now[1]) - rule.g(now[0] - px, now[1]), rule.g(now[0], now[1] + px) - rule.g(now[0], now[1] - px)) / 2;
    const holds = isDriven || Math.abs(rule.g(...now)) < 2.5 * slope + 1e-9;
    const [A, B]: P[] = [[s.ax, s.ay], [s.bx, s.by]];
    const mark = (q: P, name: string, color: string) => { const [x, y] = to(q); return text(x + 13, y - 13, name, { size: 18, color, bold: true }); };
    const known = shown("kind") || shown("equation");
    const trail = isDriven ? Array.from({ length: Math.max(0, Math.round(s.t * 120)) + 1 }, (_, i) => { const q = driven(s, s.deg - i * 3).p; return to([q.x, q.y]); }) : [];
    const joins = s.kind === "directrix" ? [line(to(now), to([s.k, now[1]]), { color: INK.green, width: 2.5 }), line(to(now), to(A), { color: INK.blue, width: 2.5 })]
      : s.kind === "chords" ? [line(to(now), to(B), { color: INK.green, dashed: true })]
        : s.kind === "middle" || s.kind === "z" ? []
          : [line(to(now), to(A), { color: INK.blue, width: 2.5 }), ...(rule.usesB ? [line(to(now), to(B), { color: INK.green, width: 2.5 })] : [])];
    const facts: Fact[] = [
      { id: "kind", label: "המקום הגאומטרי", value: rule.name && !rule.curve ? rule.name : rule.curve ? `${NAMES[rule.curve.kind]}${rule.curve.kind === "hyperbola" && rule.curve.side ? `, רק הענף ה${BRANCH[Number(rule.curve.wide)][Number(rule.curve.side > 0)]}` : rule.name && s.kind === "chords" ? `, ${rule.name}` : ""}` : chains.length || isDriven ? "קו" : "אין נקודות כאלה" },
      ...(rule.curve && rule.curve.kind !== "graph" ? [{ id: "equation", label: "המשוואה", value: equationText(rule.curve) }] : rule.quad ? [{ id: "equation", label: "המשוואה", value: quadText(rule.quad) }] : []),
      ...(rule.curve?.kind === "circle" ? [{ id: "circle", label: "המרכז והרדיוס", value: `(${exactly(rule.curve.c.x, 2)}, ${exactly(rule.curve.c.y, 2)}), R = ${exactly(rule.curve.r, 2)}` }] : []),
    ];
    const whole = known ? (isDriven ? [Array.from({ length: 121 }, (_, i) => { const q = driven(s, i * 3).p; return [q.x, q.y] as P; })] : chains) : [];
    return {
      svg: [
        axes(p),
        clipped([
          ...whole.map((c) => poly(c.map(to), { color: INK.purple, width: 7, opacity: 1 }).replace("<path ", '<path stroke-opacity="0.22" ')),
          s.kind === "directrix" ? line(to([s.k, p.bottom]), to([s.k, p.top]), { color: INK.green, width: 2, dashed: true }) : "",
          isDriven ? circle(to(B), s.k * (p.X(1) - p.X(0)), { color: INK.soft, width: 2 }) : "",
          ...(d ? [(() => { const far = s.kind === "chords" ? driven({ ...s }, s.deg) : null; const other = far ? { x: 2 * far.p.x - far.q.x, y: 2 * far.p.y - far.q.y } : null; return line(to(other ? [other.x, other.y] : A), to([d.q.x, d.q.y]), { color: INK.blue, width: 2.5 }); })()] : []),
          ...joins,
          ...marks(s).map((q) => dot(to(q), INK.purple, 3.5)),
          ...(run?.done ?? []).map((c) => poly(c.map(to), { color: INK.purple, width: 4 })),
          trail.length > 1 ? poly(trail, { color: INK.purple, width: 4 }) : "",
          run || d ? dot(to(now), INK.red, 7) : "",
        ].join("")),
        ...(rule.usesA ? [mark(A, "A", INK.blue)] : []), ...(rule.usesB ? [mark(B, "B", INK.green)] : []), ...(d ? [mark([d.q.x, d.q.y], "Q", INK.orange)] : []), mark(now, "P", INK.red),
        `<rect x="26" y="14" width="588" height="26" fill="#ffffff" fill-opacity="0.9"/>`,
        text(320, 27, rule.says(...now), { size: 17, color: holds ? INK.green : INK.line, bold: holds }),
      ].join(""),
      handles: [
        ...(isDriven ? [{ id: "Q", label: "הנקודה Q על המעגל", ...pos(to([d!.q.x, d!.q.y])), color: INK.orange }] : run ? [] : [{ id: "P", label: "הנקודה P", ...pos(to(now)), color: holds ? INK.green : INK.red }]),
        ...(rule.usesA ? [{ id: "A", label: "הנקודה A", ...pos(to(A)), color: INK.blue }] : []),
        ...(rule.usesB ? [{ id: "B", label: isDriven ? "מרכז המעגל B" : "הנקודה B", ...pos(to(B)), color: INK.green }] : []),
      ],
      facts,
      hint: isDriven ? "גוררים את Q על המעגל, או לוחצים ״הפעל״" : holds ? "כאן התנאי מתקיים" : "גוררים את P: היא משאירה סימן בכל מקום שבו התנאי מתקיים",
    };
  },
  controls(s) {
    const reset = { found: "", t: 0 };
    const k: Control<State>[] = s.kind === "directrix" ? [{ kind: "slider", label: "הישר x =", value: s.k, text: num(s.k), min: -6, max: 6, step: 0.5, set: (k) => ({ ...s, ...reset, k }) }]
      : ["ratio", "sum", "circle", "middle", "chords"].includes(s.kind) ? [{ kind: "slider", label: DRIVEN.includes(s.kind) ? "רדיוס המעגל" : "k", value: s.k, text: num(s.k), min: s.kind === "ratio" ? 0.25 : 0.5, max: s.kind === "ratio" ? 4 : 14, step: s.kind === "ratio" ? 0.25 : 0.5, set: (k) => ({ ...s, ...reset, k }) }] : [];
    return [
      pickExample(s, EXAMPLES.map((e) => ({ ...e, state: { ...e.state, ...reset } })), ["kind", "ax", "ay", "bx", "by", "k", "cond"], "תנאי שלי"),
      { kind: "choice", label: "התנאי", value: s.kind, options: KINDS, set: (kind) => ({ ...s, ...reset, ...(EXAMPLES.find((e) => e.state.kind === kind)?.state ?? {}), kind }) },
      ...(s.kind === "z" ? [{ kind: "text" as const, wide: true, label: "התנאי על z", value: s.cond, set: (cond: string) => ({ ...s, ...reset, cond }) }] : []),
      ...k,
      { kind: "slider", label: "גודל הצירים", value: s.size, text: "", min: 3, max: 14, step: 1, set: (size) => ({ ...s, size }) },
      ...(s.found || s.t ? [{ kind: "button" as const, label: "נקה סימנים", apply: () => ({ ...s, ...reset }) }] : []),
    ];
  },
  drag(s, id, sx, sy) {
    const p = planeFor(s.size);
    const [x, y] = [Math.max(p.left, Math.min(p.right, p.toX(sx))), Math.max(p.bottom, Math.min(p.top, toY(p, sy)))];
    if (id === "A") return { ...s, found: "", t: 0, ax: round(x, 0.5), ay: round(y, 0.5) };
    if (id === "B") return { ...s, found: "", t: 0, bx: round(x, 0.5), by: round(y, 0.5) };
    if (id === "Q") return { ...s, t: 0, deg: Math.round((Math.atan2(y - s.by, x - s.bx) * 180) / Math.PI + 360) % 360 };
    const next = { ...s, t: 0, px: round(x, 0.05), py: round(y, 0.05) };
    try {
      const hit = crossing(ruleOf(s).g, [s.px, s.py], [next.px, next.py]);
      return hit ? { ...next, found: withMark(s.found, ...hit) } : next;
    } catch { return next; }
  },
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = Math.min(1, s.t + dt / 6);
    return { state: { ...s, t, ...(DRIVEN.includes(s.kind) ? { deg: (s.deg + (t - s.t) * 360) % 360 } : {}) }, done: t >= 1 };
  },
};
const pos = ([x, y]: P) => ({ x, y });

