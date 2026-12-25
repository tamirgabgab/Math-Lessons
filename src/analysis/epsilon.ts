import type { Answer } from "../draw/answers";
import { decimal } from "../draw/nice";
import { desmosNumber, type GraphSeed } from "../graph/seed";
import { evaluate, toLatex, toNotebook, type Expr } from "../investigate/expr";
import { growth, limitOf } from "./asymptotic";
import { exact } from "./exact";
import { definedNear } from "./points";

export interface EpsilonResult {
  /** The N or the δ. */
  found: number;
  limit: number;
  answers: Answer[];
  seed: GraphSeed;
}

const dec = (v: number) => decimal(v, 6).latex;
const COLORS = { f: "#2d70b3", band: "#388c46", bound: "#c74440" };

/** The values of ε on the slider: tenths of the chosen ε, up to three times it. */
const slider = (eps: number, first: number) => Array.from({ length: 31 - first }, (_, i) => ((first + i) * eps) / 10);

/**
 * The strip around L with a slider for ε, and the N or δ for each of its values. They are found here
 * and not by Desmos, so the graph and the answers always agree; between two values the smaller ε counts.
 */
function strip(L: number, eps: number, values: readonly number[], name: string, found: readonly number[]): GraphSeed["expressions"] {
  const [min, step] = [values[0], eps / 10];
  return [
    { latex: `L=${desmosNumber(L)}` },
    { latex: `\\epsilon=${desmosNumber(eps, 6)}`, slider: { min: Number(min.toPrecision(6)), max: Number(values[values.length - 1].toPrecision(6)), step: Number(step.toPrecision(6)), caption: "רוחב הרצועה", down: true } },
    { latex: "y=L", color: COLORS.band, dashed: true },
    { latex: "L-\\epsilon\\le y\\le L+\\epsilon", color: COLORS.band },
    { latex: `T=\\left[${found.map((v) => desmosNumber(v, 6)).join(",")}\\right]` },
    { latex: `${name}=T\\left[\\min\\left(${found.length},\\max\\left(1,\\operatorname{floor}\\left(\\frac{\\epsilon-${desmosNumber(min, 6)}}{${desmosNumber(step, 6)}}+1.001\\right)\\right)\\right)\\right]` },
  ];
}
/** 0.0166 → 0.016: a δ may only be rounded down. */
const down = (v: number) => {
  const k = 10 ** (2 - Math.floor(Math.log10(v)));
  return Math.floor(v * k) / k;
};
const up = (v: number) => (v > 10 ? Math.ceil(v) : Math.ceil(v * 10) / 10);

function theLimit(e: Expr, v: string, where: Parameters<typeof limitOf>[2], given: number | null): number {
  const L = limitOf(e, v, where);
  if (L === "none") throw new Error("הגבול לא קיים, ולכן אין N או δ מתאימים");
  if (L !== null && !Number.isFinite(L)) throw new Error("הגבול אינסופי, וההגדרה כאן היא לגבול סופי");
  if (given === null && L === null) throw new Error("לא הצלחתי למצוא את הגבול. אפשר להזין את L");
  if (given !== null && L !== null && Math.abs(given - L) > 1e-9 * (1 + Math.abs(L))) throw new Error(`זה לא הגבול. הגבול הוא ${exact(L).exact && !/\\/.test(exact(L).latex) ? exact(L).latex : dec(L)}`);
  return given ?? L!;
}

