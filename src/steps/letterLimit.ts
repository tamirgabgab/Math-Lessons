import { factorsOf, isExp, itemExpr, type Item } from "../analysis/factors";
import { constant, hasVariable, scaled, termsOf, total } from "../analysis/poly";
import { bin, call, derive, evaluate, num, substitute, variable, type Env, type Expr } from "../investigate/expr";
import { checkLimit } from "../investigate/numeric";
import { byPower, whole, World } from "../letters/world";
import { nothing } from "./ring";
import { fraction, isSum, isZero, Notes, NoWay, parts, tex, wrapped, type Solved } from "./common";
import type { LimitInput } from "./limit";
import { fractionOf, lettersIn, masked, tidy } from "./masks";

/**
 * Limits where other letters stay in the answer: lim sin(ax)/sin(bx), and the difference quotient of a function.
 * An answer is an expression, and it is checked at several values of the letters.
 */
type Bin = Extract<Expr, { t: "bin" }>;
const E: Expr = { t: "const", name: "e" };
const id = (e: Expr) => JSON.stringify(e);
const one = (e: Expr) => e.t === "num" && e.v === 1;
const uses = (e: Expr, v: string) => lettersIn(e).has(v);
const product = (list: readonly Expr[]): Expr => list.reduce((a, b) => bin("*", a, b), num(1) as Expr);
const minusOne = (e: Expr): Expr => (e.t === "neg" ? e.a : e.t === "num" ? num(-e.v) : { t: "neg", a: e });

export interface Place { v: string; to: Expr | typeof Infinity | -1; side: 1 | -1 | null }

/** Values of the letters for the checks: positive ones first, because roots and logarithms need them. */
const VALUES = [[1.3, 0.7, 2.1, 1.7, 0.4], [0.6, 1.9, 0.8, 2.6, 1.2], [2.2, 1.1, 1.5, 0.9, 3.1], [0.35, 0.45, 0.62, 0.28, 0.81], [-1.4, 0.8, -0.6, 1.2, -2.3], [0.9, -1.7, 1.6, -0.4, 0.5], [-0.7, -1.2, -2.4, -1.5, 1.8]];
export const envsFor = (letters: readonly string[]): Env[] => VALUES.map((row) => Object.fromEntries(letters.map((l, i) => [l, row[i % row.length] + Math.floor(i / row.length) * 0.17])));

/** A function that behaves like a power of u when u goes to 0. */
interface Known { u: Expr; power: number; c: Expr; why: string }
function known(e: Expr): Known | null {
  if (e.t === "call") {
    const u = e.args[0];
    if (e.fn === "sin") return { u, power: 1, c: num(1), why: "\\lim_{u\\to 0}\\frac{\\sin u}{u}=1" };
    if (e.fn === "tan") return { u, power: 1, c: num(1), why: "\\lim_{u\\to 0}\\frac{\\tan u}{u}=1" };
    if (e.fn === "asin") return { u, power: 1, c: num(1), why: "\\lim_{u\\to 0}\\frac{\\arcsin u}{u}=1" };
    if (e.fn === "atan") return { u, power: 1, c: num(1), why: "\\lim_{u\\to 0}\\frac{\\arctan u}{u}=1" };
    if (e.fn === "ln") {
      const rest = without(e.args[0], num(1));
      return rest && { u: rest, power: 1, c: num(1), why: "\\lim_{u\\to 0}\\frac{\\ln\\left(1+u\\right)}{u}=1" };
    }
    return null;
  }
  if (!isSum(e)) return null;
  // e^u − 1, a^u − 1
  const rest = without(e, num(-1));
  if (rest) {
    const w = isExp(rest);
    if (w) return { u: w, power: 1, c: num(1), why: "\\lim_{u\\to 0}\\frac{e^u-1}{u}=1" };
    if (rest.t === "bin" && rest.op === "^" && !(rest.b.t === "num")) return { u: rest.b, power: 1, c: call("ln", rest.a), why: `\\lim_{u\\to 0}\\frac{${tex(rest.a)}^u-1}{u}=\\ln ${tex(rest.a)}` };
  }
  const wave = without(e, num(1));
  const inner = wave?.t === "neg" ? wave.a : null;
  if (inner?.t === "call" && inner.fn === "cos") return { u: inner.args[0], power: 2, c: bin("/", num(1), num(2)), why: "\\lim_{u\\to 0}\\frac{1-\\cos u}{u^2}=\\frac{1}{2}" };
  return null;
}
/** e − c, when c is one of its terms. */
function without(e: Expr, c: Expr): Expr | null {
  const list = termsOf(e);
  const i = list.findIndex((t) => id(t) === id(c));
  return i < 0 || list.length < 2 ? null : total(list.filter((_, j) => j !== i));
}

