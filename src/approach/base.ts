import { limitOf } from "../analysis/asymptotic";
import { factorsOf, itemExpr } from "../analysis/factors";
import { constant, hasVariable, scaled, total } from "../analysis/poly";
import { bin, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { readSurface, tex, tidy } from "../multi/common";
import { fraction, NoWay, ratio } from "../steps/common";

/** What the questions about a point of a function of two variables share. Inside, the point is always the origin. */
export interface Problem {
  /** As it was typed. */
  f: Expr;
  point: [Expr, Expr];
  at: [number, number];
  /** f(a + x, b + y): the point is (0, 0). */
  F: Expr;
  /** How x and y of F are written: x and y, or u and v when the point was moved. */
  names: [string, string];
  /** The value that f has at the point. null when it has none, a letter when it has to be found. */
  value: Expr | null;
}

const LETTER = /^\s*[A-Zabck]\s*$/;
/** f as one formula, or \begin{cases} with the formula and the value at the point, and \lim before it. */
export function split(latex: string): { f: string; point?: string; value?: string } {
  let body = latex.trim();
  let point: string | undefined;
  const lim = /^\\lim(?:\\limits)?_\{(.*?)(?:\\to|\\rightarrow)\s*(.*?)\}(?=[^}]*)/.exec(body);
  if (lim) {
    point = lim[2];
    body = body.slice(lim[0].length).replace(/=\s*(?:\?|\\placeholder\{\})?\s*$/, "");
  }
  const cases = /^(.*?)\\begin\{cases\}(.*)\\end\{cases\}\s*$/s.exec(body);
  if (!cases) return { f: body, point };
  const rows = cases[2].split("\\\\").map((r) => r.split("&"));
  if (rows.length !== 2) throw new NoWay("כאן צריך שתי שורות: הנוסחה, והערך בנקודה");
  const main = rows.findIndex((r) => /\\ne|≠|\\neq/.test(r[1] ?? ""));
  const other = rows.findIndex((r, i) => i !== main && /(?<!\\n)=/.test(r[1] ?? ""));
  if (main < 0 || other < 0) throw new NoWay("כאן צריך שתי שורות: הנוסחה כש-$(x,y)\\ne(a,b)$, והערך כש-$(x,y)=(a,b)$");
  return { f: rows[main][0], value: rows[other][0].trim(), point: rows[other][1].split("=")[1] };
}

const number = (s: string): Expr => {
  const e = readSurface(s);
  if (hasVariable(e) || !Number.isFinite(evaluate(e, {}))) throw new NoWay("הנקודה צריכה להיות שני מספרים, למשל $(0,0)$");
  return constant(evaluate(e, {}));
};
export function readPoint(text: string): [Expr, Expr] {
  const inside = text.replace(/\\left|\\right|\\text\{[^}]*\}/g, "").trim().replace(/^\(/, "").replace(/\)$/, "");
  const both = inside.split(/[,;]/);
  if (both.length !== 2) throw new NoWay("הנקודה צריכה להיות שני מספרים, למשל $(0,0)$");
  return [number(both[0]), number(both[1])];
}

export function readProblem(latex: string, point: string, value: string): Problem {
  const got = split(latex);
  const f = readSurface(got.f);
  if (!hasVariable(f)) throw new NoWay("כאן צריך פונקציה של $x$ ושל $y$");
  const p = readPoint(got.point ?? point);
  const at: [number, number] = [evaluate(p[0], {}), evaluate(p[1], {})];
  const home = at[0] === 0 && at[1] === 0;
  const text = got.value ?? value;
  const v = !text.trim() ? null : LETTER.test(text) ? variable(text.trim()) : readSurface(text);
  if (v && v.t !== "var" && hasVariable(v)) throw new NoWay("הערך בנקודה צריך להיות מספר, או אות אחת שמחפשים");
  const F = home ? f : tidy(substitute(substitute(f, "x", bin("+", variable("#"), p[0])), "y", bin("+", variable("y"), p[1])));
  return { f, point: p, at, F: home ? f : tidy(substitute(F, "#", variable("x"))), names: home ? ["x", "y"] : ["u", "v"], value: v };
}

/** e as it's written for this problem. */
export const writer = ([X, Y]: readonly [string, string]) => (e: Expr) => (X === "x" ? tex(e) : tex(substitute(substitute(e, "x", variable(X)), "y", variable(Y))));

