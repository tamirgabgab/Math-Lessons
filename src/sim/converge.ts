import { limitOf } from "../analysis/asymptotic";
import { evaluate, isConstant, num, substitute, variable, type Expr } from "../investigate/expr";
import { domain } from "../powers/domain";
import { sumOf } from "../powers/sum";
import { readSeries, readSum } from "../powers/term";
import { points, rangeTex, readRange, top, uniform, type Range } from "../powers/uniform";
import { NoWay, tex } from "../steps/common";
import { cached } from "./surfaces";
import { pickExample, type Example } from "./examples";
import { axes, clipped, curve, niceStep, plane, planeOf, rounded, toY, typed, type Box, type Fn } from "./plane";
import { dot, formula, INK, line, ltr, poly, text, type P } from "./svg";
import type { Fact, Sim } from "./types";

/** A sequence of functions, or the partial sums of a series, that comes close to its limit: does the whole graph get into the strip f ± ε? */
type State = { kind: string; latex: string; first: number; range: string; n: number; eps: number };

const BOX: Box = { x: 24, y: 52, w: 592, h: 286 };
/** The slider of n. */
const MOST = 60;
/** How far N is looked for: a term of a sequence is calculated at once, a partial sum is not. */
const FAR = { sequence: 2 ** 20, series: 200 };

const seq = (title: string, latex: string, range: string, eps = 0.2): Example<State> => ({ title, state: { kind: "sequence", latex, range, first: 1, n: 3, eps } });
const sum = (title: string, latex: string, range: string, first: number, eps = 0.2): Example<State> => ({ title, state: { kind: "series", latex, range, first, n: 3, eps } });
const EXAMPLES: Example<State>[] = [
  seq("xⁿ בקטע [0,1)", "x^n", "[0,1)"),
  seq("xⁿ בקטע [0,0.8]", "x^n", "[0,0.8]"),
  seq("sin(nx)/n", "\\frac{\\sin(nx)}{n}", "R"),
  seq("√(x²+1/n)", "\\sqrt{x^2+\\frac{1}{n}}", "[-2,2]"),
  seq("nx/(1+n²x²), גבעה שלא נמוכה", "\\frac{nx}{1+n^2x^2}", "[0,2]"),
  seq("arctan(nx), גבול לא רציף", "\\arctan(nx)", "R", 0.5),
  seq("(1+x/n)ⁿ", "\\left(1+\\frac{x}{n}\\right)^n", "[0,2]", 0.5),
  sum("הטור Σxⁿ בקטע [0,1)", "x^n", "[0,1)", 0, 0.5),
  sum("הטור Σxⁿ בקטע [-0.6,0.6]", "x^n", "[-0.6,0.6]", 0),
  sum("הטור Σxⁿ/n!", "\\frac{x^n}{n!}", "[-2,2]", 0, 0.5),
  sum("הטור Σsin(nx)/n²", "\\frac{\\sin(nx)}{n^2}", "[0,2\\pi]", 1),
  sum("הטור Σx²/(1+x²)ⁿ, סכום לא רציף", "\\frac{x^2}{\\left(1+x^2\\right)^n}", "[-1,1]", 0, 0.3),
];

interface Gap { x: number; y: number }
export interface Family {
  I: Range;
  first: number;
  /** The term of the sequence, or the partial sum. */
  at: (n: number, x: number) => number;
  /** The limit. */
  f: Fn;
  /** The greatest distance, and where. ∞ when it isn't bounded. */
  gap: (n: number) => Gap;
  /** The first n from which the whole graph is in the strip: null when there is none, NaN when it's farther than we look. */
  reach: (eps: number) => number | null;
  verdict: "uniform" | "not" | "unknown";
  /** Some values of the limit weren't found, so the greatest distance may be more. */
  partly: boolean;
  latex: string;
}

