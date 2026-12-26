import type { Answer } from "../draw/answers";
import { bestLine, determinantByExpansion, inverseSteps, tidy, type Step, type Worked } from "./answers";
import { setting, zerosOf, type El, type Numbers, type Setting } from "./cases";
import { characteristic, columnOf, diagonalizable, discriminant, inverseOf, polynomialTex, power, shifted, spaceSteps, spectrum, valueSteps, type Spectrum } from "./eigen";
import { combination, compound, div, evaluate, fractions, joinTerms, letterOf, polyGcd, polyMul, Q, rat, rootsOf, same, sub, surds, times1, toNumber, wrap, type Field, type Frac, type Poly, type Rat } from "./field";
import { jordanMatrix, jordanParts } from "./jordan";
import { columnTex, determinant, equal, gridTex, identity, matrixTex, multiply, rankOf, solve, transpose, vectorTex, type Matrix } from "./matrix";
import { readValue } from "./read";

/** Questions about eigenvalues beyond diagonalizing: other matrices made of A, a parameter, Cayley–Hamilton, building a matrix, similarity. */

type F_ = Field<El>;
type V = El[];
const r = String.raw;
const zero = (F: F_, M: Matrix<El>) => M.every((row) => row.every(F.isZero));
const apply = (F: F_, A: Matrix<El>, v: V): V => multiply(F, A, columnOf(v)).map((x) => x[0]);
const scale = (F: F_, k: El, v: V): V => v.map((x) => F.mul(k, x));
const traceOf = (F: F_, A: Matrix<El>) => A.reduce<El>((t, row, i) => F.add(t, row[i]), F.zero);
const plus = (F: F_, A: Matrix<El>, B: Matrix<El>) => A.map((row, i) => row.map((x, j) => F.add(x, B[i][j])));
/** p(A), by Horner's rule. */
export const polyAt = (F: F_, p: Poly<El>, A: Matrix<El>): El[][] => p.reduceRight<El[][]>((M, c) => plus(F, multiply(F, M, A), identity(F, A.length).map((row) => scale(F, c, row))), A.map((row) => row.map(() => F.zero)));
/** 2A² − 3A + I */
export const inA = (F: F_, p: Poly<El>) => combination(F, [...p].reverse(), p.map((_, k) => (k === 0 ? "I" : k === 1 ? "A" : `A^{${k}}`)).reverse());
const need = (s: Spectrum) => { if (!s.split) throw new Error("הערכים העצמיים לא נכתבים במדויק בשדה הזה, ולכן אי אפשר לענות כאן. אפשר לבחור במרוכבים או לשנות את המספרים"); return s; };
const list = (F: F_, s: Spectrum) => s.values.flatMap((v) => Array<El>(v.times).fill(v.x)).map((x) => F.tex(x)).join(",\\ ");

// ---------- the eigenvalues of A², A⁻¹, A + 3I ----------

export function related(numbers: Numbers, A: Matrix<El>, source: string): Worked {
  const base = setting(numbers, []).F;
  const s = need(spectrum(base, A));
  const F = s.F;
  const texts = source.split(/,|\n/).map((t) => t.trim()).filter(Boolean);
  if (!texts.length) throw new Error("כותבים ביטויים ב-A, למשל A^2, A^{-1}, A+3I");
  const X = fractions(base, "A");
  const steps: Step[] = [...valueSteps(base, A, s), { latex: r`Av=\lambda v\ \Rightarrow\ A^2v=A(\lambda v)=\lambda^2v,\qquad (A+kI)v=(\lambda+k)v`, why: "אותו וקטור עצמי $v$ מתאים לכל מטריצה שבנויה מ-$A$. לכן במקום $A$ מציבים $\\lambda$, ובמקום $I$ מציבים $1$" }];
  const answers: Answer[] = [];
  const lift = (x: El) => (F === base ? x : { a: x, b: Q.zero });
  for (const [k, t] of texts.entries()) {
    let g: Frac<El>;
    try { g = readValue(X as F_, t, { A: letterOf(base), I: X.one } as Record<string, El>); } catch (e) { throw new Error(/חילוק באפס/.test((e as Error).message) ? (e as Error).message : `לא הצלחתי לקרוא את ${t}. כותבים למשל A^2-3A+2I או A^{-1}`); }
    const [n, d] = [g.n.map(lift), g.d.map(lift)];
    const down = polyAt(F, d, s.A);
    const bad = s.values.findIndex((v) => F.isZero(evaluate(F, d, v.x)));
    const label = d.length < 2 ? inA(F, n) : d.length === 2 && F.isZero(d[0]) && n.length === 1 && same(F, n[0], F.one) ? "A^{-1}" : `${n.length === 1 && same(F, n[0], F.one) ? "" : `\\left(${inA(F, n)}\\right)`}${d.length === 2 && F.isZero(d[0]) ? "A" : `\\left(${inA(F, d)}\\right)`}^{-1}`;
    const L = (p: Poly<El>) => fractions(F, "\\lambda").tex({ n: p, d: [F.one] });
    const rule = d.length < 2 ? L(n) : `\\frac{${L(n)}}{${L(d)}}`;
    const B = `B${texts.length > 1 ? `_{${k + 1}}` : ""}`;
    if (bad >= 0) {
      const text = `המטריצה $${label}$ לא קיימת: ${d.length === 2 && F.isZero(d[0]) ? "$0$ הוא ערך עצמי של $A$, ולכן $A$ לא הפיכה" : `עבור $\\lambda = ${F.tex(s.values[bad].x)}$ המכנה $${L(d)}$ מתאפס`}.`;
      steps.push({ text });
      answers.push({ id: `g${k}`, title: `הערכים העצמיים של ביטוי ${k + 1}`, question: `מצא את הערכים העצמיים של $${label}$.`, answer: text });
      continue;
    }
    const at = (x: El) => div(F, evaluate(F, n, x), evaluate(F, d, x));
    const M = multiply(F, polyAt(F, n, s.A), inverseOf(F, down));
    const each = s.values.map((v) => ({ ...v, y: at(v.x) }));
    const all = each.flatMap((v) => Array<El>(v.times).fill(v.y));
    const [sum, product] = [all.reduce(F.add, F.zero), all.reduce(F.mul, F.one)];
    steps.push(
      { latex: `${B} = ${label}:\\quad \\lambda \\longmapsto ${rule}`, why: "הכלל לערכים העצמיים" },
      { latex: `\\begin{array}{c|${"c".repeat(each.length)}} \\lambda & ${each.map((v) => F.tex(v.x)).join(" & ")} \\\\[4pt] \\hline ${rule} & ${each.map((v) => F.tex(v.y)).join(" & ")} \\end{array}` },
      { latex: `\\operatorname{tr}${B} = ${joinTerms(all.map((x) => F.tex(x)))}${all.length > 1 ? ` = ${F.tex(sum)}` : ""},\\qquad \\det ${B} = ${all.map((x) => wrap(F.tex(x))).join("\\cdot ")}${all.length > 1 ? ` = ${F.tex(product)}` : ""}`, why: "העקבה היא סכום הערכים העצמיים והדטרמיננטה היא המכפלה שלהם, לפי הריבוי האלגברי" },
    );
    const poly = all.reduce<Poly<El>>((p, x) => polyMul(F, p, [x, F.neg(F.one)]), [F.one]);
    const verified = same(F, traceOf(F, M), sum) && same(F, determinant(F, M), product) && equal(F, [characteristic(F, M)], [poly]) && each.every((v) => v.space.every((u) => equal(F, [apply(F, M, u)], [scale(F, v.y, u)])));
    answers.push(
      { id: `g${k}`, title: `הערכים העצמיים של ביטוי ${k + 1}`, question: `מצא את הערכים העצמיים של $${label}$, בלי לחשב את המטריצה.`, answer: `$${all.map((x) => F.tex(x)).join(",\\ ")}$\nהווקטורים העצמיים של $A$ הם גם וקטורים עצמיים של $${label}$.`, verified },
      { id: `d${k}`, title: `העקבה והדטרמיננטה של ביטוי ${k + 1}`, question: `מצא את העקבה והדטרמיננטה של $${label}$.`, answer: `$\\operatorname{tr} = ${F.tex(sum)},\\quad \\det = ${F.tex(product)}$`, verified },
    );
  }
  return { steps, answers };
}

