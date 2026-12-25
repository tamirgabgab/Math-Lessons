import { bin, call, derive, evaluate, isConstant, neg, num, substitute, toNotebook as toLatex, variable, type Expr } from "../investigate/expr";
import { build, factorsOf, key, linear, show, sqrt, type Item, type Work } from "./factors";
import { fromPoly, powerOf, scaled, toPoly, toRational } from "./poly";
import { normal } from "./settle";
import { cancel } from "./simplify";

/** Substitutions that remove a root of a linear expression. */

const divisor = (p: number, q: number): number => (q === 0 ? p : divisor(q, p % q));
const rootOf = (x: Expr, n: number): Expr => (n === 1 ? x : n === 2 ? sqrt(x) : n === 3 ? call("cbrt", x) : call("nroot", x, num(n)));

/** x written as a power: ∛y → [y, 1, 3]. */
function asRoot(x: Expr, v: string): [Expr, number, number] | null {
  if (isConstant(x, v)) return null;
  if (x.t === "call" && x.fn === "sqrt") return [x.args[0], 1, 2];
  if (x.t === "call" && x.fn === "cbrt") return [x.args[0], 1, 3];
  if (x.t === "call" && x.fn === "nroot" && isConstant(x.args[1], v)) return [x.args[0], 1, evaluate(x.args[1], {})];
  if (x.t === "bin" && x.op === "^" && isConstant(x.b, v)) {
    const k = evaluate(x.b, {});
    for (const n of [2, 3, 4, 5, 6]) if (!Number.isInteger(k) && Math.abs(k * n - Math.round(k * n)) < 1e-9) return [x.a, Math.round(k * n), n];
  }
  return null;
}

/** √((1 − x)/(1 + x)) = (1 − x)/√(1 − x²) */
export function joinRoots(w: Work, e: Expr, v: string): Expr | null {
  const { c, items } = factorsOf(e);
  const halves = items.filter((i) => Number.isInteger(2 * i.power) && !Number.isInteger(i.power) && linear(i.base, v));
  if (halves.length !== 2) return null;
  const [p, q] = halves;
  const inner = fromPoly(toPoly(bin("*", p.base, q.base), v)!, v);
  const others = items.filter((i) => !halves.includes(i));
  const same = p.power === q.power;
  const next = build(c, [...others, ...(same ? [] : halves.map((i): Item => ({ base: i.base, power: i.power + 0.5 })).filter((i) => i.power !== 0)), { base: inner, power: same ? p.power : -0.5 }]);
  w.add("linear", `מאחדים לשורש אחד${same ? "" : " (כופלים מונה ומכנה בשורש המתאים)"}:\n$${toLatex(e)}=${toLatex(next)}$`, "איחוד השורשים");
  return w.solve(next, v);
}

/** u = √((ax + b)/(cx + d)), where joining the roots would lose a sign. */
export function fractionRoot(w: Work, e: Expr, v: string): Expr | null {
  const { c, items } = factorsOf(e);
  const [p, q] = [items.find((i) => i.power === 0.5 && linear(i.base, v)), items.find((i) => i.power === -0.5 && linear(i.base, v))];
  if (!p || !q) return null;
  const [[a1, b1], [a2, b2]] = [linear(p.base, v)!, linear(q.base, v)!];
  const name = v === "u" ? "w" : "u";
  const x = cancel(bin("/", fromPoly([-b1, 0, b2], name), fromPoly([a1, 0, -a2], name)), name);
  const others = build(c, items.filter((i) => i !== p && i !== q));
  const dx = cancel(derive(x, name), name);
  const inU = cancel(bin("*", bin("*", variable(name), substitute(others, v, x)), dx), name);
  if (!toRational(inU, name)) return null;
  const g = sqrt(bin("/", p.base, q.base));
  w.add("substitution", `מציבים $${name}=${toLatex(g)}$, ולכן $${v}=${toLatex(x)}$ ו-$d${v}=${toLatex(dx)}\\,d${name}$:\n$${show(e, v)}=${show(inU, name)}$`);
  const F = w.solve(inU, name);
  return F && substitute(F, name, g);
}

/** u = the root of (ax + b) whose order fits all the roots in e. */
export function linearRoot(w: Work, e: Expr, v: string): Expr | null {
  let inner: Expr | null = null;
  let order = 1;
  let fine = true;
  const find = (x: Expr): void => {
    const r = asRoot(x, v);
    if (r) {
      if (!linear(r[0], v) || (inner && key(inner) !== key(r[0]))) fine = false;
      inner ??= r[0];
      order = (order * r[2]) / divisor(order, r[2]);
      return;
    }
    if (x.t === "neg") find(x.a);
    if (x.t === "bin") [x.a, x.b].forEach(find);
    if (x.t === "call") x.args.forEach(find);
  };
  find(e);
  if (!fine || !inner || order > 12) return null;
  const [a, b] = linear(inner, v)!;
  const name = v === "u" ? "w" : "u";
  const u = variable(name);
  const x = fromPoly([-b / a, ...Array<number>(order - 1).fill(0), 1 / a], name);
  const swap = (y: Expr): Expr => {
    const r = asRoot(y, v);
    if (r) return r[1] > 0 ? powerOf(u, (r[1] * order) / r[2]) : bin("/", num(1), powerOf(u, (-r[1] * order) / r[2]));
    return y.t === "var" && y.name === v ? x : y.t === "neg" ? neg(swap(y.a)) : y.t === "bin" ? bin(y.op, swap(y.a), swap(y.b)) : y.t === "call" ? call(y.fn, ...y.args.map(swap)) : y;
  };
  const dx = scaled(order / a, powerOf(u, order - 1));
  const inU = cancel(normal(bin("*", swap(e), dx), name), name);
  const g = rootOf(inner, order);
  w.add("substitution", `מציבים $${name}=${toLatex(g)}$${order > 3 ? ", כדי שכל השורשים ייעלמו יחד" : ""}, ולכן $${v}=${toLatex(x)}$ ו-$d${v}=${toLatex(dx)}\\,d${name}$:\n$${show(e, v)}=${show(inU, name)}$`);
  const F = w.solve(inU, name);
  if (!F) return null;
  const back = (y: Expr): Expr => {
    if (y.t === "bin" && y.op === "^" && y.a.t === "var" && y.a.name === name && y.b.t === "num" && Number.isInteger(y.b.v)) {
      const d = divisor(order, y.b.v);
      return powerOf(rootOf(inner!, order / d), y.b.v / d);
    }
    return y.t === "var" ? (y.name === name ? g : y) : y.t === "neg" ? neg(back(y.a)) : y.t === "bin" ? bin(y.op, back(y.a), back(y.b)) : y.t === "call" ? call(y.fn, ...y.args.map(back)) : y;
  };
  return back(F);
}
