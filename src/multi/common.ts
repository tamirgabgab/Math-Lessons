import { collect, factorsOf, build, type Item } from "../analysis/factors";
import { hasVariable, scaled, termsOf, total } from "../analysis/poly";
import { expand, simplify } from "../analysis/simplify";
import { constant } from "../analysis/poly";
import { bin, derive, evaluate, isConstant, num, variable, type Env, type Expr } from "../investigate/expr";
import { assemble, cost, grouped, overOne } from "../steps/derivative";
import { fraction, gcd, isLong, tex as plain } from "../steps/common";
import { readIn } from "../stats/read";

/** Shared by the tools of functions of several variables. */

/** 4 − x² and not −x² + 4. */
function positiveFirst(e: Expr): Expr {
  if (e.t === "neg") return { t: "neg", a: positiveFirst(e.a) };
  if (e.t === "call") return { ...e, args: e.args.map(positiveFirst) };
  if (e.t !== "bin") return e;
  if (e.op !== "+" && e.op !== "-") return { ...e, a: positiveFirst(e.a), b: positiveFirst(e.b) };
  const ts = termsOf(e);
  const minus = (t: Expr): boolean => t.t === "neg" || (t.t === "num" && t.v < 0) || (t.t === "bin" && (t.op === "*" || t.op === "/") && minus(t.a));
  const i = ts.findIndex((t) => !minus(t));
  if (i < 1) return { ...e, a: positiveFirst(e.a), b: positiveFirst(e.b) };
  return total([...ts.slice(i), ...ts.slice(0, i).reverse()].map(positiveFirst));
}
/** θ is one letter in the tree, and a command in LaTeX. */
export const tex = (e: Expr) => plain(positiveFirst(e)).replace(/θ/g, "\\theta ").replace(/φ/g, "\\varphi ").replace(/ρ/g, "\\rho ").replace(/(?<![\w\\])y(\^\{\d+\})? x(\^\{\d+\})?(?![\w^])/g, (_, a = "", b = "") => `x${b} y${a}`);

const POINTS: Env[] = [[0.7, 1.3, 0.9], [1.9, 0.4, 2.2], [0.35, 2.6, 0.6], [-0.8, 1.7, 1.1], [1.2, -0.65, 0.45], [-1.45, -0.55, 1.6], [2.3, 1.15, -0.7], [0.15, 0.25, 0.3], [-0.3, 0.2, -0.25]].map(([x, y, z]) => ({ x, y, z, r: Math.abs(x), "θ": y, "φ": 0.3 + z * z / 3, "ρ": Math.abs(y), t: x + 0.05, u: x, v: y, w: z, C: 0.6 + x * x / 3 }));

/** Equal at every point where both are defined. */
export function same(f: Expr, g: Expr): boolean {
  let seen = 0;
  for (const p of POINTS) {
    const [a, b] = [evaluate(f, p), evaluate(g, p)];
    if (Number.isFinite(a) !== Number.isFinite(b)) return false;
    if (!Number.isFinite(a)) continue;
    if (Math.abs(a - b) > 1e-8 * (1 + Math.abs(a) + Math.abs(b))) return false;
    seen++;
  }
  return seen > 1;
}
/** Zero wherever it is defined. */
export const isNothing = (e: Expr) => {
  const ys = POINTS.map((p) => evaluate(e, p)).filter(Number.isFinite);
  return ys.length > 1 && ys.every((y) => Math.abs(y) < 1e-8);
};

/** Multiplied out, with equal terms joined. */
export const flat = (e: Expr): Expr => {
  const terms = expand(e);
  return collect(total(terms.length ? terms : [num(0)]), true);
};

