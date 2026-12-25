import type { Answer } from "../draw/answers";
import { decimal } from "../draw/nice";
import { desmosNumber, type GraphSeed } from "../graph/seed";
import { evaluate, toLatex, toNotebook, type Expr } from "../investigate/expr";
import { COLORS, line, text, type Skeleton } from "../probability/shapes";
import { path } from "../stats/chart";
import { limitOf } from "./asymptotic";
import { equalsDecimal, equalsTo, exact } from "./exact";
import { clean } from "./improper";
import { suspects } from "./points";
import { quad } from "./quadrature";

export type SumKind = "left" | "right" | "mid" | "lower" | "upper";
export const SUM_NAMES: Record<SumKind, string> = { left: "קצה שמאלי", right: "קצה ימני", mid: "אמצע", lower: "סכום תחתון", upper: "סכום עליון" };

/** Heights of the n rectangles. */
export function heights(f: (x: number) => number, a: number, b: number, n: number, kind: SumKind): number[] {
  const w = (b - a) / n;
  return Array.from({ length: n }, (_, i) => {
    const x = a + i * w;
    if (kind === "left") return f(x);
    if (kind === "right") return f(x + w);
    if (kind === "mid") return f(x + w / 2);
    // the ends are included, so a monotone function is exact
    const ys = Array.from({ length: 101 }, (_, k) => f(x + (w * k) / 100));
    return kind === "upper" ? Math.max(...ys) : Math.min(...ys);
  });
}

/** The function runs off to infinity (or has no limit) somewhere between a and b, so there is no Riemann integral. */
export const unbounded = (e: Expr, v: string, a: number, b: number): boolean =>
  suspects(e, v, a, b).some((x) => ([-1, 1] as const).some((side) => (side < 0 ? x > a : x < b) && !Number.isFinite(limitOf(e, v, { at: x, side }) ?? NaN)));

export interface RiemannInput {
  e: Expr;
  v: string;
  a: number;
  b: number;
  n: number;
  kind: SumKind;
}

