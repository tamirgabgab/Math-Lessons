import type { Answer } from "../draw/answers";
import { reductionSteps, tidy, type Step, type Worked } from "./answers";
import type { El } from "./cases";
import { spectrum, valueSteps } from "./eigen";
import { numberOf } from "./eigenQuestions";
import { combination, div, joinTerms, Q, sub, times1, toNumber, type Field, type Rat } from "./field";
import { beside, columnTex, gridTex, kernelOf, matrixTex, multiply, rankOf, reduceAll, solve, transpose, vectorTex, type Matrix } from "./matrix";
import { dividedTex, gramSchmidt, normTex, orthogonal, rootTex, standard } from "./orthogonal";

/** Least squares by the normal equations, and the singular value decomposition. Both start from AᵀA. */

type F_ = Field<El>;
type V = El[];
const column = (M: Matrix<El>, j = 0): V => M.map((row) => row[j]);
const col = (v: readonly El[]) => v.map((x) => [x]);

// ---------- least squares ----------

const NAMES = (n: number) => (n <= 3 ? ["x", "y", "z"].slice(0, n) : Array.from({ length: n }, (_, i) => `x_{${i + 1}}`));
/** The closest that Ax gets to b. `names`: what the unknowns are called. */
export function leastSquares(A: Matrix<Rat>, b: readonly Rat[], names: readonly string[] = NAMES(A[0].length), told = false): Worked & { x: Rat[] | null } {
  if (b.length !== A.length) throw new Error(`לווקטור b צריכים להיות ${A.length} רכיבים, כמספר השורות של A`);
  const At = transpose(A);
  const N = multiply(Q, At, A);
  const c = column(multiply(Q, At, col(b)));
  const exact = solve(Q, A, b);
  const steps: Step[] = [];
  if (!told) steps.push({ latex: `A = ${matrixTex(Q, A)},\\quad b = ${columnTex(Q, b)}`, why: "מחפשים $\\hat x$ שעבורו $\\left\\|A\\hat x-b\\right\\|$ הקטן ביותר" });
  steps.push(
    { text: exact.point ? "למערכת $Ax=b$ יש פתרון, ולכן השגיאה תצא $0$. השיטה עובדת גם כאן." : "למערכת $Ax=b$ אין פתרון, כי $b$ לא במרחב העמודות של $A$. במקום $b$ לוקחים את ההיטל שלו על מרחב העמודות." },
    { latex: "A^T\\left(b-A\\hat x\\right)=0\\ \\Rightarrow\\ A^TA\\,\\hat x = A^Tb", why: "השגיאה $b-A\\hat x$ מאונכת לכל העמודות של $A$. אלה המשוואות הנורמליות" },
    { latex: `A^TA = ${matrixTex(Q, At)}${matrixTex(Q, A)} = ${matrixTex(Q, N)}` },
    { latex: `A^Tb = ${matrixTex(Q, At)}${columnTex(Q, b)} = ${columnTex(Q, c)}` },
    { latex: matrixTex(Q, beside(N, col(c) as Rat[][]), [N.length]), why: "מדרגים את המערכת" },
    ...reductionSteps(Q, reduceAll(Q, beside(N, col(c) as Rat[][]), "canonical", N.length), [N.length]),
  );
  const s = solve(Q, N, c);
  const x = s.point!;
  const unique = !s.kernel.length;
  const xt = `\\hat x = ${columnTex(Q, x)}`;
  steps.push(unique ? { latex: names.map((n, i) => `${n} = ${Q.tex(x[i])}`).join(",\\quad "), why: "הפתרון. הוא יחיד, כי העמודות של $A$ בלתי תלויות" } : { latex: `\\hat x = ${columnTex(Q, x)}${s.kernel.map((k, i) => `+${"ts"[i] ?? `t_{${i}}`}${columnTex(Q, tidy(Q, k))}`).join("")}`, why: "העמודות של $A$ תלויות, ולכן יש אינסוף פתרונות. ההיטל $A\\hat x$ זהה בכולם" });
  const p = column(multiply(Q, A, col(x) as Rat[][]));
  const e = b.map((y, i) => sub(Q, y, p[i]));
  const size = e.reduce((t, y) => Q.add(t, Q.mul(y, y)), Q.zero);
  const error = size.n ? rootTex(size) : "0";
  const near = /sqrt/.test(error) ? `\\approx ${Number(Math.sqrt(toNumber(size)).toFixed(4))}` : "";
  steps.push(
    { latex: `p = A\\hat x = ${columnTex(Q, p)}`, why: "ההיטל של $b$ על מרחב העמודות" },
    { latex: `e = b-p = ${columnTex(Q, e)},\\qquad \\left\\|e\\right\\| = ${size.n ? `\\sqrt{${Q.tex(size)}}` : "0"}${error === `\\sqrt{${Q.tex(size)}}` || !size.n ? "" : ` = ${error}`}${near}`, why: "וקטור השגיאה והגודל שלו" },
    { latex: `A^Te = ${columnTex(Q, column(multiply(Q, At, col(e))))}`, why: "בודקים: השגיאה מאונכת לעמודות" },
  );
  const verified = column(multiply(Q, At, col(e))).every(Q.isZero);
  const answers: Answer[] = [
    { id: "x", title: "פתרון הריבועים הפחותים", question: told ? "פתור בשיטת הריבועים הפחותים." : `מצא את פתרון הריבועים הפחותים של $Ax=b$, כאשר $A = ${matrixTex(Q, A)}$ ו-$b = ${columnTex(Q, b)}$.`, answer: unique ? `$$${xt}$$` : `$$${steps.find((y) => /אינסוף/.test(y.why ?? ""))!.latex}$$`, verified },
    { id: "p", title: "ההיטל של b", question: "מצא את ההיטל האורתוגונלי של $b$ על מרחב העמודות של $A$.", answer: `$$p = ${columnTex(Q, p)}$$`, verified },
    { id: "error", title: "גודל השגיאה", question: "מה המרחק של $b$ ממרחב העמודות של $A$?", answer: `$\\left\\|b-A\\hat x\\right\\| = ${error}${near}$` },
  ];
  return { steps, answers, x: unique ? x : null };
}