/** A polynomial in x and y by its powers. null when e isn't one. */
type Poly2 = Map<string, number>;
function poly2(e: Expr): Poly2 | null {
  const out: Poly2 = new Map();
  for (const t of expand(e)) {
    const p = powersOf(t);
    if (!p || p.x < 0 || p.y < 0 || !Number.isInteger(p.x) || !Number.isInteger(p.y)) return null;
    const k = `${p.x},${p.y}`;
    out.set(k, (out.get(k) ?? 0) + p.c);
  }
  for (const [k, c] of out) if (Math.abs(c) < 1e-10) out.delete(k);
  return out;
}
const ordered = (p: Poly2) => [...p].map(([k, c]) => ({ x: Number(k.split(",")[0]), y: Number(k.split(",")[1]), c })).sort((a, b) => b.x - a.x || b.y - a.y);
/** a / b, when nothing is left. */
function divides(a: Expr, b: Expr): Expr | null {
  const [p, q] = [poly2(a), poly2(b)];
  if (!p || !q || !q.size) return null;
  const top = ordered(q);
  const out: Expr[] = [];
  for (let n = 0; p.size; n++) {
    const [m] = ordered(p);
    const [x, y, c] = [m.x - top[0].x, m.y - top[0].y, m.c / top[0].c];
    if (n > 40 || x < 0 || y < 0) return null;
    out.push(build(c, [{ base: variable("x"), power: x }, { base: variable("y"), power: y }].filter((i) => i.power)));
    for (const t of top) {
      const k = `${t.x + x},${t.y + y}`;
      const left = (p.get(k) ?? 0) - c * t.c;
      if (Math.abs(left) < 1e-10) p.delete(k);
      else p.set(k, left);
    }
  }
  return out.length ? total(out) : null;
}
const isSum = (e: Expr) => e.t === "bin" && (e.op === "+" || e.op === "-");
/** x(2x⁴ − 2y⁴)/(x² + y²)⁴ = 2x(x² − y²)/(x² + y²)³ */
function reduced(e: Expr): Expr {
  const f = factorsOf(overOne(e, "#"));
  let c = f.c;
  const items: Item[] = f.items.map((i) => ({ ...i }));
  for (const top of items.filter((i) => i.power === 1 && isSum(i.base))) for (const low of items.filter((i) => i.power < 0 && isSum(i.base))) {
    while (low.power < 0) {
      const q = divides(top.base, low.base);
      if (!q) break;
      top.base = q;
      low.power += 1;
    }
  }
  const out = items.map((i) => {
    if (!isSum(i.base) || !Number.isInteger(i.power)) return i;
    const terms = termsOf(i.base);
    const cs = terms.map((t) => (hasVariable(t) ? factorsOf(t).c : evaluate(t, {})));
    const g = cs.every(Number.isInteger) ? cs.reduce(gcd, 0) : 1;
    if (g > 1) c *= g ** i.power;
    return { base: g > 1 ? total(terms.map((t) => scaled(1 / g, t))) : i.base, power: i.power };
  });
  return assemble(c, out.filter((i) => i.power !== 0));
}

/** The shortest of the usual forms, among those that are really equal to e. */
export function tidy(e: Expr): Expr {
  if (!hasVariable(e)) return constant(evaluate(e, {}));
  const forms: Expr[] = [];
  for (const make of [() => flat(e), () => simplify(e, {}), () => grouped(e, "#"), () => overOne(e, "#"), () => overOne(simplify(e, {}), "#"), () => reduced(e)]) {
    try {
      const f = make();
      if (same(f, e)) forms.push(f);
    } catch {
      // that form isn't for this expression
    }
  }
  return forms.sort((a, b) => cost(a) - cost(b))[0] ?? e;
}

export const partial = (f: Expr, v: string): Expr => (isConstant(f, v) ? num(0) : tidy(derive(f, v)));

