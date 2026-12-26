import { hasVariable } from "../analysis/poly";
import type { GraphSeed } from "../graph/seed";
import { bin, num, substitute, toLatex, variable, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import type { Skeleton } from "../probability/shapes";
import { inside, readCondition, sideLimit, type Part } from "../piecewise/read";
import { at, close, fraction, Notes, NoWay, parts, tex, type Solved } from "../steps/common";
import { derivativeOf, tidyDerivative } from "../steps/derivative";
import { conditions, domainStep, edges } from "../steps/equation";
import { sortRoots, writeSet, type Root } from "../steps/sets";
import { eq, plugged, rootAt, valueAt, zerosOf, type Fun } from "../study/base";
import { middle, spansOf, table, type Span } from "../study/study";

/** Questions about a function as a whole: its range, whether it has an inverse, what it makes with another one, its symmetry and its period. */
export interface Answer extends Solved {
  question: string;
  sketch: Skeleton[];
  seed: GraphSeed;
  /** Smaller domains, as they are typed, in which the function has an inverse. */
  smaller?: string[];
}

export interface Given extends Fun {
  /** What was typed beside the function, or null. */
  part: Part | null;
  /** The domain, as it is written. */
  domain: string;
}
export const PI: Expr = { t: "const", name: "pi" };
export const INF = "\\infty";

/** f(x) = …, and a smaller domain if one was typed: x≥2, 0≤x≤π. */
export function readGiven(latex: string, condition = "", what = "הפונקציה"): Given {
  if (!latex.trim()) throw new NoWay(`חסרה ${what}`);
  const { expr: f, v, name, parameters, trig } = readFunction(latex);
  if (parameters.length) throw new NoWay(`יש כאן אות נוספת (${parameters.join(", ")}). צריך להציב בה מספר`);
  if (!hasVariable(f)) throw new NoWay("זו פונקציה קבועה. צריך פונקציה עם משתנה");
  const read = condition.trim() ? readCondition(condition, v) : null;
  if (read === "rest") throw new NoWay(`תחום כותבים כמו ${v}≥0 או 0≤${v}≤π`);
  const part = read;
  const range = part?.lo && part.hi ? { lo: part.lo.x, hi: part.hi.x, closed: true } : null;
  if (range && range.lo.value >= range.hi.value) throw new NoWay("בתחום צריך להיות יותר ממספר אחד");
  const natural = domainStep(f, v, new Notes()).holds;
  const defined = (x: number) => natural(x) && (!part || inside(part, x));
  const list = conditions(f);
  const fun: Given = { f, v, name, head: name === "y" ? "y" : `${name}(${v})`, trig, range, part, defined, cuts: [], value: (x) => at(f, v, x), domain: "" };
  const own = trig ? (range ? list.flatMap((c) => zerosOf(c.e, fun, new Notes()).roots) : null) : edges(list, v);
  if (!own && !trig) throw new NoWay("לא הצלחתי למצוא את תחום ההגדרה");
  const ends = [part?.lo?.x, part?.hi?.x, part?.not].filter((x): x is Root => !!x);
  const near = (x: number) => [x, x - 1e-6 * (1 + Math.abs(x)), x + 1e-6 * (1 + Math.abs(x))].some((t) => natural(t) && (!part || inside(part, t)));
  fun.cuts = same([...(own ?? []), ...ends].filter((c) => near(c.value)));
  const limits = part ? writeSet(sortRoots(ends), (x) => inside(part, x), v) : "";
  fun.domain = own ? writeSet(fun.cuts, defined, v) : [...list.map((c) => `${tex(c.e)}${c.rel}0`), limits].filter(Boolean).join(",\\ ") || `${v}\\in\\mathbb{R}`;
  if (fun.domain === "\\varnothing") throw new NoWay("הפונקציה לא מוגדרת לאף מספר בתחום הזה");
  return fun;
}
export const same = (list: readonly Root[]) => sortRoots(list).filter((r, i, all) => !i || !close(r.value, all[i - 1].value));
/** f(…) with anything inside. */
export const of = (g: Given, inside: string) => (g.name === "y" ? `y\\left(${inside}\\right)` : `${g.name}\\left(${inside}\\right)`);
export const said = (g: Given) => `$${g.head}=${tex(g.f)}$${g.part ? ` בתחום $${g.domain}$` : ""}`;
/** The first lines: the function and where it is defined. */
export function opening(g: Given, notes: Notes) {
  if (g.part) notes.aside("התחום", g.domain);
  else if (!conditions(g.f).length) notes.tell(`הפונקציה מוגדרת לכל $${g.v}$.`);
  else if (g.trig) notes.aside("תחום ההגדרה", g.domain);
  else domainStep(g.f, g.v, notes);
}

const isWave = (e: Expr) => e.t === "call" && /^(sin|cos|tan|cot)$/.test(e.fn) && hasVariable(e);
export const wavesOf = (e: Expr) => parts(e, isWave) as Extract<Expr, { t: "call" }>[];
/** k of sin(kx + b), or null when what is inside isn't linear. */
export function speed(w: Extract<Expr, { t: "call" }>, v: string): number | null {
  const [a, b, c, d] = [0, 1, 2.7, -4.3].map((x) => at(w.args[0], v, x));
  return close(c - a, 2.7 * (b - a)) && close(d - a, -4.3 * (b - a)) ? Math.abs(b - a) : null;
}
export const own = (w: Extract<Expr, { t: "call" }>) => (/^(tan|cot)$/.test(w.fn) ? 1 : 2);
/** 2π/k, written exactly when k is. */
export function periodRoot(halves: number, k: number): Root {
  const value = (halves * Math.PI) / k;
  const r = rootAt(value);
  return r.approx ? { expr: bin("/", halves === 1 ? PI : bin("*", num(halves), PI), rootAt(k).expr), value } : r;
}
export const repeats = (g: Pick<Given, "f" | "v">, T: number) => {
  let n = 0;
  for (let i = 0; i < 60; i++) {
    const x = -7.3 + i * 0.3137;
    const [a, b] = [at(g.f, g.v, x), at(g.f, g.v, x + T)];
    if (Number.isFinite(a) !== Number.isFinite(b)) return false;
    if (!Number.isFinite(a)) continue;
    if (Math.abs(a - b) > 1e-7 * (1 + Math.abs(a))) return false;
    n++;
  }
  return n > 8;
};
/** The least period, when every x is inside a wave whose speed is known. */
export function periodOf(g: Pick<Given, "f" | "v">): { T: Root; common: Root; each: Root[] } | null {
  const waves = wavesOf(g.f);
  const ks = waves.map((w) => speed(w, g.v));
  if (!waves.length || ks.some((k) => !k)) return null;
  const each = waves.map((w, i) => periodRoot(own(w), ks[i]!));
  let T = each[0].value;
  for (const p of each.slice(1)) {
    const f = fraction(p.value / T, 40);
    if (!f) return null;
    // the least common multiple of T and T·f
    T *= f[0];
  }
  const root = (x: number): Root => { const r = rootAt(x); if (!r.approx) return r; const q = fraction(x / each[0].value, 60); return q ? { expr: bin("*", rootAt(q[0] / q[1]).expr, each[0].expr), value: x } : r; };
  if (!repeats(g, T)) return null;
  const common = root(T);
  let best = T;
  for (let n = 2; n <= 12; n++) if (repeats(g, T / n)) best = T / n;
  return { T: root(best), common, each };
}

/** The function between its special points, where it only goes up or only goes down. */
export interface Piece { span: Span; from: number; to: number }
export interface Shape {
  points: Root[];
  pieces: Piece[];
  values: { x: Root; y: Root }[];
  /** The heights where the number of solutions of f(x) = k can change. */
  marks: Root[];
  count: (k: number) => number;
  /** The set of values, as it is written. */
  image: string;
  ok: boolean;
  /** The function that was looked at: one period of a function that repeats. */
  g: Given;
  period: Root | null;
}
const spread = (s: Span, n = 30): number[] => Array.from({ length: n }, (_, i) => {
  const t = (i + 0.5) / n;
  return s.lo && s.hi ? s.lo.value + (s.hi.value - s.lo.value) * t : s.lo ? s.lo.value + t * 7 : s.hi ? s.hi.value - 7 + t * 7 : -7 + 14 * t;
});
const signOf = (y: number) => (!Number.isFinite(y) || Math.abs(y) < 1e-11 ? 0 : Math.sign(y));
export const amount = (n: number, y?: Root) => (Number.isFinite(n) ? tex((y ?? rootAt(n)).expr) : n > 0 ? INF : `-${INF}`);

/** Where the function goes up and down, and the values it takes. The lines are written the way they are on a board. */
export function shapeOf(g0: Given, notes: Notes, letter = "y"): Shape {
  let g = g0;
  let period: Root | null = null;
  if (g.trig && !g.range) {
    const p = periodOf(g);
    if (!p || g.part) throw new NoWay("בפונקציה טריגונומטרית כזאת צריך לכתוב תחום סופי, למשל 0≤x≤2π");
    period = p.T;
    const half = rootAt(p.T.value / 2);
    const lo: Root = { expr: { t: "neg", a: half.expr }, value: -half.value };
    g = { ...g, range: { lo, hi: half, closed: true } };
    g.defined = (x) => g0.defined(x) && x > lo.value - 1e-9 && x < half.value + 1e-9;
    const cuts = conditions(g.f).flatMap((c) => zerosOf(c.e, g, new Notes()).roots);
    g.cuts = same([...cuts, lo, half]);
    notes.aside(`הפונקציה מחזורית, והמחזור הוא $${tex(p.T.expr)}$. לכן מספיק לבדוק מחזור אחד`, `${tex(lo.expr)}\\le ${g.v}\\le ${tex(half.expr)}`);
  }
  const { f, v } = g;
  const d = tidyDerivative(derivativeOf(f, v), v);
  const slope = (x: number) => at(d, v, x);
  notes.aside("גוזרים כדי לדעת איפה הפונקציה עולה ואיפה היא יורדת", `${g.name === "y" ? "y'" : `${g.name}'(${v})`}=${tex(d)}`);
  let critical: Root[] = [];
  let ok = true;
  const steady = constantTop(d);
  if (hasVariable(d) && !steady) {
    const z = zerosOf(d, g, notes);
    ok = z.complete;
    critical = z.roots.filter((r) => g.defined(r.value) && Number.isFinite(g.value(r.value)) && Number.isFinite(slope(r.value)));
  }
  const corners = (g.trig ? conditions(d).flatMap((c) => { try { return zerosOf(c.e, g, new Notes()).roots; } catch { return []; } }) : [...(edges(conditions(d), v) ?? []), ...kinksOf(f, v)]).filter((r) => g.defined(r.value) && !g.cuts.some((c) => close(c.value, r.value)));
  const points = same([...g.cuts, ...critical, ...corners]);
  const all = g.range ? points.filter((p) => p.value > g.range!.lo.value - 1e-9 && p.value < g.range!.hi.value + 1e-9) : points;
  const spans = spansOf({ range: null }, all).filter((s) => g.defined(middle(s)));
  ok &&= spans.every((s) => new Set(spread(s).filter(g.defined).map((x) => signOf(slope(x))).filter(Boolean)).size <= 1);
  const toward = (r: Root | null, side: 1 | -1): number => {
    const n = sideLimit(f, v, r ? r.value : side * -Infinity, r ? side : (-side as 1 | -1));
    if (typeof n !== "number") throw new NoWay(`לא הוכרע לאן הפונקציה שואפת ${r ? `ליד $${v}=${tex(r.expr)}$` : "באינסוף"}`);
    return n;
  };
  const pieces = spans.map((span): Piece => ({ span, from: toward(span.lo, 1), to: toward(span.hi, -1) }));
  const values = all.filter((p) => g.defined(p.value) && Number.isFinite(g.value(p.value))).map((x) => ({ x, y: valueAt(f, v, x) }));
  for (const c of corners) if (!Number.isFinite(slope(c.value))) notes.tell(`ב-$${v}=${tex(c.expr)}$ אין נגזרת, אבל הפונקציה מוגדרת. גם שם היא יכולה לשנות כיוון.`);
  if (!critical.length && !corners.length && spans.length === 1) notes.tell(slope(middle(spans[0])) > 0 ? "הנגזרת **חיובית** בתחום, ולכן הפונקציה עולה ממש." : "הנגזרת **שלילית** בתחום, ולכן הפונקציה יורדת ממש.");
  else notes.aside("טבלה: סימן הנגזרת בכל חלק", table({ v, range: g.range, defined: g.defined }, all, [
    { head: g.name === "y" ? "y'" : `${g.name}'`, at: (p) => (!g.defined(p.value) ? "\\times" : critical.some((c) => close(c.value, p.value)) ? "0" : corners.some((c) => close(c.value, p.value)) ? "\\nexists" : " "), on: (s) => (!g.defined(middle(s)) ? "\\times" : slope(middle(s)) > 0 ? "+" : "-") },
    { head: g.head, at: (p) => (g.defined(p.value) ? " " : "\\times"), on: (s) => (!g.defined(middle(s)) ? "\\times" : slope(middle(s)) > 0 ? "\\nearrow" : "\\searrow") },
  ]));
  const known = (n: number) => values.find((s) => close(s.y.value, n))?.y ?? rootAt(n);
  const marks = same([...pieces.flatMap((p) => [p.from, p.to]).filter(Number.isFinite).map(known), ...values.map((s) => s.y)]);
  const count = (k: number) => pieces.filter((p) => k > Math.min(p.from, p.to) + 1e-9 && k < Math.max(p.from, p.to) - 1e-9).length + values.filter((s) => Math.abs(s.y.value - k) < 1e-8 * (1 + Math.abs(k))).length;
  return { points: all, pieces, values, marks, count, image: writeSet(marks, (k) => count(k) > 0, letter), ok, g, period };
}
const constantTop = (e: Expr): boolean => (e.t === "neg" ? constantTop(e.a) : e.t === "bin" && e.op === "/" && !hasVariable(e.a));
/** Where |u| has a corner. */
const kinksOf = (f: Expr, v: string): Root[] => parts(f, (e) => e.t === "call" && e.fn === "abs").flatMap((e) => edges([{ e: (e as Extract<Expr, { t: "call" }>).args[0], rel: "\\ne " }], v) ?? []);

/** The values at the points and at the ends, line by line. */
export function writeValues(s: Shape, notes: Notes) {
  const { f, v } = s.g;
  for (const p of s.values) { const way = plugged(f, v, p.x); const flat = way.replace(/\s/g, "") === tex(p.y.expr).replace(/\s/g, ""); notes.aside(`הערך ב-$${v}=${tex(p.x.expr)}$`, `${of(s.g, tex(p.x.expr))}=${flat ? tex(p.y.expr) : `${way}${eq(p.y)}`}`); }
  const seen = new Set<string>();
  for (const { span, from, to } of s.pieces) for (const [r, n, side] of [[span.lo, from, "+"], [span.hi, to, "-"]] as const) {
    if (r && s.values.some((p) => close(p.x.value, r.value) && close(p.y.value, n))) continue;
    const line = `\\lim_{${v}\\to ${r ? `${tex(r.expr)}^{${side}}` : side === "+" ? `-${INF}` : INF}}${s.g.head}=${amount(n)}`;
    if (!seen.has(line)) notes.aside(r ? "גבול בקצה שלא שייך לתחום" : "גבול באינסוף", line);
    seen.add(line);
  }
}
/** Many numbers of the domain, for the checks. */
export function samples(g: Given, n = 400): number[] {
  const near = g.cuts.flatMap((c) => [1e-3, 0.02, 0.3, 1.1].flatMap((h) => [c.value - h, c.value + h]));
  const [lo, hi] = g.range ? [g.range.lo.value, g.range.hi.value] : [g.part?.lo?.x.value ?? -9, g.part?.hi?.x.value ?? 9];
  const [a, b] = lo < hi ? [Math.max(lo, hi - 20), hi] : [lo, hi];
  const [from, to] = g.part?.lo && !g.part.hi ? [lo, lo + 18] : !g.part?.lo && g.part?.hi ? [hi - 18, hi] : [a, b];
  return [...near, ...Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 0.37)) / n)].filter((x) => g.defined(x) && Number.isFinite(g.value(x)));
}
export const inX = (e: Expr, v: string) => toLatex(v === "x" ? e : substitute(e, v, variable("x")));
export { close };
