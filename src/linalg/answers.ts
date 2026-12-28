import type { Answer } from "../draw/answers";
import type { Case, Cases, El } from "./cases";
import { combination, joinTerms, sub, times1, wrap, type Field } from "./field";
import {
  arrowTex, beside, columnTex, determinant, dot, equal, gridTex, identity, isZeroRow, kernelOf, matrixTex, multiply, rankOf, reduceAll, rref, solve, spanTex, transpose, vectorTex,
  type Matrix, type Reduction, type Solution,
} from "./matrix";

/** One line of a solution. It is added to the board as an equation, or as a paragraph when it is text. */
export interface Step {
  latex?: string;
  text?: string;
  /** What is done here, said only in the panel. */
  why?: string;
}
export interface Worked {
  steps: Step[];
  answers: Answer[];
}

type F_ = Field<El>;
type V = El[];

export const reductionSteps = (F: F_, steps: readonly Reduction<El>[], bars: readonly number[]): Step[] =>
  steps.map((s) => ({ latex: `${arrowTex(F, s.ops)} ${matrixTex(F, s.matrix, bars, "()", true)}`, why: s.why }));

// ---------- systems ----------

const freeNames = (n: number, taken: readonly string[]) => ["t", "s", "r", "p", "q", "m"].filter((x) => !taken.includes(x)).slice(0, n);

/** The solutions of a system in words. `names`: the unknowns, `letter`: the parameter, which can't be used again. */
export function solutionText(F: F_, s: Solution<El>, names: readonly string[], letter: string | null): string {
  if (!s.point) return `אין פתרון: $\\operatorname{rank}(A) = ${s.rank}$, אבל $\\operatorname{rank}(A \\mid b) = ${s.rankAugmented}$.`;
  if (!s.free.length) return `פתרון יחיד: $${names.map((n, i) => `${n} = ${F.tex(s.point![i], true)}`).join(",\\ ")}$`;
  const free = freeNames(s.free.length, [...names, letter ?? ""]);
  const count = F.size ? `יש $${F.size}^{${free.length}} = ${F.size ** free.length}$ פתרונות` : "אינסוף פתרונות";
  const value = (i: number) => {
    const constant = F.isZero(s.point![i]) ? [] : [F.tex(s.point![i], true)];
    return joinTerms([...constant, ...s.kernel.flatMap((k, j) => (F.isZero(k[i]) ? [] : [times1(F.tex(k[i], true), free[j])]))]);
  };
  const line = names.map((n, i) => `${n} = ${value(i)}`).join(",\\ ");
  const start = s.point.every(F.isZero) ? "" : columnTex(F, s.point);
  return `${count}, עם ${s.free.length === 1 ? "משתנה חופשי אחד" : `${s.free.length} משתנים חופשיים`}:\n$${line}$\n$${start}${s.kernel.map((k, j) => `${j || start ? "+" : ""}${free[j]}${columnTex(F, k)}`).join("")}$, כאשר $${free.join(", ")} \\in ${fieldTex(F)}$`;
}
export const fieldTex = (F: F_) => (F.size ? `\\mathbb{Z}_{${F.size}}` : F.i !== undefined ? "\\mathbb{C}" : "\\mathbb{R}");

export const checks = (F: F_, A: Matrix<El>, b: V, s: Solution<El>) =>
  (!s.point || equal(F, multiply(F, A, transpose([s.point])), b.map((x) => [x]))) && s.kernel.every((k) => isZeroRow(F, multiply(F, A, transpose([k])).flat()));

