/**
 * A small expression tree: reads GeoGebra syntax (both what we send and what the CAS returns),
 * evaluates, differentiates and writes it back. It checks the CAS independently, so it never calls it.
 */
export type Expr =
  | { t: "num"; v: number }
  | { t: "var"; name: string }
  | { t: "const"; name: "pi" | "e" }
  | { t: "neg"; a: Expr }
  | { t: "bin"; op: "+" | "-" | "*" | "/" | "^"; a: Expr; b: Expr }
  | { t: "call"; fn: string; args: Expr[] };

export const num = (v: number): Expr => ({ t: "num", v });
export const variable = (name: string): Expr => ({ t: "var", name });
export const neg = (a: Expr): Expr => (a.t === "num" ? num(-a.v) : { t: "neg", a });
export const call = (fn: string, ...args: Expr[]): Expr => ({ t: "call", fn, args });
const isNum = (e: Expr, v: number) => e.t === "num" && e.v === v;

/** Builds a binary node, dropping 0 and 1 so derivatives stay small. */
export function bin(op: "+" | "-" | "*" | "/" | "^", a: Expr, b: Expr): Expr {
  if (op === "+") return isNum(a, 0) ? b : isNum(b, 0) ? a : { t: "bin", op, a, b };
  if (op === "-") return isNum(b, 0) ? a : isNum(a, 0) ? neg(b) : { t: "bin", op, a, b };
  if (op === "*") {
    if (isNum(a, 0) || isNum(b, 0)) return num(0);
    return isNum(a, 1) ? b : isNum(b, 1) ? a : { t: "bin", op, a, b };
  }
  if (op === "/") return isNum(a, 0) ? num(0) : isNum(b, 1) ? a : { t: "bin", op, a, b };
  return isNum(b, 1) ? a : isNum(b, 0) ? num(1) : { t: "bin", op, a, b };
}

// ---------- reading ----------

const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };
const FUNCTIONS = new Set(["sin", "cos", "tan", "cot", "asin", "acos", "atan", "sinh", "cosh", "tanh", "ln", "lg", "log", "sqrt", "cbrt", "nroot", "abs", "exp", "sgn", "fact", "nCr"]);
const ALIASES: Record<string, string> = { arcsin: "asin", arccos: "acos", arctan: "atan" };

type Token = { t: "num" | "id" | "op" | "sup"; v: string };

function tokenize(s: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    const m =
      /^\s+/.exec(rest) ??
      /^(\d+\.?\d*|\.\d+)(E[-+]?\d+)?/.exec(rest) ??
      /^[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/.exec(rest) ??
      /^[a-zA-Zα-ωΑ-Ωℯ∞](?:[a-zA-Z]*)(?:_\{?\w+\}?)?/.exec(rest) ??
      /^./su.exec(rest)!;
    const v = m[0];
    if (/^\s/.test(v)) {
      // skip
    } else if (/^[\d.]/.test(v)) out.push({ t: "num", v });
    else if (v[0] in SUP) out.push({ t: "sup", v: [...v].map((c) => SUP[c]).join("") });
    else if (/^[a-zA-Zα-ωΑ-Ωℯ∞]/.test(v)) out.push({ t: "id", v });
    else out.push({ t: "op", v });
    i += v.length;
  }
  return out;
}

