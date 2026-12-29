import type { Answer } from "../draw/answers";
import { fieldTex, independent, reductionSteps, tidy, type Step, type Worked, type Write } from "./answers";
import type { El } from "./cases";
import { combination, joinTerms, type Field } from "./field";
import type { Space } from "./input";
import { beside, equal, gridTex, identity, isZeroRow, kernelOf, matrixTex, multiply, rankOf, reduceAll, rref, spanTex, transpose, VARIABLES, type Matrix } from "./matrix";

/**
 * A linear map from what it does to some vectors: does it exist, is it the only one, and what is it.
 * A vector v and its image T(v) are one row, [v | T(v)]: T is linear, so row operations keep every row true.
 */

type F_ = Field<El>;
type V = El[];
/** A space, how its vectors are written, and how many columns its matrices have. */
export interface Side {
  space: Space;
  dim: number;
  columns: number;
  write: Write;
}

/** A vector whose coordinates are texts: (x+y, 2z), (a+b)x² or a matrix. */
function shaped({ space, columns }: Side, parts: readonly string[]): string {
  if (space === "tuple") return `\\left(${parts.join(",\\ ")}\\right)`;
  if (space === "matrix") return gridTex(Array.from({ length: parts.length / columns }, (_, i) => parts.slice(i * columns, (i + 1) * columns)));
  const terms = parts.flatMap((p, k) => (p === "0" ? [] : [k === 0 ? p : `${/[+-]/.test(p.slice(1)) ? `\\left(${p}\\right)` : p === "1" ? "" : p === "-1" ? "-" : p}x${k > 1 ? `^{${k}}` : ""}`]));
  return joinTerms(terms) || "0";
}
/** The coordinates of a vector. x stays for the polynomials. */
const lettersFor = ({ space, dim }: Side, to: Side, taken: string | null) => (space === "tuple" && (to.space !== "poly" || dim > 4) ? VARIABLES(dim, dim > 4 || VARIABLES(dim).includes(taken ?? "")) : ["a", "b", "c", "d", "m", "n", "p"].filter((x) => x !== taken).slice(0, dim));
const spaceTex = (F: F_, { space, dim, columns }: Side) => (space === "tuple" ? `${fieldTex(F)}^{${dim}}` : space === "poly" ? `${fieldTex(F)}_{${dim - 1}}[x]` : `M_{${dim / columns}\\times ${columns}}\\left(${fieldTex(F)}\\right)`);

/** T(v). A row and a matrix have brackets of their own. */
const image = ({ space }: Side, v: string) => (space === "poly" ? `T\\left(${v}\\right)` : `T${v}`);
const listed = (from: Side, to: Side, vs: readonly V[], ws: readonly V[], between: string) => `$${vs.map((v, i) => `${image(from, from.write(v))} = ${to.write(ws[i])}`).join(`$${between}$`)}$`;

/** What is known of T: [T] is null when there is no such map. `free`: the unit vectors whose image was chosen. */
interface Found { A: Matrix<El> | null; free: number[]; steps: Step[] }

/** From the rows [v | w] to [T], by the standard bases. */
function fromRows(F: F_, vs: readonly V[], ws: readonly V[], from: Side, to: Side): Found {
  const n = from.dim;
  const M = beside(vs, ws);
  const { R, pivots } = rref(F, M);
  const left = pivots.filter((p) => p < n);
  const steps: Step[] = [
    { text: `בכל שורה כותבים את ${from.space === "tuple" ? "$v_i$" : "הקואורדינטות של $v_i$"}, ואחרי הקו את ${to.space === "tuple" ? "$T(v_i)$" : "הקואורדינטות של $T(v_i)$"}. $T$ לינארית, ולכן אחרי כל פעולת שורה עדיין מה שמימין הוא $T$ של מה שמשמאל.` },
    { latex: matrixTex(F, M, [n]) },
    ...reductionSteps(F, reduceAll(F, M, "canonical", n), [n]),
  ];
  if (left.length < pivots.length) {
    steps.push({ text: "יש שורה שבה משמאל אפס ומימין לא. היא אומרת ש-$T(0) \\ne 0$, וזה לא יכול להיות בהעתקה לינארית." });
    return { A: null, free: [], steps };
  }
  const free = Array.from({ length: n }, (_, j) => j).filter((j) => !left.includes(j));
  const images = Array.from({ length: n }, (_, j) => { const i = left.indexOf(j); return i < 0 ? Array(to.dim).fill(F.zero) as V : R[i].slice(n); });
  return { A: transpose(images), free, steps };
}

