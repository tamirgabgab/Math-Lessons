import type { Answer } from "../draw/answers";
import { bestLine, determinantByExpansion, reductionSteps, tidy, type Step, type Worked } from "./answers";
import type { Case, El, Setting } from "./cases";
import {
  compound, evaluate, fractions, joinTerms, letterOf, numericRoots, polyDivide, Q, Qi, rat, realRoots, rootsOf, same, sub, surds, times1, toNumber, wrap,
  type Field, type Frac, type Gauss, type Poly, type Rat, type Surd,
} from "./field";
import { beside, columnTex, determinant, equal, identity, kernelOf, matrixTex, multiply, reduceAll, rref, spanTex, transpose, vectorTex, type Matrix } from "./matrix";

type F_ = Field<El>;
type V = El[];

export interface Eigenvalue {
  x: El;
  /** The algebraic multiplicity. */
  times: number;
  /** A basis of the eigenspace. */
  space: V[];
}
export interface Spectrum {
  /** The field where the eigenvalues are. It holds √d when they need it, and then `A` is written in it too. */
  F: F_;
  A: Matrix<El>;
  /** det(A − λI), in the field that was given. */
  poly: Poly<El>;
  values: Eigenvalue[];
  /** What is left of the polynomial, without roots in the field. */
  rest: Poly<El>;
  /** All the roots are there. */
  split: boolean;
  /** The rest has roots here, but they can't be written exactly: approximate values. */
  approximate: number[];
  /** The rest as quadratics, when their roots were found. */
  parts?: Poly<Rat>[];
}

const LAMBDA = "\\lambda";
export const name = (i: number, n: number) => (n === 1 ? LAMBDA : `${LAMBDA}_{${i + 1}}`);
/** Polynomials in λ, where 1 − λ is written in this order. */
function inLambda(F: F_): Field<Frac<El>> {
  const L = fractions(F, LAMBDA);
  return {
    ...L,
    tex: (a, factored) => (a.n.length === 2 && a.d.length === 1 && !F.isZero(a.n[0]) && same(F, a.n[1], F.neg(F.one)) ? `${F.tex(a.n[0])}-${LAMBDA}` : L.tex(a, factored)),
  };
}
const minusLambda = (F: F_, L: Field<Frac<El>>, A: Matrix<El>) => A.map((r, i) => r.map((x, j) => (i === j ? sub(L, { n: F.isZero(x) ? [] : [x], d: [F.one] }, letterOf(F)) : { n: F.isZero(x) ? [] : [x], d: [F.one] })));
export const shifted = (F: F_, A: Matrix<El>, x: El): V[] => A.map((r, i) => r.map((y, j) => (i === j ? sub(F, y, x) : y)));
export function characteristic(F: F_, A: Matrix<El>): Poly<El> {
  const L = fractions(F, LAMBDA);
  return determinant(L, minusLambda(F, L, A)).n;
}
export const polynomialTex = (F: F_, p: Poly<El>, factored = false) => fractions(F, LAMBDA).tex({ n: p, d: [F.one] }, factored);

/** A number to sort by, when the field has one. */
function size(x: El): number {
  if (typeof x === "number") return x;
  if (typeof x?.n === "bigint") return toNumber(x);
  if (x?.re) return toNumber((x as Gauss).re) + toNumber((x as Gauss).im) / 1e6;
  return 0;
}
const surdSize = (d: bigint) => (x: Surd) => (d > 0n ? toNumber(x.a) + toNumber(x.b) * Math.sqrt(Number(d)) : toNumber(x.a) + toNumber(x.b) / 1e6);

/** x² + bx + c in the rational numbers: its discriminant is k²·d. */
export function discriminant([c, b]: Poly<Rat>): { d: bigint; k: Rat } {
  const D = sub(Q, Q.mul(b, b), Q.mul(rat(4n), c));
  let d = D.n * D.d;
  let k = 1n;
  for (let s = 2n; s * s <= (d < 0n ? -d : d) && s < 5000n; s++) while (d % (s * s) === 0n) [d, k] = [d / (s * s), k * s];
  return { d, k: rat(k, D.d) };
}
/** A polynomial without rational roots as a product of quadratics, or null. It has no double roots and its first coefficient is 1. */
function quadratics(p: Poly<Rat>): Poly<Rat>[] | null {
  if (p.length === 3) return [p];
  if (p.length !== 5) return null;
  const z = numericRoots(p.map((c) => [toNumber(c), 0]));
  const lead = p.reduce((l, c) => l * c.d, 1n);
  const near = (x: number) => rat(BigInt(Math.round(x * Number(lead))), lead);
  for (const j of [1, 2, 3]) {
    const sum = near(z[0][0] + z[j][0]);
    const product = near(z[0][0] * z[j][0] - z[0][1] * z[j][1]);
    const q = [product, Q.neg(sum), Q.one];
    const [other, rest] = polyDivide(Q, p, q);
    if (!rest.length) return [q, other];
  }
  return null;
}