/** F(A) − F(B) as a product, for the functions of the table. `w` is A − B. */
export function difference(e: Expr, main: string): { by: Expr; why: string } | null {
  const list = termsOf(e);
  if (list.length !== 2) return null;
  // sin(π/6) has no variable, but it is still a sine
  const f = list.map((t) => { const all = factorsOf(t); const own = t.t === "neg" ? t.a : t; return all.items.length ? all : { c: t.t === "neg" ? -1 : 1, items: [{ base: own, power: 1 }] }; });
  const pick = (x: { items: Item[] }) => x.items.find((i) => i.power === 1 && ((i.base.t === "call" && /^(sin|cos|tan|ln|lg|log|cbrt|nroot)$/.test(i.base.fn)) || isExp(i.base) || (i.base.t === "bin" && i.base.op === "^" && hasVariable(i.base.b))));
  const [p, q] = f.map(pick);
  if (!p || !q || f.some((x) => x.items.length !== 1) || Math.abs(f[0].c + f[1].c) > 1e-12) return null;
  const [first, second, c] = f[0].c > 0 ? [p.base, q.base, f[0].c] : [q.base, p.base, f[1].c];
  const T = (x: Expr) => tidy(x, main);
  const half = (x: Expr) => T(bin("/", x, num(2)));
  const ea = isExp(first) ?? (first.t === "bin" ? first.b : null);
  const eb = isExp(second) ?? (second.t === "bin" ? second.b : null);
  if (ea && eb) {
    const base = isExp(first) ? E : (first as Bin).a;
    if (id(base) !== id(isExp(second) ? E : (second as Bin).a)) return null;
    return { by: scaled(c, bin("*", second, bin("-", bin("^", base, T(bin("-", ea, eb))), num(1)))), why: "מוציאים גורם משותף: $a^{m+n}=a^m\\cdot a^n$" };
  }
  if (first.t !== "call" || second.t !== "call" || first.fn !== second.fn) return null;
  const k = first.fn === "nroot" ? 0 : first.args.length - 1;
  const [A, B] = [first.args[k], second.args[k]];
  const w = T(bin("-", A, B));
  if (first.fn === "sin") return { by: scaled(2 * c, bin("*", call("sin", half(w)), call("cos", half(bin("+", A, B))))), why: "הנוסחה להפרש סינוסים: $\\sin\\alpha-\\sin\\beta=2\\sin\\frac{\\alpha-\\beta}{2}\\cos\\frac{\\alpha+\\beta}{2}$" };
  if (first.fn === "cos") return { by: scaled(-2 * c, bin("*", call("sin", half(w)), call("sin", half(bin("+", A, B))))), why: "הנוסחה להפרש קוסינוסים: $\\cos\\alpha-\\cos\\beta=-2\\sin\\frac{\\alpha-\\beta}{2}\\sin\\frac{\\alpha+\\beta}{2}$" };
  if (first.fn === "tan") return { by: scaled(c, bin("/", call("sin", w), bin("*", call("cos", A), call("cos", B)))), why: "כותבים טנגנס כסינוס חלקי קוסינוס, ומשתמשים בנוסחה: $\\tan\\alpha-\\tan\\beta=\\frac{\\sin\\left(\\alpha-\\beta\\right)}{\\cos\\alpha\\cos\\beta}$" };
  if (first.fn === "cbrt" || (first.fn === "nroot" && id(first.args[1]) === id(num(3)) && id(second.args[1]) === id(num(3)))) return { by: scaled(c, bin("/", w, total([bin("^", first, num(2)), bin("*", first, second), bin("^", second, num(2))]))), why: "כופלים בביטוי המשלים להפרש חזקות שלישיות: $a-b=\\frac{a^3-b^3}{a^2+ab+b^2}$" };
  // a logarithm, in any base: through ln
  const base = first.fn === "lg" ? num(10) : first.fn === "log" && k ? first.args[0] : null;
  const ln = call("ln", bin("+", num(1), T(bin("/", w, B))));
  return { by: scaled(c, base ? bin("/", ln, call("ln", base)) : ln), why: `הפרש לוגריתמים הוא לוגריתם של המנה: $\\ln a-\\ln b=\\ln\\frac{a}{b}$${base ? ", ועוברים לבסיס $e$" : ""}` };
}