const applied = (F: F_, A: Matrix<El>, v: V) => multiply(F, A, transpose([v])).flat();
/** T(e₁), T(e₂)… and the formula. */
function formula(F: F_, A: Matrix<El>, from: Side, to: Side, letter: string | null): { steps: Step[]; tex: string } {
  const names = lettersFor(from, to, letter);
  const tex = `${image(from, shaped(from, names))} = ${shaped(to, A.map((row) => combination(F, row, names)))}`;
  return {
    tex,
    steps: [
      { text: `התמונות של הבסיס הסטנדרטי:\n${listed(from, to, identity(F, from.dim), transpose(A), "\n")}` },
      { latex: tex, why: "כל וקטור הוא צירוף של הבסיס, והמקדמים הם הרכיבים שלו" },
    ],
  };
}

/** Bases of the kernel and of the image of [T], as coordinates. */
const spaces = (F: F_, A: Matrix<El>) => ({ ker: kernelOf(F, A).map((v) => tidy(F, v)), im: rref(F, A).pivots.map((c) => A.map((r) => r[c])).map((v) => tidy(F, v)) });

export function mapByConditions(F: F_, vs: readonly V[], ws: readonly V[], from: Side, to: Side, letter: string | null): Worked {
  const { A, free, steps } = fromRows(F, vs, ws, from, to);
  const given = listed(from, to, vs, ws, ", ");
  const map = `$T: ${spaceTex(F, from)} \\to ${spaceTex(F, to)}$`;
  const question = `האם קיימת העתקה לינארית ${map} כך ש-${given}? אם כן, האם היא יחידה?`;
  if (!A) {
    // the relation between the vectors that the images don't keep
    const k = kernelOf(F, transpose(vs)).map((x) => tidy(F, x)).find((x) => !isZeroRow(F, multiply(F, [x], ws).flat()))!;
    const sum = (name: string) => combination(F, k, vs.map((_, i) => `${name}_{${i + 1}}`));
    const images = combination(F, k, vs.map((_, i) => `T(v_{${i + 1}})`));
    const why = `$${sum("v")} = 0$, ולכן צריך להיות $${images} = 0$, אבל $${images} = ${to.write(multiply(F, [k], ws).flat())}$.`;
    return { steps: [...steps, { text: `אותו דבר בלי מטריצה: ${why}` }], answers: [{ id: "exists", title: "האם קיימת העתקה כזאת?", question, answer: `**לא קיימת.** הווקטורים תלויים, והתמונות שלהם לא מקיימות את אותה תלות: ${why}`, verified: isZeroRow(F, multiply(F, [k], vs).flat()) }] };
  }
  const { tex, steps: last } = formula(F, A, from, to, letter);
  const good = equal(F, vs.map((v) => applied(F, A, v)), ws);
  const basis = identity(F, from.dim).filter((_, j) => free.includes(j)).map(from.write);
  const rank = from.dim - free.length;
  const exists = free.length
    ? `**קיימת, אבל היא לא יחידה.** הווקטורים הנתונים פורשים רק תת-מרחב מממד ${rank} מתוך ${from.dim}, ולכן אפשר לבחור איך שרוצים את התמונות של $${basis.join(",\\ ")}$.`
    : `**קיימת, והיא יחידה.** הווקטורים הנתונים פורשים את כל $${spaceTex(F, from)}$, ולכן התמונות שלהם קובעות את $T$.`;
  const { ker, im } = spaces(F, A);
  const one = free.length ? "דוגמה להעתקה כזאת" : "ההעתקה";
  return {
    steps: [
      ...steps,
      { text: free.length ? `אין סתירה. ב${free.length === 1 ? "עמודה" : "עמודות"} ${free.map((j) => j + 1).join(", ")} אין איבר פותח, ולכן משלימים לבסיס עם $${basis.join(",\\ ")}$, ובוחרים ${free.length === 1 ? "לו" : "להם"} תמונה. הכי פשוט 0.` : "אין סתירה, ומשמאל התקבלה מטריצת היחידה. לכן בכל שורה כתובה עכשיו התמונה של וקטור מהבסיס הסטנדרטי." },
      ...last,
    ],
    answers: [
      { id: "exists", title: "האם קיימת העתקה כזאת? האם היא יחידה?", question, answer: exists, verified: good },
      { id: "formula", title: one, question: `מצא ${free.length ? "העתקה לינארית" : "את ההעתקה הלינארית"} ${map} שמקיימת ${given}.`, answer: `$$${tex}$$`, verified: good },
      { id: "matrix", title: "המטריצה לפי הבסיסים הסטנדרטיים", answer: `$$[T] = ${matrixTex(F, A)}$$` },
      { id: "spaces", title: `הגרעין והתמונה${free.length ? " של הדוגמה" : ""}`, question: "מצא בסיס לגרעין ולתמונה של $T$.", answer: `$\\ker T = ${spanTex(ker, from.write)}$\n$\\operatorname{Im} T = ${spanTex(im, to.write)}$\nמשפט הממדים: $${ker.length}+${im.length} = ${from.dim}$.`, verified: ker.every((v) => isZeroRow(F, applied(F, A, v))) && ker.length + im.length === from.dim },
    ],
  };
}