export function systemAnswers(F: F_, M: Matrix<El>, bar: boolean, names: readonly string[], letter: string | null): Answer[] {
  const n = M[0].length - (bar ? 1 : 0);
  const A = M.map((r) => r.slice(0, n));
  const b = M.map((r) => (bar ? r[n] : F.zero));
  const s = solve(F, A, b);
  const { R } = rref(F, M);
  const out: Answer[] = [
    { id: "rank", title: "הדרגה", question: "מצא את דרגת המטריצה.", answer: `$\\operatorname{rank}(A) = ${s.rank}$${bar && s.rank !== s.rankAugmented ? `, $\\operatorname{rank}(A \\mid b) = ${s.rankAugmented}$` : ""}` },
    { id: "rref", title: "הצורה הקנונית", question: "דרג את המטריצה לצורה קנונית.", answer: `$$${matrixTex(F, R, bar ? [n] : [], "()", true)}$$` },
  ];
  out.unshift({
    id: "solution",
    title: bar ? "הפתרון של המערכת" : "המערכת ההומוגנית Ax = 0",
    question: bar ? "פתור את המערכת." : "מצא את הפתרונות של $Ax = 0$.",
    answer: solutionText(F, s, names, letter),
    verified: checks(F, A, b, s),
  });
  return out;
}

/** An answer of one case says when it is true. The table of cases and the determinant itself hold for every value. */
export const conditioned = (answers: readonly Answer[], c: Case): Answer[] =>
  answers.map((a) => (!c.label || (c.general && (a.id === "det" || a.id === "invertible")) || a.id === "cases" ? a : { ...a, answer: `${a.answer}\nזה נכון כאשר $${c.label}$.` }));

/** The table of cases: a line for each. */
export function caseAnswers({ list, outside }: Cases, line: (c: Case) => string, title = "חקירת הפרמטר"): Answer[] {
  if (list.length === 1 && !list[0].label && !outside.length) return [];
  const rows = list.map((c) => `- ${c.label ? `כאשר $${c.label}$` : "לכל ערך של הפרמטר"}: ${line(c).split("\n").join(" ")}`);
  const none = outside.map((c) => `- כאשר $${c.label}$: הנתונים לא מוגדרים (חילוק באפס).`);
  return [{ id: "cases", title, question: "חקור לפי ערכי הפרמטר.", answer: [...rows, ...none].join("\n") }];
}
export function systemCase(c: Case, M: Matrix<El>, bar: boolean, names: readonly string[]): string {
  const N = M.map((r) => r.map(c.value));
  const n = N[0].length - (bar ? 1 : 0);
  const s = solve(c.F, N.map((r) => r.slice(0, n)), N.map((r) => (bar ? r[n] : c.F.zero)));
  if (!bar) return `דרגה ${s.rank}${s.free.length ? `, ומרחב הפתרונות של $Ax=0$ מממד ${s.free.length}` : `, ול-$Ax=0$ רק הפתרון הטריוויאלי`}`;
  if (!s.point) return `אין פתרון (דרגה ${s.rank} מול ${s.rankAugmented} במורחבת)`;
  if (!s.free.length) return `פתרון יחיד, $${names.map((x, i) => `${x} = ${c.F.tex(s.point![i], true)}`).join(",\\ ")}$`;
  return `אינסוף פתרונות, ${s.free.length === 1 ? "משתנה חופשי אחד" : `${s.free.length} משתנים חופשיים`} (דרגה ${s.rank})`;
}

// ---------- determinant, inverse, product ----------

const minor = (M: Matrix<El>, i: number, j: number) => M.filter((_, r) => r !== i).map((r) => r.filter((_, c) => c !== j));
export type Line = { row: boolean; index: number };
/** The row or column with the most zeros. */
export function bestLine(F: F_, M: Matrix<El>): Line {
  const zeros = (v: readonly El[]) => v.filter(F.isZero).length;
  const lines = [...M.map((v, index) => ({ row: true, index, z: zeros(v) })), ...transpose(M).map((v, index) => ({ row: false, index, z: zeros(v) }))];
  return lines.reduce((a, b) => (b.z > a.z ? b : a));
}
const entries = (M: Matrix<El>, { row, index }: Line) => M.map((_, k) => (row ? { i: index, j: k } : { i: k, j: index })).map(({ i, j }) => ({ i, j, x: M[i][j] }));

