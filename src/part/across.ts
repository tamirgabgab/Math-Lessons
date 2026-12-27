import { operateBy, type Outcome } from "../both/operate";
import { sameValue } from "../both/tidy";
import { scaled, termsOf } from "../analysis/poly";
import { bin, type Expr } from "../investigate/expr";
import { readParts, rowAt, withoutColors, write, type Range, type Row } from "../math/parts";
import { namesOf } from "../steps/formula";
import { edge, solid, stop, valueOf } from "./work";

/** A term or a factor goes to the other side of the equation. Pure. */

/** The side that a place is in. */
const sideOf = (root: Row, at: number): Range => {
  let [from, to] = [at, at];
  while (from > 0 && !edge(root[from - 1])) from--;
  while (to < root.length && !edge(root[to])) to++;
  return { path: [], from, to };
};
const namesIn = (row: Row): string[] => row.flatMap((p) => (p.kids.length ? p.kids.flatMap(namesIn) : [p.pieces[0].trim()]));
/** Where the equation itself ends, and what is known about it begins: 2x = 6, x ≠ 1. */
const endOf = (root: Row) => (root.findIndex((p) => p.kind === "comma") + 1 || root.length + 1) - 1;
const isWhole = (row: Row, from: number, to: number) => !row.slice(0, from).some(solid) && !row.slice(to).some(solid);

export interface Moving {
  range: Range;
  how: "add" | "times" | "over";
  by: Expr;
  /** What stays of the side that a factor left. */
  rest?: Expr;
}

/** What moves when this part is taken: a whole term changes its sign, and a factor of the whole side becomes a denominator. null: it can't move. */
export function movingOf(latex: string, range: Range): Moving | null {
  const root = readParts(withoutColors(latex));
  const end = endOf(root);
  if (!root.slice(0, end).some((p) => p.kind === "relation")) return null;
  const at = range.path[0] ?? range.from;
  if (at >= end || edge(root[at])) return null;
  const side = sideOf(root, at);
  let { from } = range;
  if (!range.path.length) {
    let before = from - 1;
    while (before >= side.from && !solid(root[before])) before--;
    const signed = root[from].kind === "sign";
    if (!signed && root[before]?.kind === "sign" && before >= side.from) from = before;
    if (stop(root[range.to]) && (root[from].kind === "sign" || from === side.from || isWhole(root.slice(0, side.to), from, side.to))) {
      const e = valueOf(root, { path: [], from, to: range.to });
      // the 3 of −(3) is a term, and the x of 2x isn't
      if (e && (signed || root[from].kind === "sign" || from === side.from)) return { range: { path: [], from, to: range.to }, how: "add", by: scaled(-1, e) };
    }
    from = range.from;
  }
  // from here on it's a factor, of a side that is one product or one fraction
  const [whole, by] = [valueOf(root, side), valueOf(root, range)];
  const own = root.slice(side.from, side.to);
  if (!whole || !by || own.some((p, i) => p.kind === "sign" && own.slice(0, i).some(solid))) return null;
  const inside = rowAt(root, range.path);
  let rest: Expr | null;
  let how: "times" | "over" = "over";
  if (!range.path.length) {
    const others = [...inside.slice(side.from, from), ...inside.slice(range.to, side.to)];
    rest = valueOf(others, { path: [], from: 0, to: others.length });
  } else {
    const [part, kid] = range.path;
    if (range.path.length > 2 || !/^\\[dtc]?frac/.test(root[part].pieces[0])) return null;
    if (!isWhole(inside, from, range.to) && inside.some((p) => p.kind === "sign")) return null;
    if (kid === 1) how = "times";
    rest = bin(how === "times" ? "*" : "/", whole, by);
  }
  // f(x) isn't f times x
  if (!rest || (!range.path.length && !sameValue(bin("*", rest, by), whole))) return null;
  return { range, how, by, rest };
}

/** What a hand takes when it starts on this place: the marked part, or the factor of a side that is one product, or the whole term. */
export function takenAt(latex: string, target: readonly number[], marked: Range | null, ladder: readonly Range[]): Moving | null {
  const holds = marked && marked.path.every((x, i) => target[i] === x) && target[marked.path.length] >= marked.from && target[marked.path.length] < marked.to;
  if (holds) return movingOf(latex, marked);
  const root = readParts(withoutColors(latex));
  const own = { path: target.slice(0, -1), from: target[target.length - 1], to: target[target.length - 1] + 1 };
  // a hand on a sign takes the term after it
  const row = rowAt(root, own.path);
  if (row[own.from].kind === "sign") while (own.to < row.length && !stop(row[own.to])) own.to++;
  const side = sideOf(root, target[0]);
  const others = new Set(root.flatMap((p, i) => (i < side.from || i >= side.to ? namesIn([p]) : [])));
  for (const range of [own, ...ladder]) {
    const moving = movingOf(latex, range);
    // the x of 7x − 5 = 2x: dividing by it doesn't help, so the whole 2x goes
    if (moving && !(moving.how === "over" && !namesOf(moving.rest!).length && namesOf(moving.by).some((n) => others.has(n)))) return moving;
  }
  return null;
}

/** The line after the move, already calculated: 2x + 3 = 7 is 2x = 4. What is written after a comma stays. */
export function moved(latex: string, { how, by }: Moving): Outcome {
  const root = readParts(withoutColors(latex));
  const [line, known] = [write(root.slice(0, endOf(root))), write(root.slice(endOf(root)))];
  const out = (how === "add" ? termsOf(by) : [by]).reduce<Outcome>((o, x) => operateBy(o.next, { kind: how, by: x }), { mark: "", next: line, notes: [] });
  return out.next.endsWith(known) ? out : { ...out, next: out.next + known };
}

/** Is there a relation sign between two places? */
export const crosses = (latex: string, [a]: readonly number[], [b]: readonly number[]): boolean =>
  readParts(withoutColors(latex)).slice(Math.min(a, b) + 1, Math.max(a, b)).some((p) => p.kind === "relation");
