import { NoWay, tex } from "../steps/common";
import { numberTex, readLimit, realLimit, sidesOf } from "../epsilon/question";
import { evaluate } from "../investigate/expr";
import { toPlain } from "../word/plain";
import { readXs } from "./values";

/** A table that comes closer to the limit from both sides: x, the value of the function, and the limit itself in the middle. Pure. */

const near = [0.1, 0.01, 0.001];
const short = (x: number) => String(Number(x.toFixed(6)));

/** 1.9, 1.99, 1.999, 2.001, 2.01, 2.1, or 10, 100, 1000, 10000 on the way to infinity. */
export function firstXs(latex: string): string {
  const { q } = readLimit(latex);
  if (!Number.isFinite(q.a)) return [10, 100, 1000, 10000].map((x) => Math.sign(q.a) * x).join(", ");
  const sides = sidesOf(q);
  return [...(sides.includes(-1) ? near.map((h) => q.a - h) : []), ...(sides.includes(1) ? [...near].reverse().map((h) => q.a + h) : [])].map(short).join(", ");
}

/** Seven digits, and a power of ten for what is very large or very small. */
export function digits(v: number): string {
  if (!Number.isFinite(v)) return "—";
  if (!v || (Math.abs(v) < 1e7 && Math.abs(v) >= 1e-4)) return String(Number(v.toPrecision(7)));
  const [m, p] = v.toExponential(3).split("e").map(Number);
  return toPlain(`${Math.abs(m) === 1 ? (m < 0 ? "-" : "") : `${m}\\cdot `}10^{${p}}`);
}

export interface LimitTable {
  xs: string[];
  ys: string[];
  /** The function alone, for the points of the table on a graph. */
  latex: string;
  /** How it looks before it's added, with every value covered or not. */
  look: (covered: boolean) => string;
}
export function limitTable(latex: string, typed: string): LimitTable | null {
  const { q } = readLimit(latex);
  const values = readXs(typed).map((x) => x.value);
  if (!values.length) return null;
  const sides = sidesOf(q);
  const far = !Number.isFinite(q.a);
  const bad = values.find((x) => (far ? Math.sign(x) !== Math.sign(q.a) : x === q.a || !sides.includes(x > q.a ? 1 : -1)));
  if (bad !== undefined) throw new NoWay(far ? `הערך ${short(bad)} לא בדרך ל-${q.a > 0 ? "∞" : "−∞"}` : bad === q.a ? "הנקודה עצמה לא נכנסת לטבלה. רק ערכים שמתקרבים אליה" : `הערך ${short(bad)} לא בצד שממנו מתקרבים`);
  // nearer than this the computer itself is wrong: (1-cos x)/x^2 comes out as 0
  if (values.some((x) => (far ? Math.abs(x) > 1e7 : Math.abs(x - q.a) < 0.99e-5))) throw new NoWay(far ? "ערכים גדולים מ-10,000,000 כבר לא מחושבים כאן בדיוק" : "קרוב מדי: החישוב כבר לא מדויק. אפשר עד מרחק 0.00001 מהנקודה");
  if (q.whole && values.some((x) => !Number.isInteger(x))) throw new NoWay("n הוא מספר טבעי");
  // on both sides the nearest ones are beside the point
  const sorted = [...new Set(values)].sort((x, y) => (far ? Math.abs(x) - Math.abs(y) : x - y));
  const L = realLimit(q);
  const at = far ? sorted.length : sorted.filter((x) => x < q.a).length;
  const goal = toPlain(numberTex(q.a));
  const [left, right] = [far || at > 0, !far && at < sorted.length];
  const middle = <T,>(list: T[], x: T) => (L === null ? list : [...list.slice(0, at), x, ...list.slice(at)]);
  const xs = [q.v, ...middle(sorted.map((x) => digits(x)), `${left ? "→ " : ""}${goal}${right ? " ←" : ""}`)];
  const ys = [q.whole ? toPlain("a_n") : `f(${q.v})`, ...middle(sorted.map((x) => digits(evaluate(q.f, { [q.v]: x }))), L === "none" ? "אין" : L === null ? "" : toPlain(numberTex(L)))];
  const row = (cells: string[]) => cells.map((x) => `\\text{${x}}`).join(" & ");
  return { xs, ys, latex: `f(${q.v})=${tex(q.f)}`, look: (covered) => `\\begin{array}{c|${"c".repeat(xs.length - 1)}}${row(xs)}\\\\ \\hline ${row(covered ? ys.map((y, i) => (i ? "?" : y)) : ys)}\\end{array}` };
}