/** `factored`: is the result written as a product? */
export function determinantByExpansion(F: F_, A: Matrix<El>, line: Line, name = "\\left|A\\right|", factored = true): Step[] {
  const bars = (M: Matrix<El>) => matrixTex(F, M, [], "||");
  const two = (M: Matrix<El>) => {
    const [[a, b], [c, d]] = M;
    return `${wrap(F.tex(a))}\\cdot ${wrap(F.tex(d))}-${wrap(F.tex(b))}\\cdot ${wrap(F.tex(c))}`;
  };
  const value = (M: Matrix<El>) => F.tex(determinant(F, M), factored);
  const full = (M: Matrix<El>, l: Line, name: string): Step[] => {
    if (M.length === 1) return [{ latex: `${name} = ${F.tex(M[0][0])}` }];
    if (M.length === 2) return [{ latex: `${name} = ${bars(M)} = ${two(M)} = ${value(M)}`, why: "דטרמיננטה 2×2: מכפלת האלכסון הראשי פחות מכפלת האלכסון המשני" }];
    const parts = entries(M, l).filter((e) => !F.isZero(e.x));
    if (!parts.length) return [{ latex: `${name} = 0`, why: "יש שורה או עמודה של אפסים" }];
    const signed = parts.map(({ i, j, x }) => ({ k: (i + j) % 2 ? F.neg(x) : x, m: minor(M, i, j), i, j }));
    // the sign of the place is written, so that it is seen: +a −b +c
    const sum = (write: (m: Matrix<El>) => string) =>
      parts.map(({ i, j, x }, n) => `${(i + j) % 2 ? "-" : n ? "+" : ""}${wrap(F.tex(x))}\\cdot ${write(minor(M, i, j))}`).join("");
    const where = `${l.row ? "שורה" : "עמודה"} ${l.index + 1}`;
    const first: Step = { latex: `${name} = ${bars(M)} = ${sum(bars)}`, why: `מפתחים לפי ${where}. הסימן של כל מחובר הוא $(-1)^{i+j}$${parts.length < M.length ? ", והאפסים נעלמים" : ""}` };
    if (M.length === 3)
      return [
        first,
        { latex: `= ${sum((m) => `\\left(${two(m)}\\right)`)}`, why: "מחשבים כל דטרמיננטה 2×2" },
        { latex: `= ${sum((m) => wrap(value(m)))} = ${value(M)}`, why: "מחברים" },
      ];
    const inner = signed.flatMap(({ m, i, j }) => full(m, bestLine(F, m), `\\left|M_{${i + 1}${j + 1}}\\right|`));
    return [first, ...inner, { latex: `${name} = ${sum((m) => wrap(value(m)))} = ${value(M)}`, why: "מציבים את המינורים שחושבו" }];
  };
  return full(A, line, name);
}

export function determinantByReduction(F: F_, A: Matrix<El>): Step[] {
  let minus = false;
  let M: Matrix<El> = A;
  const bars = (N: Matrix<El>) => `${minus ? "-" : ""}${matrixTex(F, N, [], "||", true)}`;
  const out: Step[] = [{ latex: `\\left|A\\right| = ${bars(A)}`, why: "מדרגים לצורה משולשית. הוספת כפולה של שורה לא משנה את הדטרמיננטה, והחלפת שורות הופכת את הסימן" }];
  for (const s of reduceAll(F, A, "echelon", undefined, true)) {
    if (s.ops[0].t === "swap") minus = !minus;
    M = s.matrix;
    out.push({ latex: `\\overset{${arrowTex(F, s.ops).replace(/^\\xrightarrow\{([\s\S]*)\}$/, "$1")}}{=} ${bars(M)}`, why: s.why });
  }
  const diagonal = M.map((r, i) => r[i]);
  const d = determinant(F, A);
  out.push({ latex: `= ${minus ? "-" : ""}${diagonal.map((x) => wrap(F.tex(x, true))).join("\\cdot ")} = ${F.tex(d, true)}`, why: "הדטרמיננטה של מטריצה משולשית היא מכפלת האלכסון" });
  return out;
}