export class LetterLimit {
  private fresh = true;
  private rounds = 0;
  private envs: Env[];
  used = false;
  constructor(private place: Place, private main: string, public notes = new Notes(), private hopital = true, private prefix = "") {
    this.envs = envsFor(["a", "b", "c", "d", "h", "k", "m", "n", "t", "x", "y"]);
  }
  private T = (e: Expr) => tidy(e, this.main);
  private get v() { return this.place.v; }

  private lim(body: string) {
    const { to, side } = this.place;
    const goes = typeof to === "number" ? (to < 0 ? "-\\infty" : "\\infty") : `${tex(to)}${side ? `^{${side > 0 ? "+" : "-"}}` : ""}`;
    return `\\lim_{${this.v}\\to ${goes}}${body.startsWith("\\left(") ? "" : " "}${body}`;
  }
  private line(why: string, latex: string) {
    this.notes.say(why, `${this.fresh ? this.prefix : "="}${latex}`);
    this.fresh = false;
  }
  write(why: string, e: Expr, body = isSum(e) || e.t === "neg" ? `\\left(${tex(e)}\\right)` : tex(e)) {
    this.line(why, this.lim(body));
  }
  end(why: string, e: Expr, before = ""): Expr {
    const out = tex(e);
    this.line(why, before && before !== out ? `${before}=${out}` : out);
    return e;
  }
  restart(prefix = "") {
    this.fresh = true;
    this.prefix = prefix;
  }

  // ---------- numbers ----------

  /** The value of e near the point, when the letters have these values. */
  private near(e: Expr, env: Env, d: number): number {
    const { to, side } = this.place;
    const x = typeof to === "number" ? to * 1e4 * (to < 0 ? 1 : 0) + (to < 0 ? 0 : 1e4) : evaluate(to, env) + (side ?? 1) * d;
    return evaluate(e, { ...env, [this.v]: x });
  }
  /** What e goes to: 0, a number, or something else (null). */
  private goes(e: Expr): "zero" | "number" | null {
    const seen = this.envs.flatMap((env) => {
      const ys = [1e-3, 1e-5].map((d) => this.near(e, env, d));
      return ys.every(Number.isFinite) ? [ys] : [];
    });
    if (!seen.length) return null;
    if (seen.every(([a, b]) => (Math.abs(b) < 0.05 && Math.abs(b) <= Math.abs(a) * 0.4 + 1e-14) || Math.abs(b) < Math.abs(a) * 0.02)) return "zero";
    return seen.every(([a, b]) => Math.abs(a - b) < 0.05 * (1 + Math.abs(b)) && Math.abs(b) < 1e4) ? "number" : null;
  }
  /** e with the point in place of the variable, when e is continuous there. */
  put(e: Expr): Expr | null {
    if (!uses(e, this.v)) return this.T(e);
    const { to } = this.place;
    if (typeof to === "number") return null;
    let out: Expr;
    try { out = this.T(substitute(e, this.v, to)); } catch { return null; }
    let seen = 0;
    for (const env of this.envs) {
      const [y, z] = [evaluate(out, env), this.near(e, env, 1e-6)];
      if (!Number.isFinite(z)) continue;
      if (!Number.isFinite(y) || Math.abs(y - z) > 1e-3 * (1 + Math.abs(y) + Math.abs(z))) return null;
      seen++;
    }
    return seen > 1 ? out : null;
  }