// ---------- a parameter ----------

/** For which values of the parameter λ₀ is an eigenvalue. */
export function valueWithParameter(s: Setting, A: Matrix<El>, target: El): Worked {
  const { F, base } = s;
  if (!s.letter) throw new Error("כאן צריך פרמטר אחד במטריצה או בערך העצמי, למשל k");
  const M = shifted(F, A, target);
  const d = determinant(F, M) as Frac<El>;
  const l = F.tex(target);
  const D = `\\det\\left(A-${wrap(l)} I\\right)`.replace("-1 I", "-I").replace(/-0 I/, "");
  const steps: Step[] = [
    { text: `$${l}$ הוא ערך עצמי של $A$ אם ורק אם $A-\\lambda I$ לא הפיכה עבור $\\lambda = ${l}$, כלומר הדטרמיננטה שלה היא $0$.` },
    ...determinantByExpansion(F, M, bestLine(F, M), D, true),
  ];
  const question = `לאילו ערכים של $${s.letter}$ המספר $${l}$ הוא ערך עצמי של $A$?`;
  if (F.isZero(d)) { const text = `$${l}$ הוא ערך עצמי של $A$ לכל $${s.letter}$, כי הדטרמיננטה היא $0$ תמיד.`; return { steps: [...steps, { text }], answers: [{ id: "k", title: "ערכי הפרמטר", question, answer: text }] }; }
  const zeros = zerosOf(s, d);
  if (!zeros.length) { const text = `$${l}$ לא ערך עצמי של $A$ לאף $${s.letter}$${s.real ? " ממשי" : ""}, כי הדטרמיננטה לא מתאפסת.`; return { steps: [...steps, { text }], answers: [{ id: "k", title: "ערכי הפרמטר", question, answer: text }] }; }
  steps.push({ latex: `${F.tex(d, true)} = 0\\ \\Rightarrow\\ ${zeros.join("\\ \\text{או}\\ ")}`, why: "פותרים את המשוואה בפרמטר" });
  const answers: Answer[] = [{ id: "k", title: "ערכי הפרמטר", question, answer: `$${zeros.join("$ או $")}$`, verified: rootsOf(base, d.n).roots.every((x) => rankOf(base, M.map((row) => row.map((e) => put(base, e, x)))) < A.length) }];
  for (const [i, x] of rootsOf(base, d.n).roots.entries()) {
    const B = A.map((row) => row.map((e) => put(base, e, x)));
    const sp = spectrum(base, B);
    const own = sp.values.find((v) => sp.F === base && same(base, v.x, put(base, target, x)));
    const at = `${s.letter} = ${base.tex(x)}`;
    steps.push({ latex: `${at}:\\quad A = ${matrixTex(base, B)},\\quad p_A(\\lambda) = ${polynomialTex(base, sp.poly, true)}`, why: "מציבים את הפרמטר ומוצאים את שאר הערכים העצמיים" });
    if (own) steps.push({ latex: `V_{${wrap(base.tex(own.x))}} = \\operatorname{span}\\left\\{${own.space.map((v) => vectorTex(base, v)).join(",\\ ")}\\right\\}` });
    answers.push({ id: `rest${i}`, title: `שאר הערכים העצמיים עבור ערך ${i + 1}`, question: `עבור $${at}$: מהם כל הערכים העצמיים של $A$, והאם היא לכסינה?`, answer: sp.split ? `$${list(sp.F, sp)}$. המטריצה ${diagonalizable(sp) ? "לכסינה" : "לא לכסינה"}.` : `$p_A(\\lambda) = ${polynomialTex(base, sp.poly, true)}$` });
  }
  return { steps, answers };
}
const put = (F: F_, e: Frac<El>, x: El): El => div(F, evaluate(F, e.n, x), evaluate(F, e.d, x));

