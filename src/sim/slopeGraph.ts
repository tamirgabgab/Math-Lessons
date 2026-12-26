import { pickExample, type Example } from "./examples";
import { axes, clipped, curve, planeOf, rounded, throughPoint, toY, type Box } from "./plane";
import { dot, formula, INK, line, rect } from "./svg";
import type { Handle, Sim } from "./types";

/**
 * A function and its derivative, one above the other. The function is known by the points where f' is zero:
 * their x and their y. Whatever is dragged, on f or on f', changes these points, so the two graphs always fit.
 */
type State = {
  n: number;
  x0: number; x1: number; x2: number; x3: number;
  y0: number; y1: number; y2: number; y3: number;
  /** f'' at the point, when there is only one. */
  k: number;
  side: string; x: number; signs: boolean; bends: boolean; tangent: boolean;
};
export interface Node { x: number; y: number }
const FULL = { x: 24, w: 592 };
const TOP: Box = { ...FULL, y: 14, h: 164 };
const LOW: Box = { ...FULL, y: 202, h: 164 };
const [F, D] = [planeOf(-5.6, 5.6, -4.4, 4.4, TOP), planeOf(-5.6, 5.6, -4.4, 4.4, LOW)];
const GAP = 0.5;
const FLAT = 0.25;

export const nodesOf = (s: State): Node[] => [[s.x0, s.y0], [s.x1, s.y1], [s.x2, s.y2], [s.x3, s.y3]].slice(0, Math.min(4, Math.max(1, Math.round(s.n)))).map(([x, y]) => ({ x, y }));
const put = (s: State, nodes: readonly Node[]): State => ({ ...s, ...Object.fromEntries(nodes.flatMap((p, i) => [[`x${i}`, Number(p.x.toFixed(4))], [`y${i}`, Number(p.y.toFixed(4))]])) });

/** f, f' and the values of f'' at the points. Between two points f' is t(1−t) times something that never changes its sign. */
export function build(nodes: readonly Node[], k: number) {
  const N = nodes.length;
  const h = nodes.slice(1).map((p, i) => p.x - nodes[i].x);
  const d = nodes.slice(1).map((p, i) => p.y - nodes[i].y);
  const c = nodes.map((_, i) => {
    if (N === 1) return k;
    const [before, after] = [i ? d[i - 1] : null, i < N - 1 ? d[i] : null];
    if (before === null) return (6 * after!) / h[0] ** 2;
    if (after === null) return (-6 * before) / h[N - 2] ** 2;
    // the function goes on in the same direction: a zero of f' that isn't an extremum
    if (before * after > 0) return 0;
    return Math.sign(after) * Math.min(Math.abs((6 * before) / h[i - 1] ** 2), Math.abs((6 * after) / h[i] ** 2));
  });
  const part = (i: number) => { const [q0, q1] = [h[i] ** 2 * c[i], -(h[i] ** 2) * c[i + 1]]; return { q0, q1, b: 30 * (d[i] - (q0 + q1) / 12) }; };
  const parts = h.map((_, i) => part(i));
  const where = (x: number) => (x <= nodes[0].x ? -1 : x >= nodes[N - 1].x ? N - 1 : nodes.findIndex((p, i) => x >= p.x && x < nodes[i + 1].x));
  const f = (x: number) => {
    const i = where(x);
    if (i < 0 || i === N - 1) { const p = nodes[Math.max(0, i)]; return p.y + (c[Math.max(0, i)] / 2) * (x - p.x) ** 2; }
    const t = (x - nodes[i].x) / h[i];
    const { q0, q1, b } = parts[i];
    return nodes[i].y + q0 * (t ** 2 / 2 - (2 * t ** 3) / 3 + t ** 4 / 4) + q1 * (t ** 3 / 3 - t ** 4 / 4) + b * (t ** 3 / 3 - t ** 4 / 2 + t ** 5 / 5);
  };
  const df = (x: number) => {
    const i = where(x);
    if (i < 0 || i === N - 1) { const j = Math.max(0, i); return c[j] * (x - nodes[j].x); }
    const t = (x - nodes[i].x) / h[i];
    const { q0, q1, b } = parts[i];
    return (t * (1 - t) * (q0 * (1 - t) + q1 * t + b * t * (1 - t))) / h[i];
  };
  /** -1 a maximum, 1 a minimum, 0 neither. */
  const kinds = c.map((v) => Math.sign(v));
  return { f, df, c, kinds };
}
/** Where f' turns, which is where f changes from ∪ to ∩. */
export function turns(df: (x: number) => number, left: number, right: number): number[] {
  const e = 1e-4;
  const d2 = (x: number) => (df(x + e) - df(x - e)) / (2 * e);
  const out: number[] = [];
  const N = 700;
  for (let i = 0; i < N; i++) {
    let [a, b] = [left + ((right - left) * (i + 0.37)) / N, left + ((right - left) * (i + 1.37)) / N];
    if (d2(a) * d2(b) >= 0) continue;
    for (let j = 0; j < 40; j++) { const m = (a + b) / 2; if (d2(a) * d2(m) <= 0) b = m; else a = m; }
    out.push((a + b) / 2);
  }
  return out;
}

