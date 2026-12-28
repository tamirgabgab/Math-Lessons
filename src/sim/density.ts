import { quad } from "../analysis/quadrature";
import { bound, nice } from "../draw/nice";
import { evaluate, num, substitute, toNotebook } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { FAMILIES, type FamilyId } from "../stats/distributions";
import { invert } from "../stats/special";
import { pickExample, type Example } from "./examples";
import { axes, clipped, curve, planeOf, rounded, snap, toY, type Box, type Fn, type Plane } from "./plane";
import { dot, formula, INK, line, ltr, path, poly, text, type P } from "./svg";
import type { Control, Fact, Handle, Sim } from "./types";

/** A density and its cumulative distribution, one above the other: the area above is the height below. */
type State = {
  kind: string;
  p1: number; p2: number; p3: number;
  /** A density that was typed, with the ends of its range. */
  latex: string; lo: string; hi: string;
  /** "x,y; x,y": a broken line. Its heights are kept with the area 1. */
  points: string;
  /** What is dragged: a point, an interval, or a height of F that is taken back to x. */
  mode: string;
  t: number; u: number; q: number;
};
const TOP: Box = { x: 40, y: 10, w: 576, h: 160 };
const LOW: Box = { x: 40, y: 206, w: 576, h: 160 };
const MIDDLE = 188;
const DISCRETE: Record<string, FamilyId> = { die: "discrete-uniform", binomial: "binomial", geometric: "geometric" };

interface Law {
  f: Fn;
  F: Fn;
  /** The smallest x with F(x) ≥ q. */
  back: Fn;
  left: number;
  right: number;
  /** The top of the picture of f. */
  top: number;
  /** Written in the corner. */
  name?: string;
  /** The letters and their values, for a law that has them. */
  values?: string;
  c?: number;
  handles: { id: string; label: string; x: number; y: number }[];
}

/** ∫ f, also with corners inside, which are closed in until they don't matter. */
function area(f: Fn, a: number, b: number, more = 24): number {
  const whole = quad(f, a, b);
  if (Number.isFinite(whole) || !Number.isFinite(a) || !Number.isFinite(b)) return whole;
  const m = (a + b) / 2;
  if (more) return area(f, a, m, more - 1) + area(f, m, b, more - 1);
  const h = [a, m, b].map((x) => Math.abs(f(x)));
  // beside a place where it isn't bounded the middle is far from the ends
  return Math.max(...h) < 4 * Math.min(...h) + 1e-6 ? f(m) * (b - a) : NaN;
}
/** c = 1/9000, also when it's small. */
function constantText(c: number): string {
  const over = 1 / c;
  if (over > 1.5 && over < 1e9 && Math.abs(over - Math.round(over)) < 1e-9 * over) return `1/${Math.round(over)}`;
  const n = nice(c);
  return n.exact && Math.abs(c) > 1e-3 ? n.text : `≈ ${Number(c.toPrecision(4))}`;
}