/** Roots of a polynomial whose coefficients have a parameter: numbers are put in the parameter, and αa² + βa + γ is found from the roots. */
function parameterRoots(base: F_, F: F_, p: Poly<Frac<El>>): El[] {
  const nodes = [31n, 37n, 41n].map(base.int);
  const at = nodes.map((t) => {
    const over = p.map((c) => (base.isZero(evaluate(base, c.d, t)) ? null : base.mul(evaluate(base, c.n, t), base.inv(evaluate(base, c.d, t)))));
    return over.includes(null) ? [] : rootsOf(base, over as El[]).roots;
  });
  const constant = (x: El): Frac<El> => ({ n: base.isZero(x) ? [] : [x], d: [base.one] });
  const a = letterOf(base);
  // Lagrange's polynomials of the three nodes
  const weights = nodes.map((t, i) => nodes.reduce<El>((w, u, j) => (j === i ? w : F.mul(w, F.mul(sub(F, a, constant(u)), constant(base.inv(sub(base, t, u)))))), F.one));
  const out: El[] = [];
  for (const x of at[0]) for (const y of at[1]) for (const z of at[2]) {
    const r = [x, y, z].reduce<El>((s, v, i) => F.add(s, F.mul(constant(v), weights[i])), F.zero);
    if (F.isZero(evaluate(F, p, r)) && !out.some((q) => same(F, q, r))) out.push(r);
  }
  return out;
}

/** The eigenvalues of what was typed when there is a parameter, as expressions. */
export function generalValues(s: Setting, A: Matrix<El>): El[] | undefined {
  if (!s.letter) return undefined;
  const p = characteristic(s.F, A);
  const roots = parameterRoots(s.base, s.F, p as Poly<Frac<El>>);
  if (divideAll(s.F, p, roots).rest.length > 1) throw new Error("הערכים העצמיים לא נכתבים יפה בעזרת הפרמטר. אפשר להציב בו מספר");
  return roots;
}
function divideAll(F: F_, p: Poly<El>, roots: readonly El[]): { times: number[]; rest: Poly<El> } {
  let rest = p;
  const times = roots.map((x) => {
    let k = 0;
    for (;;) {
      const [q, r] = polyDivide(F, rest, [F.neg(x), F.one]);
      if (r.length || !rest.length) return k;
      rest = q;
      k++;
    }
  });
  return { times, rest };
}

/** `known`: the eigenvalues, when they were already found with a parameter. */
export function spectrum(F: F_, A: Matrix<El>, known?: readonly El[]): Spectrum {
  const poly = characteristic(F, A);
  const roots = known ? known.filter((x, i) => !known.slice(0, i).some((y) => same(F, x, y))) : rootsOf(F, poly).roots;
  roots.sort((a, b) => size(a) - size(b));
  const { times, rest } = divideAll(F, poly, roots);
  const values = (G: F_, B: Matrix<El>, xs: readonly El[], ts: readonly number[]) => xs.map((x, i): Eigenvalue => ({ x, times: ts[i], space: kernelOf(G, shifted(G, B, x)).map((v) => tidy(G, v)) }));
  const plain = (approximate: number[] = []): Spectrum => ({ F, A, poly, values: values(F, A, roots, times), rest, split: rest.length < 2, approximate });
  if (rest.length < 2 || F.size || known) return plain();

  // square roots: everything is written again in the field that has them
  const real = F === (Q as F_);
  const rational = (x: El): Rat | null => (real ? x : Q.isZero((x as Gauss).im) ? (x as Gauss).re : null);
  const all = [...A.flat(), ...roots, ...rest].map(rational);
  const p = all.includes(null) ? null : rootsOf(Q, rest.map((c) => rational(c)!)).rest;
  const near = p && real ? realRoots(p) : [];
  const parts = p && quadratics(p);
  const ds = parts?.map((q) => discriminant(q));
  if (!parts || !ds || ds.some(({ d }) => d !== ds[0].d) || (real && ds[0].d < 0n)) return plain(near);
  const d = ds[0].d;
  const G: F_ = surds(d);
  const lift = (x: El): Surd => ({ a: rational(x)!, b: Q.zero });
  const half = rat(1n, 2n);
  const fresh = parts.flatMap((q, i) => [1n, -1n].map((sign): Surd => ({ a: Q.mul(half, Q.neg(q[1])), b: Q.mul(half, Q.mul(rat(sign), ds[i].k)) })));
  const xs = [...roots.map(lift), ...fresh].sort((a, b) => surdSize(d)(a) - surdSize(d)(b));
  const B = A.map((r) => r.map(lift));
  const divided = divideAll(G, poly.map(lift), xs);
  return { F: G, A: B, poly, values: values(G, B, xs, divided.times), rest, split: divided.rest.length < 2, approximate: [], parts };
}