export function determinantAnswers(F: F_, A: Matrix<El>, zeros: readonly string[], general: boolean): Answer[] {
  const d = determinant(F, A);
  const product = determinant(F, transpose(A));
  const invertible = general
    ? zeros.length ? `$A$ לא הפיכה כאשר $${zeros.join("$ או $")}$, והפיכה בכל שאר הערכים.` : F.isZero(d) ? "$A$ לא הפיכה לאף ערך של הפרמטר." : "$A$ הפיכה לכל ערך של הפרמטר."
    : F.isZero(d) ? "$A$ לא הפיכה, כי $|A| = 0$." : "$A$ הפיכה, כי $|A| \\ne 0$.";
  return [
    { id: "det", title: "הדטרמיננטה", question: "חשב את הדטרמיננטה.", answer: `$|A| = ${F.tex(d, true)}$`, verified: F.isZero(sub(F, d, product)) },
    { id: "invertible", title: "האם A הפיכה?", question: general ? "לאילו ערכים של הפרמטר $A$ הפיכה?" : "האם $A$ הפיכה?", answer: invertible },
  ];
}

export function inverseSteps(F: F_, A: Matrix<El>): Worked {
  const n = A.length;
  const both = beside(A, identity(F, n));
  const steps = reduceAll(F, both, "canonical", n);
  const out: Step[] = [{ latex: matrixTex(F, both, [n]), why: "כותבים את $A$ ולידה את מטריצת היחידה, ומדרגים עד שבצד שמאל מתקבלת $I$" }];
  const singular = steps.findIndex((s) => s.matrix.some((r) => isZeroRow(F, r.slice(0, n))));
  if (singular >= 0 || rankOf(F, A) < n) {
    out.push(...reductionSteps(F, singular >= 0 ? steps.slice(0, singular + 1) : steps, [n]));
    const text = "התקבלה בצד שמאל שורת אפסים, ולכן $A$ לא הפיכה.";
    return { steps: [...out, { text }], answers: [{ id: "inverse", title: "המטריצה ההופכית", question: "מצא את $A^{-1}$, אם היא קיימת.", answer: `$A$ לא הפיכה: $\\operatorname{rank}(A) = ${rankOf(F, A)} < ${n}$.` }] };
  }
  const inverse = (steps[steps.length - 1]?.matrix ?? both).map((r) => r.slice(n));
  out.push(...reductionSteps(F, steps, [n]), { latex: `A^{-1} = ${matrixTex(F, inverse, [], "()", true)}`, why: "בצד ימין התקבלה המטריצה ההופכית" });
  return {
    steps: out,
    answers: [{ id: "inverse", title: "המטריצה ההופכית", question: "מצא את $A^{-1}$, אם היא קיימת.", answer: `$$A^{-1} = ${matrixTex(F, inverse, [], "()", true)}$$`, verified: equal(F, multiply(F, A, inverse), identity(F, n)) && equal(F, multiply(F, inverse, A), identity(F, n)) }],
  };
}

const RED = "#e03131";
const BLUE = "#1971c2";
/** A product entry by entry: the row and the column that are used are coloured, and the result fills up. */
export function productSteps(F: F_, A: Matrix<El>, B: Matrix<El>): Worked {
  if (A[0].length !== B.length) throw new Error(`אי אפשר לכפול: ב-A יש ${A[0].length} עמודות וב-B יש ${B.length} שורות, והמספרים צריכים להיות שווים`);
  const C = multiply(F, A, B);
  const color = (hex: string, tex: string) => `{\\color{${hex}}${tex}}`;
  const show = (M: Matrix<El>, hex: string, on: (i: number, j: number) => boolean) => gridTex(M.map((r, i) => r.map((x, j) => (on(i, j) ? color(hex, F.tex(x)) : F.tex(x)))));
  const steps: Step[] = [{ latex: `${matrixTex(F, A)}${matrixTex(F, B)}`, why: `מטריצה ${A.length}×${B.length} כפול ${B.length}×${B[0].length} נותנת ${A.length}×${B[0].length}` }];
  C.forEach((r, i) => r.forEach((x, j) => {
    const partial = gridTex(C.map((q, a) => q.map((y, b) => (a < i || (a === i && b < j) ? F.tex(y) : a === i && b === j ? `\\boxed{${F.tex(y)}}` : "\\cdot"))));
    const sum = A[i].map((a, k) => `${color(RED, wrap(F.tex(a)))}\\cdot ${color(BLUE, wrap(F.tex(B[k][j])))}`).join("+");
    steps.push({ latex: `\\begin{array}{l}${show(A, RED, (a) => a === i)}${show(B, BLUE, (_, b) => b === j)} = ${partial} \\\\[8pt] c_{${i + 1}${j + 1}} = ${sum} = ${F.tex(x)}\\end{array}`, why: `שורה ${i + 1} של $A$ כפול עמודה ${j + 1} של $B$` });
  }));
  const answers: Answer[] = [{ id: "product", title: "המכפלה AB", question: "חשב את $AB$.", answer: `$$AB = ${matrixTex(F, C)}$$`, verified: equal(F, transpose(C), multiply(F, transpose(B), transpose(A))) }];
  if (B[0].length === A.length) {
    const D = multiply(F, B, A);
    const commute = A.length === B.length && equal(F, C, D);
    answers.push({ id: "reverse", title: "המכפלה BA", question: "חשב את $BA$. האם $AB = BA$?", answer: `$$BA = ${matrixTex(F, D)}$$\n${commute ? "$AB = BA$: המטריצות מתחלפות." : A.length === B.length ? "$AB \\ne BA$" : "$AB$ ו-$BA$ מגדלים שונים."}` });
  }
  return { steps, answers };
}