/** Is v an eigenvector, and for which value of the parameter when there is one. */
export function vectorQuestion(s: Setting, A: Matrix<El>, v: V): Worked {
  const { F, base } = s;
  if (v.length !== A.length) throw new Error(`לווקטור צריכים להיות ${A.length} רכיבים`);
  if (v.every(F.isZero)) throw new Error("וקטור האפס הוא לא וקטור עצמי, לפי ההגדרה");
  const w = apply(F, A, v);
  const steps: Step[] = [
    { latex: `Av = ${matrixTex(F, A)}${columnTex(F, v)} = ${columnTex(F, w)}`, why: "הווקטור $v$ הוא וקטור עצמי כאשר $Av$ הוא כפולה שלו: $Av=\\lambda v$" },
  ];
  // a component of v that is a number, so that λ comes out of it
  const isNumber = (x: El) => !F.isZero(x) && (!s.letter || ((x as Frac<El>).n.length === 1 && (x as Frac<El>).d.length === 1));
  const i = v.findIndex(isNumber);
  if (i < 0) throw new Error("לפחות רכיב אחד של הווקטור צריך להיות מספר שונה מ-0");
  const lambda = div(F, w[i], v[i]);
  const l = F.tex(lambda);
  steps.push({ latex: `${gridTex(v.map((x, k) => [`${F.tex(w[k])}`, "=", times1(F.tex(x), "\\lambda")])).replace(/^\\left\(|\\right\)$/g, "")}`, why: "משווים רכיב לרכיב" }, { latex: `\\lambda = ${same(F, v[i], F.one) ? l : `\\frac{${F.tex(w[i])}}{${F.tex(v[i])}} = ${l}`}`, why: `מהרכיב ה-${i + 1}` });
  const left = v.map((x, k) => sub(F, w[k], F.mul(lambda, x)));
  const open = left.flatMap((x, k) => (F.isZero(x) ? [] : [{ x: x as Frac<El>, k }]));
  const question = s.letter ? `לאילו ערכים של $${s.letter}$ הווקטור $v=${vectorTex(F, v)}$ הוא וקטור עצמי של $A$? לאיזה ערך עצמי?` : `האם $v=${vectorTex(F, v)}$ הוא וקטור עצמי של $A$? לאיזה ערך עצמי?`;
  const done = (answer: string, verified?: boolean): Worked => ({ steps: [...steps, { text: answer }], answers: [{ id: "vector", title: "התשובה", question, answer, verified }] });
  if (!open.length) return done(s.letter ? `$v$ הוא וקטור עצמי לכל $${s.letter}$, עם הערך העצמי $\\lambda = ${l}$.` : `כן. $Av = ${l === "1" ? "" : l === "-1" ? "-" : wrap(l)}v$, ולכן הערך העצמי הוא $\\lambda = ${l}$.`, equal(F, [w], [scale(F, lambda, v)]));
  if (!s.letter) return done(`לא. מהרכיב ה-${i + 1} מתקבל $\\lambda = ${l}$, אבל ברכיב ה-${open[0].k + 1} זה לא מתקיים: $${F.tex(w[open[0].k])}\\ne ${wrap(l)}\\cdot ${wrap(F.tex(v[open[0].k]))}$.`);
  for (const { x, k } of open) steps.push({ latex: `${F.tex(w[k])} = \\left(${l}\\right)\\cdot ${wrap(F.tex(v[k]))}\\ \\Rightarrow\\ ${F.tex(x, true)} = 0`, why: `מציבים את $\\lambda$ ברכיב ה-${k + 1}` });
  const common = open.map((o) => o.x.n).reduce((a, b) => polyGcd(base, a, b));
  const zeros = common.length > 1 ? zerosOf(s, { n: common, d: [base.one] }) : [];
  if (!zeros.length) return done(`אין ערך של $${s.letter}$ שמקיים את כל המשוואות, ולכן $v$ לא וקטור עצמי לאף $${s.letter}$.`);
  const roots = rootsOf(base, common).roots;
  const values = roots.map((x) => { const y = put(base, lambda, x); return `$${s.letter} = ${base.tex(x)}$, ואז $\\lambda = ${base.tex(y)}$`; });
  const verified = roots.every((x) => { const [B, u] = [A.map((row) => row.map((e) => put(base, e, x))), v.map((e) => put(base, e, x))]; return equal(base, [apply(base, B, u)], [scale(base, put(base, lambda, x), u)]); });
  return done(values.length === zeros.length ? `${values.join("\n")}.` : `$${zeros.join("$ או $")}$, ואז $\\lambda = ${l}$.`, verified);
}

// ---------- Cayley–Hamilton ----------