export const diagonalizable = (s: Spectrum) => (s.split ? s.values.every((v) => v.space.length === v.times) : null);
/** P and D, when there is a basis of eigenvectors. */
export function pair({ F, values }: Spectrum): { P: El[][]; D: El[][] } {
  const diagonal = values.flatMap((v) => v.space.map(() => v.x));
  return { P: transpose(values.flatMap((v) => v.space)), D: identity(F, diagonal.length).map((r, i) => r.map((x, j) => (i === j ? diagonal[i] : x))) };
}

// ---------- in words ----------

/** How the polynomial is found and what its roots are. */
export function valueSteps(F: F_, A: Matrix<El>, s: Spectrum): Step[] {
  const L = inLambda(F);
  const M = minusLambda(F, L, A);
  const p = "p_A(\\lambda)";
  const out: Step[] = [{ latex: `A-\\lambda I = ${matrixTex(L, M)}`, why: `הערכים העצמיים הם השורשים של הפולינום האופייני $${p} = \\det(A-\\lambda I)$` }];
  const upper = A.every((r, i) => r.every((x, j) => j >= i || F.isZero(x)));
  const lower = A.every((r, i) => r.every((x, j) => j <= i || F.isZero(x)));
  const factored = polynomialTex(F, s.poly, true);
  const known = s.values.length && s.F === F && s.split ? productTex(s) : factored;
  if (upper || lower) out.push({ latex: `${p} = ${M.map((r, i) => brackets(L.tex(r[i]))).join("")}`, why: "המטריצה משולשית, ולכן הדטרמיננטה היא מכפלת האלכסון" });
  else {
    out.push(...determinantByExpansion(L, M, bestLine(L, M), p, false));
    if (known !== polynomialTex(F, s.poly)) out.push({ latex: `${p} = ${known}`, why: howToFactor(F, s.poly) });
  }
  if (s.parts) {
    const each = s.parts.map((q) => polynomialTex(Q, q));
    out.push({ latex: `${each.length > 1 ? each.map((t) => `\\left(${t}\\right)`).join("") : each[0]} = 0`, why: each.length > 1 ? "אין שורשים רציונליים. מפרקים למכפלה של שני טרינומים, ופותרים כל אחד עם נוסחת השורשים" : "לגורם הזה אין שורשים רציונליים, ופותרים עם נוסחת השורשים" });
  }
  if (!s.values.length) return [...out, { text: noRoots(F, s) }];
  const m = s.values.length;
  out.push({ latex: s.values.map((v, i) => `${name(i, m)} = ${s.F.tex(v.x)}`).join(",\\quad "), why: `הערכים העצמיים. הריבוי האלגברי (כמה פעמים הגורם מופיע): $${s.values.map((v) => v.times).join(",\\ ")}$` });
  if (!s.split) out.push({ text: noRoots(F, s) });
  return out;
}
function howToFactor(F: F_, p: Poly<El>): string {
  if (F.isZero(p[0])) return `מוציאים את $\\lambda$ כגורם משותף${p.length > 3 ? " ומפרקים את מה שנשאר" : ""}`;
  if (F.size) return "מציבים את כל איברי השדה ומוצאים את השורשים";
  if (p.length === 3) return "מפרקים את הטרינום לגורמים";
  return "מחפשים שורש שלם בין המחלקים של האיבר החופשי, מחלקים בגורם שמתאים לו וממשיכים עם מה שנשאר";
}
const brackets = (t: string) => (compound(t) || t.startsWith("-") ? `\\left(${t}\\right)` : t);
/** ±(λ − a)²(λ − b), also when a and b have a parameter in them. */
function productTex({ F, values }: Spectrum): string {
  const n = values.reduce((k, v) => k + v.times, 0);
  const factor = (x: El) => (F.isZero(x) ? LAMBDA : `\\left(${joinTerms([LAMBDA, compound(F.tex(F.neg(x))) ? `-${wrap(F.tex(x))}` : F.tex(F.neg(x))])}\\right)`);
  const sorted = [...values].sort((a, b) => Number(F.isZero(b.x)) - Number(F.isZero(a.x)));
  return (n % 2 && !F.size ? "-" : n % 2 ? times1(F.tex(F.neg(F.one)), "\\,") : "") + sorted.map((v) => factor(v.x) + (v.times > 1 ? `^{${v.times}}` : "")).join("");
}
function noRoots(F: F_, s: Spectrum): string {
  const left = polynomialTex(F, rootsOf(F, s.rest).rest);
  if (F.size) return `לגורם $${left}$ אין שורשים ב-$\\mathbb{Z}_{${F.size}}$.`;
  if (F !== (Q as F_)) return `את השורשים של $${left}$ הכלי לא יודע לכתוב במדויק.`;
  const missing = missingRoots(s);
  const near = s.approximate.length ? `השורשים הממשיים של $${left}$ הם בערך $${s.approximate.map((x) => Number(x.toFixed(4))).join(",\\ ")}$, ואין להם כתיבה יפה.` : "";
  return [near, missing ? `${near ? "ל" : `ל-$${left}$ אין שורשים ממשיים: ל`}פולינום האופייני יש ${missing} שורשים שאינם ממשיים.` : ""].filter(Boolean).join(" ");
}
/** How many roots of the polynomial aren't real. */
const missingRoots = (s: Spectrum) => {
  const free = rootsOf(Q, s.rest as Poly<Rat>).rest.length - 1;
  return free <= 0 ? 0 : ((free - s.approximate.length) * (s.rest.length - 1)) / free;
};

