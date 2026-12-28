import type { Answer } from "../draw/answers";
import { tidy, type Step, type Worked, type Write } from "./answers";
import type { El } from "./cases";
import { compound, div, joinTerms, polyMul, Q, rat, sub, times1, wrap, type Field, type Rat } from "./field";
import { dot, equal, matrixTex, multiply, spanTex, transpose, vectorTex, type Matrix } from "./matrix";
import { diagonalizable, multiplicities, name, spaceSteps, spectrum, valueSteps, works } from "./eigen";

type F_ = Field<El>;
type V = El[];

// ---------- norms ----------

/** √x = (u/v)√m in its simplest form, for a positive x. */
function squareRoot(x: Rat): { k: Rat; m: bigint } {
  let m = x.n * x.d;
  let k = 1n;
  for (let s = 2n; s * s <= m && s < 5000n; s++) while (m % (s * s) === 0n) [m, k] = [m / (s * s), k * s];
  return { k: rat(k, x.d), m };
}
export function rootTex(x: Rat): string {
  if (x.n === 1n) return overRoot(Q.one, rat(x.d));
  const { k, m } = squareRoot(x);
  if (m === 1n) return Q.tex(k);
  const top = times1(String(k.n), `\\sqrt{${m}}`);
  return k.d === 1n ? top : `\\frac{${top}}{${k.d}}`;
}
/** x/√N, with the root left below as it is written by hand: 1/√2 and not √2/2. */
export function overRoot(x: Rat, N: Rat): string {
  if (!x.n) return "0";
  const { k, m } = squareRoot(N);
  const q = div(Q, x, k);
  if (m === 1n) return Q.tex(q);
  const sign = q.n < 0n ? "-" : "";
  const top = q.n < 0n ? -q.n : q.n;
  if (top % m === 0n) {
    const root = times1(String(top / m), `\\sqrt{${m}}`);
    return sign + (q.d === 1n ? root : `\\frac{${root}}{${q.d}}`);
  }
  return `${sign}\\frac{${top}}{${times1(String(q.d), `\\sqrt{${m}}`)}}`;
}
/** The same in any of our real fields. A number such as 5 + √5 stays inside the root. */
const isRational = (F: F_, x: El): Rat | null => (F === (Q as F_) ? x : "a" in x && !x.b.n ? x.a : null);
export const normTex = (F: F_, N: El) => { const r = isRational(F, N); return r ? rootTex(r) : `\\sqrt{${F.tex(N)}}`; };
export function dividedTex(F: F_, x: El, N: El): string {
  const [a, r] = [isRational(F, x), isRational(F, N)];
  if (a && r) return overRoot(a, r);
  if (F.isZero(x)) return "0";
  if (r && squareRoot(r).m === 1n) return F.tex(div(F, x, F === (Q as F_) ? squareRoot(r).k : { a: squareRoot(r).k, b: Q.zero }));
  return `\\frac{${F.tex(x)}}{${normTex(F, N)}}`;
}

// ---------- Gram–Schmidt ----------

export interface Inner {
  of: (u: V, v: V) => El;
  /** How ⟨u,v⟩ is worked out, such as 1·2 + 0·1. "" when there is nothing to show. */
  show: (u: V, v: V) => string;
}
export const standard = (F: F_): Inner => ({
  of: (u, v) => dot(F, u, v),
  show: (u, v) => joinTerms(u.map((x, i) => `${wrap(F.tex(x))}\\cdot ${wrap(F.tex(v[i]))}`)),
});
/** ∫ p·q over an interval. A polynomial is the list of its coefficients, from the constant. */
export function integral(a: Rat, b: Rat, write: Write): Inner {
  const at = (p: readonly Rat[], x: Rat) => p.reduceRight<Rat>((s, c, i) => Q.add(Q.mul(s, x), div(Q, c, rat(BigInt(i + 1)))), Q.zero);
  return {
    of: (u, v) => {
      const p = polyMul(Q, trimmed(u), trimmed(v));
      return sub(Q, Q.mul(at(p, b), b), Q.mul(at(p, a), a));
    },
    show: (u, v) => {
      const [s, t] = [write(u), write(v)];
      const product = s === "1" ? t : t === "1" ? s : `${brackets(s)}${beside(brackets(t))}`;
      return `\\int_{${Q.tex(a)}}^{${Q.tex(b)}} ${brackets(product, product !== s && product !== t)}\\,dx`;
    },
  };
}
/** Coefficients from the constant → 2x² − 1, the highest power first. */
export const polynomialTex: Write = (p) => joinTerms(p.flatMap((c: Rat, k) => (c.n ? [times1(Q.tex(c), k === 0 ? "" : k === 1 ? "x" : `x^{${k}}`)] : [])).reverse());
const trimmed = (p: readonly Rat[]) => p.slice(0, p.reduce((n, c, i) => (c.n ? i + 1 : n), 0));
const negative = (t: string) => (t.startsWith("-") ? `\\left(${t}\\right)` : t);
/** After another factor: 3·2x and 3(−2x), but 3x. */
const beside = (t: string) => negative(t).replace(/^(?=\d|\\frac)/, "\\cdot ");
export const brackets = (t: string, done = false) => (!done && compound(t) ? `\\left(${t}\\right)` : t);