export function cayley(F: F_, A: Matrix<El>, exponent: number | null): Worked {
  const n = A.length;
  const s = spectrum(F, A);
  const p = characteristic(F, A);
  const monic = p.map((c) => (n % 2 ? F.neg(c) : c));
  const steps: Step[] = [...valueSteps(F, A, s).slice(0, -1), { latex: `${inA(F, monic)} = 0`, why: `משפט קיילי-המילטון: כל מטריצה מאפסת את הפולינום האופייני שלה${n % 2 ? ". כפלנו ב-$-1$ כדי שהמקדם המוביל יהיה $1$" : ""}` }];
  const answers: Answer[] = [{ id: "ch", title: "המשוואה ש-A מקיימת", question: "רשום את המשוואה ש-$A$ מקיימת לפי משפט קיילי-המילטון.", answer: `$${inA(F, monic)} = 0$`, verified: zero(F, polyAt(F, p, A)) }];
  // the highest power by the lower ones
  const low = monic.slice(0, n).map(F.neg);
  steps.push({ latex: `A^{${n}} = ${inA(F, low)}`, why: "מבודדים את החזקה הגבוהה" });
  if (F.isZero(monic[0])) steps.push({ text: "האיבר החופשי הוא $0$, כלומר $\\det A = 0$, ולכן $A$ לא הפיכה ואין לה הופכית." });
  else {
    const q = monic.slice(1);
    const k = F.neg(F.inv(monic[0]));
    const inverse = polyAt(F, q.map((c) => F.mul(k, c)), A);
    const inside = inA(F, q);
    steps.push(
      { latex: `A\\left(${inside}\\right) = ${times1(F.tex(F.neg(monic[0])), "I")}`, why: "מעבירים את האיבר החופשי אגף, ומוציאים $A$ כגורם משותף" },
      { latex: `A^{-1} = ${times1(F.tex(k), compound(inside) ? `\\left(${inside}\\right)` : inside)} = ${matrixTex(F, inverse, [], "()", true)}`, why: "לכן ההופכית היא הסוגריים, אחרי חילוק במספר שמימין" },
    );
    answers.push({ id: "inverse", title: "ההופכית כפולינום ב-A", question: "הבע את $A^{-1}$ כפולינום ב-$A$, וחשב אותה.", answer: `$$A^{-1} = ${times1(F.tex(k), compound(inside) ? `\\left(${inside}\\right)` : inside)} = ${matrixTex(F, inverse, [], "()", true)}$$`, verified: equal(F, multiply(F, A, inverse), identity(F, n)) });
  }
  if (exponent !== null && exponent > n) {
    // Aᵏ⁺¹ = A·Aᵏ, and the highest power is replaced each time
    let now = low;
    const full = exponent - n <= 5;
    for (let k = n + 1; k <= exponent; k++) {
      const up = [F.zero, ...now];
      const top = up[n];
      const next = up.slice(0, n).map((c, i) => F.add(c, F.mul(top, low[i])));
      if (full) steps.push({ latex: `A^{${k}} = A\\cdot A^{${k - 1}} = ${inA(F, up)}${F.isZero(top) ? "" : ` = ${inA(F, next)}`}`, why: k === n + 1 ? `כופלים ב-$A$, ואת $A^{${n}}$ מחליפים לפי המשוואה` : undefined });
      now = next;
    }
    if (!full) steps.push({ latex: `\\lambda^{${exponent}} = q(\\lambda)\\cdot p(\\lambda) + r(\\lambda),\\qquad A^{${exponent}} = r(A) = ${inA(F, now)}`, why: `מחלקים את $\\lambda^{${exponent}}$ בפולינום עם שארית. ב-$A$ הפולינום מתאפס ונשארת רק השארית, שהמעלה שלה קטנה מ-$${n}$${s.split && s.values.length === n ? ". את המקדמים מוצאים גם מההצבה $\\lambda^{k} = r(\\lambda)$ בכל ערך עצמי" : ""}` });
    const M = polyAt(F, now, A);
    steps.push({ latex: `A^{${exponent}} = ${matrixTex(F, M)}`, why: "מציבים את המטריצה" });
    answers.push({ id: "power", title: `החזקה ${exponent}`, question: `הבע את $A^{${exponent}}$ בעזרת חזקות נמוכות מ-$${n}$, וחשב.`, answer: `$$A^{${exponent}} = ${inA(F, now)} = ${matrixTex(F, M)}$$`, verified: equal(F, M, power(F, A, exponent)) });
  }
  return { steps, answers };
}

// ---------- a matrix with given eigenvectors ----------

export function build(F: F_, values: readonly El[], vectors: readonly V[], write: (v: readonly El[]) => string): Worked {
  const n = vectors[0].length;
  if (vectors.length !== n) throw new Error(`כדי שהמטריצה תהיה יחידה צריך ${n} וקטורים עצמיים ב-${n} רכיבים, ויש ${vectors.length}`);
  if (values.length !== n) throw new Error(`צריך ערך עצמי לכל וקטור: ${n} מספרים מופרדים בפסיק`);
  if (rankOf(F, vectors) < n) throw new Error("הווקטורים תלויים לינארית, ולכן אין מטריצה יחידה כזאת");
  const P = transpose(vectors);
  const D = identity(F, n).map((row, i) => row.map((x, j) => (i === j ? values[i] : x)));
  const inverse = inverseOf(F, P);
  const PD = multiply(F, P, D);
  const A = multiply(F, PD, inverse);
  const good = vectors.every((v, i) => equal(F, [apply(F, A, v)], [scale(F, values[i], v)]));
  return {
    steps: [
      { latex: `P = ${matrixTex(F, P)},\\quad D = ${matrixTex(F, D)}`, why: "הווקטורים העצמיים הם העמודות של $P$, והערכים העצמיים על האלכסון של $D$ באותו סדר. מתקיים $AP = PD$, ולכן $A = PDP^{-1}$" },
      { text: "מוצאים את $P^{-1}$:" },
      ...inverseSteps(F, P).steps.map((x) => ({ ...x, latex: x.latex?.replace(/^A\^\{-1\}/, "P^{-1}"), why: x.why?.replace("$A$", "$P$") })),
      { latex: `PD = ${matrixTex(F, PD)}`, why: "כפל באלכסונית מימין כופל כל עמודה בערך העצמי שלה" },
      { latex: `A = PD\\cdot P^{-1} = ${matrixTex(F, PD)}${matrixTex(F, inverse, [], "()", true)} = ${matrixTex(F, A)}` },
      { latex: vectors.map((v, i) => `A${columnTex(F, v)} = ${columnTex(F, apply(F, A, v))} = ${times1(F.tex(values[i]), columnTex(F, v))}`).join(",\\quad "), why: "בודקים" },
    ],
    answers: [
      { id: "A", title: "המטריצה A", question: `מצא מטריצה $A$ שהווקטורים העצמיים שלה הם $${vectors.map(write).join(",\\ ")}$ עם הערכים העצמיים $${values.map((x) => F.tex(x)).join(",\\ ")}$ בהתאמה.`, answer: `$$A = ${matrixTex(F, A)}$$`, verified: good },
      { id: "traces", title: "העקבה והדטרמיננטה", question: "מהן העקבה והדטרמיננטה של $A$?", answer: `$\\operatorname{tr}A = ${F.tex(traceOf(F, A))},\\quad \\det A = ${F.tex(determinant(F, A))}$`, verified: same(F, traceOf(F, A), values.reduce(F.add, F.zero)) && same(F, determinant(F, A), values.reduce(F.mul, F.one)) },
    ],
  };
}

// ---------- the minimal polynomial ----------