/** The smallest N such that |aₙ − L| < ε for every n > N. */
export function sequenceEpsilon(e: Expr, eps: number, given: number | null): EpsilonResult {
  if (!(eps > 0)) throw new Error("ε צריך להיות חיובי");
  const L = theLimit(e, "n", { at: Infinity, whole: true }, given);
  const gap = (n: number) => Math.abs(evaluate(e, { n }) - L);
  const outside = (n: number) => !(gap(n) < eps * (1 - 1e-9)); // undefined counts as outside
  // the last n that is outside the strip; far away the check is on a grid
  const LIMIT = 400_000;
  const gaps = Float64Array.from({ length: LIMIT }, (_, i) => gap(i + 1));
  const last = (e: number) => {
    let n = LIMIT;
    while (n > 0 && gaps[n - 1] < e * (1 - 1e-9)) n--;
    return n;
  };
  const N = last(eps);
  if (N > LIMIT / 2) throw new Error("ה-N גדול ממאות אלפים. בחר ε גדול יותר");
  for (let n = LIMIT; n < 1e9; n = Math.ceil(n * 1.07)) if (outside(n)) throw new Error("ה-N גדול מדי. בחר ε גדול יותר");
  const a = toNotebook(e);
  const g = growth(e, "n", { at: Infinity, whole: true })!;
  const rest = g.s.terms.find((t) => t.a < 0 && t.b === 0 && t.d === 0);
  const only = g.big.length ? null : rest;
  const p = only ? -only.a : 0;
  // |aₙ − L| ≤ K / n^p for every n that was checked, which is what the proof needs
  let K = 0;
  for (let n = 1; n <= 5000; n++) if (Number.isFinite(gap(n))) K = Math.max(K, gap(n) * n ** p);
  const simple = only && K < 1e6;
  const k = up(K * (1 - 1e-12));
  const difference = `\\left|${a}${L === 0 ? "" : `-${L < 0 ? `(${exact(L).latex})` : exact(L).latex}`}\\right|`;
  const power = p === 1 ? "n" : p === 0.5 ? "\\sqrt{n}" : `n^{${exact(p).latex}}`;
  const bound = p === 1 ? `\\frac{${dec(k)}}{\\varepsilon}` : p === 0.5 ? `\\left(\\frac{${dec(k)}}{\\varepsilon}\\right)^2` : `\\left(\\frac{${dec(k)}}{\\varepsilon}\\right)^{${exact(1 / p).latex}}`;
  // the slider also makes ε smaller, as long as that N still fits in the graph
  const smaller = [2, 5, 10].find((tenths) => last((tenths * eps) / 10) <= Math.max(25, 4 * N))!;
  const values = slider(eps, smaller);
  const found = values.map(last);
  const shown = Math.min(Math.max(20, Math.ceil(N * 1.6), Math.ceil(found[0] * 1.15)), 4000);
  const step = Math.max(1, Math.floor(shown / 150));
  const ns = Array.from({ length: Math.floor(shown / step) }, (_, i) => 1 + i * step).filter((n) => Number.isFinite(evaluate(e, { n })));
  const ys = ns.map((n) => evaluate(e, { n }));
  const far = Math.min(Math.max(6 * eps, Math.abs(ys[ys.length - 1] - L) * 2), Math.max(...ys.map((y) => Math.abs(y - L))) * 1.2 || 1);
  return {
    found: N,
    limit: L,
    answers: [
      { id: "n", title: "ה-N המתאים", question: `עבור $a_n=${a}$ ו-$\\varepsilon=${dec(eps)}$, מצא $N$ כך שלכל $n>N$ מתקיים $|a_n-${exact(L).latex}|<\\varepsilon$.`, answer: `$N=${N}$\n${N > 0 && Number.isFinite(gap(N)) ? `$|a_{${N}}-L|\\approx ${decimal(gap(N), 6).latex}$, עדיין לא קטן מ-$\\varepsilon$.\n` : ""}$|a_{${N + 1}}-L|\\approx ${decimal(gap(N + 1), 6).latex}<${dec(eps)}$\nכל $N$ גדול יותר מתאים גם הוא.` },
      {
        id: "proof",
        title: "שלד ההוכחה",
        verified: simple ? undefined : false,
        answer: simple
          ? `יהי $\\varepsilon>0$.\n$${difference}\\le\\frac{${dec(k)}}{${power}}$ לכל $n$ שבו האיבר מוגדר (את החסם מראים באלגברה).\nכדי שהביטוי יהיה קטן מ-$\\varepsilon$ מספיק $n>${bound}$.\nנבחר $N=\\left\\lceil ${bound}\\right\\rceil$. לכל $n>N$ מתקיים $|a_n-L|\\le\\frac{${dec(k)}}{${power}}<\\varepsilon$. מ.ש.ל.`
          : `יהי $\\varepsilon>0$. צריך לחסום את $${difference}$ בביטוי פשוט ששואף ל-0, ומתוכו לחלץ את $N$.\nכאן אין חסם פשוט מהצורה $\\frac{K}{n^p}$, ולכן את החסם מוצאים ידנית.`,
      },
    ],
    seed: {
      expressions: [
        ...strip(L, eps, values, "N", found),
        { latex: `X=\\left[${ns.join(",")}\\right]` },
        { latex: `Y=\\left[${ys.map((y) => desmosNumber(y, 8)).join(",")}\\right]` },
        { latex: "\\left(X\\left[\\left|Y-L\\right|<\\epsilon\\right],Y\\left[\\left|Y-L\\right|<\\epsilon\\right]\\right)", color: COLORS.f },
        { latex: "\\left(X\\left[\\left|Y-L\\right|\\ge\\epsilon\\right],Y\\left[\\left|Y-L\\right|\\ge\\epsilon\\right]\\right)", color: COLORS.bound },
        { latex: "x=N", color: COLORS.bound, dashed: true },
      ],
      bounds: { left: -shown * 0.05, right: shown * 1.05, bottom: L - far, top: L + far },
      readouts: [{ label: "ה-N המתאים", latex: "N" }],
    },
  };
}

