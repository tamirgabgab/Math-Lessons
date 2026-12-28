import type { Answer } from "../draw/answers";
import { independent, reductionSteps, tidy, type Step, type Worked, type Write } from "./answers";
import type { El } from "./cases";
import { div, joinTerms, Q, times1, type Field, type Rat } from "./field";
import { dot, equal, kernelOf, matrixTex, multiply, reduceAll, spanTex, transpose, VARIABLES, type Matrix } from "./matrix";
import { brackets, gramSchmidt, orthogonal, rootTex, signed, type Inner } from "./orthogonal";

/** The orthogonal complement of a subspace, and the two parts of a vector: in the subspace and across it. */

type V = El[];
const F = Q as Field<El>;
const ZERO = (v: readonly El[]) => v.every(F.isZero);
/** x + y − z = 0 */
export const equationTex = (row: V, names: readonly string[]) => `${joinTerms(names.flatMap((x, i) => (F.isZero(row[i]) ? [] : [times1(F.tex(row[i]), x)])))} = 0`;
const add = (a: V, b: V, k: El = F.one): V => a.map((x, i) => F.add(x, F.mul(k, b[i])));

export interface Setup {
  /** What was given: vectors that span U, or the coefficients of equations that hold in it. */
  given: { vectors: V[] } | { equations: V[]; names: readonly string[] };
  v: V;
  inner: Inner;
  write: Write;
  /** Coefficients are the vector itself, with the usual product. false for polynomials. */
  plain: boolean;
}