// ---------- vectors ----------

export type Write = (v: readonly El[]) => string;
const names = (n: number, x: string) => Array.from({ length: n }, (_, i) => `${x}_{${i + 1}}`);
const columns = (vs: readonly V[]): Matrix<El> => transpose(vs);
/** A basis out of the vectors themselves. */
export const independent = (F: F_, vs: readonly V[]) => rref(F, columns(vs)).pivots.map((c) => vs[c]);
const zeroCombination = (k: readonly string[]) => k.map((c) => `${c} = 0`).join(",\\ ");

export function dependence(F: F_, vs: readonly V[], write: Write): Worked {
  const n = vs[0].length;
  const M = columns(vs);
  const { R, pivots } = rref(F, M);
  const v = names(vs.length, "v");
  const c = names(vs.length, "c");
  const free = v.map((_, j) => j).filter((j) => !pivots.includes(j));
  const relations = free.map((j) => ({ j, ks: pivots.map((_, i) => R[i][j]) }));
  const relationTex = relations.map(({ j, ks }) => `${v[j]} = ${combination(F, ks, pivots.map((p) => v[p]))}`);
  const good = relations.every(({ j, ks }) => vs[j].every((x, r) => F.isZero(sub(F, x, dot(F, ks, pivots.map((p) => vs[p][r]))))));
  const verdict = free.length ? `הווקטורים תלויים לינארית: $${relationTex.join(",\\ ")}$` : "הווקטורים בלתי תלויים לינארית.";
  const basis = pivots.map((p) => vs[p]);
  // the first unit vectors that aren't in the span
  const extended = rref(F, beside(columns(basis.length ? basis : [Array(n).fill(F.zero)]), identity(F, n))).pivots.filter((p) => p >= Math.max(basis.length, 1)).map((p) => identity(F, n)[p - Math.max(basis.length, 1)]);
  const steps: Step[] = [
    { text: `נבדוק מתי $${v.map((x, i) => `${c[i]}${x}`).join("+")} = 0$. רושמים את הווקטורים כעמודות ומדרגים:` },
    { latex: matrixTex(F, M) },
    ...reductionSteps(F, reduceAll(F, M, "canonical"), []),
    { text: free.length ? `${free.length === 1 ? "בעמודה" : "בעמודות"} ${free.map((j) => j + 1).join(", ")} אין איבר פותח, ולכן יש פתרון לא טריוויאלי. ${verdict}` : `בכל עמודה יש איבר פותח, ולכן רק $${zeroCombination(c)}$. ${verdict}` },
  ];
  const answers: Answer[] = [
    { id: "dependent", title: "תלות לינארית", question: "האם הווקטורים תלויים לינארית?", answer: verdict, verified: good },
    { id: "basis", title: "בסיס וממד של הפרישה", question: "מצא בסיס וממד לפרישה של הווקטורים.", answer: basis.length ? `בסיס: $${pivots.map((p) => v[p]).join(", ")}$, כלומר $\\left\\{${basis.map(write).join(",\\ ")}\\right\\}$\nהממד הוא $${basis.length}$.` : "כל הווקטורים הם וקטור האפס, ולכן הפרישה היא $\\{0\\}$ והממד $0$." },
    {
      id: "all",
      title: "האם הם פורשים את כל המרחב?",
      question: "האם הווקטורים פורשים את כל המרחב? אם לא, השלם את הבסיס של הפרישה לבסיס של המרחב.",
      answer: basis.length === n ? `כן, כי הממד של הפרישה הוא $${n}$, כמו של המרחב.${free.length ? "" : " הם גם בלתי תלויים, ולכן הם בסיס."}` : `לא: הממד הוא $${basis.length}$ ולא $${n}$.\nהשלמה לבסיס: מוסיפים את $${extended.map(write).join(",\\ ")}$.`,
      verified: rankOf(F, columns([...basis, ...extended])) === n && basis.length + extended.length === n,
    },
  ];
  return { steps, answers };
}