/** f(x,y)=…, z=…, or only the formula. */
export function readSurface(latex: string, vars: readonly string[] = ["x", "y"]): Expr {
  const body = latex.replace(/^\s*(?:[a-zA-Z]\s*(?:\\left)?\s*\([^()=]*\)|[zw])\s*=/, "");
  if (/=/.test(body)) throw new Error("כאן צריך פונקציה, בלי סימן שוויון באמצע");
  return readIn(body, vars, "none").e;
}
/** g(x,y) = c, as the expression g and the number c. */
export function readConstraint(latex: string): { g: Expr; c: number } {
  const sides = latex.split("=");
  if (sides.length !== 2 || !sides[1].trim()) throw new Error("האילוץ צריך להיות משוואה, למשל x^2+y^2=1");
  const [L, R] = sides.map((s) => readIn(s, ["x", "y"], "none").e);
  if (!hasVariable(R)) return { g: L, c: evaluate(R, {}) };
  const all = flat(bin("-", L, R));
  const terms = termsOf(all);
  const free = terms.filter((t) => !hasVariable(t)).reduce((s, t) => s + evaluate(t, {}), 0);
  const rest = terms.filter(hasVariable);
  if (!rest.length) throw new Error("האילוץ לא תלוי ב-x וב-y");
  return { g: total(rest), c: -free || 0 };
}

const E1: Expr = { t: "const", name: "e" };
const exponentOf = (x: Expr): number | null => (x.t === "const" && x.name === "e" ? 1 : x.t === "bin" && x.op === "^" && x.a.t === "const" && x.a.name === "e" ? evaluate(x.b, {}) : null);
/** 53.59815 is close to a fraction with a large denominator, and isn't one. */
const rational = (v: number) => {
  const f = fraction(v);
  return f && Math.abs(v * f[1] - f[0]) < 1e-12 * Math.max(1, Math.abs(f[0])) ? f : null;
};

