import { limitOf } from "../analysis/asymptotic";
import { readTerm } from "../analysis/series";
import { bin, evaluate, num, substitute, toNotebook, variable, type Expr } from "../investigate/expr";
import { pickExample, type Example } from "./examples";
import { type Box, axes, clipped, exactly, planeOf, rounded, toY } from "./plane";
import { dot, formula, INK, line, ltr, rect, text } from "./svg";
import type { Sim } from "./types";

/** `L` is the candidate the teacher drags. It only counts when there is no limit to put the strip around. */
type State = { latex: string; eps: number; L: number; pick: string };

type Limit = number | "none" | null;
const PICKS = [["all", "כל האיברים"], ["even", "המקומות הזוגיים"], ["odd", "המקומות האי-זוגיים"]] as const;
const EXAMPLES: Example<State>[] = [
  { title: "1 + (−1)ⁿ/n", state: { latex: "a_n=1+\\frac{(-1)^n}{n}", eps: 0.3, pick: "all" } },
  { title: "(2n + 1)/(n + 3)", state: { latex: "a_n=\\frac{2n+1}{n+3}", eps: 0.5, pick: "all" } },
  { title: "(1 + 1/n)ⁿ", state: { latex: "a_n=\\left(1+\\frac{1}{n}\\right)^n", eps: 0.2, pick: "all" } },
  { title: "שני גבולות חלקיים", against: true, state: { latex: "a_n=(-1)^n\\left(1+\\frac{1}{n}\\right)", eps: 0.4, pick: "all", L: 1 } },
  { title: "sin n", against: true, state: { latex: "a_n=\\sin n", eps: 0.4, pick: "all", L: 0 } },
  { title: "√n, ההפרשים שואפים ל-0", against: true, state: { latex: "a_n=\\sqrt{n}", eps: 0.5, pick: "all", L: 4 } },
];

const FAR = 20_000;
interface Term { e: Expr; latex: string; values: Float64Array; limits: Record<string, Limit> }
const terms = new Map<string, Term>();
export function termOf(latex: string): Term {
  let t = terms.get(latex);
  if (!t) {
    if (terms.size > 40) terms.clear();
    const e = readTerm(latex);
    const n = variable("n");
    const twice = bin("*", num(2), n);
    const lim = (x: Expr): Limit => limitOf(x, "n", { at: Infinity, whole: true });
    const values = Float64Array.from({ length: FAR }, (_, i) => evaluate(e, { n: i + 1 }));
    const part = (from: number, x: Expr): Limit => {
      const L = lim(x);
      // the engine doesn't open (−1)^(2n); a sequence that is settled in the numbers is one that has that limit
      if (L !== null && L !== "none") return L;
      const tail = values.filter((_, i) => i >= FAR - 400 && i % 2 === from);
      const [lo, hi] = [Math.min(...tail), Math.max(...tail)];
      const early = values.filter((_, i) => i >= 200 && i < 600 && i % 2 === from);
      const spread = Math.max(...early) - Math.min(...early);
      return hi - lo < 1e-9 || (hi - lo < 1e-5 && hi - lo < spread / 50) ? Number(((lo + hi) / 2).toFixed(hi - lo < 1e-9 ? 10 : 4)) : L;
    };
    const all = lim(e);
    t = {
      e, values, latex: toNotebook(e),
      limits: typeof all === "number" ? { all, even: all, odd: all } : { all, even: part(1, substitute(e, "n", twice)), odd: part(0, substitute(e, "n", bin("-", twice, num(1)))) },
    };
    terms.set(latex, t);
  }
  return t;
}
const finite = (L: Limit): L is number => typeof L === "number" && Number.isFinite(L);
const chosen = (pick: string, n: number) => pick === "all" || (n % 2 === 0) === (pick === "even");

/** On the edge counts as outside, also when rounding puts it a hair inside. */
const inStrip = (a: number, L: number, eps: number) => Math.abs(a - L) < eps * (1 - 1e-9);
/** The last chosen place outside the strip, 0 when there is none. Infinity: there are still some at the end of what was checked. */
export function lastOutside(values: Float64Array, L: number, eps: number, pick: string): number {
  for (let n = values.length; n > 0; n--) if (chosen(pick, n) && !inStrip(values[n - 1], L, eps)) return n > values.length - 200 ? Infinity : n;
  return 0;
}

/** The formula stays above the picture, where it covers no point. */
const PICTURE: Box = { x: 24, y: 66, w: 592, h: 294 };
const SMALLEST = 0.01;
const WINDOWS = [20, 40, 80, 160, 320];
const pickOf = (s: State) => (PICKS.some(([id]) => id === s.pick) ? s.pick : "all");

function look(s: State) {
  const t = termOf(s.latex);
  const pick = pickOf(s);
  const limit = t.limits[pick];
  const L = finite(limit) ? limit : s.L;
  const N = lastOutside(t.values, L, s.eps, pick);
  const count = Number.isFinite(N) ? WINDOWS.find((w) => w >= N * 1.35 + 4) ?? 320 : 40;
  const seen = Array.from(t.values.subarray(0, count)).filter(Number.isFinite);
  const [low, high] = [Math.min(0, ...seen, L - s.eps), Math.max(0, ...seen, L + s.eps)];
  const pad = (high - low) * 0.1;
  return { t, pick, limit, L, N, count, seen: [Math.min(...seen), Math.max(...seen)] as const, p: planeOf(-count * 0.04, count * 1.03, low - pad, high + pad, PICTURE) };
}

const say = (L: Limit) => (L === null ? "לא הוכרע" : L === "none" ? "לא קיים" : L === Infinity ? "∞" : L === -Infinity ? "−∞" : exactly(L, 4));