export function minimal(F: F_, A: Matrix<El>): Worked {
  const s = spectrum(F, A);
  const G = s.F;
  const lift = (p: Poly<El>) => (G === F ? p : p.map((x) => ({ a: x, b: Q.zero })));
  const factors = s.values.map((v) => ({ p: [G.neg(v.x), G.one] as Poly<El>, most: v.times }));
  if (!s.split) {
    const free = rootsOf(F, s.rest).rest;
    factors.push({ p: lift(free), most: Math.round((s.rest.length - 1) / (free.length - 1)) });
  }
  const at = (p: Poly<El>) => polyAt(G, p, s.A);
  const expand = (ks: readonly number[]) => ks.reduce<Poly<El>>((p, k, i) => { let q = p; for (let j = 0; j < k; j++) q = polyMul(G, q, factors[i].p); return q; }, [G.one]);
  const one = (p: Poly<El>, letter: string) => { const t = fractions(G, letter).tex({ n: p, d: [G.one] }); return p.length === 2 && G.isZero(p[0]) ? letter : `\\left(${t}\\right)`; };
  const write = (ks: readonly number[], letter = "x") => ks.map((k, i) => one(factors[i].p, letter) + (k > 1 ? `^{${k}}` : "")).join("");
  const writeA = (ks: readonly number[]) => ks.map((k, i) => { const { p } = factors[i]; const t = p.length === 2 && G.isZero(p[0]) ? "A" : `\\left(${inA(G, p)}\\right)`; return t + (k > 1 ? `^{${k}}` : ""); }).join("");
  // every list of exponents, by degree
  let all: number[][] = [[]];
  for (const f of factors) all = all.flatMap((ks) => Array.from({ length: f.most }, (_, k) => [...ks, k + 1]));
  all.sort((a, b) => expand(a).length - expand(b).length);
  const steps: Step[] = [
    ...valueSteps(F, A, s),
    { text: `הפולינום המינימלי $m_A(x)$ הוא הפולינום המתוקן מהמעלה הקטנה ביותר ש-$A$ מאפסת. הוא מחלק את הפולינום האופייני, ויש לו בדיוק אותם גורמים. לכן האפשרויות הן: $${all.map((ks) => write(ks)).join("$, $")}$.` },
  ];
  let found = all[all.length - 1];
  for (const ks of all) {
    const M = at(expand(ks));
    const good = zero(G, M);
    // A − 2I with one factor needs no product
    steps.push({ latex: `${writeA(ks)} = ${matrixTex(G, M)}${good ? " = 0" : "\\ne 0"}`, why: ks === all[0] ? "בודקים מהמעלה הנמוכה: מציבים את $A$" : good ? "כאן התקבלה מטריצת האפס" : undefined });
    if (good) { found = ks; break; }
  }
  const answer = write(found);
  const diagonal = s.split && found.every((k) => k === 1);
  const text = diagonal ? "$A$ לכסינה, כי הפולינום המינימלי הוא מכפלה של גורמים לינאריים שונים." : s.split ? `$A$ לא לכסינה, כי בפולינום המינימלי יש גורם בחזקה גדולה מ-$1$. החזקה היא הגודל של בלוק ז'ורדן הגדול ביותר לאותו ערך עצמי.` : F.size || F !== (Q as F_) || s.approximate.length ? "לפולינום המינימלי יש גורם שהכלי לא מפרק לגורמים לינאריים." : "$A$ לא לכסינה מעל $\\mathbb{R}$, כי לפולינום המינימלי יש גורם בלי שורשים ממשיים.";
  steps.push({ latex: `m_A(x) = ${answer}` }, { text });
  const smaller = found.every((k, i) => k === 1 || !zero(G, at(expand(found.map((x, j) => x - Number(i === j))))));
  return {
    steps,
    answers: [
      { id: "minimal", title: "הפולינום המינימלי", question: "מצא את הפולינום המינימלי של $A$.", answer: `$m_A(x) = ${answer}$`, verified: zero(G, at(expand(found))) && smaller },
      { id: "diagonal", title: "האם A לכסינה?", question: "האם $A$ לכסינה? נמק לפי הפולינום המינימלי.", answer: text, verified: s.split ? diagonalizable(s) === diagonal : undefined },
    ],
  };
}

// ---------- similar matrices ----------