/** A number without letters as Σ c·(π, √2, ln 3, e²…), with a fraction c in every term. null when a decimal is left. */
export function exactly(e: Expr): Expr | null {
  const sum = new Map<string, { c: number; rest: Expr[] }>();
  const add = (first: number, found: Expr[]) => {
    // √2·√2 = 2
    let c = first;
    const given: Expr[] = [];
    for (const x of found) {
      const i = x.t === "call" && x.fn === "sqrt" ? given.findIndex((y) => JSON.stringify(y) === JSON.stringify(x)) : -1;
      if (i < 0) given.push(x);
      else { c *= evaluate(x, {}) ** 2; given.splice(i, 1); }
    }
    c = Math.abs(c - Math.round(c)) < 1e-12 * Math.abs(c) ? Math.round(c) : c;
    // e⁴·e⁻² is one power
    const powers = given.map(exponentOf);
    const joined = powers.reduce<number>((s, p) => s + (p ?? 0), 0);
    const rest = powers.filter((p) => p !== null).length > 1 ? [...given.filter((_, i) => powers[i] === null), ...(Math.abs(joined) < 1e-12 ? [] : [joined === 1 ? E1 : bin("^", E1, constant(joined))])] : given;
    const all = rest.map((r) => ({ r, id: JSON.stringify(r) })).sort((a, b) => a.id.length - b.id.length || (a.id < b.id ? -1 : 1)).map((x) => x.r);
    const id = JSON.stringify(all);
    sum.set(id, { c: (sum.get(id)?.c ?? 0) + c, rest: all });
  };
  type Product = { c: number; rest: Expr[] };
  /** e as a sum of products. */
  const go = (x: Expr): Product[] | null => {
    const v = evaluate(x, {});
    if (!Number.isFinite(v)) return null;
    if (Math.abs(v) < 1e-13) return [];
    if (rational(v)) return [{ c: v, rest: [] }];
    if (x.t === "neg") return go(x.a)?.map((p) => ({ ...p, c: -p.c })) ?? null;
    if (x.t === "const") return [{ c: 1, rest: [x] }];
    if (x.t === "bin") {
      const [a, b] = [go(x.a), go(x.b)];
      if (x.op === "+" || x.op === "-") return a && b && [...a, ...b.map((p) => ({ ...p, c: x.op === "-" ? -p.c : p.c }))];
      if (x.op === "*") return a && b && a.flatMap((p) => b.map((q) => ({ c: p.c * q.c, rest: [...p.rest, ...q.rest] })));
      if (x.op === "/" && a && b && b.length === 1 && !b[0].rest.length) return a.map((p) => ({ ...p, c: p.c / b[0].c }));
      const n = evaluate(x.b, {});
      if (x.op === "^" && (n === 2 || n === 3) && a && a.length === 1) return [{ c: a[0].c ** n, rest: Array.from({ length: n }, () => a[0].rest).flat() }];
      const base = x.a;
      if (x.op === "^" && base.t === "const" && base.name === "e" && fraction(evaluate(x.b, {}))) return [{ c: 1, rest: [bin("^", base, constant(evaluate(x.b, {})))] }];
    }
    const known = constant(v);
    if (!isLong(plain(known)) && JSON.stringify(known) !== JSON.stringify(x)) return known.t === "call" ? [{ c: 1, rest: [known] }] : go(known);
    if (x.t === "call" && (x.fn === "sqrt" || fraction(evaluate(x.args[0], {})))) return [{ c: 1, rest: [{ ...x, args: x.args.map((a) => constant(evaluate(a, {}))) }] }];
    return null;
  };
  const all = go(e);
  if (!all) return null;
  for (const p of all) add(p.c, p.rest);
  const terms = [...sum.values()].filter((t) => Math.abs(t.c) > 1e-12);
  if (terms.some((t) => !fraction(t.c))) return null;
  if (!terms.length) return num(0);
  // over one denominator, with the factors that all the terms share in front: π(e − 1)/4
  const q = terms.reduce((m, t) => {
    const [, k] = fraction(t.c)!;
    return (m * k) / gcd(m, k);
  }, 1);
  const g = terms.length > 1 ? terms.map((t) => Math.round(t.c * q)).reduce(gcd, 0) : 1;
  const lists = terms.map((t) => t.rest);
  const shared = terms.length > 1 ? lists[0].filter((r) => lists.every((l) => l.some((x) => same(x, r)))).slice(0, 1) : [];
  const inside = total(terms.map((t) => {
    const at = t.rest.findIndex((x) => shared.length && same(x, shared[0]));
    const rest = t.rest.filter((_, i) => i !== at);
    return rest.length ? scaled(Math.round(t.c * q) / g, product(rest)) : num(Math.round(t.c * q) / g);
  }));
  const front = [...(g > 1 ? [num(g)] : []), ...shared];
  const top = front.length ? bin("*", product(front), inside) : inside;
  return q === 1 ? top : top.t === "neg" ? { t: "neg", a: bin("/", top.a, num(q)) } : bin("/", top, num(q));
}
const product = (list: readonly Expr[]): Expr => {
  const out: { e: Expr; k: number }[] = [];
  for (const e of list) {
    const old = out.find((o) => JSON.stringify(o.e) === JSON.stringify(e));
    if (old) old.k++;
    else out.push({ e, k: 1 });
  }
  return out.map(({ e, k }) => (k > 1 ? bin("^", e, num(k)) : e)).reduce((p, q) => bin("*", p, q));
};

/** e as a number and the factors it is made of, each with whole coefficients. */
export function factorsIn(e: Expr): Item[] {
  const f = factorsOf(grouped(flat(e), "#"));
  return f.items.flatMap(({ base, power }) => {
    if (base.t !== "bin" || (base.op !== "+" && base.op !== "-")) return [{ base, power }];
    const small = primitivePart(base);
    const pair = quadraticForm(small) ?? grouping(small);
    return pair ? pair.map((b) => ({ base: b, power })) : [{ base: small, power }];
  });
}