export type Model = "line" | "through" | "parabola" | "plane";
export const MODELS: Record<Model, { title: string; tex: string; names: string[]; row: (p: Rat[]) => Rat[]; size: 2 | 3 }> = {
  line: { title: "ישר y = mx + b", tex: "y=mx+b", names: ["m", "b"], row: ([x]) => [x, Q.one], size: 2 },
  through: { title: "ישר דרך הראשית y = mx", tex: "y=mx", names: ["m"], row: ([x]) => [x], size: 2 },
  parabola: { title: "פרבולה y = ax² + bx + c", tex: "y=ax^2+bx+c", names: ["a", "b", "c"], row: ([x]) => [Q.mul(x, x), x, Q.one], size: 2 },
  plane: { title: "מישור z = ax + by + c", tex: "z=ax+by+c", names: ["a", "b", "c"], row: ([x, y]) => [x, y, Q.one], size: 3 },
};
/** The line, the parabola or the plane closest to some points. */
export function fit(model: Model, points: readonly Rat[][]): Worked & { x: Rat[] | null; curve: string } {
  const m = MODELS[model];
  if (points.some((p) => p.length !== m.size)) throw new Error(m.size === 2 ? "כל נקודה היא זוג, למשל 1, 2" : "כל נקודה היא שלישייה, למשל 1, 2, 3");
  if (points.length < m.names.length) throw new Error(`צריך לפחות ${m.names.length} נקודות`);
  const A = points.map(m.row);
  const b = points.map((p) => p[p.length - 1]);
  if (rankOf(Q, A) < m.names.length) throw new Error("הנקודות לא קובעות את המודל: צריך יותר ערכי x שונים");
  const left = m.tex[0];
  const w = leastSquares(A, b, m.names, true);
  const x = w.x!;
  const terms = model === "line" ? ["x", ""] : model === "through" ? ["x"] : model === "parabola" ? ["x^{2}", "x", ""] : ["x", "y", ""];
  const curve = `${left} = ${combination(Q, x, terms)}`;
  const steps: Step[] = [
    { latex: points.map((p) => `${Q.tex(p[p.length - 1])} = ${joinTerms(m.row(p).map((k, i) => times1(Q.tex(k), m.names[i])).filter((_, i) => m.row(p)[i].n)) || "0"}`).join(",\\quad "), why: `מציבים כל נקודה במודל $${m.tex}$. בדרך כלל אין פתרון לכל המשוואות יחד` },
    { latex: `${matrixTex(Q, A)}${gridTex(m.names.map((n) => [n]))} = ${columnTex(Q, b)}`, why: "המערכת בכתיב מטריצות, $Ax=b$" },
    ...w.steps, { latex: curve, why: "המודל שסכום ריבועי השגיאות שלו הוא הקטן ביותר" },
  ];
  const list = points.map((p) => `\\left(${p.map((c) => Q.tex(c)).join(", ")}\\right)`).join(",\\ ");
  return { steps, x, curve, answers: [
    { id: "curve", title: "המודל", question: `התאם ${m.title.split(" ").slice(0, -1).join(" ").replace(/ [yz] =.*/, "")} בשיטת הריבועים הפחותים לנקודות $${list}$.`, answer: `$${curve}$`, verified: w.answers[0].verified },
    { ...w.answers[2], title: "גודל השגיאה", question: "מה הגודל של וקטור השגיאה?" },
  ] };
}

