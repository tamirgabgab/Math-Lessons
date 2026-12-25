import { bin, call, num, substitute, toNotebook as toLatex, variable, type Expr } from "../investigate/expr";
import { build, factorsOf, isExp, itemExpr, key, linear, show, type Item, type Work } from "./factors";
import { secant } from "./parts";
import { constant, degree, fromPoly, hasVariable, lnAbs, polyAdd, polyDivide, polyMul, powerOf, scaled, termsOf, toPoly, toRational, total, trim, type Poly } from "./poly";
import { settle } from "./settle";
import { cancel } from "./simplify";

/** Integrals of sin and cos: powers, products of different angles, and fractions. */

type Call = Extract<Expr, { t: "call" }>;
type Wave = Call & { fn: "sin" | "cos" | "tan" | "cot" };
const wave = (e: Expr): e is Wave => e.t === "call" && /^(sin|cos|tan|cot)$/.test(e.fn);
const parity = (n: number) => Math.abs(n % 2);

/** sin^m · cos^n of one angle, with whole powers. */
export function trigPowers(w: Work, e: Expr, v: string): Expr | null {
  const { c, items } = factorsOf(e);
  if (!items.length || !items.every((i) => wave(i.base) && Number.isInteger(i.power))) return null;
  const arg = (items[0].base as Call).args[0];
  const l = linear(arg, v);
  if (!l || !items.every((i) => key((i.base as Call).args[0]) === key(arg))) return null;
  const [S, K, T, G] = ["sin", "cos", "tan", "cot"].map((f) => call(f, arg));
  let [m, n] = [0, 0];
  for (const i of items) {
    const f = (i.base as Call).fn;
    if (f === "sin") m += i.power;
    else if (f === "cos") n += i.power;
    else {
      m += f === "tan" ? i.power : -i.power;
      n += f === "tan" ? -i.power : i.power;
    }
  }
  const same = m === -n && m !== 0;
  const [p, base, under] = m > 0 ? [m, T, K] : [-m, G, S];
  if (same && p >= 2) {
    // tan^p = tan^(p−2) · (1/cos² − 1)
    const next = total([scaled(c, build(1, [{ base, power: p - 2 }, { base: under, power: -2 }])), scaled(-c, powerOf(base, p - 2))]);
    w.add("trig", `לפי $${toLatex(powerOf(base, 2))}=${toLatex(bin("-", bin("/", num(1), powerOf(under, 2)), num(1)))}$:\n$${toLatex(e)}=${toLatex(next)}$`);
    return w.solve(next, v);
  }
  const plain = build(c, [{ base: S, power: m }, { base: K, power: n }]);
  if (items.some((i) => /^(tan|cot)$/.test((i.base as Call).fn))) {
    w.add("trig", `כותבים בעזרת סינוס וקוסינוס: $${toLatex(e)}=${toLatex(plain)}$`);
    return w.solve(plain, v);
  }
  for (const [odd, other, one, co] of [[m, n, S, K], [n, m, K, S]] as const) {
    if (odd < 3 || parity(odd) === 0) continue;
    const next = scaled(c, build(1, [{ base: bin("-", num(1), powerOf(co, 2)), power: (odd - 1) / 2 }, ...(other ? [{ base: co, power: other }] : []), { base: one, power: 1 }]));
    w.add("trig", `חזקה אי-זוגית: שומרים גורם אחד של $${toLatex(one)}$, והשאר לפי $\\sin^2+\\cos^2=1$:\n$${toLatex(e)}=${toLatex(next)}$`);
    return w.solve(next, v);
  }
  if (m >= 0 && n >= 0) {
    if (parity(m) || parity(n) || m + n > 8) return null;
    const double = call("cos", scaled(2, arg));
    // sin² = (1 − cos 2x)/2 and cos² = (1 + cos 2x)/2, multiplied out as a polynomial in cos 2x
    let q: Poly = [c];
    for (let i = 0; i < m / 2; i++) q = polyMul(q, [0.5, -0.5]);
    for (let i = 0; i < n / 2; i++) q = polyMul(q, [0.5, 0.5]);
    const next = total(q.map((k, i) => (k === 0 ? num(0) : i === 0 ? constant(k) : scaled(k, powerOf(double, i)))));
    w.add("trig", `חזקות זוגיות: זהויות של זווית כפולה, $\\sin^2 t=\\frac{1-\\cos 2t}{2}$ ו-$\\cos^2 t=\\frac{1+\\cos 2t}{2}$:\n$${toLatex(e)}=${toLatex(next)}$`);
    return w.solve(next, v);
  }
  if (m + n === -1 && (m === 0 || n === 0)) {
    if (n === -1) {
      const F = lnAbs(total([bin("/", num(1), K), T]));
      w.add("trig", `מכפילים ומחלקים ב-$${toLatex(total([bin("/", num(1), K), T]))}$. המונה נעשה הנגזרת של המכנה${l[0] === 1 ? "" : ", עד כדי קבוע"}:\n$${show(e, v)}=${toLatex(scaled(c / l[0], F))}$`, "טריק: נגזרת המכנה במונה");
      return scaled(c / l[0], F);
    }
    const half = scaled(0.5, arg);
    const F = lnAbs(call("tan", half));
    w.add("trig", `לפי $${toLatex(S)}=2${toLatex(call("sin", half))}${toLatex(call("cos", half))}$, ומחלקים מונה ומכנה ב-$${toLatex(powerOf(call("cos", half), 2))}$:\n$\\frac{1}{${toLatex(S)}}=\\frac{1/(2\\cos^2)}{\\tan}$ בזווית $${toLatex(half)}$, והמונה הוא נגזרת המכנה${l[0] === 1 ? "" : ", עד כדי קבוע"}:\n$${show(e, v)}=${toLatex(scaled(c / l[0], F))}$`, "טריק: נגזרת המכנה במונה");
    return scaled(c / l[0], F);
  }
  if (parity(m + n) === 0 && m + n <= -2) {
    // everything in tan (or cot) and one 1/cos² (or 1/sin²), which is its derivative
    const [k, t, down, sign] = m >= 0 || n < 0 ? [m, T, K, 1] : [n, G, S, -1];
    const u = v === "u" ? "w" : "u";
    const j = -(m + n) / 2 - 1;
    const body = (x: Expr) => build(1, [...(k ? [{ base: x, power: k }] : []), ...(j ? [{ base: bin("+", num(1), powerOf(x, 2)), power: j }] : [])]);
    const inU = scaled((sign * c) / l[0], body(variable(u)));
    const written = j || k ? `$${toLatex(plain)}=${toLatex(scaled(c, body(t)))} \\cdot ${toLatex(bin("/", num(1), powerOf(down, 2)))}$${j ? `, כי $1+${toLatex(powerOf(t, 2))}=${toLatex(bin("/", num(1), powerOf(down, 2)))}$` : ""}.\n` : "";
    w.add("substitution", `${written}מציבים $${u}=${toLatex(t)}$, ולכן $d${u}=${toLatex(scaled(sign * l[0], bin("/", num(1), powerOf(down, 2))))}\\,d${v}$:\n$${show(e, v)}=${show(inU, u)}$`);
    const F = w.solve(inU, u);
    return F && substitute(F, u, t);
  }
  for (const [even, neg, top, bottom] of [[m, n, S, K], [n, m, K, S]] as const) {
    if (even < 2 || parity(even) || neg >= 0) continue;
    let q: Poly = [c];
    for (let i = 0; i < even / 2; i++) q = polyMul(q, [1, 0, -1]);
    const next = total(q.map((k, i) => (k === 0 ? num(0) : i + neg === 0 ? constant(k) : scaled(k, itemExpr({ base: bottom, power: i + neg })))));
    w.add("trig", `לפי $${toLatex(powerOf(top, 2))}=1-${toLatex(powerOf(bottom, 2))}$:\n$${toLatex(e)}=${toLatex(next)}$`);
    return w.solve(next, v);
  }
  if (m < 0 && n < 0) {
    const next = total([scaled(c, build(1, [{ base: S, power: m + 2 }, { base: K, power: n }].filter((i) => i.power))), scaled(c, build(1, [{ base: S, power: m }, { base: K, power: n + 2 }].filter((i) => i.power)))]);
    w.add("trig", `כותבים במונה $1=\\sin^2+\\cos^2$ ומפצלים:\n$${toLatex(e)}=${toLatex(next)}$`);
    return w.solve(next, v);
  }
  return secant(w, e, v);
}

