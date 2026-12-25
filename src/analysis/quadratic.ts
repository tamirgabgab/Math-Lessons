import { bin, call, evaluate, isConstant, num, substitute, toNotebook as toLatex, variable, type Expr } from "../investigate/expr";
import { build, factorsOf, key, show, sqrt, type Triangle, type Work } from "./factors";
import { constant, degree, fromPoly, powerOf, scaled, toPoly, total, type Poly } from "./poly";
import { inOrder, normal, settle } from "./settle";

/** Integrals with the square root of a quadratic: completing the square, and a trigonometric substitution. */

/** Text for a label of the drawing: 2x, √(4 − x²). */
export function plain(e: Expr): string {
  const inside = (x: Expr) => (x.t === "bin" && (x.op === "+" || x.op === "-") ? `(${plain(x)})` : plain(x));
  switch (e.t) {
    case "num": return String(Number(e.v.toPrecision(6)));
    case "const": return e.name === "pi" ? "π" : "e";
    case "var": return e.name;
    case "neg": return `-${inside(e.a)}`;
    case "call": return e.fn === "sqrt" ? `√${e.args[0].t === "num" || e.args[0].t === "var" ? plain(e.args[0]) : `(${plain(e.args[0])})`}` : `${e.fn}(${e.args.map(plain).join(", ")})`;
    case "bin":
      if (e.op === "+" || e.op === "-") return `${plain(e.a)} ${e.op === "-" ? "−" : "+"} ${plain(e.b)}`;
      if (e.op === "*") return `${inside(e.a)}${inside(e.b)}`;
      if (e.op === "/") return `${inside(e.a)}/${inside(e.b)}`;
      return e.b.t === "num" && e.b.v === 2 ? `${inside(e.a)}²` : `${inside(e.a)}^${inside(e.b)}`;
  }
}

/** The quadratic under a root, as coefficients. null when there is none, or more than one. */
function underRoot(e: Expr, v: string): Poly | null {
  const found: Poly[] = [];
  let other = false;
  const note = (x: Expr) => {
    const p = toPoly(x, v);
    if (!p || degree(p) !== 2) other = true;
    else if (!found.some((q) => key(fromPoly(q, v)) === key(fromPoly(p, v)))) found.push(p);
  };
  const go = (x: Expr): void => {
    if (isConstant(x, v)) return;
    if (x.t === "call" && x.fn === "sqrt") note(x.args[0]);
    else if (x.t === "bin" && x.op === "^" && isConstant(x.b, v) && !Number.isInteger(evaluate(x.b, {}))) note(x.a);
    else if (x.t === "call") other = true;
    else if (x.t === "neg") go(x.a);
    else if (x.t === "bin") [x.a, x.b].forEach(go);
  };
  go(e);
  return !other && found.length === 1 ? found[0] : null;
}

/** √(3 − 2x − x²) = √(4 − (x + 1)²): the first step, whatever comes after it. */
export function completeSquare(w: Work, e0: Expr, v: string): Expr | null {
  const f0 = factorsOf(e0);
  const e = build(f0.c, f0.items);
  const q = underRoot(e, v);
  if (!q || q[1] === 0) return null;
  const [q0, q1, q2] = q;
  const h = q1 / (2 * q2);
  const u = v === "u" ? "w" : "u";
  const g = fromPoly([h, 1], v);
  const left = q0 - q2 * h * h;
  if (Math.abs(left) < 1e-9) return null;
  const next = normal(substitute(e, v, fromPoly([-h, 1], u)), u);
  const square = total(q2 < 0 ? [constant(left), scaled(q2, powerOf(g, 2))] : [scaled(q2, powerOf(g, 2)), constant(left)]);
  w.add("root", `משלימים לריבוע: $${toLatex(inOrder(q, v))}=${toLatex(square)}$.\nמציבים $${u}=${toLatex(g)}$, ולכן $d${u}=d${v}$:\n$${show(e, v)}=${show(next, u)}$`, "השלמה לריבוע");
  const F = w.solve(next, u);
  return F && settle(substitute(F, u, g), v);
}