export function similar(F: F_, A: Matrix<El>, B: Matrix<El>): Worked {
  if (A.length !== B.length) throw new Error("למטריצות דומות יש אותו גודל");
  const steps: Step[] = [{ text: "$A$ ו-$B$ דומות אם יש $P$ הפיכה כך ש-$B = P^{-1}AP$. למטריצות דומות יש אותה עקבה, אותה דטרמיננטה, אותה דרגה ואותו פולינום אופייני. קודם בודקים אם אחד מהם שונה." }];
  const question = "האם $A$ ו-$B$ דומות? נמק.";
  const done = (answer: string, verified?: boolean, more: Answer[] = []): Worked => ({ steps: [...steps, { text: answer }], answers: [{ id: "similar", title: "האם המטריצות דומות?", question, answer, verified }, ...more] });
  for (const [title, of] of [["\\operatorname{tr}", traceOf], ["\\det ", determinant]] as [string, (F: F_, M: Matrix<El>) => El][]) {
    const [a, b] = [of(F, A), of(F, B)];
    const equalOnes = same(F, a, b);
    steps.push({ latex: `${title}A = ${F.tex(a)},\\quad ${title}B = ${F.tex(b)}` });
    if (!equalOnes) return done(`לא דומות: ${title === "\\det " ? "הדטרמיננטות שונות" : "העקבות שונות"}.`, true);
  }
  const [s, t] = [spectrum(F, A), spectrum(F, B)];
  steps.push({ latex: `p_A(\\lambda) = ${polynomialTex(F, s.poly, true)},\\quad p_B(\\lambda) = ${polynomialTex(F, t.poly, true)}` });
  if (!equal(F, [s.poly], [t.poly])) return done("לא דומות: הפולינומים האופייניים שונים.", true);
  if (!s.split) {
    const free = rootsOf(F, s.poly);
    // no double root: then the polynomial says everything
    if (free.roots.length + free.rest.length - 1 === A.length) return done("דומות: יש להן אותו פולינום אופייני, ואין לו שורשים כפולים. לכן מעל המרוכבים שתיהן לכסינות לאותה אלכסונית, ומטריצות שדומות מעל המרוכבים דומות גם מעל השדה הזה.");
    return done("הפולינומים האופייניים שווים, אבל הערכים העצמיים לא נכתבים במדויק והכלי לא הכריע.");
  }
  const G = s.F;
  const [p, q] = [jordanParts(s), jordanParts(t)];
  steps.push({ text: "אותו פולינום אופייני זה עוד לא מספיק. משווים את הריבוי הגיאומטרי של כל ערך עצמי:" }, { latex: `\\begin{array}{c|c|c|c} \\lambda & \\text{ריבוי אלגברי} & \\dim V_\\lambda(A) & \\dim V_\\lambda(B) \\\\ \\hline ${s.values.map((v, i) => `${G.tex(v.x)} & ${v.times} & ${v.space.length} & ${t.values[i].space.length}`).join(" \\\\ ")} \\end{array}` });
  const odd = s.values.findIndex((v, i) => v.space.length !== t.values[i].space.length);
  if (odd >= 0) return done(`לא דומות: ל-$\\lambda = ${G.tex(s.values[odd].x)}$ הריבוי הגיאומטרי שונה${diagonalizable(s) !== diagonalizable(t) ? `, ורק $${diagonalizable(s) ? "A" : "B"}$ לכסינה` : ""}.`, true);
  const blocks = (list: typeof p) => JSON.stringify(list.map((x) => x.blocks));
  const J = jordanMatrix(G, p);
  if (blocks(p) !== blocks(q)) {
    steps.push({ latex: `J_A = ${matrixTex(G, J)},\\quad J_B = ${matrixTex(G, jordanMatrix(G, q))}`, why: "הריבויים שווים, ולכן משווים את צורות ז'ורדן" });
    return done("לא דומות: צורות ז'ורדן שונות.", true);
  }
  const [PA, PB] = [p, q].map((x) => transpose(x.flatMap((y) => y.chains.flat())));
  const P = tidyMatrix(G, multiply(G, PA, inverseOf(G, PB)));
  const plain = diagonalizable(s);
  steps.push(
    { latex: `P_A = ${matrixTex(G, PA)},\\quad P_B = ${matrixTex(G, PB)},\\quad ${plain ? "D" : "J"} = ${matrixTex(G, J)}`, why: plain ? "שתיהן לכסינות לאותה אלכסונית: $A = P_ADP_A^{-1}$ ו-$B = P_BDP_B^{-1}$. העמודות הן הווקטורים העצמיים" : "לשתיהן אותה צורת ז'ורדן: $A = P_AJP_A^{-1}$ ו-$B = P_BJP_B^{-1}$" },
    { latex: `P = P_AP_B^{-1}\\ \\longrightarrow\\ ${matrixTex(G, P)}`, why: `מבודדים את $${plain ? "D" : "J"}$ משני הביטויים ומשווים. כפל של $P$ במספר לא משנה כלום, ולכן אפשר להיפטר משברים` },
  );
  const good = !G.isZero(determinant(G, P)) && equal(G, multiply(G, s.A, P), multiply(G, P, t.A));
  return done(plain ? "דומות: שתיהן לכסינות עם אותם ערכים עצמיים ואותם ריבויים." : "דומות: יש להן אותה צורת ז'ורדן.", good, [{ id: "P", title: "המטריצה P", question: "מצא $P$ הפיכה כך ש-$B = P^{-1}AP$.", answer: `$$P = ${matrixTex(G, P)}$$`, verified: good }]);
}
function tidyMatrix(F: F_, M: Matrix<El>): El[][] {
  const flat = tidy(F, M.flat());
  return M.map((row, i) => row.map((_, j) => flat[i * M.length + j]));
}

// ---------- Aⁿv with a basis of eigenvectors ----------

