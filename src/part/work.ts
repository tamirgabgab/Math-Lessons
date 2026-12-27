import { notZero } from "../both/operate";
import { BEYOND, readSide, readValue } from "../both/read";
import { Engine, envs, sameValue, tex } from "../both/tidy";
import { termsOf, total } from "../analysis/poly";
import { bin, evaluate, substitute, variable, type Expr } from "../investigate/expr";
import { byPower, ONE, slotRing, slotsOf } from "../letters/world";
import { ladder, readParts, rowAt, withoutColors, write, type Part, type Range, type Row } from "../math/parts";
import { isLong, isSum, NoWay, parts } from "../steps/common";
import { namesOf } from "../steps/formula";
import { asNumber } from "../steps/ring";

/** Work on one part of an equation: the part is changed, and everything around it stays as it was written. Pure. */

export type PartOp = "simplify" | "factor" | "common" | "square";
export interface Changed {
  /** The whole equation with the part changed. */
  latex: string;
  /** Where the new part is in it. */
  range: Range;
}

export const solid = (p: Part) => p.kind !== "space";
export const edge = (p: Part | undefined) => !p || p.kind === "relation" || p.kind === "comma";
/** Where a term ends. */
export const stop = (p: Part | undefined) => edge(p) || p!.kind === "sign";
/** Σ, ∫ and lim: what is written after them is a part, and they aren't. */
const isBig = (p: Part): boolean => p.kind === "big" || /^\\(?:lim|max|min|sup|inf)/.test(p.pieces[0]) || (p.kind === "script" && p.kids[0].length > 0 && isBig(p.kids[0][0]));
const isName = (p: Part | undefined): boolean => p !== undefined && (p.kind === "name" || (p.kind === "script" && p.kids[0][0]?.kind === "name")) && !isBig(p);
/** f, P or f′: with brackets after it, it's the value of a function and not a product. */
const FN = String.raw`(?:[fghFGHPEV]|\\Phi)`;
const isFn = (p: Part | undefined): boolean => p !== undefined && (p.kind === "script" ? isFn(p.kids[0][0]) : new RegExp(`^${FN}$`).test(p.pieces[0]));
const isBracket = (p: Part): boolean => p.kind === "bracket" || (p.kind === "script" && p.kids[0].length === 1 && isBracket(p.kids[0][0]));
/** The nearest part that isn't a space. */
const near = (row: Row, i: number, step: 1 | -1): Part | undefined => { while (row[i] && !solid(row[i])) i += step; return row[i]; };
const slice = (root: Row, { path, from, to }: Range) => write(rowAt(root, path).slice(from, to));

/** Something that is read as one letter: f(x + h), or the sign of degrees. */
export interface Atom { fn: string; arg: Expr | null; name: string }
const LETTERS = [..."ΑΒΕΙΜΡ"];
const DEGREE = "^{\\circ}";
const CALL = new RegExp(String.raw`(?<!\\[a-zA-Z]*|sin|cos|tan|cot|l)${FN}(?:'|\^\{?(?:\\prime|\s|\d)+\}?|_\{?\w+\}?)*\s*(?:\\left)?\(`);