export function complementAnswers({ given, v, inner, write, plain }: Setup): Worked {
  const n = v.length;
  const units = v.map((_, i) => v.map((_, j) => (i === j ? F.one : F.zero)));
  const steps: Step[] = [];
  const reduce = (M: Matrix<El>): V[] => {
    steps.push({ latex: matrixTex(F, M) }, ...reductionSteps(F, reduceAll(F, M, "canonical"), []));
    return kernelOf(F, M).map((x) => tidy(F, x));
  };
  let U: V[];
  let across: V[];
  if ("equations" in given) {
    steps.push({ text: `כל וקטור ב-$U$ מקיים את המשוואות. רושמים את המקדמים של $${given.names.join(", ")}$ ופותרים את המערכת ההומוגנית:` });
    U = reduce(given.equations);
    steps.push({ latex: `U = ${spanTex(U, write)}`, why: U.length ? "וקטור אחד לכל משתנה חופשי" : "אין משתנים חופשיים, ולכן רק וקטור האפס מקיים את המשוואות" });
  } else {
    if (given.vectors.every(ZERO)) throw new Error("כל הווקטורים שפורשים את U הם וקטור האפס");
    U = independent(F, given.vectors);
    if (U.length < given.vectors.length) steps.push({ latex: `U = ${spanTex(U, write)}`, why: "אחד הווקטורים או יותר תלויים בקודמים, ולכן מוותרים עליהם" });
  }
  if (plain && "equations" in given) {
    across = independent(F, given.equations);
    steps.push({ latex: `U^{\\perp} = ${spanTex(across, write)}`, why: "משוואה כמו $x+y-z=0$ אומרת שהמכפלה הסקלרית עם וקטור המקדמים $(1,1,-1)$ היא $0$. לכן וקטורי המקדמים פורשים את $U^{\\perp}$" });
  } else if (!U.length) {
    across = units;
    steps.push({ latex: "U = \\{0\\}\\ \\Rightarrow\\ U^{\\perp} = V", why: "כל וקטור מאונך לווקטור האפס" });
  } else {
    steps.push({ text: `$w$ נמצא ב-$U^{\\perp}$ בדיוק כשהוא מאונך לכל וקטור בבסיס של $U$.${plain ? " זו מערכת הומוגנית, והבסיס של $U$ הוא השורות שלה:" : ` הנעלמים הם המקדמים של $w$, וכל שורה היא המכפלות הפנימיות של $u_i$ עם $1, x, x^2, \\dots$:`}` });
    if (!plain) steps.push({ latex: `\\begin{array}{l} ${U.map((u, i) => `u_{${i + 1}} = ${write(u)}:\\quad ${units.map((e, j) => `\\langle ${j ? (j > 1 ? `x^{${j}}` : "x") : 1},u_{${i + 1}}\\rangle = ${F.tex(inner.of(e, u))}`).join(",\\ ")}`).join(" \\\\ ")} \\end{array}`, why: "המכפלות הפנימיות עם החזקות" });
    across = reduce(plain ? U : U.map((u) => units.map((e) => inner.of(e, u))));
    steps.push({ latex: `U^{\\perp} = ${spanTex(across, write)}` });
  }
  steps.push({ latex: `\\dim U+\\dim U^{\\perp} = ${U.length}+${across.length} = ${n}`, why: "בדיקה: סכום הממדים הוא הממד של כל המרחב" });

  // ---------- the two parts of v ----------

  const other = across.length < U.length; // the smaller of the two needs less work
  const name = other ? "U^{\\perp}" : "U";
  const target = other ? across : U;
  const [near, far] = other ? ["v_{\\perp}", "v_U"] : ["v_U", "v_{\\perp}"];
  let ws = target;
  let part: V = v.map(() => F.zero);
  if (!target.length) steps.push({ latex: `${near} = 0`, why: `$${name} = \\{0\\}$, ולכן כל $v$ הוא החלק השני` });
  else {
    if (other) steps.push({ text: `הממד של $U^{\\perp}$ קטן מהממד של $U$, ולכן קל יותר להטיל את $v$ על $U^{\\perp}$ ולהחסיר.` });
    const letter = other ? "n" : "u";
    if (target.length > 1 && !orthogonal(F, target, inner)) {
      steps.push({ text: `להטלה צריך בסיס **אורתוגונלי** של $${name}$. גרם-שמידט על $${target.map((x, i) => `${letter}_{${i + 1}} = ${write(x)}`).join("$, $")}$:` });
      const g = gramSchmidt(F, target, inner, write, [letter, "w"]);
      ws = g.ws;
      steps.push(...g.steps);
    } else steps.push({ latex: target.map((x, i) => `w_{${i + 1}} = ${write(x)}`).join(",\\quad "), why: target.length > 1 ? `הבסיס של $${name}$ כבר אורתוגונלי` : `הבסיס של $${name}$` });
    const ks = ws.map((w) => ({ top: inner.of(v, w), bottom: inner.of(w, w) }));
    ks.forEach(({ top, bottom }, i) => {
      const w = `w_{${i + 1}}`;
      steps.push({ latex: `\\frac{\\langle v,${w}\\rangle}{\\langle ${w},${w}\\rangle} = \\frac{${inner.show(v, ws[i])}}{${inner.show(ws[i], ws[i])}} = ${ratio(top, bottom)}`, ...(i ? {} : { why: "המקדם של כל וקטור בבסיס האורתוגונלי" }) });
    });
    const shares = ks.map(({ top, bottom }) => div(F, top, bottom));
    part = ws.reduce((s, w, i) => add(s, w, shares[i]), part);
    const sum = shares.flatMap((k, i) => (F.isZero(k) ? [] : [signed(F, k, brackets(write(ws[i])))])).join("").replace(/^\+/, "");
    steps.push({ latex: `${near} = ${ws.map((_, i) => `\\frac{\\langle v,w_{${i + 1}}\\rangle}{\\langle w_{${i + 1}},w_{${i + 1}}\\rangle}w_{${i + 1}}`).join("+")} = ${sum ? `${sum} = ` : ""}${write(part)}`.replace(/ = (\S.*) = \1$/, " = $1"), why: `ההיטל של $v$ על $${name}$` });
  }
  const rest = add(v, part, F.neg(F.one));
  if (target.length) steps.push({ latex: `${far} = v-${near} = ${ZERO(part) ? write(rest) : `${brackets(write(v))}${signed(F, F.neg(F.one), brackets(write(part)))} = ${write(rest)}`}`, why: "מה שנשאר" });
  const [inU, out] = other ? [rest, part] : [part, rest];
  if (U.length) steps.push({ latex: U.map((u, i) => `\\langle v_{\\perp},u_{${i + 1}}\\rangle = ${F.tex(inner.of(out, u))}`).join(",\\quad "), why: `בדיקה: $v_{\\perp}$ מאונך לכל וקטור בבסיס של $U$${"equations" in given || other ? `, $${U.map((u, i) => `u_{${i + 1}} = ${write(u)}`).join("$, $")}$` : ""}` });
  const square = inner.of(out, out) as Rat;
  steps.push({ latex: `\\left\\|v_{\\perp}\\right\\| = \\sqrt{${ZERO(out) ? 0 : inner.show(out, out)}} = ${square.n ? rootTex(square) : 0}`, why: "המרחק של $v$ מ-$U$ הוא האורך של החלק המאונך" });

  // ---------- answers ----------

  const verified = U.every((u) => F.isZero(inner.of(out, u))) && across.every((w) => F.isZero(inner.of(inU, w)) && U.every((u) => F.isZero(inner.of(u, w)))) && U.length + across.length === n && equal(F, [add(inU, out)], [v]);
  const answers: Answer[] = [
    { id: "basis", title: "בסיס למשלים המאונך", question: "מצא בסיס ל-$U^{\\perp}$.", answer: `$U^{\\perp} = ${spanTex(across, write)}$, והממד הוא $${across.length}$.`, verified },
    { id: "projection", title: "ההיטל על U", question: `מצא את ההיטל של $v = ${write(v)}$ על $U$.`, answer: `$v_U = ${write(inU)}$${ZERO(out) ? "\n$v$ עצמו נמצא ב-$U$, ולכן ההיטל הוא $v$." : ""}`, verified },
    { id: "parts", title: "הפירוק לשני חלקים", question: `כתוב את $v = ${write(v)}$ כסכום של וקטור ב-$U$ ווקטור ב-$U^{\\perp}$.`, answer: `$${write(v)} = \\underbrace{${write(inU)}}_{\\in\\ U}+\\underbrace{${write(out)}}_{\\in\\ U^{\\perp}}$`, verified },
    { id: "distance", title: "המרחק מ-U", question: `מה המרחק של $v = ${write(v)}$ מ-$U$?`, answer: `$\\left\\|v_{\\perp}\\right\\| = ${square.n ? rootTex(square) : 0}$`, verified },
  ];
  if (!("equations" in given) && plain && across.length) answers.push({ id: "equations", title: "משוואות ל-U", question: "כתוב את $U$ כמרחב הפתרונות של מערכת משוואות.", answer: `$U$ הוא כל הווקטורים שמאונכים לבסיס של $U^{\\perp}$:\n$${across.map((w) => equationTex(w, VARIABLES(n))).join("$\n$")}$`, verified: U.every((u) => across.every((w) => F.isZero(dot(F, u, w)))) });
  if (plain && U.length) {
    const basis = other || !orthogonal(F, ws, inner) ? (orthogonal(F, U, inner) ? U : gramSchmidt(F, U, inner, write).ws) : ws;
    const P = units.map((e) => basis.reduce<V>((s, w) => add(s, w, div(F, inner.of(e, w), inner.of(w, w))), units[0].map(() => F.zero)));
    answers.push({ id: "matrix", title: "מטריצת ההטלה", question: "מצא את המטריצה $P$ שמטילה כל וקטור על $U$.", answer: `$$P = ${matrixTex(F, P)}$$\nהעמודות הן ההיטלים של וקטורי הבסיס הסטנדרטי, ומתקיים $P^2 = P$ ו-$P^T = P$.`, verified: equal(F, multiply(F, P, P), P) && equal(F, P, transpose(P)) && equal(F, multiply(F, P, v.map((x) => [x])), inU.map((x) => [x])) });
  }
  return { steps, answers };
}
/** 6/4 = 3/2, but 6/1 is only 6. */
function ratio(top: El, bottom: El): string {
  const [a, b, c] = [F.tex(top), F.tex(bottom), F.tex(div(F, top, bottom))];
  const raw = `\\frac{${a}}{${b}}`;
  return raw === c || b === "1" ? c : `${raw} = ${c}`;
}
