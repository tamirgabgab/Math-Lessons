import { constant, total } from "../analysis/poly";
import { bin, call, evaluate, num, variable, type Env, type Expr } from "../investigate/expr";
import { fraction, gcd, NoWay, splitSquare, tex } from "../steps/common";
import { asNumber, degreeIn, divideRing, nothing, plus, power, replaceSquare, ring, stretch, termsOfRing, times, type Ring } from "../steps/ring";

/**
 * Exact calculation with up to four letters beside the variable.
 * An expression is a fraction of two polynomials with whole coefficients in the variable, in the letters and in
 * "atoms" such as √(a² − x²), e^{ax} or ln x, which are added as they are met.
 */
/** Slots for letters: four of the teacher, and two unknowns of the solution itself, such as a₁ and d. */
export const LETTERS = 6;
export const MOST = 4;
const SIZE = 26;
const R = ring(SIZE);
export const ONE = R.constant(1);
export const NIL: Ring = new Map();
export const slotRing = (i: number, p = 1): Ring => (p === 0 ? ONE : R.letter(i, p));
export const whole = (c: number): Ring => R.constant(c);

/** n/d in lowest terms. */
export interface Frac { n: Ring; d: Ring }
interface Atom {
  kind: "sqrt" | "exp" | "ln" | "const" | "abs";
  expr: Expr;
  inner: Frac | null;
}

// ---------- polynomials in several letters ----------

/** The coefficients by the powers of one letter. */
export function byPower(r: Ring, i: number): Ring[] {
  const out: Map<string, number>[] = [];
  for (const { powers, c } of termsOfRing(r)) {
    const p = powers[i];
    while (out.length <= p) out.push(new Map());
    out[p].set(powers.map((x, j) => (j === i ? 0 : x)).join(","), c);
  }
  return out.length ? out : [NIL];
}
export const fromPowers = (cs: readonly Ring[], i: number): Ring => cs.reduce<Ring>((s, c, p) => (nothing(c) ? s : plus(s, times(c, slotRing(i, p)))), NIL);
export const has = (r: Ring, i: number) => [...r.keys()].some((k) => k.split(",")[i] !== "0");
export const slotsOf = (r: Ring): number[] => Array.from({ length: SIZE }, (_, i) => i).filter((i) => has(r, i));
const number = (r: Ring): number => [...r.values()].reduce((g, c) => gcd(g, c), 0);
/** Whole coefficients without a common factor, and a positive leading one. */
export function primitive(r: Ring): Ring {
  if (nothing(r)) return r;
  const g = number(r) || 1;
  const lead = termsOfRing(r).reduce((m, t) => (order(t.powers, m.powers) > 0 ? t : m)).c;
  return stretch(r, Math.sign(lead) / g);
}
const order = (a: readonly number[], b: readonly number[]) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
export const same = (a: Ring, b: Ring) => a.size === b.size && [...a].every(([k, c]) => b.get(k) === c);

export function gcdRing(a: Ring, b: Ring): Ring {
  if (nothing(a)) return primitive(b);
  if (nothing(b)) return primitive(a);
  const [sa, sb] = [slotsOf(a), slotsOf(b)];
  if (!sa.length || !sb.length) return ONE;
  const i = Math.min(sa[0], sb[0]);
  const content = (r: Ring) => byPower(r, i).filter((c) => !nothing(c)).reduce((g, c) => gcdRing(g, c), NIL);
  if (!sa.includes(i)) return gcdRing(a, content(b));
  if (!sb.includes(i)) return gcdRing(content(a), b);
  const [ca, cb] = [content(a), content(b)];
  let p = primitive(divideRing(a, ca)!);
  let q = primitive(divideRing(b, cb)!);
  if (degreeIn(p, i) < degreeIn(q, i)) [p, q] = [q, p];
  while (degreeIn(q, i) > 0) {
    let rest = p;
    const [dq, lq] = [degreeIn(q, i), byPower(q, i).at(-1)!];
    while (!nothing(rest) && degreeIn(rest, i) >= dq) {
      const lr = byPower(rest, i).at(-1)!;
      rest = plus(times(rest, lq), times(times(lr, slotRing(i, degreeIn(rest, i) - dq)), q), -1);
    }
    if (nothing(rest)) break;
    if (!degreeIn(rest, i)) return primitive(gcdRing(ca, cb));
    [p, q] = [q, primitive(divideRing(rest, content(rest))!)];
  }
  return primitive(times(gcdRing(ca, cb), degreeIn(q, i) > 0 ? q : ONE));
}