  // ---------- the way ----------

  /** The limit of f, which is already written. null when no way was found. */
  go(f: Expr): Expr | null {
    if (++this.rounds > 14) return null;
    if (!uses(f, this.v)) return this.end("הביטוי לא תלוי במשתנה", this.T(f));
    if (typeof this.place.to === "number") return this.far(f);
    const value = this.put(f);
    if (value) return this.end(`מציבים $${this.v}=${tex(this.place.to)}$`, value, !isZero(this.place.to) && tex(substitute(f, this.v, this.place.to)).length < 60 ? tex(substitute(f, this.v, this.place.to)) : "");
    return this.power(f) ?? this.rewritten(f) ?? this.conjugate(f) ?? this.common(f) ?? this.algebraic(f) ?? (this.hopital ? this.rule(f) : null);
  }

  private split(f: Expr) {
    const { c, items } = factorsOf(f);
    return { c, up: items.filter((i) => i.power > 0), down: items.filter((i) => i.power < 0).map((i) => ({ ...i, power: -i.power })) };
  }
  private over(c: number, up: readonly Expr[], down: readonly Expr[]): Expr {
    const q = fraction(c, 200) ?? [c, 1];
    if (q[1] > 1) return this.over(q[0], up, [num(q[1]), ...down]);
    const top = up.length ? scaled(c, product(up)) : constant(c);
    return down.length ? (top.t === "neg" ? { t: "neg", a: bin("/", top.a, product(down)) } : bin("/", top, product(down))) : top;
  }

  /** A difference of two sines, powers or logarithms that goes to 0. */
  private rewritten(f: Expr): Expr | null {
    const { c, up, down } = this.split(f);
    for (const list of [up, down]) {
      const i = list.findIndex((x) => isSum(x.base) && x.power === 1 && this.goes(x.base) === "zero" && !known(x.base));
      if (i < 0) continue;
      const d = difference(list[i].base, this.main);
      if (!d) continue;
      const swap = (l: Item[]) => l.map((x, j) => (l === list && j === i ? d.by : itemExpr(x)));
      const next = this.over(c, swap(up), swap(down));
      this.write(d.why, next);
      return this.go(next);
    }
    return null;
  }

  /** (√p − √q) is multiplied by (√p + √q). */
  private conjugate(f: Expr): Expr | null {
    const { c, up, down } = this.split(f);
    for (const list of [up, down]) {
      const i = list.findIndex((x) => isSum(x.base) && x.power === 1 && termsOf(x.base).length === 2 && parts(x.base, (y) => y.t === "call" && y.fn === "sqrt" && uses(y, this.v)).length > 0 && this.goes(x.base) === "zero");
      if (i < 0) continue;
      const [a, b] = termsOf(list[i].base);
      const other = total([a, minusOne(b)]);
      let square: Expr;
      try { square = this.T(bin("-", bin("^", a, num(2)), bin("^", minusOne(b), num(2)))); } catch { return null; }
      const [top, bottom] = [up, down].map((l) => l.map((x, j) => (l === list && j === i ? square : itemExpr(x))));
      (list === up ? bottom : top).push(other);
      this.notes.aside("כדי להיפטר מהשורשים מכפילים ומחלקים בביטוי הצמוד: $\\left(A-B\\right)\\left(A+B\\right)=A^2-B^2$", `\\cdot\\frac{${tex(other)}}{${tex(other)}}`);
      const next = this.over(c, top, bottom);
      this.write("במכפלה בצמוד השורשים נעלמים", next);
      return this.go(next);
    }
    return null;
  }