/** Two places far along the sequence that agree. The farther pairs are for points where it is slow, the last one for factorials. */
const PAIRS = [[1e6, 1e7 + 1], [1e8, 1e9 + 1], [1e10, 1e11 + 1], [1e13, 1e14 + 1], [120, 165]];
function limitAt(u: Expr, x: number): number {
  let [best, gap] = [NaN, Infinity];
  for (const [p, q] of PAIRS) {
    const [a, b] = [evaluate(u, { n: p, x }), evaluate(u, { n: q, x })];
    const d = Math.abs(a - b);
    // farther is better, as long as it doesn't lose digits
    if (Number.isFinite(b) && d <= 1e-5 * (1 + Math.abs(b)) && d < gap && !(Math.abs(b - best) > 1e-5 * (1 + Math.abs(b)))) [best, gap] = [b, d];
    else if (gap < Infinity) break;
  }
  return best;
}
const exactLimit = (u: Expr, x: number) => limitOf(substitute(u, "x", num(x)), "n", { at: Infinity, whole: true });
/** The sum of a series at a point: a slow one is carried on by the ratio of its last steps, and one that turns around its sum is averaged. */
function sumAt(u: Expr, from: number, x: number): number {
  const count = 600;
  let s = 0;
  const means = [0, 0];
  const [marks, terms]: number[][] = [[], []];
  for (let k = 1; k <= count; k++) {
    const t = evaluate(u, { n: from + k - 1, x });
    // 100! is still a number, and 300! isn't
    if (!Number.isFinite(t)) return k > 100 && Math.abs(s - (marks[0] ?? s)) < 1e-9 ? s : NaN;
    s += t;
    terms.push(t);
    if (k > count / 4) means[k > count / 2 ? 1 : 0] += s / (k > count / 2 ? count / 2 : count / 4);
    if ([count / 8, count / 4, count / 2, count].includes(k)) marks.push(s - t / 2);
  }
  const [before, a, b, c] = marks;
  if (Math.abs(c - b) < 1e-12) return s;
  // a geometric tail is known exactly
  const [r, r0] = [count, count / 2].map((k) => terms[k - 1] / terms[k - 2]);
  if (Math.abs(r - r0) < 1e-12 && Math.abs(r) < 1 - 1e-9) return s + (terms[count - 1] * r) / (1 - r);
  // with half of the last term the tail of 1/n^p is almost exactly a power, so it gets smaller by the same ratio each time that n doubles. One of 1/(n ln n) doesn't
  const [q, q0] = [(c - b) / (b - a), (b - a) / (a - before)];
  if (q > 0 && q < 0.97 && Math.abs(q - q0) < 0.006) return c + ((c - b) * q) / (1 - q);
  const [early, late] = [[count / 4, count / 2], [(3 * count) / 4, count]].map(([i, j]) => Math.max(...terms.slice(i, j).map(Math.abs)));
  return late < 0.95 * early && Math.abs(means[1] - means[0]) < 0.01 * (1 + Math.abs(means[1])) ? means[1] : NaN;
}
/** The sum by a formula, where there is one. */
function formulaOf(latex: string, first: number, I: Range): Fn | null {
  try {
    const s = readSeries(latex, first);
    const d = domain(s);
    if (I.a < d.center - d.R - 1e-9 || I.b > d.center + d.R + 1e-9) throw new NoWay("הטור מתבדר בחלק מהקטע");
    const { F, verified } = sumOf(s);
    return F && verified ? (x) => evaluate(F, { x }) : null;
  } catch (e) {
    if (/מתבדר/.test((e as Error).message)) throw e;
    return null;
  }
}