export function membership(F: F_, vs: readonly V[], w: V, write: Write, letter: string | null): Worked {
  const M = beside(columns(vs), w.map((x) => [x]));
  const k = vs.length;
  const s = solve(F, columns(vs), w);
  const v = names(k, "v");
  const c = names(k, "c");
  const how = s.point ? `$w = ${combination(F, s.point, v)}$` : "";
  const verdict = !s.point ? "$w$ לא שייך לפרישה, כי למערכת אין פתרון." : `$w$ שייך לפרישה: ${how}`;
  const answers: Answer[] = [{ id: "member", title: "האם w בפרישה?", question: "האם $w$ שייך לפרישה של הווקטורים? אם כן, כתוב אותו כצירוף שלהם.", answer: verdict, verified: checks(F, columns(vs), w, s) }];
  if (s.point && s.free.length) answers.push({ id: "every", title: "כל הדרכים לכתוב את w", question: "באילו דרכים אפשר לכתוב את $w$?", answer: solutionText(F, s, c, letter) });
  if (s.point && !s.free.length) answers.push({ id: "coordinates", title: "הקואורדינטות של w", question: "מצא את הקואורדינטות של $w$ לפי $B = (v_1, \\dots)$.", answer: `הווקטורים בלתי תלויים, ולכן ההצגה יחידה:\n$[w]_B = ${columnTex(F, s.point)}$` });
  return {
    steps: [
      { text: `מחפשים $${c.join(", ")}$ כך ש-$${v.map((x, i) => `${c[i]}${x}`).join("+")} = w$, כאשר $w = ${write(w)}$:` },
      { latex: matrixTex(F, M, [k]) },
      ...reductionSteps(F, reduceAll(F, M, "canonical", k), [k]),
      { text: verdict },
    ],
    answers,
  };
}

