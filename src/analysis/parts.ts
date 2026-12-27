import { bin, call, derive, isConstant, num, toNotebook as toLatex, variable, type Expr } from "../investigate/expr";
import { asConstant, build, collect, factorsOf, isExp, itemExpr, key, linear, product, show, sqrt, table, tidy, type Item, type Work } from "./factors";
import { normal } from "./settle";
import { constant, hasVariable, scaled, termsOf, toPoly, total } from "./poly";

/** Integration by parts: every round has its own table of u, v', u' and v. */

export interface Choice {
  u: Expr;
  dv: Expr;
}

const isSum = (e: Expr) => e.t === "bin" && (e.op === "+" || e.op === "-");
/** The largest number that divides all of them; 1 when they aren't simple fractions. */
export function commonNumber(cs: readonly number[]): number {
  const divisor = (p: number, q: number): number => (q === 0 ? p : divisor(q, p % q));
  if (cs.every((c) => Math.abs(c - cs[0]) < 1e-12)) return cs[0];
  for (let k = 1; k <= 400; k++) {
    if (cs.every((c) => Math.abs(c * k - Math.round(c * k)) < 1e-9)) return cs.map((c) => Math.round(c * k)).reduce(divisor) / k;
  }
  return 1;
}
/** k times F, term by term. */
export const spread = (k: number, F: Expr) => total(termsOf(F).map((t) => scaled(k, t)));

/** Takes out what all the terms share, numbers included: 2x e^x − 2e^x → 2, (x − 1) e^x. */
export function common(terms: readonly Expr[]): { c: number; rest: Expr } {
  const all = terms.map(factorsOf);
  const shared = all[0].items.flatMap((i): Item[] => {
    const powers = all.map((f) => f.items.find((j) => key(j.base) === key(i.base))?.power ?? 0);
    const least = Math.min(...powers);
    return least > 0 ? [{ base: i.base, power: least }] : [];
  });
  const cs = all.map((f) => Math.abs(f.c));
  let g = commonNumber(cs);
  if (all.every((f) => f.c < 0)) g = -g;
  const left = all.map((f) => ({ c: f.c / g, e: build(1, f.items.map((i) => ({ base: i.base, power: i.power - (shared.find((j) => key(j.base) === key(i.base))?.power ?? 0) })).filter((i) => i.power !== 0)) }));
  left.sort((a, b) => Number(a.c < 0) - Number(b.c < 0));
  const plain = total(left.map((x) => spread(x.c, x.e)));
  const sum = collect(plain, true);
  if (terms.length > 1 && key(sum) !== key(plain)) {
    const again = common(termsOf(sum));
    const { c, items } = factorsOf(build(1, [...shared, { base: again.rest, power: 1 }]));
    return { c: g * again.c * c, rest: build(1, items) };
  }
  return { c: g, rest: build(1, [...shared, ...(hasVariable(sum) ? [{ base: sum, power: 1 }] : [])]) };
}
/** An integrand as a number and the rest: 2x cos x → 2, x cos x. */
export function pull(e: Expr, v: string): { c: number; rest: Expr } {
  if (isSum(e)) return common(termsOf(e));
  const { c, items } = factorsOf(e);
  // the numbers inside a sum that is one of the factors
  let k = c;
  const next = items.map((i) => {
    if (!isSum(i.base) || i.power !== 1 || toPoly(i.base, v)) return i;
    const inner = common(termsOf(i.base));
    k *= inner.c;
    return { base: inner.rest, power: 1 };
  });
  const joined = factorsOf(build(1, next));
  return { c: k * joined.c, rest: build(1, joined.items) };
}

const times = (k: number) => (Math.abs(Math.abs(k) - 1) < 1e-12 ? "" : toLatex(constant(Math.abs(k))));
/** "A + k∫…" with the sign in front. */
const plus = (A: Expr, k: number, integral: string) => `${toLatex(A)}${k < 0 ? "-" : "+"}${times(k)}${integral}`;
export const lettersFor = (v: string): readonly [string, string] => (v === "u" || v === "v" ? ["f", "g"] : ["u", "v"]);