export function onVector(F: F_, A: Matrix<El>, v: V, exponent: number | null): Worked {
  if (v.length !== A.length) throw new Error(`לווקטור צריכים להיות ${A.length} רכיבים`);
  const s = need(spectrum(F, A));
  const G = s.F;
  const u = G === F ? v : v.map((x) => ({ a: x, b: Q.zero }));
  const basis = s.values.flatMap((e) => e.space.map((w) => ({ x: e.x, w })));
  const found = solve(G, transpose(basis.map((b) => b.w)), u);
  if (!found.point) throw new Error("הווקטור לא צירוף של וקטורים עצמיים, כי A לא לכסינה. אפשר להשתמש בצורת ז'ורדן");
  const c = found.point;
  const write = (w: readonly El[]) => vectorTex(G, w);
  const steps: Step[] = [
    ...valueSteps(F, A, s), ...spaceSteps(s),
    { latex: basis.map((b, i) => `v_{${i + 1}} = ${write(b.w)}\\ (\\lambda = ${G.tex(b.x)})`).join(",\\quad "), why: "הווקטורים העצמיים" },
    { latex: `v = ${write(u)} = ${combination(G, c, basis.map((_, i) => `v_{${i + 1}}`))}`, why: "כותבים את $v$ כצירוף של הווקטורים העצמיים (פותרים מערכת משוואות)" },
  ];
  const used = c.flatMap((k, i) => (G.isZero(k) ? [] : [{ k, ...basis[i] }]));
  const base = (x: El) => { const t = G.tex(x); return compound(t) || /[-\\]/.test(t) ? `\\left(${t}\\right)` : t; };
  const term = (x: El, n: string) => (G.isZero(x) ? "0" : same(G, x, G.one) ? "" : `${base(x)}^{${n}}`);
  const live = used.filter((o) => !G.isZero(o.x));
  const formula = (n: string) => live.map(({ k, x, w }, i) => { const [a, b] = [G.tex(k), term(x, n)]; const front = a === "1" ? b : a === "-1" ? `-${b}` : `${compound(a) ? `\\left(${a}\\right)` : a}${b ? `\\cdot ${b}` : ""}`; return `${i && !front.startsWith("-") ? "+" : ""}${front}${columnTex(G, w)}`; }).join("") || "0";
  steps.push({ latex: `A^nv = ${formula("n")}`, why: `$A^nv_i = \\lambda_i^nv_i$, ולכן במקום לכפול במטריצה מעלים בחזקה מספרים${live.length < used.length ? ". הגורם עם $\\lambda=0$ נעלם כבר ב-$n=1$" : ""}` });
  const check = (n: number) => { const pw = (x: El) => Array.from({ length: n }).reduce<El>((q) => G.mul(q, x), G.one); return equal(G, [apply(G, power(G, s.A, n), u)], [live.reduce<V>((q, { k, x, w }) => q.map((y, i) => G.add(y, G.mul(G.mul(k, pw(x)), w[i]))), u.map(() => G.zero))]); };
  const answers: Answer[] = [{ id: "formula", title: "נוסחה ל-Aⁿv", question: `מצא נוסחה ל-$A^nv$, כאשר $v = ${write(u)}$.`, answer: `$$A^nv = ${formula("n")}$$`, verified: check(1) && check(4) }];
  if (exponent !== null) {
    const w = apply(G, power(G, s.A, exponent), u);
    steps.push({ latex: `A^{${exponent}}v = ${formula(String(exponent))} = ${columnTex(G, w)}` });
    answers.push({ id: "value", title: `הערך עבור n = ${exponent}`, question: `חשב את $A^{${exponent}}v$.`, answer: `$$A^{${exponent}}v = ${columnTex(G, w)}$$`, verified: check(exponent) });
  }
  const size = (x: El) => Math.abs(numberOf(G, x));
  if (F === (Q as F_) && live.length && live.every((o) => Number.isFinite(size(o.x)))) {
    const most = Math.max(...live.map((o) => size(o.x)));
    const top = live.filter((o) => size(o.x) > most - 1e-9);
    const text = most < 1 - 1e-9 ? "כל הערכים העצמיים שמופיעים קטנים מ-$1$ בערכם המוחלט, ולכן $A^nv\\to 0$." : top.length === 1 || top.every((o) => same(G, o.x, top[0].x)) ? `הערך העצמי הגדול בערכו המוחלט מבין אלה שמופיעים הוא $${G.tex(top[0].x)}$, ולכן הכיוון של $A^nv$ מתקרב לכיוון של $${write(tidy(G, top.reduce<V>((q, { k, w }) => q.map((y, i) => G.add(y, G.mul(k, w[i]))), u.map(() => G.zero))))}$${most < 1 + 1e-9 && !G.tex(top[0].x).startsWith("-") ? ", והווקטור עצמו מתכנס" : ""}.` : "יש שני ערכים עצמיים עם אותו ערך מוחלט, ולכן הכיוון לא מתכנס.";
    answers.push({ id: "limit", title: "מה קורה כאשר n גדל?", question: "מה קורה ל-$A^nv$ כאשר $n\\to\\infty$?", answer: text });
  }
  return { steps, answers };
}
/** The number itself, for comparing. NaN when it isn't real. */
export function numberOf(F: F_, x: El): number {
  if (typeof x?.n === "bigint") return toNumber(x);
  if (x?.a) { const d = toNumber((F.mul({ a: Q.zero, b: Q.one }, { a: Q.zero, b: Q.one }) as { a: Rat }).a); return x.b.n && d < 0 ? NaN : toNumber(x.a) + toNumber(x.b) * Math.sqrt(Math.abs(d)); }
  return NaN;
}

// ---------- from the trace and the determinant ----------

export function fromTrace(known: Rat | null, trace: Rat, det: Rat): Worked {
  const n = known ? 3 : 2;
  const [a, b] = known ? ["\\lambda_2", "\\lambda_3"] : ["\\lambda_1", "\\lambda_2"];
  const T = known ? sub(Q, trace, known) : trace;
  const steps: Step[] = [{ latex: `${known ? "\\lambda_1+" : ""}${a}+${b} = \\operatorname{tr}A = ${Q.tex(trace)},\\qquad ${known ? "\\lambda_1" : ""}${a}${b} = \\det A = ${Q.tex(det)}`, why: "סכום הערכים העצמיים הוא העקבה, והמכפלה שלהם היא הדטרמיננטה" }];
  if (known && !known.n) throw new Error(det.n ? "אם 0 הוא ערך עצמי, הדטרמיננטה צריכה להיות 0" : "כשאחד הערכים העצמיים הוא 0 הדטרמיננטה תמיד 0, ולכן אין מספיק נתונים");
  const D = known ? div(Q, det, known) : det;
  if (known) steps.push({ latex: `${a}+${b} = ${Q.tex(trace)}-${wrap(Q.tex(known))} = ${Q.tex(T)},\\qquad ${a}${b} = ${Q.tex(D)}`, why: `מציבים $\\lambda_1 = ${Q.tex(known)}$` });
  const q: Poly<Rat> = [D, Q.neg(T), Q.one];
  const { d, k } = discriminant(q);
  const F: F_ = d === 1n || d === 0n ? Q : surds(d);
  const [h, g] = [div(Q, T, rat(2n)), div(Q, k, rat(2n))];
  const values: El[] = d === 0n ? [h, h] : d === 1n ? [Q.add(h, g), sub(Q, h, g)] : [{ a: h, b: g }, { a: h, b: Q.neg(g) }];
  const texts = values.map((x) => F.tex(x));
  steps.push({ latex: `${fractions(Q, "\\lambda").tex({ n: q, d: [Q.one] })} = 0\\ \\Rightarrow\\ ${texts[0] === texts[1] ? `${a} = ${b} = ${texts[0]}` : `${a} = ${texts[0]},\\quad ${b} = ${texts[1]}`}`, why: "שני מספרים לפי הסכום והמכפלה שלהם הם השורשים של $\\lambda^2-S\\lambda+P=0$" });
  const verified = same(F, F.add(values[0], values[1]), F === (Q as F_) ? T : { a: T, b: Q.zero }) && same(F, F.mul(values[0], values[1]), F === (Q as F_) ? D : { a: D, b: Q.zero });
  const all = [...(known ? [Q.tex(known)] : []), ...texts];
  const distinct = new Set(all).size === n;
  const full: Poly<Rat> = known ? polyMul(Q, q, [known, rat(-1n)]) : q;
  return {
    steps,
    answers: [
      { id: "values", title: "הערכים העצמיים", question: `${known ? `אחד הערכים העצמיים של מטריצה $3\\times3$ הוא $${Q.tex(known)}$. ` : "נתונה מטריצה $2\\times2$. "}ידוע ש-$\\operatorname{tr}A = ${Q.tex(trace)}$ ו-$\\det A = ${Q.tex(det)}$. מצא את ${known ? "שאר " : ""}הערכים העצמיים.`, answer: `$${all.join(",\\ ")}$`, verified },
      { id: "poly", title: "הפולינום האופייני", question: "רשום את הפולינום האופייני של $A$.", answer: `$p_A(\\lambda) = ${fractions(Q, "\\lambda").tex({ n: full, d: [Q.one] })}$` },
      { id: "diagonal", title: "האם A לכסינה?", question: "האם אפשר לקבוע ש-$A$ לכסינה?", answer: distinct ? (d < 0n ? "כן מעל $\\mathbb{C}$, כי כל הערכים העצמיים שונים. מעל $\\mathbb{R}$ היא לא לכסינה." : "כן, כי כל הערכים העצמיים שונים.") : "אי אפשר לדעת: יש ערך עצמי עם ריבוי אלגברי גדול מ-$1$, והתשובה תלויה בריבוי הגיאומטרי שלו." },
    ],
  };
}

