import { bin, call, derive, evaluate, isConstant, neg, num, substitute, toNotebook as toLatex, variable, type Expr } from "../investigate/expr";
import { exact } from "./exact";
import { constant, degree, factorise, fromPoly, hasVariable, lnAbs, polyAt, polyDivide, polyMul, powerOf, scaled, solveLinear, termsOf, toPoly, toRational, total, type Poly } from "./poly";

/** An antiderivative found the way it is taught, with every step in words. */
export interface IntegralStep {
  rule: "table" | "linear" | "substitution" | "parts" | "fractions" | "trig";
  title: string;
  /** Paragraph source. */
  text: string;
}
export interface Antiderivative {
  F: Expr;
  steps: IntegralStep[];
}

const SAMPLES = [0.31, 0.72, 1.33, 1.94, 2.65, 3.46, 5.2, -0.43, -1.24, -2.35, 0.05, 0.11];
const valueAt = (e: Expr, v: string, x: number) => evaluate(e, { [v]: x });

/** Is the derivative of F really f? Checked with numbers, wherever both are defined. */
export function verifies(F: Expr, f: Expr, v: string): boolean {
  const d = derive(F, v);
  const pairs = SAMPLES.map((x) => [valueAt(d, v, x), valueAt(f, v, x)]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  return pairs.length >= 3 && pairs.every(([a, b]) => Math.abs(a - b) < 1e-7 * (1 + Math.abs(b)));
}

/** The constant that e equals everywhere, or null. */
function asConstant(e: Expr, v: string): number | null {
  const ys = SAMPLES.map((x) => valueAt(e, v, x)).filter(Number.isFinite);
  return ys.length >= 3 && ys.every((y) => Math.abs(y - ys[0]) < 1e-9 * (1 + Math.abs(ys[0]))) ? ys[0] : null;
}

const linear = (e: Expr, v: string): [number, number] | null => {
  const p = toPoly(e, v);
  return p && degree(p) === 1 ? [p[1], p[0]] : null;
};
const key = (e: Expr) => JSON.stringify(e);
export const isExp = (e: Expr): Expr | null => (e.t === "call" && e.fn === "exp" ? e.args[0] : e.t === "bin" && e.op === "^" && e.a.t === "const" && e.a.name === "e" ? e.b : null);
export const expOf = (x: Expr) => bin("^", { t: "const", name: "e" }, x);
const sqrt = (x: Expr) => call("sqrt", x);

export interface Item {
  base: Expr;
  power: number;
}
/** A product as a constant and factors with constant powers: x/√(x²+1) → x¹ · (x²+1)^(−1/2). Letters are kept as factors. */
export function factorsOf(e: Expr): { c: number; items: Item[] } {
  let c = 1;
  const items: Item[] = [];
  const go = (x: Expr, power: number) => {
    if (!hasVariable(x)) c *= evaluate(x, {}) ** power;
    else if (x.t === "neg") {
      c *= (-1) ** power;
      go(x.a, power);
    } else if (x.t === "bin" && x.op === "*") {
      go(x.a, power);
      go(x.b, power);
    } else if (x.t === "bin" && x.op === "/") {
      go(x.a, power);
      go(x.b, -power);
    } else if (x.t === "bin" && x.op === "^" && !hasVariable(x.b)) {
      const inner = evaluate(x.b, {});
      // √(x²) is |x|
      go(inner % 2 === 0 && !Number.isInteger(power) ? call("abs", x.a) : x.a, power * inner);
    }
    else if (x.t === "call" && x.fn === "sqrt") go(x.args[0], power / 2);
    else {
      const same = items.find((i) => key(i.base) === key(x));
      if (same) same.power += power;
      else items.push({ base: x, power });
    }
  };
  go(e, 1);
  return { c, items: items.filter((i) => i.power !== 0) };
}
const itemExpr = ({ base, power }: Item): Expr => {
  const inner = isExp(base);
  if (inner) return expOf(scaled(power, inner));
  if (power === 0.5) return sqrt(base);
  if (power === -0.5) return bin("/", num(1), sqrt(base));
  return power < 0 ? bin("/", num(1), powerOf(base, -power)) : Number.isInteger(power) ? powerOf(base, power) : bin("^", base, constant(power));
};
/** The order factors are written in: λ x² (x + 1) e^x ln x sin x. */
const rank = (e: Expr) => (e.t === "var" ? (/^[a-rα-ω]/.test(e.name) ? -1 : 0) : isExp(e) ? 2 : e.t === "call" && /^(ln|asin|acos|atan)$/.test(e.fn) ? 3 : e.t === "call" ? 4 : 1);
/** Rebuilds a product, with the negative powers in one denominator. */
export function build(c: number, all: readonly Item[]): Expr {
  const items = [...all].sort((a, b) => rank(a.base) - rank(b.base));
  const up = items.filter((i) => i.power > 0).map(itemExpr);
  const down = items.filter((i) => i.power < 0).map((i) => itemExpr({ ...i, power: -i.power }));
  const top = up.length ? up.reduce((a, b) => bin("*", a, b)) : num(1);
  const body = down.length ? bin("/", top, down.reduce((a, b) => bin("*", a, b))) : top;
  return scaled(c, body);
}

const show = (e: Expr, v: string) => `\\int ${e.t === "bin" && (e.op === "+" || e.op === "-") ? `\\left(${toLatex(e)}\\right)` : toLatex(e)}\\,d${v}`;

/** Integrals known by heart, with a linear inside: the result is divided by the inner derivative. */
function table(e: Expr, v: string): Expr | null {
  const { c, items } = factorsOf(e);
  if (!items.length) return scaled(c, variable(v));
  if (items.length !== 1) return null;
  const { base, power } = items[0];
  const inner = isExp(base);
  if (inner) {
    const l = linear(inner, v);
    return l && scaled(c / (l[0] * power), expOf(scaled(power, inner)));
  }
  const l = linear(base, v);
  if (l) return power === -1 ? scaled(c / l[0], lnAbs(base)) : scaled(c / (l[0] * (power + 1)), itemExpr({ base, power: power + 1 }));
  if (base.t === "bin" && base.op === "^" && isConstant(base.a, v) && power === 1) {
    const k = linear(base.b, v);
    const a = evaluate(base.a, {});
    return k && a > 0 ? bin("/", scaled(c / k[0], base), call("ln", base.a)) : null;
  }
  if (base.t === "call") {
    const k = linear(base.args[0], v);
    if (k) {
      const x = base.args[0];
      const d = c / k[0];
      if (power === 1 && base.fn === "sin") return scaled(-d, call("cos", x));
      if (power === 1 && base.fn === "cos") return scaled(d, call("sin", x));
      if (power === 1 && base.fn === "sinh") return scaled(d, call("cosh", x));
      if (power === 1 && base.fn === "cosh") return scaled(d, call("sinh", x));
      if (power === -2 && base.fn === "cos") return scaled(d, call("tan", x));
      if (power === -2 && base.fn === "sin") return scaled(-d, call("cot", x));
    }
  }
  const q = toPoly(base, v);
  if (q && degree(q) === 2) {
    const [q0, q1, q2] = q;
    if (power === -1 && q1 === 0 && q0 * q2 > 0) {
      const w = Math.sqrt(q0 * q2);
      return scaled(c / w, call("atan", scaled(q2 / w, variable(v))));
    }
    if (power === -0.5 && q2 < 0 && q1 === 0 && q0 > 0) return scaled(c / Math.sqrt(-q2), call("asin", scaled(Math.sqrt(-q2 / q0), variable(v))));
    if (power === -0.5 && q2 > 0 && q1 === 0) return scaled(c / Math.sqrt(q2), lnAbs(bin("+", scaled(Math.sqrt(q2), variable(v)), sqrt(base))));
  }
  return null;
}

/** e with every g written as u. null when some x is left. */
function inTerms(e: Expr, g: Expr, v: string): Expr | null {
  const u = variable("u");
  const go = (x: Expr): Expr | null => {
    if (key(x) === key(g)) return u;
    if (isConstant(x, v)) return x;
    const [ex, eg] = [isExp(x), isExp(g)];
    if (ex && eg) {
      const k = asConstant(bin("/", ex, eg), v);
      if (k !== null && Number.isInteger(k)) return k > 0 ? powerOf(u, k) : bin("/", num(1), powerOf(u, -k));
    }
    // x⁴ = (x²)²
    const power = (y: Expr) => (y.t === "bin" && y.op === "^" && y.a.t === "var" && y.b.t === "num" ? y.b.v : 0);
    if (power(x) && power(g) && power(x) % power(g) === 0) return powerOf(u, power(x) / power(g));
    switch (x.t) {
      case "neg": {
        const a = go(x.a);
        return a && neg(a);
      }
      case "bin": {
        const [a, b] = [go(x.a), go(x.b)];
        return a && b && bin(x.op, a, b);
      }
      case "call": {
        const args = x.args.map(go);
        return args.every((a) => a !== null) ? call(x.fn, ...args) : null;
      }
      default:
        return null;
    }
  };
  return go(e);
}

function candidates(e: Expr, v: string): Expr[] {
  const out: Expr[] = [];
  const add = (x: Expr) => {
    if (!isConstant(x, v) && !linear(x, v) && !out.some((y) => key(y) === key(x))) out.push(x);
  };
  const go = (x: Expr) => {
    if (x.t === "neg") go(x.a);
    if (x.t === "bin") {
      if (x.op === "^" || x.op === "/") [x.a, x.b].forEach(add);
      if (x.op === "^" && x.a.t === "var" && x.b.t === "num" && x.b.v >= 4 && x.b.v % 2 === 0) add(powerOf(x.a, x.b.v / 2));
      if (isExp(x)) {
        add(x);
        // e^x is a better choice than e^(2x)
        const l = linear(isExp(x)!, v);
        if (l && l[0] !== 1) add(expOf(variable(v)));
      }
      go(x.a);
      go(x.b);
    }
    if (x.t === "call") {
      x.args.forEach(add);
      add(x);
      x.args.forEach(go);
    }
  };
  go(e);
  return out;
}

const TITLES = { table: "אינטגרל מיידי", linear: "לינאריות", substitution: "הצבה", parts: "אינטגרציה בחלקים", fractions: "שברים חלקיים", trig: "זהות טריגונומטרית" } as const;

const polyIntegral = (p: Poly, v: string) => total(p.map((c, k) => (c ? scaled(c / (k + 1), powerOf(variable(v), k + 1)) : num(0))).reverse());

class Solver {
  steps: IntegralStep[] = [];
  private depth = 0;

  add(rule: IntegralStep["rule"], text: string, title: string = TITLES[rule]) {
    this.steps.push({ rule, title, text });
  }

  /** Tries a way; its steps are kept only when it leads to an answer. */
  attempt(way: () => Expr | null): Expr | null {
    const before = this.steps.length;
    const F = way();
    if (!F) this.steps.length = before;
    return F;
  }

  solve(e: Expr, v: string): Expr | null {
    if (this.depth > 9) return null;
    this.depth++;
    try {
      const direct = table(e, v);
      if (direct) {
        this.add("table", `$${show(e, v)}=${toLatex(direct)}$`);
        return direct;
      }
      if (e.t === "neg") {
        const F = this.solve(e.a, v);
        return F && scaled(-1, F);
      }
      const poly = toPoly(e, v);
      if (poly && degree(poly) <= 12) {
        const F = polyIntegral(poly, v);
        this.add("table", `כל חזקה בנפרד, $\\int ${v}^n d${v}=\\frac{${v}^{n+1}}{n+1}$:\n$${show(e, v)}=${toLatex(F)}$`);
        return F;
      }
      if (e.t === "bin" && (e.op === "+" || e.op === "-")) return this.attempt(() => this.sum(e, v));
      for (const way of [this.substitution, this.rational, this.trig, this.parts, this.root, this.special, this.expand] as const) {
        const F = this.attempt(() => way.call(this, e, v));
        if (F) return F;
      }
      return null;
    } finally {
      this.depth--;
    }
  }

  sum(e: Expr, v: string): Expr | null {
    const terms = termsOf(e);
    this.add("linear", `מפצלים לסכום של אינטגרלים:\n$${show(e, v)}=${terms.map((t) => show(t, v)).join("+").replace(/\+\\int -/g, "-\\int ")}$`);
    const known = terms.map((t) => {
      const p = toPoly(t, v);
      return table(t, v) ?? (p && polyIntegral(p, v));
    });
    if (known.some(Boolean)) this.add("table", terms.flatMap((t, i) => (known[i] ? [`$${show(t, v)}=${toLatex(known[i])}$`] : [])).join("\n"));
    const all: Expr[] = [];
    for (const [i, t] of terms.entries()) {
      const F = known[i] ?? this.solve(t, v);
      if (!F) return null;
      all.push(F);
    }
    return total(all);
  }

  /** f = k · h(g(x)) · g'(x) */
  substitution(e: Expr, v: string): Expr | null {
    const { c, items } = factorsOf(e);
    const u = v === "u" ? "w" : "u";
    // first the plain h(g)·g', then the cases where some of g' has to be written in u as well
    for (const [exactly, g] of [true, false].flatMap((x) => candidates(e, v).map((g) => [x, g] as const))) {
      const inside: Expr[] = [];
      const rest: Item[] = [];
      for (const i of items) {
        const h = inTerms(itemExpr(i), g, v);
        if (h) inside.push(h);
        else rest.push(i);
      }
      if (!inside.length) continue;
      const dg = derive(g, v);
      const left = bin("/", build(c, rest), dg);
      let k = asConstant(left, v);
      if (k === 0 || (k === null) === exactly) continue;
      if (k === null) {
        const more = inTerms(product(left), g, v);
        if (!more) continue;
        inside.push(more);
        k = 1;
      }
      const h = inside.reduce((a, b) => bin("*", a, b));
      const inU = substitute(scaled(k, simplifyFraction(h)), "u", variable(u));
      const step = `מציבים $${u}=${toLatex(g)}$, ולכן $d${u}=${toLatex(tidy(dg, v))}\\,d${v}$:\n$${show(e, v)}=${show(inU, u)}$`;
      const F = this.attempt(() => {
        this.add("substitution", step);
        return this.solve(inU, u);
      });
      if (F) return substitute(F, u, g);
    }
    return null;
  }

  /** u = √(ax + b), for a root that isn't covered by a plain substitution. */
  root(e: Expr, v: string): Expr | null {
    let inner: Expr | null = null;
    const find = (x: Expr): void => {
      if (x.t === "call" && x.fn === "sqrt" && linear(x.args[0], v)) inner ??= x.args[0];
      if (x.t === "neg") find(x.a);
      if (x.t === "bin") [x.a, x.b].forEach(find);
      if (x.t === "call") x.args.forEach(find);
    };
    find(e);
    if (!inner || v === "u") return null;
    const [a, b] = linear(inner, v)!;
    const g = sqrt(inner);
    const u = variable("u");
    const x = fromPoly([-b / a, 0, 1 / a], "u");
    const swap = (y: Expr): Expr => (key(y) === key(g) ? u : y.t === "var" && y.name === v ? x : y.t === "neg" ? neg(swap(y.a)) : y.t === "bin" ? bin(y.op, swap(y.a), swap(y.b)) : y.t === "call" ? call(y.fn, ...y.args.map(swap)) : y);
    const { c, items } = factorsOf(bin("*", swap(e), scaled(2 / a, u)));
    const inU = build(c, items);
    this.add("substitution", `מציבים $u=${toLatex(g)}$, ולכן $${v}=${toLatex(x)}$ ו-$d${v}=${toLatex(scaled(2 / a, u))}\\,du$:\n$${show(e, v)}=${show(inU, "u")}$`);
    const F = this.solve(inU, "u");
    return F && substitute(F, "u", g);
  }

  rational(e: Expr, v: string): Expr | null {
    const r = toRational(e, v);
    if (!r || degree(r[1]) < 1) return null;
    const { quotient, rest } = polyDivide(r[0], r[1]);
    const parts: Expr[] = [];
    if (degree(quotient) >= 0) {
      this.add("fractions", `מעלת המונה לא קטנה ממעלת המכנה, ולכן מחלקים קודם:\n$${toLatex(e)}=${toLatex(total([fromPoly(quotient, v), ...(degree(rest) < 0 ? [] : [bin("/", fromPoly(rest, v), fromPoly(r[1], v))])]))}$`, "חילוק פולינומים");
      parts.push(polyIntegral(quotient, v));
    }
    if (degree(rest) < 0) return total(parts);
    const f = factorise(r[1]);
    if (!f || f.factors.some((x) => degree(x.poly) === 2 && x.power > 2)) return null;
    const pieces = split(rest.map((c) => c / f.lead), f.factors);
    if (!pieces) return null;
    if (f.factors.length > 1 || f.factors[0].power > 1) {
      const den = f.factors.map((x) => powerOf(fromPoly(x.poly, v), x.power)).reduce((a, b) => bin("*", a, b));
      const letters = "ABCDEFGH";
      let i = 0;
      const shape = pieces.map((p) => `\\frac{${degree(p.factor) === 1 ? letters[i++] : `${letters[i++]}${v}+${letters[i++]}`}}{${toLatex(powerOf(fromPoly(p.factor, v), p.power))}}`).join("+");
      const flat = pieces.flatMap((p) => (degree(p.factor) === 1 ? [p.top[0]] : [p.top[1] ?? 0, p.top[0]]));
      this.add("fractions", `מפרקים את המכנה: $${toLatex(fromPoly(r[1], v))}=${toLatex(scaled(f.lead, den))}$\n$$\\frac{${toLatex(fromPoly(rest, v))}}{${toLatex(scaled(f.lead, den))}}=${shape}$$\nמשווים מונים ומקבלים: $${flat.map((c, k) => `${letters[k]}=${exact(c).latex}`).join(",\\ ")}$`);
    }
    for (const p of pieces) {
      const F = pieceIntegral(p, v);
      if (!F) return null;
      parts.push(F);
    }
    const F = total(parts);
    this.add("table", `אינטגרל לכל שבר בנפרד:\n$${show(e, v)}=${toLatex(F)}$`, "חישוב השברים");
    return F;
  }

  trig(e: Expr, v: string): Expr | null {
    const { c, items } = factorsOf(e);
    // tan and cot as quotients
    if (items.some((i) => i.base.t === "call" && (i.base.fn === "tan" || i.base.fn === "cot"))) {
      if (items.length === 1 && items[0].power === 2) {
        const b = items[0].base as Extract<Expr, { t: "call" }>;
        const other = call(b.fn === "tan" ? "cos" : "sin", ...b.args);
        const both = bin("-", scaled(c, bin("/", num(1), powerOf(other, 2))), constant(c));
        this.add("trig", `$${toLatex(powerOf(b, 2))}=${toLatex(bin("-", bin("/", num(1), powerOf(other, 2)), num(1)))}$`);
        return this.solve(both, v);
      }
      const swapped = items.flatMap((i): Item[] => {
        if (i.base.t !== "call" || (i.base.fn !== "tan" && i.base.fn !== "cot")) return [i];
        const [s, k] = [call("sin", ...i.base.args), call("cos", ...i.base.args)];
        return i.base.fn === "tan" ? [{ base: s, power: i.power }, { base: k, power: -i.power }] : [{ base: k, power: i.power }, { base: s, power: -i.power }];
      });
      const next = build(1, factorsOf(build(1, swapped)).items);
      this.add("trig", `כותבים בעזרת סינוס וקוסינוס: $${toLatex(e)}=${toLatex(scaled(c, next))}$`);
      return this.solve(scaled(c, next), v);
    }
    const wave = (fn: string) => items.find((i) => i.base.t === "call" && i.base.fn === fn);
    const [s, k] = [wave("sin"), wave("cos")];
    if ((!s && !k) || items.length !== Number(!!s) + Number(!!k)) return null;
    const arg = ((s ?? k)!.base as Extract<Expr, { t: "call" }>).args[0];
    if (!linear(arg, v) || (s && k && key((k.base as Extract<Expr, { t: "call" }>).args[0]) !== key(arg))) return null;
    const [m, n] = [s?.power ?? 0, k?.power ?? 0];
    const [S, K] = [call("sin", arg), call("cos", arg)];
    for (const [odd, other, base, co] of [[m, n, S, K], [n, m, K, S]] as const) {
      if (!Number.isInteger(odd) || odd < 3 || odd % 2 === 0) continue;
      const half = (odd - 1) / 2;
      const next = scaled(c, build(1, [{ base: bin("-", num(1), powerOf(co, 2)), power: half }, ...(other ? [{ base: co, power: other }] : []), { base, power: 1 }]));
      this.add("trig", `חזקה אי-זוגית: שומרים גורם אחד של $${toLatex(base)}$, והשאר לפי $\\sin^2+\\cos^2=1$:\n$${toLatex(e)}=${toLatex(next)}$`);
      return this.solve(next, v);
    }
    if (Number.isInteger(m) && Number.isInteger(n) && m >= 0 && n >= 0 && m % 2 === 0 && n % 2 === 0 && m + n <= 6) {
      const double = call("cos", scaled(2, arg));
      // sin² = (1 − cos 2x)/2 and cos² = (1 + cos 2x)/2, multiplied out as a polynomial in cos 2x
      let p: Poly = [c];
      for (let i = 0; i < m / 2; i++) p = polyMul(p, [0.5, -0.5]);
      for (let i = 0; i < n / 2; i++) p = polyMul(p, [0.5, 0.5]);
      const next = total(p.map((q, i) => (q === 0 ? num(0) : i === 0 ? constant(q) : scaled(q, powerOf(double, i)))));
      this.add("trig", `חזקות זוגיות: זהויות של זווית כפולה, $\\sin^2 t=\\frac{1-\\cos 2t}{2}$ ו-$\\cos^2 t=\\frac{1+\\cos 2t}{2}$:\n$${toLatex(e)}=${toLatex(next)}$`);
      return this.solve(next, v);
    }
    return null;
  }

  parts(e: Expr, v: string): Expr | null {
    const { c, items } = factorsOf(e);
    const called = (names: string[]) => items.find((i) => i.base.t === "call" && names.includes(i.base.fn) && Number.isInteger(i.power) && i.power > 0);
    // ln and inverse functions are differentiated; the rest is integrated
    const inverse = called(["ln", "atan", "asin", "acos"]);
    let u: Expr;
    let dv: Expr;
    if (inverse) {
      u = itemExpr(inverse);
      dv = build(c, items.filter((i) => i !== inverse));
    } else {
      const wave = items.find((i) => (isExp(i.base) && linear(isExp(i.base)!, v)) || (i.base.t === "call" && /^(sin|cos)$/.test(i.base.fn) && i.power === 1 && linear(i.base.args[0], v)));
      if (!wave) return null;
      const others = items.filter((i) => i !== wave);
      if (!others.length) return null;
      const cyclic = this.cyclic(c, items, e, v);
      if (cyclic) return cyclic;
      u = build(1, others);
      if (!toPoly(u, v)) return null;
      dv = build(c, [wave]);
    }
    const V = table(dv, v) ?? (toPoly(dv, v) ? new Solver().solve(dv, v) : null);
    if (!V) return null;
    const du = tidy(derive(u, v), v);
    const next = tidy(bin("*", V, du), v);
    const uv = bin("*", u, V);
    const [U, W] = v === "u" ? ["f", "g"] : ["u", "v"]; // after a substitution u is the variable
    this.add("parts", `בוחרים $${U}=${toLatex(u)}$ ו-$${W}'=${toLatex(dv)}$. אז $${U}'=${toLatex(du)}$ ו-$${W}=${toLatex(V)}$:\n$${show(e, v)}=${toLatex(product(uv))}-${show(next, v)}$`);
    const rest = this.solve(next, v);
    return rest && total([product(uv), scaled(-1, rest)]);
  }

  /** e^(ax) sin(bx): twice by parts, and the integral comes back. */
  cyclic(c: number, items: readonly Item[], e: Expr, v: string): Expr | null {
    const ex = items.find((i) => isExp(i.base));
    const wave = items.find((i) => i.base.t === "call" && /^(sin|cos)$/.test(i.base.fn) && i.power === 1);
    if (items.length !== 2 || !ex || !wave || wave.base.t !== "call") return null;
    const exponent = scaled(ex.power, isExp(ex.base)!);
    const [a, b] = [linear(exponent, v), linear(wave.base.args[0], v)];
    if (!a || !b) return null;
    const x = wave.base.args[0];
    const [S, K] = [call("sin", x), call("cos", x)];
    const inner = wave.base.fn === "sin" ? total([scaled(a[0], S), scaled(-b[0], K)]) : total([scaled(a[0], K), scaled(b[0], S)]);
    const F = scaled(c / (a[0] ** 2 + b[0] ** 2), bin("*", expOf(exponent), inner));
    this.add("parts", `אינטגרציה בחלקים פעמיים מחזירה את אותו אינטגרל $I$. מעבירים אגף ומחלצים:\n$I=${show(e, v)}=${toLatex(F)}$`);
    return F;
  }

  /** √(a² − x²) */
  special(e: Expr, v: string): Expr | null {
    const { c, items } = factorsOf(e);
    if (items.length !== 1 || items[0].power !== 0.5) return null;
    const q = toPoly(items[0].base, v);
    if (!q || degree(q) !== 2 || q[1] !== 0 || q[2] !== -1 || q[0] <= 0) return null;
    const a = Math.sqrt(q[0]);
    const x = variable(v);
    const F = scaled(c, total([scaled(0.5, bin("*", x, sqrt(items[0].base))), scaled(q[0] / 2, call("asin", scaled(1 / a, x)))]));
    this.add("trig", `הצבה טריגונומטרית: $${v}=${a === 1 ? "" : exact(a).latex}\\sin t$. השורש הופך ל-$${a === 1 ? "" : exact(a).latex}\\cos t$, ואחרי זהות של זווית כפולה חוזרים ל-$${v}$:\n$${show(e, v)}=${toLatex(F)}$`, "הצבה טריגונומטרית");
    return F;
  }

  /** (x + 1)·√x and the like: a sum times something, multiplied out. */
  expand(e: Expr, v: string): Expr | null {
    const { c, items } = factorsOf(e);
    const i = items.findIndex((x) => x.power === 1 && x.base.t === "bin" && (x.base.op === "+" || x.base.op === "-"));
    if (i < 0 || items.length < 2) return null;
    const sum = items[i].base as Extract<Expr, { t: "bin" }>;
    const others = items.filter((_, k) => k !== i);
    const part = (x: Expr, k: number) => {
      const f = factorsOf(x);
      const all = factorsOf(build(1, [...others, ...f.items]));
      return build(c * k * f.c * all.c, all.items);
    };
    const [a, b] = [part(sum.a, 1), part(sum.b, sum.op === "-" ? -1 : 1)];
    this.add("linear", `פותחים סוגריים: $${toLatex(e)}=${toLatex(total([a, b]))}$`);
    const A = this.solve(a, v);
    const B = A && this.solve(b, v);
    return A && B && total([A, B]);
  }
}

/** Collects constants and equal factors of a product, and cancels a polynomial fraction. */
function tidy(e: Expr, v: string): Expr {
  const p = toPoly(e, v);
  if (p) return fromPoly(p, v);
  if (e.t === "bin" && (e.op === "+" || e.op === "-")) {
    const [a, b] = [tidy(e.a, v), tidy(e.b, v)];
    return total([a, e.op === "-" ? scaled(-1, b) : b]);
  }
  const { c, items } = factorsOf(e);
  return build(c, items);
}
export const product = (e: Expr) => {
  const { c, items } = factorsOf(e);
  return build(c, items);
};
const simplifyFraction = (h: Expr) => (h.t === "bin" && h.op === "*" ? product(h) : h);

interface Piece {
  factor: Poly;
  power: number;
  top: Poly;
}
/** Partial fractions of rest / Π factors, by solving for the numerators. */
function split(rest: Poly, factors: { poly: Poly; power: number }[]): Piece[] | null {
  const den = factors.reduce<Poly>((s, f) => Array.from({ length: f.power }).reduce<Poly>((p) => polyMul(p, f.poly), s), [1]);
  const unknowns = factors.flatMap((f) => Array.from({ length: f.power }, (_, i) => i + 1).flatMap((power) => Array.from({ length: degree(f.poly) }, (_, k) => ({ f, power, k }))));
  const n = unknowns.length;
  // equal numerators at n different points
  const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 0.93 + 0.217);
  const m = xs.map((x) => unknowns.map(({ f, power, k }) => (polyAt(den, x) / polyAt(f.poly, x) ** power) * x ** k));
  const solved = solveLinear(m, xs.map((x) => polyAt(rest, x)));
  if (!solved) return null;
  const pieces: Piece[] = [];
  unknowns.forEach(({ f, power, k }, i) => {
    const c = Math.abs(solved[i]) < 1e-9 ? 0 : solved[i];
    const same = pieces.find((p) => p.factor === f.poly && p.power === power);
    if (same) same.top[k] = c;
    else pieces.push({ factor: f.poly, power, top: [c] });
  });
  return pieces;
}

