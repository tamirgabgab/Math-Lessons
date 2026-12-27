import { bin, call, num, parseExpr, variable, type Expr } from "../investigate/expr";

/** The one line of the calculator, or the value that is put in a letter: 2sqrt(3)+sin(30), √12, 5!, 3/4, 2π. */
export function readTyped(raw: string, letters: readonly string[] | "any" = []): Expr {
  let s = raw
    .trim()
    .replace(/[×∙·]/g, "*")
    .replace(/[÷:]/g, "/")
    .replace(/[−–]/g, "-")
    .replace(/°/g, "")
    .replace(/(\d),(\d{3})(?!\d)/g, "$1$2")
    .replace(/%/g, "/100")
    .replace(/√\s*(\d+(?:\.\d+)?|[a-zπ])/g, "sqrt($1)")
    .replace(/√/g, "sqrt")
    .replace(/∛\s*(\d+(?:\.\d+)?)/g, "cbrt($1)")
    .replace(/(\d+)\s*C\s*(\d+)/g, "nCr($1,$2)")
    .replace(/\barc(sin|cos|tan)\b/g, "a$1")
    .replace(/(sin|cos|tan)\s*(?:\^\s*\(?\s*-\s*1\s*\)?|⁻¹)/g, "a$1")
    // log is base 10, and log2(8) or log(2,8) have another base
    .replace(/log_?(\d+)\s*\(/g, "log($1,")
    .replace(/log(?!\s*\([^()]*,)/g, "lg")
    .replace(/(?<![a-zA-Z])pi(?![a-zA-Z])/g, "π")
    .replace(/(?<![a-zA-Zα-ω])e(?![a-zA-Zα-ω])/g, "ℯ")
    .replace(/(?<=\d)(?=e\b)/g, " ");
  // sin 30 and ln2 without parentheses
  s = s.replace(/(?<![a-z])(asin|acos|atan|sin|cos|tan|cot|ln|lg|sqrt|cbrt)\s*(\d+(?:\.\d+)?|π)/g, "$1($2)");
  // |x|: pairs from the inside
  while (/\|[^|]+\|/.test(s)) s = s.replace(/\|([^|]+)\|/, "abs($1)");
  // what is still open is closed at the end
  const open = [...s].filter((c) => c === "(").length - [...s].filter((c) => c === ")").length;
  if (open > 0) s += ")".repeat(open);
  const e = parseExpr(s);
  const other = lettersIn(e).find((x) => letters !== "any" && !letters.includes(x));
  if (other) throw new Error(`לא מכיר את ${other}`);
  return e;
}

export function lettersIn(e: Expr): string[] {
  if (e.t === "var") return [e.name];
  if (e.t === "neg") return lettersIn(e.a);
  if (e.t === "bin") return [...new Set([...lettersIn(e.a), ...lettersIn(e.b)])];
  return e.t === "call" ? [...new Set(e.args.flatMap(lettersIn))] : [];
}

/** The tree again, with f on every part from the leaves up. */
export const map = (e: Expr, f: (e: Expr) => Expr): Expr => f(e.t === "neg" ? { ...e, a: map(e.a, f) } : e.t === "bin" ? { ...e, a: map(e.a, f), b: map(e.b, f) } : e.t === "call" ? { ...e, args: e.args.map((x) => map(x, f)) } : e);
const TURN = /^(sin|cos|tan|cot)$/;
const BACK = /^a(sin|cos|tan)$/;

/** The same expression with angles in degrees, ready to be calculated. */
export const inDegrees = (e: Expr): Expr =>
  map(e, (x) => {
    if (x.t !== "call") return x;
    const pi: Expr = { t: "const", name: "pi" };
    if (TURN.test(x.fn)) return call(x.fn, bin("/", bin("*", x.args[0], pi), num(180)));
    return BACK.test(x.fn) ? bin("/", bin("*", x, num(180)), pi) : x;
  });

/** How it's written: sin 30° */
export const withDegreeSigns = (e: Expr, write: (e: Expr) => string): Expr =>
  map(e, (x) => (x.t === "call" && TURN.test(x.fn) ? call(x.fn, variable(x.args[0].t === "num" && x.args[0].v >= 0 ? `${write(x.args[0])}^{\\circ}` : `\\left(${write(x.args[0])}\\right)^{\\circ}`)) : x));
