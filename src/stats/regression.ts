import type { Answer } from "../draw/answers";
import { COLORS, line, text, type Skeleton } from "../probability/shapes";
import { mean, squares, sum } from "./descriptive";
import { checkAlpha, pValue } from "./hypothesis";
import { student } from "./laws";
import { lookup, tableFigure } from "./tables";
import { eq, num, par, probability, signed } from "./write";

export interface Line { n: number; b0: number; b1: number; xMean: number; yMean: number; sxx: number; sxy: number; syy: number; sse: number; r: number; r2: number }

export function fitLine(xs: readonly number[], ys: readonly number[]): Line {
  if (xs.length !== ys.length) throw new Error(`יש ${xs.length} ערכי x ו-${ys.length} ערכי y. צריך אותו מספר`);
  const n = xs.length;
  if (n < 3) throw new Error("צריך לפחות שלוש נקודות");
  const [xMean, yMean, sxx, syy] = [mean(xs), mean(ys), squares(xs), squares(ys)];
  // the squares of a constant column can come out as a rounding error instead of 0
  if (Math.max(...xs) === Math.min(...xs)) throw new Error("כל ערכי ה-x שווים, ולכן אין ישר רגרסיה");
  if (Math.max(...ys) === Math.min(...ys)) throw new Error("כל ערכי ה-y שווים: הישר אופקי, ואין מה להסביר");
  const sxy = sum(xs.map((x, i) => (x - xMean) * (ys[i] - yMean)));
  const b1 = sxy / sxx;
  const b0 = yMean - b1 * xMean;
  const sse = sum(xs.map((x, i) => (ys[i] - b0 - b1 * x) ** 2));
  return { n, b0, b1, xMean, yMean, sxx, sxy, syy, sse, r: sxy / Math.sqrt(sxx * syy), r2: 1 - sse / syy };
}

const short = (v: number) => String(Number(v.toFixed(4)));
export const lineLatex = ({ b0, b1 }: Line) => `\\hat y=${num(b0)}${signed(b1)}x`;

export function regressionAnswers(xs: readonly number[], ys: readonly number[], alpha: number, at: number | null): Answer[] {
  checkAlpha(alpha);
  const f = fitLine(xs, ys);
  const { n, b0, b1, xMean, yMean, sxx, sxy, syy, sse, r, r2 } = f;
  const points = `נתונות $${n}$ נקודות${n <= 8 ? `: $${xs.map((x, i) => `(${num(x)},${num(ys[i])})`).join(",\\ ")}$` : ""}.`;
  const out: Answer[] = [
    { id: "means", title: "הממוצעים והסכומים", answer: `$\\overline x${eq(xMean)}$ ו-$\\overline y${eq(yMean)}$\n$$S_{xx}=\\sum(x_i-\\overline x)^2${eq(sxx)}$$\n$$S_{xy}=\\sum(x_i-\\overline x)(y_i-\\overline y)${eq(sxy)}$$\n$$S_{yy}=\\sum(y_i-\\overline y)^2${eq(syy)}$$` },
    { id: "line", title: "ישר הרגרסיה", question: `${points} מצא את ישר הריבועים הפחותים.`, answer: `$$b_1=\\frac{S_{xy}}{S_{xx}}=\\frac{${num(sxy)}}{${num(sxx)}}${eq(b1)}$$\n$$b_0=\\overline y-b_1\\overline x=${num(yMean)}-${par(b1)}\\cdot ${par(xMean)}${eq(b0)}$$\n$$${lineLatex(f)}$$` },
    { id: "slope", title: "מה אומר השיפוע", answer: `כש-$x$ גדל ב-$1$, הערך הצפוי של $y$ ${b1 < 0 ? "קטן" : "גדל"} ב-$${num(Math.abs(b1))}$. זה קשר בנתונים, ולא הוכחה ש-$x$ **גורם** ל-$y$.` },
    { id: "r2", title: "מקדם המתאם ו-R²", question: `${points} חשב את $r$ ואת $R^2$.`, answer: `$$r=\\frac{S_{xy}}{\\sqrt{S_{xx}S_{yy}}}${eq(r)}\\qquad R^2=r^2${eq(r2)}$$\nהישר מסביר בערך $${num(Math.round(r2 * 1000) / 10)}\\%$ מהשונות של $y$.` },
    { id: "residuals", title: "השאריות", answer: `$SSE=\\sum(y_i-\\hat y_i)^2=S_{yy}-b_1S_{xy}${eq(sse)}$\nהאומד לשונות סביב הישר: $$S_e^2=\\frac{SSE}{n-2}=\\frac{${num(sse)}}{${n - 2}}${eq(sse / (n - 2))}$$` },
  ];
  if (r2 > 1 - 1e-12) {
    out.push({ id: "test", title: "מבחן לשיפוע", answer: "כל הנקודות בדיוק על הישר, ולכן אין שאריות ואין מה לבדוק." });
  } else {
    const law = student(n - 2);
    const se = Math.sqrt(sse / (n - 2) / sxx);
    const t = b1 / se;
    const c = law.quantile(1 - alpha / 2);
    const p = pValue(law, t, "two");
    out.push(
      { id: "test", title: "מבחן לשיפוע", question: `${points} בדוק ברמת מובהקות $\\alpha=${short(alpha)}$ אם יש קשר ליניארי בין $x$ ל-$y$.`, answer: `$$H_0:\\ \\beta_1=0\\qquad H_1:\\ \\beta_1\\ne 0$$\n$$T=\\frac{b_1}{S_e/\\sqrt{S_{xx}}}=\\frac{${num(b1)}}{${num(se)}}${eq(t)}$$\nתחת $H_0$ מתפלג $${law.name}$. דוחים אם $|T|>${law.at(short(1 - alpha / 2))}\\approx ${num(c)}$.\n**מהטבלה:** ${lookup(law, 1 - alpha / 2).text}\n$p${probability(p)}$. ${Math.abs(t) > c ? "**דוחים את $H_0$**: יש קשר ליניארי מובהק." : "**לא דוחים את $H_0$**: אין די ראיות לקשר ליניארי."}\n**הנחות:** הקשר ליניארי, והשגיאות בלתי תלויות, נורמליות ועם אותה שונות.`, figure: tableFigure(law, 1 - alpha / 2) },
      { id: "ci", title: "רווח סמך לשיפוע", answer: `ברמת סמך $${Number(((1 - alpha) * 100).toFixed(4))}\\%$: $$b_1\\pm t\\cdot\\frac{S_e}{\\sqrt{S_{xx}}}=${num(b1)}\\pm ${num(c * se)}$$\n$$${num(b1 - c * se)}\\le\\beta_1\\le ${num(b1 + c * se)}$$` },
    );
  }
  if (at !== null) {
    const far = at < Math.min(...xs) || at > Math.max(...xs);
    out.push({ id: "predict", title: "ניבוי", question: `${points} מה הערך הצפוי של $y$ כאשר $x=${num(at)}$?`, answer: `$$\\hat y=${num(b0)}${signed(b1)}\\cdot ${par(at)}${eq(b0 + b1 * at)}$$${far ? `\n**שים לב:** $x=${num(at)}$ מחוץ לתחום הנתונים, ולכן הניבוי לא אמין.` : ""}` });
  }
  return out;
}