/** Every eigenspace by a reduction. */
export function spaceSteps(s: Spectrum): Step[] {
  const { F, A, values } = s;
  return values.flatMap((v, i): Step[] => {
    const l = name(i, values.length);
    const M = shifted(F, A, v.x);
    return [
      { latex: `A-${l} I = ${matrixTex(F, M, [], "()", true)}`, why: `המרחב העצמי של $${l} = ${F.tex(v.x)}$ הוא הפתרונות של $(A-${l} I)v = 0$. מדרגים` },
      ...reductionSteps(F, reduceAll(F, M, "canonical"), []),
      { latex: `V_{${l}} = ${spanTex(v.space, (u) => vectorTex(F, u))}`, why: v.space.length === 1 ? "משתנה חופשי אחד, ולכן הריבוי הגיאומטרי הוא 1" : `${v.space.length} משתנים חופשיים, ולכן הריבוי הגיאומטרי הוא ${v.space.length}` },
    ];
  });
}
export const multiplicities = ({ F, values }: Spectrum) =>
  `\\begin{array}{c|c|c} \\text{ערך עצמי} & \\text{ריבוי אלגברי} & \\text{ריבוי גיאומטרי} \\\\ \\hline ${values.map((v) => `${F.tex(v.x)} & ${v.times} & ${v.space.length}`).join(" \\\\ ")} \\end{array}`;

/** Is it diagonalizable, and why. */
export function verdict(given: F_, s: Spectrum): string {
  const n = s.A.length;
  const bad = s.values.findIndex((v) => v.space.length < v.times);
  const l = (i: number) => `${name(i, s.values.length)} = ${s.F.tex(s.values[i].x)}`;
  if (s.split && bad < 0) return s.values.length === n ? `$A$ לכסינה, כי יש לה $${n}$ ערכים עצמיים שונים.` : "$A$ לכסינה, כי לכל ערך עצמי הריבוי הגיאומטרי שווה לריבוי האלגברי.";
  if (bad >= 0) return `$A$ לא לכסינה: ל-$${l(bad)}$ הריבוי האלגברי הוא $${s.values[bad].times}$ והגיאומטרי רק $${s.values[bad].space.length}$, ולכן אין בסיס של וקטורים עצמיים.`;
  if (given.size) return `$A$ לא לכסינה מעל $\\mathbb{Z}_{${given.size}}$, כי הפולינום האופייני לא מתפרק לגורמים לינאריים.`;
  if (given !== (Q as F_)) return "כדי לקבוע אם $A$ לכסינה צריך את כל הערכים העצמיים, והכלי לא יודע לכתוב אותם במדויק.";
  if (missingRoots(s)) return "$A$ לא לכסינה מעל $\\mathbb{R}$, כי הפולינום האופייני לא מתפרק שם לגורמים לינאריים. אפשר לבדוק מעל $\\mathbb{C}$.";
  if (s.values.length + s.approximate.length === n) return `$A$ לכסינה, כי יש לה $${n}$ ערכים עצמיים ממשיים שונים, אבל אין להם כתיבה יפה ולכן $P$ ו-$D$ לא נכתבים כאן.`;
  return "כדי לקבוע אם $A$ לכסינה צריך את כל הערכים העצמיים, והכלי לא יודע לכתוב אותם במדויק.";
}