/** The same expression up to a number, with whole coefficients that have no common factor. */
export function primitivePart(e: Expr): Expr {
  const terms = termsOf(flat(e));
  const cs = terms.map((t) => factorsOf(t).c);
  const fs = cs.map((c) => fraction(c));
  if (fs.some((f) => !f)) return e;
  const q = (fs as [number, number][]).reduce((m, [, d]) => (m * d) / gcd(m, d), 1);
  const g = (fs as [number, number][]).map(([n, d]) => (n * q) / d).reduce(gcd, 0) || 1;
  // the first term is positive
  const k = (cs[0] < 0 ? -1 : 1) * (q / g);
  return total(terms.map((t) => scaled(k, t)));
}

const powersOf = (t: Expr): { c: number; x: number; y: number } | null => {
  const f = factorsOf(t);
  const out = { c: f.c, x: 0, y: 0 };
  for (const i of f.items) {
    if (i.base.t !== "var" || (i.base.name !== "x" && i.base.name !== "y")) return null;
    out[i.base.name] = i.power;
  }
  return out;
};

/** ax² + bxy + cy² as two lines, when their slopes are fractions: x² − y² = (x − y)(x + y). */
function quadraticForm(e: Expr): [Expr, Expr] | null {
  const ts = termsOf(e).map(powersOf);
  if (ts.length < 2 || ts.some((t) => !t || t.x + t.y !== 2)) return null;
  const at = (x: number) => ts.find((t) => t!.x === x)?.c ?? 0;
  const [a, b, c] = [at(2), at(1), at(0)];
  if (!a) return null;
  const root = Math.sqrt(b * b - 4 * a * c);
  if (!(root > 1e-9) || !fraction(root)) return null;
  const line = (r: number) => primitivePart(total([{ t: "var", name: "x" }, scaled(-r, { t: "var", name: "y" })]));
  return [line((-b + root) / (2 * a)), line((-b - root) / (2 * a))];
}

/** xy + x − y − 1 = (x − 1)(y + 1) */
function grouping(e: Expr): [Expr, Expr] | null {
  for (const v of ["x", "y"]) {
    const ts = termsOf(e);
    const a = ts.filter((t) => !isConstant(t, v)).map((t) => {
      const f = factorsOf(t);
      const own = f.items.find((i) => i.base.t === "var" && i.base.name === v);
      return own && own.power === 1 && f.items.every((i) => i === own || isConstant(i.base, v)) ? build(f.c, f.items.filter((i) => i !== own)) : null;
    });
    const b = ts.filter((t) => isConstant(t, v));
    if (!b.length || a.length < 1 || a.some((t) => !t)) continue;
    const [A, B] = [total(a as Expr[]), total(b)];
    if (!hasVariable(A) || !hasVariable(B)) continue;
    const ks = [0.37, 1.21, 2.83, -0.77].map((t) => evaluate(B, { x: t, y: t }) / evaluate(A, { x: t, y: t }));
    if (ks.every((k) => Number.isFinite(k) && Math.abs(k - ks[0]) < 1e-9)) return [primitivePart(bin("+", { t: "var", name: v }, constant(ks[0]))), primitivePart(A)];
  }
  return null;
}

/** A sum of even powers, all with the same sign: 1 or −1. Otherwise 0. */
export function evenSign(e: Expr): number {
  const p = poly2(e);
  if (!p || !p.size) return 0;
  const signs = ordered(p).map((t) => (t.x % 2 || t.y % 2 ? 0 : Math.sign(t.c)));
  return signs.every((s) => s === signs[0]) ? signs[0] : 0;
}

/** e^…, or a sum of even powers with a positive number: never zero. */
export function positive(e: Expr): boolean {
  if (e.t === "bin" && e.op === "^" && e.a.t === "const") return true;
  if (e.t === "call" && (e.fn === "exp" || e.fn === "cosh")) return true;
  const ts = termsOf(e).map((t) => (hasVariable(t) ? factorsOf(t) : { c: evaluate(t, {}), items: [] }));
  return ts.length > 1 && ts.some((t) => !t.items.length) && ts.every((t) => t.c > 0 && t.items.every((i) => positive(i.base) || i.power % 2 === 0));
}