  /** The known limits: sin u/u, (e^u − 1)/u, ln(1 + u)/u, (1 − cos u)/u². */
  private common(f: Expr): Expr | null {
    const { c, up, down } = this.split(f);
    const all = [...up, ...down.map((i) => ({ ...i, power: -i.power }))];
    const found = all.map((i) => { const k = uses(i.base, this.v) && this.goes(i.base) === "zero" ? known(i.base) : null; return k && uses(k.u, this.v) && this.goes(k.u) === "zero" ? k : null; });
    if (!found.some(Boolean)) return null;
    if (all.some((i, j) => !found[j] && parts(i.base, (x) => x.t === "call" && !/^(sqrt|abs)$/.test(x.fn) && uses(x, this.v)).length > 0 && this.goes(i.base) !== "number")) return null;
    const rest: Expr[] = [];
    const shown: string[] = [];
    const values: Expr[] = [constant(c)];
    all.forEach((i, j) => {
      const k = found[j];
      if (!k) { rest.push(itemExpr(i)); return; }
      const by = k.power === 1 ? k.u : bin("^", k.u, num(k.power));
      const n = Math.abs(i.power);
      const body = i.power > 0 ? `\\frac{${tex(i.base)}}{${tex(by)}}` : `\\frac{${tex(by)}}{${tex(i.base)}}`;
      shown.push(n === 1 ? body : `\\left(${body}\\right)^{${n}}`);
      rest.push(bin("^", by, num(i.power)));
      values.push(bin("^", k.c, num(i.power)));
    });
    let left: Expr;
    try { left = this.T(bin("*", constant(c), product(rest))); } catch { return null; }
    const rests = one(left) ? "" : `\\cdot ${wrapped(left)}`;
    // a single known limit, such as sin(h)/h, needs no preparation
    if (shown.length > 1 || rests || c !== 1) this.write("מביאים לצורה של הגבולות הידועים, ומה שנשאר מצטמצם", f, `${shown.join("\\cdot ")}${rests}`);
    const value = uses(left, this.v) ? this.put(left) : left;
    if (!value) return null;
    const constants = values.slice(1).map((x) => this.T(x));
    const out = this.T(bin("*", value, product(constants)));
    const whys = [...new Set(found.flatMap((k) => (k ? [`$${k.why}$`] : [])))];
    const middle = `${constants.map((x) => (isSum(x) ? `\\left(${tex(x)}\\right)` : tex(x))).join("\\cdot ")}${one(value) ? "" : `\\cdot ${wrapped(value)}`}`;
    return this.end(`${whys.length > 1 ? "הגבולות הידועים" : "הגבול הידוע"}: ${whys.join(", ")}${uses(left, this.v) ? `. בשאר מציבים $${this.v}=${tex(this.place.to as Expr)}$` : ""}`, out, middle);
  }