const typedOnes = new Map<string, Law>();
/** A density that is typed up to a constant: c is found so that the whole area is 1. Throws a message in Hebrew when there is no such c. */
export function typedLaw(latex: string, from: string, to: string): Law {
  const key = [latex, from, to].join("|");
  const known = typedOnes.get(key);
  if (known) return known;
  const { expr, v, parameters } = readFunction(latex);
  if (parameters.length > 1) throw new Error(`יש כאן יותר מקבוע אחד: ${parameters.join(", ")}`);
  const [letter] = parameters;
  const g = letter ? substitute(expr, letter, num(1)) : expr;
  const [lo, hi] = [bound(from, "מ-"), bound(to, "עד")];
  if (!(lo < hi)) throw new Error("הקצה הראשון צריך להיות קטן מהשני");
  const f = (x: number) => (x < lo || x > hi ? 0 : evaluate(g, { [v]: x }));
  const N = 400;
  const middle = Number.isFinite(lo) ? lo : Number.isFinite(hi) ? hi : 0;
  /** From the middle to an end in short pieces, so that a narrow density isn't missed on the way. */
  const pieces = (end: number, way: 1 | -1) => {
    const at = [middle];
    if (Number.isFinite(end)) for (let i = 1; end !== middle && i <= N; i++) at.push(middle + ((end - middle) * i) / N);
    else for (let d = 0.05; d < 1e4; d = d < 5 || d > 100 ? d * 1.25 : d + 1) at.push(middle + way * d);
    return { at, areas: at.slice(1).map((x, i) => way * area(f, at[i], x)), rest: way * quad(f, at[at.length - 1], end) };
  };
  const sides = [pieces(lo, -1), pieces(hi, 1)];
  const total = sides.reduce((sum, { areas, rest }) => areas.reduce((x, y) => x + y, sum + rest), 0);
  if (!Number.isFinite(total) || Math.abs(total) < 1e-9) throw new Error("השטח שמתחת לפונקציה אינסופי או 0, ולכן אין קבוע שנותן שטח 1");
  /** Until almost all of the area is inside. */
  const [L, R] = sides.map(({ at, areas, rest }, side) => {
    const end = [lo, hi][side];
    if (Number.isFinite(end)) return end;
    let i = at.length - 1;
    for (let out = rest; i > 1 && (out += areas[i - 1]) / total <= 0.004; ) i--;
    return at[i];
  });
  const inside = Array.from({ length: N }, (_, i) => L + ((i + 0.5) * (R - L)) / N);
  if (letter && inside.some((x) => Math.abs(evaluate(expr, { [v]: x, [letter]: 2 }) - 2 * f(x)) > 1e-6 * (1 + Math.abs(f(x))))) throw new Error(`הקבוע ${letter} צריך לכפול את כל הפונקציה`);
  if (inside.some((x) => !Number.isFinite(f(x)))) throw new Error("הפונקציה לא מוגדרת בכל התחום הזה");
  if (inside.some((x) => f(x) / total < -1e-9)) throw new Error("הפונקציה מחליפה סימן בתחום, ולכן היא לא יכולה להיות צפיפות");
  const w = (R - L) / N;
  const sums = [quad(f, lo, L) / total];
  for (let i = 0; i < N; i++) sums.push(sums[i] + area(f, L + i * w, L + (i + 1) * w) / total);
  const F = (x: number) => {
    if (x <= lo) return 0;
    if (x >= hi) return 1;
    if (x <= L) return quad(f, lo, x) / total;
    const i = Math.min(N, Math.floor((x - L) / w));
    const from = L + i * w;
    return Math.min(1, sums[i] + (x - from < 1e-12 ? 0 : area(f, from, x) / total));
  };
  const pad = (R - L) * 0.07;
  const heights = inside.map((x) => f(x) / total).sort((a, b) => a - b);
  // a density that isn't bounded at an end doesn't flatten the rest
  const top = Math.min(heights[N - 1], 4 * heights[Math.floor(N * 0.8)] || heights[N - 1]) * 1.15;
  const law: Law = { f: (x) => f(x) / total, F, back: (q) => invert(F, q, lo, hi), left: L - pad, right: R + pad, top, c: 1 / total, name: `f(${v})=${letter ? "" : "c\\cdot\\left("}${toNotebook(expr)}${letter ? "" : "\\right)"}`, handles: [] };
  if (typedOnes.size > 40) typedOnes.clear();
  typedOnes.set(key, law);
  return law;
}

const read = (points: string): P[] => points.split(";").map((p) => p.split(",").map(Number) as unknown as P);
const write = (ps: readonly P[]) => ps.map(([x, y]) => `${x},${Number(y.toFixed(5))}`).join("; ");
const areaOf = (ps: readonly P[]) => ps.slice(1).reduce((s, [x, y], i) => s + ((x - ps[i][0]) * (y + ps[i][1])) / 2, 0);
/** The heights that make the area 1. */
const whole = (ps: readonly P[]): P[] => { const a = areaOf(ps); return ps.map(([x, y]) => [x, y / a]); };

function brokenLaw(points: string): Law {
  const ps = whole(read(points));
  const f = (x: number) => { const i = ps.findIndex(([a], k) => k < ps.length - 1 && x >= a && x <= ps[k + 1][0]); if (i < 0) return 0; const [[a, y], [b, z]] = [ps[i], ps[i + 1]]; return y + ((z - y) * (x - a)) / (b - a); };
  const F = (x: number) => (x >= ps[ps.length - 1][0] ? 1 : areaOf([...ps.filter(([a]) => a < x), ...(x > ps[0][0] ? [[x, f(x)] as P] : [])]));
  return { f, F, back: (q) => invert(F, q, ps[0][0], ps[ps.length - 1][0]), left: -0.6, right: 8.6, top: 0.72, handles: ps.map(([x, y], i) => ({ id: `n${i}`, label: `נקודה ${i + 1} של הצפיפות`, x, y })) };
}