export function parseExpr(source: string): Expr {
  const tokens = tokenize(source.replace(/−/g, "-"));
  let i = 0;
  const isOp = (v: string) => tokens[i]?.t === "op" && tokens[i].v === v;
  const expect = (v: string) => {
    if (!isOp(v)) throw new Error(`expected ${v} in ${source}`);
    i++;
  };

  const sum = (): Expr => {
    let left: Expr;
    if (isOp("-")) {
      i++;
      left = neg(term());
    } else {
      if (isOp("+")) i++;
      left = term();
    }
    while (isOp("+") || isOp("-")) {
      const op = tokens[i++].v as "+" | "-";
      left = bin(op, left, term());
    }
    return left;
  };
  // implicit multiplication binds like "*": the CAS writes "1 / 3 x³" for (1/3)x³
  const term = (): Expr => {
    let left = unary();
    while (true) {
      if (isOp("*") || isOp("/")) {
        const op = tokens[i++].v as "*" | "/";
        left = bin(op, left, unary());
      } else if (tokens[i] && (tokens[i].t === "num" || tokens[i].t === "id" || isOp("("))) {
        left = bin("*", left, power());
      } else return left;
    }
  };
  const unary = (): Expr => {
    if (isOp("-")) {
      i++;
      return neg(unary());
    }
    return power();
  };
  const power = (): Expr => {
    let base = atom();
    while (isOp("!")) {
      i++;
      base = call("fact", base);
    }
    if (isOp("°")) {
      i++;
      base = bin("/", bin("*", base, { t: "const", name: "pi" }), num(180));
    }
    if (tokens[i]?.t === "sup") return bin("^", base, num(Number(tokens[i++].v)));
    if (isOp("^")) {
      i++;
      return bin("^", base, unary());
    }
    return base;
  };
  const args = (): Expr[] => {
    expect("(");
    const list = [sum()];
    while (isOp(",")) {
      i++;
      list.push(sum());
    }
    expect(")");
    return list;
  };
  const atom = (): Expr => {
    const t = tokens[i++];
    if (!t) throw new Error(`unexpected end of ${source}`);
    if (t.t === "num") return num(Number(t.v));
    if (t.t === "op" && t.v === "(") {
      const e = sum();
      expect(")");
      return e;
    }
    if (t.t === "id") {
      const name = ALIASES[t.v] ?? t.v;
      // 1/cos and 1/sin
      const under = name === "sec" ? "cos" : name === "csc" ? "sin" : null;
      if (under || FUNCTIONS.has(name)) {
        const sup = tokens[i]?.t === "sup" ? tokens[i++].v : null;
        if (sup === "-1") return call(`a${name}`, ...args());
        const f = under ? bin("/", num(1), call(under, ...args())) : call(name, ...args());
        return sup ? bin("^", f, num(Number(sup))) : f;
      }
      if (name === "π" || name === "pi") return { t: "const", name: "pi" };
      if (name === "ℯ") return { t: "const", name: "e" };
      if (name === "∞" || name === "infinity") return num(Infinity);
      return variable(name);
    }
    throw new Error(`unexpected ${t.v} in ${source}`);
  };

  const e = sum();
  if (i < tokens.length) throw new Error(`unexpected ${tokens[i].v} in ${source}`);
  return e;
}

// ---------- evaluating ----------

export type Env = Record<string, number>;

export function evaluate(e: Expr, env: Env): number {
  switch (e.t) {
    case "num":
      return e.v;
    case "const":
      return e.name === "pi" ? Math.PI : Math.E;
    case "var":
      return env[e.name] ?? NaN;
    case "neg":
      return -evaluate(e.a, env);
    case "bin": {
      const a = evaluate(e.a, env);
      const b = evaluate(e.b, env);
      if (e.op === "+") return a + b;
      if (e.op === "-") return a - b;
      if (e.op === "*") return a * b;
      if (e.op === "/") return b === 0 ? NaN : a / b;
      return a === 0 && b < 0 ? NaN : Math.pow(a, b);
    }
    case "call": {
      const [x, y] = e.args.map((a) => evaluate(a, env));
      switch (e.fn) {
        case "sin": return Math.sin(x);
        case "cos": return Math.cos(x);
        case "tan": return Math.abs(Math.cos(x)) < 1e-15 ? NaN : Math.tan(x);
        case "cot": return Math.abs(Math.sin(x)) < 1e-15 ? NaN : Math.cos(x) / Math.sin(x);
        case "asin": return Math.asin(x);
        case "acos": return Math.acos(x);
        case "atan": return Math.atan(x);
        case "sinh": return Math.sinh(x);
        case "cosh": return Math.cosh(x);
        case "tanh": return Math.tanh(x);
        case "ln": return x > 0 ? Math.log(x) : NaN;
        case "lg": return x > 0 ? Math.log10(x) : NaN;
        // GeoGebra: log(x) is natural, log(b, x) has base b
        case "log": return y === undefined ? (x > 0 ? Math.log(x) : NaN) : x > 0 && x !== 1 && y > 0 ? Math.log(y) / Math.log(x) : NaN;
        case "sqrt": return Math.sqrt(x);
        case "cbrt": return Math.cbrt(x);
        case "nroot": return x < 0 && y % 2 !== 0 ? -Math.pow(-x, 1 / y) : Math.pow(x, 1 / y);
        case "abs": return Math.abs(x);
        case "exp": return Math.exp(x);
        case "sgn": return x === 0 ? NaN : Math.sign(x);
        case "fact": return factorial(x);
        case "nCr": return Math.round(factorial(x) / (factorial(y) * factorial(x - y)));
      }
      return NaN;
    }
  }
}