// ---------- the power method ----------

/** Repeated multiplication, with the numbers that a student writes in a table. */
export function powerMethod(A: Matrix<Rat>, start: readonly Rat[], count: number): Worked {
  const n = A.length;
  if (start.length !== n) throw new Error(`לווקטור ההתחלה צריכים להיות ${n} רכיבים`);
  if (start.every((x) => !x.n)) throw new Error("וקטור ההתחלה לא יכול להיות וקטור האפס");
  const M = A.map((row) => row.map(toNumber));
  const mul = (v: number[]) => M.map((row) => row.reduce((s, x, j) => s + x * v[j], 0));
  const shown = (x: number) => String(Number(x.toFixed(4)) || 0);
  const vec = (v: readonly number[]) => `\\left(${v.map(shown).join(", ")}\\right)`;
  let v = start.map(toNumber);
  const rows: { v: number[]; w: number[]; m: number; k: number }[] = [];
  for (let i = 0; i < count; i++) {
    const w = mul(v);
    const m = w.reduce((a, b) => (Math.abs(b) > Math.abs(a) + 1e-12 ? b : a), 0);
    const k = w.reduce((s, x, j) => s + x * v[j], 0) / v.reduce((s, x) => s + x * x, 0);
    rows.push({ v, w, m, k });
    if (Math.abs(m) < 1e-12) break;
    v = w.map((x) => x / m);
  }
  const s = spectrum(Q, A);
  const exact = s.values.map((x) => ({ x: numberOf(s.F, x.x), tex: s.F.tex(x.x), space: x.space }));
  const real = [...exact.map((e) => e.x), ...s.approximate].filter(Number.isFinite).sort((a, b) => Math.abs(b) - Math.abs(a));
  const complete = s.split || s.approximate.length ? real.length === s.values.length + s.approximate.length && s.values.reduce((t, x) => t + x.times, 0) + s.approximate.length === n : false;
  const top = real[0];
  const apart = complete && (real.length === 1 || Math.abs(real[1]) < Math.abs(top) - 1e-9);
  const last = rows[rows.length - 1];
  const table = `\\begin{array}{c|c|c|c} k & v_k & Av_k & \\frac{v_k\\cdot Av_k}{v_k\\cdot v_k} \\\\[6pt] \\hline ${rows.map((x, i) => `${i} & ${vec(x.v)} & ${vec(x.w)} & ${shown(x.k)}`).join(" \\\\ ")} \\end{array}`;
  const steps: Step[] = [
    { text: "שיטת החזקות: כופלים שוב ושוב ב-$A$. בפירוק לווקטורים עצמיים $A^kv = c_1\\lambda_1^kv_1+c_2\\lambda_2^kv_2+\\dots$, והמחובר עם הערך העצמי הגדול בערכו המוחלט משתלט על השאר." },
    { latex: `Av_0 = ${matrixTex(Q, A)}${columnTex(Q, start)} = ${columnTex(Q, multiply(Q, A, start.map((x) => [x])).map((x) => x[0]))}`, why: "הצעד הראשון" },
    { latex: `v_1 = \\frac{1}{${shown(rows[0].m)}}Av_0 = ${vec(rows[0].w.map((x) => x / (rows[0].m || 1)))}`, why: "מחלקים ברכיב הגדול ביותר, כדי שהמספרים לא יתפוצצו" },
    { latex: table, why: "ממשיכים. בעמודה האחרונה: מנת ריילי, שהיא הקירוב לערך העצמי" },
  ];
  const text = apart
    ? `הערך העצמי הגדול בערכו המוחלט הוא $${exact.find((e) => Math.abs(e.x - top) < 1e-9)?.tex ?? `\\approx ${shown(top)}`}$${real.length > 1 ? `. בכל צעד השגיאה בכיוון קטנה בערך פי $\\left|\\frac{\\lambda_2}{\\lambda_1}\\right| \\approx ${shown(Math.abs(real[1] / top))}$` : ""}.`
    : "אין ערך עצמי ממשי אחד שגדול מכל השאר בערכו המוחלט, ולכן השיטה לא חייבת להתכנס.";
  steps.push({ text });
  const reached = apart && Math.abs(last.k - top) < 0.02 * Math.max(1, Math.abs(top));
  if (apart && !reached) steps.push({ text: "אחרי מספר הצעדים הזה הקירוב עוד רחוק. אפשר להוסיף צעדים או לבחור וקטור התחלה אחר: ייתכן שהוא מאונך לכיוון הדומיננטי או קרוב לווקטור עצמי אחר." });
  return { steps, answers: [
    { id: "value", title: "הקירוב לערך העצמי", question: `מצא בקירוב את הערך העצמי הדומיננטי של $A$ ב-${rows.length} צעדים, מ-$v_0 = ${vectorTex(Q, start)}$.`, answer: `$\\lambda \\approx ${shown(last.k)}$ עם הכיוון $${vec(last.v)}$.`, verified: reached || undefined },
    { id: "exact", title: "השוואה לערך המדויק", question: "מהו הערך העצמי הדומיננטי המדויק?", answer: text },
  ] };
}