/** sin 2x · cos 3x, x · sin²x, e^x sin x cos x: products become sums of single waves. */
export function waveProducts(w: Work, e: Expr, v: string): Expr | null {
  const { c, items } = factorsOf(e);
  const tan2 = items.find((i) => wave(i.base) && /^(tan|cot)$/.test(i.base.fn) && i.power === 2);
  if (tan2 && items.length > 1) {
    const under = call((tan2.base as Call).fn === "tan" ? "cos" : "sin", ...(tan2.base as Call).args);
    const others = items.filter((i) => i !== tan2);
    const next = total([build(c, [...others, { base: under, power: -2 }]), scaled(-1, build(c, others))]);
    w.add("trig", `לפי $${toLatex(powerOf(tan2.base, 2))}=${toLatex(bin("/", num(1), powerOf(under, 2)))}-1$:\n$${toLatex(e)}=${toLatex(next)}$`);
    return w.solve(next, v);
  }
  const waves = items.filter((i) => i.base.t === "call" && /^(sin|cos)$/.test(i.base.fn) && Number.isInteger(i.power) && i.power > 0 && linear(i.base.args[0], v));
  const others = items.filter((i) => !waves.includes(i));
  if (!others.every((i) => toPoly(itemExpr(i), v) || (isExp(i.base) && linear(isExp(i.base)!, v)))) return null;
  const list = waves.flatMap((i) => Array.from({ length: i.power }, () => i.base as Call));
  if (list.length < 2 || list.length > 5) return null;
  interface Term { c: number; fn: "sin" | "cos"; arg: [number, number] }
  const read = (x: Call): Term => ({ c: 1, fn: x.fn as "sin" | "cos", arg: linear(x.args[0], v)! });
  let sum = [read(list[0])];
  for (const x of list.slice(1).map(read)) {
    sum = sum.flatMap((y): Term[] => {
      const plus: [number, number] = [y.arg[0] + x.arg[0], y.arg[1] + x.arg[1]];
      const minus: [number, number] = [y.arg[0] - x.arg[0], y.arg[1] - x.arg[1]];
      const k = y.c / 2;
      if (y.fn === "cos" && x.fn === "cos") return [{ c: k, fn: "cos", arg: minus }, { c: k, fn: "cos", arg: plus }];
      if (y.fn === "sin" && x.fn === "sin") return [{ c: k, fn: "cos", arg: minus }, { c: -k, fn: "cos", arg: plus }];
      return [{ c: k, fn: "sin", arg: plus }, { c: y.fn === "sin" ? k : -k, fn: "sin", arg: minus }];
    });
  }
  const joined: { c: number; e: Expr | null }[] = [];
  for (const t of sum) {
    const flip = t.arg[0] < 0;
    const arg = flip ? ([-t.arg[0], -t.arg[1]] as const) : t.arg;
    const k = flip && t.fn === "sin" ? -t.c : t.c;
    const x = fromPoly(trim([arg[1], arg[0]]), v);
    if (!hasVariable(x) && t.fn === "sin" && arg[1] === 0) continue;
    const f = hasVariable(x) ? call(t.fn, x) : null;
    const value = f ? k : k * (t.fn === "sin" ? Math.sin(arg[1]) : Math.cos(arg[1]));
    const old = joined.find((j) => (j.e && f ? key(j.e) === key(f) : j.e === f));
    if (old) old.c += value;
    else joined.push({ c: value, e: f });
  }
  const terms = joined.filter((j) => Math.abs(j.c) > 1e-12);
  const flat = total(terms.map((t) => (t.e ? scaled(t.c, t.e) : constant(t.c))));
  const next = total(terms.map((t) => build(c * t.c, [...others, ...(t.e ? [{ base: t.e, power: 1 }] : [])])));
  const product = build(1, waves);
  const one = list.every((x) => key(x.args[0]) === key(list[0].args[0]));
  w.add("trig", `${one ? "זהויות של זווית כפולה" : "נוסחאות מכפלה לסכום"}: $${toLatex(product)}=${toLatex(flat)}$. לכן\n$${show(e, v)}=${show(next, v)}$`);
  return w.solve(next, v);
}