export function riemann({ e, v, a, b, n, kind }: RiemannInput): { answers: Answer[]; picture: Skeleton[]; seed: GraphSeed; sums: Record<SumKind, number>; integral: number } {
  if (!(a < b)) throw new Error("a צריך להיות קטן מ-b");
  if (!Number.isInteger(n) || n < 1 || n > 200) throw new Error("מספר המלבנים צריך להיות שלם בין 1 ל-200");
  const raw = (x: number) => evaluate(e, { [v]: x });
  // a single missing point, such as sin(x)/x at 0, doesn't change the integral
  const f = (x: number) => (Number.isFinite(raw(x)) ? raw(x) : raw(x + 1e-7 * (x < b ? 1 : -1)));
  if (unbounded(e, v, a, b) || Array.from({ length: 400 }, (_, i) => f(a + ((b - a) * i) / 399)).some((y) => !Number.isFinite(y))) throw new Error("הפונקציה לא מוגדרת בכל הקטע. לאינטגרל לא אמיתי יש כלי נפרד");
  const w = (b - a) / n;
  const sumOf = (k: SumKind, m = n) => heights(f, a, b, m, k).reduce((s, y) => s + y, 0) * ((b - a) / m);
  const sums = Object.fromEntries((Object.keys(SUM_NAMES) as SumKind[]).map((k) => [k, sumOf(k)])) as Record<SumKind, number>;
  const integral = clean(quad(f, a, b));
  const F = toNotebook(e);
  const [A, B] = [exact(a).latex, exact(b).latex];
  const point = kind === "left" ? `${a === 0 ? "" : `${A}+`}(i-1)\\Delta x` : kind === "right" ? `${a === 0 ? "" : `${A}+`}i\\Delta x` : `${a === 0 ? "" : `${A}+`}\\left(i-\\frac{1}{2}\\right)\\Delta x`;
  const edge = kind === "lower" || kind === "upper";
  const table = [n, 10, 100, 1000].filter((m, i, all) => m >= n && all.indexOf(m) === i);
  const answers: Answer[] = [
    {
      id: "sum",
      title: `${SUM_NAMES[kind]}, ${n} מלבנים`,
      question: `חשב את ${edge ? `ה${SUM_NAMES[kind]}` : `סכום רימן (${SUM_NAMES[kind]})`} של $f(${v})=${F}$ בקטע $[${A},\\ ${B}]$ עם ${n} מלבנים ברוחב שווה.`,
      answer: edge
        ? `$\\Delta x=\\frac{b-a}{n}${equalsTo(w)}$\n$${kind === "upper" ? "U" : "L"}_{${n}}=\\sum_{i=1}^{${n}}${kind === "upper" ? "M_i" : "m_i"}\\,\\Delta x${equalsDecimal(sums[kind])}$\nכאן $${kind === "upper" ? "M_i=\\sup f" : "m_i=\\inf f"}$ בכל תת-קטע.`
        : `$\\Delta x=\\frac{b-a}{n}${equalsTo(w)}$, $x_i=${point}$\n$\\sum_{i=1}^{${n}}f(x_i)\\,\\Delta x${equalsDecimal(sums[kind])}$`,
    },
    { id: "between", title: "סכום תחתון ועליון", answer: `$L_{${n}}${equalsDecimal(sums.lower)}\\le\\int_{${A}}^{${B}}f\\,d${v}\\le U_{${n}}${equalsDecimal(sums.upper)}$\nההפרש: $U_{${n}}-L_{${n}}${equalsDecimal(sums.upper - sums.lower)}$` },
    { id: "limit", title: "מה קורה כש-n גדל", answer: `${table.map((m) => `$n=${m}$: $${decimal(sumOf(kind, m)).latex}$`).join("\n")}\nהגבול: $\\int_{${A}}^{${B}}${F}\\,d${v}${equalsTo(integral)}$` },
  ];

  const W = 560;
  const H = 260;
  const grid = Array.from({ length: 161 }, (_, i) => a + ((b - a) * i) / 160);
  const hs = heights(f, a, b, n, kind);
  const all = [...grid.map(f), ...hs, 0];
  const [low, high] = [Math.min(...all), Math.max(...all)];
  const X = (x: number) => ((x - a) / (b - a)) * W;
  const Y = (y: number) => ((high - y) / (high - low || 1)) * H;
  const picture: Skeleton[] = [
    // above 60 the borders would hide the graph
    ...hs.slice(0, 60).map((h, i) => path([[X(a + i * w), Y(0)], [X(a + i * w), Y(h)], [X(a + (i + 1) * w), Y(h)], [X(a + (i + 1) * w), Y(0)], [X(a + i * w), Y(0)]], { color: "#1971c2", fill: "#a5d8ff", width: 1 })),
    line(-24, Y(0), W + 24, Y(0), { width: 1 }),
    path(grid.map((x) => [X(x), Y(f(x))]), { color: COLORS.sets[1] ?? "#e03131", width: 3 }),
    text(X(a), Math.max(Y(0), H) + 18, decimal(a).text, { size: 16 }),
    text(X(b), Math.max(Y(0), H) + 18, decimal(b).text, { size: 16 }),
  ];

  const inX = toLatex(e).replace(new RegExp(`(?<![\\\\a-zA-Z])${v}(?![a-zA-Z])`, "g"), "x");
  const dec = (x: number) => decimal(x, 6).latex;
  const pad = (b - a) * 0.15;
  const room = (high - low || 1) * 0.15;
  return {
    answers,
    picture,
    sums,
    integral,
    seed: {
      expressions: [
        { latex: `f\\left(x\\right)=${inX}`, color: "#c74440" },
        { latex: `a=${dec(a)}` },
        { latex: `b=${dec(b)}` },
        { latex: `n=${n}`, slider: { min: 1, max: 200, step: 1, caption: "מספר המלבנים", log: true } },
        // where in each part the height is taken: 0 left, 1/2 middle, 1 right
        { latex: `t=${kind === "right" ? 1 : kind === "mid" ? 0.5 : 0}` },
        { latex: "w=\\frac{b-a}{n}" },
        { latex: "g\\left(x\\right)=f\\left(a+w\\left(\\operatorname{floor}\\left(\\frac{x-a}{w}\\right)+t\\right)\\right)\\left\\{a\\le x<b\\right\\}", color: "#2d70b3" },
        { latex: "\\min\\left(0,g\\left(x\\right)\\right)\\le y\\le\\max\\left(0,g\\left(x\\right)\\right)", color: "#2d70b3" },
        { latex: "R=w\\sum_{i=0}^{n-1}f\\left(a+w\\left(i+t\\right)\\right)" },
      ],
      bounds: { left: a - pad, right: b + pad, bottom: low - room, top: high + room },
      readouts: [
        { label: "סכום המלבנים", latex: "R" },
        { label: "האינטגרל", latex: desmosNumber(integral) },
      ],
    },
  };
}