export function quadraticRoot(w: Work, e0: Expr, v: string): Expr | null {
  const f0 = factorsOf(e0);
  const e = build(f0.c, f0.items);
  const q = underRoot(e, v);
  if (!q || q[1] !== 0) return null;
  const [q0, , q2] = q;
  const x = variable(v);
  if (q0 === 0 || (q0 < 0 && q2 < 0)) return null;
  const kind = q2 < 0 ? "sin" : q0 > 0 ? "tan" : "sec";
  const [R, m] = [Math.sqrt(Math.abs(q0)), Math.sqrt(Math.abs(q2))];
  const A = R / m;
  const t = ["t", "s", "w"].find((y) => y !== v)!;
  const T = variable(t);
  const [S, K] = [call("sin", T), call("cos", T)];
  const over = (a: Expr, b: Expr) => bin("/", a, b);
  const one = num(1);
  const X = kind === "sin" ? S : kind === "tan" ? over(S, K) : over(one, K);
  const root = kind === "sin" ? scaled(R, K) : kind === "tan" ? scaled(R, over(one, K)) : scaled(R, over(S, K));
  const dx = kind === "sin" ? scaled(A, K) : kind === "tan" ? scaled(A, over(one, powerOf(K, 2))) : scaled(A, over(S, powerOf(K, 2)));
  const same = (y: Expr) => {
    const p = toPoly(y, v);
    return !!p && key(fromPoly(p, v)) === key(fromPoly(q, v));
  };
  const swap = (y: Expr): Expr => {
    if (isConstant(y, v)) return y;
    if (y.t === "call") return root; // underRoot has checked that it is √q
    if (y.t === "bin" && y.op === "^" && !Number.isInteger(evaluate(y.b, {}))) return powerOf(root, 2 * evaluate(y.b, {}));
    if (same(y)) return powerOf(root, 2);
    if (y.t === "var") return scaled(A, X);
    return y.t === "neg" ? scaled(-1, swap(y.a)) : y.t === "bin" ? bin(y.op, swap(y.a), swap(y.b)) : y;
  };
  const f = factorsOf(bin("*", swap(e), dx));
  const inT = build(f.c, f.items);
  const written = kind === "sin" ? S : kind === "tan" ? call("tan", T) : over(one, K);
  const rootWritten = kind === "sec" ? scaled(R, call("tan", T)) : root;
  const r = sqrt(inOrder(q, v));
  const why = { sin: "1-\\sin^2 t=\\cos^2 t", tan: "1+\\tan^2 t=\\frac{1}{\\cos^2 t}", sec: "\\frac{1}{\\cos^2 t}-1=\\tan^2 t" }[kind].replace(/ t/g, ` ${t}`);
  w.add("root", `מציבים $${v}=${toLatex(scaled(A, written))}$, ולכן $d${v}=${toLatex(dx)}\\,d${t}$.\nלפי $${why}$ השורש נעלם: $${toLatex(r)}=${toLatex(rootWritten)}$.\n$$${show(e, v)}=${show(inT, t)}$$`);
  const F = w.solve(inT, t);
  if (!F) return null;

  // back to x: sin, cos and tan of t are read off the triangle
  const [s, c, tan] = kind === "sin"
    ? [scaled(1 / A, x), scaled(1 / R, r), over(scaled(m, x), r)]
    : kind === "tan" ? [over(scaled(m, x), r), over(constant(R), r), scaled(1 / A, x)] : [over(scaled(1 / m, r), x), over(constant(A), x), scaled(1 / R, r)];
  const angle = kind === "sin" ? call("asin", s) : call("atan", tan);
  const back = (y: Expr): Expr => {
    if (isConstant(y, t)) return y;
    if (y.t === "var") return angle;
    if (y.t === "neg") return scaled(-1, back(y.a));
    if (y.t === "bin") return bin(y.op, back(y.a), back(y.b));
    if (y.t !== "call") return y;
    const p = toPoly(y.args[0], t);
    if (p && degree(p) === 1 && p[0] === 0 && /^(sin|cos|tan|cot)$/.test(y.fn)) {
      const wave = (n: number): [Expr, Expr] => {
        if (n === 1) return [s, c];
        if (n === 2) return [bin("*", num(2), bin("*", s, c)), kind === "sin" ? bin("-", one, bin("*", num(2), powerOf(s, 2))) : bin("-", bin("*", num(2), powerOf(c, 2)), one)];
        const [a, b] = n % 2 === 0 ? [wave(n / 2), wave(n / 2)] : [wave(n - 1), wave(1)];
        return [bin("+", bin("*", a[0], b[1]), bin("*", a[1], b[0])), bin("-", bin("*", a[1], b[1]), bin("*", a[0], b[0]))];
      };
      if (n4(p[1])) {
        if (p[1] === 4 && y.fn === "sin") return bin("*", bin("*", num(4), bin("*", s, c)), wave(2)[1]);
        const [a, b] = wave(p[1]);
        return y.fn === "sin" ? a : y.fn === "cos" ? b : y.fn === "tan" ? (p[1] === 1 ? tan : over(a, b)) : p[1] === 1 ? over(one, tan) : over(b, a);
      }
      if (p[1] === 0.5 && y.fn === "tan") return over(bin("-", one, c), s);
    }
    return call(y.fn, ...y.args.map(back));
  };
  const out = settle(back(F), v);
  const triangle: Triangle = kind === "sin"
    ? { angle: t, opposite: plain(scaled(m, x)), adjacent: plain(r), hypotenuse: plain(constant(R)) }
    : kind === "tan" ? { angle: t, opposite: plain(scaled(m, x)), adjacent: plain(constant(R)), hypotenuse: plain(r) } : { angle: t, opposite: plain(r), adjacent: plain(constant(R)), hypotenuse: plain(scaled(m, x)) };
  const [start, two, third] = {
    sin: [`\\sin ${t}=${toLatex(s)}`, `הניצב שמול $${t}$ הוא $${toLatex(scaled(m, x))}$ והיתר $${toLatex(constant(R))}$`, "הניצב השני"],
    tan: [`\\tan ${t}=${toLatex(tan)}`, `הניצב שמול $${t}$ הוא $${toLatex(scaled(m, x))}$ והניצב שליד $${t}$ הוא $${toLatex(constant(R))}$`, "היתר"],
    sec: [`\\cos ${t}=${toLatex(c)}`, `הניצב שליד $${t}$ הוא $${toLatex(constant(R))}$ והיתר $${toLatex(scaled(m, x))}$`, "הניצב השני"],
  }[kind];
  const read = [["sin", s], ["cos", c], ["tan", tan]].filter(([n]) => n !== { sin: "sin", tan: "tan", sec: "cos" }[kind]).map(([n, y]) => `\\${n as string} ${t}=${toLatex(y as Expr)}`);
  w.add("root", `$${start}$, ולכן $${t}=${toLatex(angle)}$. מציירים משולש ישר זווית: ${two}. לפי פיתגורס ${third} הוא $${toLatex(r)}$, ומהמשולש קוראים:\n$${read.join(",\\quad ")}$\nמציבים: $${toLatex(F)}=${toLatex(out)}$`, `חזרה ל-${v} בעזרת משולש`, { triangle });
  return out;
}
const n4 = (n: number) => Number.isInteger(n) && n >= 1 && n <= 8;