/** The points, the line and the residuals. */
export function scatter(xs: readonly number[], ys: readonly number[]): Skeleton[] {
  const f = fitLine(xs, ys);
  const [W, H] = [480, 300];
  const span = (vs: number[]) => { const [a, b] = [Math.min(...vs), Math.max(...vs)]; const pad = (b - a) * 0.12; return [a - pad, b + pad] as const; };
  const [x0, x1] = span([...xs]);
  const on = (x: number) => f.b0 + f.b1 * x;
  const [y0, y1] = span([...ys, ...xs.map(on)]);
  const X = (x: number) => ((x - x0) / (x1 - x0)) * W;
  const Y = (y: number) => H - ((y - y0) / (y1 - y0)) * H;
  const out: Skeleton[] = [line(0, H, W, H, { width: 1 }), line(0, 0, 0, H, { width: 1 }), text(W + 14, H, "x", { size: 18 }), text(0, -16, "y", { size: 18 })];
  const step = (a: number, b: number) => { const rough = (b - a) / 5; const ten = 10 ** Math.floor(Math.log10(rough)); return [1, 2, 5, 10].map((k) => k * ten).find((s) => s >= rough)!; };
  const ticks = (a: number, b: number) => { const s = step(a, b); const list: number[] = []; for (let k = Math.ceil(a / s); k * s <= b; k++) list.push(Number((k * s).toPrecision(10))); return list; };
  for (const x of ticks(x0, x1)) out.push(line(X(x), H, X(x), H + 5, { width: 1 }), text(X(x), H + 18, String(x), { size: 14, color: COLORS.muted }));
  for (const y of ticks(y0, y1)) out.push(line(-5, Y(y), 0, Y(y), { width: 1 }), text(-10, Y(y), String(y), { size: 14, color: COLORS.muted, anchor: "right" }));
  xs.forEach((x, i) => out.push(line(X(x), Y(ys[i]), X(x), Y(on(x)), { width: 1, dashed: true, color: COLORS.sets[1] })));
  // the line stays inside the frame even when it is steep
  const cut = (y: number) => (f.b1 === 0 ? x0 : (y - f.b0) / f.b1);
  const [from, to] = [cut(y0), cut(y1)].sort((a, b) => a - b);
  const [a, b] = f.b1 === 0 ? [x0, x1] : [Math.max(x0, from), Math.min(x1, to)];
  out.push(line(X(a), Y(on(a)), X(b), Y(on(b)), { color: COLORS.sets[0] }));
  xs.forEach((x, i) => out.push({ type: "ellipse", x: X(x) - 5, y: Y(ys[i]) - 5, width: 10, height: 10, strokeColor: COLORS.ink, backgroundColor: COLORS.ink, fillStyle: "solid", roughness: 0 } as Skeleton));
  return out;
}