/** `line` of a case: one sentence for the investigation of a parameter. */
export function caseLine(c: Case, A: Matrix<El>, known?: readonly El[]): string {
  const s = spectrum(c.F, A.map((r) => r.map(c.value)), known?.map(c.value));
  return `ערכים עצמיים $${s.values.flatMap((v) => Array(v.times).fill(s.F.tex(v.x))).join(",\\ ")}$, ולכן $A$ ${diagonalizable(s) ? "לכסינה" : "לא לכסינה"}`;
}

const valuesText = (s: Spectrum) => s.values.map((v, i) => `$${name(i, s.values.length)} = ${s.F.tex(v.x)}$${v.times > 1 ? ` (ריבוי אלגברי ${v.times})` : ""}`).join(", ");
export const works = ({ F, A }: Spectrum, P: Matrix<El>, D: Matrix<El>) => equal(F, multiply(F, A, P), multiply(F, P, D)) && !F.isZero(determinant(F, P));

export function diagonalize(F: F_, A: Matrix<El>, known?: readonly El[]): Worked {
  const s = spectrum(F, A, known);
  const steps: Step[] = [...valueSteps(F, A, s), ...spaceSteps(s)];
  if (s.values.length) steps.push({ latex: multiplicities(s), why: "משווים בין הריבויים. הגיאומטרי אף פעם לא גדול מהאלגברי" });
  const text = verdict(F, s);
  steps.push({ text });
  // the trace and the determinant are the sum and the product of the eigenvalues
  const list = s.values.flatMap((v) => Array<El>(v.times).fill(v.x));
  const trace = s.A.reduce<El>((t, r, i) => s.F.add(t, r[i]), s.F.zero);
  const good = !s.split || (same(s.F, trace, list.reduce(s.F.add, s.F.zero)) && same(s.F, determinant(s.F, s.A), list.reduce(s.F.mul, s.F.one)));
  const p = s.F === F && s.split ? productTex(s) : polynomialTex(F, s.poly, true);
  const expanded = polynomialTex(F, s.poly);
  const answers: Answer[] = [
    { id: "poly", title: "הפולינום האופייני", question: "מצא את הפולינום האופייני של $A$.", answer: `$p_A(\\lambda) = \\det(A-\\lambda I) = ${expanded}${p === expanded ? "" : ` = ${p}`}$`, verified: good },
    { id: "values", title: "הערכים העצמיים", question: "מצא את הערכים העצמיים של $A$.", answer: [valuesText(s), s.split ? "" : noRoots(F, s)].filter(Boolean).join("\n") || noRoots(F, s), verified: good },
  ];
  if (s.values.length)
    answers.push({
      id: "spaces",
      title: "המרחבים העצמיים",
      question: "מצא בסיס לכל מרחב עצמי של $A$.",
      answer: s.values.map((v, i) => `$V_{${name(i, s.values.length)}} = ${spanTex(v.space, (u) => vectorTex(s.F, u))}$`).join("\n"),
      verified: s.values.every((v) => v.space.length > 0 && v.space.every((u) => equal(s.F, multiply(s.F, s.A, columnOf(u)), columnOf(u.map((x) => s.F.mul(v.x, x)))))),
    });
  answers.push({ id: "diagonal", title: "האם A לכסינה?", question: "האם $A$ לכסינה? נמק.", answer: text });
  if (diagonalizable(s)) {
    const { P, D } = pair(s);
    const [p1, d1] = [matrixTex(s.F, P), matrixTex(s.F, D)];
    steps.push({ latex: `P = ${p1},\\quad D = ${d1}`, why: "העמודות של $P$ הן הווקטורים העצמיים, ועל האלכסון של $D$ הערכים העצמיים באותו סדר. מתקיים $A = PDP^{-1}$" });
    answers.push({ id: "pd", title: "P ו-D", question: "מצא $P$ הפיכה ו-$D$ אלכסונית כך ש-$A = PDP^{-1}$.", answer: `$$P = ${p1},\\quad D = ${d1}$$`, verified: works(s, P, D) });
  }
  return { steps, answers };
}
export const columnOf = (v: readonly El[]): El[][] => v.map((x) => [x]);