/** A δ such that 0 < |x − a| < δ gives |f(x) − L| < ε. */
export function functionEpsilon(e: Expr, v: string, a: number, eps: number, given: number | null): EpsilonResult {
  if (!(eps > 0)) throw new Error("ε צריך להיות חיובי");
  const sides = ([-1, 1] as const).filter((s) => definedNear(e, v, a, s));
  if (!sides.length) throw new Error("הפונקציה לא מוגדרת ליד הנקודה הזאת");
  const limits = sides.map((side) => theLimit(e, v, { at: a, side }, given));
  if (limits.length === 2 && Math.abs(limits[0] - limits[1]) > 1e-9) throw new Error("הגבולות החד-צדדיים שונים, ולכן הגבול לא קיים");
  const L = limits[0];
  const gap = (x: number) => Math.abs(evaluate(e, { [v]: x }) - L);
  const steps: number[] = [];
  for (let h = 1e-7; h < 100; h *= 1.004) steps.push(h);
  const scan = sides.map((side) => ({ side, gaps: steps.map((h) => gap(a + side * h)) }));
  /** How far from a the function stays less than ε away from L. */
  const reach = (eps: number) => Math.min(...scan.map(({ side, gaps }) => {
    const out = (d: number) => d >= eps * (1 - 1e-9);
    const i = gaps.findIndex(out);
    if (i === -1) return Infinity;
    let [lo, hi] = [i ? steps[i - 1] : 0, steps[i]];
    for (let j = 0; j < 80; j++) {
      const m = (lo + hi) / 2;
      if (out(gap(a + side * m))) hi = m;
      else lo = m;
    }
    return lo;
  }));
  const delta = reach(eps);
  if (!(delta > 1e-7)) throw new Error("לא נמצא δ. ייתכן ש-ε קטן מדי");
  // |f(x) − L| ≤ K|x − a|^p near the point
  const g = growth(e, v, { at: a, side: sides[0] })!;
  const rest = g.s.terms.find((t) => t.a < 0);
  const p = rest && !g.big.length && !rest.b ? -rest.a : 0;
  let K = 0;
  for (const s of sides) for (let i = 1; i < 2000; i++) {
    const h = i / 2000;
    const d = gap(a + s * h);
    K = Math.max(K, Number.isFinite(d) ? d / h ** p : Infinity);
  }
  const simple = p > 0 && K > 0 && K < 1e5;
  const k = up(K * (1 - 1e-12));
  const x = exact(a).latex;
  const dist = a === 0 ? "|x|" : `|x${a < 0 ? "+" : "-"}${exact(Math.abs(a)).latex}|`;
  const f = toNotebook(e);
  const difference = `\\left|${f}${L === 0 ? "" : `-${L < 0 ? `(${exact(L).latex})` : exact(L).latex}`}\\right|`;
  const bound = p === 1 ? `\\frac{\\varepsilon}{${dec(k)}}` : `\\left(\\frac{\\varepsilon}{${dec(k)}}\\right)^{${exact(1 / p).latex}}`;
  const d = Number.isFinite(delta) ? down(delta) : 1;
  const room = Math.max(2.5 * d, 1e-6);
  const values = slider(eps, 1);
  const found = values.map((value) => {
    const r = reach(value);
    return r > 1e-7 ? (Number.isFinite(r) ? down(r) : 1) : 0;
  });
  // for a very small ε the δ may be too small to find
  const usable = Math.max(...found.map((r, i) => (r === 0 ? i + 1 : 0)));
  return {
    found: Number.isFinite(delta) ? delta : 1,
    limit: L,
    answers: [
      { id: "delta", title: "ה-δ המתאים", question: `עבור $f(x)=${f}$, $a=${x}$ ו-$\\varepsilon=${dec(eps)}$, מצא $\\delta$ מתאים.`, answer: Number.isFinite(delta) ? `$\\delta=${dec(d)}$\nה-$\\delta$ הגדול ביותר הוא בערך $${decimal(delta, 6).latex}$, וכל $\\delta$ קטן יותר מתאים.` : "כל $\\delta$ מתאים, הפונקציה קרובה ל-$L$ בכל מקום שנבדק." },
      {
        id: "proof",
        title: "שלד ההוכחה",
        verified: simple ? undefined : false,
        answer: simple
          ? `יהי $\\varepsilon>0$. נניח תחילה $0<${dist}<1$.\nאז $${difference}\\le ${dec(k)} \\cdot ${dist}${p === 1 ? "" : `^{${exact(p).latex}}`}$ (את החסם מראים באלגברה).\nנבחר $\\delta=\\min\\left\\{1,\\ ${bound}\\right\\}$. אם $0<${dist}<\\delta$ אז $|f(x)-L|<\\varepsilon$. מ.ש.ל.`
          : `יהי $\\varepsilon>0$. צריך לחסום את $${difference}$ בביטוי פשוט של $${dist}$ ליד הנקודה, ומתוכו לחלץ את $\\delta$. את החסם מוצאים ידנית.`,
      },
    ],
    seed: {
      expressions: [
        ...strip(L, eps, values.slice(usable), "\\delta", found.slice(usable)),
        { latex: `y=${toLatex(e).replace(new RegExp(`(?<![\\\\a-zA-Z])${v}(?![a-zA-Z])`, "g"), "x")}`, color: COLORS.f },
        { latex: `x=${desmosNumber(a)}-\\delta`, color: COLORS.bound, dashed: true },
        { latex: `x=${desmosNumber(a)}+\\delta`, color: COLORS.bound, dashed: true },
        { latex: `\\left(${dec(a)},${dec(L)}\\right)`, color: "#000000", open: true },
      ],
      bounds: { left: a - room, right: a + room, bottom: L - 4 * eps, top: L + 4 * eps },
      readouts: [{ label: "ה-δ המתאים", latex: "\\delta" }],
    },
  };
}