/** The square root of a polynomial, when it is a square. */
export function rootRing(r: Ring): Ring | null {
  if (nothing(r)) return r;
  const lead = (x: Ring) => termsOfRing(x).reduce((m, t) => (order(t.powers, m.powers) > 0 ? t : m));
  const top = lead(r);
  if (top.c < 0 || top.powers.some((p) => p % 2)) return null;
  const [k, m] = splitSquare(top.c);
  if (m !== 1) return null;
  const first: Ring = new Map([[top.powers.map((p) => p / 2).join(","), k]]);
  let out = first;
  let rest = plus(r, times(first, first), -1);
  for (let guard = 0; !nothing(rest); guard++) {
    const next = divideRing(new Map([[lead(rest).powers.join(","), lead(rest).c]]), stretch(first, 2));
    if (!next || guard > 40 || order(lead(next).powers, lead(out).powers) >= 0) return null;
    out = plus(out, next);
    rest = plus(r, times(out, out), -1);
  }
  return out;
}

export interface Factored { c: number; factors: { base: Ring; power: number }[] }
/** Into the factors that a student would find: a common factor, squares, and a quadratic with a square discriminant. */
export function factorRing(r: Ring): Factored {
  if (nothing(r)) return { c: 0, factors: [] };
  const base = primitive(r);
  const first = [...base][0];
  const c = r.get(first[0])! / first[1];
  const out: Factored["factors"] = [];
  const push = (b: Ring, power: number) => {
    if (asNumber(b) !== null) return;
    const known = out.find((f) => same(f.base, b));
    if (known) known.power += power;
    else out.push({ base: b, power });
  };
  const go = (b0: Ring, power: number): void => {
    let b = b0;
    for (const i of slotsOf(b)) {
      const low = byPower(b, i).findIndex((x) => !nothing(x));
      if (low) { push(slotRing(i), power * low); b = divideRing(b, slotRing(i, low))!; }
    }
    const slots = slotsOf(b);
    if (!slots.length) return;
    for (const i of slots) {
      const cs = byPower(b, i);
      const content = cs.filter((x) => !nothing(x)).reduce((g, x) => gcdRing(g, x), NIL);
      if (asNumber(content) === null) { go(content, power); return go(primitive(divideRing(b, content)!), power); }
      // a repeated factor divides the derivative too
      if (cs.length > 2) {
        const d = fromPowers(cs.slice(1).map((x, p) => stretch(x, p + 1)), i);
        const twice = gcdRing(b, d);
        if (asNumber(twice) === null) {
          let left = b;
          let times_ = 0;
          const core = gcdRing(twice, divideRing(b, twice)!);
          for (let q = divideRing(left, core); q; q = divideRing(left, core)) { left = q; times_++; }
          go(core, power * times_);
          return go(primitive(left), power);
        }
      }
    }
    for (const i of slots) {
      const cs = byPower(b, i);
      // a quadratic in the letter, or in its square
      const step = cs.length === 3 ? 1 : cs.length === 5 && nothing(cs[1]) && nothing(cs[3]) ? 2 : 0;
      if (!step) continue;
      const [C, B, A] = [cs[0], cs[step], cs[2 * step]];
      const root = rootRing(plus(times(B, B), times(A, C), -4));
      if (!root) continue;
      const half = (s: 1 | -1) => plus(times(stretch(A, 2), slotRing(i, step)), plus(B, root, s));
      const one = gcdRing(b, half(1));
      if (asNumber(one) !== null) continue;
      go(one, power);
      return go(primitive(divideRing(b, one)!), power);
    }
    // a third degree or more: try the simple roots
    for (const i of slots) {
      const cs = byPower(b, i);
      if (cs.length < 4) continue;
      for (const t of guesses(cs, slots.filter((j) => j !== i))) {
        const f = plus(slotRing(i), t, -1);
        const q = divideRing(b, f);
        if (q) { push(primitive(f), power); return go(primitive(q), power); }
      }
    }
    push(b, power);
  };
  go(base, 1);
  return { c, factors: out };
}
/** Roots worth a try: whole numbers, and small multiples of the other letters. */
function guesses(cs: readonly Ring[], others: readonly number[]): Ring[] {
  const units: Ring[] = [ONE, ...others.map((j) => slotRing(j)), ...others.map((j) => slotRing(j, 2)), ...others.flatMap((j, k) => others.slice(k + 1).flatMap((l) => [times(slotRing(j), slotRing(l)), plus(slotRing(j), slotRing(l)), plus(slotRing(j), slotRing(l), -1)]))];
  const at = (t: Ring) => cs.reduceRight((s, c) => plus(times(s, t), c), NIL);
  return units.flatMap((u) => [1, 2, 3, 4, 5, 6].flatMap((k) => [stretch(u, k), stretch(u, -k)])).filter((t) => nothing(at(t)));
}

// ---------- the world: letters, atoms, fractions ----------

export class World {
  atoms: Atom[] = [];
  /** Values of the letters that are allowed. They decide signs: √(a²) is a when a is always positive. */
  samples: Env[] = [];
  /** `unknowns`: how many of the letters belong to the solution and not to the teacher. */
  constructor(public v: string, public letters: string[], unknowns = 0) {
    if (letters.length - unknowns > MOST) throw new NoWay(`אפשר לעבוד עם עד ${MOST} פרמטרים, וכאן יש ${letters.length - unknowns}: ${letters.slice(unknowns).join(", ")}`);
    if (letters.length > LETTERS) throw new NoWay("יש כאן יותר מדי נעלמים");
  }