/** In one line, for a value of the parameter. */
export function conditionsCase(F: F_, vs: readonly V[], ws: readonly V[]): string {
  const [rank, both] = [rankOf(F, vs), rankOf(F, beside(vs, ws))];
  return both > rank ? "לא קיימת העתקה כזאת" : rank === vs[0].length ? "קיימת העתקה אחת בדיוק" : "קיימת, אבל לא יחידה";
}

/** The kernel is completed to a basis of the whole space, and what completes it goes to a basis of the image. */
export function mapByKernel(F: F_, kernel: readonly V[], image: readonly V[], from: Side, to: Side, letter: string | null): Worked {
  const [K, I] = [independent(F, kernel), independent(F, image)];
  const n = from.dim;
  const map = `$T: ${spaceTex(F, from)} \\to ${spaceTex(F, to)}$`;
  const question = `מצא העתקה לינארית ${map} כך ש-$\\ker T = ${spanTex(K, from.write)}$ ו-$\\operatorname{Im} T = ${spanTex(I, to.write)}$, או הסבר למה אין כזאת.`;
  const fits = K.length + I.length === n;
  const dims = `$\\dim\\ker T + \\dim\\operatorname{Im} T = ${K.length}+${I.length} ${fits ? "=" : "\\ne"} ${n}$`;
  const start: Step[] = [
    { text: `קודם בסיסים. לגרעין: $${K.map(from.write).join(",\\ ") || "\\varnothing"}$, ולכן הממד הוא ${K.length}. לתמונה: $${I.map(to.write).join(",\\ ") || "\\varnothing"}$, ולכן הממד הוא ${I.length}.` },
    { text: `משפט הממדים: ${dims}${fits ? ", ולכן זה אפשרי." : "."}` },
  ];
  if (!fits) return { steps: start, answers: [{ id: "exists", title: "האם קיימת העתקה כזאת?", question, answer: `**לא קיימת.** לפי משפט הממדים סכום הממדים צריך להיות ${n}, אבל כאן ${K.length}+${I.length} = ${K.length + I.length}.` }] };
  const pivots = K.length ? rref(F, K).pivots : [];
  const extra = identity(F, n).filter((_, j) => !pivots.includes(j));
  const [vs, ws] = [[...K, ...extra], [...K.map(() => Array(to.dim).fill(F.zero) as V), ...I]];
  const { A, steps } = fromRows(F, vs, ws, from, to);
  const { tex, steps: last } = formula(F, A!, from, to, letter);
  const { ker, im } = spaces(F, A!);
  const inside = (list: readonly V[], S: readonly V[]) => list.length === S.length && (!S.length || rankOf(F, [...S, ...list]) === S.length);
  const answers: Answer[] = [
    { id: "formula", title: "העתקה כזאת", question, answer: `$$${tex}$$`, verified: inside(ker, K) && inside(im, I) },
    { id: "matrix", title: "המטריצה לפי הבסיסים הסטנדרטיים", answer: `$$[T] = ${matrixTex(F, A!)}$$` },
    { id: "only", title: "האם היא יחידה?", question: "האם זאת ההעתקה היחידה?", answer: I.length > (F.size === 2 ? 1 : 0) ? "לא. אפשר לשלוח את הווקטורים שהשלימו לבסיס לכל בסיס אחר של $\\operatorname{Im} T$." : I.length ? "כן. מעל $\\mathbb{Z}_2$ יש בתמונה רק וקטור אחד שונה מאפס." : "כן. התמונה היא $\\{0\\}$, ולכן זאת העתקת האפס." },
  ];
  return {
    steps: [
      ...start,
      { text: `${extra.length ? `משלימים את הבסיס של הגרעין לבסיס של כל המרחב, עם $${extra.map(from.write).join(",\\ ")}$. ` : ""}את הגרעין שולחים ל-0, ואת מה שהשלמנו שולחים לבסיס של התמונה:\n${listed(from, to, vs, ws, "\n")}` },
      ...steps,
      ...last,
    ],
    answers,
  };
}
