import type { Answer } from "../draw/answers";
import { decimal } from "../draw/nice";
import { desmosNumber, type GraphSeed } from "../graph/seed";
import { evaluate, factorial, toLatex, toNotebook, type Expr } from "../investigate/expr";
import { equalsTo, exact } from "./exact";
import { taylor } from "./jet";

export interface TaylorInput {
  f: Expr;
  v: string;
  at: number;
  order: number;
  /** Where the polynomial is used as an approximation. */
  x: number | null;
  /** Largest allowed error. */
  error: number | null;
}

export interface TaylorResult {
  coefs: number[];
  answers: Answer[];
  seed: GraphSeed;
  /** The smallest order whose Lagrange bound is below the error. */
  needed: number | null;
}

const MAX_ORDER = 40;
/** How far the slider under the graph goes, at least. */
const SLIDER_ORDER = 12;
const dec = (v: number) => decimal(v, 8).latex;
const small = (v: number) => {
  if (v === 0 || Math.abs(v) >= 1e-4) return decimal(v, 6).latex;
  const k = Math.floor(Math.log10(Math.abs(v)));
  return `${Number((v / 10 ** k).toFixed(2))} \\cdot 10^{${k}}`;
};

const base = (v: string, at: number) => (at === 0 ? v : `\\left(${v}${at < 0 ? "+" : "-"}${exact(Math.abs(at)).latex}\\right)`);

/** 1/120 rather than 0.008: a coefficient is a derivative over k!, and the derivative is usually simple. */
function coefficient(c: number, k: number): string {
  const e = exact(c);
  const top = Math.round(c * factorial(k));
  if (e.exact || top < 1 || Math.abs(c * factorial(k) - top) > 1e-9 * top) return e.latex;
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const g = gcd(top, factorial(k));
  return `\\frac{${top / g}}{${factorial(k) / g}}`;
}

/** Σ cₖ (x − a)ᵏ, without the zero terms. */
export function polynomial(coefs: readonly number[], v: string, at: number): string {
  const parts = coefs.flatMap((c, k) => {
    if (Math.abs(c) < 1e-14) return [];
    const size = coefficient(Math.abs(c), k);
    const x = k === 0 ? "" : `${base(v, at)}${k === 1 ? "" : `^{${k}}`}`;
    return [`${c < 0 ? "-" : "+"}${size === "1" && k > 0 ? "" : size}${x}`];
  });
  return parts.length ? parts.join("").replace(/^\+/, "") : "0";
}

/** max |f⁽ᵏ⁾| between the two points, by sampling. */
function derivativeBound(f: Expr, v: string, k: number, a: number, x: number): number {
  let max = 0;
  for (let i = 0; i <= 40; i++) {
    const c = taylor(f, v, a + ((x - a) * i) / 40, k)[k];
    max = Math.max(max, Number.isFinite(c) ? Math.abs(c) * factorial(k) : Infinity);
  }
  return max;
}

const remainder = (f: Expr, v: string, n: number, a: number, x: number) => (derivativeBound(f, v, n + 1, a, x) * Math.abs(x - a) ** (n + 1)) / factorial(n + 1);