function pieceIntegral({ factor, power, top }: Piece, v: string): Expr | null {
  const f = fromPoly(factor, v);
  if (degree(factor) === 1) {
    if (top[0] === 0) return num(0);
    return power === 1 ? scaled(top[0], lnAbs(f)) : scaled(-top[0] / (power - 1), bin("/", num(1), powerOf(f, power - 1)));
  }
  // (Bx + C) / (x² + bx + c): half the derivative gives ln, the rest completes a square
  const [c0, b] = factor;
  const [C, B] = [top[0], top[1] ?? 0];
  const left = C - (B * b) / 2;
  const w = Math.sqrt(c0 - (b * b) / 4);
  const angle = call("atan", scaled(1 / w, fromPoly([b / 2, 1], v)));
  if (power === 1) return total([B ? scaled(B / 2, call("ln", f)) : num(0), left ? scaled(left / w, angle) : num(0)]);
  return total([
    B ? scaled(-B / 2, bin("/", num(1), f)) : num(0),
    ...(left ? [scaled(left / (2 * w * w), bin("/", fromPoly([b / 2, 1], v), f)), scaled(left / (2 * w ** 3), angle)] : []),
  ]);
}

/** Joins equal terms: x/4 + x/8 → 3x/8. */
export function collect(F: Expr, keepConstants = false): Expr {
  const out: { c: number; items: Item[] }[] = [];
  for (const t of termsOf(F)) {
    const f = factorsOf(t);
    const same = out.find((x) => key(build(1, x.items)) === key(build(1, f.items)));
    if (same) same.c += f.c;
    else if (f.items.length || keepConstants) out.push(f); // otherwise a constant belongs to C
  }
  return total(out.filter((x) => Math.abs(x.c) > 1e-12).map((x) => build(x.c, x.items)));
}

/** null when no taught method was found, or when the check by differentiating fails. */
export function integrate(e: Expr, v: string): Antiderivative | null {
  const solver = new Solver();
  const found = solver.solve(e, v);
  const F = found && collect(found);
  return F && verifies(F, e, v) ? { F, steps: solver.steps } : null;
}