/** The value at a point, NaN also when only a part of the formula isn't defined there. */
export function strict(e: Expr, env: Record<string, number>): number {
  const go = (x: Expr): boolean => Number.isFinite(evaluate(x, env)) && (x.t === "neg" ? go(x.a) : x.t === "bin" ? go(x.a) && go(x.b) : x.t === "call" ? x.args.every(go) : true);
  return go(e) ? evaluate(e, env) : NaN;
}

// ---------- polynomials in two letters ----------

export interface Mono { c: number; i: number; j: number }
const gather = (all: readonly Mono[]): Mono[] => {
  const by = new Map<string, Mono>();
  for (const m of all) {
    const k = `${m.i},${m.j}`;
    by.set(k, { ...m, c: (by.get(k)?.c ?? 0) + m.c });
  }
  return [...by.values()].filter((m) => Math.abs(m.c) > 1e-12);
};
export const times = (p: readonly Mono[], q: readonly Mono[]) => gather(p.flatMap((a) => q.map((b) => ({ c: a.c * b.c, i: a.i + b.i, j: a.j + b.j }))));
export const plus = (p: readonly Mono[], q: readonly Mono[], k = 1) => gather([...p, ...q.map((m) => ({ ...m, c: k * m.c }))]);

/** e as a polynomial in the two letters. null when it isn't one. */
export function toTerms(e: Expr, [X, Y]: readonly [string, string] = ["x", "y"]): Mono[] | null {
  const go = (x: Expr): Mono[] | null => {
    if (!hasVariable(x)) return gather([{ c: evaluate(x, {}), i: 0, j: 0 }]);
    if (x.t === "var") return x.name === X ? [{ c: 1, i: 1, j: 0 }] : x.name === Y ? [{ c: 1, i: 0, j: 1 }] : null;
    if (x.t === "neg") return go(x.a)?.map((m) => ({ ...m, c: -m.c })) ?? null;
    if (x.t !== "bin") return null;
    const a = go(x.a);
    if (!a) return null;
    if (x.op === "^") {
      const n = hasVariable(x.b) ? NaN : evaluate(x.b, {});
      if (!Number.isInteger(n) || n < 0 || n > 12) return null;
      let out: Mono[] = [{ c: 1, i: 0, j: 0 }];
      for (let k = 0; k < n; k++) out = times(out, a);
      return out;
    }
    const b = go(x.b);
    if (!b) return null;
    if (x.op === "/") return b.length === 1 && b[0].i === 0 && b[0].j === 0 ? a.map((m) => ({ ...m, c: m.c / b[0].c })) : null;
    return x.op === "*" ? times(a, b) : plus(a, b, x.op === "-" ? -1 : 1);
  };
  return go(e);
}
const power = (v: Expr, k: number) => (k === 1 ? v : bin("^", v, ratioOf(k)));
const ratioOf = (k: number) => { const f = fraction(k); return f ? ratio(f[0], f[1]) : num(k); };
export function monoExpr({ c, i, j }: Mono, X: Expr = variable("x"), Y: Expr = variable("y")): Expr {
  const parts = [...(i ? [power(X, i)] : []), ...(j ? [power(Y, j)] : [])];
  return parts.length ? scaled(c, parts.reduce((a, b) => bin("*", a, b))) : constant(c);
}
export const fromTerms = (p: readonly Mono[], X?: Expr, Y?: Expr): Expr => (p.length ? total(p.map((m) => monoExpr(m, X, Y))) : num(0));

/** f = c·Π base^power, where every base is a polynomial or the absolute value of one. */
export interface Product { c: number; items: { p: Mono[]; power: number; abs: boolean }[] }
export function toProduct(e: Expr): Product | null {
  const { c, items } = factorsOf(e);
  const out: Product = { c, items: [] };
  for (const { base, power: k } of items) {
    const abs = base.t === "call" && base.fn === "abs";
    const p = toTerms(abs ? base.args[0] : base);
    if (!p || !p.length) return null;
    out.items.push({ p, power: k, abs });
  }
  return out;
}
export const productExpr = (q: Product, X?: Expr, Y?: Expr): Expr => {
  const one = (list: Product["items"]) => list.map(({ p, power: k, abs }) => itemExpr({ base: abs ? { t: "call", fn: "abs", args: [fromTerms(p, X, Y)] } : fromTerms(p, X, Y), power: Math.abs(k) }));
  const top = one(q.items.filter((i) => i.power > 0));
  const bottom = one(q.items.filter((i) => i.power < 0));
  if (q.c < 0 && bottom.length) return { t: "neg", a: productExpr({ ...q, c: -q.c }, X, Y) };
  const up = top.length ? scaled(q.c, top.reduce((a, b) => bin("*", a, b))) : constant(q.c);
  return bottom.length ? bin("/", up, bottom.reduce((a, b) => bin("*", a, b))) : up;
};