export function lawOf(s: State): Law {
  const { kind, p1, p2, p3 } = s;
  if (kind === "typed") return typedLaw(s.latex, s.lo, s.hi);
  if (kind === "points") return brokenLaw(s.points);
  if (kind === "triangle") {
    const [a, m, b, h] = [p1, p2, p3, 2 / (p3 - p1)];
    const f = (x: number) => (x <= a || x >= b ? 0 : x < m ? (h * (x - a)) / (m - a) : x > m ? (h * (b - x)) / (b - m) : h);
    const F = (x: number) => (x <= a ? 0 : x >= b ? 1 : x < m ? (f(x) * (x - a)) / 2 : 1 - (f(x) * (b - x)) / 2);
    return { f, F, back: (q) => invert(F, q, a, b), left: -0.6, right: 8.6, top: h * 1.2, values: `a = ${a}, m = ${m}, b = ${b}`, handles: [{ id: "p1", label: "ההתחלה a", x: a, y: 0 }, { id: "p2", label: "השיא m", x: m, y: h }, { id: "p3", label: "הסוף b", x: b, y: 0 }] };
  }
  const of = FAMILIES[DISCRETE[kind] ?? (kind as FamilyId)].make(kind === "die" ? [1, p1] : [p1, p2], String);
  const { pdf: f, cdf: F, quantile: back } = of;
  const law = { f, F, back };
  if (kind === "uniform") return { ...law, left: -0.6, right: 8.6, top: 1.3 / (p2 - p1), values: `a = ${p1}, b = ${p2}`, handles: [{ id: "p1", label: "ההתחלה a", x: p1, y: f(p1) }, { id: "p2", label: "הסוף b", x: p2, y: f(p2) }] };
  if (kind === "exponential") return { ...law, left: -0.6, right: 8.6, top: p1 * 1.15, values: `λ = ${p1}`, handles: [{ id: "p1", label: "התוחלת 1/λ", x: 1 / p1, y: f(1 / p1) }] };
  if (kind === "normal") return { ...law, left: -6, right: 6, top: f(p1) * 1.2, values: `μ = ${p1}, σ = ${p2}`, handles: [{ id: "p1", label: "התוחלת μ", x: p1, y: f(p1) }, { id: "p2", label: "סטיית התקן σ", x: p1 + p2, y: f(p1 + p2) }] };
  const last = kind === "geometric" ? Math.max(4, Math.min(20, back(0.985))) : p1;
  return { ...law, left: kind === "binomial" ? -0.8 : 0.2, right: last + 0.8, top: Math.max(...Array.from({ length: last + 1 }, (_, k) => f(k))) * 1.2, values: kind === "die" ? `n = ${p1}` : kind === "geometric" ? `p = ${p1}` : `n = ${p1}, p = ${p2}`, handles: [] };
}

const EXAMPLES: Example<State>[] = [
  { title: "אחידה", state: { kind: "uniform", p1: 1, p2: 6, t: 3, u: 5 } },
  { title: "מעריכית", state: { kind: "exponential", p1: 0.5, t: 2, u: 4 } },
  { title: "נורמלית", state: { kind: "normal", p1: 0, p2: 1.5, t: 1, u: 2 } },
  { title: "משולשת", state: { kind: "triangle", p1: 1, p2: 3, p3: 7, t: 3, u: 5 } },
  { title: "f(x) = cx²", state: { kind: "typed", latex: "f(x)=cx^2", lo: "0", hi: "3", t: 2, u: 2.5 } },
  { title: "f(x) = cxe⁻ˣ", state: { kind: "typed", latex: "f(x)=cxe^{-x}", lo: "0", hi: "∞", t: 2, u: 3 } },
  { title: "צפיפות שמציירים", state: { kind: "points", points: "0,0; 2,0.25; 4,0.1; 6,0.2; 8,0", t: 3, u: 5 } },
  { title: "קובייה, בדידה", state: { kind: "die", p1: 6, t: 3, u: 5 } },
  { title: "בינומית", state: { kind: "binomial", p1: 8, p2: 0.4, t: 3, u: 5 } },
  { title: "גאומטרית", state: { kind: "geometric", p1: 0.3, t: 3, u: 5 } },
];