  /** Letters and powers only: open, take out what goes to zero, and cancel. */
  private algebraic(f: Expr): Expr | null {
    if (parts(f, (x) => (x.t === "call" && !/^(sqrt|cbrt|nroot)$/.test(x.fn) && uses(x, this.v)) || (x.t === "bin" && x.op === "^" && uses(x.b, this.v))).length) return null;
    const { c, up, down } = this.split(f);
    let short: Expr;
    try { short = this.T(f); } catch { return null; }
    if (!this.put(short)) return null;
    const top = this.over(c, up.map(itemExpr), []);
    const bottom = product(down.map(itemExpr));
    const over = (x: string) => (one(bottom) ? x : `\\frac{${x}}{${tex(bottom)}}`);
    // a sum on top: the brackets are opened, and what is left has a common factor
    if (up.some((i) => isSum(i.base))) {
      let shown = termsOf(top).length;
      const fractions = parts(top, (x) => x.t === "bin" && x.op === "/" && uses(x.b, this.v)).length > 0;
      if (!fractions && parts(top, (x) => x.t === "bin" && (x.op === "^" || x.op === "*") && isSum(x.a)).length) {
        // every bracket by itself, before the terms are collected
        const open = total(termsOf(top).map((t) => { const m = masked(t, this.main); return m.back(m.W.writeRing(m.f.n)); }));
        if (tex(open) !== tex(top) && tex(open).length < 150) { this.write("פותחים סוגריים", f, over(tex(open))); shown = termsOf(open).length; }
      }
      const { W, f: t, back } = masked(top, this.v);
      const opened = back(W.write({ n: t.n, d: t.d }));
      const ring = back(W.writeRing(t.n));
      if (fractions) this.write("מכנה משותף במונה, ומכנסים איברים", f, over(tex(opened)));
      else if (termsOf(ring).length < shown) this.write("מכנסים איברים דומים", f, over(tex(ring)));
      const factored = fractionOf(top, this.v, "factored");
      const nice = factored.t === "bin" && factored.op === "/" && one(factored.b) ? factored.a : factored;
      if (!fractions && tex(nice) !== tex(ring)) this.write("מוציאים גורם משותף", f, over(tex(nice)));
    }
    if (tex(short) === tex(f)) return null;
    this.write("מצמצמים", short);
    return this.go(short);
  }

  /** (1 + u)^w with u → 0 and w → ∞ */
  private power(f: Expr): Expr | null {
    if (!(f.t === "bin" && f.op === "^" && uses(f.a, this.v) && uses(f.b, this.v))) return null;
    const u = this.T(bin("-", f.a, num(1)));
    if (typeof this.place.to !== "number" && this.goes(u) !== "zero") return null;
    const w = this.T(bin("*", f.b, u));
    this.notes.aside("הבסיס שואף ל-1 והמעריך לאינסוף: הצורה $1^\\infty$. הגבול הידוע", "\\lim_{u\\to 0}\\left(1+u\\right)^{\\frac{1}{u}}=e");
    this.write("כותבים את המעריך כך שיופיע $\\frac{1}{u}$", f, `\\left[\\left(${tex(f.a)}\\right)^{${tex(this.T(bin("/", num(1), u)))}}\\right]^{${tex(w)}}`);
    const value = this.quiet(w);
    if (!value) return null;
    return this.end(`הסוגריים המרובעים שואפים ל-$e$, והמעריך ל-$${tex(value)}$`, bin("^", E, value));
  }
  private quiet(e: Expr): Expr | null {
    return new LetterLimit(this.place, this.main, new Notes(), this.hopital).go(e);
  }