  readonly zero: Frac = { n: NIL, d: ONE };
  readonly one: Frac = { n: ONE, d: ONE };
  readonly x: Frac = { n: slotRing(0), d: ONE };
  letter = (name: string): Frac => ({ n: slotRing(this.slot(name)), d: ONE });
  slot(name: string): number {
    if (name === this.v) return 0;
    const i = this.letters.indexOf(name);
    if (i < 0) throw new NoWay(`האות $${name}$ לא מוכרת כאן`);
    return i + 1;
  }
  nameOf = (slot: number): Expr => (slot === 0 ? variable(this.v) : slot <= LETTERS ? variable(this.letters[slot - 1]) : this.atoms[slot - LETTERS - 1].expr);
  atomAt = (slot: number): Atom | null => (slot > LETTERS ? this.atoms[slot - LETTERS - 1] : null);

  /** Squares of roots are replaced by what is under the root. */
  private reduce(r: Ring): Ring {
    let out = r;
    this.atoms.forEach((a, k) => {
      if (a.kind === "sqrt" && degreeIn(out, k + LETTERS + 1) > 1) out = replaceSquare(out, k + LETTERS + 1, a.inner!.n);
    });
    return out;
  }
  mul2 = (a: Ring, b: Ring): Ring => this.reduce(times(a, b));

  make(n0: Ring, d0: Ring): Frac {
    let [n, d] = [this.reduce(n0), this.reduce(d0)];
    if (nothing(d)) throw new NoWay("קיבלתי חילוק באפס");
    if (nothing(n)) return this.zero;
    // the coefficients have to be whole
    const parts = [...n.values(), ...d.values()].map((c) => fraction(c));
    if (parts.some((p) => !p)) throw new NoWay("יש כאן מספר שאי אפשר לכתוב כשבר");
    const q = (parts as [number, number][]).reduce((m, [, x]) => (m * x) / gcd(m, x), 1);
    if (q !== 1) [n, d] = [stretch(n, q), stretch(d, q)];
    const g = gcdRing(n, d);
    if (asNumber(g) === null) [n, d] = [divideRing(n, g)!, divideRing(d, g)!];
    const k = gcd(number(n), number(d)) || 1;
    const lead = same(primitive(d), stretch(d, 1 / number(d))) ? 1 : -1;
    return { n: stretch(n, lead / k), d: stretch(d, lead / k) };
  }
  add = (a: Frac, b: Frac, k = 1): Frac => (same(a.d, b.d) ? this.make(plus(a.n, b.n, k), a.d) : this.make(plus(times(a.n, b.d), times(b.n, a.d), k), times(a.d, b.d)));
  sub = (a: Frac, b: Frac): Frac => this.add(a, b, -1);
  mul = (a: Frac, b: Frac): Frac => this.make(times(a.n, b.n), times(a.d, b.d));
  div(a: Frac, b: Frac): Frac {
    if (nothing(b.n)) throw new NoWay("קיבלתי חילוק באפס");
    return this.make(times(a.n, b.d), times(a.d, b.n));
  }
  num(c: number): Frac {
    const f = fraction(c);
    if (!f) throw new NoWay("יש כאן מספר שאי אפשר לכתוב כשבר");
    return { n: f[0] ? whole(f[0]) : NIL, d: whole(f[1]) };
  }
  times = (a: Frac, k: number): Frac => this.mul(a, this.num(k));
  pow = (a: Frac, k: number): Frac => (k < 0 ? this.div(this.one, this.pow(a, -k)) : this.make(power(a.n, k, ONE), power(a.d, k, ONE)));
  equal = (a: Frac, b: Frac) => same(a.n, b.n) && same(a.d, b.d);
  isZero = (a: Frac) => nothing(a.n);
  /** The number that a fraction is, or null when it has letters. */
  numberOf = (a: Frac): number | null => { const [n, d] = [asNumber(a.n), asNumber(a.d)]; return n === null || d === null ? null : n / d; };

  // ---------- atoms ----------

  private atom(kind: Atom["kind"], expr: Expr, inner: Frac | null): Frac {
    const id = JSON.stringify(expr);
    let i = this.atoms.findIndex((a) => a.kind === kind && JSON.stringify(a.expr) === id);
    if (i < 0) {
      if (this.atoms.length >= SIZE - LETTERS - 1) throw new NoWay("הביטוי מסובך מדי לכלי הזה");
      i = this.atoms.push({ kind, expr, inner }) - 1;
    }
    return { n: slotRing(i + LETTERS + 1), d: ONE };
  }
  /** Does the slot depend on another one? √(a − x) depends on x. */
  depends(slot: number, on: number): boolean {
    if (slot === on) return true;
    const inner = this.atomAt(slot)?.inner;
    return !!inner && (this.uses(inner.n, on) || this.uses(inner.d, on));
  }
  uses = (r: Ring, on: number): boolean => slotsOf(r).some((s) => this.depends(s, on));
  usesF = (f: Frac, on: number): boolean => this.uses(f.n, on) || this.uses(f.d, on);