// ---------- the singular value decomposition ----------

interface Triple { x: El; v: V; /** A·v, in small whole numbers when that's possible. */ u: V }
export interface Parts { F: F_; A: El[][]; triples: Triple[]; /** V's columns and U's columns that go with 0. */ right: V[]; left: V[]; steps: Step[] }

function parts(A0: Matrix<Rat>): Parts {
  if (A0.every((row) => row.every(Q.isZero))) throw new Error("זו מטריצת האפס");
  const N0 = multiply(Q, transpose(A0), A0);
  const s = spectrum(Q, N0);
  if (!s.split) throw new Error(`לערכים הסינגולריים אין כתיבה יפה. בערך: ${[...s.values.map((v) => numberOf(s.F, v.x)), ...s.approximate].sort((a, b) => b - a).map((x) => Number(Math.sqrt(Math.max(0, x)).toFixed(4))).join(", ")}. אפשר לשנות את המספרים`);
  const F = s.F;
  const A: El[][] = F === (Q as F_) ? A0.map((row) => [...row]) : A0.map((row) => row.map((x) => ({ a: x, b: Q.zero })));
  const inner = standard(F);
  const write = (v: readonly El[]) => vectorTex(F, v);
  const steps: Step[] = [
    { latex: `A^TA = ${matrixTex(Q, transpose(A0))}${matrixTex(Q, A0)} = ${matrixTex(Q, N0)}`, why: "המטריצה $A^TA$ סימטרית, והערכים העצמיים שלה אף פעם לא שליליים" },
    ...valueSteps(Q, N0, s).map((x) => ({ ...x, latex: x.latex?.replace(/A-\\lambda I/g, "A^TA-\\lambda I").replace(/p_A/g, "p"), why: x.why?.replace(/p_A/g, "p").replace("(A-\\lambda I)", "(A^TA-\\lambda I)") })),
  ];
  const triples: Triple[] = [];
  const right: V[] = [];
  const values = [...s.values].reverse();
  for (const e of values) {
    let space = e.space;
    if (space.length > 1 && !orthogonal(F, space, inner)) space = gramSchmidt(F, space, inner, write).ws;
    if (F.isZero(e.x)) { right.push(...space); continue; }
    for (const v of space) {
      const raw = column(multiply(F, A, col(v)));
      let u = tidy(F, raw);
      const i = raw.findIndex((x) => !F.isZero(x));
      if (numberOf(F, div(F, u[i], raw[i])) < 0) u = u.map(F.neg);
      triples.push({ x: e.x, v, u });
    }
  }
  steps.push({ latex: values.map((e, i) => `\\lambda_{${i + 1}} = ${F.tex(e.x)}:\\ V = \\operatorname{span}\\left\\{${[...triples.filter((t) => t.x === e.x).map((t) => t.v), ...(F.isZero(e.x) ? right : [])].map(write).join(",\\ ")}\\right\\}`).join(" \\\\ ").replace(/^/, "\\begin{array}{l} ").replace(/$/, " \\end{array}"), why: `המרחבים העצמיים של $A^TA$. מסדרים ומחליפים את המספור, מהערך העצמי הגדול לקטן${values.some((e) => e.space.length > 1) ? ". במרחב שהממד שלו גדול מ-1 לוקחים בסיס אורתוגונלי" : ""}` });
  steps.push({ latex: triples.map((t, i) => { const [a, b] = [`\\sqrt{${F.tex(t.x)}}`, normTex(F, t.x)]; return `\\sigma_{${i + 1}} = ${a}${a === b ? "" : ` = ${b}`}`; }).join(",\\quad "), why: "הערכים הסינגולריים הם השורשים של הערכים העצמיים השונים מ-$0$, מהגדול לקטן" });
  // what is missing in U: vectors orthogonal to the columns
  const extra = kernelOf(F, transpose(A)).map((v) => tidy(F, v));
  const left = extra.length > 1 && !orthogonal(F, extra, inner) ? gramSchmidt(F, extra, inner, write).ws : extra;
  return { F, A, triples, right, left, steps };
}
const unitGrid = (F: F_, columns: readonly V[]) => {
  const n = columns.map((v) => standard(F).of(v, v));
  const cells = transpose(columns as V[]).map((row) => row.map((x, j) => dividedTex(F, x, n[j])));
  return `\\left(\\begin{array}{${"c".repeat(columns.length)}} ${cells.map((row) => row.join(" & ")).join(" \\\\[6pt] ")} \\end{array}\\right)`;
};
const unitTex = (F: F_, v: V) => { const n = normTex(F, standard(F).of(v, v)); return n === "1" ? vectorTex(F, v) : `\\frac{1}{${n}}${vectorTex(F, v)}`; };
/** σuvᵀ without roots: Av·vᵀ/|v|². */
const piece = (F: F_, A: Matrix<El>, v: V): El[][] => { const n = standard(F).of(v, v); const w = column(multiply(F, A, col(v))); return w.map((x) => v.map((y) => div(F, F.mul(x, y), n))); };
const plus = (F: F_, A: Matrix<El>, B: Matrix<El>) => A.map((row, i) => row.map((x, j) => F.add(x, B[i][j])));

