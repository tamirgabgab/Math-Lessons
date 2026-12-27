import { bin, call, derive, isConstant, neg, num, substitute, toNotebook as toLatex, variable, type Expr } from "../investigate/expr";
import { exact } from "./exact";
import { asConstant, build, collect, contradicts, expOf, factorsOf, isExp, itemExpr, key, linear, product, show, table, tidy, TITLES, verifies, type IntegralStep, type Item } from "./factors";
import { byParts, common, swapParts, waveSum, type Choice } from "./parts";
import { degree, factorise, fromPoly, lnAbs, polyAt, polyDivide, polyMul, powerOf, scaled, solveLinear, termsOf, toPoly, toRational, total, type Poly } from "./poly";
import { completeSquare, quadraticRoot } from "./quadratic";
import { polish } from "./settle";
import { cancel } from "./simplify";
import { fractionRoot, joinRoots, linearRoot } from "./roots";
import { trigPowers, waveFraction, waveProducts } from "./waves";
import { hyperbolic } from "./hyperbolic";

export type { IntegralStep } from "./factors";
export interface Antiderivative {
  F: Expr;
  steps: IntegralStep[];
  /** u and v' of the first round, when the solution starts with integration by parts. */
  choice?: Choice;
}

/** e with every g written as u. null when some x is left. */
export function inTerms(e: Expr, g: Expr, v: string, name = "u"): Expr | null {
  const u = variable(name);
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
  // x⁵ itself, for 1/(x(x⁵ + 1))
  const powers = (x: Expr): void => {
    if (x.t === "bin" && x.op === "^" && x.a.t === "var" && x.b.t === "num" && x.b.v >= 3) add(x);
    if (x.t === "neg") powers(x.a);
    if (x.t === "bin") [x.a, x.b].forEach(powers);
  };
  powers(e);
  return out;
}

const polyIntegral = (p: Poly, v: string) => total(p.map((c, k) => (c ? scaled(c / (k + 1), powerOf(variable(v), k + 1)) : num(0))).reverse());

class Solver {
  steps: IntegralStep[] = [];
  choice: Choice | null = null;
  private depth = 0;
  /** The integrals that are being solved now: meeting one of them again leads nowhere. */
  private open: string[] = [];
  /** Shared by the side calculations, so that a hopeless integral ends soon. */
  private budget = { left: 400 };

  add(rule: IntegralStep["rule"], text: string, title: string = TITLES[rule], more: Partial<IntegralStep> = {}) {
    this.steps.push({ rule, title, text, ...more });
  }

  quietly(e: Expr, v: string): Expr | null {
    const side = new Solver();
    side.depth = this.depth;
    side.open = [...this.open];
    side.budget = this.budget;
    const F = side.solve(e, v);
    return F && collect(F);
  }

  /** Tries a way; its steps are kept only when it leads to an answer. */
  attempt(way: () => Expr | null): Expr | null {
    const before = this.steps.length;
    const F = way();
    if (!F) this.steps.length = before;
    return F;
  }