export function twoSpaces(F: F_, us: readonly V[], ws: readonly V[], write: Write): Worked {
  const n = us[0].length;
  const U = independent(F, us);
  const W = independent(F, ws);
  const sum = independent(F, [...U, ...W]);
  const minus = W.map((w) => w.map(F.neg));
  const both = U.length && W.length ? columns([...U, ...minus]) : null;
  const meet = both ? kernelOf(F, both).map((k) => tidy(F, transpose(columns(U)).length ? U[0].map((_, r) => dot(F, k.slice(0, U.length), U.map((u) => u[r]))) : [])) : [];
  const inside = (v: V, S: readonly V[]) => rankOf(F, columns([...S, v])) === S.length;
  const ok = meet.every((v) => inside(v, U) && inside(v, W)) && U.length + W.length === sum.length + meet.length;
  const dims = `$\\dim(U+W) = \\dim U + \\dim W - \\dim(U \\cap W) = ${U.length}+${W.length}-${meet.length} = ${sum.length}$`;
  const cu = names(U.length, "a");
  const cw = names(W.length, "b");
  const steps: Step[] = [{ text: `בסיס ל-$U$: $${U.map(write).join(",\\ ") || "\\varnothing"}$, ובסיס ל-$W$: $${W.map(write).join(",\\ ") || "\\varnothing"}$.` }];
  if (both)
    steps.push(
      { text: `וקטור בחיתוך נכתב בשתי דרכים: $${cu.map((c, i) => `${c}u_{${i + 1}}`).join("+")} = ${cw.map((c, i) => `${c}w_{${i + 1}}`).join("+")}$. מעבירים אגף, והעמודות הן הבסיס של $U$ ומינוס הבסיס של $W$:` },
      { latex: matrixTex(F, both, [U.length]) },
      ...reductionSteps(F, reduceAll(F, both, "canonical"), [U.length]),
      { text: meet.length ? `לכל משתנה חופשי מתאים וקטור בחיתוך: $U \\cap W = ${spanTex(meet, write)}$` : "אין משתנים חופשיים, ולכן $U \\cap W = \\{0\\}$." },
      { text: `לפי משפט הממדים: ${dims}` },
    );
  return {
    steps,
    answers: [
      { id: "meet", title: "החיתוך", question: "מצא בסיס וממד ל-$U \\cap W$.", answer: `$U \\cap W = ${spanTex(meet, write)}$, והממד הוא $${meet.length}$.`, verified: ok },
      { id: "sum", title: "הסכום", question: "מצא בסיס וממד ל-$U + W$.", answer: `$U + W = ${spanTex(sum, write)}$, והממד הוא $${sum.length}$${sum.length === n ? ", ולכן זה כל המרחב" : ""}.` },
      { id: "dims", title: "משפט הממדים", answer: dims, verified: ok },
      { id: "direct", title: "האם הסכום ישר?", question: "האם $U + W$ סכום ישר?", answer: meet.length ? "לא, כי החיתוך אינו $\\{0\\}$." : `כן, כי $U \\cap W = \\{0\\}$.${sum.length === n ? " הסכום הוא כל המרחב, ולכן $V = U \\oplus W$." : ""}` },
    ],
  };
}
/** The same direction with whole numbers. */
export const tidy = (F: F_, v: V): V => {
  const k = F.content?.(v.filter((x) => !F.isZero(x)));
  return k === undefined || v.every(F.isZero) ? v : v.map((x) => F.mul(k, x));
};

// ---------- linear maps ----------

export function mapAnswers(F: F_, A: Matrix<El>): Worked {
  const [m, n] = [A.length, A[0].length];
  const { pivots } = rref(F, A);
  const ker = kernelOf(F, A).map((v) => tidy(F, v));
  const im = pivots.map((c) => A.map((r) => r[c]));
  const write = (v: readonly El[]) => vectorTex(F, v);
  const into = !ker.length;
  const onto = im.length === m;
  const kind = [
    into ? "חד-חד-ערכית, כי $\\ker T = \\{0\\}$" : `לא חד-חד-ערכית, כי $\\dim\\ker T = ${ker.length} > 0$`,
    onto ? `על, כי $\\dim\\operatorname{Im} T = ${m}$` : `לא על, כי $\\dim\\operatorname{Im} T = ${im.length} < ${m}$`,
  ];
  const steps: Step[] = [
    { text: "העמודות של $[T]$ הן התמונות של וקטורי הבסיס הסטנדרטי:" },
    { latex: `[T] = ${matrixTex(F, A)}` },
    { text: "כדי למצוא את הגרעין פותרים $[T]x = 0$:" },
    ...reductionSteps(F, reduceAll(F, A, "canonical"), []),
    { text: `$\\ker T = ${spanTex(ker, write)}$` },
    { text: pivots.length ? `האיברים הפותחים נמצאים ${pivots.length === 1 ? "בעמודה" : "בעמודות"} ${pivots.map((p) => p + 1).join(", ")}. אותן עמודות במטריצה **המקורית** הן בסיס לתמונה: $\\operatorname{Im} T = ${spanTex(im, write)}$` : "זו העתקת האפס, ולכן $\\operatorname{Im} T = \\{0\\}$." },
  ];
  const f = fieldTex(F);
  return {
    steps,
    answers: [
      { id: "matrix", title: "המטריצה המייצגת", question: `מצא את המטריצה המייצגת של $T: ${f}^{${n}} \\to ${f}^{${m}}$ לפי הבסיסים הסטנדרטיים.`, answer: `$$[T] = ${matrixTex(F, A)}$$` },
      { id: "ker", title: "הגרעין", question: "מצא בסיס וממד ל-$\\ker T$.", answer: `$\\ker T = ${spanTex(ker, write)}$, $\\dim\\ker T = ${ker.length}$`, verified: ker.every((v) => isZeroRow(F, multiply(F, A, transpose([v])).flat())) },
      { id: "im", title: "התמונה", question: "מצא בסיס וממד ל-$\\operatorname{Im} T$.", answer: `$\\operatorname{Im} T = ${spanTex(im, write)}$, $\\dim\\operatorname{Im} T = ${im.length}$`, verified: ker.length + im.length === n },
      { id: "kind", title: "חד-חד-ערכית ועל", question: "האם $T$ חד-חד-ערכית? האם היא על?", answer: `$T$ ${kind[0]}.\n$T$ ${kind[1]}.${into && onto ? "\nלכן $T$ איזומורפיזם." : ""}\nמשפט הממדים: $${ker.length}+${im.length} = ${n}$.` },
    ],
  };
}