// ---------- fractions of sin and cos ----------

/** A polynomial in s = sin θ and c = cos θ. */
type P2 = { i: number; j: number; k: number }[];
const clean2 = (p: P2): P2 => {
  const out: P2 = [];
  for (const t of p) {
    const same = out.find((x) => x.i === t.i && x.j === t.j);
    if (same) same.k += t.k;
    else out.push({ ...t });
  }
  return out.filter((t) => Math.abs(t.k) > 1e-12);
};
const mul2 = (p: P2, q: P2) => clean2(p.flatMap((a) => q.map((b) => ({ i: a.i + b.i, j: a.j + b.j, k: a.k * b.k }))));
const add2 = (p: P2, q: P2, k = 1) => clean2([...p, ...q.map((t) => ({ ...t, k: t.k * k }))]);
const ONE: P2 = [{ i: 0, j: 0, k: 1 }];
const SIN: P2 = [{ i: 1, j: 0, k: 1 }];
const COS: P2 = [{ i: 0, j: 1, k: 1 }];

interface Fraction2 {
  N: P2;
  D: P2;
  arg: Expr;
  slope: number;
}
/** e as a quotient of polynomials in the sine and cosine of one angle. */
function inSinCos(e: Expr, v: string): Fraction2 | null {
  const args: { e: Expr; l: [number, number] }[] = [];
  let fine = true;
  const collect = (x: Expr): void => {
    if (wave(x)) {
      const l = linear(x.args[0], v);
      if (l) args.push({ e: x.args[0], l });
      else fine = false;
    } else if (x.t === "neg") collect(x.a);
    else if (x.t === "bin") [x.a, x.b].forEach(collect);
    else if (x.t === "var" || x.t === "call") fine = false;
  };
  collect(e);
  if (!fine || !args.length) return null;
  const least = args.reduce((a, b) => (Math.abs(b.l[0]) < Math.abs(a.l[0]) ? b : a));
  const multiple = (l: [number, number]) => {
    const n = l[0] / least.l[0];
    return Number.isInteger(n) && n > 0 && n <= 4 && Math.abs(l[1] - n * least.l[1]) < 1e-9 ? n : 0;
  };
  if (!args.every((a) => multiple(a.l))) return null;
  const angle = (n: number): [P2, P2] => {
    let [s, c] = [SIN, COS];
    for (let i = 1; i < n; i++) [s, c] = [add2(mul2(s, COS), mul2(c, SIN)), add2(mul2(c, COS), mul2(s, SIN), -1)];
    return [s, c];
  };
  const go = (x: Expr): [P2, P2] | null => {
    if (x.t === "num") return [[{ i: 0, j: 0, k: x.v }], ONE];
    if (x.t === "const") return [[{ i: 0, j: 0, k: x.name === "pi" ? Math.PI : Math.E }], ONE];
    if (x.t === "neg") {
      const a = go(x.a);
      return a && [mul2(a[0], [{ i: 0, j: 0, k: -1 }]), a[1]];
    }
    if (wave(x)) {
      const [s, c] = angle(multiple(linear(x.args[0], v)!));
      return x.fn === "sin" ? [s, ONE] : x.fn === "cos" ? [c, ONE] : x.fn === "tan" ? [s, c] : [c, s];
    }
    if (x.t !== "bin") return null;
    const a = go(x.a);
    if (!a) return null;
    if (x.op === "^") {
      const n = x.b.t === "num" ? x.b.v : NaN;
      if (!Number.isInteger(n) || Math.abs(n) > 4) return null;
      const up = (p: P2) => Array.from({ length: Math.abs(n) }).reduce<P2>((s) => mul2(s, p), ONE);
      return n >= 0 ? [up(a[0]), up(a[1])] : [up(a[1]), up(a[0])];
    }
    const b = go(x.b);
    if (!b) return null;
    if (x.op === "*") return [mul2(a[0], b[0]), mul2(a[1], b[1])];
    if (x.op === "/") return [mul2(a[0], b[1]), mul2(a[1], b[0])];
    return key(a[1] as never) === key(b[1] as never) ? [add2(a[0], b[0], x.op === "+" ? 1 : -1), a[1]] : [add2(mul2(a[0], b[1]), mul2(b[0], a[1]), x.op === "+" ? 1 : -1), mul2(a[1], b[1])];
  };
  const r = go(e);
  if (!r || !r[0].length || !r[1].length) return null;
  // powers that both sides share
  const least2 = (f: "i" | "j") => Math.min(...[...r[0], ...r[1]].map((t) => t[f]));
  const [i0, j0] = [least2("i"), least2("j")];
  const down = (p: P2) => p.map((t) => ({ i: t.i - i0, j: t.j - j0, k: t.k }));
  return { N: down(r[0]), D: down(r[1]), arg: least.e, slope: least.l[0] };
}

