import { termsOf, total } from "../analysis/poly";
import { factorsOf, build } from "../analysis/factors";
import { bin, evaluate, num, variable, type Env, type Expr } from "../investigate/expr";
import { LETTERS, ONE, World, type Frac } from "../letters/world";
import { isSum, parts, replacePart, tex as plain } from "../steps/common";
import { greek, namesOf } from "../steps/formula";
import { asNumber } from "../steps/ring";
import { tidy as shortest } from "../multi/common";

/** One side of an equation in its short form, without changing more than the operation did. */

export const tex = (e: Expr) => greek(plain(e));

/** Values for a numeric check. Every name gets its own. */
export function envs(names: readonly string[]): Env[] {
  return Array.from({ length: 14 }, (_, k) => Object.fromEntries(names.map((n, i) => [n, (0.37 + 0.611 * k + 0.293 * i) * (k % 4 === 3 ? -1 : 1) * (k % 5 === 4 && i % 2 ? -1 : 1)])));
}
export function sameValue(a: Expr, b: Expr): boolean {
  let seen = 0;
  for (const env of envs([...new Set([...namesOf(a), ...namesOf(b)])])) {
    const [x, y] = [evaluate(a, env), evaluate(b, env)];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (Math.abs(x - y) > 1e-7 * (1 + Math.abs(x) + Math.abs(y))) return false;
    seen++;
  }
  return seen > 0;
}

/** Functions and powers that the exact arithmetic of the letters doesn't know. They are carried as one letter each. */
const strange = (x: Expr) =>
  (x.t === "call" && !["sqrt", "ln", "exp"].includes(x.fn)) ||
  (x.t === "bin" && x.op === "^" && !(x.a.t === "const" && x.a.name === "e") && (namesOf(x.b).length > 0 || !Number.isInteger(2 * evaluate(x.b, {}))));

export class Engine {
  readonly W: World;
  private hidden = new Map<string, Expr>();
  constructor(all: readonly Expr[]) {
    const inside = all.map((e) => this.hide(e));
    const names = [...new Set(inside.flatMap(namesOf))].filter((n) => !this.hidden.has(n));
    // the order in a product: a, then x, then y′. A letter that isn't there stands for the variable, so that no letter is special
    const last = (n: string) => (/^[xyz]$/.test(n) ? 1 + n.charCodeAt(0) / 1000 : n.length > 1 && !/_/.test(n) ? 2 : 0);
    const rest = [...names.sort((a, b) => last(a) - last(b)), ...this.hidden.keys()];
    this.W = new World("∅", rest.slice(0, LETTERS), Math.min(LETTERS, rest.length));
  }
  private hide(e: Expr): Expr {
    return parts(e, strange).reduce((x, p) => {
      const known = [...this.hidden].find(([, y]) => JSON.stringify(y) === JSON.stringify(p));
      const name = known?.[0] ?? `~${this.hidden.size}`;
      if (!known) this.hidden.set(name, p);
      return replacePart(x, p, variable(name));
    }, e);
  }
  private show(e: Expr): Expr {
    let out = e;
    for (const [name, p] of this.hidden) out = replacePart(out, variable(name), p);
    return out;
  }
  read = (e: Expr): Frac => this.W.read(this.hide(e));
  write = (f: Frac): Expr => this.show(this.W.write(f));
  /** Multiplied out, when the denominator is only a number. */
  open(f: Frac): Expr {
    const d = asNumber(f.d);
    return d === 1 ? this.show(this.W.writeRing(f.n)) : this.write(f);
  }
  /** One fraction, with the denominator as a product. `product`: the numerator too. */
  over(f: Frac, product = false): Expr {
    const top = this.show(product ? this.W.writeFactored(f.n) : this.W.writeRing(f.n));
    if (asNumber(f.d) === 1) return top;
    const low = this.show(this.W.writeFactored(f.d));
    return top.t === "neg" ? { t: "neg", a: bin("/", top.a, low) } : bin("/", top, low);
  }
  /** k(b)² + c. */
  squared(k: Frac, b: Frac, c: Frac): Expr {
    const square = bin("^", this.open(b), num(2));
    const n = this.W.numberOf(k);
    const first: Expr = n === 1 ? square : n === -1 ? { t: "neg", a: square } : bin("*", this.write(k), square);
    return this.W.isZero(c) ? first : total([first, ...termsOf(this.write(c))]);
  }

  /** Equal terms are joined, and everything else stays as it was written: (x + 1)² − 4 + 4 is (x + 1)². */
  sum(terms: readonly Expr[]): Expr {
    const out: { e: Expr; f: Frac | null }[] = [];
    for (const t of terms.flatMap((x) => termsOf(x))) {
      let f: Frac | null = null;
      try {
        f = this.read(t);
      } catch {
        // a number that isn't a fraction, or a function that is too hard: it stays as it is
      }
      if (f && this.W.isZero(f)) continue;
      const like = f && out.find((o) => o.f && this.W.numberOf(this.W.div(o.f, f)) !== null);
      if (!like) out.push({ e: t, f });
      else {
        like.f = this.W.add(like.f!, f!);
        like.e = this.write(like.f);
      }
    }
    return total(positive(out.filter((o) => !o.f || !this.W.isZero(o.f)).map((o) => o.e)));
  }

  /** e·by or e:by, with what can be cancelled gone. */
  scale(e: Expr, by: Expr, over: boolean): Expr {
    const raw = bin(over ? "/" : "*", e, by);
    const product = (x: Expr): boolean => !isSum(x) && (x.t !== "neg" || product(x.a)) && !(x.t === "bin" && x.op === "/");
    try {
      // 3(x + 1)(x − 2) : 3 keeps its parentheses
      if (product(e) && !isSum(by) && parts(e, isSum).length && !(over && namesOf(by).length)) {
        const { c, items } = factorsOf(raw);
        const out = build(c, items);
        if (sameValue(out, raw)) return out;
      }
      const exact = this.W[over ? "div" : "mul"](this.read(e), this.read(by));
      // 4/√2 is 2√2
      const whole = namesOf(this.write({ n: exact.d, d: ONE })).length ? exact : this.W.clean(exact);
      if (asNumber(whole.d) !== null) return over && isSum(e) && asNumber(whole.d) !== 1 ? this.write(whole) : this.open(whole);
      if (over) return this.write(whole);
      return this.sum(termsOf(e).map((t) => this.open(this.W.mul(this.read(t), this.read(by)))));
    } catch {
      const out = shortest(raw);
      return sameValue(out, raw) ? out : raw;
    }
  }
  /** The short form of a side that was only put together. */
  tidy(e: Expr): Expr {
    try {
      const f = this.read(e);
      const out = asNumber(f.d) === 1 ? this.open(f) : this.write(f);
      return sameValue(out, e) ? out : e;
    } catch {
      const out = shortest(e);
      return sameValue(out, e) ? out : e;
    }
  }
}

const minus = (e: Expr): boolean => e.t === "neg" || (e.t === "num" && e.v < 0) || (e.t === "bin" && (e.op === "*" || e.op === "/") && minus(e.a));
/** 7 − 2x and not −2x + 7. */
function positive(terms: Expr[]): Expr[] {
  const i = terms.findIndex((t) => !minus(t));
  return i > 0 ? [terms[i], ...terms.slice(0, i), ...terms.slice(i + 1)] : terms.length ? terms : [num(0)];
}