  solve(e: Expr, v: string): Expr | null {
    const name = `${v} ${key(product(e))}`;
    if (this.depth > 11 || this.budget.left <= 0 || this.open.includes(name)) return null;
    this.budget.left--;
    this.depth++;
    this.open.push(name);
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
      const ways: ((e: Expr, v: string) => Expr | null)[] = [
        (x, y) => this.substitution(x, y),
        (x, y) => this.rational(x, y),
        ...[trigPowers, waveProducts].map((f) => (x: Expr, y: string) => f(this, x, y)),
        (x, y) => this.parts(x, y),
        ...[joinRoots, fractionRoot, linearRoot, completeSquare].map((f) => (x: Expr, y: string) => f(this, x, y)),
        (x, y) => this.expand(x, y),
        ...[quadraticRoot, waveFraction, hyperbolic].map((f) => (x: Expr, y: string) => f(this, x, y)),
      ];
      for (const way of ways) {
        const F = this.attempt(() => {
          const G = way(e, v);
          return G && !contradicts(G, e, v) ? G : null;
        });
        if (F) return F;
      }
      return null;
    } finally {
      this.open.pop();
      this.depth--;
    }
  }

  parts(e: Expr, v: string): Expr | null {
    const first = this.steps.length === 0;
    const r = byParts(this, e, v);
    if (r && first) this.choice = r.choice;
    return r && r.F;
  }

  sum(e: Expr, v: string): Expr | null {
    const terms = termsOf(e);
    // e^x sin x + e^x cos x is one integral by parts, not two
    const { c, rest } = common(terms);
    const both = factorsOf(rest).items;
    if (both.length === 2 && both.some((i) => isExp(i.base)) && both.some((i) => waveSum(i.base, v))) {
      const next = scaled(c, rest);
      this.add("linear", `מוציאים גורם משותף: $${toLatex(e)}=${toLatex(next)}$`, "גורם משותף");
      const F = this.solve(next, v);
      if (F) return F;
      this.steps.pop();
    }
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
      const inU = cancel(substitute(scaled(k, simplifyFraction(h)), "u", variable(u)), u);
      const step = `מציבים $${u}=${toLatex(g)}$, ולכן $d${u}=${toLatex(tidy(dg, v))}\\,d${v}$:\n$${show(e, v)}=${show(inU, u)}$`;
      const F = this.attempt(() => {
        this.add("substitution", step);
        return this.solve(inU, u);
      });
      if (F) return substitute(F, u, g);
    }
    return null;
  }

  /** (x² + 1)³ is already factored, so every factor is looked at by itself. */
  factors(e: Expr, den: Poly, v: string): ReturnType<typeof factorise> {
    const below = factorsOf(e).items.filter((i) => i.power < 0).map((i) => ({ p: toPoly(i.base, v), power: -i.power }));
    if (!below.length || !below.every((b) => b.p && Number.isInteger(b.power))) return factorise(den);
    const out: NonNullable<ReturnType<typeof factorise>> = { lead: den[den.length - 1], factors: [] };
    for (const b of below) {
      const f = factorise(b.p!);
      if (!f) return null;
      for (const x of f.factors) {
        const same = out.factors.find((y) => y.poly.length === x.poly.length && y.poly.every((c, i) => Math.abs(c - x.poly[i]) < 1e-9));
        if (same) same.power += x.power * b.power;
        else out.factors.push({ ...x, power: x.power * b.power });
      }
    }
    return out;
  }

  rational(e: Expr, v: string): Expr | null {
    const r = toRational(e, v);
    if (!r || degree(r[1]) < 1) return null;
    const { quotient, rest } = polyDivide(r[0], r[1]);
    const parts: Expr[] = [];
    if (degree(quotient) >= 0) {
      this.add("fractions", `מעלת המונה לא קטנה ממעלת המכנה, ולכן מחלקים קודם:\n$${toLatex(e)}=${toLatex(total([fromPoly(quotient, v), ...(degree(rest) < 0 ? [] : [rest.every((c) => c <= 0) ? scaled(-1, bin("/", fromPoly(rest.map((c) => -c), v), fromPoly(r[1], v))) : bin("/", fromPoly(rest, v), fromPoly(r[1], v))])]))}$`, "חילוק פולינומים");
      parts.push(polyIntegral(quotient, v));
    }
    if (degree(rest) < 0) return total(parts);
    const f = this.factors(e, r[1], v);
    if (!f || f.factors.some((x) => degree(x.poly) === 2 && x.power > 5)) return null;
    const pieces = split(rest.map((c) => c / f.lead), f.factors);
    if (!pieces) return null;
    const repeated = pieces.find((p) => degree(p.factor) === 2 && p.power > 1 && p.top.some((c) => c !== 0));
    const single = f.factors.length === 1 && pieces.filter((p) => p.top.some((c) => c !== 0)).length === 1;
    if ((f.factors.length > 1 || f.factors[0].power > 1) && !single) {
      const den = f.factors.map((x) => powerOf(fromPoly(x.poly, v), x.power)).reduce((a, b) => bin("*", a, b));
      const letters = "ABCDEFGH";
      let i = 0;
      const shape = pieces.map((p) => `\\frac{${degree(p.factor) === 1 ? letters[i++] : `${letters[i++]}${v}+${letters[i++]}`}}{${toLatex(powerOf(fromPoly(p.factor, v), p.power))}}`).join("+");
      const flat = pieces.flatMap((p) => (degree(p.factor) === 1 ? [p.top[0]] : [p.top[1] ?? 0, p.top[0]]));
      this.add("fractions", `מפרקים את המכנה: $${toLatex(fromPoly(r[1], v))}=${toLatex(scaled(f.lead, den))}$\n$$\\frac{${toLatex(fromPoly(rest, v))}}{${toLatex(scaled(f.lead, den))}}=${shape}$$\nמשווים מונים ומקבלים: $${flat.map((c, k) => `${letters[k]}=${exact(c).latex}`).join(",\\ ")}$`);
    }
    if (repeated) this.add("fractions", `למכנה בחזקה $n$ יש נוסחת נסיגה (מתקבלת מאינטגרציה בחלקים), ומורידים איתה את החזקה עד $1$:\n$$\\int \\frac{dy}{(y^2+a^2)^n}=\\frac{y}{2(n-1)a^2(y^2+a^2)^{n-1}}+\\frac{2n-3}{2(n-1)a^2}\\int \\frac{dy}{(y^2+a^2)^{n-1}}$$`, "נוסחת נסיגה");
    for (const p of pieces) {
      const F = pieceIntegral(p, v);
      if (!F) return null;
      parts.push(F);
    }
    const F = total(parts);
    this.add("table", `אינטגרל לכל שבר בנפרד:\n$${show(e, v)}=${toLatex(F)}$`, "חישוב השברים");
    return F;
  }

  /** (x + 1)·√x and the like: a sum times something, multiplied out. */
  expand(e: Expr, v: string): Expr | null {
    const { c, items } = factorsOf(e);
    const i = items.findIndex((x) => Number.isInteger(x.power) && x.power > 0 && x.power <= 4 && x.base.t === "bin" && (x.base.op === "+" || x.base.op === "-"));
    if (i < 0 || (items.length < 2 && items[0].power < 2)) return null;
    const sum = items[i].base as Extract<Expr, { t: "bin" }>;
    const others = items.flatMap((x, k) => (k !== i ? [x] : x.power > 1 ? [{ base: x.base, power: x.power - 1 }] : []));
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
  // ∫ 1/f^n from ∫ 1/f^(n−1), with f = (x + b/2)² + w²
  const line = fromPoly([b / 2, 1], v);
  const parts: Expr[] = [];
  let k = left;
  for (let n = power; n > 1 && k; n--) {
    parts.push(scaled(k / (2 * (n - 1) * w * w), bin("/", line, powerOf(f, n - 1))));
    k *= (2 * n - 3) / (2 * (n - 1) * w * w);
  }
  if (k) parts.push(scaled(k / w, angle));
  const log = !B ? num(0) : power === 1 ? scaled(B / 2, call("ln", f)) : scaled(-B / (2 * (power - 1)), bin("/", num(1), powerOf(f, power - 1)));
  return total([log, ...parts]);
}