export interface Orthogonal {
  /** The orthogonal vectors, without zeros. */
  ws: V[];
  steps: Step[];
  /** Vectors that depend on the ones before them. */
  dropped: number[];
}
export function gramSchmidt(F: F_, vs: readonly V[], inner: Inner, write: Write, letters: [from: string, to: string] = ["v", "w"]): Orthogonal {
  const [from, to] = letters;
  const v = (i: number) => `${from}_{${i + 1}}`;
  const w = (i: number) => `${to}_{${i + 1}}`;
  const ws: V[] = [];
  const steps: Step[] = [];
  const dropped: number[] = [];
  const ang = (a: string, b: string) => `\\langle ${a},${b}\\rangle`;
  vs.forEach((u, i) => {
    const k = ws.length;
    if (!k && u.some((x) => !F.isZero(x))) {
      ws.push(u);
      return steps.push({ latex: `${w(0)} = ${v(i)} = ${write(u)}`, why: "הווקטור הראשון נשאר כמו שהוא" });
    }
    const parts = ws.map((x) => ({ top: inner.of(u, x), bottom: inner.of(x, x) }));
    if (k) {
      const why = k === 1 ? `כדי שהווקטור הבא יהיה מאונך ל-$${w(0)}$, מורידים מ-$${v(i)}$ את ההיטל שלו על $${w(0)}$` : `כדי שהווקטור הבא יהיה מאונך לכל הקודמים, מורידים מ-$${v(i)}$ את ההיטל שלו על כל אחד מהם`;
      parts.forEach((p, j) => steps.push({ latex: `${ang(v(i), w(j))} = ${inner.show(u, ws[j])} = ${F.tex(p.top)}`, ...(j ? {} : { why }) }));
      const last = ws[k - 1];
      steps.push({ latex: `${ang(w(k - 1), w(k - 1))} = ${inner.show(last, last)} = ${F.tex(parts[k - 1].bottom)}`, why: "המכנה של ההיטל" });
    }
    const raw = u.map((x, r) => parts.reduce<El>((s, p, j) => sub(F, s, F.mul(div(F, p.top, p.bottom), ws[j][r])), x));
    const general = `${v(i)}${ws.map((_, j) => `-\\frac{${ang(v(i), w(j))}}{${ang(w(j), w(j))}}${w(j)}`).join("")}`;
    const numbers = `${brackets(write(u))}${parts.map((p, j) => (F.isZero(p.top) ? "" : signed(F, F.neg(div(F, p.top, p.bottom)), brackets(write(ws[j]))))).join("")}`;
    if (raw.every(F.isZero)) {
      dropped.push(i);
      return steps.push({ latex: `${general} = 0`, why: `הווקטור $${v(i)}$ תלוי בקודמים, ולכן מדלגים עליו` });
    }
    const nice = tidy(F, raw);
    const changed = !raw.every((x, r) => F.isZero(sub(F, x, nice[r])));
    steps.push({ latex: `${w(k)}${changed ? "'" : ""} = ${general} = ${numbers}${numbers === brackets(write(raw)) ? "" : ` = ${write(raw)}`}` });
    if (changed) {
      const r = raw.findIndex((x) => !F.isZero(x));
      steps.push({ latex: `${w(k)} = ${times1(F.tex(div(F, nice[r], raw[r])), `${w(k)}'`)} = ${write(nice)}`, why: "כפל במספר לא משנה את הכיוון, וכך נפטרים משברים או מגורם משותף" });
    }
    ws.push(nice);
  });
  return { ws, steps, dropped };
}
/** −2(1,0) or +½(1,0), as a term that isn't the first. */
export const signed = (F: F_, k: El, t: string) => { const n = F.tex(k); const s = t === "1" ? n : /^-?1$/.test(n) ? times1(n, negative(t)) : n + beside(t); return s.startsWith("-") ? s : `+${s}`; };

export const orthogonal = (F: F_, ws: readonly V[], inner: Inner) => ws.every((a, i) => !F.isZero(inner.of(a, a)) && ws.slice(0, i).every((b) => F.isZero(inner.of(a, b))));

export function gramSchmidtAnswers(vs: readonly V[], inner: Inner, write: Write, integralOf: string | null): Worked {
  const F: F_ = Q;
  if (vs.every((v) => v.every(F.isZero))) throw new Error("כל הווקטורים הם וקטור האפס");
  const { ws, steps, dropped } = gramSchmidt(F, vs, inner, write);
  const norms = ws.map((x) => inner.of(x, x) as Rat);
  const unit = ws.map((x, i) => {
    const k = overRoot(rat(1n), norms[i]);
    return k === "1" ? write(x) : `${k}${brackets(write(x)).replace(/^(?=\d)/, "\\cdot ")}`;
  });
  const given = integralOf ?? "\\langle u,v\\rangle = u_1v_1+\\dots+u_nv_n";
  const e = unit.map((t, i) => `e_{${i + 1}} = ${t}`);
  steps.push(
    { latex: ws.map((_, i) => `\\left\\|w_{${i + 1}}\\right\\| = \\sqrt{${Q.tex(norms[i])}}${rootTex(norms[i]) === `\\sqrt{${Q.tex(norms[i])}}` ? "" : ` = ${rootTex(norms[i])}`}`).join(",\\quad "), why: "רק עכשיו מנרמלים, כדי לא לגרור שורשים. הנורמה היא $\\sqrt{\\langle w,w\\rangle}$" },
    ...e.map((latex): Step => ({ latex })),
  );
  const verified = orthogonal(F, ws, inner);
  const answers: Answer[] = [
    { id: "orthogonal", title: "בסיס אורתוגונלי", question: `הפעל את תהליך גרם-שמידט על $${vs.map(write).join(",\\ ")}$ עם המכפלה הפנימית $${given}$.`, answer: `$${ws.map((x, i) => `w_{${i + 1}} = ${write(x)}`).join("$\n$")}$`, verified },
    { id: "orthonormal", title: "בסיס אורתונורמלי", question: "מצא בסיס אורתונורמלי לפרישה.", answer: `$${e.join("$\n$")}$`, verified },
  ];
  if (dropped.length) answers.push({ id: "dependent", title: "האם הווקטורים היו בלתי תלויים?", question: "האם הווקטורים הנתונים בלתי תלויים לינארית?", answer: `לא: התקבל וקטור האפס עבור $${dropped.map((i) => `v_{${i + 1}}`).join(",\\ ")}$. הממד של הפרישה הוא $${ws.length}$.` });
  return { steps, answers };
}

// ---------- symmetric matrices ----------

export function orthogonalDiagonalization(A: Matrix<El>): Worked {
  const base: F_ = Q;
  if (!equal(base, A, transpose(A))) {
    const text = "$A$ לא סימטרית ($A^T \\ne A$), ולכן אי אפשר ללכסן אותה אורתוגונלית מעל $\\mathbb{R}$.";
    return { steps: [{ text }], answers: [{ id: "possible", title: "האם אפשר ללכסן אורתוגונלית?", question: "האם $A$ לכסינה אורתוגונלית?", answer: text }] };
  }
  const s = spectrum(base, A);
  if (!s.split) throw new Error("המטריצה סימטרית ולכן לכסינה אורתוגונלית, אבל לערכים העצמיים שלה אין כתיבה יפה. אפשר לנסות מספרים אחרים");
  const F = s.F;
  const write = (v: readonly El[]) => vectorTex(F, v);
  const inner = standard(F);
  const steps: Step[] = [{ text: "$A^T = A$, ולכן לפי המשפט הספקטרלי יש בסיס אורתונורמלי של וקטורים עצמיים." }, ...valueSteps(base, A, s), ...spaceSteps(s), { latex: multiplicities(s), why: "במטריצה סימטרית הריבויים תמיד שווים" }];
  if (s.values.length > 1) steps.push({ text: "וקטורים עצמיים של ערכים עצמיים שונים כבר מאונכים זה לזה, ולכן גרם-שמידט נחוץ רק בתוך מרחב עצמי שהממד שלו גדול מ-1." });
  const spaces = s.values.map((v, i) => {
    const l = name(i, s.values.length);
    if (v.space.length === 1) return v.space;
    if (orthogonal(F, v.space, inner)) {
      steps.push({ text: `הבסיס של $V_{${l}}$ כבר אורתוגונלי, ואין מה לתקן.` });
      return v.space;
    }
    const { ws, steps: more } = gramSchmidt(F, v.space, inner, write);
    steps.push({ text: `גרם-שמידט ב-$V_{${l}}$, על הבסיס $v_1 = ${write(v.space[0])}$, $${v.space.slice(1).map((u, k) => `v_{${k + 2}} = ${write(u)}`).join("$, $")}$:` }, ...more, { latex: `V_{${l}} = ${spanTex(ws, write)}` });
    return ws;
  });
  const columns = spaces.flat();
  const norms = columns.map((v) => inner.of(v, v));
  const diagonal = s.values.flatMap((v) => v.space.map(() => v.x));
  const D = diagonal.map((x, i) => diagonal.map((_, j) => (i === j ? x : F.zero)));
  const cells = transpose(columns).map((r) => r.map((x, j) => dividedTex(F, x, norms[j])));
  const Qt = `\\left(\\begin{array}{${"c".repeat(columns.length)}} ${cells.map((r) => r.join(" & ")).join(" \\\\[6pt] ")} \\end{array}\\right)`;
  const Dt = matrixTex(F, D);
  steps.push(
    { latex: columns.map((v, i) => `\\left\\|${write(v)}\\right\\| = ${normTex(F, norms[i])}`).join(",\\quad "), why: "מנרמלים: מחלקים כל וקטור בנורמה שלו" },
    { latex: `Q = ${Qt},\\quad D = ${Dt}`, why: "העמודות של $Q$ אורתונורמליות, ולכן $Q^{-1} = Q^T$ ומתקיים $A = QDQ^T$" },
  );
  const P = transpose(columns);
  const verified = diagonalizable(s) === true && works(s, P, D) && equal(F, multiply(F, transpose(P), P).map((r, i) => r.map((x, j) => (i === j ? F.zero : x))), D.map((r) => r.map(() => F.zero)));
  return {
    steps,
    answers: [
      { id: "values", title: "הערכים העצמיים", question: "מצא את הערכים העצמיים של $A$.", answer: s.values.map((v, i) => `$${name(i, s.values.length)} = ${F.tex(v.x)}$${v.times > 1 ? ` (ריבוי ${v.times})` : ""}`).join(", ") },
      { id: "basis", title: "בסיס אורתונורמלי של וקטורים עצמיים", question: "מצא בסיס אורתונורמלי של $\\mathbb{R}^n$ שמורכב מווקטורים עצמיים של $A$.", answer: `$${columns.map((v, i) => { const N = normTex(F, norms[i]); return N === "1" ? write(v) : `\\frac{1}{${N}}${write(v)}`; }).join("$, $")}$`, verified },
      { id: "qd", title: "Q ו-D", question: "מצא $Q$ אורתוגונלית ו-$D$ אלכסונית כך ש-$A = QDQ^T$.", answer: `$$Q = ${Qt},\\quad D = ${Dt}$$`, verified },
    ],
  };
}
