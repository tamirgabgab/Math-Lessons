import { readRelation, type Rel } from "../both/read";
import { lettersIn } from "../calc/read";
import { bin, call, evaluate, num, type Expr } from "../investigate/expr";
import { withoutColors } from "../math/parts";
import { combine, contains, piecesOf, plain, readRows, writeSet, type Piece } from "../numberline/ranges";
import { at, isZero, parts, replacePart, tex } from "../steps/common";
import { rootsOf, tidyConstant } from "../steps/equation";
import { between, sortRoots } from "../steps/sets";
import { NONE_FOUND, readAnswer, type Solution } from "../substitute/solutions";

/** An equation that is solved in cases, and the answers of the cases together. Pure. */

export interface Case {
  /** x≥1. null when the case holds everywhere, like x−2=0 of a product. */
  when: string | null;
  line: string;
}

/** More than this has no room side by side. */
const MOST = 4;
const isAbs = (e: Expr): e is Extract<Expr, { t: "call" }> => e.t === "call" && e.fn === "abs" && lettersIn(e).length > 0;
const minus = (e: Expr): Expr => (e.t === "num" ? num(-e.v) : e.t === "neg" ? e.a : { t: "neg", a: e });
const line = (a: Expr, rel: string, b: Expr): string => `${tex(a)}${rel}${tex(b)}`;
const numberIn = (e: Expr) => (lettersIn(e).length ? null : evaluate(e, {}));

/** x(x−2)²: the things that can be zero, each one once. */
function factors(e: Expr): Expr[] {
  if (!lettersIn(e).length) return [];
  if (e.t === "neg") return factors(e.a);
  if (e.t === "bin" && e.op === "*") return [...factors(e.a), ...factors(e.b)];
  if (e.t === "bin" && e.op === "/" && !lettersIn(e.b).length) return factors(e.a);
  if (e.t === "bin" && e.op === "^" && (numberIn(e.b) ?? 0) > 0) return factors(e.a);
  return [e];
}

/** The two sides of A²=9 and of A²=B², without the squares. */
function rooted(a: Expr, b: Expr): [Expr, Expr] | null {
  const power = (e: Expr) => (e.t === "bin" && e.op === "^" && lettersIn(e.a).length ? { base: e.a, n: numberIn(e.b) ?? 0 } : null);
  const [p, q] = [power(a), power(b)];
  if (!p || p.n <= 0 || p.n % 2) return null;
  if (q) return q.n === p.n ? [p.base, q.base] : null;
  const value = numberIn(b);
  return value !== null && value > 1e-12 ? [p.base, tidyConstant(p.n === 2 ? call("sqrt", b) : call("nroot", b, num(p.n)))] : null;
}

/** a+(−b) is written a−b. */
const calm = (e: Expr): Expr =>
  e.t === "bin" && (e.op === "+" || e.op === "-") && e.b.t === "neg" ? bin(e.op === "+" ? "-" : "+", calm(e.a), e.b.a) : e.t === "bin" ? { ...e, a: calm(e.a), b: calm(e.b) } : e;