const roundText = (u: Expr, dv: Expr, du: Expr, V: Expr, v: string) => {
  const [U, W] = lettersFor(v);
  const cell = (name: string, e: Expr) => `${name}=\\displaystyle ${toLatex(e)}`;
  return `$$\\boxed{\\begin{array}{ll}${cell(U, u)}&\\quad ${cell(`${W}'`, dv)}\\\\[8pt]${cell(`${U}'`, du)}&\\quad ${cell(W, V)}\\end{array}}$$`;
};

/** u', written shortly: the derivative of ln(x + √(x²+1)) is 1/√(x²+1). */
export function slope(u: Expr, v: string): Expr {
  const d = tidy(derive(u, v), v);
  let out: Expr | null = null;
  const find = (e: Expr): void => {
    if (out) return;
    if (e.t === "call" && e.fn === "sqrt" && isSum(e.args[0])) {
      const k = asConstant(bin("*", d, e), v);
      if (k) out = scaled(k, bin("/", num(1), sqrt(e.args[0])));
    }
    if (e.t === "neg") find(e.a);
    if (e.t === "bin") [e.a, e.b].forEach(find);
    if (e.t === "call") e.args.forEach(find);
  };
  if (factorsOf(d).items.some((i) => isSum(i.base) && !toPoly(i.base, v))) find(u);
  if (out) return out;
  if (!isSum(d)) return product(d);
  // (x e^x)' = (x + 1) e^x
  const sum = total(termsOf(d).map(product));
  const { c, rest } = common(termsOf(sum));
  return factorsOf(rest).items.length > 1 ? normal(scaled(c, rest), v) : sum;
}

interface Round {
  text: string;
  /** ∫ u v' = A + k ∫ rest */
  A: Expr;
  k: number;
  rest: Expr;
}
function round({ u, dv }: Choice, V: Expr, v: string): Round {
  const du = slope(u, v);
  const { c, rest } = pull(tidy(bin("*", V, du), v), v);
  return { text: roundText(u, dv, du, V, v), A: product(bin("*", u, V)), k: -c, rest };
}

/** a sin(kx + b) + b cos(kx + b), one of them or both. */
export function waveSum(e: Expr, v: string): Expr | null {
  const args = termsOf(e).map((t) => {
    const { items } = factorsOf(t);
    const b = items[0]?.base;
    return items.length === 1 && items[0].power === 1 && b.t === "call" && /^(sin|cos)$/.test(b.fn) && linear(b.args[0], v) ? b.args[0] : null;
  });
  return args[0] && args.every((a) => a && key(a) === key(args[0]!)) ? args[0] : null;
}
const each = (e: Expr, f: (t: Expr) => Expr | null): Expr | null => {
  const all = termsOf(e).map(f);
  return all.every((x) => x !== null) ? total(all) : null;
};

/** Two rounds that lead back to the same integral, which is then found from the equation. */
function loop(w: Work, e: Expr, v: string, choose: (e: Expr) => Choice): Expr | null {
  const first = choose(e);
  const V1 = each(first.dv, (t) => table(t, v));
  if (!V1) return null;
  const one = round(first, V1, v);
  const second = choose(one.rest);
  const V2 = each(second.dv, (t) => table(t, v));
  if (!V2) return null;
  const two = round(second, V2, v);
  const same = asConstant(bin("/", two.rest, e), v);
  if (same === null) return null;
  const mu = one.k * two.k * same;
  if (Math.abs(1 - mu) < 1e-9) return null;
  const more = { letters: lettersFor(v), variable: v };
  w.add("parts", `${one.text}\nנסמן את האינטגרל הזה ב-$I$:\n$I=${show(e, v)}=${plus(one.A, one.k, show(one.rest, v))}$`, undefined, more);
  const A = total([one.A, scaled(one.k, two.A)]);
  w.add("parts", `שוב חלקים, עם **אותה בחירה** של $${more.letters[0]}$:\n${two.text}\n$${show(one.rest, v)}=${plus(two.A, two.k, show(two.rest, v))}$\nהגענו שוב לאינטגרל $I$. מציבים בשורה הקודמת:\n$I=${plus(A, mu, "I")}$`, undefined, more);
  const { c, rest } = common(termsOf(A));
  const F = scaled(c / (1 - mu), rest);
  w.add("parts", `$$${toLatex(constant(1 - mu)) === "1" ? "" : toLatex(constant(1 - mu))}I=${toLatex(scaled(c, rest))}$$\n$$I=${toLatex(F)}$$`, "העברת אגף וחילוץ");
  return F;
}

