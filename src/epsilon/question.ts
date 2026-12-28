import { limitOf } from "../analysis/asymptotic";
import { definedNear } from "../analysis/points";
import { hasVariable } from "../analysis/poly";
import { lettersIn } from "../calc/read";
import { evaluate, num, parseExpr, substitute, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { isSum, NoWay, tex } from "../steps/common";
import { bodyOf, whereOf } from "../steps/limit";
import { readExercise } from "../steps/read";
import { exact } from "../analysis/exact";
import { firstTop, lastEqual } from "../substitute/last";

/** What is asked: does f go to L when the variable goes to a. Pure. */
export interface Question {
  f: Expr;
  v: string;
  /** A number, or ±∞. */
  a: number;
  /** 1: only from the right. */
  side: 1 | -1 | null;
  /** The variable takes only whole values: a sequence. */
  whole: boolean;
  /** What was claimed, or the real limit when nothing was. */
  L: number;
  /** Nothing was claimed, so the limit is a part of the answer. */
  found?: boolean;
}
export type Real = number | "none" | null;

const INFINITE = /^\s*([+-]?)\s*\\infty\s*$/;
export const isFar = (q: Pick<Question, "a">) => !Number.isFinite(q.a);
/** The sides from which the point is approached, inside the domain. */
export const sidesOf = ({ f, v, a, side }: Pick<Question, "f" | "v" | "a" | "side">): (1 | -1)[] =>
  Number.isFinite(a) ? (side ? [side] : ([1, -1] as const).filter((s) => definedNear(f, v, a, s))) : [1];

/** The limit from every side. */
export const limitsOf = (q: Omit<Question, "L">): Real[] => sidesOf(q).map((side) => {
  try { return limitOf(q.f, q.v, { at: q.a, side, whole: q.whole }); } catch { return null; }
});
export function realLimit(q: Omit<Question, "L">): Real {
  const all = limitsOf(q);
  if (!all.length || all.includes(null)) return null;
  const [x, y = x] = all;
  return x === y || (typeof x === "number" && typeof y === "number" && Math.abs(x - y) < 1e-9 * (1 + Math.abs(x))) ? x : "none";
}

export const same = (x: number, y: number) => x === y || Math.abs(x - y) < 1e-9 * (1 + Math.abs(x));
export const numberTex = (x: number) => exact(x).latex;
/** The value of f at the point: 4, and sin 1 when it has no other form. */
export const valueTex = (f: Expr, v: string, a: number, y: number) => (exact(y).exact || !Number.isFinite(a) || !exact(a).exact || !same(evaluate(f, { [v]: a }), y) ? numberTex(y) : tex(substitute(f, v, num(a))));
/** What is written after f in f − L: "-4", "+3" or nothing. */
export function lessTex(f: Expr, v: string, a: number, y: number): string {
  if (Math.abs(y) < 1e-12) return "";
  const written = valueTex(f, v, a, y);
  if (written === numberTex(y)) return `${y < 0 ? "+" : "-"}${numberTex(Math.abs(y))}`;
  return `-${isSum(f) || y < 0 ? `\\left(${written}\\right)` : written}`;
}
/** lim_{x→2} x² = 4 */
export const claimTex = ({ f, v, a, side, L }: Question, not = false) =>
  `\\lim_{${v}\\to ${numberTex(a)}${Number.isFinite(a) && side ? `^{${side > 0 ? "+" : "-"}}` : ""}}${bodyOf(f)}${not ? "\\ne " : "="}${valueTex(f, v, a, L)}`;
/** The same as it was asked, without a limit that we found. */
export const askedTex = (q: Question) => (q.found ? claimTex(q).slice(0, claimTex(q).lastIndexOf("=")) : claimTex(q));

/** Reads a limit, and what is written after it: \lim_{x\to2}x^2=4. Throws a message for the teacher. */
export function readLimit(latex: string): { q: Omit<Question, "L">; right: string } {
  const start = latex.indexOf("\\lim");
  if (start < 0) throw new NoWay("כותבים כאן גבול, למשל $\\lim_{x\\to 2}x^2=4$");
  const text = latex.slice(start).trim();
  // the first limit of the development, and what it's equal to at the end
  const [first, last] = [firstTop(text, /=/), lastEqual(text)];
  const read = readExercise(first < 0 ? text : text.slice(0, first));
  if (read.kind !== "limit") throw new NoWay("צריך גבול אחד, ובצד ימין מספר או אינסוף");
  const { f, v, to } = read;
  const letters = lettersIn(f).concat(typeof to === "number" ? [] : lettersIn(to)).filter((l) => l !== v);
  if (letters.length) throw new NoWay(`יש בגבול אות נוספת (${[...new Set(letters)].join(", ")}). צריך להציב בה מספר`);
  const { n, side } = whereOf(read);
  const q = { f, v, a: n, side, whole: v === "n" && n === Infinity };
  if (Number.isFinite(n) && !sidesOf(q).length) throw new NoWay("הפונקציה לא מוגדרת ליד הנקודה הזאת");
  return { q, right: last < 0 ? "" : text.slice(last + 1).trim() };
}
/** A limit with its claimed value. Without one, or in the middle of a development, the limit is found. */
export function readClaim(latex: string): Question {
  const { q, right } = readLimit(latex);
  return right && !right.includes("\\lim") ? { ...q, L: valueOf(right.split("\\approx")[0]) } : { ...q, L: known(q), found: true };
}

/** 4, 1/2, π or −∞ */
export function valueOf(typed: string): number {
  const far = INFINITE.exec(typed);
  if (far) return far[1] === "-" ? -Infinity : Infinity;
  let value = NaN;
  try {
    const e = parseExpr(latexToGgb(typed).ggb);
    if (!hasVariable(e)) value = evaluate(e, {});
  } catch { /* it isn't a number */ }
  if (!Number.isFinite(value)) throw new NoWay("בצד ימין של הגבול צריך מספר או $\\infty$");
  return value;
}

function known(q: Omit<Question, "L">): number {
  const L = realLimit(q);
  if (typeof L === "number") return L;
  throw new NoWay(L === "none" ? "הגבול הזה לא קיים. כותבים בצד ימין מספר, והכלי מראה למה הוא לא הגבול" : "לא הצלחתי למצוא את הגבול. כותבים אותו בצד ימין, אחרי סימן השווה");
}