/** N/D as an expression in u, reduced, with whole coefficients where possible. */
function ratio(top: Poly, bottom: Poly, u: string): Expr {
  const r = toRational(cancel(bin("/", fromPoly(top, u), fromPoly(bottom, u)), u), u)!;
  const all = [...r[0], ...r[1]];
  const divisor = (p: number, q: number): number => (q === 0 ? p : divisor(q, p % q));
  let g = 1;
  for (const k of [1, 2, 3, 4, 5, 6, 9, 16, 25]) {
    if (!all.every((c) => Math.abs(c * k - Math.round(c * k)) < 1e-9)) continue;
    g = all.map((c) => Math.abs(Math.round(c * k))).reduce(divisor) / k;
    break;
  }
  if (r[1][degree(r[1])] < 0) g = -g;
  const [p, q] = r.map((x) => x.map((c) => c / g));
  if (degree(q) === 0) return fromPoly(p.map((c) => c / q[0]), u);
  const lead = p.length === 1 ? p[0] : 1;
  return lead < 0 ? scaled(-1, bin("/", constant(-lead), fromPoly(q, u))) : bin("/", fromPoly(p, u), fromPoly(q, u));
}

/** Expressions of tan that have a shorter name: arctan(tan y) = y, ln(1 + tan²y) = −2 ln|cos y|. */
function fold(e: Expr): Expr {
  if (e.t === "neg") return scaled(-1, fold(e.a));
  if (e.t === "bin") {
    const [a, b] = [fold(e.a), fold(e.b)];
    return e.op === "*" && !hasVariable(a) && b.t === "neg" ? scaled(-1, bin("*", a, b.a)) : e.op === "+" || e.op === "-" ? total([a, e.op === "-" ? scaled(-1, b) : b]) : bin(e.op, a, b);
  }
  if (e.t !== "call") return e;
  const x = e.args[0];
  if (e.fn === "atan" && x.t === "call" && x.fn === "tan") return x.args[0];
  if (e.fn === "ln") {
    const terms = termsOf(x.t === "call" && x.fn === "abs" ? x.args[0] : x);
    const square = terms.find((t) => t.t === "bin" && t.op === "^" && t.a.t === "call" && t.a.fn === "tan" && t.b.t === "num" && t.b.v === 2);
    if (terms.length === 2 && square && terms.some((t) => t.t === "num" && t.v === 1)) return neg2(lnAbs(call("cos", ...((square as Extract<Expr, { t: "bin" }>).a as Call).args)));
  }
  return e;
}
const neg2 = (e: Expr) => scaled(-2, e);

