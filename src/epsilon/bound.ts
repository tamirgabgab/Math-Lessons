import { factorsOf, isExp, linear, type Item } from "../analysis/factors";
import { constant, degree, fromPoly, polyAdd, polyAt, polyDivide, polyMul, scaled, termsOf, toRational, total, trim, type Poly } from "../analysis/poly";
import { evaluate, num, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { fraction, gcd, isSum, polyGcd, ratio, tex } from "../steps/common";
import { isFar, lessTex, numberTex, type Question } from "./question";

/**
 * Bounds that can be proved, and not only measured. Near a point the measure is s = |x − a|, and far away it's s = 1/|x|:
 * every bound says that something is at most K·sᵖ, from some place on. Pure.
 */
export interface Bound {
  K: number;
  p: number;
  /** Near a point: it holds for s < r. Far away: from this value on. */
  from: number;
  /** What had to be shown on the way. */
  lines: Step[];
  /** What is bounded, and how it goes from there to K·sᵖ: pairs of a sign and an expression. */
  own: string;
  chain: [string, string][];
}

const abs = (body: string) => `\\left|${body}\\right|`;
const e = (p: Poly, v: string) => tex(fromPoly(p, v));
export const coef = (c: number) => { const f = fraction(c); return tex(f ? ratio(...f) : constant(c)); };
const isWhole = (c: number) => Math.abs(c - Math.round(c)) < 1e-9;

/** |x − 2|, |x|, and far away n, x or |x|. */
export function measureTex({ v, a, whole, side }: Pick<Question, "v" | "a" | "whole" | "side">): string {
  if (!Number.isFinite(a)) return whole || a > 0 ? v : abs(v);
  return a === 0 ? (side === 1 ? v : abs(v)) : abs(`${v}${a < 0 ? "+" : "-"}${numberTex(Math.abs(a))}`);
}
const powered = (base: string, p: number) => (p === 0 ? "1" : p === 1 ? base : p === 0.5 ? `\\sqrt{${base}}` : `${base}^{${coef(p)}}`);
const times = (k: number, body: string) =>
  body === "1" ? coef(k) : Math.abs(k - 1) < 1e-12 ? body : !fraction(k) && isSum(constant(k)) ? `\\left(${coef(k)}\\right)${body}` : `${coef(k)}${isWhole(k) ? "" : "\\,"}${body}`;
/** K·|x − a|ᵖ, or K/nᵖ. */
export function sizeTex(q: Pick<Question, "v" | "a" | "whole" | "side">, K: number, p: number): string {
  const s = powered(measureTex(q), p);
  const f = fraction(K);
  if (Number.isFinite(q.a)) return f && f[1] > 1 ? `\\frac{${times(f[0], s)}}{${f[1]}}` : times(K, s);
  return f ? `\\frac{${f[0]}}{${times(f[1], s)}}` : `\\frac{${coef(K)}}{${s}}`;
}

/** The coefficients around a: x² = (x−2)² + 4(x−2) + 4. */
function shifted(p: Poly, a: number): Poly {
  const out: number[] = [];
  let rest = p;
  while (degree(rest) >= 0 && out.length < p.length) {
    out.push(polyAt(rest, a));
    rest = degree(rest) < 1 ? [0] : polyDivide(rest, [-a, 1]).quotient;
  }
  return trim(out.length ? out : [0]);
}

/** c · N/Q in lowest terms, with whole coefficients and a positive leading one. */
export interface Quotient { c: number; N: Poly; Q: Poly }
export function quotient([n, d]: [Poly, Poly]): Quotient | null {
  if (degree(d) < 0) return null;
  const g = polyGcd(n, d);
  const clean = (p: Poly): [number, Poly] => {
    if (degree(p) < 0) return [0, [0]];
    const q = polyDivide(p, g).quotient;
    const parts = q.map((c) => fraction(c));
    const lead = q[q.length - 1];
    if (parts.some((x) => !x)) return [lead, trim(q.map((c) => c / lead))];
    const all = parts as [number, number][];
    const m = all.reduce((s, [, y]) => (s * y) / gcd(s, y), 1);
    const k = (all.reduce((s, [x, y]) => gcd(s, (x * m) / y), 0) || 1) * Math.sign(lead);
    return [k / m, q.map((c) => Math.round((c * m) / k) + 0)];
  };
  const [[a, N], [b, Q]] = [clean(n), clean(d)];
  return { c: a / b, N, Q };
}
/** A bound that isn't a fraction is rounded to the safe side: 2e² = 14.78 is written as 15. */
export function neatly(K: number, lower = false): number {
  if (fraction(K)) return K;
  const digit = 10 ** (Math.floor(Math.log10(K)) - 1);
  return Number(((lower ? Math.floor : Math.ceil)(K / digit) * digit).toPrecision(2));
}
const spread = (p: Poly) => p.filter((c) => c !== 0).length > 1;
/** The fraction as it's written: 5/(2x), and not 5/2 · 1/x. */
function fractionTex(k: number, top: string, Q: Poly, bottom: string): string {
  const f = fraction(k);
  const [n, d] = f ?? [k, 1];
  const wrap = (k: number, body: string) => (k === 1 || /^\\left\|/.test(body) || !/[+-]/.test(body) ? body : `\\left(${body}\\right)`);
  const up = top === "1" ? coef(n) : times(n, wrap(n, top));
  const down = degree(Q) === 0 ? (d === 1 ? "" : String(d)) : times(d, wrap(d, bottom));
  return down ? `\\frac{${up}}{${down}}` : up;
}

const bare = (x: string) => x.replace(/\s|\\,/g, "");
/** a = b < c in one line, without a step that says the same thing twice. */
export const joined = (start: string, chain: readonly [string, string][]): string =>
  chain.reduce(({ last, out }, [r, x]) => (bare(x) === bare(last) ? { last, out } : { last: x, out: out + r + x }), { last: start, out: start }).out;

const RADII = [1, 1 / 2, 1 / 4, 1 / 10, 1 / 20, 1 / 100];

/** Near a: |c·N/Q| ≤ K·|x−a|ᵏ, when N(a) = 0. `lower`: the other way, |c·N/Q| ≥ K·|x−a|^(−k), when Q(a) = 0; then the sign doesn't change either. */
export function near(r: Quotient, q: Question, lower = false): (Bound & { sign: number }) | null {
  const { v, a, side } = q;
  const s = measureTex(q);
  const strip = (p: Poly): [Poly, number] => { let k = 0; while (degree(p) >= 1 && Math.abs(polyAt(p, a)) < 1e-9 * Math.max(...p.map(Math.abs))) { p = polyDivide(p, [-a, 1]).quotient; k++; } return [p, k]; };
  const [[M, up], [D, down]] = [strip(r.N), strip(r.Q)];
  if (degree(r.N) < 0 || (lower ? !down : !up || down)) return null;
  const [m, d] = [shifted(M, a), shifted(D, a)];
  const rest = (p: Poly, x: number) => p.slice(1).reduce((sum, c, i) => sum + Math.abs(c) * x ** (i + 1), 0);
  const least = (p: Poly, x: number) => Math.abs(p[0]) - rest(p, x);
  const most = (p: Poly, x: number) => Math.abs(p[0]) + rest(p, x);
  const flat = m.length === 1 && d.length === 1;
  const x = flat ? Infinity : RADII.find((x) => least(d, x) > 0 && (!lower || least(m, x) > 0));
  if (x === undefined) return null;
  const lines: Step[] = [];
  const around = (c: Poly, of: string) => {
    const t = a === 0 ? v : `\\left(${v}${a < 0 ? "+" : "-"}${numberTex(Math.abs(a))}\\right)`;
    const term = (k: number, body: string) => (k === 0 ? coef(Math.abs(c[0])) : times(Math.abs(c[k]), powered(body, k)));
    const order = c.map((_, k) => k).filter((k) => c[k] !== 0);
    const write = (list: number[], body: string, sign: (k: number, i: number) => string) => list.map((k, i) => `${sign(k, i)}${term(k, body)}`).join("");
    const high = [...order].reverse();
    return {
      // |x+2| = |(x−2)+4|
      start: `${abs(of)}${a === 0 ? "" : `=${abs(write(high, t, (k, i) => (c[k] < 0 ? "-" : i ? "+" : "")))}`}`,
      high: write(high, s, (_, i) => (i ? "+" : "")),
      low: write(order, s, (_, i) => (i ? "-" : "")),
    };
  };
  const upper = (p: Poly, c: Poly) => { if (c.length > 1) { const t = around(c, e(p, v)); lines.push({ latex: `${t.start}\\le ${t.high}<${coef(most(c, x))}` }); } return c.length > 1 ? most(c, x) : Math.abs(c[0]); };
  const under = (p: Poly, c: Poly) => { if (c.length > 1) { const t = around(c, e(p, v)); lines.push({ latex: `${t.start}\\ge ${t.low}>${coef(least(c, x))}` }); } return c.length > 1 ? least(c, x) : Math.abs(c[0]); };
  const k = Math.abs(r.c);
  const [top, bottom] = lower ? [under(M, m), upper(D, d)] : [upper(M, m), under(D, d)];
  if (lower && d.length > 1) under(D, d);
  const K = (k * top) / bottom;
  const factor = (p: Poly, power: string) => [power === "1" ? "" : power, degree(p) === 0 ? (Math.abs(p[0]) === 1 && power !== "1" ? "" : coef(Math.abs(p[0]))) : abs(e(p, v))].join("") || "1";
  const own = `${fractionTex(k, factor(M, powered(s, up)), r.Q, factor(D, powered(s, down)))}`;
  const last = lower ? fractionTex(K, "1", [0, 1], powered(s, down)) : sizeTex(q, K, up);
  const sign = Math.sign(r.c * m[0] * d[0]) * (down % 2 ? side ?? 1 : 1);
  return { K, p: lower ? down : up, from: x, lines, own: abs(tex(scaled(r.c, rationalExpr(r, v)))), chain: [["=", own], ...(flat ? [] : [[lower ? ">" : "<", last] as [string, string]])], sign };
}
const rationalExpr = ({ N, Q }: Quotient, v: string): Expr => (degree(Q) === 0 ? scaled(1 / Q[0], fromPoly(N, v)) : { t: "bin", op: "/", a: fromPoly(N, v), b: fromPoly(Q, v) });

/** Far away: |c·N/Q| ≤ K/|x|ᵖ. `lower`: |c·N/Q| ≥ K·|x|ᵖ, when N is the greater one. */
export function far(r: Quotient, q: Question, lower = false): (Bound & { sign: number }) | null {
  const { v, a } = q;
  const p = (degree(r.Q) - degree(r.N)) * (lower ? -1 : 1);
  if (degree(r.N) < 0 || p <= 0) return null;
  const s = measureTex(q);
  const lines: Step[] = [];
  let from = 0;
  // at −∞ every term is taken with its absolute value
  const seen = (p: Poly) => (a > 0 ? e(p, v) : abs(e(p, v)));
  const word = (n: number, k: number) => times(n, powered(s, k));
  const upper = (p: Poly) => {
    const n = degree(p);
    const used = p.filter((c, i) => c !== 0 && (a < 0 || c > 0 || i === n));
    const sum = used.reduce((x, c) => x + Math.abs(c), 0);
    if (spread(p)) {
      if (used.length > 1) from = Math.max(from, 1);
      const list = p.map((c, i) => [Math.abs(c), i, c] as const).filter(([c, i, x]) => c && (a < 0 || x > 0 || i === n)).reverse();
      lines.push({ latex: joined(seen(p), [["\\le ", list.map(([c, i]) => (i ? word(c, i) : coef(c))).join("+")], ["\\le ", word(sum, n)]]) });
    }
    return sum;
  };
  const under = (p: Poly) => {
    const n = degree(p);
    const lead = p[n];
    const bad = p.map((c, i) => [Math.abs(c), i, c] as const).filter(([c, i, x]) => i < n && c && (a < 0 || x < 0)).reverse();
    if (!spread(p)) return lead;
    if (!bad.length) { lines.push({ latex: `${seen(p)}\\ge ${word(lead, n)}` }); return lead; }
    const least = Math.max(1, Math.ceil((2 * bad.reduce((x, [c]) => x + c, 0)) / lead - 1e-9));
    from = Math.max(from, least);
    lines.push({ why: `לכל $${s}\\ge ${least}$`, latex: joined(seen(p), [["\\ge ", `${word(lead, n)}${bad.map(([c, i]) => `-${i ? word(c, i) : coef(c)}`).join("")}`], ["\\ge ", word(lead / 2, n)]]) });
    return lead / 2;
  };
  const k = Math.abs(r.c);
  const [top, bottom] = lower ? [under(r.N), upper(r.Q)] : [upper(r.N), under(r.Q)];
  if (lower && spread(r.Q)) under(r.Q);
  const K = (k * top) / bottom;
  const own = fractionTex(k, degree(r.N) === 0 ? "1" : seen(r.N), r.Q, seen(r.Q));
  const plain = !spread(r.N) && !spread(r.Q);
  const sign = Math.sign(r.c) * (a < 0 && (degree(r.N) + degree(r.Q)) % 2 ? -1 : 1);
  const last = lower ? times(K, powered(s, p)) : sizeTex(q, K, p);
  return { K, p, from, lines, own: abs(tex(scaled(r.c, rationalExpr(r, v)))), chain: [["=", own], ...(last === own ? [] : [[plain ? "=" : lower ? "\\ge " : "\\le ", last] as [string, string]])], sign };
}

const WAVES = new Set(["sin", "cos"]);
const isWave = (x: Expr) => x.t === "call" && WAVES.has(x.fn);
/** (−1)ⁿ */
const isFlip = (x: Expr) => x.t === "bin" && x.op === "^" && x.a.t !== "var" && Math.abs(evaluate(x.a, {})) === 1;
const at = (x: Expr, q: Question) => evaluate(x, { [q.v]: q.a });
const expression = (items: readonly Item[], c = 1): Expr => total([scaled(c, items.reduce<Expr>((s, { base, power }) => { const x: Expr = power === 1 ? base : { t: "bin", op: "^", a: base, b: num(power) }; return s.t === "num" && s.v === 1 ? x : { t: "bin", op: "*", a: s, b: x }; }, num(1)))]);

/** One term that isn't rational, minus its own value at the point. */
function piece(term: Expr, q: Question): { bound: Bound; value: number } | null {
  const { v, a } = q;
  const s = measureTex(q);
  const { c, items } = factorsOf(term);
  const [plain, other] = [items.filter((i) => Number.isInteger(i.power) && toRational(i.base, v)), items.filter((i) => !(Number.isInteger(i.power) && toRational(i.base, v)))];
  if (!other.length) return null;
  const R = plain.length ? quotient(toRational(expression(plain), v)!) : { c: 1, N: [1], Q: [1] };
  if (!R) return null;
  const small = (r: Quotient) => (isFar(q) ? far(r, q) : near(r, q));

  // sin(3x)/x at 0
  if (!isFar(q) && a === 0 && other.length === 1 && other[0].power === 1 && other[0].base.t === "call" && other[0].base.fn === "sin" && degree(R.N) === 0 && R.Q.length === 2 && R.Q[0] === 0) {
    const l = linear(other[0].base.args[0], v);
    if (!l || l[1]) return null;
    const k = l[0];
    const m = (c * R.c * R.N[0]) / R.Q[1];
    const u = tex(scaled(Math.abs(k), { t: "var", name: v }));
    const K = neatly((Math.abs(m * k) * (k * k)) / 2);
    return {
      value: m * k,
      bound: {
        K, p: 2, from: Math.min(1, 1 / Math.abs(k)), own: abs(`${tex(term)}-${numberTex(m * k)}`.replace("--", "+")),
        lines: [{ why: "אי-שוויון ידוע, ממעגל היחידה", latex: `\\cos u<\\frac{\\sin u}{u}<1\\quad\\left(0<|u|<\\frac{\\pi}{2}\\right)` }, { latex: `0<1-\\frac{\\sin u}{u}<1-\\cos u=2\\sin^2\\frac{u}{2}\\le\\frac{u^2}{2}${u === v ? "" : `,\\quad u=${u}`}` }],
        chain: [["<", sizeTex(q, K, 2)]],
      },
    };
  }
  // something bounded, times something that goes to 0
  if (other.every((i) => Number.isInteger(i.power) && i.power > 0 && (isWave(i.base) || isFlip(i.base)))) {
    const b = small({ ...R, c: R.c * c });
    if (b) {
      const wave = other.filter((i) => isWave(i.base));
      return { value: 0, bound: { ...b, own: abs(tex(term)), lines: [...(wave.length ? [{ latex: `${abs(tex(expression(wave)))}\\le 1` }] : []), ...b.lines], chain: [[wave.length ? "\\le " : "=", b.chain[0][1]], ...b.chain.slice(1)] } };
    }
  }
  if (isFar(q)) {
    // √ of something that goes to 0: 1/√n, 3/√(n²+1)
    const roots = other.every((i) => Math.abs(Math.abs(i.power) - 0.5) < 1e-12 || isWave(i.base) || isFlip(i.base)) ? other.filter((i) => !Number.isInteger(i.power)) : [];
    if (roots.length) {
      const inside = expression([...roots.map((i) => ({ ...i, power: i.power * 2 })), ...plain.map((i) => ({ ...i, power: i.power * 2 }))]);
      const r = toRational(inside, v);
      const b = r && small(quotient(r)!);
      if (!b) return null;
      const K = neatly(Math.abs(c) * Math.sqrt(b.K));
      const rest = Math.abs(c) === 1 && other.length === roots.length ? [] : [["\\le ", times(Math.abs(c), `\\sqrt{${b.chain[0][1]}}`)] as [string, string]];
      return { value: 0, bound: { ...b, K, p: b.p / 2, own: abs(tex(term)), chain: [...rest, [b.chain.length > 1 || !fraction(Math.sqrt(b.K)) ? "\\le " : "=", sizeTex(q, K, b.p / 2)]] } };
    }
    // arctan x is π/2 − arctan(1/x)
    const u = other[0].base.t === "call" && other[0].base.fn === "atan" ? linear(other[0].base.args[0], v) : null;
    if (u && !u[1] && other.length === 1 && !plain.length && other[0].power === 1) {
      const up = Math.sign(u[0] * a);
      const K = neatly(Math.abs(c / u[0]));
      const value = (c * up * Math.PI) / 2;
      const w = `${times(Math.abs(u[0]), s)}`;
      return { value, bound: { K, p: 1, from: 0, own: abs(`${tex(term)}${value > 0 ? "-" : "+"}${numberTex(Math.abs(value))}`), lines: [{ why: "לכל $t>0$", latex: `\\frac{\\pi}{2}-\\arctan t=\\arctan\\frac{1}{t}<\\frac{1}{t}` }], chain: [["=", times(Math.abs(c), `\\arctan\\frac{1}{${w}}`)], ["<", sizeTex(q, K, 1)]] } };
    }
    return null;
  }

  // c·w(u) − c·w(u₀), where w can't grow faster than its argument
  if (plain.length || other.length !== 1) return null;
  const { base, power } = other[0];
  const exponent = isExp(base);
  const root = power === 0.5;
  if (!root && power !== 1) return null;
  const inner = root ? base : exponent ?? (base.t === "call" && ["sin", "cos", "atan", "abs", "ln"].includes(base.fn) ? base.args[0] : null);
  const r = inner && toRational(inner, v);
  if (!inner || !r) return null;
  const u0 = at(inner, q);
  if (!Number.isFinite(u0)) return null;
  const move = quotient([polyAdd(r[0], polyMul(r[1], [u0]), -1), r[1]]);
  const b = move && near(move, q);
  if (!b) return null;
  const value = c * at(root ? { t: "call", fn: "sqrt", args: [base] } : base, q);
  if (!Number.isFinite(value)) return null;
  const k = Math.abs(c);
  const own = abs(`${tex(term)}${lessTex(term, v, a, value)}`);
  const first = tex(base);
  const change = inner.t === "var" ? s : abs(`${tex(inner)}${lessTex(inner, v, a, u0)}`);
  const goOn = (K: number): [string, string] => ["\\le ", sizeTex(q, K, b.p)];
  if (root) {
    // √u − √u₀ = (u − u₀)/(√u + √u₀)
    if (Math.abs(u0) < 1e-12) {
      const K = neatly(k * Math.sqrt(b.K));
      return { value, bound: { ...b, K, p: b.p / 2, own, chain: [[b.chain.length > 1 || !fraction(Math.sqrt(b.K)) ? "\\le " : "=", sizeTex(q, K, b.p / 2)]] } };
    }
    const w = Math.sqrt(u0);
    const K = neatly((k * b.K) / w);
    return { value, bound: { ...b, K, own, chain: [["=", times(k, `\\frac{${change}}{\\sqrt{${first}}+${numberTex(w)}}`)], ["\\le ", times(k, `\\frac{${change}}{${numberTex(w)}}`)], goOn(K)] } };
  }
  if (exponent) {
    const K = neatly(2 * k * Math.exp(u0) * b.K);
    const from = Math.min(b.from, 1, (1 / b.K) ** (1 / b.p));
    const e0 = numberTex(Math.exp(u0));
    return { value, bound: { ...b, K, from, own, lines: [...b.lines, { why: "אי-שוויון ידוע, לכל $|t|\\le1$", latex: "\\left|e^t-1\\right|\\le 2|t|" }], chain: [["=", times(k, `${e0 === "1" ? "" : e0}\\left|e^{${tex(total([inner, num(-u0)]))}}-1\\right|`)], ["\\le ", times(2 * k, `${e0 === "1" ? "" : `${e0}\\cdot `}${change}`)], goOn(K)] } };
  }
  const fn = base.t === "call" ? base.fn : "";
  if (fn === "ln") {
    if (u0 <= 0) return null;
    const K = neatly((2 * k * b.K) / u0);
    const from = Math.min(b.from, (u0 / (2 * b.K)) ** (1 / b.p));
    const ratioTex = u0 === 1 ? change : `\\frac{${change}}{${numberTex(u0)}}`;
    return { value, bound: { ...b, K, from, own, lines: [...b.lines, { why: "אי-שוויון ידוע, לכל $|t|\\le\\frac12$", latex: "\\left|\\ln(1+t)\\right|\\le 2|t|" }], chain: [["\\le ", times(2 * k, ratioTex)], goOn(K)] } };
  }
  const known = { sin: "\\left|\\sin u-\\sin w\\right|\\le|u-w|", cos: "\\left|\\cos u-\\cos w\\right|\\le|u-w|", atan: "\\left|\\arctan u-\\arctan w\\right|\\le|u-w|", abs: "\\big||u|-|w|\\big|\\le|u-w|" }[fn]!;
  const K = k * b.K;
  return { value, bound: { ...b, K, own, lines: [...b.lines, { why: "אי-שוויון ידוע", latex: known }], chain: [["\\le ", times(k, change)], goOn(K)] } };
}

/** √u − √w, where u − w is of a lower degree: multiplied by the conjugate. */
function conjugate(f: Expr, q: Question): Bound | null {
  const terms = termsOf(f);
  if (!isFar(q) || terms.length !== 2) return null;
  const [x, y] = terms.map(factorsOf);
  const inside = [x, y].flatMap((t) => (t.items.length === 1 && t.items[0].power === 0.5 && Math.abs(t.c) === 1 ? [t.items[0].base] : []));
  if (inside.length < 2 || x.c !== -y.c) return null;
  const [u, w] = x.c > 0 ? inside : inside.reverse();
  const [a, b] = [toRational(u, q.v), toRational(w, q.v)];
  if (!a || !b || degree(a[1]) || degree(b[1])) return null;
  const gap = polyAdd(a[0], b[0], -1);
  const r = quotient([polyMul(gap, gap), a[0]]);
  const bound = r && far(r, q);
  if (!bound) return null;
  const [top, root] = [abs(e(gap, q.v)).replace(/^\\left\|(\d+)\\right\|$/, "$1"), `\\sqrt{${tex(u)}}`];
  const K = neatly(Math.sqrt(bound.K));
  return { ...bound, K, p: bound.p / 2, own: abs(tex(f)), chain: [["=", `\\frac{${top}}{${root}+\\sqrt{${tex(w)}}}`], ["\\le ", `\\frac{${top}}{${root}}`], ["\\le ", sizeTex(q, K, bound.p / 2)]] };
}

/** |f − L| ≤ K·sᵖ with everything that has to be shown for it, or null when no simple bound is known. */
export function boundOf(q: Question): Bound | null {
  const { f, v, L } = q;
  const small = (r: Quotient | null) => r && (isFar(q) ? far(r, q) : near(r, q));
  const own = abs(`${tex(f)}${lessTex(f, v, q.a, L)}`);
  const minus = (r: [Poly, Poly], c: number): [Poly, Poly] => [polyAdd(r[0], r[1], -c), r[1]];
  const whole = toRational(f, v);
  if (whole) { const b = small(quotient(minus(whole, L))); return b && { ...b, own }; }
  const roots = L === 0 ? conjugate(f, q) : null;
  if (roots) return { ...roots, own };

  const terms = termsOf(f);
  const plain = terms.filter((t) => toRational(t, v));
  const parts: Bound[] = [];
  let sum = 0;
  for (const t of terms.filter((t) => !plain.includes(t))) {
    const b = piece(t, q);
    if (!b) return null;
    parts.push(b.bound);
    sum += b.value;
  }
  const rest = plain.length ? minus(toRational(total(plain), v)!, L - sum) : [[sum - L], [1]] as [Poly, Poly];
  const left = quotient(rest)!;
  if (degree(left.N) >= 0 && !(degree(left.N) === 0 && Math.abs(left.c) < 1e-9)) {
    const b = small(left);
    if (!b) return null;
    parts.unshift(b);
  }
  if (parts.length === 1) return { ...parts[0], own };
  // the triangle inequality
  const [far_, p] = [isFar(q), Math.min(...parts.map((b) => b.p))];
  const K = parts.reduce((s, b) => s + b.K, 0);
  const mixed = parts.some((b) => b.p !== p);
  const from = far_ ? Math.max(mixed ? 1 : 0, ...parts.map((b) => b.from)) : Math.min(mixed ? 1 : Infinity, ...parts.map((b) => b.from));
  const each = parts.map((b) => ({ latex: joined(b.own, b.chain) }));
  return {
    K, p, from, own, lines: [...parts.flatMap((b) => b.lines), ...each],
    chain: [["\\le ", parts.map((b) => b.own).join("+")], ["\\le ", parts.map((b) => sizeTex(q, b.K, b.p)).join("+")], [mixed ? "\\le " : "=", sizeTex(q, K, p)]],
  };
}

/** |f| ≥ K·s^(−p) and its sign, for a rational function that goes to ±∞. */
export function growthOf(q: Question): (Bound & { sign: number }) | null {
  const whole = toRational(q.f, q.v);
  const r = whole && quotient(whole);
  return r && (isFar(q) ? far(r, q, true) : near(r, q, true));
}