  /** 1, −1, 0, or null when it changes with the letters. */
  sign(r: Ring): 1 | -1 | 0 | null {
    const n = asNumber(r);
    if (n !== null) return Math.sign(n) as 1 | -1 | 0;
    if (this.uses(r, 0) || !this.samples.length) return null;
    const signs = new Set(this.samples.map((s) => { const y = this.valueOf(r, s); return Number.isNaN(y) ? 2 : Math.abs(y) < 1e-12 ? 0 : Math.sign(y); }));
    signs.delete(2);
    return signs.size === 1 ? ([...signs][0] as 1 | -1 | 0) : null;
  }
  /** |r| without the bars, when the sign is known. */
  private absolute(r: Ring): Frac {
    const s = this.sign(r);
    if (s) return { n: s < 0 ? stretch(r, -1) : r, d: ONE };
    return this.atom("abs", call("abs", this.write({ n: r, d: ONE })), { n: r, d: ONE });
  }
  /** √q, with every square taken out. `signed`: a root that comes with ±, so that √(a²) can be written a. */
  sqrt(q: Frac, signed = false): Frac {
    if (nothing(q.n)) return this.zero;
    const { c, factors } = factorRing(times(q.n, q.d));
    const [k, m] = splitSquare(Math.abs(c));
    let out = this.num(k);
    let inside: Ring = whole(Math.sign(c) * m);
    for (const { base, power: p } of factors) {
      const half = Math.floor(p / 2);
      const under = power(base, half, ONE);
      if (half) out = this.mul(out, signed || half % 2 === 0 ? { n: under, d: ONE } : this.absolute(base).n === base ? { n: under, d: ONE } : this.pow(this.absolute(base), half));
      if (p % 2) inside = times(inside, base);
    }
    const below = signed ? { n: q.d, d: ONE } : this.absolute(q.d);
    if (asNumber(inside) !== 1) {
      const inner: Frac = { n: inside, d: ONE };
      out = this.mul(out, this.atom("sqrt", call("sqrt", this.write(inner)), inner));
    }
    return this.div(out, below);
  }
  /** e^w. */
  exp(w: Frac): Frac {
    if (nothing(w.n)) return this.one;
    let out = this.one;
    let rest = w;
    if (asNumber(w.d) !== null) {
      const d = asNumber(w.d)!;
      const keep = new Map<string, number>();
      for (const { powers, c } of termsOfRing(w.n)) {
        const k = c / d;
        const slots = powers.flatMap((p, i) => (p ? [i] : []));
        const log = slots.length === 1 && powers[slots[0]] === 1 ? this.atomAt(slots[0]) : null;
        if (!slots.length) out = this.mul(out, this.e(k));
        else if (log?.kind === "ln" && Number.isInteger(k)) out = this.mul(out, this.pow(log.inner!, k));
        else if (log?.kind === "ln" && Number.isInteger(2 * k)) out = this.mul(out, this.pow(this.sqrt(log.inner!), 2 * k));
        else keep.set(powers.join(","), c);
      }
      rest = this.make(keep, w.d);
      if (nothing(rest.n)) return out;
    }
    for (const [i, a] of this.atoms.entries()) {
      if (a.kind !== "exp" || !a.inner) continue;
      const k = this.numberOf(this.div(rest, a.inner));
      if (k !== null && Number.isInteger(k)) return this.mul(out, this.pow({ n: slotRing(i + LETTERS + 1), d: ONE }, k));
    }
    return this.mul(out, this.atom("exp", this.writePower(rest), rest));
  }
  private e(k: number): Frac {
    const f = fraction(k, 24);
    if (!f) throw new NoWay("החזקה של e היא לא מספר פשוט");
    if (f[1] === 1) return this.pow(this.atom("const", E, null), f[0]);
    return this.pow(this.atom("const", f[1] === 2 ? call("sqrt", E) : power_(E, bin("/", num(1), num(f[1]))), null), f[0]);
  }
  /** ln q. */
  ln(q: Frac): Frac {
    const n = this.numberOf(q);
    if (n !== null && n <= 0) throw new NoWay("קיבלתי לוגריתם של מספר שאינו חיובי");
    if (n === 1) return this.zero;
    const top = factorRing(q.n);
    const low = factorRing(q.d);
    const all = [...top.factors, ...low.factors.map((f) => ({ ...f, power: -f.power }))];
    // ln e² = 2, ln(e^{ax}) = ax
    let out = this.zero;
    const left: typeof all = [];
    for (const f of all) {
      const s = slotsOf(f.base);
      const a = s.length === 1 && same(f.base, slotRing(s[0])) ? this.atomAt(s[0]) : null;
      if (a?.kind === "exp") out = this.add(out, this.times(a.inner!, f.power));
      else if (a?.kind === "const" && Math.abs(Math.log(evaluate(a.expr, {})) * 24 - Math.round(Math.log(evaluate(a.expr, {})) * 24)) < 1e-9) out = this.add(out, this.num(Math.log(evaluate(a.expr, {})) * f.power));
      else left.push(f);
    }
    const c = top.c / low.c;
    if (!left.length && c === 1) return out;
    if (left.length < all.length) return this.add(out, this.ln(left.reduce<Frac>((s, f) => this.mul(s, this.pow({ n: f.base, d: ONE }, f.power)), this.num(c))));
    // ln(1/a) = −ln a, ln(a²) = 2 ln a when a is positive
    if (left.length === 1 && c === 1 && left[0].power !== 1 && this.sign(left[0].base) === 1) return this.times(this.ln({ n: left[0].base, d: ONE }), left[0].power);
    if (!left.length) {
      if (c < 1 && Number.isInteger(1 / c)) return this.times(this.ln(this.num(1 / c)), -1);
      for (let k = 6; k > 1; k--) { const b = Math.round(c ** (1 / k)); if (Number.isInteger(c) && b ** k === c) return this.times(this.ln(this.num(b)), k); }
    } else if (same(q.n, ONE) && !same(q.d, ONE) && this.sign(q.d) === 1) return this.times(this.ln({ n: q.d, d: ONE }), -1);
    return this.atom("ln", call("ln", this.write(q)), q);
  }