/** Only whole numbers: the board never means the gamma function by "!". */
export function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) return NaN;
  let out = 1;
  for (let i = 2; i <= n && Number.isFinite(out); i++) out *= i;
  return out;
}

export const isConstant = (e: Expr, v: string): boolean =>
  e.t === "var" ? e.name !== v : e.t === "neg" ? isConstant(e.a, v) : e.t === "bin" ? isConstant(e.a, v) && isConstant(e.b, v) : e.t === "call" ? e.args.every((a) => isConstant(a, v)) : true;

export function substitute(e: Expr, name: string, by: Expr): Expr {
  switch (e.t) {
    case "var":
      return e.name === name ? by : e;
    case "neg":
      return neg(substitute(e.a, name, by));
    case "bin":
      // built directly: replacing x by 0 must not silently cancel a term like 0 * (1/0)
      return { ...e, a: substitute(e.a, name, by), b: substitute(e.b, name, by) };
    case "call":
      return { ...e, args: e.args.map((a) => substitute(a, name, by)) };
    default:
      return e;
  }
}

// ---------- differentiating ----------

export function derive(e: Expr, v: string): Expr {
  if (isConstant(e, v)) return num(0);
  switch (e.t) {
    case "var":
      return num(1);
    case "neg":
      return neg(derive(e.a, v));
    case "bin": {
      const { a, b } = e;
      const da = derive(a, v);
      const db = derive(b, v);
      if (e.op === "+" || e.op === "-") return bin(e.op, da, db);
      if (e.op === "*") return bin("+", bin("*", da, b), bin("*", a, db));
      if (e.op === "/") return bin("/", bin("-", bin("*", da, b), bin("*", a, db)), bin("^", b, num(2)));
      if (isConstant(b, v)) return bin("*", bin("*", b, bin("^", a, bin("-", b, num(1)))), da);
      if (isConstant(a, v)) return bin("*", bin("*", e, call("ln", a)), db);
      return bin("*", e, bin("+", bin("*", db, call("ln", a)), bin("/", bin("*", b, da), a)));
    }
    case "call": {
      const [x, y] = e.args;
      const dx = derive(x, v);
      const chain = (outer: Expr) => bin("*", outer, dx);
      const one = num(1);
      const sq = (z: Expr) => bin("^", z, num(2));
      switch (e.fn) {
        case "sin": return chain(call("cos", x));
        case "cos": return chain(neg(call("sin", x)));
        case "tan": return chain(bin("/", one, sq(call("cos", x))));
        case "cot": return chain(neg(bin("/", one, sq(call("sin", x)))));
        case "asin": return chain(bin("/", one, call("sqrt", bin("-", one, sq(x)))));
        case "acos": return chain(neg(bin("/", one, call("sqrt", bin("-", one, sq(x))))));
        case "atan": return chain(bin("/", one, bin("+", one, sq(x))));
        case "sinh": return chain(call("cosh", x));
        case "cosh": return chain(call("sinh", x));
        case "tanh": return chain(bin("/", one, sq(call("cosh", x))));
        case "ln": return chain(bin("/", one, x));
        case "lg": return chain(bin("/", one, bin("*", x, call("ln", num(10)))));
        case "log":
          if (!y) return chain(bin("/", one, x));
          return derive(bin("/", call("ln", y), call("ln", x)), v);
        case "sqrt": return chain(bin("/", one, bin("*", num(2), e)));
        case "cbrt": return chain(bin("/", one, bin("*", num(3), sq(e))));
        case "nroot": return chain(bin("/", e, bin("*", y, x)));
        case "abs": return chain(call("sgn", x));
        case "exp": return chain(e);
        case "sgn": return num(0);
      }
      throw new Error(`no derivative for ${e.fn}`);
    }
  }
  return num(0);
}

// ---------- writing ----------

/** GeoGebra syntax with every parenthesis written out. */
export function toGgb(e: Expr): string {
  switch (e.t) {
    case "num":
      return e.v < 0 ? `(${e.v})` : Number.isInteger(e.v) ? String(e.v) : String(e.v);
    case "const":
      return e.name === "pi" ? "π" : "ℯ";
    case "var":
      return e.name;
    case "neg":
      return `(-${toGgb(e.a)})`;
    case "bin":
      return `(${toGgb(e.a)}${e.op}${toGgb(e.b)})`;
    case "call":
      return `${e.fn}(${e.args.map(toGgb).join(",")})`;
  }
}