export function svd(A0: Matrix<Rat>): Worked {
  const { F, A, triples, right, left, steps } = parts(A0);
  const [m, n] = [A.length, A[0].length];
  const vs = [...triples.map((t) => t.v), ...right];
  const us = [...triples.map((t) => t.u), ...left];
  const sigma = triples.map((t) => normTex(F, t.x));
  const S = gridTex(Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) => (i === j && i < triples.length ? sigma[i] : "0"))));
  const [U, Vt] = [unitGrid(F, us), unitGrid(F, vs)];
  steps.push({ latex: `V = ${Vt}`, why: "מנרמלים את הווקטורים העצמיים. הם העמודות של $V$" });
  for (const [i, t] of triples.entries()) {
    const w = column(multiply(F, A, col(t.v)));
    steps.push({ latex: `A${columnTex(F, t.v)} = ${columnTex(F, w)}\\ \\Rightarrow\\ u_{${i + 1}} = ${unitTex(F, t.u)}`, why: i ? undefined : "$u_i = \\frac{1}{\\sigma_i}Av_i$. מספיק לחשב את $A$ כפול הווקטור העצמי ולנרמל, כי הכיוון זהה" });
  }
  if (left.length) steps.push({ latex: left.map((u, i) => `u_{${triples.length + i + 1}} = ${unitTex(F, u)}`).join(",\\quad "), why: `חסרות עמודות ל-$U$. משלימים בווקטורים שמאונכים לכל הקודמים, כלומר פתרונות של $A^Tx=0$` });
  steps.push({ latex: `A = U\\Sigma V^T,\\quad U = ${U},\\quad \\Sigma = ${S}`, why: "הפירוק. $V$ היא המטריצה שכבר מצאנו, ובפירוק עצמו כותבים את המשוחלפת שלה" });
  // numbers: UΣVᵀ is A, and the columns are orthogonal exactly
  const unit = (v: V) => { const w = v.map((x) => numberOf(F, x)); const k = Math.hypot(...w); return w.map((x) => x / k); };
  const [un, vn] = [us.map(unit), vs.map(unit)];
  const verified = A0.every((row, i) => row.every((x, j) => Math.abs(triples.reduce((s, t, k) => s + Math.sqrt(numberOf(F, t.x)) * un[k][i] * vn[k][j], 0) - toNumber(x)) < 1e-9)) && orthogonal(F, us, standard(F)) && orthogonal(F, vs, standard(F)) && us.length === m && vs.length === n;
  const rank = triples.length;
  const answers: Answer[] = [
    { id: "sigma", title: "הערכים הסינגולריים", question: `מצא את הערכים הסינגולריים של $A = ${matrixTex(Q, A0)}$.`, answer: `$${sigma.map((t, i) => `\\sigma_{${i + 1}} = ${t}`).join(",\\quad ")}$`, verified },
    { id: "svd", title: "פירוק SVD", question: "מצא את הפירוק $A = U\\Sigma V^T$.", answer: `$$U = ${U}$$\n$$\\Sigma = ${S}$$\n$$V = ${Vt}$$`, verified },
    { id: "spaces", title: "ארבעת המרחבים", question: "קרא מהפירוק את הדרגה, הגרעין ומרחב העמודות.", answer: `הדרגה היא $${rank}$, כמספר הערכים הסינגולריים. מרחב העמודות: $\\operatorname{span}\\left\\{${triples.map((t) => vectorTex(F, t.u)).join(",\\ ")}\\right\\}$. ${right.length ? `הגרעין: $\\operatorname{span}\\left\\{${right.map((v) => vectorTex(F, v)).join(",\\ ")}\\right\\}$.` : "הגרעין הוא $\\{0\\}$."}`, verified: right.every((v) => multiply(F, A, col(v)).flat().every(F.isZero)) },
    { id: "norm", title: "הנורמה", question: "פי כמה $A$ מותחת וקטור לכל היותר?", answer: `$\\left\\|A\\right\\| = \\sigma_1 = ${sigma[0]}$, בכיוון $${vectorTex(F, triples[0].v)}$.${m === n && rank === n ? ` מספר המצב הוא $\\frac{\\sigma_1}{\\sigma_{${n}}} \\approx ${Number(Math.sqrt(numberOf(F, triples[0].x) / numberOf(F, triples[n - 1].x)).toFixed(4))}$.` : ""}` },
  ];
  return { steps, answers };
}