  // ---------- reading and deriving ----------

  /** Reads an expression. Exponents are collected first, so that e^{2x} is the square of e^x. */
  read(e: Expr): Frac {
    const powers: Frac[] = [];
    const scan = (x: Expr) => {
      const w = this.powerOf(x);
      if (w) { try { powers.push(this.split(w())); } catch { /* read again below, where the message is shown */ } }
      if (x.t === "neg") scan(x.a);
      else if (x.t === "bin") { scan(x.a); scan(x.b); } else if (x.t === "call") x.args.forEach(scan);
    };
    scan(e);
    for (const w of powers.filter((p) => !this.isZero(p))) {
      const ratios = powers.map((p) => this.numberOf(this.div(p, w))).filter((k): k is number => !!k).map((k) => fraction(k)!);
      const g = ratios.reduce((s, [n]) => gcd(s, n), 0) / ratios.reduce((s, [, d]) => (s * d) / gcd(s, d), 1);
      if (g && !this.atoms.some((a) => a.kind === "exp" && this.numberOf(this.div(w, a.inner!)) !== null)) this.exp(this.times(w, g));
    }
    return this.walk(e);
  }
  /** Without the number that stands alone: e^{x+1} is e·e^x, and 2^{x+1} is 2·2^x. */
  private split(w: Frac): Frac {
    const d = asNumber(w.d);
    return d === null ? w : this.make(new Map([...w.n].filter(([k]) => k.split(",").some((p, i) => p !== "0" && (i <= LETTERS || this.atomAt(i)!.inner && !this.isNumber(i))))), w.d);
  }
  /** ln 2, which holds no letter. */
  private isNumber = (slot: number): boolean => { const a = this.atomAt(slot); return a?.kind === "const" || (!!a?.inner && this.numberOf(a.inner) !== null); };
  /** The w of e^w. A power of another number is one too: 2^{ax} = e^{ax·ln 2}. */
  private powerOf(e: Expr): (() => Frac) | null {
    const w = exponent(e);
    if (w) return () => this.walk(w);
    if (e.t !== "bin" || e.op !== "^" || !named(e.b)) return null;
    const base = named(e.a) ? NaN : evaluate(e.a, {});
    return base > 0 && base !== 1 && fraction(base) ? () => this.mul(this.ln(this.num(base)), this.walk(e.b)) : null;
  }
  /** e^w, with the base that it was given with: 2^{ax} and not e^{ax·ln 2}. */
  private writePower(w: Frac): Expr {
    const s = slotsOf(w.n).find((i) => this.atomAt(i)?.kind === "ln" && this.isNumber(i) && [...w.n.keys()].every((k) => k.split(",")[i] === "1"));
    if (s === undefined) return power_(E, this.write(w));
    return power_(this.write(this.atomAt(s)!.inner!), this.write(this.make(divideRing(w.n, slotRing(s))!, w.d)));
  }
  private walk(e: Expr): Frac {
    switch (e.t) {
      case "num": return this.num(e.v);
      case "const": return this.atom("const", e, null);
      case "var": return { n: slotRing(this.slot(e.name)), d: ONE };
      case "neg": return this.times(this.walk(e.a), -1);
      case "call": {
        const x = this.walk(e.args[0]);
        if (e.fn === "sqrt") return this.sqrt(x);
        if (e.fn === "exp") return this.exp(x);
        if (e.fn === "ln" || (e.fn === "log" && e.args.length === 1)) return this.ln(x);
        if (e.fn === "abs" && !this.usesF(x, 0)) return this.div(this.absolute(x.n), this.absolute(x.d));
        throw new NoWay(/sin|cos|tan|cot/.test(e.fn) ? "פונקציה טריגונומטרית עם פרמטר: אפשר למצוא את הפרמטר לפי נתונים, אבל לא לחקור אותה באותיות" : "יש כאן פונקציה שהכלי לא עובד איתה באותיות");
      }
      case "bin": {
        if (e.op === "^") {
          const w = this.powerOf(e);
          if (w) return this.exp(w());
          const k = this.numberOf(this.walk(e.b));
          if (k === null) throw new NoWay("חזקה עם אות במעריך נקראת כאן רק כשהבסיס הוא מספר חיובי, כמו $e$ או $2$");
          if (Number.isInteger(k) && Math.abs(k) <= 12) return this.pow(this.walk(e.a), k);
          if (Number.isInteger(2 * k)) return this.pow(this.sqrt(this.walk(e.a)), 2 * k);
          throw new NoWay("יש כאן חזקה שהכלי לא עובד איתה באותיות");
        }
        const [a, b] = [this.walk(e.a), this.walk(e.b)];
        return e.op === "+" ? this.add(a, b) : e.op === "-" ? this.sub(a, b) : e.op === "*" ? this.mul(a, b) : this.div(a, b);
      }
    }
  }