const at = (n: number, list: readonly Node[]): Partial<State> => ({ n, ...Object.fromEntries(list.flatMap((p, i) => [[`x${i}`, p.x], [`y${i}`, p.y]])) });
const START: Record<number, Partial<State>> = {
  1: { ...at(1, [{ x: 1, y: -2 }]), k: 1 },
  2: at(2, [{ x: -2, y: 2.5 }, { x: 2, y: -2 }]),
  3: at(3, [{ x: -3, y: -2 }, { x: 0, y: 2 }, { x: 3, y: -1 }]),
  4: at(4, [{ x: -4, y: 2 }, { x: -1.5, y: -2 }, { x: 1.5, y: 2 }, { x: 4, y: -1.5 }]),
};
const EXAMPLES: Example<State>[] = [
  { title: "מקסימום ומינימום", state: START[2] },
  { title: "נקודת אפס אחת", state: START[1] },
  { title: "שלוש נקודות קיצון", state: START[3] },
  { title: "אפס של הנגזרת שאינו קיצון", state: at(3, [{ x: -3, y: 2.5 }, { x: 0, y: 0 }, { x: 3, y: -2.5 }]) },
  { title: "ארבע נקודות קיצון", state: START[4] },
];
const KEYS = ["n", "x0", "y0", "x1", "y1", "x2", "y2", "x3", "y3"] as const;
const snap = (v: number) => Math.round(v * 4) / 4 || 0;
const held = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
/** Two neighbours at the same height would make f flat between them. */
const apart = (y: number, others: readonly (number | undefined)[]) => { for (const o of others) if (o !== undefined && Math.abs(y - o) < FLAT) return y >= o ? o + FLAT : o - FLAT; return y; };