/** Every absolute value opened by the sign of what is in it: one case for each combination of signs. */
function opened(a: Expr, rel: Rel, b: Expr): Case[] | null {
  const all = [...new Map([...parts(a, isAbs), ...parts(b, isAbs)].map((x) => [tex(x), x])).values()];
  const insides = all.map((x) => (x as Extract<Expr, { t: "call" }>).args[0]);
  const letters = [...new Set(insides.flatMap(lettersIn))];
  if (letters.length !== 1 || insides.some((x) => parts(x, isAbs).length)) return null;
  const [v] = letters;
  const roots = insides.map((x) => rootsOf(x, v));
  if (roots.some((r) => r === null)) return null;
  // the sign changes also where a denominator is zero, and there nothing is written
  const under = insides.flatMap((x) => parts(x, (e) => e.t === "bin" && e.op === "/" && lettersIn(e.b).length > 0)).map((e) => rootsOf((e as Extract<Expr, { t: "bin" }>).b, v));
  if (under.some((r) => r === null)) return null;
  const poles = under.flatMap((r) => r!);
  const isPole = (x: number) => poles.some((p) => Math.abs(p.value - x) < 1e-9);
  const points = sortRoots([...roots.flatMap((r) => r!), ...poles]);
  const signs = (x: number) => insides.map((e) => at(e, v, x) > -1e-9);
  const found = new Map(between(points).flatMap((x, i) => [x, points[i]?.value ?? x]).filter((x) => !isPole(x)).map((x) => [signs(x).join(), signs(x)]));
  if (found.size < 2) return null;
  return [...found]
    .map(([key, sign]) => {
      const open = (side: Expr) => calm(all.reduce((e, x, i) => replacePart(e, x, sign[i] ? insides[i] : minus(insides[i])), side));
      return { when: writeSet(piecesOf(plain(points), (x) => !isPole(x) && signs(x).join() === key), v).replaceAll("\\ \\lor\\ ", OR), line: line(open(a), rel, open(b)), up: sign.filter(Boolean).length };
    })
    // with one absolute value the case that only drops the bars is first, and with several they go along the line
    .sort((x, y) => (all.length === 1 ? y.up - x.up : 0))
    .map(({ when, line }) => ({ when, line }));
}

/** The cases of an equation: a product that is zero, an even power, or absolute values. null: there is nothing to divide. */
export function casesOf(latex: string): Case[] | null {
  try {
    const { sides, rels } = readRelation(withoutColors(latex));
    if (rels.length !== 1 || sides.some((s) => s.pm)) return null;
    const [rel] = rels;
    let [a, b] = sides.map((s) => s.e);
    const free = (...lines: string[]): Case[] | null => (new Set(lines).size > 1 && lines.length <= MOST ? lines.map((x) => ({ when: null, line: x })) : null);
    // 0=x(x−2) and 9=x² are read from the other side
    if (rel === "=" && (isZero(a) || (numberIn(a) !== null && numberIn(b) === null))) [a, b] = [b, a];
    if (rel === "=" && isZero(b)) {
      const all = [...new Map(factors(a).map((e) => [tex(e), e])).values()];
      if (all.length > 1) return free(...all.map((e) => line(e, "=", num(0))));
    }
    const root = rel === "=" ? (rooted(a, b) ?? rooted(b, a)) : null;
    if (root) return free(line(root[0], "=", root[1]), line(root[0], "=", minus(root[1])));
    const size = numberIn(b);
    if (isAbs(a) && ((rel === "=" && ((size ?? 0) > 1e-12 || isAbs(b))) || (/>|ge/.test(rel) && (size ?? -1) > -1e-12))) {
      const [x, y] = [a.args[0], isAbs(b) ? b.args[0] : b];
      return free(line(x, rel, y), line(x, rel === "=" ? "=" : rel === ">" ? "<" : "\\le ", minus(y)));
    }
    // |x−1|=−3 has no solution, and nothing to divide
    const all = rel === "\\ne " || (isAbs(a) && size !== null && size <= 1e-12) ? null : opened(a, rel, b);
    return all && all.length <= MOST ? all : null;
  } catch {
    return null;
  }
}

// ---------- the answers together ----------

export const OR = "\\text{ או }";
export const NOTHING = "\\text{אין פתרון}";