  derive(f: Frac, by = 0): Frac {
    const D = (r: Ring): Frac => {
      let out = this.zero;
      for (const s of slotsOf(r)) {
        const inner = this.atomAt(s)?.inner;
        const ds: Frac | null = s === by ? this.one : inner && this.usesF(inner, by) ? this.derivedAtom(s, by) : null;
        if (!ds) continue;
        const cs = byPower(r, s).slice(1).map((c, p) => stretch(c, p + 1));
        out = this.add(out, this.mul({ n: fromPowers(cs, s), d: ONE }, ds));
      }
      return out;
    };
    const [dn, dd] = [D(f.n), D(f.d)];
    const d: Frac = { n: f.d, d: ONE };
    return this.div(this.sub(this.mul(dn, d), this.mul({ n: f.n, d: ONE }, dd)), this.mul(d, d));
  }
  private derivedAtom(slot: number, by: number): Frac {
    const a = this.atomAt(slot)!;
    const own: Frac = { n: slotRing(slot), d: ONE };
    const di = this.derive(a.inner!, by);
    if (a.kind === "exp") return this.mul(own, di);
    if (a.kind === "ln") return this.div(di, a.inner!);
    if (a.kind === "sqrt") return this.div(di, this.times(own, 2));
    throw new NoWay("אין כאן נגזרת לערך מוחלט");
  }

  /** Puts a value in place of a letter (or of the variable), inside the atoms too. */
  put(f: Frac, slot: number, by: Frac): Frac {
    const known = new Map<number, Frac>();
    const value = (s: number): Frac => {
      if (s === slot) return by;
      const a = this.atomAt(s);
      if (!a?.inner || !this.usesF(a.inner, slot)) return { n: slotRing(s), d: ONE };
      let v = known.get(s);
      if (!v) {
        const inner = this.put(a.inner, slot, by);
        v = a.kind === "sqrt" ? this.sqrt(inner) : a.kind === "exp" ? this.exp(inner) : a.kind === "ln" ? this.ln(inner) : this.absolute(inner.n);
        known.set(s, v);
      }
      return v;
    };
    const go = (r: Ring): Frac => {
      const s = slotsOf(r).find((x) => this.depends(x, slot));
      if (s === undefined) return { n: r, d: ONE };
      const v = value(s);
      return byPower(r, s).reduceRight<Frac>((sum, c) => this.add(this.mul(sum, v), nothing(c) ? this.zero : go(c)), this.zero);
    };
    return this.div(go(f.n), go(f.d));
  }
  /** Without a root in the denominator: 1/√a = √a/a. Only for values, where there is no x. */
  clean(f: Frac): Frac {
    let out = f;
    for (let guard = 0; guard < 6; guard++) {
      const s = slotsOf(out.d).find((x) => this.atomAt(x)?.kind === "sqrt");
      if (s === undefined) return out;
      const [p, q] = byPower(out.d, s);
      const other = plus(p, times(q ?? NIL, slotRing(s)), -1);
      out = this.make(times(out.n, other), times(out.d, other));
    }
    return out;
  }

  // ---------- numbers ----------