const names = (e: Expr): string[] => (e.t === "var" ? [e.name] : e.t === "neg" ? names(e.a) : e.t === "bin" ? [...names(e.a), ...names(e.b)] : e.t === "call" ? e.args.flatMap(names) : []);
/** What is left after a 0 was put in: h² + 0² is h². */
export function fold(e: Expr): Expr {
  // x · x² + x³, with one variable, is 2x³
  if (e.t === "bin" && hasVariable(e)) {
    const v = [...new Set(names(e))];
    const p = v.length === 1 ? toTerms(e, [v[0], "#"]) : null;
    if (p) return fromTerms(p, variable(v[0]));
  }
  if (e.t === "neg") { const a = fold(e.a); return a.t === "num" ? num(-a.v || 0) : { t: "neg", a }; }
  if (e.t === "call") {
    const args = e.args.map(fold);
    const [a] = args;
    // √(h²) is |h|
    return e.fn === "sqrt" && a.t === "bin" && a.op === "^" && a.b.t === "num" && a.b.v === 2 ? { t: "call", fn: "abs", args: [a.a] } : { ...e, args };
  }
  if (e.t !== "bin") return e;
  const [a, b] = [fold(e.a), fold(e.b)];
  const zero = (x: Expr) => x.t === "num" && x.v === 0;
  if (e.op === "^" && zero(a) && !zero(b)) return num(0);
  if ((e.op === "*" && (zero(a) || zero(b))) || (e.op === "/" && zero(a) && !zero(b))) return num(0);
  if (e.op === "+" && (zero(a) || zero(b))) return zero(a) ? b : a;
  if (e.op === "-" && zero(b)) return a;
  if (e.op === "-" && zero(a)) return { t: "neg", a: b };
  return { ...e, a, b };
}
/** A product with its single terms multiplied together, and a letter before the variable: m x³ and not x² · x m. */
function written(q: Product, t: Expr, letter: Expr): Expr {
  const turned = q.items.map((i) => ({ ...i, p: i.p.map((m) => ({ c: m.c, i: m.j, j: m.i })) }));
  const items: Product["items"] = [];
  let c = q.c;
  const joined: Record<1 | -1, Mono[]> = { 1: [], [-1]: [] };
  for (const i of turned) {
    if (i.p.length !== 1 || i.abs || !Number.isInteger(i.power)) { items.push(i); continue; }
    const k = Math.abs(i.power);
    if (i.power > 0) c *= i.p[0].c ** k;
    joined[i.power > 0 ? 1 : -1].push({ c: i.power > 0 ? 1 : i.p[0].c ** k, i: i.p[0].i * k, j: i.p[0].j * k });
  }
  for (const side of [1, -1] as const) {
    const one = joined[side].reduce((a, b) => ({ c: a.c * b.c, i: a.i + b.i, j: a.j + b.j }), { c: 1, i: 0, j: 0 });
    if (one.i || one.j || one.c !== 1) items.unshift({ p: [one], power: side, abs: false });
  }
  return productExpr({ c, items }, letter, t);
}

// ---------- paths to the point ----------

/** c instead of k, where the second variable is k itself. */
export type Letter = "m" | "k" | "c";
/** x = X(t), y = Y(t) for t → 0⁺. A letter m in Y makes it a family. */
export interface Path {
  latex: string;
  X: Expr;
  Y: Expr;
  /** The letter that t is written as. */
  t: string;
  family?: Letter;
}
const T = variable("t");
const pow = (k: number) => (k === 0 ? num(1) : k === 1 ? T : bin("^", T, num(k)));
const texPow = (v: string, k: number) => (k === 1 ? v : `${v}^{${k}}`);