export const sequence: Sim<State> = {
  id: "sequence",
  title: "גבול של סדרה",
  about: "החל ממקום מסוים כל האיברים בתוך הרצועה, לכל ε. כשאין גבול, מסתכלים על תת-סדרות",
  play: "מקטין את ε, ו-N זז ימינה. כשאין גבול, מזיז את L",
  initial: { latex: "a_n=1+\\frac{(-1)^n}{n}", eps: 0.3, L: 0, pick: "all" },
  draw(s) {
    const { t, pick, limit, L, N, count, p } = look(s);
    const [y1, y2] = [p.Y(L + s.eps), p.Y(L - s.eps)];
    const has = finite(limit);
    const r = count <= 40 ? 4.5 : count <= 80 ? 3.5 : 2.5;
    let outside = 0;
    const dots = Array.from({ length: count }, (_, i) => {
      const [n, a] = [i + 1, t.values[i]];
      if (!Number.isFinite(a)) return "";
      if (!chosen(pick, n)) return dot([p.X(n), p.Y(a)], "#ced4da", r * 0.7);
      const inside = inStrip(a, L, s.eps);
      if (!inside) outside++;
      return dot([p.X(n), p.Y(a)], inside ? INK.green : INK.red, r);
    });
    const at = Number.isFinite(N) && N < count ? p.X(N + 0.5) : null;
    return {
      svg: [
        axes(p),
        clipped([
          rect(p.box.x, y1, p.box.w, y2 - y1, { color: "none", fill: INK.blue, opacity: 0.13 }),
          line([p.box.x, y1], [p.box.x + p.box.w, y1], { color: INK.blue, dashed: true }), line([p.box.x, y2], [p.box.x + p.box.w, y2], { color: INK.blue, dashed: true }),
          line([p.box.x, p.Y(L)], [p.box.x + p.box.w, p.Y(L)], { color: has ? INK.line : INK.purple, width: 1.8 }),
          has && at !== null ? line([at, p.box.y], [at, p.box.y + p.box.h], { color: INK.orange, dashed: true, width: 2.5 }) : "",
          ...dots,
        ].join(""), PICTURE),
        text(600, y1 - 11, "L+ε", { size: 16, color: INK.blue, anchor: "end" }), text(600, y2 + 11, "L−ε", { size: 16, color: INK.blue, anchor: "end" }),
        has && at !== null ? text(at, 54, "N", { size: 18, bold: true, color: INK.orange }) : "",
        formula(30, 8, `a_n=${t.latex}`, INK.line, 19),
      ].join(""),
      handles: [
        { id: "eps", label: "גבול הרצועה ε", x: p.box.x + 12, y: Math.max(10, y1), color: INK.blue },
        ...(has ? [] : [{ id: "L", label: "המועמד L", x: p.box.x + 12, y: Math.min(362, Math.max(12, p.Y(L))), color: INK.purple }]),
      ],
      facts: [
        { id: "limit", label: pick === "all" ? "הגבול" : "גבול תת-הסדרה", value: say(limit) },
        { id: "eps", label: "ε", value: rounded(s.eps) },
        ...(has
          ? [{ id: "N", label: "ה-N הקטן ביותר", value: Number.isFinite(N) ? String(N) : `גדול מ-${ltr(String(FAR))}` }]
          : [
              { id: "outside", label: `מחוץ לרצועה, עד n = ${ltr(String(count))}`, value: String(outside) },
              ...(pick === "all" ? [{ id: "even", label: "גבול הזוגיים", value: say(t.limits.even) }, { id: "odd", label: "גבול האי-זוגיים", value: say(t.limits.odd) }] : []),
            ]),
      ],
      ...(limit === null ? { note: "הגבול לא הוכרע. אפשר לגרור את L ולבדוק מועמד." } : has ? {} : { hint: "אין גבול סופי. אפשר לגרור את L: לכל בחירה יש ε שמשאיר אינסוף איברים מחוץ לרצועה." }),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["latex"], "סדרה שלי"),
    { kind: "choice", label: "מסתכלים על", value: pickOf(s), options: PICKS, set: (pick) => ({ ...s, pick }) },
    { kind: "button", label: "ε חצי", apply: () => ({ ...s, eps: Math.max(SMALLEST, Number((s.eps / 2).toPrecision(4))) }) },
  ],
  drag(s, handle, _px, py) {
    const { p, L } = look(s);
    const y = Math.min(p.top, Math.max(p.bottom, toY(p, py)));
    return handle === "L" ? { ...s, L: Number(y.toFixed(2)) } : { ...s, eps: Math.max(SMALLEST, Number((y - L).toFixed(3))) };
  },
  start(s) {
    const { limit, seen, N } = look(s);
    if (!finite(limit)) return s.L >= seen[1] - 1e-9 ? { ...s, L: seen[0] } : s;
    return s.eps <= SMALLEST || N > 200 ? { ...s, eps: Math.max(...seen.map((v) => Math.abs(v - limit))) * 0.6 || 0.5 } : s;
  },
  step(s, dt) {
    const { limit, seen } = look(s);
    if (!finite(limit)) {
      const L = s.L + ((seen[1] - seen[0]) / 7) * dt;
      return L >= seen[1] || !(seen[1] > seen[0]) ? { state: { ...s, L: seen[1] }, done: true } : { state: { ...s, L }, done: false };
    }
    const next = { ...s, eps: s.eps * Math.exp(-0.35 * dt) };
    if (next.eps <= SMALLEST) return { state: { ...s, eps: SMALLEST }, done: true };
    return look(next).N > 235 ? { state: s, done: true } : { state: next, done: false };
  },
};