  valueOf(r: Ring, env: Env): number {
    const cache = new Map<number, number>();
    const at = (s: number) => {
      let y = cache.get(s);
      if (y === undefined) {
        const a = this.atomAt(s);
        y = evaluate(this.nameOf(s), env);
        // a root of zero that came out as the root of a tiny negative number
        if (Number.isNaN(y) && a?.kind === "sqrt" && this.at(a.inner!, env) > -1e-9) y = 0;
        cache.set(s, y);
      }
      return y;
    };
    let sum = 0;
    for (const { powers, c } of termsOfRing(r)) {
      let p = c;
      for (let i = 0; i < powers.length; i++) if (powers[i]) p *= at(i) ** powers[i];
      sum += p;
    }
    return sum;
  }
  at = (f: Frac, env: Env): number => { const d = this.valueOf(f.d, env); return d === 0 ? NaN : this.valueOf(f.n, env) / d; };

  // ---------- writing ----------

  /** A polynomial by the powers of the variable, with the letters in the coefficients: (a − 1)x² + 2bx. */
  writeRing(r: Ring, main: readonly number[] = [0]): Expr {
    if (nothing(r)) return num(0);
    const front = (s: number) => main.some((m) => this.depends(s, m));
    const groups = new Map<string, Map<string, number>>();
    for (const { powers, c } of termsOfRing(r)) {
      const outer = powers.map((p, i) => (p && front(i) ? p : 0)).join(",");
      const inner = powers.map((p, i) => (p && front(i) ? 0 : p)).join(",");
      if (!groups.has(outer)) groups.set(outer, new Map());
      groups.get(outer)!.set(inner, c);
    }
    const sum = (ps: readonly number[]) => ps.reduce((s, p) => s + p, 0);
    const list = [...groups].map(([k, inner]) => ({ powers: k.split(",").map(Number), inner }));
    list.sort((a, b) => sum(b.powers) - sum(a.powers) || order(b.powers, a.powers));
    const terms = list.map(({ powers, inner }) => {
      const parts = this.product(powers);
      const cs = termsOfRing(inner).sort((a, b) => sum(b.powers) - sum(a.powers) || order(b.powers, a.powers));
      const each = positiveFirst(cs.map((t) => this.monomial(t.c, t.powers)));
      if (!parts) return total(each);
      if (each.length === 1) return joined(cs[0].c, this.product(cs[0].powers), parts);
      // −(a+b)x and not (−a−b)x
      const minus = cs.every((t) => t.c < 0);
      const body = bin("*", total(minus ? cs.map((t) => this.monomial(-t.c, t.powers)) : each), parts);
      return minus ? ({ t: "neg", a: body } as Expr) : body;
    });
    return total(positiveFirst(terms));
  }
  private product(powers: readonly number[]): Expr | null {
    const parts = powers.map((p, i) => ({ p, i })).filter((x) => x.p).map(({ p, i }) => ({ i, e: this.powered(i, p) }));
    // numbers, letters, x, and then the atoms
    parts.sort((a, b) => this.rank(a.i) - this.rank(b.i));
    return parts.length ? parts.map((x) => x.e).reduce((a, b) => bin("*", a, b)) : null;
  }
  private powered(i: number, p: number): Expr {
    const a = this.atomAt(i);
    if (p === 1) return this.nameOf(i);
    if (a?.kind === "exp") return this.writePower(this.times(a.inner!, p));
    if (a?.kind === "const" && a.expr.t !== "const") return power_(E, constant(p * Math.log(evaluate(a.expr, {}))));
    return bin("^", this.nameOf(i), num(p));
  }
  private monomial(c: number, powers: readonly number[]): Expr {
    const p = this.product(powers);
    return p ? counted(c, p) : constant(c);
  }
  /** Numbers such as e first, then the letters, x, and the rest. */
  private rank = (i: number) => (i === 0 ? 10 : i <= LETTERS ? i : this.uses(slotRing(i), 0) ? 20 + i : this.letters.some((_, l) => this.depends(i, l + 1)) ? 5 + i / 100 : -30 + i);
  /** As a product, when that's shorter: 3(x − a)(x + a). */
  writeFactored(r: Ring): Expr {
    const { c, factors } = factorRing(r);
    if (!factors.length) return constant(c);
    const list = [...factors];
    // (x − c)²(x + c)² is written (x² − c²)²
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      if (list[i].power !== list[j].power || list[i].power < 2 || !has(list[i].base, 0)) continue;
      const both = times(list[i].base, list[j].base);
      if (list[i].base.size === 1 || both.size !== 2 || has(new Map([[[...both.keys()][1], 1]]), 0) === has(new Map([[[...both.keys()][0], 1]]), 0)) continue;
      list[i] = { base: primitive(both), power: list[i].power };
      list.splice(j, 1);
    }
    const sums = list.filter((f) => f.base.size > 1);
    // −(b − x) is written x − b
    const turned = c < 0 ? sums.find((f) => f.power % 2 && (this.uses(f.base, 0) || list.length === 1)) : undefined;
    const parts = list.map((f) => {
      const single = f.base.size === 1 ? slotsOf(f.base)[0] : null;
      const e = single !== null ? this.powered(single, f.power) : this.writeRing(f === turned ? stretch(f.base, -1) : f.base);
      return { rank: single !== null ? this.rank(single) : this.uses(f.base, 0) ? 15 : 9, e: single !== null || f.power === 1 ? e : bin("^", e, num(f.power)) };
    }).sort((a, b) => a.rank - b.rank).map((x) => x.e);
    const k = Math.abs(c);
    const full = parts.reduce((a, b) => bin("*", a, b), num(k) as Expr);
    return c < 0 && !turned ? { t: "neg", a: full } : full;
  }
  /** The shortest of the ways to write it. */
  write(f: Frac): Expr {
    const length = (e: Expr) => tex(e).replace(/\\left|\\right|\\[a-z]+|[{}\s]/g, "").length;
    const best = (r: Ring) => { const [a, b] = [this.writeRing(r), this.writeFactored(r)]; return length(b) < length(a) ? b : a; };
    if (same(f.d, ONE)) return best(f.n);
    const d = asNumber(f.d);
    // powers of e are joined: e^{−ab}/e is e^{−ab−1}, and e to a negative power is a factor
    const powersOfE = (r: Ring) => slotsOf(r).map((s) => ({ s, p: byPower(r, s).findIndex((c) => !nothing(c)) })).filter(({ s, p }) => p > 0 && (this.atomAt(s)?.kind === "exp" || (this.atomAt(s)?.kind === "const" && !tex(this.nameOf(s)).includes("pi"))));
    const [up, down] = [powersOfE(f.n), powersOfE(f.d)];
    const isExp = ({ s }: { s: number }) => this.atomAt(s)!.kind === "exp";
    if (down.some(isExp) || (up.some(isExp) && down.length)) {
      const w = [...up.map((x) => ({ ...x, k: x.p })), ...down.map((x) => ({ ...x, k: -x.p }))].reduce((sum, { s, k }) => this.add(sum, isExp({ s }) ? this.times(this.atomAt(s)!.inner!, k) : this.num(k * Math.log(evaluate(this.nameOf(s), {})))), this.zero);
      const e = this.writePower(w);
      const [n1, d1] = [up.reduce((r, x) => divideRing(r, slotRing(x.s, x.p))!, f.n), down.reduce((r, x) => divideRing(r, slotRing(x.s, x.p))!, f.d)];
      const top1 = best(n1);
      const top = top1.t === "num" && top1.v === 1 ? e : top1.t === "neg" ? ({ t: "neg", a: bin("*", top1.a, e) } as Expr) : bin("*", top1, e);
      if (same(d1, ONE)) return top;
      return top.t === "neg" ? { t: "neg", a: bin("/", top.a, this.writeFactored(d1)) } : bin("/", top, this.writeFactored(d1));
    }
    const low = d !== null ? num(d) : this.uses(f.d, 0) || length(this.writeFactored(f.d)) <= length(this.writeRing(f.d)) ? this.writeFactored(f.d) : this.writeRing(f.d);
    const n = asNumber(f.n);
    if (n !== null) return n < 0 ? { t: "neg", a: bin("/", num(-n), low) } : bin("/", num(n), low);
    const top = best(f.n);
    if (top.t === "neg") return { t: "neg", a: bin("/", top.a, low) };
    // ½ln 2 and not (ln 2)/2 is a matter of taste; one fraction is easier to read
    return bin("/", top, low);
  }
  tex = (f: Frac): string => tex(this.write(f));
}