const short = (v: number) => ltr(String(Number(v.toFixed(3))));
const quantileName = (q: number) => (q === 0.5 ? "החציון" : q === 0.25 ? "הרבעון התחתון" : q === 0.75 ? "הרבעון העליון" : `האחוזון ה-${ltr(String(Number((q * 100).toFixed(1))))}`);

/** The state for a density that was typed. */
export function ownDensity(latex: string, lo: string, hi: string): Partial<State> & Record<string, string | number> {
  const { left, right, back } = typedLaw(latex, lo, hi);
  const top = planeOf(left, right, 0, 1, TOP);
  const near = (x: number) => snap(Math.min(right, Math.max(left, x)), { ...top, step: top.step / 5 });
  return { kind: "typed", latex, lo, hi, t: near(back(0.5)), u: near(back(0.8)) };
}

export const density: Sim<State> = {
  id: "density",
  title: "צפיפות והתפלגות מצטברת",
  about: "השטח מתחת ל-f עד הנקודה הוא הגובה של F מתחתיה. אפשר לגרור נקודה, קטע או גובה של F, וגם את הצורה של הצפיפות",
  play: "צובר את השטח משמאל לימין",
  initial: { kind: "uniform", p1: 1, p2: 6, p3: 7, latex: "f(x)=cx^2", lo: "0", hi: "3", points: "0,0; 2,0.25; 4,0.1; 6,0.2; 8,0", mode: "point", t: 3, u: 5, q: 0.5 },
  draw(s, shown) {
    const law = lawOf(s);
    const { f, F, left, right } = law;
    const steps = s.kind in DISCRETE;
    const [top, low] = [planeOf(left, right, -0.12 * law.top, law.top, TOP), planeOf(left, right, -0.13, 1.1, LOW)];
    const back = s.mode === "inverse";
    const held = (x: number) => Math.min(right, Math.max(left, x));
    const found = back ? law.back(s.q) : s.t;
    const x = held(found);
    const out = back && Math.abs(found - x) > 1e-9;
    const u = s.mode === "interval" ? Math.max(x, held(s.u)) : null;
    const [from, to] = u === null ? [left, x] : [x, u];
    const chosen = (k: number) => (u === null || k > x + 1e-9) && k <= to + 1e-9;
    const values = steps ? Array.from({ length: Math.floor(right) - Math.ceil(left) + 1 }, (_, i) => Math.ceil(left) + i) : [];
    const inner = (Math.max(from, law.back(0.001)) + to) / 2;
    const p = u === null ? F(x) : F(u) - F(x);
    const X = (v: number) => top.X(v);
    const shade = steps ? "" : poly([[X(from), top.Y(0)], ...Array.from({ length: 201 }, (_, i): P => { const at = from + ((to - from) * i) / 200; return [X(at), top.Y(Math.min(2 * law.top, f(at) || 0))]; }), [X(to), top.Y(0)]], { color: "none", fill: INK.blue, opacity: 0.3 }, true);
    const above = steps ? values.map((k) => line([X(k), top.Y(0)], [X(k), top.Y(f(k))], { color: chosen(k) ? INK.blue : INK.soft, width: 7 })).join("") : curve(f, top, INK.line, left, right, true);
    const edges = [left, ...values, right];
    const below = steps
      ? edges.slice(1).map((b, i) => { const y = low.Y(F(edges[i])); return line([X(edges[i]), y], [X(b), y], { color: INK.green, width: 3 }) + (i ? dot([X(edges[i]), y], INK.green, 4) : "") + (i < edges.length - 2 ? `<circle cx="${X(b).toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#ffffff" stroke="${INK.green}" stroke-width="2"/>` : ""); }).join("")
      : path(Array.from({ length: 301 }, (_, i) => { const at = left + ((right - left) * i) / 300; return `${i ? "L" : "M"}${X(at).toFixed(1)} ${low.Y(F(at)).toFixed(1)}`; }).join(""), { color: INK.green, width: 3 });
    // the height that is the same number as the area above
    const height = (at: number) => line([X(at), top.Y(0)], [X(at), low.Y(Math.max(0, F(at)))], { color: INK.orange, width: 1.5, dashed: true }) + line([LOW.x, low.Y(F(at))], [X(at), low.Y(F(at))], { color: INK.orange, width: 1.5, dashed: true });
    const bar: [P, P] = u === null ? [[X(x), low.Y(0)], [X(x), low.Y(F(x))]] : [[LOW.x + 3, low.Y(F(x))], [LOW.x + 3, low.Y(F(u))]];
    const [a, b] = [short(x), u === null ? "" : short(u)];
    const event = u === null ? ltr(`P(X ≤ ${a})`) : ltr(`P(${a} < X ${steps ? "≤" : "<"} ${b})`);
    const facts: Fact[] = [
      ...(law.c === undefined ? [] : [{ id: "c", label: "הקבוע c, שנותן שטח 1", value: constantText(law.c) }]),
      ...(back
        ? [{ id: "x", label: quantileName(s.q), value: rounded(found) }]
        : [...(u === null ? [] : [{ id: "Fb", label: ltr(`F(${b})`), value: rounded(F(u), 4) }, { id: "Fa", label: ltr(`F(${a})`), value: rounded(F(x), 4) }]), { id: "p", label: u === null ? event : `${event}, ההפרש`, value: rounded(p, 4) }]),
    ];
    const handles: Handle[] = [
      ...law.handles.map((h) => ({ id: h.id, label: h.label, x: X(h.x), y: top.Y(h.y), color: INK.purple })),
      ...(back
        ? [{ id: "q", label: "הגובה של F", x: LOW.x, y: low.Y(s.q), color: INK.orange }]
        : [{ id: "t", label: u === null ? "הנקודה" : "תחילת הקטע", x: X(x), y: MIDDLE, color: INK.orange }, ...(u === null ? [] : [{ id: "u", label: "סוף הקטע", x: X(u), y: MIDDLE, color: INK.orange }])]),
    ];
    return {
      svg: [
        clipped(axes(top, 3), { x: 0, y: 0, w: 640, h: MIDDLE - 2 }), clipped(axes(low, 3), { x: 0, y: 194, w: 640, h: 186 }),
        clipped(shade + above, TOP), clipped(below, LOW),
        ...(out
          ? [line([LOW.x, low.Y(s.q)], [X(x), low.Y(s.q)], { color: INK.orange, width: 1.5, dashed: true })]
          : [height(x), u === null ? "" : height(u), line(...bar, { color: INK.blue, width: 5 }), dot([X(x), low.Y(F(x))], INK.orange)]), u === null ? "" : dot([X(u), low.Y(F(u))], INK.orange),
        shown("p") && !back && !steps && X(to) - X(inner) > 30 && f(inner) > 0.25 * law.top ? text(X(inner), top.Y(f(inner) / 2), rounded(p, 3), { size: 19, bold: true, color: INK.blue }) : "",
        // where the density is low
        law.name ? formula(law.back(0.5) > (left + right) / 2 ? TOP.x + 8 : 400, TOP.y + 2, law.name, INK.line, 17) : text(610, TOP.y + 12, steps ? "P(X = k)" : "f(x)", { size: 17, anchor: "end" }),
        law.values ? text(610, TOP.y + 34, law.values, { size: 15, anchor: "end", color: INK.purple }) : "",
        text(610, low.Y(0) - 14, steps ? "F(k)" : "F(x)", { size: 17, anchor: "end", color: INK.green }),
      ].join(""),
      handles,
      facts,
      ...(out ? { hint: "הנקודה הזאת מחוץ לתמונה. הערך שלה נכון." } : {}),
    };
  },
  controls: (s): Control<State>[] => {
    const chance = (key: "p1" | "p2"): Control<State> => ({ kind: "slider", label: "הסיכוי להצלחה p", value: s[key], text: String(s[key]), min: 0.05, max: 0.95, step: 0.05, set: (p) => ({ ...s, [key]: p }) });
    return [
      pickExample(s, EXAMPLES, ["kind", "latex"], "צפיפות שלי"),
      { kind: "choice", label: "מה גוררים", value: s.mode, options: [["point", "נקודה: P(X ≤ t)"], ["interval", "קטע: F(b) − F(a)"], ["inverse", "גובה של F: אחוזונים"]], set: (mode) => ({ ...s, mode, u: Math.max(s.t, s.u) }) },
      ...(s.kind === "die" || s.kind === "binomial" ? [{ kind: "slider" as const, label: s.kind === "die" ? "מספר הפאות n" : "מספר הניסיונות n", value: s.p1, text: String(s.p1), min: 2, max: s.kind === "die" ? 12 : 20, step: 1, set: (p1: number) => ({ ...s, p1 }) }] : []),
      ...(s.kind === "binomial" ? [chance("p2")] : s.kind === "geometric" ? [chance("p1")] : []),
      ...(s.mode === "inverse" ? [0.25, 0.5, 0.75].map((q) => ({ kind: "button" as const, label: quantileName(q), apply: () => ({ ...s, q }) })) : []),
    ];
  },
  drag(s, id, px, py) {
    const law = lawOf(s);
    const top: Plane = planeOf(law.left, law.right, -0.12 * law.top, law.top, TOP);
    const x = snap(top.toX(px), top);
    const within = (v: number, low: number, high: number) => Number(Math.min(high, Math.max(low, v)).toFixed(3));
    if (id === "q") return { ...s, q: within(Math.round(toY(planeOf(0, 1, -0.13, 1.1, LOW), py) * 100) / 100, 0.01, 0.99) };
    if (id === "t") return { ...s, t: within(x, law.left, s.mode === "interval" ? s.u : law.right) };
    if (id === "u") return { ...s, u: within(x, s.t, law.right) };
    if (id[0] === "n") {
      const ps = whole(read(s.points));
      const i = Number(id.slice(1));
      const at = within(Math.round(top.toX(px) * 4) / 4, (ps[i - 1]?.[0] ?? -0.75) + 0.5, (ps[i + 1]?.[0] ?? 8.75) - 0.5);
      const flat = ps.map((p, j): P => (j === i ? [at, 0] : p));
      const [rest, width] = [areaOf(flat), areaOf(flat.map(([a], j): P => [a, j === i ? 1 : 0]))];
      // all the heights change to keep the area, and this one stays under the mouse
      const y = within(toY(top, py), 0, Math.min(0.65, 0.95 / width));
      const next = whole(rest < 1e-6 ? flat.map(([a], j): P => [a, j === i ? 1 : 0]) : flat.map(([a, h], j): P => [a, j === i ? (y * rest) / (1 - y * width) : h]));
      // none of them leaves the picture
      return next.some(([, h]) => h > 0.7) ? s : { ...s, points: write(next) };
    }
    const { kind, p1, p2, p3 } = s;
    if (kind === "exponential") return { ...s, p1: within(1 / Math.max(0.3, top.toX(px)), 0.2, 2.5) };
    if (kind === "normal") return id === "p1" ? { ...s, p1: within(x, -3, 3) } : { ...s, p2: within(x - p1, 0.4, 2.5) };
    if (id === "p1") return { ...s, p1: within(x, 0, p2 - 0.5) };
    if (id === "p3") return { ...s, p3: within(x, p2 + 0.5, 8) };
    return { ...s, p2: within(x, p1 + 0.5, kind === "triangle" ? p3 - 0.5 : 8) };
  },
  start(s) {
    const { left, right } = lawOf(s);
    if (s.mode === "inverse") return s.q > 0.985 ? { ...s, q: 0.01 } : s;
    if (s.mode === "interval") return s.u > right - 1e-6 ? { ...s, u: s.t } : s;
    return s.t > right - 1e-6 ? { ...s, t: left } : s;
  },
  step(s, dt) {
    const { left, right } = lawOf(s);
    if (s.mode === "inverse") { const q = s.q + dt / 7; return { state: { ...s, q: Math.min(0.99, q) }, done: q >= 0.99 }; }
    const key = s.mode === "interval" ? "u" : "t";
    const next = s[key] + ((right - left) / 7) * dt;
    return { state: { ...s, [key]: Math.min(right, next) }, done: next >= right };
  },
};
