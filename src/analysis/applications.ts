import type { Answer } from "../draw/answers";
import { derive, evaluate, toNotebook, type Expr } from "../investigate/expr";
import { equalsTo, exact } from "./exact";
import { clean } from "./improper";
import { integrate } from "./integrate";
import { quad } from "./quadrature";

/** Area, volumes and arc length over a finite interval. */
export function applications(e: Expr, v: string, a: number, b: number): Answer[] {
  const f = (x: number) => evaluate(e, { [v]: x });
  const df = derive(e, v);
  const F = toNotebook(e);
  const [A, B] = [exact(a).latex, exact(b).latex];
  const I = `\\int_{${A}}^{${B}}`;
  const signs = Array.from({ length: 600 }, (_, i) => f(a + ((b - a) * (i + 0.5)) / 600)).filter(Number.isFinite);
  const crosses = signs.some((y) => y > 1e-12) && signs.some((y) => y < -1e-12);
  // the kinks of |f| slow the rule down, so the interval is cut where the sign changes
  const cuts = [a];
  if (crosses) {
    const n = 2000;
    for (let i = 0; i < n; i++) {
      let [p, q] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n];
      if (!(f(p) * f(q) < 0)) continue;
      const left = Math.sign(f(p));
      for (let k = 0; k < 80; k++) {
        const m = (p + q) / 2;
        if (Math.sign(f(m)) === left) p = m;
        else q = m;
      }
      cuts.push(p);
    }
  }
  cuts.push(b);
  const sum = (g: (x: number) => number) => clean(cuts.slice(1).reduce((s, to, i) => s + quad(g, cuts[i], to), 0));
  const fx = crosses ? "|f(x)|" : signs.every((y) => y <= 1e-12) ? "(-f(x))" : "f(x)";
  const out: { id: string; title: string; formula: string; value: number; question: string }[] = [
    { id: "area", title: "השטח בין הגרף לציר x", formula: `S=${I}${fx}\\,dx`, value: sum((x) => Math.abs(f(x))), question: "חשב את השטח הכלוא בין הגרף לציר $x$" },
    { id: "vx", title: "נפח הסיבוב סביב ציר x", formula: `V_x=\\pi${I}f^2(x)\\,dx`, value: clean(Math.PI * quad((x) => f(x) ** 2, a, b)), question: "חשב את נפח הגוף שנוצר בסיבוב השטח סביב ציר $x$" },
    ...(a >= 0 ? [{ id: "vy", title: "נפח הסיבוב סביב ציר y (קליפות)", formula: `V_y=2\\pi${I}x \\cdot ${fx}\\,dx`, value: clean(2 * Math.PI * cuts.slice(1).reduce((s, to, i) => s + quad((x) => x * Math.abs(f(x)), cuts[i], to), 0)), question: "חשב את נפח הגוף שנוצר בסיבוב השטח סביב ציר $y$" }] : []),
    { id: "arc", title: "אורך הקשת", formula: `L=${I}\\sqrt{1+\\left(f'(x)\\right)^2}\\,dx`, value: clean(quad((x) => Math.sqrt(1 + evaluate(df, { [v]: x }) ** 2), a, b)), question: "חשב את אורך הקשת של הגרף" },
  ];
  return out.map(({ id, title, formula, value, question }) => ({
    id,
    title,
    question: `${question}, עבור $f(${v})=${F}$ בקטע $[${A},\\ ${B}]$.`,
    answer: Number.isFinite(value) ? `$$${formula}$$\n$${equalsTo(value)}$` : `$$${formula}$$\nהערך לא חושב.`,
    ...(Number.isFinite(value) ? {} : { verified: false }),
  }));
}

/** The steps of the antiderivative, and F(b) − F(a) when it can be used. */
export function antiderivativeAnswers(e: Expr, v: string): { answers: Answer[]; F: Expr | null } {
  const r = integrate(e, v);
  const f = toNotebook(e);
  if (!r) return { F: null, answers: [{ id: "none", title: "לא נמצאה שיטה", answer: "לא נמצאה דרך מהשיטות הנלמדות: הצבה, חלקים, שברים חלקיים וזהויות. ייתכן שלפונקציה אין קדומה אלמנטרית. אפשר לבדוק גם בפתרון המהיר, בעורך המשוואות.", verified: false }] };
  return {
    F: r.F,
    answers: [
      ...r.steps.map((s, i): Answer => ({ id: `step${i}`, title: `${i + 1}. ${s.title}`, answer: s.text })),
      { id: "result", title: "התוצאה", question: `חשב את $\\int ${f}\\,d${v}$.`, answer: `$$\\int ${f}\\,d${v}=${toNotebook(r.F)}+C$$\nנבדק: הנגזרת של התוצאה שווה לפונקציה.` },
    ],
  };
}

/** F(b) − F(a), only when F is continuous on the interval and agrees with the number. */
export function newtonLeibniz(F: Expr, v: string, a: number, b: number, value: number): Answer | null {
  const at = (x: number) => evaluate(F, { [v]: x });
  if (![a, b].every((x) => Number.isFinite(x) && Number.isFinite(at(x)))) return null;
  if (Math.abs(at(b) - at(a) - value) > 1e-7 * (1 + Math.abs(value))) return null;
  const [A, B] = [exact(a).latex, exact(b).latex];
  return { id: "newton", title: "ניוטון-לייבניץ", answer: `$\\left[${toNotebook(F)}\\right]_{${A}}^{${B}}=${exact(clean(at(b))).latex}-${at(a) < 0 ? `\\left(${exact(clean(at(a))).latex}\\right)` : exact(clean(at(a))).latex}${equalsTo(clean(value))}$` };
}