const E: Expr = { t: "const", name: "e" };
const power_ = (a: Expr, b: Expr): Expr => (b.t === "num" && b.v === 1 ? a : { t: "bin", op: "^", a, b });
const exponent = (e: Expr): Expr | null => (e.t === "bin" && e.op === "^" && e.a.t === "const" && e.a.name === "e" ? e.b : e.t === "call" && e.fn === "exp" ? e.args[0] : null);
/** Is there a letter in it? */
const named = (e: Expr): boolean => e.t === "var" || (e.t === "neg" ? named(e.a) : e.t === "bin" ? named(e.a) || named(e.b) : e.t === "call" && e.args.some(named));
/** c·e, without calculating what is written with e or √2. */
const counted = (c: number, e: Expr): Expr => (c < 0 ? { t: "neg", a: counted(-c, e) } : c === 1 ? e : bin("*", constant(c), e));
const joined = (c: number, a: Expr | null, b: Expr): Expr => counted(c, a ? bin("*", a, b) : b);
function positiveFirst(terms: Expr[]): Expr[] {
  const minus = (e: Expr) => e.t === "neg" || (e.t === "num" && e.v < 0);
  const i = terms.findIndex((t) => !minus(t));
  if (i > 0 && terms.length <= 3) return [terms[i], ...terms.slice(0, i), ...terms.slice(i + 1)];
  return terms;
}