// ---------- powers ----------

/** The base of a power: (-1), \left(\frac{1}{2}\right), 3. */
const powerTex = (t: string, n: string) => (compound(t) || t.startsWith("-") || t.includes("\\") || /[a-z]/.test(t) ? `\\left(${t}\\right)^{${n}}` : `${t}^{${n}}`);
/** Σ c·xⁿ. A power of 1 is a number, and a power of 0 is gone. */
function powersTex(F: F_, terms: readonly { c: El; x: El }[], n: string): string {
  const used = terms.filter(({ c, x }) => !F.isZero(c) && !F.isZero(x));
  // the powers first, from the biggest base, and the number at the end
  const one = (x: El) => same(F, x, F.one);
  const written = [...used].reverse().sort((a, b) => Number(one(a.x)) - Number(one(b.x))).map(({ c, x }) => {
    const k = F.tex(c);
    if (one(x)) return k;
    const power = powerTex(F.tex(x), n);
    return k === "1" ? power : k === "-1" ? `-${power}` : `${compound(k) ? `\\left(${k}\\right)` : k}\\cdot ${power}`;
  });
  // 1 − 2ⁿ, not −2ⁿ + 1
  return joinTerms(written[0]?.startsWith("-") ? written.sort((a, b) => Number(a.startsWith("-")) - Number(b.startsWith("-"))) : written);
}
export function power(F: F_, A: Matrix<El>, n: number): El[][] {
  let out = identity(F, A.length);
  let base = A.map((r) => [...r]);
  for (let k = n; k > 0; k >>= 1) {
    if (k & 1) out = multiply(F, out, base);
    base = multiply(F, base, base);
  }
  return out;
}
export const inverseOf = (F: F_, P: Matrix<El>) => rref(F, beside(P, identity(F, P.length))).R.map((r) => r.slice(P.length));

/** Aⁿ for every n, and for one chosen n. */
export function powers(F: F_, A: Matrix<El>, exponent: number | null): Worked {
  const s = spectrum(F, A);
  const exact = exponent === null ? null : power(F, A, exponent);
  const chosen = (): Answer[] => (exact ? [{ id: "chosen", title: `החזקה ${exponent}`, question: `חשב את $A^{${exponent}}$.`, answer: `$$A^{${exponent}} = ${matrixTex(F, exact)}$$` }] : []);
  const steps: Step[] = [...valueSteps(F, A, s), ...spaceSteps(s)];
  if (!diagonalizable(s)) {
    const text = `${verdict(F, s)} לכן אי אפשר לחשב את $A^n$ בעזרת לכסון.`;
    return { steps: [...steps, { text }], answers: [{ id: "formula", title: "נוסחה ל-Aⁿ", question: "מצא נוסחה ל-$A^n$.", answer: text }, ...chosen()] };
  }
  const G = s.F;
  const { P, D } = pair(s);
  const back = inverseOf(G, P);
  const diagonal = D.map((r, i) => r[i]);
  const invertible = diagonal.every((x) => !G.isZero(x));
  const entry = (i: number, j: number) => s.values.map((v) => ({ x: v.x, c: diagonal.reduce<El>((t, d, k) => (same(G, d, v.x) ? G.add(t, G.mul(P[i][k], back[k][j])) : t), G.zero) }));
  const cells = A.map((_, i) => A.map((__, j) => entry(i, j)));
  // one denominator before the matrix instead of fractions in every place
  const k = G.content ? G.content(cells.flat(2).filter((t) => !G.isZero(t.c)).map((t) => t.c)) : G.one;
  const whole = G.content && size(k) > 1 && F === (Q as F_) ? k : G.one;
  const outside = same(G, whole, G.one) ? "" : G.tex(G.inv(whole));
  const formula = `${outside}${matrixOf(cells.map((r) => r.map((e) => powersTex(G, e.map(({ x, c }) => ({ x, c: G.mul(c, whole) })), "n"))))}`;
  const DN = matrixOf(D.map((r, i) => r.map((x, j) => (i !== j || G.isZero(x) ? "0" : same(G, x, G.one) ? "1" : powerTex(G.tex(x), "n")))));
  const PT = matrixTex(G, P);
  const check = [1, 2, 3, 6].every((n) => equal(G, power(G, s.A, n), cells.map((r) => r.map((e) => e.reduce<El>((t, { x, c }) => G.add(t, G.mul(c, power(G, [[x]], n)[0][0])), G.zero)))));
  const note = invertible ? "" : "\nהנוסחה נכונה לכל $n \\ge 1$, כי $0$ הוא ערך עצמי.";
  steps.push(
    { text: verdict(F, s) },
    { latex: `P = ${PT},\\quad D = ${matrixTex(G, D)}`, why: "$A = PDP^{-1}$, ולכן $A^n = PDP^{-1}\\cdot PDP^{-1}\\cdots PDP^{-1} = PD^nP^{-1}$" },
    { latex: `P^{-1} = ${matrixTex(G, back)}`, why: "מוצאים את ההופכית בדירוג של $(P\\mid I)$" },
    { latex: `A^n = ${PT}${DN}${matrixTex(G, back)}`, why: "חזקה של מטריצה אלכסונית: מעלים בחזקה כל איבר באלכסון" },
    { latex: `A^n = ${formula}`, why: `כופלים את שלוש המטריצות${invertible ? "" : ". הנוסחה נכונה מ-$n = 1$, כי $0$ הוא ערך עצמי"}` },
  );
  if (exact) steps.push({ latex: `A^{${exponent}} = ${matrixTex(F, exact)}`, why: `מציבים $n = ${exponent}$` });
  return { steps, answers: [{ id: "formula", title: "נוסחה ל-Aⁿ", question: "מצא נוסחה ל-$A^n$.", answer: `$$A^n = ${formula}$$${note}`, verified: check }, ...chosen()] };
}
const matrixOf = (rows: readonly (readonly string[])[]) => `\\left(\\begin{array}{${"c".repeat(rows[0].length)}} ${rows.map((r) => r.join(" & ")).join(" \\\\[4pt] ")} \\end{array}\\right)`;

