import { bin, call, derive, neg, num, parseExpr, substitute, variable, type Expr } from "./expr";

export type RelatedId = "derivative" | "negative" | "abs" | "square" | "reciprocal" | "ln" | "exp" | "up" | "stretch" | "reflect";

export interface Related {
  id: RelatedId;
  /** LaTeX of the new function in terms of f. */
  latex: string;
  title: string;
  /** Which number it needs, if any. */
  param?: "c" | "a";
  build: (f: Expr, v: string, value: number) => Expr;
  rules: string[];
}

const s = String.raw;

export const RELATED: Related[] = [
  {
    id: "derivative",
    latex: "f'(x)",
    title: "הנגזרת",
    build: (f, v) => derive(f, v),
    rules: [
      s`איפה ש-$f$ עולה, $f'$ מעל ציר $x$. איפה ש-$f$ יורדת, $f'$ מתחתיו.`,
      s`קיצון של $f$ בנקודה פנימית שבה היא גזירה: $f'$ חותכת את ציר $x$.`,
      s`פיתול של $f$ הופך לקיצון של $f'$.`,
    ],
  },
  {
    id: "negative",
    latex: "-f(x)",
    title: "היפוך סימן",
    build: (f) => neg(f),
    rules: [s`הגרף משתקף ביחס לציר $x$.`, "מקסימום הופך למינימום ולהפך, באותו שיעור $x$.", "עלייה הופכת לירידה. נקודות החיתוך עם ציר $x$ והאסימפטוטות האנכיות לא משתנות."],
  },
  {
    id: "abs",
    latex: s`\left|f(x)\right|`,
    title: "ערך מוחלט",
    build: (f) => call("abs", f),
    rules: [s`מה שמעל ציר $x$ נשאר. מה שמתחתיו משתקף כלפי מעלה.`, s`נקודת חיתוך של $f$ עם ציר $x$ הופכת למינימום, ואם $f' \ne 0$ שם, נוצר "שפיץ".`, s`מינימום של $f$ מתחת לציר הופך למקסימום.`],
  },
  {
    id: "square",
    latex: s`f^2(x)`,
    title: "ריבוע",
    build: (f) => bin("^", f, num(2)),
    rules: [s`$\left(f^2\right)' = 2 f \cdot f'$, לכן יש נקודות חשודות גם באפסים של $f$ וגם באפסים של $f'$.`, s`אפס של $f$ הופך למינימום בגובה $0$, והגרף משיק לציר $x$ (אם $f$ גזירה שם).`, s`קיצון של $f$ מתחת לציר $x$ מתחלף בסוגו. מעל הציר הסוג נשמר.`],
  },
  {
    id: "reciprocal",
    latex: s`\frac{1}{f(x)}`,
    title: "אחת חלקי",
    build: (f) => bin("/", num(1), f),
    rules: [s`אפס של $f$ הופך לאסימפטוטה אנכית.`, s`אסימפטוטה אנכית של $f$ (שאיפה לאינסוף משני הצדדים) הופכת ל"חור" על ציר $x$.`, s`קיצון של $f$ שאינו על ציר $x$ נשאר קיצון, והסוג מתחלף.`, s`אסימפטוטה אופקית $y=k$ הופכת ל-$y=\frac{1}{k}$, עבור $k \ne 0$.`],
  },
  {
    id: "ln",
    latex: s`\ln\left(f(x)\right)`,
    title: "לוגריתם",
    build: (f) => call("ln", f),
    rules: [s`מוגדרת רק איפה ש-$f(x) > 0$.`, s`$\left(\ln f\right)' = \frac{f'}{f}$, ולכן עלייה, ירידה וקיצון נשמרים איפה ש-$f>0$.`, s`אפס של $f$ (כש-$f$ חיובית לידו) הופך לאסימפטוטה אנכית.`, s`$f(x)=1$ נותן חיתוך עם ציר $x$.`],
  },
  {
    id: "exp",
    latex: s`e^{f(x)}`,
    title: "חזקה של e",
    build: (f) => bin("^", { t: "const", name: "e" }, f),
    rules: ["תמיד חיובית.", s`$\left(e^{f}\right)' = e^{f} \cdot f'$, ולכן עלייה, ירידה וקיצון נשמרים.`, s`אפס של $f$ עובר לגובה $1$.`, s`כאשר $f \to -\infty$ הגרף מתקרב לציר $x$.`],
  },
  {
    id: "up",
    latex: "f(x)+c",
    title: "הזזה אנכית",
    param: "c",
    build: (f, _, c) => bin("+", f, num(c)),
    rules: [s`כל הגרף זז $c$ יחידות למעלה (או למטה כש-$c<0$).`, "הנגזרת לא משתנה: אותם תחומי עלייה וירידה, אותם שיעורי $x$ של הקיצון.", s`אסימפטוטה אופקית זזה גם היא ב-$c$. נקודות החיתוך עם ציר $x$ משתנות.`],
  },
  {
    id: "stretch",
    latex: "f(ax)",
    title: "כיווץ ומתיחה אופקיים",
    param: "a",
    build: (f, v, a) => substitute(f, v, bin("*", num(a), variable(v))),
    rules: [s`כל שיעור $x$ מתחלק ב-$a$. שיעורי $y$ לא משתנים.`, s`$\left(f(ax)\right)' = a \cdot f'(ax)$.`, s`$\int_{p}^{q} f(ax)\,dx = \frac{1}{a}\int_{ap}^{aq} f(t)\,dt$`],
  },
  {
    id: "reflect",
    latex: "f(-x)",
    title: "שיקוף בציר y",
    build: (f, v) => substitute(f, v, neg(variable(v))),
    rules: [s`הגרף משתקף ביחס לציר $y$.`, "סוג הקיצון נשמר, ושיעור ה-$x$ מחליף סימן.", s`אם $f$ זוגית, הגרף לא משתנה.`],
  },
];

export const relatedById = (id: RelatedId) => RELATED.find((r) => r.id === id)!;

/**
 * Three wrong graphs for "which graph is …": other relatives of f that look different from the
 * answer (and from each other) in the given window.
 */
export function distractors(f: Expr, v: string, answer: Expr, evaluate: (e: Expr, x: number) => number, xs: readonly number[], bounds: { bottom: number; top: number }): Expr[] {
  const d = derive(f, v);
  const mirror = (e: Expr) => substitute(e, v, neg(variable(v)));
  const pool = [neg(answer), mirror(answer), f, neg(f), d, neg(d), call("abs", answer), bin("+", answer, num((bounds.top - bounds.bottom) / 4)), bin("^", f, num(2)), parseExpr(v)];
  const span = bounds.top - bounds.bottom;
  const clip = (y: number) => (Number.isFinite(y) ? Math.min(bounds.top, Math.max(bounds.bottom, y)) : NaN);
  const differs = (a: Expr, b: Expr) => {
    let sum = 0;
    let count = 0;
    for (const x of xs) {
      const p = clip(evaluate(a, x));
      const q = clip(evaluate(b, x));
      if (Number.isNaN(p) && Number.isNaN(q)) continue;
      count++;
      sum += Number.isNaN(p) || Number.isNaN(q) ? span / 2 : Math.abs(p - q);
    }
    return count > 0 && sum / count > span * 0.06;
  };
  const out: Expr[] = [];
  for (const e of pool) {
    if (out.length === 3) break;
    if ([answer, ...out].every((o) => differs(o, e))) out.push(e);
  }
  return out;
}