/** y = c·x^p, or x = c·y^{1/p}, or both by t. */
export function monomialPath(p: number, c: number | Letter, [x, y]: readonly [string, string]): Path | null {
  const f = fraction(p, 12);
  if (!f) return null;
  const [n, d] = f;
  const k = typeof c === "string" ? variable(c) : num(c);
  const by = (v: string, q: number) => (c === 0 ? "0" : c === 1 ? texPow(v, q) : c === -1 ? `-${texPow(v, q)}` : `${c}${texPow(v, q)}`);
  const by_ = (q: number) => (typeof c === "number" ? (c === 0 ? num(0) : scaled(c, pow(q))) : bin("*", k, pow(q)));
  const family = typeof c === "string" ? { family: c } : {};
  if (d === 1) return { latex: `${y}=${by(x, n)}`, X: T, Y: by_(n), t: x, ...family };
  if (n === 1) return { latex: `${x}=${by(y, d)}`, X: by_(d), Y: T, t: y, ...family };
  return { latex: `${x}=t^{${d}},\\ ${y}=${by("t", n)}`, X: pow(d), Y: by_(n), t: "t", ...family };
}

export interface Along {
  path: Path;
  /** f on the path, first as it comes out and then after cancelling. */
  raw: Expr;
  short: Expr;
  /** A number, ±∞, "none", or for a family the expression in its letter. */
  limit: number | "none" | Expr;
  /** Roots and absolute values: it was calculated with t > 0. */
  positive: boolean;
}
const isExpr = (x: Along["limit"]): x is Expr => typeof x === "object";

/** f on a path, and where it goes. null when f isn't defined there or it can't be decided. */
export function along(F: Expr, path: Path): Along | null {
  const on = fold(substitute(substitute(substitute(F, "x", variable("#")), "y", path.Y), "#", path.X));
  const letter = path.family ?? "m";
  const sample = path.family ? { [letter]: 1.37 } : {};
  if (![0.013, 0.0041, 0.00077].every((t) => Number.isFinite(strict(on, { t, ...sample })))) return null;
  const q = toProduct(F);
  const positive = !!q?.items.some((i) => i.abs || !Number.isInteger(i.power));
  let raw = tidy(on);
  let short = raw;
  let limit: Along["limit"] | null = null;
  if (q) {
    // every factor is a polynomial in t (and in the letter): take out its lowest power of t
    const items = q.items.map((i) => ({ ...i, p: toTerms(substitute(substitute(substitute(fromTerms(i.p), "x", variable("#")), "y", path.Y), "#", path.X), ["t", letter]) }));
    const zero = items.find((i) => i.p && !i.p.length);
    if (zero) return zero.power > 0 ? { path, raw: num(0), short: num(0), limit: 0, positive: false } : null;
    if (items.every((i) => i.p)) {
      const low = items.map((i) => Math.min(...i.p!.map((m) => m.i)));
      const all = items.reduce((s, i, k) => s + low[k] * i.power, 0);
      const [t, m] = [T, variable(letter)];
      raw = written({ c: q.c, items: items.map((i) => ({ ...i, p: i.p! })) }, t, m);
      const rest = items.map((i, k) => ({ ...i, p: i.p!.map((x) => ({ ...x, i: x.i - low[k] })) }));
      const bare = rest.map((i) => (i.p.length === 1 && i.p[0].i === 0 && i.p[0].j === 0 ? { ...i, value: Math.abs(i.abs ? Math.abs(i.p[0].c) : i.p[0].c) === i.p[0].c || Number.isInteger(i.power) ? (i.abs ? Math.abs(i.p[0].c) : i.p[0].c) ** i.power : null } : { ...i, value: null }));
      const c = bare.reduce((s, i) => s * (i.value ?? 1), q.c);
      const left = bare.filter((i) => i.value === null).map(({ p, power: k, abs }) => ({ p, power: k, abs }));
      const extra = Math.abs(all) < 1e-12 ? [] : [{ p: [{ c: 1, i: 1, j: 0 }], power: all, abs: false }];
      short = written({ c, items: [...extra, ...left] }, t, m);
      if (path.family) {
        const lead = written({ c, items: left.map((i) => ({ ...i, p: i.p.filter((x) => x.i === 0).map((x) => ({ ...x, i: 0 })) })) }, t, m);
        if (all > 1e-12) limit = 0;
        else if (Math.abs(all) < 1e-12) limit = hasVariable(lead) ? lead : evaluate(lead, {});
      }
    }
  }
  if (path.family && limit === null) return null;
  limit ??= limitOf(on, "t", { at: 0, side: 1 });
  if (limit === null) return null;
  return { path, raw, short, limit: typeof limit === "number" && Math.abs(limit) < 1e-12 ? 0 : limit, positive };
}

