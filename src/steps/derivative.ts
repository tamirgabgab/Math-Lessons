import { bin, call, derive, evaluate, neg, num, variable, type Expr } from "../investigate/expr";
import { cancel, expand, simplify } from "../analysis/simplify";
import { build, factorsOf, isExp, SAMPLES, tidy, type Item } from "../analysis/factors";
import { constant, degree, fromPoly, hasVariable, powerOf, scaled, termsOf, toPoly, toRational, total, type Poly } from "../analysis/poly";
import { fraction, gcd, isSum, Notes, parts, replacePart, tex, whole, wrapped, type Solved } from "./common";
import { factored } from "./equation";

/** A row of the table of derivatives, or a number times it: no step is needed. */
function immediate(e: Expr, v: string): boolean {
  if (!hasVariable(e) || e.t === "var") return true;
  if (e.t === "neg") return immediate(e.a, v);
  if (toPoly(e, v) && !/\\left\(/.test(tex(e))) return true;
  if (e.t === "bin") {
    if ((e.op === "*" || e.op === "/") && !hasVariable(e.b)) return immediate(e.a, v);
    if (e.op === "*" && !hasVariable(e.a)) return immediate(e.b, v);
    if (e.op === "^" && !hasVariable(e.b)) return e.a.t === "var";
    if (e.op === "^" && !hasVariable(e.a)) return e.b.t === "var";
    if (e.op === "/" && !hasVariable(e.a)) return e.b.t === "var";
    return false;
  }
  return e.t === "call" && e.args.every((a) => !hasVariable(a) || a.t === "var");
}

const U = "u";
/** e as F(u) with u = g(x), when the outer function is one of the table. */
function outer(e: Expr): { F: Expr; g: Expr } | null {
  if (e.t === "bin" && e.op === "^") {
    if (hasVariable(e.a) && hasVariable(e.b)) return null;
    return hasVariable(e.a) ? { F: bin("^", variable(U), e.b), g: e.a } : { F: bin("^", e.a, variable(U)), g: e.b };
  }
  if (e.t !== "call") return null;
  const i = e.args.findIndex(hasVariable);
  if (e.args.some((a, j) => j !== i && hasVariable(a))) return null;
  return { F: { ...e, args: e.args.map((a, j) => (j === i ? variable(U) : a)) }, g: e.args[i] };
}
const put = (e: Expr, g: Expr): Expr => (e.t === "var" && e.name === U ? g : e.t === "neg" ? { t: "neg", a: put(e.a, g) } : e.t === "bin" ? { ...e, a: put(e.a, g), b: put(e.b, g) } : e.t === "call" ? { ...e, args: e.args.map((a) => put(a, g)) } : e);

const prime = (e: Expr) => (e.t === "var" ? `${tex(e)}'` : `\\left(${tex(e)}\\right)'`);
const one = (e: Expr) => e.t === "num" && e.v === 1;
/** a·b, with the sign and the number in front. */
function times(a: Expr, b: Expr): Expr {
  if (a.t === "neg") return minus(times(a.a, b));
  if (b.t === "neg") return minus(times(a, b.a));
  if (a.t === "num" && a.v < 0) return minus(times(num(-a.v), b));
  if (b.t === "num" && b.v < 0) return minus(times(a, num(-b.v)));
  if (one(a)) return b;
  if (one(b)) return a;
  if (a.t === "num" && b.t === "num") return num(a.v * b.v);
  return !hasVariable(b) && hasVariable(a) ? bin("*", b, a) : bin("*", a, b);
}
const minus = (e: Expr): Expr => (e.t === "neg" ? e.a : e.t === "num" ? num(-e.v) : { t: "neg", a: e });

/** The table of derivatives, by the argument u itself, in the form it is learned in. */
function table(e: Expr, u: string): Expr {
  const x = variable(u);
  if (e.t === "bin" && e.op === "^") {
    if (!hasVariable(e.b)) {
      const n = evaluate(e.b, {});
      return times(constant(n), powerOf(x, Math.round((n - 1) * 1e9) / 1e9));
    }
    return isExp(e) ? e : bin("*", e, call("ln", e.a));
  }
  if (e.t === "call" && e.fn === "exp") return e;
  if (e.t === "call" && e.fn === "log" && !hasVariable(e.args[0])) return bin("/", num(1), bin("*", x, call("ln", e.args[0])));
  if (e.t === "bin" && e.op === "/" && !hasVariable(e.a) && e.b.t === "var") return minus(bin("/", e.a, bin("^", x, num(2))));
  if (e.t === "call" && e.fn === "abs") return bin("/", e, x);
  if (e.t === "call" && e.fn === "cbrt") return bin("/", num(1), bin("*", num(3), call("cbrt", bin("^", x, num(2)))));
  return derive(e, u);
}

/** The derivative as it comes out of the rules, with a line for each rule that was used. */
function rules(e: Expr, v: string, notes: Notes, head: string): Expr {
  if (immediate(e, v)) return simple(e, v);
  if (e.t === "neg") {
    const d = rules(e.a, v, notes, prime(e.a));
    return minus(d);
  }
  if (isSum(e)) {
    const list = termsOf(e).map((t) => (t.t === "neg" ? minus(rules(t.a, v, notes, prime(t.a))) : rules(t, v, notes, prime(t))));
    return total(list.filter((d) => !(d.t === "num" && d.v === 0)));
  }
  if (e.t === "bin" && e.op === "*") {
    if (!hasVariable(e.a) || !hasVariable(e.b)) {
      const [c, f] = hasVariable(e.a) ? [e.b, e.a] : [e.a, e.b];
      return times(c, rules(f, v, notes, prime(f)));
    }
    const [du, dw] = [e.a, e.b].map((x) => rules(x, v, notes, prime(x)));
    const out = bin("+", times(du, e.b), times(e.a, dw));
    notes.say("כלל המכפלה: $(u\\cdot w)'=u'w+uw'$", `${head}=${line(e.a, e.b, du, dw, "+")}`);
    return out;
  }
  if (e.t === "bin" && e.op === "/") {
    if (!hasVariable(e.b)) return bin("/", rules(e.a, v, notes, prime(e.a)), e.b);
    const [du, dw] = [e.a, e.b].map((x) => (hasVariable(x) ? rules(x, v, notes, prime(x)) : num(0)));
    if (!hasVariable(e.a)) {
      const out: Expr = { t: "neg", a: bin("/", times(e.a, dw), bin("^", e.b, num(2))) };
      notes.say("נגזרת של מספר חלקי פונקציה: $\\left(\\frac{c}{w}\\right)'=-\\frac{c\\cdot w'}{w^2}$", `${head}=-\\frac{${product(e.a, dw)}}{${tex(bin("^", e.b, num(2)))}}`);
      return out;
    }
    notes.say("כלל המנה: $\\left(\\frac{u}{w}\\right)'=\\frac{u'w-uw'}{w^2}$", `${head}=\\frac{${line(e.a, e.b, du, dw, "-")}}{${tex(bin("^", e.b, num(2)))}}`);
    return bin("/", bin("-", times(du, e.b), times(e.a, dw)), bin("^", e.b, num(2)));
  }
  const o = outer(e);
  if (o) {
    let inner = rules(o.g, v, notes, prime(o.g));
    const short = immediate(o.g, v) ? inner : tidyDerivative(inner, v);
    if (tex(short).length < tex(inner).length) {
      inner = short;
      notes.say("מפשטים", `${prime(o.g)}=${tex(inner)}`);
    }
    const F = put(table(o.F, U), o.g);
    notes.say(`כלל השרשרת: נגזרת חיצונית כפול הנגזרת של $${tex(o.g)}$`, `${head}=${tex(F)}${one(inner) ? "" : `\\cdot ${factor(inner)}`}`);
    return times(F, inner);
  }
  if (e.t === "bin" && e.op === "^") {
    // f^g = e^(g ln f)
    const power = bin("*", e.b, call("ln", e.a));
    notes.say("הנעלם גם בבסיס וגם במעריך. כותבים בעזרת $e$: $f^g=e^{g\\ln f}$", `${tex(e)}=e^{${tex(power)}}`);
    const inner = rules(power, v, notes, prime(power));
    notes.say("כלל השרשרת. החזקה עצמה חוזרת לצורה המקורית", `${head}=${tex(e)}\\cdot ${wrapped(inner)}`);
    return bin("*", e, inner);
  }
  return table(e, v);

  function line(a: Expr, b: Expr, da: Expr, db: Expr, op: string) {
    const second = product(a, db);
    return `${product(da, b)}${op}${op === "-" && /^-/.test(second) ? `\\left(${second}\\right)` : second}`;
  }
}
const factor = (e: Expr) => (e.t === "num" && e.v < 0 ? `\\left(${tex(e)}\\right)` : wrapped(e));
const product = (a: Expr, b: Expr) => (one(a) ? wrapped(b) : one(b) ? wrapped(a) : `${factor(a)}\\cdot ${factor(b)}`);

/** A derivative from the table, in its usual form. */
function simple(e: Expr, v: string): Expr {
  const p = toPoly(e, v);
  if (e.t === "neg") return minus(simple(e.a, v));
  if (p) return fromPoly(p.slice(1).map((c, i) => c * (i + 1)).concat(p.length < 2 ? [0] : []), v);
  if (e.t === "bin" && e.op === "*") return hasVariable(e.a) ? times(e.b, simple(e.a, v)) : times(e.a, simple(e.b, v));
  if (e.t === "bin" && e.op === "/" && !hasVariable(e.b)) return bin("/", simple(e.a, v), e.b);
  return table(e, v);
}

const at = (e: Expr, v: string, x: number) => evaluate(e, { [v]: x });
/** Whether they are equal wherever both have a value. */
export function same(f: Expr, g: Expr, v: string): boolean {
  let seen = 0;
  for (const x of [...SAMPLES, 11.3, 23.7, 0.93, -0.61]) {
    const [a, b] = [at(f, v, x), at(g, v, x)];
    if (Number.isFinite(a) !== Number.isFinite(b)) return false;
    if (!Number.isFinite(a)) continue;
    if (Math.abs(a - b) > 1e-7 * (1 + Math.abs(a) + Math.abs(b))) return false;
    seen++;
  }
  return seen > 2;
}

/** The shortest of the tidy forms, among those that are equal to the raw derivative. */
export function tidyDerivative(raw: Expr, v: string): Expr {
  const forms: Expr[] = [];
  const push = (make: () => Expr | null) => {
    try {
      const e = make();
      if (e && same(e, raw, v)) forms.push(e);
    } catch {
      // that form isn't for this expression
    }
  };
  // ln 2 stays ln 2, and isn't calculated together with the other numbers
  const logs = parts(raw, (x) => x.t === "call" && x.fn === "ln" && x.args[0].t === "num" && x.args[0].v !== 1);
  const letters = logs.map((_, i) => variable(`L${i}`));
  const hide = (e: Expr) => logs.reduce((x, l, i) => replacePart(x, l, letters[i]), e);
  const bring = (e: Expr) => logs.reduce((x, l, i) => replacePart(x, letters[i], l), e);
  const hidden = hide(raw);
  push(() => bring(grouped(hidden, v)));
  push(() => bring(overOne(hidden, v)));
  const r = logs.length ? null : toRational(raw, v);
  if (r && degree(r[1]) > 0) {
    push(() => {
      const q = toRational(cancel(bin("/", fromPoly(r[0], v), fromPoly(r[1], v)), v), v)!;
      return degree(q[1]) < 1 ? fromPoly(q[0].map((x) => x / q[1][0]), v) : bin("/", degree(q[0]) > 1 ? fromPoly(q[0], v) : factored(q[0], v), factored(q[1], v));
    });
  } else if (toPoly(raw, v)) push(() => fromPoly(toPoly(raw, v)!, v));
  if (!logs.length) {
    push(() => tidy(raw, v));
    push(() => simplify(raw, { [v]: 0.7 }));
  }
  const best = forms.sort((a, b) => cost(a) - cost(b))[0] ?? raw;
  const clean = wholeTop(best);
  return clean && same(clean, raw, v) ? clean : best;
}
/** (1/2 − √x)/√x → (1 − 2√x)/(2√x): no fraction inside the numerator. */
function wholeTop(e: Expr): Expr | null {
  if (e.t === "neg") { const a = wholeTop(e.a); return a && neg(a); }
  if (e.t !== "bin" || e.op !== "/") return null;
  const terms = termsOf(e.a).map((t) => ({ t, q: fraction(factorsOf(t).c, 60) }));
  if (terms.some((x) => !x.q)) return null;
  const n = terms.reduce((m, x) => (m * x.q![1]) / gcd(m, x.q![1]), 1);
  if (n === 1) return null;
  const top = total(terms.map((x) => scaled(n, x.t)));
  const bottom = scaled(n, e.b);
  const c = hasVariable(top) ? NaN : evaluate(top, {});
  return top.t === "neg" ? neg(bin("/", top.a, bottom)) : c < 0 ? neg(bin("/", constant(-c), bottom)) : bin("/", top, bottom);
}
/** How long it looks, and a fine for a fraction inside a fraction or beside one. */
export const cost = (e: Expr) => {
  const s = tex(e);
  return s.replace(/\\left|\\right|[{}\s]/g, "").replace(/\\[a-z]+/g, "f").length + (/\d\.\d/.test(s) ? 40 : 0) + (/\\frac\{[^{}]*\\frac|\\frac\{\d+\}\{\d+\} \\cdot \\frac/.test(s) ? 12 : 0);
};
const id = (e: Expr) => JSON.stringify(e);

/** 2 − x and not −x + 2 */
const polynomial = (p: Poly, v: string): Expr => {
  const terms = p.map((c, k) => (k === 0 ? constant(c) : scaled(c, powerOf(variable(v), k)))).filter((_, k) => p[k] !== 0);
  return terms.length === 2 && p[p.length - 1] < 0 && p.find((c) => c)! > 0 ? total(terms) : fromPoly(p, v);
};

/** A product with its number, as one fraction: 3(x − 1)/(2√x). */
export function assemble(c: number, items: readonly Item[]): Expr {
  const f = fraction(c) ?? [c, 1];
  const up = build(1, items.filter((i) => i.power > 0));
  const down = build(1, items.filter((i) => i.power < 0).map((i) => ({ ...i, power: -i.power })));
  const [n, d] = [Math.abs(f[0]), f[1]];
  const top = n === 1 ? up : one(up) ? constant(n) : bin("*", constant(n), up);
  const bottom = d === 1 ? down : one(down) ? num(d) : bin("*", num(d), down);
  const out = one(bottom) ? top : bin("/", top, bottom);
  return c < 0 ? minus(out) : out;
}

/** The sum as a product: 2x·eˣ + x²·eˣ = x·eˣ(x + 2), (x − 3)/(2√x) + √x = 3(x − 1)/(2√x). */
function factorsOfSum(e: Expr, v: string): { c: number; items: Item[] } {
  const terms = pythagoras(expand(e)).map((t) => factorsOf(t));
  if (terms.length < 2) return terms[0] ?? { c: 0, items: [] };
  const bases = new Map(terms.flatMap((t) => t.items).map((i) => [id(i.base), i.base]));
  const common = [...bases.values()].map((base) => ({ base, power: Math.min(...terms.map((t) => t.items.find((j) => id(j.base) === id(base))?.power ?? 0)) })).filter((i) => i.power !== 0);
  const rest = total(terms.map((t) => {
    const items = [...bases.values()].map((base) => ({ base, power: (t.items.find((j) => id(j.base) === id(base))?.power ?? 0) - (common.find((c) => id(c.base) === id(base))?.power ?? 0) })).filter((i) => i.power !== 0);
    return build(t.c, items);
  }));
  const p = toPoly(rest, v);
  if (!p) return { c: 1, items: [...common, { base: joined(rest), power: 1 }] };
  const w = whole(p);
  const c = p[p.length - 1] / w[w.length - 1];
  const turned = c < 0 && w.filter((x) => x).length === 2 && w[0] < 0 ? { c: -c, w: w.map((x) => -x) } : { c, w };
  if (degree(w) < 1) return { c: turned.c * turned.w[0], items: common };
  // number · product · polynomial, as x + 2 and not 2(x/2 + 1)
  return { c: turned.c, items: [...common, { base: polynomial(turned.w, v), power: 1 }] };
}
const joined = (e: Expr): Expr => {
  const out = new Map<string, { c: number; items: Item[] }>();
  for (const t of termsOf(e)) {
    const f = factorsOf(t);
    const k = id(build(1, f.items));
    const same = out.get(k);
    if (same) same.c += f.c;
    else out.set(k, f);
  }
  const list = [...out.values()].filter((x) => Math.abs(x.c) > 1e-12);
  return total((list[0]?.c < 0 ? [...list].sort((a, b) => Math.sign(b.c) - Math.sign(a.c)) : list).map((x) => assemble(x.c, x.items)));
};

/** c·sin²g·R + c·cos²g·R = c·R */
export function pythagoras(terms: Expr[]): Expr[] {
  const list = terms.map((t) => factorsOf(t));
  const wave = (i: Item, fn: string) => i.base.t === "call" && i.base.fn === fn && i.power >= 2;
  for (let a = 0; a < list.length; a++) {
    const s = list[a].items.find((i) => wave(i, "sin"));
    if (!s) continue;
    const arg = (s.base as Extract<Expr, { t: "call" }>).args[0];
    const less = (items: Item[], x: Item) => items.map((i) => (i === x ? { ...i, power: i.power - 2 } : i)).filter((i) => i.power);
    const rest = less(list[a].items, s);
    const b = list.findIndex((t, j) => j !== a && Math.abs(t.c - list[a].c) < 1e-12 && t.items.some((i) => wave(i, "cos") && id((i.base as Extract<Expr, { t: "call" }>).args[0]) === id(arg) && id(build(1, less(t.items, i))) === id(build(1, rest))));
    if (b < 0) continue;
    const next = list.filter((_, j) => j !== a && j !== b).map((t) => build(t.c, t.items));
    return pythagoras([...next, build(list[a].c, rest)]);
  }
  return terms;
}

export const grouped = (e: Expr, v: string): Expr => {
  const { c, items } = factorsOfSum(e, v);
  return assemble(c, items);
};

/** The numerator and the denominator are tidied apart, and what is common goes: (eˣx² − 2x·eˣ)/x⁴ = eˣ(x − 2)/x³ */
export function overOne(e: Expr, v: string): Expr {
  if (e.t === "neg") {
    const x = overOne(e.a, v);
    const f = factorsOf(x);
    return assemble(-f.c, f.items);
  }
  if (e.t !== "bin" || e.op !== "/") return grouped(e, v);
  const f = factorsOfSum(e.a, v);
  const g = factorsOf(e.b);
  const items = f.items.map((i) => ({ ...i }));
  for (const i of g.items) {
    const like = items.find((j) => id(j.base) === id(i.base) || (isSum(i.base) && isSum(j.base) && same(j.base, i.base, v)));
    if (like) like.power -= i.power;
    else items.push({ ...i, power: -i.power });
  }
  return assemble(f.c / g.c, items.filter((i) => i.power !== 0));
}
/** f'(x), with a line for every rule. */
export function solveDerivative(f: Expr, v: string, name = "f"): Solved {
  const notes = new Notes();
  const head = name === "y" ? "y'" : `${name}'(${v})`;
  notes.say("הפונקציה", `${name === "y" ? "y" : `${name}(${v})`}=${tex(f)}`);
  if (!hasVariable(f)) {
    notes.say("הנגזרת של מספר קבוע היא אפס", `${head}=0`);
    return { steps: notes.steps, answer: `${head}=0`, verified: true };
  }
  const plain = immediate(f, v) || (isSum(f) && termsOf(f).every((t) => immediate(t.t === "neg" ? t.a : t, v)));
  const top = f.t === "neg" || isSum(f);
  const raw = rules(f, v, notes, top ? "" : head);
  const out = tidyDerivative(raw, v);
  if (plain) notes.say(isSum(f) ? "גוזרים כל איבר בנפרד" : "נגזרת מיידית", `${head}=${tex(tex(raw).length < tex(out).length ? raw : out)}`);
  else {
    if (top || (f.t === "bin" && (f.op === "*" || f.op === "/") && !(hasVariable(f.a) && hasVariable(f.b)) && !(f.op === "/" && hasVariable(f.b)))) notes.say(isSum(f) ? "גוזרים כל איבר בנפרד ומחברים" : top ? "המינוס נשאר" : "המספר הקבוע נשאר ככופל", `${head}=${tex(raw)}`);
    notes.say("מפשטים", `${head}=${tex(out)}`);
  }
  // the difference quotient, at a few points
  let good = 0;
  let bad = 0;
  for (const x of SAMPLES) {
    const h = 1e-5 * (1 + Math.abs(x));
    const [a, b, d] = [at(f, v, x + h), at(f, v, x - h), at(out, v, x)];
    if (![a, b].every(Number.isFinite)) continue;
    if (Math.abs((a - b) / (2 * h) - d) < 1e-4 * (1 + Math.abs(d))) good++;
    else bad++;
  }
  return { steps: notes.steps, answer: `${head}=${tex(out)}`, verified: good > 2 && bad <= 1 };
}

/** The derivative as the rules give it, without steps. */
export const derivativeOf = (f: Expr, v: string): Expr => rules(f, v, new Notes(), "");
