import { Notes, NoWay } from "../steps/common";
import { sortRoots, type Root } from "../steps/sets";
import { readFun, zerosOf } from "./base";
import { middle, table } from "./study";

/** The sign table of one formula: f'(x)=(x−1)(x+2) with the arrows of f, f''(x) with its concavity, or only the signs. Pure. */

const HEAD = /^\s*([a-zA-Z])\s*(?:('{1,2})|\^\{?\s*((?:\\prime\s*){1,2}|\\doubleprime\s*)\}?)?\s*(?:(?:\\left)?\(\s*([a-zA-Z])\s*(?:\\right)?\))?\s*=(?![\s\S]*(?:[=<>]|\\[lg]eq?(?![a-zA-Z])))/;
const RELATION = /<|>|\\(?:le|ge|leq|geq)(?![a-zA-Z])/;

interface Read { body: string; head: string; of: string; order: 0 | 1 | 2 }
function read(latex: string): Read | null {
  const source = latex.trim().replace(/[.,;]\s*$/, "");
  const m = HEAD.exec(source);
  if (m) {
    const [all, name, marks = "", primes = "", v] = m;
    // x=(…) is an answer, and not a function
    if (!v && name !== "y") return null;
    const order = (marks || primes.replace("\\doubleprime", "''").replace(/\\prime|\s/g, (x) => (x.trim() ? "'" : ""))).length as Read["order"];
    const of = v ? `${name}(${v})` : name;
    return { body: source.slice(all.length), of, order, head: v ? `${name}${"'".repeat(order)}(${v})` : `${name}${"'".repeat(order)}` };
  }
  // (x−1)(x+2)>0: the signs of its left side
  const [left, right, more] = source.split(RELATION);
  if (more !== undefined || /=|\\neq?(?![a-zA-Z])/.test(source) || (right !== undefined && right.trim() !== "0")) return null;
  return { body: left, head: left.trim(), of: "", order: 0 };
}

function funOf({ body, of }: Read) {
  const variable = /\(([a-zA-Z])\)$/.exec(of)?.[1];
  return readFun(variable ? `f(${variable})=${body}` : body);
}

/** The table as LaTeX, so on the board it's one formula. `full: false` leaves the signs to the student. */
export function signsOf(latex: string, full = true): string {
  const given = read(latex);
  if (!given) throw new NoWay("טבלת סימנים עושים מפונקציה, מנגזרת או מאי־שוויון שבצד ימין שלו 0");
  const { head, of, order } = given;
  const fun = funOf(given);
  const { roots, complete } = zerosOf(fun.f, fun, new Notes());
  if (!complete) throw new NoWay("לא הצלחתי למצוא את כל הנקודות שבהן הביטוי מתאפס");
  const points = sortRoots([...roots, ...fun.cuts]);
  const sign = (x: number) => (fun.defined(x) ? Math.sign(fun.value(x)) : NaN);
  const shown = (x: number, words: readonly [string, string]) => { const s = sign(x); return s > 0 ? words[0] : s < 0 ? words[1] : "\\times"; };
  /** The signs on the two sides of a point. */
  const around = (p: Root) => {
    const i = points.indexOf(p);
    return [middle({ lo: points[i - 1] ?? null, hi: p }), middle({ lo: p, hi: points[i + 1] ?? null })].map(sign);
  };
  const of1 = (p: Root) => {
    const [a, b] = around(p);
    if (!fun.defined(p.value) || !(a * b < 0)) return "";
    return order === 2 ? "\\text{פיתול}" : a > 0 ? "\\max" : "\\min";
  };
  const blank = { at: () => "\\phantom{\\max}", on: () => "\\quad\\quad" };
  return table(fun, points, [
    { head, ...(full ? { at: (p: Root) => (fun.defined(p.value) ? "0" : "\\times"), on: (s) => shown(middle(s), ["+", "-"]) } : blank) },
    ...(order ? [{ head: of, ...(full ? { at: of1, on: (s: Parameters<typeof middle>[0]) => shown(middle(s), order === 2 ? ["\\cup", "\\cap"] : ["\\nearrow", "\\searrow"]) } : blank) }] : []),
  ]);
}

/** Whether to offer a table. Only looks at the formula, so points that can't be found are said when it's asked for. */
export const hasSigns = (latex: string): boolean => {
  try {
    const given = read(latex);
    return given !== null && Boolean(funOf(given));
  } catch {
    return false;
  }
};