/** The exponents p for which two terms of a denominator have the same size on y = x^p. */
function balanced(F: Expr): number[] {
  const out = new Set<number>();
  for (const { p, power: k } of toProduct(F)?.items ?? []) {
    if (k > 0) continue;
    for (const a of p) for (const b of p) {
      const v = (a.i - b.i) / (b.j - a.j);
      if (Number.isFinite(v) && v > 0 && v !== 1) out.add(v);
    }
  }
  return [...out];
}
/** Lines through the point where a denominator is zero: near them f can be large. */
function singular(F: Expr, names: readonly [string, string]): Path[] {
  const out: Path[] = [];
  const [x, y] = names;
  for (const { p, power: k } of toProduct(F)?.items ?? []) {
    if (k > 0) continue;
    const low = Math.min(...p.map((m) => m.i + m.j));
    const lead = p.filter((m) => m.i + m.j === low);
    for (const m of [1, -1, 2, -2, 0.5, -0.5, 3, -3]) {
      if (Math.abs(lead.reduce((s, t) => s + t.c * m ** t.j, 0)) > 1e-9) continue;
      for (const n of [2, 3, 4, 5]) out.push({ latex: `${y}=${tex(scaled(m, variable(x)))}+${x}^{${n}}`, X: T, Y: bin("+", scaled(m, T), pow(n)), t: x });
    }
    // the denominator is zero on an axis
    if (p.every((m) => m.j > 0)) for (const n of [2, 3, 4, 5]) out.push(monomialPath(n, 1, names)!);
    if (p.every((m) => m.i > 0)) for (const n of [2, 3, 4, 5]) out.push(monomialPath(1 / n, 1, names)!);
  }
  return out;
}

/** The paths that are worth trying, from the simplest. */
export function pathsOf(F: Expr, names: readonly [string, string]): Path[] {
  const [x, y] = names;
  const back: Path[] = [
    { latex: `${y}=0,\\ ${x}=-t`, X: { t: "neg", a: T }, Y: num(0), t: "t" },
    { latex: `${x}=0,\\ ${y}=-t`, X: num(0), Y: { t: "neg", a: T }, t: "t" },
  ];
  const lines = [1, -1, 2].map((c) => monomialPath(1, c, names)!);
  const curves = [...new Set([...balanced(F), 2, 0.5, 3, 1 / 3])].flatMap((p) => [monomialPath(p, 1, names), monomialPath(p, -1, names)]).filter((p): p is Path => !!p);
  const all = [monomialPath(1, 0, names)!, { latex: `${x}=0`, X: num(0), Y: T, t: y }, ...lines, ...back, ...curves, ...singular(F, names)];
  return all.filter((p, i) => all.findIndex((q) => q.latex === p.latex) === i);
}
export const familyOf = (F: Expr, names: readonly [string, string]): Path[] => [monomialPath(1, "m", names)!, ...balanced(F).map((p) => monomialPath(p, names[1] === "k" ? "c" : "k", names)).filter((p): p is Path => !!p)];

/** A limit as LaTeX. */
export const limitTex = (l: Along["limit"], write: (e: Expr) => string = tex) => (l === "none" ? "\\text{אין גבול}" : isExpr(l) ? write(l) : l === Infinity ? "\\infty" : l === -Infinity ? "-\\infty" : tex(constant(l)));
export const differ = (a: Along["limit"], b: Along["limit"]) => {
  if (isExpr(a) || isExpr(b)) return false;
  if (a === "none" || b === "none") return a !== b;
  return a !== b && !(Math.abs(a - b) < 1e-9 * (1 + Math.abs(a) + Math.abs(b)));
};
/** What f gives on a path really goes there. */
export function agrees(F: Expr, { path, limit }: Along): boolean {
  if (limit === "none" || isExpr(limit)) return true;
  const at = (t: number) => { const env = { t }; return evaluate(F, { x: evaluate(path.X, env), y: evaluate(path.Y, env) }); };
  const [a, b, c] = [at(0.05), at(0.01), at(0.002)];
  if (!Number.isFinite(limit)) return Math.sign(c) === Math.sign(limit) && Math.abs(c) > Math.abs(b);
  return Math.abs(c - limit) < 1e-6 || (Math.abs(c - limit) < Math.abs(b - limit) * 0.95 && Math.abs(b - limit) < Math.abs(a - limit) * 1.2);
}