/** The best matrix of rank k, and what is lost. */
export function lowRank(A0: Matrix<Rat>, k: number): Worked {
  const { F, A, triples, steps } = parts(A0);
  const rank = triples.length;
  if (!Number.isInteger(k) || k < 1) throw new Error("הדרגה של הקירוב היא מספר שלם מ-1");
  if (k >= rank) throw new Error(`הדרגה של A היא ${rank}, ולכן קירוב מדרגה ${k} הוא A עצמה. בוחרים דרגה קטנה יותר`);
  const pieces = triples.map((t) => piece(F, A, t.v));
  const B = pieces.slice(0, k).reduce((x, y) => plus(F, x, y));
  const all = pieces.reduce((x, y) => plus(F, x, y));
  steps.push({ latex: `A = ${triples.map((_, i) => `\\sigma_{${i + 1}}u_{${i + 1}}v_{${i + 1}}^T`).join("+")}`, why: "הפירוק כסכום של מטריצות מדרגה 1. הקירוב הטוב ביותר מדרגה $k$ הוא $k$ המחוברים הראשונים" });
  triples.slice(0, k).forEach((t, i) => steps.push({ latex: `\\sigma_{${i + 1}}u_{${i + 1}}v_{${i + 1}}^T = \\left(Av_{${i + 1}}\\right)v_{${i + 1}}^T = \\frac{1}{${F.tex(standard(F).of(t.v, t.v))}}${columnTex(F, column(multiply(F, A, col(t.v))))}${matrixTex(F, [t.v])} = ${matrixTex(F, pieces[i])}`, why: i ? undefined : "$\\sigma_iu_i = Av_i$, ולכן אין צורך בשורשים. המכנה הוא ריבוע הנורמה של הווקטור העצמי" }));
  steps.push({ latex: `A_{${k}} = ${matrixTex(F, B)}` }, { latex: `\\left\\|A-A_{${k}}\\right\\| = \\sigma_{${k + 1}} = ${normTex(F, triples[k].x)}`, why: "השגיאה היא הערך הסינגולרי הראשון שהושמט" });
  const verified = all.every((row, i) => row.every((x, j) => F.isZero(sub(F, x, A[i][j])))) && rankOf(F, B) === k;
  return { steps, answers: [
    { id: "low", title: `הקירוב מדרגה ${k}`, question: `מצא את הקירוב הטוב ביותר מדרגה $${k}$ של $A = ${matrixTex(Q, A0)}$.`, answer: `$$A_{${k}} = ${matrixTex(F, B)}$$`, verified },
    { id: "loss", title: "השגיאה", question: "מה הגודל של השגיאה, בנורמה הספקטרלית?", answer: `$\\sigma_{${k + 1}} = ${normTex(F, triples[k].x)}$` },
  ] };
}