export const slopeGraph: Sim<State> = {
  id: "slope-graph",
  title: "הפונקציה והנגזרת שלה",
  about: "גוררים את נקודות האפס והגובה של הנגזרת ורואים את f משתנה, או גוררים את נקודות הקיצון של f",
  play: "מעביר נקודה לאורך שני הגרפים. השיפוע למעלה הוא הגובה למטה",
  initial: { n: 2, x0: -2, y0: 2.5, x1: 2, y1: -2, x2: 3, y2: 0, x3: 4, y3: 0, k: 1, side: "prime", x: -3.5, signs: true, bends: false, tangent: true },
  draw(s) {
    const nodes = nodesOf(s);
    const { f, df, kinds } = build(nodes, s.k);
    const prime = s.side !== "f";
    const color = (v: number) => (!s.signs ? INK.blue : v > 0 ? INK.green : INK.red);
    const edges = [F.left, ...nodes.map((p) => p.x), F.right];
    const spans = edges.slice(1).map((b, i) => ({ a: edges[i], b, sign: Math.sign(df((edges[i] + b) / 2)) }));
    const drawn = (g: (x: number) => number, p: typeof F) => spans.map((q) => curve(g, p, color(q.sign), q.a, q.b)).join("");
    const bands = s.signs ? spans.map((q) => rect(F.X(q.a), LOW.y, F.X(q.b) - F.X(q.a), LOW.h, { color: "none", fill: color(q.sign), opacity: 0.08 })).join("") : "";
    const bends = s.bends ? turns(df, F.left, F.right) : [];
    const x = held(s.x, F.left + 0.1, F.right - 0.1);
    const [y, m] = [f(x), df(x)];
    const inside = (v: number, p: typeof F) => v > p.bottom && v < p.top;
    const handles: Handle[] = [{ id: "x", label: "הנקודה שנעה לאורך הגרפים", x: F.X(x), y: 190, color: INK.orange }];
    if (prime) {
      nodes.forEach((p, i) => handles.push({ id: `z${i}`, label: `נקודת אפס ${i + 1} של הנגזרת`, x: D.X(p.x), y: D.Y(0), color: INK.purple }));
      if (nodes.length === 1) handles.push({ id: "h0", label: "השיפוע של הנגזרת", x: D.X(nodes[0].x + 1), y: D.Y(df(nodes[0].x + 1)), color: INK.blue });
      else nodes.slice(1).forEach((p, i) => { const mid = (p.x + nodes[i].x) / 2; handles.push({ id: `h${i}`, label: `הגובה של הנגזרת בין אפס ${i + 1} לאפס ${i + 2}`, x: D.X(mid), y: held(D.Y(df(mid)), LOW.y, LOW.y + LOW.h), color: INK.blue }); });
      const c = held(F.Y(f(0)), TOP.y + 4, TOP.y + TOP.h - 4);
      handles.push({ id: "c", label: "הקבוע C: מזיז את f למעלה ולמטה", x: F.X(0), y: c, color: INK.soft });
    } else nodes.forEach((p, i) => handles.push({ id: `p${i}`, label: `נקודה ${i + 1} של f שבה הנגזרת אפס`, x: F.X(p.x), y: held(F.Y(p.y), TOP.y, TOP.y + TOP.h), color: INK.purple }));
    const where = (kind: number) => nodes.filter((_, i) => kinds[i] === kind).map((p) => `x = ${rounded(p.x, 2)}`).join(", ") || "אין";
    const spansOf = (sign: number) => {
      // a zero that isn't an extremum doesn't break the interval
      const list: [number, number][] = [];
      for (const q of spans) if (q.sign === sign) { const last = list[list.length - 1]; if (last && last[1] === q.a) last[1] = q.b; else list.push([q.a, q.b]); }
      const end = (v: number) => rounded(v, 2);
      return list.map(([a, b]) => (a === F.left ? (b === F.right ? "לכל x" : `x < ${end(b)}`) : b === F.right ? `x > ${end(a)}` : `${end(a)} < x < ${end(b)}`)).join("\u2003") || "אין";
    };
    return {
      svg: [
        clipped(axes(F), { x: 0, y: TOP.y, w: 640, h: TOP.h }), bands, clipped(axes(D), { x: 0, y: LOW.y, w: 640, h: LOW.h }),
        ...nodes.map((p) => line([F.X(p.x), TOP.y], [F.X(p.x), LOW.y + LOW.h], { color: INK.purple, dashed: true, width: 1.4 })),
        ...bends.map((b) => line([F.X(b), held(F.Y(f(b)), TOP.y, TOP.y + TOP.h)], [F.X(b), held(D.Y(df(b)), LOW.y, LOW.y + LOW.h)], { color: INK.orange, dashed: true, width: 1.4 })),
        clipped(drawn(f, F) + (s.tangent ? throughPoint([x, y], m, F, INK.orange) : "") + nodes.map((p) => dot([F.X(p.x), F.Y(p.y)], INK.purple)).join("") + bends.map((b) => dot([F.X(b), F.Y(f(b))], INK.orange, 4)).join(""), TOP),
        clipped(drawn(df, D) + bends.map((b) => dot([D.X(b), D.Y(df(b))], INK.orange, 4)).join("") + line([D.X(x), D.Y(0)], [D.X(x), D.Y(m)], { color: INK.orange, width: 2.5 }), LOW),
        line([F.X(x), inside(y, F) ? F.Y(y) : 178], [F.X(x), 202], { color: INK.orange, dashed: true, width: 1.4 }),
        inside(y, F) ? dot([F.X(x), F.Y(y)], INK.orange) : "", inside(m, D) ? dot([D.X(x), D.Y(m)], INK.orange) : "",
        formula(30, TOP.y + 2, "f(x)", INK.line, 18), formula(30, LOW.y + 2, "f'(x)", INK.line, 18),
      ].join(""),
      handles,
      facts: [
        { id: "max", label: "מקסימום של f", value: where(-1) },
        { id: "min", label: "מינימום של f", value: where(1) },
        ...(kinds.includes(0) ? [{ id: "flat", label: "f' מתאפסת, אבל אין קיצון", value: where(0) }] : []),
        { id: "up", label: "f עולה", value: spansOf(1) },
        { id: "down", label: "f יורדת", value: spansOf(-1) },
        { id: "slope", label: `השיפוע של f כאשר x = ${rounded(x, 2).replace("≈ ", "")}`, value: rounded(m, 2) },
        ...(s.bends ? [{ id: "bends", label: "נקודות הפיתול של f, שהן הקיצון של f'", value: bends.map((b) => `x ${rounded(b, 2).startsWith("≈") ? "" : "= "}${rounded(b, 2)}`).join(", ") || "אין" }] : []),
      ],
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, KEYS, "גרף שלי"),
    { kind: "choice", label: "מה גוררים", value: s.side, options: [["prime", "את הנגזרת f'"], ["f", "את הפונקציה f"]], set: (side) => ({ ...s, side }) },
    { kind: "slider", label: "נקודות אפס של f'", value: s.n, text: String(s.n), min: 1, max: 4, step: 1, set: (n) => ({ ...s, ...START[n] }) },
    { kind: "check", label: "צבע לפי הסימן של f'", value: s.signs, set: (signs) => ({ ...s, signs }) },
    { kind: "check", label: "הצג משיק", value: s.tangent, set: (tangent) => ({ ...s, tangent }) },
    { kind: "check", label: "הצג נקודות פיתול", value: s.bends, set: (bends) => ({ ...s, bends }) },
    { kind: "button", label: "הפוך את הסימן של f'", apply: () => put({ ...s, k: -s.k }, nodesOf(s).map((p) => ({ x: p.x, y: -p.y }))) },
  ],
  drag(s, id, px, py) {
    const nodes = nodesOf(s);
    if (id === "x") return { ...s, x: Number(held(F.toX(px), F.left + 0.1, F.right - 0.1).toFixed(2)) };
    if (id === "c") {
      const move = snap(toY(F, py) - build(nodes, s.k).f(0));
      return put(s, shifted(nodes.map((p) => ({ ...p, y: p.y + move }))));
    }
    const i = Number(id.slice(1));
    const x = held(snap(F.toX(px)), (nodes[i - 1]?.x ?? -5.75) + GAP, (nodes[i + 1]?.x ?? 5.75) - GAP);
    if (id[0] === "p") return put(s, nodes.map((p, j) => (j === i ? { x, y: apart(held(snap(toY(F, py)), -4, 4), [nodes[i - 1]?.y, nodes[i + 1]?.y]) } : p)));
    const steep = nodes.slice(1).map((p, j) => (p.y - nodes[j].y) / (p.x - nodes[j].x));
    if (id[0] === "z") {
      // the heights of f' stay, so its area, and with it f, changes
      const xs = nodes.map((p, j) => (j === i ? x : p.x));
      return put(s, shifted(raise(xs, steep, nodes[0].y)));
    }
    const y = held(toY(D, py), -4.2, 4.2);
    if (nodes.length === 1) return { ...s, k: Math.abs(y) < 0.2 ? (y < 0 ? -0.25 : 0.25) : snap(y) || 0.25 };
    const mid = (nodes[i].x + nodes[i + 1].x) / 2;
    const now = build(nodes, s.k).df(mid);
    const next = y === 0 ? 0.1 : y;
    const least = FLAT / (nodes[i + 1].x - nodes[i].x);
    const slope = (steep[i] * next) / now;
    return put(s, shifted(raise(nodes.map((p) => p.x), steep.map((v, j) => (j === i ? (Math.abs(slope) < least ? Math.sign(slope || 1) * least : slope) : v)), nodes[0].y)));
  },
  start: (s) => ({ ...s, x: s.x > F.right - 0.4 ? F.left + 0.1 : s.x }),
  step: (s, dt) => { const x = s.x + dt * 1.5; return x >= F.right - 0.1 ? { state: { ...s, x: F.right - 0.1 }, done: true } : { state: { ...s, x }, done: false }; },
};
/** The points of f from the mean slopes between them. */
const raise = (xs: readonly number[], steep: readonly number[], first: number): Node[] => { let y = first; return xs.map((x, i) => { if (i) y += steep[i - 1] * (x - xs[i - 1]); return { x, y }; }); };
/** f is known up to a constant, so a graph that leaves the picture is brought back into it. */
function shifted(nodes: Node[]): Node[] {
  const [low, high] = [Math.min(...nodes.map((p) => p.y)), Math.max(...nodes.map((p) => p.y))];
  const move = high - low > 8 ? -(high + low) / 2 : high > 4 ? 4 - high : low < -4 ? -4 - low : 0;
  return move ? nodes.map((p) => ({ x: p.x, y: p.y + move })) : nodes;
}