/** Reads with every f(…) and ° as one letter. Two calls are the same letter when what is in their brackets has the same value. */
function readWith(read: (text: string) => Expr, text: string, known: Atom[]): Expr {
  const letter = (fn: string, arg: Expr | null, name: string) => {
    let i = known.findIndex((x) => x.fn === fn && (x.arg && arg ? sameValue(x.arg, arg) : x.arg === arg));
    if (i < 0) i = known.push({ fn, arg, name }) - 1;
    if (!LETTERS[i]) throw new NoWay("יש כאן יותר מדי פונקציות");
    return `{${LETTERS[i]}}`;
  };
  let out = text.replace(/\^\s*(?:\{\s*\\circ\s*\}|\\circ(?![a-zA-Z]))|°/g, () => letter("°", null, DEGREE));
  for (let m = CALL.exec(out); m; m = CALL.exec(out)) {
    const from = m.index + m[0].length;
    let to = from;
    for (let depth = 1; to < out.length; to++) if ((depth += out[to] === "(" ? 1 : out[to] === ")" ? -1 : 0) === 0) break;
    if (to === out.length) throw new NoWay("חסר סוגר");
    const arg = out.slice(from, to).replace(/\\right$/, "");
    const fn = m[0].replace(/\s|\\left|\($/g, "");
    out = out.slice(0, m.index) + letter(fn, named(read(arg), known), `${fn}(${LETTERS.reduce((s, l, i) => s.replaceAll(`{${l}}`, known[i]?.name ?? ""), arg)})`) + out.slice(to + 1);
  }
  return named(read(out), known);
}
const named = (e: Expr, known: readonly Atom[]) => known.reduce((x, { name }, i) => substitute(x, LETTERS[i], variable(name)), e);

/** The value of a part. null when it isn't an expression, such as a relation sign or the name of a function. */
export function valueOf(root: Row, range: Range, known: Atom[] = []): Expr | null {
  const row = rowAt(root, range.path).slice(range.from, range.to);
  if (!row.length || row.some((p) => edge(p) || isBig(p)) || isName(row[row.length - 1])) return null;
  const latex = withoutColors(write(row));
  if (BEYOND.test(latex.replace(/\\,/g, " "))) return null;
  try {
    return readWith((text) => {
      const { e, pm } = readSide(text);
      if (pm) throw new NoWay("±");
      return e;
    }, latex, known);
  } catch {
    return null;
  }
}

/** Without Σ or ∫ at its start, and without the dx at its end. */
function trimmed(root: Row, { path, from, to }: Range): Range {
  const row = rowAt(root, path);
  for (let i = to - 1; i >= from; i--) if (isBig(row[i])) { from = i + 1; break; }
  if (row.slice(0, from).some(isBig)) {
    const d = row.findIndex((_, i) => i >= from && i < to && isEnd(row, i));
    if (d > from) to = d;
  }
  while (from < to && !solid(row[from])) from++;
  while (to > from && !solid(row[to - 1])) to--;
  return { path, from, to };
}

/** What a click on a part may mean: every expression around it that has something to work on, from the smallest. */
export function partsAt(root: Row, target: readonly number[]): Range[] {
  const out: { range: Range; value: string }[] = [];
  for (const wide of ladder(root, target)) {
    const range = trimmed(root, wide);
    const e = valueOf(root, range);
    if (!e) continue;
    const row = rowAt(root, range.path);
    // of sin x(x+3) and f(x+1)² only what is in the brackets, and not a part that starts in the middle of the function
    const [before, own] = [near(row, range.from - 1, -1), row.slice(range.from, range.to).filter(solid)];
    if ((isName(before) || isFn(before)) && own.some(isBracket) && (own.length > 1 || own[0].kind !== "bracket")) continue;
    // a number that is a whole term can be split. A letter, or the 2 of 2x, is only the start of something
    const term = e.t === "num" && stop(row[range.from - 1]) && stop(row[range.to]);
    if (!term && e.t !== "bin" && e.t !== "neg" && e.t !== "call") continue;
    const value = JSON.stringify(e);
    // x + 1 and (x + 1) are one step: the brackets go with it
    const last = out[out.length - 1];
    if (last?.value === value) last.range = range;
    else out.push({ range, value });
  }
  return out.map((x) => x.range);
}

/** From one part to another, with what is between them. Over a + or a − it takes whole terms, with the sign before them. */
export function partBetween(root: Row, a: readonly number[], b: readonly number[]): Range | null {
  let depth = 0;
  while (depth + 2 < Math.min(a.length, b.length) && a[depth] === b[depth] && a[depth + 1] === b[depth + 1]) depth += 2;
  const path = a.slice(0, depth);
  const row = rowAt(root, path);
  let [from, to] = [Math.min(a[depth], b[depth]), Math.max(a[depth], b[depth]) + 1];
  if (row.slice(from, to).some((p) => p.kind === "sign")) {
    while (row[from].kind !== "sign" && !stop(row[from - 1])) from--;
    if (row[from - 1]?.kind === "sign") from--;
    while (!stop(row[to])) to++;
  }
  const range = trimmed(root, { path, from, to });
  return valueOf(root, range) ? range : null;
}

const minus = (t: string) => t.startsWith("-");

/** The equation with something else in the place of a part. Brackets are added where the rest needs them. */
export function put(root: Row, range: Range, e: Expr, boxed: boolean): { root: Row; range: Range } {
  const { path, to } = range;
  const row = rowAt(root, path);
  let { from } = range;
  const [before, after] = [near(row, from - 1, -1), near(row, to, 1)];
  const own = tex(e);
  const loose = isSum(e) || minus(own);
  const box = (needs: boolean) => (needs || boxed ? `\\left(${own}\\right)` : own);
  const isBase = path.length > 0 && path[path.length - 1] === 0 && rowAt(root, path.slice(0, -2))[path[path.length - 2]].kind === "script";
  let text: string;
  if (isBase) text = box(!/^(?:\d+|[a-zA-Z]|\\[a-z]+)$/.test(own));
  else if (row[from].kind === "sign") {
    // the part came with its sign
    text = box(isSum(e) && (!stop(after) || isBig(before ?? row[from])));
    if (!edge(before) && !isBig(before!) && !minus(text)) text = `+${text}`;
  } else if (edge(before)) text = box(isSum(e) && !stop(after));
  else if (before!.pieces[0] === "+" && stop(after) && !boxed) {
    text = own;
    if (minus(own)) from = row.lastIndexOf(before!, from);
  } else text = box(loose || isFn(before) || (isName(before) && !/^(?:\d+|[a-z]|\\frac.*)$/.test(own)));
  if (before && /\d$/.test(write([before])) && /^\d/.test(text)) text = `\\cdot ${text}`;
  if (after && /^\d/.test(write([after])) && /\d$/.test(text)) text += "\\cdot ";
  const inside = readParts(text);
  const go = (level: Row, depth: number): Row =>
    depth === path.length
      ? [...level.slice(0, from), ...inside, ...level.slice(to)]
      : level.map((p, i) => (i === path[depth] ? { ...p, kids: p.kids.map((kid, k) => (k === path[depth + 1] ? go(kid, depth + 2) : kid)) } : p));
  return { root: go(root, 0), range: { path, from, to: from + inside.length } };
}

/** The dx that ends an integral. */
const isEnd = (row: Row, i: number) => row[i].pieces[0] === "d" && row[i + 1]?.kind === "letter";

/** The values of what stands between the relation signs of every row around the part. Σ and ∫ cut too, because they aren't read. null for what can't be read. */
export function valuesAround(root: Row, path: readonly number[], known: Atom[]): (Expr | null)[] {
  const out: (Expr | null)[] = [];
  for (let depth = 0; depth <= path.length; depth += 2) {
    const row = rowAt(root, path.slice(0, depth));
    let [from, big] = [0, false];
    const close = (to: number) => {
      let end = to;
      while (end > from && (!solid(row[end - 1]) || row[end - 1].kind === "sign")) end--;
      out.push(valueOf(root, { path: path.slice(0, depth), from, to: end }, known));
      from = to + 1;
    };
    row.forEach((p, i) => {
      if (edge(p) || isBig(p)) { close(i); big = isBig(p); }
      else if (big && isEnd(row, i)) { close(i); from++; big = false; }
    });
    close(row.length);
  }
  return out;
}

/** The equation with the part changed, after a check with numbers that nothing else changed with it. */
function change(root: Row, range: Range, e: Expr): Changed {
  const known: Atom[] = [];
  const old = valuesAround(root, range.path, known);
  for (const boxed of [false, true]) {
    const out = put(root, range, e, boxed);
    const now = valuesAround(out.root, range.path, known);
    if (now.length === old.length && now.every((x, i) => (x && old[i] ? sameValue(x, old[i]!) : !x === !old[i]))) return { latex: write(out.root), range: out.range };
  }
  throw new NoWay("לא הצלחתי להחליף את החלק הזה בתוך המשוואה");
}

// ---------- what the buttons do ----------

const isNegative = (e: Expr): boolean => e.t === "neg" || (e.t === "num" && e.v < 0) || (e.t === "bin" && (e.op === "*" || e.op === "/") && isNegative(e.a));
const isFraction = (e: Expr): e is Extract<Expr, { t: "bin" }> => e.t === "bin" && e.op === "/";
/** Fractions with a letter below the line. */
const fractions = (e: Expr) => parts(e, (x) => isFraction(x) && namesOf(x.b).length > 0);

function rewrite(op: PartOp, e: Expr): Expr | null {
  // −3(x − 1) is −3x + 3 and not 3 − 3x
  if ((op === "simplify" || op === "factor") && isNegative(e) && termsOf(e).length === 1) {
    const out = rewrite(op, termsOf(e, -1)[0]);
    return out && (op === "factor" ? { t: "neg", a: out } : total(termsOf(out, -1)));
  }
  const E = new Engine([e]);
  if (op === "simplify") {
    const terms = termsOf(e);
    // 1/x + 1/2 stays two fractions: a common denominator has a button of its own
    return terms.length > 1 && fractions(e).length ? E.sum(terms.map((t) => E.tidy(t))) : E.tidy(e);
  }
  if (op === "factor" && isFraction(e)) {
    const [top, low] = [rewrite(op, e.a), rewrite(op, e.b)];
    return top || low ? bin("/", top ?? e.a, low ?? e.b) : null;
  }
  const f = E.read(e);
  if (op === "common") return termsOf(e).length < 2 || asNumber(f.d) === 1 ? null : E.over(f);
  if (op === "factor") {
    const out = E.over(f, true);
    return f.n.size < 2 || isSum(out) || fractions(e).length ? null : out;
  }
  // a(v + b/2a)² + c − b²/4a
  if (!isSum(e) || asNumber(f.d) === null) return null;
  const { W } = E;
  for (const v of slotsOf(f.n).reverse()) {
    const c = byPower(f.n, v);
    if (c.length !== 3 || !c[1].size) continue;
    const [k0, k1, k2] = c.map((n) => W.make(n, f.d));
    const shift = W.div(k1, W.times(k2, 2));
    return E.squared(k2, W.add({ n: slotRing(v), d: ONE }, shift), W.sub(k0, W.mul(k2, W.mul(shift, shift))));
  }
  return null;
}

/** The same signs in another order are the same line. */
const letters = (latex: string) => [...latex.replace(/\\left|\\right|\\cdot|\s|[{}=]/g, "")].sort().join("");

interface Condition { latex: string; /** Is it broken here? Only for a condition that is a range. */ broken?: (env: Record<string, number>) => boolean }
/** What has to hold so that the expression has a value. */
const conditionsOf = (e: Expr): Condition[] =>
  parts(e, () => true).flatMap((x): Condition[] => {
    const range = (of: Expr, sign: string, ok: (v: number) => boolean) => (namesOf(of).length ? [{ latex: `${tex(of)}${sign} 0`, broken: (env: Record<string, number>) => !ok(evaluate(of, env)) }] : []);
    if (x.t === "bin" && x.op === "/") return notZero(x.b).map((latex) => ({ latex }));
    if (x.t === "call" && x.fn === "sqrt") return range(x.args[0], "\\ge", (v) => v >= 0);
    if (x.t === "call" && x.fn === "ln") return range(x.args[0], ">", (v) => v > 0);
    if (x.t !== "bin" || x.op !== "^" || namesOf(x.b).length) return [];
    const n = evaluate(x.b, {});
    return [...(n < 0 ? notZero(x.a).map((latex) => ({ latex })) : []), ...(Math.abs(n % 1) === 0.5 ? range(x.a, "\\ge", (v) => v >= 0) : [])];
  });

/** Is the part under a limit, a sum or an integral? The letter there isn't one that is solved for. */
const isBound = (root: Row, { path, from }: Range) =>
  [...path.filter((_, i) => i % 2 === 0), from].some((at, k) => {
    const row = rowAt(root, path.slice(0, 2 * k));
    for (let i = at - 1; i >= 0 && !edge(row[i]) && !isEnd(row, i); i--) if (isBig(row[i])) return true;
    return false;
  });

/** The new line. An expression goes on with =, and what is gone, such as a denominator that was cancelled, leaves its condition. */
function lineOf(root: Row, range: Range, old: Expr, e: Expr): Changed {
  const out = change(root, range, e);
  let { latex } = out;
  const bare = (s: string) => s.replace(/\s/g, "");
  const kept = conditionsOf(e).map((c) => c.latex);
  const places = envs(namesOf(old));
  if (!isBound(root, range))
    for (const c of conditionsOf(old))
      if (!kept.includes(c.latex) && !bare(latex).includes(bare(c.latex)) && (!c.broken || places.some((env) => c.broken!(env) && Number.isFinite(evaluate(e, env))))) latex += `,\\ ${c.latex}`;
  if (root.some((p) => p.kind === "relation")) return { latex, range: out.range };
  const { path, from, to } = out.range;
  return { latex: `=${latex}`, range: path.length ? { path: [path[0] + 1, ...path.slice(1)], from, to } : { path, from: from + 1, to: to + 1 } };
}

/** What a button would do with the part. null when it has nothing to change. */
export function work(latex: string, range: Range, op: PartOp): Changed | null {
  const root = readParts(withoutColors(latex));
  const e = valueOf(root, range);
  if (!e) return null;
  try {
    const out = rewrite(op, e);
    if (!out || !sameValue(out, e) || isLong(tex(out))) return null;
    if (/(?<!\d)\^\{\\circ\}/.test(tex(out))) return null; // the sign of degrees only fits after a number
    const line = lineOf(root, range, e, out);
    return letters(line.latex) === letters(write(root)) ? null : line;
  } catch {
    return null; // a root or a function that the exact arithmetic doesn't have
  }
}

/** What was typed, in the place of the part. Only something that is equal to it. */
export function replaceWith(latex: string, range: Range, typed: string): Changed {
  const root = readParts(withoutColors(latex));
  const known: Atom[] = [];
  const e = valueOf(root, range, known);
  if (!e) throw new NoWay("את החלק הזה אי אפשר להחליף");
  const by = readWith((text) => readValue(text.replace(/[{}]/g, ""), "כותבים ביטוי ששווה לחלק המסומן, למשל 2(x+3)"), typed, known);
  if (!sameValue(by, e)) throw new NoWay(`הביטוי לא שווה ל-$${slice(root, range)}$`);
  return lineOf(root, range, e, by);
}

/** Is there a part to work on? */
export function hasParts(latex: string): boolean {
  if (latex.includes("\\begin")) return false;
  try {
    const root = readParts(withoutColors(latex));
    return root.some((_, i) => partsAt(root, [i]).some((x) => valueOf(root, x)?.t !== "num"));
  } catch {
    return false;
  }
}
