import { bin, call, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { hasVariable } from "../analysis/poly";
import { World, type Frac } from "../letters/world";

/**
 * `World` calculates with letters, roots, e and ln. Everything else (a sine, 2^x, a cube root) is put aside here as a
 * letter of its own, and comes back when the result is written.
 */
export const lettersIn = (e: Expr, out = new Set<string>()): Set<string> => {
  if (e.t === "var") out.add(e.name);
  else if (e.t === "neg") lettersIn(e.a, out);
  else if (e.t === "bin") { lettersIn(e.a, out); lettersIn(e.b, out); } else if (e.t === "call") e.args.forEach((x) => lettersIn(x, out));
  return out;
};

const KNOWN = new Set(["sqrt", "exp", "ln"]);
const isE = (e: Expr) => e.t === "const" && e.name === "e";

/** The factors of a product in the order they are written in: a number, letters, brackets, and then sin x and e^x. */
function ordered(e: Expr, main: string): Expr {
  if (e.t === "neg") return { t: "neg", a: ordered(e.a, main) };
  if (e.t === "call") return { ...e, args: e.args.map((x) => ordered(x, main)) };
  if (e.t !== "bin") return e;
  if (e.op !== "*") return { ...e, a: ordered(e.a, main), b: ordered(e.b, main) };
  const list: Expr[] = [];
  const flat = (x: Expr) => { if (x.t === "bin" && x.op === "*") { flat(x.a); flat(x.b); } else list.push(ordered(x, main)); };
  flat(e);
  const rank = (x: Expr): number => (x.t === "num" ? 0 : x.t === "const" ? 1 : x.t === "var" ? (x.name === main ? 3 : 2) : x.t === "call" ? (x.fn === "sqrt" ? 3.5 : 5) : x.t === "bin" && x.op === "^" ? (hasVariable(x.b) ? 5 : rank(x.a)) : x.t === "bin" && x.op === "/" && !hasVariable(x) ? 0 : lettersIn(x).has(main) ? 4 : 2.5);
  return list.map((x, i) => ({ x, i })).sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i).map(({ x }) => x).reduce((a, b) => bin("*", a, b));
}

export interface Masked { W: World; f: Frac; back: (e: Expr) => Expr }

/** Reads e as a fraction in lowest terms, arranged by the powers of `main`. */
export function masked(e: Expr, main: string): Masked {
  const known = new Map<string, { name: string; expr: Expr }>();
  const mask = (x: Expr): Expr => {
    const id = JSON.stringify(x);
    let m = known.get(id);
    if (!m) known.set(id, (m = { name: `W_${known.size + 1}`, expr: x }));
    return variable(m.name);
  };
  const go = (x: Expr): Expr => {
    if (x.t === "neg") return { t: "neg", a: go(x.a) };
    if (x.t === "bin") {
      if (x.op === "^" && hasVariable(x.b) && !isE(x.a)) return mask({ ...x, a: tidy(x.a, main), b: tidy(x.b, main) });
      if (x.op === "^" && !hasVariable(x.b)) {
        const k = evaluate(x.b, {});
        if (!Number.isInteger(2 * k)) return mask({ ...x, a: tidy(x.a, main) });
      }
      return { ...x, a: go(x.a), b: go(x.b) };
    }
    if (x.t !== "call") return x;
    if (!hasVariable(x) && x.fn !== "sqrt" && x.fn !== "ln") {
      const y = evaluate(x, {});
      if (Math.abs(y - Math.round(y)) < 1e-12) return num(Math.round(y));
    }
    if (x.fn === "log" && x.args.length === 2) return bin("/", go(call("ln", x.args[1])), go(call("ln", x.args[0])));
    if (x.fn === "lg") return bin("/", go(call("ln", x.args[0])), call("ln", num(10)));
    if (x.fn === "log") return go(call("ln", x.args[0]));
    if (KNOWN.has(x.fn)) return { ...x, args: x.args.map(go) };
    return mask({ ...x, args: x.args.map((a) => tidy(a, main)) });
  };
  const plain = go(e);
  const masks = [...known.values()];
  const letters = [...lettersIn(plain)].filter((x) => x !== main && !masks.some((m) => m.name === x)).sort();
  const W = new World(main, [...letters, ...masks.map((m) => m.name)], masks.length);
  const back = (x: Expr) => ordered(masks.reduce((out, m) => substitute(out, m.name, m.expr), x), main);
  return { W, f: W.read(plain), back };
}

/** The shortest form. */
export function tidy(e: Expr, main: string): Expr {
  const { W, f, back } = masked(e, main);
  return back(W.write(f));
}
/** One fraction, with both parts opened or with both of them factored. */
export function fractionOf(e: Expr, main: string, how: "open" | "factored"): Expr {
  const { W, f, back } = masked(e, main);
  const part = (r: Frac["n"]) => back(how === "open" ? W.writeRing(r) : W.writeFactored(r));
  const top = part(f.n);
  return top.t === "neg" ? { t: "neg", a: bin("/", top.a, part(f.d)) } : bin("/", top, part(f.d));
}