const families = cached<Family>();
const memo = <K, V>(run: (k: K) => V) => { const kept = new Map<K, V>(); return (k: K): V => { if (!kept.has(k)) kept.set(k, run(k)); return kept.get(k)!; }; };
/** Reads what was typed. Throws a message in Hebrew when there is no limit in the whole interval. */
export const familyOf = ({ kind, latex: raw, first: begin, range }: Pick<State, "kind" | "latex" | "first" | "range">): Family => families([kind, raw, begin, range].join("|"), () => {
  const I = readRange(range);
  const series = kind === "series";
  const latex = typed(raw.replace(/^\s*f_\{?n\}?\s*(\\left)?\(x(\\right)?\)\s*=/, ""));
  const { e: u, from } = readSum(latex, series ? begin : 1);
  if (isConstant(u, "x") || isConstant(u, "n")) throw new NoWay("בנוסחה צריכים להופיע x וגם n");
  const all = points(I);
  // a sum takes long to calculate, so it has fewer points
  const xs = series ? all.filter((x, i) => i % 5 === 0 || x === 0 || x === I.a || x === I.b) : all;
  const written = series ? formulaOf(latex, begin, I) : null;
  // far along the sequence a difference of close numbers is only rounding, and then the exact limit is taken at every point
  const rounds = !series && xs.filter((x, i) => i % 60 === 7 && Math.abs(x) < 10).some((x) => { const l = exactLimit(u, x); return Number.isFinite(l) && !(Math.abs(Number(l) - limitAt(u, x)) <= 1e-3 * (1 + Math.abs(Number(l)))); });
  const near = (e: Expr, x: number) => {
    const y = rounds ? NaN : limitAt(e, x);
    if (Number.isFinite(y)) return y;
    const l = exactLimit(e, x);
    return typeof l === "number" ? l : l === null && rounds ? limitAt(e, x) : NaN;
  };
  const f = memo((x: number) => { const y = written?.(x) ?? NaN; return Number.isFinite(y) ? y : series ? sumAt(u, from, x) : near(u, x); });
  const lost = xs.filter((x) => !Number.isFinite(f(x)));
  const verdict = series ? seriesVerdict(latex, begin, I) : null;
  /** How far it is from the places where it's slow. */
  const off = (x: number) => Math.min(...[I.a, I.b, 0].map((p) => Math.abs(x - p)));
  const bad = lost.find((x) => x === I.a || x === I.b) ?? lost.find((x) => (series ? off(x) > 0.05 : Math.abs(x) < 10));
  if (bad !== undefined || verdict === "pointless") {
    const surely = verdict === "pointless" || (bad !== undefined && (series ? Math.abs(evaluate(u, { n: 1e6, x: bad })) + Math.abs(evaluate(u, { n: 1e6 + 1, x: bad })) > 1e-3 : ["none", Infinity, -Infinity].includes(exactLimit(u, bad) as number)));
    const where = bad === undefined ? "" : `. למשל ב-x = ${Number(bad.toPrecision(3))}`;
    throw new NoWay(surely ? `${series ? "הטור לא מתכנס" : "הסדרה לא מתכנסת"} בכל הקטע${where}` : `לא הצלחתי למצוא את הגבול בכל הקטע${where}`);
  }
  const partly = lost.some((x) => off(x) > 1e-4 && Math.abs(x) < 10);

  // the partial sums at a point, as many as were needed
  const sums = memo((_: number): number[] => []);
  const at = (n: number, x: number) => {
    if (!series) return evaluate(u, { n, x });
    const s = sums(x);
    for (let k = from + s.length; k <= n; k++) s.push((s[s.length - 1] ?? 0) + evaluate(u, { n: k, x }));
    return s[n - from];
  };
  // the places where the greatest distance may only be a limit: the ends, 0, and where the limit jumps
  const near0 = (p: number, side: number) => p + side * 1e-7 * (1 + Math.abs(p));
  const jumps: number[] = [];
  const ys = xs.map(f);
  const height = Math.max(...ys.filter((y) => Math.abs(y) < 1e6), 0) - Math.min(...ys.filter((y) => Math.abs(y) < 1e6), 0);
  for (let i = 1; i < xs.length && jumps.length < 6; i++) {
    if (!(Math.abs(ys[i] - ys[i - 1]) > 0.02 * height + 1e-6)) continue;
    let [lo, hi] = [xs[i - 1], xs[i]];
    for (let k = 0; k < 50 && hi - lo > 1e-9; k++) { const m = (lo + hi) / 2; if (Math.abs(f(m) - f(lo)) > Math.abs(f(hi) - f(m))) hi = m; else lo = m; }
    if (Math.abs(f(hi) - f(lo)) > Math.abs(ys[i] - ys[i - 1]) / 2) jumps.push((lo + hi) / 2);
  }
  const sides = [...(Number.isFinite(I.a) ? [[I.a, 1]] : []), ...(Number.isFinite(I.b) ? [[I.b, -1]] : []), ...[...jumps, ...(I.a < 0 && I.b > 0 ? [0] : [])].flatMap((p) => [[p, 1], [p, -1]])];
  const measure = (n: number, more: readonly number[]): Gap => {
    const d = (x: number) => at(n, x) - f(x);
    const best = top(d, more.length ? [...xs, ...more].sort((a, b) => a - b) : xs);
    for (const [p, side] of sides) {
      // fₙ is continuous, so beside p it's near its value at p, even when the limit jumps there
      const own = at(n, p);
      const y = Math.abs((Number.isFinite(own) ? own : at(n, p + side * 1e-13 * (1 + Math.abs(p)))) - f(near0(p, side)));
      if (y > best.y) Object.assign(best, { x: near0(p, side), y });
    }
    // it still grows farther than what we look at, or closer to an end
    const far = Math.max(...[1e8, -1e8, ...sides.map(([p, side]) => p + side * 1e-12 * (1 + Math.abs(p)))].filter((q) => q > I.a && q < I.b).map((q) => Math.abs(d(q))).filter(Number.isFinite), 0);
    return best.y > 1e6 || far > 1.5 * best.y ? { x: best.x, y: Infinity } : best;
  };
  /** The distance at 1, 2, 4, … A hill gets thinner on the way, so each step also looks around the hill of the one before. */
  const doubled = memo((k: number): Gap => measure(from + 2 ** k - 1, k ? around(doubled(k - 1).x) : []));
  const around = (x: number) => (series ? [] : Array.from({ length: 240 }, (_, i) => x + (i % 2 ? 1 : -1) * 10 ** (-9 + (i / 240) * 9)).filter((q) => q > I.a && q < I.b));
  const gap = memo((n: number) => measure(n, n > from ? around(doubled(Math.floor(Math.log2(n - from + 1))).x) : []));

  const [mid, end] = [10, 20].map((k) => (series ? NaN : doubled(k).y));
  // it can only get smaller up to the rounding of the far terms
  const start = series ? 0 : doubled(0).y;
  const says = verdict ?? (end < 1e-9 || (end < 0.02 && end < mid / 4) || Math.max(mid, end) < 1e-3 * Math.min(1, start) ? "uniform" : end > 0.01 && !(end < 0.98 * mid) ? "not" : "unknown");
  const reach = (eps: number): number | null => {
    const last = series ? from + FAR.series : FAR.sequence;
    if (!(gap(last).y < eps)) return says === "not" ? null : NaN;
    let [lo, hi] = [from - 1, last];
    while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (gap(m).y < eps) hi = m; else lo = m; }
    return hi;
  };
  const shown = series ? `S_n(x)=\\sum_{k=${from}}^{n}${inBrackets(tex(substitute(u, "n", variable("k"))))}` : `f_n(x)=${tex(u)}`;
  return { I, first: from, at, f, gap, reach, partly, verdict: says as Family["verdict"], latex: `${shown},\\quad x\\in ${rangeTex(I)}` };
});
const inBrackets = (t: string) => (/^\{?-/.test(t) ? `\\left(${t}\\right)` : t);
function seriesVerdict(latex: string, first: number, I: Range) {
  try { return uniform(latex, first, I).verdict; } catch { return "unknown" as const; }
}

/** What is seen of the interval, and the heights. */
const windows = cached<ReturnType<typeof planeOf>>();
const windowOf = (s: State) => windows([s.kind, s.latex, s.first, s.range].join("|"), () => {
  const { I, f, at, first } = familyOf(s);
  const [a, b] = [Number.isFinite(I.a) ? I.a : Number.isFinite(I.b) ? I.b - 8 : -6, Number.isFinite(I.b) ? I.b : Number.isFinite(I.a) ? I.a + 8 : 6];
  const seen = [f, ...[0, 1, 4, 14].map((k): Fn => (x) => at(first + k, x))].map((g) => plane((x) => (x > I.a && x < I.b ? g(x) : NaN), a, b, BOX));
  const pad = (b - a) * 0.06;
  return planeOf(a - pad, b + pad, Math.min(...seen.map((p) => p.bottom)), Math.max(...seen.map((p) => p.top)), BOX);
});
/** ε that can be seen, in round steps. */
const heldEps = (p: ReturnType<typeof planeOf>, eps: number) => {
  const step = niceStep(p.top - p.bottom, 10) / 10;
  return Number(Math.min((p.top - p.bottom) / 3, Math.max(step, Math.round(eps / step) * step)).toPrecision(6));
};

export const converge: Sim<State> = {
  id: "converge",
  title: "סדרת פונקציות מתקרבת",
  about: "רצועה ברוחב ε סביב פונקציית הגבול: האם מ-n מסוים כל הגרף נמצא בתוכה, או שתמיד נשארת נקודה בחוץ. לסדרות ולטורים",
  play: "מגדיל את n",
  initial: { kind: "sequence", latex: "x^n", first: 1, range: "[0,1)", n: 3, eps: 0.2 },
  draw(s, shown) {
    const F = familyOf(s);
    const p = windowOf(s);
    const { I, f } = F;
    const n = Math.max(F.first, Math.floor(s.n + 1e-9));
    const eps = heldEps(p, s.eps);
    const [a, b] = [Math.max(I.a, p.left), Math.min(I.b, p.right)];
    // an end that isn't in the interval is drawn as a limit
    const inside = (x: number) => (x <= I.a && !I.left ? I.a + 1e-7 : x >= I.b && !I.right ? I.b - 1e-7 : x);
    const [g, limit]: [Fn, Fn] = [(x) => F.at(n, inside(x)), (x) => f(inside(x))];
    const { x: worst, y: far } = F.gap(n);
    const all = far < eps;
    const cut = Array.from({ length: 481 }, (_, i) => a + ((b - a) * i) / 480);
    const strip: P[][] = [[]];
    cut.forEach((x, i) => {
      const y = limit(x);
      if (!Number.isFinite(y) || (i && Math.abs(y - limit(cut[i - 1])) > (p.top - p.bottom) / 6)) strip.push([]);
      if (Number.isFinite(y)) strip[strip.length - 1].push([x, y]);
    });
    const held = (y: number) => Math.min(900, Math.max(-900, p.Y(y)));
    const name = s.kind === "series" ? "S" : "f";
    const eTag = ltr(`ε = ${eps}`);
    const N = shown("N") || shown("verdict") ? F.reach(eps) : 0;
    const facts: Fact[] = [
      { id: "sup", label: ltr(`sup |${name}ₙ − ${name}|, n = ${n}`), value: far === Infinity ? "∞" : (F.partly ? "לפחות " : "") + rounded(Number(far.toPrecision(7))) },
      { id: "N", label: `ה-N שמתאים ל-${eTag}`, value: N === null ? "אין כזה" : F.partly || (Number.isNaN(N) && F.verdict === "unknown") ? "לא הוכרע" : Number.isNaN(N) ? `גדול מ-${s.kind === "series" ? FAR.series : "מיליון"}` : String(N) },
      { id: "verdict", label: "התכנסות במידה שווה", value: F.verdict === "uniform" ? "כן" : F.verdict === "not" ? "לא, רק נקודתית" : "לא הוכרע" },
    ];
    const handleX = a + (b - a) * 0.3;
    const mark = Math.min(b, Math.max(a, worst));
    return {
      svg: [
        axes(p),
        clipped([
          ...strip.filter((q) => q.length > 1).map((q) => poly([...q.map(([x, y]): P => [p.X(x), held(y + eps)]), ...q.map(([x, y]): P => [p.X(x), held(y - eps)]).reverse()], { color: "none", fill: INK.blue, opacity: 0.16 }, true)),
          curve(limit, p, INK.blue, a, b),
          // where the limit has a value of its own
          ...[I.left ? I.a : null, I.right ? I.b : null, I.a < 0 && I.b > 0 ? 0 : null].filter((x): x is number => x !== null && Math.abs(f(x) - f(x + (x === I.b ? -1e-4 : 1e-4))) > 0.03 * (p.top - p.bottom)).map((x) => dot([p.X(x), p.Y(f(x))], INK.blue)),
          curve(g, p, INK.green, a, b),
          curve((x) => (Math.abs(g(x) - limit(x)) >= eps ? g(x) : NaN), p, INK.red, a, b),
          far > 1e-3 ? line([p.X(mark), held(limit(mark))], [p.X(mark), held(g(mark))], { color: INK.purple, width: 2.5, dashed: true }) : "",
        ].join(""), BOX),
        formula(24, 6, F.latex, INK.line, 16),
        text(610, 18, ltr(`n = ${n}`), { size: 19, bold: true, anchor: "end" }),
        text(610, 366, all ? "כל הגרף בתוך הרצועה" : "יש נקודות מחוץ לרצועה", { size: 16, bold: true, anchor: "end", color: all ? INK.green : INK.red }),
      ].join(""),
      handles: [{ id: "eps", label: "חצי הרוחב של הרצועה", x: p.X(handleX), y: Math.max(BOX.y + 8, Math.min(BOX.y + BOX.h - 8, p.Y(limit(handleX) + eps))), color: INK.blue }],
      facts,
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["kind", "latex", "range", "first"], "שלי"),
    { kind: "choice", label: "מה מתקרב", value: s.kind, options: [["sequence", "סדרה fₙ(x)"], ["series", "סכומים של טור"]], set: (kind) => ({ ...s, kind }) },
    { kind: "text", label: s.kind === "series" ? "האיבר הכללי" : ltr("fₙ(x)"), value: s.latex, wide: true, set: (latex) => ({ ...s, latex }) },
    { kind: "text", label: "הקטע", value: s.range, set: (range) => ({ ...s, range }) },
    ...(s.kind === "series" ? [{ kind: "choice" as const, label: "מתחילים מ-", value: String(s.first), options: ["0", "1", "2"].map((v) => [v, ltr(`n = ${v}`)] as const), set: (v: string) => ({ ...s, first: Number(v) }) }] : []),
    { kind: "slider", label: "n", value: Math.floor(s.n), text: String(Math.floor(s.n)), min: s.kind === "series" ? s.first : 1, max: MOST, step: 1, set: (n) => ({ ...s, n }) },
  ],
  drag(s, _, __, py) {
    const p = windowOf(s);
    const { I, f } = familyOf(s);
    const [a, b] = [Math.max(I.a, p.left), Math.min(I.b, p.right)];
    return { ...s, eps: heldEps(p, toY(p, py) - f(a + (b - a) * 0.3)) };
  },
  start: (s) => (s.n >= MOST ? { ...s, n: s.kind === "series" ? s.first : 1 } : s),
  step(s, dt) {
    const n = Math.min(MOST, s.n + dt * Math.max(2, s.n / 4));
    return { state: { ...s, n }, done: n >= MOST };
  },
};