  /** The variable goes to infinity. */
  private far(f: Expr): Expr | null {
    const up = (this.place.to as number) > 0;
    const p = this.power(f);
    if (p) return p;
    const roots = parts(f, (x) => x.t === "call" && x.fn === "sqrt" && uses(x, this.v));
    if (parts(f, (x) => (x.t === "call" && x.fn !== "sqrt" && uses(x, this.v)) || (x.t === "bin" && x.op === "^" && uses(x.b, this.v))).length) return null;
    if (!roots.length) {
      const { W, f: q, back } = masked(f, this.v);
      const [n, d] = [byPower(q.n, 0), byPower(q.d, 0)];
      const [i, j] = [n.length - 1, d.length - 1];
      const lead = back(W.write(W.div({ n: n[i], d: whole(1) }, { n: d[j], d: whole(1) })));
      const joined = back(W.write(q));
      if (tex(joined) !== tex(f) && !(f.t === "bin" && f.op === "/" && !isSum(f))) this.write("כותבים כשבר אחד", joined);
      if (j > 0) {
        const divided = (r: typeof n) => total(r.map((x, k) => {
          const e = back(W.writeRing(x));
          const minus = e.t === "neg" || (e.t === "num" && e.v < 0);
          const by = k === j ? (minus ? minusOne(e) : e) : bin(k > j ? "*" : "/", minus ? minusOne(e) : e, bin("^", variable(this.v), num(Math.abs(k - j))));
          return nothing(x) ? num(0) : minus ? minusOne(by) : by;
        }).reverse());
        this.write(`מחלקים את המונה ואת המכנה בחזקה הגבוהה שבמכנה, $${j === 1 ? this.v : `${this.v}^{${j}}`}$`, f, `\\frac{${tex(divided(n))}}{${tex(divided(d))}}`);
      }
      if (i < j) return this.end("המונה שואף לאפס, והמכנה למספר", num(0));
      if (i === j) return this.end(`כל מחובר מהצורה $\\frac{c}{${this.v}^k}$ שואף לאפס, ונשאר יחס המקדמים`, lead);
      const c = evaluate(lead, {});
      if (Number.isNaN(c)) throw new NoWay(`החזקה במונה גבוהה מזו שבמכנה, ולכן הגבול אינסופי. הסימן שלו תלוי בסימן של $${tex(lead)}$`);
      const plus = c > 0 === (up || (i - j) % 2 === 0);
      return this.end("החזקה במונה גבוהה מזו שבמכנה, ולכן הגבול אינסופי", num(plus ? Infinity : -Infinity));
    }
    // √(x² + ax) − x
    const { c, up: tops, down } = this.split(f);
    const i = tops.findIndex((x) => isSum(x.base) && x.power === 1 && termsOf(x.base).length === 2 && parts(x.base, (y) => y.t === "call" && y.fn === "sqrt").length);
    let g = f;
    if (i >= 0 && !down.some((x) => isSum(x.base))) {
      const [a, b] = termsOf(tops[i].base);
      const other = total([a, minusOne(b)]);
      const square = this.T(bin("-", bin("^", a, num(2)), bin("^", b, num(2))));
      this.notes.aside("הצורה היא $\\infty-\\infty$, ולכן מכפילים ומחלקים בביטוי הצמוד", `\\cdot\\frac{${tex(other)}}{${tex(other)}}`);
      g = this.over(c, tops.map((x, j) => (j === i ? square : itemExpr(x))), [...down.map(itemExpr), other]);
      this.write("במכפלה בצמוד השורשים נעלמים", g);
    }
    // x = 1/s, with s > 0
    const s = "s";
    const letters = [...lettersIn(g)].filter((x) => x !== this.v && x !== s).sort();
    const W = new World("_", [s, ...letters], 1);
    W.samples = [0.1, 0.02].flatMap((y) => envsFor(letters).map((env) => ({ ...env, [s]: y })));
    const q = W.read(substitute(g, this.v, bin("/", num(up ? 1 : -1), variable(s))));
    const shown = underOne(W.write(q), s, this.v, up);
    this.write(`מוציאים את $${this.v}$ מהשורש ומחלקים בו את המונה ואת המכנה${up ? "" : ` ($${this.v}$ שלילי, ולכן $\\sqrt{${this.v}^2}=-${this.v}$)`}`, shown);
    try {
      return this.end(`כל מחובר מהצורה $\\frac{c}{${this.v}}$ שואף לאפס`, W.write(W.put(q, W.slot(s), W.zero)));
    } catch {
      return null;
    }
  }