export function taylorLab({ f, v, at, order, x, error }: TaylorInput): TaylorResult {
  if (!Number.isInteger(order) || order < 0 || order > 20) throw new Error("הסדר צריך להיות מספר שלם בין 0 ל-20");
  if (error !== null && !(error > 0)) throw new Error("השגיאה צריכה להיות חיובית");
  const coefs = taylor(f, v, at, order);
  if (coefs.some((c) => !Number.isFinite(c))) throw new Error(`הפונקציה לא גזירה מספיק פעמים בנקודה ${v}=${dec(at)}, ולכן אין לה שם פולינום טיילור`);
  const F = toNotebook(f);
  const a = exact(at).latex;
  const P = polynomial(coefs, v, at);
  const answers: Answer[] = [
    {
      id: "derivatives",
      title: "הנגזרות והמקדמים",
      answer: coefs.slice(0, 9).map((c, k) => `$f${k === 0 ? "" : k <= 3 ? "'".repeat(k) : `^{(${k})}`}\\left(${a}\\right)${equalsTo(c * factorial(k))}$${k > 1 ? `, מקדם $${exact(c).latex}$` : ""}`).join("\n"),
    },
    { id: "poly", title: `פולינום ${at === 0 ? "מקלורן" : "טיילור"} מסדר ${order}`, question: `מצא את פולינום ${at === 0 ? "מקלורן" : "טיילור"} מסדר ${order} של $f(${v})=${F}$${at === 0 ? "" : ` סביב $${v}=${a}$`}.`, answer: `$$P_{${order}}(${v})=${P}$$` },
    { id: "rest", title: "שארית לגרנז'", answer: `$$R_{${order}}(${v})=\\frac{f^{(${order + 1})}(c)}{${order + 1}!}${base(v, at)}^{${order + 1}}$$\nכאשר $c$ נמצאת בין $${a}$ ל-$${v}$.` },
  ];
  let needed: number | null = null;
  if (x !== null) {
    const real = evaluate(f, { [v]: x });
    if (!Number.isFinite(real)) throw new Error("הפונקציה לא מוגדרת בנקודה שבה מקרבים");
    const approx = coefs.reduce((s, c, k) => s + c * (x - at) ** k, 0);
    const M = derivativeBound(f, v, order + 1, at, x);
    const X = exact(x).latex;
    answers.push({
      id: "approx",
      title: "הקירוב והשגיאה",
      question: `קרב את $f\\left(${X}\\right)$ בעזרת $P_{${order}}$ וחסום את השגיאה.`,
      answer: `$P_{${order}}\\left(${X}\\right)${equalsTo(approx)}$, הערך האמיתי $${dec(real)}$.\nהשגיאה בפועל: $${small(Math.abs(real - approx))}$\n${Number.isFinite(M) ? `חסם לפי לגרנז': $|f^{(${order + 1})}(c)|\\le ${decimal(M, 4).latex}$ בקטע, ולכן $|R_{${order}}|\\le ${small(remainder(f, v, order, at, x))}$` : "הנגזרת לא חסומה בקטע, ולכן אין חסם לפי לגרנז'."}`,
    });
    if (error !== null) {
      for (let n = 0; n <= MAX_ORDER && needed === null; n++) if (remainder(f, v, n, at, x) < error) needed = n;
      answers.push({
        id: "needed",
        title: "הסדר הקטן ביותר",
        question: `איזה סדר מספיק כדי לקרב את $f\\left(${X}\\right)$ בשגיאה קטנה מ-$${small(error)}$?`,
        answer: needed === null ? `גם סדר ${MAX_ORDER} לא מספיק לפי החסם של לגרנז'. ייתכן שהנקודה רחוקה מדי מהמרכז.` : `סדר $n=${needed}$ מספיק: $|R_{${needed}}|\\le ${small(remainder(f, v, needed, at, x))}$${needed > 0 ? `\nבסדר ${needed - 1} החסם הוא $${small(remainder(f, v, needed - 1, at, x))}$, לא מספיק.` : ""}`,
      });
    }
  }
  const width = Math.max(3, x === null ? 0 : Math.abs(x - at) * 1.6);
  const ys = Array.from({ length: 80 }, (_, i) => evaluate(f, { [v]: at - width + (width * i) / 40 })).filter(Number.isFinite).sort((p, q) => p - q);
  const [low, high] = [ys[Math.floor(ys.length * 0.08)] ?? -1, ys[Math.floor(ys.length * 0.92)] ?? 1];
  const pad = Math.max(1, (high - low) * 0.4);
  // the slider can go past the order in the panel
  const all = taylor(f, v, at, Math.max(order, SLIDER_ORDER));
  const missing = all.findIndex((c) => !Number.isFinite(c));
  const more = missing === -1 ? all : all.slice(0, missing);
  const inX = (s: string) => s.replace(new RegExp(`(?<![\\\\a-zA-Z])${v}(?![a-zA-Z])`, "g"), "x");
  return {
    coefs,
    needed,
    answers,
    seed: {
      expressions: [
        { latex: `f\\left(x\\right)=${inX(toLatex(f))}`, color: "#2d70b3" },
        { latex: `P\\left(x\\right)=C\\left[1\\right]+\\sum_{k=1}^{n}C\\left[k+1\\right]\\left(x-a\\right)^{k}`, color: "#c74440", dashed: true },
        { latex: `\\left(a,C\\left[1\\right]\\right)`, color: "#000000" },
        { latex: `n=${order}`, slider: { min: 0, max: more.length - 1, step: 1, caption: "הסדר" } },
        { latex: `a=${desmosNumber(at)}` },
        { latex: `C=\\left[${more.map((c) => desmosNumber(c)).join(",")}\\right]` },
      ],
      ...(x === null ? {} : { readouts: [{ label: `השגיאה ב-${v}=${decimal(x, 6).text}`, latex: `\\left|f\\left(${desmosNumber(x)}\\right)-P\\left(${desmosNumber(x)}\\right)\\right|` }] }),
      bounds: { left: at - width, right: at + width, bottom: low - pad, top: high + pad },
    },
  };
}