// ---------- recurrences ----------

const term = (k: number) => (k === 0 ? "a_n" : `a_{n+${k}}`);
/** a_{n+2} = p·a_{n+1} + q·a_n: `rule` is (p, q), and `start` the first terms. */
export const recurrenceTex = (F: F_, rule: V) => `${term(rule.length)} = ${joinTerms(rule.flatMap((k, i) => (F.isZero(k) ? [] : [times1(F.tex(k), term(rule.length - 1 - i))])))}`;

export function recurrence(rule: V, start: V): Worked {
  const F: F_ = Q;
  const m = rule.length;
  if (m < 2 || m > 3) throw new Error("כותבים 2 או 3 מקדמים, למשל 1, 1 עבור סדרת פיבונאצ'י");
  if (start.length !== m) throw new Error(`כשיש ${m} מקדמים צריך ${m} איברים ראשונים`);
  if (F.isZero(rule[m - 1])) throw new Error("המקדם האחרון הוא 0, ולכן מספיקים פחות מקדמים");
  const M = [rule, ...identity(F, m).slice(0, m - 1)];
  const s = spectrum(F, M);
  const vector = (k: string) => matrixOf(Array.from({ length: m }, (_, i) => [k === "n" ? term(m - 1 - i) : `a_{n+${m - i}}`]));
  const first = matrixTex(F, columnOf([...start].reverse()));
  const steps: Step[] = [
    { text: `רושמים את $${recurrenceTex(F, rule)}$ בעזרת מטריצה: $x_n$ הוא וקטור של ${m} איברים רצופים.` },
    { latex: `${vector("n+1")} = ${matrixTex(F, M)}${vector("n")},\\quad x_0 = ${first}`, why: "השורה הראשונה היא כלל הנסיגה, והשאר רק מזיזות את האיברים. לכן $x_{n+1} = Ax_n$ ו-$x_n = A^n x_0$" },
    ...valueSteps(F, M, s),
  ];
  if (!s.split) throw new Error("הערכים העצמיים של הסדרה לא נכתבים כאן במדויק. אפשר לנסות מקדמים אחרים");
  const G = s.F;
  const simple = s.values.every((v) => v.times === 1);
  const lift = (x: El): El => (G === F ? x : { a: x, b: Q.zero });
  // the constants of n^j·λ^n from the first terms
  const shape = s.values.flatMap((v, i) => Array.from({ length: v.times }, (_, j) => ({ x: v.x, j, i })));
  const value = ({ x, j }: { x: El; j: number }, n: number) => G.mul(G.int(BigInt(n) ** BigInt(j)), power(G, [[x]], n)[0][0]);
  const rows = start.map((_, n) => shape.map((t) => value(t, n)));
  const c = multiply(G, inverseOf(G, rows), columnOf(start.map(lift))).map((r) => r[0]);
  const cs = shape.map((_, k) => `c_{${k + 1}}`);
  const write = (ks: readonly string[]): string => {
    const terms = termsOf(ks);
    // the constant with a minus isn't written first when there is another one
    return joinTerms(simple && terms[0]?.startsWith("-") ? terms.reverse() : terms);
  };
  const termsOf = (ks: readonly string[]) => shape.flatMap((t, k) => {
    if (ks[k] === "0") return [];
    const base = same(G, t.x, G.one) ? "" : powerTex(G.tex(t.x), "n");
    const n = t.j === 0 ? "" : t.j === 1 ? "n" : `n^{${t.j}}`;
    const rest = n && base ? `${n}\\cdot ${base}` : n || base;
    const coefficient = compound(ks[k]) ? `\\left(${ks[k]}\\right)` : ks[k];
    return [!rest ? ks[k] : ks[k] === "1" ? rest : ks[k] === "-1" ? `-${rest}` : `${coefficient}${n || ks[k].startsWith("c_") ? "" : "\\cdot "}${rest}`];
  });
  if (simple)
    steps.push(
      { latex: s.values.map((v, i) => `v_{${i + 1}} = ${columnTex(G, Array.from({ length: m }, (_, k) => power(G, [[v.x]], m - 1 - k)[0][0]))}`).join(",\\quad "), why: `לכל ערך עצמי מתאים הווקטור $\\left(${Array.from({ length: m }, (_, k) => (m - 1 - k === 0 ? "1" : m - 1 - k === 1 ? "\\lambda" : `\\lambda^{${m - 1 - k}}`)).join(", ")}\\right)$, כי כל איבר בווקטור הוא $\\lambda$ כפול הבא אחריו` },
      { latex: `x_0 = ${joinTerms(cs.map((k, i) => `${k}v_{${i + 1}}`))} \\ \\Rightarrow\\ x_n = A^n x_0 = ${joinTerms(cs.map((k, i) => `${k}\\lambda_{${i + 1}}^{n} v_{${i + 1}}`))}`, why: "כל וקטור עצמי רק נכפל ב-$\\lambda$ בכל צעד" },
      { latex: `a_n = ${write(cs)}`, why: "האיבר $a_n$ הוא הרכיב האחרון של $x_n$" },
    );
  else steps.push({ latex: `a_n = ${write(cs)}`, why: "יש ערך עצמי שחוזר, והמטריצה לא לכסינה. לשורש שחוזר מתאימים $\\lambda^n$ וגם $n\\lambda^n$" + (shape.some((t) => t.j === 2) ? " ו-$n^2\\lambda^n$" : "") });
  const equations = start.map((a, n) => `${joinTerms(shape.flatMap((_, k) => (G.isZero(rows[n][k]) ? [] : [times1(G.tex(rows[n][k]), cs[k])])))} = ${F.tex(a)}`);
  const formula = `a_n = ${write(c.map((x) => G.tex(x)))}`;
  steps.push(
    { latex: `\\begin{cases} ${equations.join(" \\\\[4pt] ")} \\end{cases}`, why: `מציבים $n = ${start.map((_, n) => n).join(", ")}$ באיברים הנתונים` },
    { latex: cs.map((k, i) => `${k} = ${G.tex(c[i])}`).join(",\\quad "), why: "פותרים את המערכת" },
    { latex: formula },
  );
  const sequence = [...start];
  while (sequence.length < 10) sequence.push(rule.reduce<El>((t, k, i) => F.add(t, F.mul(k, sequence[sequence.length - 1 - i])), F.zero));
  const verified = sequence.every((a, n) => same(G, lift(a), shape.reduce<El>((t, u, k) => G.add(t, G.mul(c[k], value(u, n))), G.zero)));
  return {
    steps,
    answers: [
      { id: "closed", title: "נוסחה לאיבר הכללי", question: `נתונה הסדרה $${recurrenceTex(F, rule)}$, ${start.map((a, n) => `$a_{${n}} = ${F.tex(a)}$`).join(", ")}. מצא נוסחה ל-$a_n$.`, answer: `$$${formula}$$`, verified },
      { id: "terms", title: "האיברים הראשונים", question: "חשב את עשרת האיברים הראשונים של הסדרה.", answer: `$${sequence.map((x) => F.tex(x)).join(",\\ ")},\\ \\dots$` },
    ],
  };
}

export const isComplex = (F: F_) => F === (Qi as F_);