/** The two factors of e^(ax)·(sin or cos), or null. */
function expWave(e: Expr, v: string): { exp: Item; wave: Item; c: number } | null {
  const { c, items } = factorsOf(e);
  const exp = items.find((i) => isExp(i.base) && linear(isExp(i.base)!, v));
  const wave = items.find((i) => i.power === 1 && waveSum(i.base, v));
  return items.length === 2 && exp && wave ? { exp, wave, c } : null;
}

const isLnWave = (e: Expr, v: string) => {
  const { items } = factorsOf(e);
  const b = items[0]?.base;
  return items.length === 1 && items[0].power === 1 && b.t === "call" && /^(sin|cos)$/.test(b.fn) && asConstant(bin("/", b.args[0], call("ln", variable(v))), v) !== null;
};

/** The usual choice: ln and inverse functions first, then a polynomial. */
function choice(e: Expr, v: string): Choice | null {
  const { c, items } = factorsOf(e);
  const inverse = items.find((i) => i.base.t === "call" && /^(ln|asin|acos|atan)$/.test(i.base.fn) && Number.isInteger(i.power) && i.power > 0);
  if (inverse) return { u: itemExpr(inverse), dv: build(c, items.filter((i) => i !== inverse)) };
  const known = (i: Item) => (isExp(i.base) && linear(isExp(i.base)!, v)) || (i.power === 1 && i.base.t === "bin" && i.base.op === "^" && isConstant(i.base.a, v) && linear(i.base.b, v)) || (i.power === 1 && i.base.t === "call" && /^(sinh|cosh)$/.test(i.base.fn) && linear(i.base.args[0], v)) || (i.base.t === "call" && /^(sin|cos)$/.test(i.base.fn) && (i.power === 1 || i.power === -2) && linear(i.base.args[0], v)) || (i.power === 1 && waveSum(i.base, v));
  const easy = items.filter(known);
  const others = items.filter((i) => !known(i));
  // x e^x/(x + 1)²: the power below is integrated
  const below = items.find((i) => Number.isInteger(i.power) && i.power < -1 && linear(i.base, v));
  if (below && easy.length) return { u: build(1, items.filter((i) => i !== below)), dv: build(c, [below]) };
  // x sin x/cos²x: the polynomial against all the rest
  const polynomial = items.filter((i) => i.power > 0 && toPoly(itemExpr(i), v));
  const rest = items.filter((i) => !polynomial.includes(i));
  if (polynomial.length && rest.length > 1 && rest.every((i) => i.base.t === "call" && /^(sin|cos|tan|cot)$/.test(i.base.fn))) return { u: build(1, polynomial), dv: build(c, rest) };
  if (!easy.length || !others.length || easy.length > 2 || (easy.length === 2 && !expWave(build(1, easy), v))) return null;
  const u = build(1, others);
  return toPoly(u, v) ? { u, dv: build(c, easy) } : null;
}

/** 1/cos³x and the like: by parts, and the integral comes back together with a smaller power. */
export function secant(w: Work, e: Expr, v: string): Expr | null {
  const { c, items } = factorsOf(e);
  const b = items[0]?.base;
  if (items.length !== 1 || b.t !== "call" || !/^(sin|cos)$/.test(b.fn) || !Number.isInteger(items[0].power) || items[0].power > -3) return null;
  const [n, cos] = [-items[0].power, b.fn === "cos"];
  const l = linear(b.args[0], v);
  if (!l) return null;
  const one = (k: number) => bin("/", num(1), k === 1 ? b : bin("^", b, num(k)));
  const other = call(cos ? "tan" : "cot", b.args[0]);
  const [u, dv] = [one(n - 2), one(2)];
  const V = scaled((cos ? 1 : -1) / l[0], other);
  // u' = ±(n − 2) a · (tan or cot) / wave^(n−2)
  const du = scaled((cos ? 1 : -1) * (n - 2) * l[0], product(bin("*", other, one(n - 2))));
  const A = product(bin("*", u, V));
  const I = show(one(n), v);
  const less = show(one(n - 2), v);
  const k = n - 2 === 1 ? "" : String(n - 2);
  const T = toLatex(bin("^", other, num(2)));
  const pre = Math.abs(c - 1) < 1e-12 ? "" : `הקבוע $${toLatex(constant(c))}$ יוצא מהאינטגרל. `;
  w.add("parts", `${pre}כותבים $${toLatex(one(n))}=${toLatex(u)} \\cdot ${toLatex(dv)}$:\n${roundText(u, dv, du, V, v)}\nנסמן ב-$I$ את האינטגרל:\n$I=${I}=${toLatex(A)}-${k}${show(product(bin("*", bin("^", other, num(2)), one(n - 2))), v)}$`, undefined, { letters: lettersFor(v), variable: v });
  w.add("parts", `$${T}=${toLatex(one(2))}-1$, ולכן $I$ חוזר:\n$I=${toLatex(A)}-${k}I+${k}${less}$\n$$${n - 1}I=${toLatex(A)}+${k}${less}$$`, "העברת אגף וחילוץ");
  const rest = w.solve(one(n - 2), v);
  return rest && spread(c / (n - 1), total([A, spread(n - 2, rest)]));
}