  /** L'Hôpital's rule, with the letters as constants. */
  private rule(f: Expr): Expr | null {
    const { c, up, down } = this.split(f);
    const [top, bottom] = [this.over(c, up.map(itemExpr), []), product(down.map(itemExpr))];
    if (!down.length || this.goes(top) !== "zero" || this.goes(bottom) !== "zero") return null;
    let next: Expr;
    try {
      const [a, b] = [top, bottom].map((x) => this.T(derive(x, this.v)));
      next = bin("/", a, b);
      this.used = true;
      this.write(`מתקבל $\\frac{0}{0}$. כלל לופיטל: גוזרים את המונה ואת המכנה לפי $${this.v}$, והאותיות האחרות הן קבועים`, next);
    } catch {
      return null;
    }
    return this.go(next);
  }
}

/** a·s with s = 1/x is written a/x. */
function underOne(e: Expr, s: string, v: string, up: boolean): Expr {
  const over = (a: Expr, k: number): Expr => { const q = bin("/", a, bin("^", variable(v), num(k))); return up || k % 2 === 0 ? q : minusOne(q); };
  const go = (x: Expr): Expr => {
    if (x.t === "var") return x.name === s ? over(num(1), 1) : x;
    if (x.t === "neg") return minusOne(go(x.a));
    if (x.t === "call") return { ...x, args: x.args.map(go) };
    if (x.t !== "bin") return x;
    if (isSum(x)) return total(termsOf(x).map(go));
    const { c, items } = factorsOf(x);
    const own = items.find((i) => i.base.t === "var" && i.base.name === s && Number.isInteger(i.power) && i.power > 0);
    if (own && x.op !== "/") return over(scaled(c, product(items.filter((i) => i !== own).map((i) => go(itemExpr(i))))), own.power);
    return { ...x, a: go(x.a), b: go(x.b) };
  };
  return go(e);
}

/** Does the value fit at several values of the letters? */
export function agrees(f: Expr, place: Place, value: Expr): boolean {
  const letters = [...new Set([...lettersIn(f), ...lettersIn(value), ...(typeof place.to === "number" ? [] : lettersIn(place.to))])].filter((x) => x !== place.v);
  let good = 0;
  let bad = 0;
  for (const env of envsFor(letters)) {
    const y = evaluate(value, env);
    const to = typeof place.to === "number" ? (place.to < 0 ? -Infinity : Infinity) : evaluate(place.to, env);
    const F = (x: number) => evaluate(f, { ...env, [place.v]: x });
    const sides: (1 | -1)[] = !Number.isFinite(to) ? [1] : place.side ? [place.side] : [1, -1];
    if (Number.isNaN(y) || sides.some((s) => Number.isNaN(F(Number.isFinite(to) ? to + s * 1e-3 : Math.sign(to) * 1e3)))) continue;
    if (sides.every((s) => checkLimit(F, to, s, y))) good++;
    else bad++;
  }
  return good > 1 && !bad;
}

export function solveLetterLimit(input: LimitInput): Solved & { usedRule: boolean } {
  const { f, v, to, side } = input;
  const letters = [...lettersIn(f), ...(typeof to === "number" ? [] : lettersIn(to))].filter((x) => x !== v);
  const s = new LetterLimit({ v, to, side }, letters.includes("x") ? "x" : v);
  s.write("הגבול", f);
  let value: Expr | null = null;
  try {
    value = s.go(f);
  } catch (e) {
    if (e instanceof NoWay && /הסימן/.test(e.message)) throw e;
  }
  if (!value) throw new NoWay("לא מצאתי דרך לחשב את הגבול הזה עם אותיות. אפשר להציב מספרים באותיות");
  const extra = letters.length ? "האותיות האחרות הן קבועים, והתוצאה נכונה כשהמכנים שמופיעים בה לא מתאפסים." : undefined;
  return { steps: s.notes.steps, answer: value.t === "num" && !Number.isFinite(value.v) ? (value.v > 0 ? "\\infty" : "-\\infty") : tex(value), verified: agrees(f, { v, to, side }, value), usedRule: s.used, note: extra };
}
