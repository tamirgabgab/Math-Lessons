import { bin, call, toNotebook as toLatex, type Expr } from "../investigate/expr";
import { expOf, type Work } from "./factors";
import { expand } from "./simplify";
import { scaled, total } from "./poly";
import { normal } from "./settle";

/** sinh, cosh and tanh by their definition, when nothing shorter works. */
export function hyperbolic(w: Work, e: Expr, v: string): Expr | null {
  let found = false;
  const go = (x: Expr): Expr => {
    if (x.t === "neg") return { ...x, a: go(x.a) };
    if (x.t === "bin") return bin(x.op, go(x.a), go(x.b));
    if (x.t !== "call") return x;
    if (!/^(sinh|cosh|tanh)$/.test(x.fn)) return call(x.fn, ...x.args.map(go));
    found = true;
    const [p, q] = [expOf(x.args[0]), expOf(scaled(-1, x.args[0]))];
    const [s, c] = [bin("-", p, q), bin("+", p, q)];
    return x.fn === "sinh" ? scaled(0.5, s) : x.fn === "cosh" ? scaled(0.5, c) : bin("/", s, c);
  };
  const written = go(e);
  if (!found) return null;
  const next = normal(total(expand(written)), v);
  w.add("linear", `כותבים לפי ההגדרה, $\\sinh t=\\frac{e^t-e^{-t}}{2}$ ו-$\\cosh t=\\frac{e^t+e^{-t}}{2}$:\n$${toLatex(e)}=${toLatex(next)}$`, "הגדרת הפונקציות ההיפרבוליות");
  return w.solve(next, v);
}