export function byParts(w: Work, e: Expr, v: string): { F: Expr; choice: Choice } | null {
  const ew = expWave(e, v);
  if (ew) {
    const choose = (x: Expr): Choice => {
      const { c, items } = factorsOf(x);
      const exp = items.find((i) => isExp(i.base))!;
      return { u: itemExpr(exp), dv: build(c, items.filter((i) => i !== exp)) };
    };
    const F = loop(w, e, v, choose);
    return F && { F, choice: choose(e) };
  }
  if (isLnWave(e, v)) {
    const { c, items } = factorsOf(e);
    const { rest } = pull(e, v);
    const F = loop(w, rest, v, (x) => ({ u: x, dv: num(1) }));
    return F && { F: scaled(c, F), choice: { u: build(1, items), dv: constant(c) } };
  }
  const pick = choice(e, v);
  if (!pick) return null;
  let V = table(pick.dv, v) ?? each(pick.dv, (t) => table(t, v)) ?? (toPoly(pick.dv, v) ? w.quietly(pick.dv, v) : null);
  if (!V) {
    w.add("parts", `בוחרים $${lettersFor(v)[1]}'=${toLatex(pick.dv)}$. קודם מוצאים את $${lettersFor(v)[1]}$, כלומר את $${show(pick.dv, v)}$.`, "הכנה: מציאת v");
    V = w.solve(pick.dv, v);
  }
  if (!V) return null;
  const r = round(pick, V, v);
  w.add("parts", `${r.text}\n$${show(e, v)}=${plus(r.A, r.k, show(r.rest, v))}$`, undefined, { letters: lettersFor(v), variable: v });
  const rest = w.solve(r.rest, v);
  return rest && { F: total([r.A, spread(r.k, rest)]), choice: pick };
}

/** What happens when u and v' change places. */
export function swapParts(w: Work, e: Expr, v: string, { u: oldU, dv: oldDv }: Choice): void {
  const { c, items } = factorsOf(oldDv);
  const u = build(1, items);
  const dv = scaled(c, oldU);
  const [U, W] = lettersFor(v);
  if (expWave(e, v)) {
    const choose = (x: Expr): Choice => {
      const f = factorsOf(x);
      const wave = f.items.find((i) => !isExp(i.base))!;
      return { u: build(1, [wave]), dv: build(f.c, f.items.filter((i) => i !== wave)) };
    };
    if (loop(w, e, v, choose)) return;
  }
  const V = isConstant(u, v) ? null : table(dv, v) ?? (toPoly(dv, v) ? w.quietly(dv, v) : null);
  if (!V) {
    w.add("parts", `בוחרים $${U}=${toLatex(u)}$ ו-$${W}'=${toLatex(dv)}$.\nכדי להמשיך צריך את $${W}=${show(dv, v)}$, ${isConstant(u, v) ? "וזה בדיוק האינטגרל שמחפשים" : "וזה כבר אינטגרל שדורש שיטה משלו"}. לכן **לא** בוחרים כך.`, "הבחירה ההפוכה");
    return;
  }
  const r = round({ u, dv }, V, v);
  w.add("parts", `${r.text}\n$${show(e, v)}=${plus(r.A, r.k, show(r.rest, v))}$\nהשוויון נכון, אבל האינטגרל החדש **מסובך יותר** מהמקורי, ולכן הבחירה הזאת לא מקדמת.`, "הבחירה ההפוכה", { letters: [U, W], variable: v });
}