/** A line without letters: 0=3 is false and 0=0 is true. null: there are letters in it. */
function truth(latex: string): boolean | null {
  try {
    const { sides, rels } = readRelation(latex);
    const [a, b] = sides.map((s) => numberIn(s.e));
    if (rels.length !== 1 || a === null || b === null) return null;
    const same = Math.abs(a - b) < 1e-9;
    return rels[0] === "=" ? same : rels[0] === "\\ne " ? !same : rels[0].startsWith("\\") && same ? true : /<|le/.test(rels[0]) ? a < b && !same : a > b && !same;
  } catch {
    return null;
  }
}
const everywhere: Piece[] = [{ from: null, to: null }];
/** The values of the letter that a line leaves. null: it isn't an answer. */
function piecesIn(latex: string): { v: string | null; pieces: Piece[] } | null {
  if (NONE_FOUND.test(latex)) return { v: null, pieces: [] };
  const known = truth(latex);
  if (known !== null) return { v: null, pieces: known ? everywhere : [] };
  // x²<4 isn't an answer yet
  if (!latex.split(/\\lor(?![a-zA-Z])|\\text\{ או \}|,|\\land(?![a-zA-Z])/).every((s) => /^(?:\\[ ,;]|\s)*(?:[a-zA-Z](?:=|<|>|\\(?:le|ge|leq|geq|ne|neq|in)(?![a-zA-Z]))|[^a-zA-Z]*(?:\\(?:frac|sqrt|pi|ln)(?![a-zA-Z])[^a-zA-Z]*)*(?:<|\\leq?)\s*[a-zA-Z]\s*(?:<|\\leq?(?![a-zA-Z])))/.test(s))) return null;
  try {
    const { v, rows } = readRows(latex);
    return { v, pieces: combine(rows, "and") };
  } catch {
    return null;
  }
}

export interface Column { when: string | null; last: string }
/** One line with the answers of all the cases: x=4 או x=−2. An answer that isn't in its own case is dropped, and `dropped` says so. `open`: the first case that has no answer yet. */
export function joinCases(columns: readonly Column[]): { line: string; dropped: { answer: string; when: string }[] } | { open: number } {
  const dropped: { answer: string; when: string }[] = [];
  const own = columns.map(({ last }) => (truth(last) === null && !NONE_FOUND.test(last) ? readAnswer(withoutColors(last)) : null));
  const open = columns.findIndex(({ last }, i) => !own[i] && !piecesIn(withoutColors(last)));
  if (open >= 0) return { open };
  const numberOf = (s: Solution) => (s.size === 1 ? numberIn([...s.values()][0].e) : null);
  const write = (s: Solution) => [...s].map(([k, x]) => `${tex({ t: "var", name: k })}${x.within ? "\\approx " : "="}${x.tex}`).join(",\\ ");
  const kept = columns.map(({ when }, i) => own[i]?.filter((s) => {
    const x = numberOf(s);
    if (when === null || x === null || contains(combine(readRows(when).rows, "and"), x)) return true;
    dropped.push({ answer: write(s), when });
    return false;
  }));

  if (columns.some(({ last }, i) => !own[i] && piecesIn(withoutColors(last))!.pieces.length)) {
    // ranges: each one inside its own case
    const several = kept.findIndex((all) => all?.some((s) => numberOf(s) === null));
    if (several >= 0) return { open: several };
    const all = columns.map(({ when, last }, i) => {
      const points = kept[i]?.map((s): Piece => { const [x] = s.values(); const end = { value: numberOf(s)!, tex: x.tex, closed: true }; return { from: end, to: end }; });
      return { when: when === null ? null : readRows(when), ...(points ? { v: [...(own[i]![0]?.keys() ?? [])][0] ?? null, pieces: points } : piecesIn(withoutColors(last))!) };
    });
    const v = all.map((x) => x.v ?? x.when?.v).find(Boolean) ?? "x";
    const pieces = combine(all.map((x) => ({ name: "", pieces: x.when ? combine([{ name: "", pieces: x.pieces }, ...x.when.rows], "and") : x.pieces })), "or");
    return { dropped, line: pieces.length ? writeSet(pieces, v).replaceAll("\\ \\lor\\ ", OR) : NOTHING };
  }
  const good = new Map<string, string>();
  for (const s of kept.flatMap((all) => all ?? [])) good.set([...s].map(([k, x]) => `${k}=${numberIn(x.e)?.toFixed(7) ?? write(s)}`).join(), write(s));
  return { dropped, line: good.size ? [...good.values()].join(OR) : NOTHING };
}