export function waveFraction(w: Work, e: Expr, v: string): Expr | null {
  const r = inSinCos(e, v);
  if (!r) return null;
  const { N, D, arg, slope } = r;
  if (D.length === 1) return null;
  const [S, K] = [call("sin", arg), call("cos", arg)];
  const items = (i: number, j: number): Item[] => [{ base: S, power: i }, { base: K, power: j }].filter((x) => x.power !== 0);
  const monomial = (t: { i: number; j: number; k: number }, i = 0, j = 0) => (items(t.i + i, t.j + j).length ? build(t.k, items(t.i + i, t.j + j)) : constant(t.k));
  const poly = (p: P2) => total([...p].sort((a, b) => a.i + a.j - b.i - b.j).map((t) => monomial(t)));

  // both in one function only: divide first
  for (const [other, one, base] of [["i", "j", K], ["j", "i", S]] as const) {
    if (![...N, ...D].every((t) => t[other] === 0)) continue;
    const list = (p: P2): Poly => trim(Array.from({ length: Math.max(...p.map((t) => t[one])) + 1 }, (_, n) => p.find((t) => t[one] === n)?.k ?? 0));
    const [p, q] = [list(N), list(D)];
    if (degree(p) < degree(q)) continue;
    const { quotient, rest } = polyDivide(p, q);
    if (degree(rest) < 0) continue;
    const lead = degree(rest) === 0 ? rest[0] : 1;
    const back = (x: Poly) => substitute(fromPoly(x, "u"), "u", base);
    const next = total([back(quotient), scaled(Math.sign(lead), bin("/", back(rest.map((x) => x * Math.sign(lead))), back(q)))]);
    w.add("fractions", `המונה והמכנה הם פולינומים ב-$${toLatex(base)}$, ולכן מחלקים קודם:\n$${toLatex(e)}=${toLatex(next)}$`, "חילוק");
    return w.solve(next, v);
  }

  // 1 ± cos or 1 ± sin below: the conjugate gives one square
  const square = D.length === 2 && D.find((t) => t.i === 0 && t.j === 0);
  const other = square && D.find((t) => t !== square)!;
  if (square && other && other.i + other.j === 1 && Math.abs(Math.abs(other.k) - Math.abs(square.k)) < 1e-12) {
    const sign = Math.sign(other.k * square.k);
    const cos = other.j === 1;
    const conjugate: P2 = [{ i: 0, j: 0, k: 1 }, { i: other.i, j: other.j, k: -sign }];
    const next = total(mul2(N, conjugate).map((t) => scaled(1 / square.k, monomial(t, cos ? -2 : 0, cos ? 0 : -2))));
    const [a, b] = [poly([{ i: 0, j: 0, k: 1 }, { ...other, k: sign }]), poly(conjugate)];
    const under = powerOf(cos ? S : K, 2);
    w.add("trig", `כופלים מונה ומכנה בצמוד $${toLatex(b)}$, כי $\\left(${toLatex(a)}\\right)\\left(${toLatex(b)}\\right)=${toLatex(under)}$:\n$${toLatex(e)}=${toLatex(next)}$`, "כפל בצמוד");
    return w.solve(next, v);
  }

  // the same for (1 ± cos)²
  for (const [cos, base, under] of [[true, K, S], [false, S, K]] as const) {
    for (const sign of [1, -1]) {
      const at = (n: number) => D.find((t) => (cos ? t.j : t.i) === n && (cos ? t.i : t.j) === 0)?.k ?? 0;
      if (D.length !== 3 || !at(0) || Math.abs(at(2) - at(0)) > 1e-12 || Math.abs(at(1) - 2 * sign * at(0)) > 1e-12) continue;
      const conjugate: P2 = [{ i: 0, j: 0, k: 1 }, { i: cos ? 0 : 1, j: cos ? 1 : 0, k: -sign }];
      const next = total(mul2(N, mul2(conjugate, conjugate)).map((t) => scaled(1 / at(0), monomial(t, cos ? -4 : 0, cos ? 0 : -4))));
      const b = poly(conjugate);
      w.add("trig", `כופלים מונה ומכנה ב-$\\left(${toLatex(b)}\\right)^2$, כי $\\left(1-${toLatex(powerOf(base, 2))}\\right)^2=${toLatex(powerOf(under, 4))}$:\n$${toLatex(e)}=${toLatex(next)}$`, "כפל בצמוד");
      return w.solve(next, v);
    }
  }

  const u = ["u", "t", "w"].find((x) => x !== v)!;
  const go = (inU: Expr, text: string, back: Expr) => {
    w.add("substitution", `${text}\n$${show(e, v)}=${show(inU, u)}$`);
    const F = w.solve(inU, u);
    return F && settle(fold(substitute(F, u, back)), v);
  };
  const par = (p: P2, f: (t: P2[number]) => number) => (p.every((t) => f(t) % 2 === 0) ? 0 : p.every((t) => f(t) % 2 === 1) ? 1 : -1);

  // odd in sin: u = cos. Odd in cos: u = sin
  for (const [one, rest, base, sign, other] of [["i", "j", K, -1, S], ["j", "i", S, 1, K]] as const) {
    const [a, b] = [par(N, (t) => t[one]), par(D, (t) => t[one])];
    if (a < 0 || b < 0 || a === b) continue;
    const list = (p: P2, shift: number): Poly => p.map((t) => {
      let q: Poly = Array.from({ length: t[rest] + 1 }, (_, n) => (n === t[rest] ? t.k : 0));
      for (let i = 0; i < (t[one] + shift) / 2; i++) q = polyMul(q, [1, 0, -1]);
      return q;
    }).reduce((x, y) => polyAdd(x, y));
    // N/D = other · (…): one factor goes to du
    const inU = ratio(list(N, a ? -1 : 0).map((x) => (sign * x) / slope), list(D, a ? 0 : 1), u);
    return go(inU, `הפונקציה אי-זוגית ב-$${toLatex(other)}$, ולכן מציבים $${u}=${toLatex(base)}$, ואז $d${u}=${toLatex(scaled(sign * slope, other))}\\,d${v}$ ו-$${toLatex(powerOf(other, 2))}=1-${u}^2$:`, base);
  }

  const powers = (p: P2, K2: number, f: (t: P2[number], left: number) => Poly) => p.map((t) => f(t, K2)).reduce((x, y) => polyAdd(x, y));
  const up = (p: Poly, n: number): Poly => Array.from({ length: n }).reduce<Poly>((s) => polyMul(s, p), [1]);
  const top = (p: P2) => Math.max(...p.map((t) => t.i + t.j));

  // even in both together: u = tan
  const [a, b] = [par(N, (t) => t.i + t.j), par(D, (t) => t.i + t.j)];
  if (a >= 0 && a === b) {
    const [kn, kd] = [top(N), top(D)];
    const list = (p: P2, k: number) => powers(p, k, (t, left) => polyMul(up([0, 1], t.i).map((x) => x * t.k), up([1, 0, 1], (left - t.i - t.j) / 2)));
    const more = (kd - kn) / 2 - 1;
    const inU = ratio(polyMul(list(N, kn), up([1, 0, 1], Math.max(0, more))).map((x) => x / slope), polyMul(list(D, kd), up([1, 0, 1], Math.max(0, -more))), u);
    const T = call("tan", arg);
    return go(inU, `מחלקים מונה ומכנה בחזקה של $${toLatex(K)}$ כך שיישאר רק $${toLatex(T)}$, ומציבים $${u}=${toLatex(T)}$, $d${v}=\\frac{d${u}}{${slope === 1 ? "" : `${toLatex(constant(slope))}\\left(`}1+${u}^2${slope === 1 ? "" : "\\right)"}}$:`, T);
  }

  const half = scaled(0.5, arg);
  const t = ["t", "w"].find((x) => x !== v)!;
  const [kn, kd] = [top(N), top(D)];
  const list = (p: P2, k: number) => powers(p, k, (x, left) => polyMul(polyMul(up([0, 2], x.i).map((y) => y * x.k), up([1, 0, -1], x.j)), up([1, 0, 1], left - x.i - x.j)));
  const more = kd - kn - 1;
  const inT = ratio(polyMul(list(N, kn), up([1, 0, 1], Math.max(0, more))).map((x) => (2 * x) / slope), polyMul(list(D, kd), up([1, 0, 1], Math.max(0, -more))), t);
  const T = call("tan", half);
  w.add("substitution", `אין דרך קצרה יותר, ולכן מציבים $${t}=${toLatex(T)}$:\n$$${toLatex(S)}=\\frac{2${t}}{1+${t}^2},\\quad ${toLatex(K)}=\\frac{1-${t}^2}{1+${t}^2},\\quad d${v}=\\frac{2\\,d${t}}{${slope === 1 ? "" : `${toLatex(constant(slope))}\\left(`}1+${t}^2${slope === 1 ? "" : "\\right)"}}$$\n$${show(e, v)}=${show(inT, t)}$\nבאינטגרל מסוים ההצבה טובה רק בקטע שבו $${toLatex(T)}$ מוגדרת.`, "ההצבה האוניברסלית");
  const F = w.solve(inT, t);
  return F && settle(fold(substitute(F, t, T)), v);
}