/** A⁺, and the shortest least squares solution when there is a b. */
export function pseudoInverse(A0: Matrix<Rat>, b: readonly Rat[] | null): Worked {
  const { F, A, triples, steps } = parts(A0);
  const [m, n] = [A.length, A[0].length];
  if (b && b.length !== m) throw new Error(`לווקטור b צריכים להיות ${m} רכיבים, כמספר השורות של A`);
  const each = triples.map((t) => { const nv = standard(F).of(t.v, t.v); const w = column(multiply(F, A, col(t.v))); return t.v.map((x) => w.map((y) => div(F, F.mul(x, y), F.mul(nv, t.x)))); });
  const P = each.reduce((x, y) => plus(F, x, y));
  steps.push({ latex: `A^+ = V\\Sigma^+U^T = ${triples.map((_, i) => `\\frac{1}{\\sigma_{${i + 1}}}v_{${i + 1}}u_{${i + 1}}^T`).join("+")}`, why: "הופכים רק את הערכים הסינגולריים השונים מ-$0$" });
  triples.forEach((t, i) => steps.push({ latex: `\\frac{1}{\\sigma_{${i + 1}}}v_{${i + 1}}u_{${i + 1}}^T = \\frac{1}{\\lambda_{${i + 1}}}v_{${i + 1}}\\left(Av_{${i + 1}}\\right)^T = ${matrixTex(F, each[i])}`, why: i ? undefined : `$u_i = \\frac{1}{\\sigma_i}Av_i$, ולכן נשאר רק $\\lambda_i = \\sigma_i^2$. כאן $\\lambda_1 = ${F.tex(t.x)}$` }));
  steps.push({ latex: `A^+ = ${matrixTex(F, P)}` });
  const same = (X: Matrix<El>, Y: Matrix<El>) => X.every((row, i) => row.every((x, j) => F.isZero(sub(F, x, Y[i][j]))));
  const [AP, PA] = [multiply(F, A, P), multiply(F, P, A)];
  const verified = same(multiply(F, AP, A), A) && same(multiply(F, PA, P), P) && same(AP, transpose(AP)) && same(PA, transpose(PA));
  const what = triples.length === n && m === n ? "$A$ הפיכה, ולכן $A^+=A^{-1}$." : triples.length === n ? "העמודות של $A$ בלתי תלויות, ולכן $A^+=\\left(A^TA\\right)^{-1}A^T$ ומתקיים $A^+A=I$." : triples.length === m ? "השורות של $A$ בלתי תלויות, ולכן $AA^+=I$." : "ל-$A$ אין הופכית משום צד, אבל $AA^+A=A$.";
  steps.push({ text: what });
  const answers: Answer[] = [{ id: "plus", title: "הפסאודו-הופכית", question: `מצא את הפסאודו-הופכית של $A = ${matrixTex(Q, A0)}$.`, answer: `$$A^+ = ${matrixTex(F, P)}$$\n${what}`, verified }];
  if (b) {
    const x = column(multiply(F, P, col(b.map((y) => (F === (Q as F_) ? y : { a: y, b: Q.zero })))));
    steps.push({ latex: `\\hat x = A^+b = ${matrixTex(F, P)}${columnTex(Q, b)} = ${columnTex(F, x)}`, why: "הפתרון הקצר ביותר מבין פתרונות הריבועים הפחותים" });
    answers.push({ id: "x", title: "הפתרון הקצר ביותר", question: `מצא את פתרון הריבועים הפחותים של $Ax=b$ עם הנורמה הקטנה ביותר, כאשר $b = ${columnTex(Q, b)}$.`, answer: `$$\\hat x = ${columnTex(F, x)}$$`, verified });
  }
  return { steps, answers };
}
