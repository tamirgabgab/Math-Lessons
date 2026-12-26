import { collect, factorsOf, build, type Item } from "../analysis/factors";
import { constant, hasVariable, scaled, termsOf, total } from "../analysis/poly";
import { expand, simplify } from "../analysis/simplify";
import { bin, call, evaluate, num, substitute, variable, type Env, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { isNothing, same, tex, tidy } from "../multi/common";
import type { Skeleton } from "../probability/shapes";
import { cost } from "../steps/derivative";
import { NoWay } from "../steps/common";
import { readIn } from "../stats/read";

/** Vector fields, line integrals and surface integrals: what all the questions share. */

export interface Answer {
  question: string;
  steps: Step[];
  verified: boolean;
  note?: string;
  picture?: Skeleton[];
  /** The exact value, when there is one. */
  form?: Expr | null;
}
export type Dim = 2 | 3;
export const VARS = { 2: ["x", "y"], 3: ["x", "y", "z"] } as const;
export const NAMES = ["P", "Q", "R"] as const;
export const r = String.raw;
/** \underline{F} */
export const under = (name: string) => r`\underline{${name}}`;
export { isNothing, same, tex, tidy };

/** The parts of a list that is split by commas, outside any brackets. */
export function parts(s: string): string[] {
  const out = [""];
  let depth = 0;
  for (const c of s) {
    if ("({[".includes(c)) depth++;
    if (")}]".includes(c)) depth--;
    if (c === "," && depth === 0) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((x) => x.trim());
}
const plain = (latex: string) => latex.replace(/\\(?:left|right|,|;|:|!|quad|qquad|bigl|bigr)(?![a-zA-Z])/g, " ").replace(/\\(?:mathrm|mathbf|differentialD)\s*(?:\{d\})?/g, (m) => (m.includes("differentialD") || m.includes("{d}") ? "d" : m)).replace(/\\lparen/g, "(").replace(/\\rparen/g, ")").trim();

/** (a, b) or (a, b, c), as it is typed. null when it isn't a list in brackets. */
export function tuple(latex: string): string[] | null {
  const s = plain(latex).replace(/^[^(=]*(?:\([^()]*\)\s*)?=/, "").replace(/\\langle/g, "(").replace(/\\rangle/g, ")").trim();
  if (!s.startsWith("(") || !s.endsWith(")")) return null;
  let depth = 0;
  for (let i = 0; i < s.length - 1; i++) {
    if (s[i] === "(") depth++;
    if (s[i] === ")") depth--;
    if (!depth) return null;
  }
  const list = parts(s.slice(1, -1));
  return list.length > 1 ? list : null;
}
/** The coefficients of dx, dy and dz. */
function differential(latex: string): string[] | null {
  const s = plain(latex).replace(/^\s*\\o?int(?:_\s*(?:\{[^{}]*\}|\w))?/, "");
  if (!/d\s*[xyz](?![a-z])/.test(s)) return null;
  const out: Record<string, string> = {};
  let rest = s;
  for (let guard = 0; guard < 4; guard++) {
    const m = /(?<![\\a-z])d\s*([xyz])(?![a-z])/.exec(rest);
    if (!m) break;
    const c = rest.slice(0, m.index).trim().replace(/^\+/, "").trim();
    out[m[1]] = c === "" ? "1" : c === "-" ? "-1" : c;
    rest = rest.slice(m.index + m[0].length);
  }
  if (rest.trim()) throw new NoWay("אחרי ה-dx, ה-dy וה-dz לא צריך להיות כלום");
  return "z" in out ? [out.x ?? "0", out.y ?? "0", out.z] : [out.x ?? "0", out.y ?? "0"];
}
/** A field typed as (P, Q), (P, Q, R) or P dx + Q dy + R dz. */
export function readField(latex: string, dims: readonly Dim[] = [2, 3]): Expr[] {
  const list = tuple(latex) ?? differential(latex);
  if (!list) throw new NoWay(`כותבים שדה וקטורי כרכיבים בסוגריים: ${dims[0] === 2 ? "(xy, x²)" : "(x, y, z)"}, או בצורה P dx + Q dy`);
  // a plane field in a question of space has no third part
  const full = list.length === 2 && !dims.includes(2) ? [...list, "0"] : list;
  if (!dims.includes(full.length as Dim)) throw new NoWay(dims[0] === 2 && dims.length === 1 ? "כאן השדה במישור, ולכן צריך שני רכיבים" : "כאן השדה במרחב, ולכן צריך שלושה רכיבים");
  return full.map((c) => tidy(readIn(c, VARS[full.length as Dim], "none").e));
}
/** A curve typed as (x(t), y(t)) or (x(t), y(t), z(t)). */
export function readPath(latex: string, dim: Dim | null): Expr[] {
  const list = tuple(latex);
  if (!list || list.length > 3) throw new NoWay("כותבים את העקומה כרכיבים בסוגריים, למשל (cos t, sin t)");
  if (dim && list.length !== dim) throw new NoWay(dim === 2 ? "השדה במישור, ולכן לעקומה צריכים להיות שני רכיבים" : "השדה במרחב, ולכן לעקומה צריכים להיות שלושה רכיבים");
  return list.map((c) => readIn(c, ["t"], "none").e);
}

export const vector = (list: readonly Expr[]) => r`\left(${list.map(tex).join(",\\ ")}\right)`;
const isSum = (e: Expr) => e.t === "bin" && (e.op === "+" || e.op === "-");
/** A factor beside another one: a sum gets brackets, and so does a minus. */
export const factor = (e: Expr) => (isSum(e) || (!hasVariable(e) && evaluate(e, {}) < 0) || e.t === "neg" || (e.t === "num" && e.v < 0) || tex(e).startsWith("-") ? r`\left(${tex(e)}\right)` : tex(e));

/** sin²u + cos²u = 1 and cos²u − sin²u = cos 2u, wherever they stand in a sum. */
export function pythagoras(e: Expr): Expr {
  const id = (list: readonly Item[]) => list.map((i) => `${JSON.stringify(i.base)}^${i.power}`).sort().join("|");
  let terms = expand(e).map((t) => factorsOf(t));
  const merge = () => {
    const all = new Map<string, { c: number; items: Item[] }>();
    for (const t of terms) {
      const old = all.get(id(t.items));
      if (old) old.c += t.c;
      else all.set(id(t.items), { ...t });
    }
    terms = [...all.values()].filter((t) => Math.abs(t.c) > 1e-12);
  };
  merge();
  for (let guard = 0; guard < 60; guard++) {
    let done = true;
    search: for (const a of terms) for (const s of a.items) {
      if (s.base.t !== "call" || s.base.fn !== "sin" || s.power < 2) continue;
      const cos = call("cos", ...s.base.args);
      const key = JSON.stringify(cos);
      const rest = a.items.map((i) => (i === s ? { ...i, power: i.power - 2 } : i)).filter((i) => i.power);
      const has = rest.some((i) => JSON.stringify(i.base) === key);
      const other = has ? rest.map((i) => (JSON.stringify(i.base) === key ? { ...i, power: i.power + 2 } : i)) : [...rest, { base: cos, power: 2 }];
      const b = terms.find((t) => t !== a && id(t.items) === id(other.filter((i) => i.power)));
      if (!b) continue;
      if (a.c * b.c > 0) {
        const k = Math.sign(a.c) * Math.min(Math.abs(a.c), Math.abs(b.c));
        a.c -= k;
        b.c -= k;
        terms.push({ c: k, items: rest });
      } else if (Math.abs(a.c + b.c) < 1e-12 && !has) {
        terms.push({ c: b.c, items: [...rest, { base: call("cos", tidy(scaled(2, s.base.args[0]))), power: 1 }] });
        a.c = b.c = 0;
      } else continue;
      merge();
      done = false;
      break search;
    }
    if (done) break;
  }
  return total(terms.map((t) => build(t.c, t.items)));
}
/** The same inside denominators and roots. */
function deep(e: Expr): Expr {
  if (e.t === "neg") return { t: "neg", a: deep(e.a) };
  if (e.t === "call") return { ...e, args: e.args.map(deep) };
  if (e.t !== "bin") return e;
  if (!isSum(e)) return bin(e.op, deep(e.a), deep(e.b));
  const f = pythagoras(e);
  return cost(f) < cost(e) ? f : bin(e.op, deep(e.a), deep(e.b));
}
/** xyz and not yzx, and the higher powers first. */
function ordered(e: Expr): Expr {
  const letters = (i: Item) => i.base.t === "var" && i.power > 0;
  const terms = termsOf(e).map((t) => {
    const { c, items } = factorsOf(t);
    const own = items.every(letters);
    const sorted = own ? [...items].sort((a, b) => (tex(a.base) < tex(b.base) ? -1 : 1)) : items;
    return { own, c, degree: items.reduce((s, i) => s + i.power, 0), id: sorted.map((i) => tex(i.base).trim().repeat(Math.max(1, Math.round(i.power)))).join(""), e: own && items.length > 1 ? build(c, sorted) : t };
  });
  if (terms.length > 1 && terms.every((t) => t.own)) {
    const sorted = [...terms].sort((a, b) => b.degree - a.degree || (a.id < b.id ? -1 : 1));
    if (sorted[0].c > 0) return total(sorted.map((t) => t.e));
  }
  return total(terms.map((t) => t.e));
}
/** x²/√(x²+y²) + y²/√(x²+y²) = √(x²+y²) */
function gathered(e: Expr): Expr {
  const groups = new Map<string, { hard: Item[]; tops: Expr[] }>();
  for (const t of e.t === "bin" && e.op === "/" ? expand(e.a).map((a) => bin("/", a, e.b)) : expand(e)) {
    const { c, items } = factorsOf(t);
    const hard = items.filter((i) => isSum(i.base));
    const id = JSON.stringify(hard);
    const g = groups.get(id) ?? { hard, tops: [] };
    g.tops.push(build(c, items.filter((i) => !isSum(i.base))));
    groups.set(id, g);
  }
  return total([...groups.values()].flatMap(({ hard, tops }) => {
    const top = total(tops);
    for (const h of hard) {
      const [a, b] = [evaluate(top, SPOT), evaluate(h.base, SPOT)];
      if (tops.length > 1 && Math.abs(a) > 1e-9 && same(top, scaled(a / b, h.base))) return [build(a / b, hard.map((i) => (i === h ? { ...i, power: i.power + 1 } : i)).filter((i) => i.power))];
    }
    return tops.map((x) => bin("*", x, build(1, hard)));
  }));
}
const SPOT: Env = { x: 0.7, y: 1.3, z: 0.9 };
/** The shortest form of an expression with sines and cosines. */
export function neat(e: Expr): Expr {
  if (!hasVariable(e)) return constant(evaluate(e, {}));
  const first = tidy(e);
  const forms = [first];
  for (const make of [() => tidy(pythagoras(e)), () => tidy(collect(pythagoras(first), true)), () => tidy(deep(first)), () => gathered(first)]) {
    try {
      const f = make();
      if (same(f, first)) forms.push(f);
    } catch {
      // this form isn't for the expression
    }
  }
  return ordered(forms.sort((a, b) => cost(a) - cost(b))[0]);
}
/** What stands before dx or dt: a sum gets brackets, 1 isn't written and −1 is only a sign. */
export const before = (e: Expr) => (isSum(e) ? r`\left(${tex(e)}\right)\,` : tex(e) === "1" ? "" : tex(e) === "-1" ? "-" : r`${tex(e)}\,`);
/** (2t)², x², 3² */
export const squared = (e: Expr) => (/^(\d+|[a-z])$/.test(tex(e).trim()) ? `${tex(e).trim()}^2` : r`\left(${tex(e)}\right)^2`);

/** e with every letter of the list replaced at once. */
export function put(e: Expr, names: readonly string[], by: readonly Expr[]): Expr {
  const held = names.reduce((x, n) => substitute(x, n, variable(`${n}_0`)), e);
  return names.reduce((x, n, i) => substitute(x, `${n}_0`, by[i]), held);
}
export const sum = (list: readonly Expr[]) => list.reduce((a, b) => bin("+", a, b), num(0) as Expr);

/** √(a² + b² + …) of functions of the letters in `point`, which says what is positive. */
export function lengthOf(v: readonly Expr[], point: Env): { square: Expr; root: Expr } {
  const square = neat(sum(v.map((x) => bin("^", x, num(2)))));
  if (!hasVariable(square)) return { square, root: constant(Math.sqrt(evaluate(square, {}))) };
  let use = square;
  // c − c·cos u = 2c·sin²(u/2)
  const ts = termsOf(square);
  if (ts.length === 2) {
    const flat = ts.find((t) => !hasVariable(t));
    const w = ts.map((t) => factorsOf(t)).find((f) => f.items.length === 1 && f.items[0].power === 1 && f.items[0].base.t === "call" && f.items[0].base.fn === "cos");
    if (flat && w) {
      const c = evaluate(flat, {});
      const half = tidy(scaled(0.5, (w.items[0].base as Extract<Expr, { t: "call" }>).args[0]));
      if (Math.abs(c + w.c) < 1e-12) use = scaled(2 * c, bin("^", call("sin", half), num(2)));
      if (Math.abs(c - w.c) < 1e-12) use = scaled(2 * c, bin("^", call("cos", half), num(2)));
    }
  }
  const root = simplify(call("sqrt", use), point);
  return { square, root: agree(root, call("sqrt", square), point) ? root : call("sqrt", square) };
}
const agree = (a: Expr, b: Expr, point: Env) => [0.97, 1, 1.02].every((k) => {
  const at = Object.fromEntries(Object.entries(point).map(([n, v]) => [n, v * k]));
  return Math.abs(evaluate(a, at) - evaluate(b, at)) < 1e-8 * (1 + Math.abs(evaluate(b, at)));
});

// ---------- numbers ----------

const N = 24;
/** Gauss–Legendre points and weights on (0, 1). */
const NODES: [number, number][] = Array.from({ length: N }, (_, i) => {
  let x = Math.cos((Math.PI * (i + 0.75)) / (N + 0.5));
  let d = 1;
  for (let k = 0; k < 50; k++) {
    let [p, q] = [1, 0];
    for (let j = 1; j <= N; j++) [p, q] = [((2 * j - 1) * x * p - (j - 1) * q) / j, p];
    d = (N * (x * p - q)) / (x * x - 1);
    x -= p / d;
  }
  return [(x + 1) / 2, 1 / ((1 - x * x) * d * d)];
});
/** ∫ over (a, b) by a fixed rule, in `pieces` parts: fast enough for three integrals inside each other. */
export function rule(f: (x: number) => number, a: number, b: number, pieces = 1): number {
  let s = 0;
  const h = (b - a) / pieces;
  for (let k = 0; k < pieces; k++) for (const [x, w] of NODES) s += w * h * f(a + (k + x) * h);
  return s;
}
export const close = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps * (1 + Math.abs(a) + Math.abs(b));