const LATEX_FN: Record<string, string> = {
  sin: "\\sin", cos: "\\cos", tan: "\\tan", cot: "\\cot", asin: "\\arcsin", acos: "\\arccos", atan: "\\arctan",
  sinh: "\\sinh", cosh: "\\cosh", tanh: "\\tanh", ln: "\\ln", lg: "\\log", sgn: "\\operatorname{sign}",
};
const number = (v: number) => (Number.isSafeInteger(v) ? String(v) : Math.abs(v) < 1e-6 ? v.toFixed(12) : String(Number(v.toPrecision(12))));

let notebook = false;
/** LaTeX as it is written by hand: sin²x and ln x, without the parentheses Desmos needs. */
export function toNotebook(e: Expr): string {
  notebook = true;
  try {
    return toLatex(e);
  } finally {
    notebook = false;
  }
}
const BARE = /\\(sin|cos|tan|cot|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log)(\^\{\d+\})? ([a-zA-Z]|\d+)$/;

/** LaTeX that both MathJax and Desmos read. */
export function toLatex(e: Expr): string {
  // 1: sum, 2: product, 3: power base
  const level = (x: Expr) => (x.t === "neg" || (x.t === "num" && x.v < 0) ? 1 : x.t !== "bin" ? 4 : x.op === "+" || x.op === "-" ? 1 : x.op === "*" ? 2 : x.op === "/" ? 3 : 3.5);
  const wrap = (x: Expr, min: number) => (level(x) < min ? `\\left(${toLatex(x)}\\right)` : toLatex(x));
  switch (e.t) {
    case "num":
      return number(e.v);
    case "const":
      return e.name === "pi" ? "\\pi" : "e";
    case "var":
      return e.name;
    case "neg":
      return `-${wrap(e.a, 2)}`;
    case "bin": {
      if (e.op === "/") return `\\frac{${toLatex(e.a)}}{${toLatex(e.b)}}`;
      if (notebook && e.op === "^" && e.a.t === "call" && LATEX_FN[e.a.fn] && e.b.t === "num" && Number.isInteger(e.b.v) && e.b.v > 1) return named(e.a, `^{${e.b.v}}`);
      if (e.op === "^") return `${e.a.t === "var" || e.a.t === "const" || (e.a.t === "num" && e.a.v >= 0) ? toLatex(e.a) : `\\left(${toLatex(e.a)}\\right)`}^{${toLatex(e.b)}}`;
      if (e.op === "*") {
        const a = wrap(e.a, 2);
        const b = wrap(e.b, 2);
        if (notebook && BARE.test(a) && !/^\\(sin|cos|tan|cot|arc|ln|log)/.test(b)) return `${a} \\cdot ${b}`;
        return `${a}${/^[\d.]/.test(b) || /^\\frac/.test(b) ? " \\cdot " : " "}${b}`;
      }
      return `${toLatex(e.a)}${e.op}${wrap(e.b, e.op === "-" || e.b.t === "neg" || e.b.t === "num" ? 2 : 1)}`;
    }
    case "call": {
      const [x, y] = e.args.map(toLatex);
      if (e.fn === "sqrt") return `\\sqrt{${x}}`;
      if (e.fn === "cbrt") return `\\sqrt[3]{${x}}`;
      if (e.fn === "nroot") return `\\sqrt[${y}]{${x}}`;
      if (e.fn === "abs") return `\\left|${x}\\right|`;
      if (e.fn === "exp") return `e^{${x}}`;
      if (e.fn === "fact") return `${level(e.args[0]) === 4 && e.args[0].t !== "call" ? x : `\\left(${x}\\right)`}!`;
      if (e.fn === "nCr") return `\\binom{${x}}{${y}}`;
      if (e.fn === "ln" && e.args[0].t === "call" && e.args[0].fn === "abs") return `\\ln${x}`;
      if (e.fn === "log") return y === undefined ? `\\ln\\left(${x}\\right)` : `\\log_{${x}}\\left(${y}\\right)`;
      return named(e, "");
    }
  }
}

function named(e: Extract<Expr, { t: "call" }>, power: string): string {
  const x = toLatex(e.args[0]);
  return `${LATEX_FN[e.fn] ?? e.fn}${power}${notebook && (e.args[0].t === "var" || (e.args[0].t === "num" && /^\d+$/.test(x))) ? ` ${x}` : `\\left(${x}\\right)`}`;
}

export function hasTrig(e: Expr): boolean {
  if (e.t === "call") return /^(sin|cos|tan|cot)$/.test(e.fn) || e.args.some(hasTrig);
  return e.t === "neg" ? hasTrig(e.a) : e.t === "bin" ? hasTrig(e.a) || hasTrig(e.b) : false;
}