const needBasis = (F: F_, vs: readonly V[], n: number, name: string) => {
  if (vs.length !== n || vs.some((v) => v.length !== n)) throw new Error(`הבסיס ${name} צריך לכלול ${n} וקטורים עם ${n} רכיבים`);
  if (rankOf(F, vs) < n) throw new Error(`הווקטורים ב-${name} תלויים לינארית, ולכן הם לא בסיס`);
};
/** The matrix of T from the coordinates by B to the coordinates by C. */
export function inBases(F: F_, A: Matrix<El>, B: readonly V[], C: readonly V[]): Worked {
  needBasis(F, B, A[0].length, "B");
  needBasis(F, C, A.length, "C");
  const n = C.length;
  const images = multiply(F, A, columns(B));
  const whole = beside(columns(C), images);
  const steps = reduceAll(F, whole, "canonical", n);
  const result = rref(F, whole).R.map((r) => r.slice(n));
  const isIdentity = A.length === A[0].length && equal(F, A, identity(F, n));
  const name = isIdentity ? "[I]^{B}_{C}" : "[T]^{B}_{C}";
  const col = (j: number) => images.map((r) => r[j]);
  return {
    steps: [
      { text: isIdentity ? `העמודות של $${name}$ הן וקטורי $B$ בקואורדינטות לפי $C$.` : `העמודות של $${name}$ הן $T(b_j)$ בקואורדינטות לפי $C$. מחשבים:\n$${B.map((b, j) => `T${vectorTex(F, b)} = ${vectorTex(F, col(j))}`).join("$\n$")}$` },
      { latex: matrixTex(F, whole, [n]), why: `בצד שמאל וקטורי $C$ כעמודות, ובצד ימין ${isIdentity ? "וקטורי $B$" : "התמונות $T(b_j)$"}. מדרגים עד שבשמאל מתקבלת $I$` },
      ...reductionSteps(F, steps, [n]),
      { latex: `${name} = ${matrixTex(F, result, [], "()", true)}` },
    ],
    answers: [
      { id: "rep", title: isIdentity ? "מטריצת המעבר מ-B ל-C" : "המטריצה המייצגת לפי B ו-C", question: isIdentity ? "מצא את מטריצת המעבר מהבסיס $B$ לבסיס $C$." : "מצא את המטריצה המייצגת של $T$ לפי הבסיסים $B$ ו-$C$.", answer: `$$${name} = ${matrixTex(F, result, [], "()", true)}$$\nהיא מקיימת $${name}\\,[v]_B = ${isIdentity ? "[v]_C" : "[Tv]_C"}$ לכל $v$.`, verified: equal(F, multiply(F, columns(C), result), images) },
    ],
  };
}