/** null when no taught method was found, or when the check by differentiating fails. */
export function integrate(e: Expr, v: string): Antiderivative | null {
  const solver = new Solver();
  const found = solver.solve(e, v);
  const F = found && polish(found, v);
  return F && verifies(F, e, v) ? { F, steps: numbered(solver.steps), ...(solver.choice ? { choice: solver.choice } : {}) } : null;
}

/** The same integral with u and v' in each other's place, to show why one choice is better. */
export function swapped(e: Expr, v: string, choice: Choice): IntegralStep[] {
  const solver = new Solver();
  swapParts(solver, e, v, choice);
  return numbered(solver.steps);
}

/** Writes the formula once, and numbers the rounds when there is more than one. */
function numbered(steps: IntegralStep[]): IntegralStep[] {
  const rounds = steps.filter((s) => s.letters);
  return steps.map((s) => {
    const k = rounds.indexOf(s);
    if (k < 0) return s;
    const [U, W] = s.letters!;
    const title = s.title === TITLES.parts && rounds.length > 1 ? `${s.title}, סבב ${k + 1}` : s.title;
    return { ...s, title, text: k === 0 ? `לפי הנוסחה $\\int ${U}${W}'\\,d${s.variable ?? "x"}=${U}${W}-\\int ${U}'${W}\\,d${s.variable ?? "x"}$:\n${s.text}` : s.text };
  });
}
