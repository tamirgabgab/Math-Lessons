/**
 * Converts the LaTeX produced by the equation editor into GeoGebra CAS input syntax,
 * e.g. "\frac{x^2-4}{x+2}" → "((x^(2)-4)/(x+2))". Covers school algebra & calculus notation.
 *
 * GeoGebra reads adjacent letters as ONE name ("kx" is a variable called kx) and "a(x-1)" as a
 * function call, so products are always written with an explicit "*".
 */

const FUNCTIONS: Record<string, string> = {
  sin: "sin",
  cos: "cos",
  tan: "tan",
  tg: "tan",
  cot: "cot",
  ctg: "cot",
  sec: "sec",
  csc: "csc",
  arcsin: "asin",
  arccos: "acos",
  arctan: "atan",
  sinh: "sinh",
  cosh: "cosh",
  tanh: "tanh",
  ln: "ln",
  exp: "exp",
  // in Israeli schools "log" without a base means base 10
  log: "lg",
  det: "Determinant",
};

/** sin^{-1} means arcsin on every school calculator. */
const INVERSE: Record<string, string> = { sin: "asin", cos: "acos", tan: "atan" };

/** Operators and relations. */
const OPERATORS: Record<string, string> = {
  cdot: "*",
  times: "*",
  div: "/",
  le: "<=",
  leq: "<=",
  ge: ">=",
  geq: ">=",
  ne: "!=",
  neq: "!=",
  lt: "<",
  gt: ">",
};

/** Symbols that stand for a value (they multiply with their neighbours). */
const VALUES: Record<string, string> = {
  pi: "pi",
  infty: "infinity",
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ε",
  varepsilon: "ε",
  theta: "θ",
  lambda: "λ",
  mu: "μ",
  rho: "ρ",
  sigma: "σ",
  varphi: "φ",
  phi: "φ",
  omega: "ω",
};

const IGNORED = new Set(["displaystyle", "big", "Big", "bigg", "Bigg", ",", ":", ";", "!", " ", "quad", "qquad", "limits", "nolimits"]);

const MATRIX_ENVS = new Set(["pmatrix", "bmatrix", "vmatrix", "matrix", "Bmatrix", "Vmatrix", "smallmatrix", "array"]);

/** Letters that mean "a function" when followed by a parenthesis; any other letter is a factor. */
const FUNCTION_LETTERS = new Set(["f", "g", "h"]);

export class LatexConvertError extends Error {}

class Reader {
  i = 0;
  constructor(readonly s: string) {}
  get done() {
    return this.i >= this.s.length;
  }
  peek(offset = 0) {
    return this.s[this.i + offset];
  }
  startsWith(text: string) {
    return this.s.startsWith(text, this.i);
  }
  skipSpaces() {
    while (!this.done && /\s/.test(this.s[this.i])) this.i++;
  }
  /** A "\name" command (letters, or a single non-letter like "\,"). Assumes peek() is "\". */
  command(): string {
    this.i++; // backslash
    const m = /^[a-zA-Z]+/.exec(this.s.slice(this.i));
    if (m) {
      this.i += m[0].length;
      return m[0];
    }
    return this.s[this.i++] ?? "";
  }
  /** Contents of a {...} group, or a single token when there are no braces. */
  group(): string {
    this.skipSpaces();
    if (this.peek() === "{") return this.balanced("{", "}");
    if (this.peek() === "\\") {
      const start = this.i;
      this.command();
      return this.s.slice(start, this.i);
    }
    return this.s[this.i++] ?? "";
  }
  /** Reads from an opening delimiter to its matching closer and returns the inside. */
  balanced(open: string, close: string): string {
    let depth = 0;
    const start = this.i + 1;
    for (; this.i < this.s.length; this.i++) {
      const c = this.s[this.i];
      if (c === "\\") {
        this.i++;
        continue;
      }
      if (c === open) depth++;
      else if (c === close && --depth === 0) {
        this.i++;
        return this.s.slice(start, this.i - 1);
      }
    }
    throw new LatexConvertError(`חסר ${close}`);
  }
  /** Reads "\left| … \right|" (nesting allowed) and returns the inside. Assumes it starts here. */
  leftBar(): string {
    const start = this.i + "\\left|".length;
    let depth = 0;
    for (; this.i < this.s.length; this.i++) {
      if (this.startsWith("\\left|")) depth++;
      else if (this.startsWith("\\right|") && --depth === 0) {
        const inner = this.s.slice(start, this.i);
        this.i += "\\right|".length;
        return inner;
      }
    }
    throw new LatexConvertError("חסר |");
  }
}

/** What the output ends with: nothing to multiply, a number, a name, or a finished factor. */
type End = "none" | "number" | "name" | "factor";

class Output {
  text = "";
  end: End = "none";
  /** Last single letter written, to recognise f(x). */
  letter = "";

  /** Text that doesn't take part in a product: operators, relations, commas. */
  raw(piece: string) {
    this.text += piece;
    this.end = "none";
    this.letter = "";
  }
  /** Something that multiplies what came before it. "3x" and "2(x+1)" need no "*". */
  value(piece: string, end: End) {
    if (this.end === "name" || this.end === "factor") this.text += "*";
    this.text += piece;
    this.end = end;
    this.letter = end === "name" ? piece : "";
  }
  digit(c: string) {
    if (this.end === "number") this.text += c;
    else this.value(c, "number");
  }
  /** An opening parenthesis, which is a function call right after f, g or h. */
  open(piece = "(") {
    if (this.end === "name" && FUNCTION_LETTERS.has(this.letter[0]) && /^.'*$/.test(this.letter) && piece === "(") this.text += piece;
    else this.value(piece, "none");
    this.end = "none";
    this.letter = "";
  }
  /** Something glued to the previous factor: a closing parenthesis, a power, "!". */
  suffix(piece: string, end: End = "factor") {
    this.text += piece;
    this.end = end;
    if (end !== "name") this.letter = "";
  }
}

function convert(latex: string): string {
  const r = new Reader(latex);
  const out = new Output();
  let bars = 0;
  while (!r.done) {
    const c = r.peek();
    if (c === "\\") {
      if (r.startsWith("\\left|")) {
        out.value(`abs(${convert(r.leftBar())})`, "factor");
        continue;
      }
      const name = r.command();
      if (name === "frac" || name === "dfrac" || name === "tfrac") {
        const a = r.group();
        const b = r.group();
        out.value(`((${convert(a)})/(${convert(b)}))`, "factor");
      } else if (name === "sqrt") {
        r.skipSpaces();
        const n = r.peek() === "[" ? r.balanced("[", "]") : null;
        const g = r.group();
        out.value(n ? `nroot(${convert(g)},${convert(n)})` : `sqrt(${convert(g)})`, "factor");
      } else if (name === "binom" || name === "dbinom" || name === "tbinom") {
        const n = r.group();
        const k = r.group();
        out.value(`nCr(${convert(n)},${convert(k)})`, "factor");
      } else if (name === "begin") {
        out.value(parseEnv(r), "factor");
      } else if (name === "end") {
        throw new LatexConvertError("‏\\end ללא \\begin תואם");
      } else if (name === "sum" || name === "prod") {
        out.value(convertBigOperator(name, r), "factor");
      } else if (name === "lim") {
        out.value(convertLimit(r), "factor");
      } else if (name in FUNCTIONS) {
        out.value(convertFunction(name, r), "factor");
      } else if (name === "operatorname" || name === "mathrm" || name === "text" || name === "mathit") {
        const inner = r.group();
        if (inner in FUNCTIONS) out.value(convertFunction(inner, r), "factor");
        else if (inner.trim()) out.value(convert(inner), "factor");
      } else if (name === "left" || name === "right") {
        r.skipSpaces();
        if (r.peek() === "\\") {
          const d = r.command();
          if (d === "{") out.open();
          else if (d === "}") out.suffix(")");
        }
        // "\left(" / "\right)": the parenthesis itself is read on the next round
      } else if (name in OPERATORS) {
        out.raw(OPERATORS[name]);
      } else if (name in VALUES) {
        out.value(VALUES[name], "name");
      } else if (IGNORED.has(name)) {
        // spacing / sizing — nothing to emit
      } else if (name === "{") {
        out.open();
      } else if (name === "}") {
        out.suffix(")");
      } else {
        throw new LatexConvertError(`הסימן \\${name} לא נתמך בפתרון המהיר`);
      }
    } else if (c === "^") {
      r.i++;
      const exp = r.group().trim();
      // transpose / inverse written as a power of a matrix literal
      const matrixFn = exp === "T" || exp === "t" || exp === "\\top" ? "Transpose" : exp === "-1" ? "Invert" : null;
      const wrapped = matrixFn && wrapLastMatrix(out.text, matrixFn);
      if (/^\\circ$/.test(exp)) out.suffix("°");
      else if (wrapped) out.text = wrapped;
      else out.suffix(`^(${convert(exp)})`);
    } else if (c === "_") {
      r.i++;
      out.suffix(`_{${convert(r.group())}}`, "name");
    } else if (c === "{") {
      out.value(`(${convert(r.balanced("{", "}"))})`, "factor");
    } else if (c === "(" || c === "[") {
      r.i++;
      out.open();
    } else if (c === ")" || c === "]") {
      r.i++;
      out.suffix(")");
    } else if (c === "|") {
      // plain |x| without \left \right: closes only when a bar is open and something was written in it
      r.i++;
      if (bars > 0 && out.end !== "none") {
        bars--;
        out.suffix(")");
      } else {
        bars++;
        out.open("abs(");
      }
    } else if (c === "&" || c === "~" || /\s/.test(c)) {
      r.i++;
    } else if (/[0-9.]/.test(c)) {
      r.i++;
      out.digit(c);
    } else if (c === "'") {
      r.i++;
      out.text += c;
      out.letter += c;
    } else if (c === "!") {
      r.i++;
      out.suffix(c);
    } else if (/[\u0590-\u05ff]/.test(c)) {
      throw new LatexConvertError("טקסט בעברית לא נתמך בפתרון המהיר");
    } else if (/\p{L}/u.test(c)) {
      r.i++;
      // a lone "e" is Euler's number
      out.value(c === "e" ? "ℯ" : c, "name");
    } else {
      r.i++;
      out.raw(c);
    }
  }
  return out.text;
}

/**
 * Wraps the matrix literal at the end of `out` in a GeoGebra command: "{{1,2},{3,4}}" → "Transpose({{1,2},{3,4}})".
 * Returns null when `out` doesn't end with a matrix literal.
 */
function wrapLastMatrix(out: string, fn: string): string | null {
  if (!out.endsWith("}}")) return null;
  let depth = 0;
  for (let i = out.length - 1; i >= 0; i--) {
    const c = out[i];
    if (c === "}") depth++;
    else if (c === "{" && --depth === 0) {
      // a matrix literal starts with "{{"; a subscript like "_{a_{b}}" doesn't
      return out.startsWith("{{", i) ? `${out.slice(0, i)}${fn}(${out.slice(i)})` : null;
    }
  }
  return null;
}

/** Splits a LaTeX string on a separator at brace depth 0 ("&" or "\\"). */
function splitTopLevel(s: string, sep: "&" | "\\\\"): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\" && sep === "\\\\" && s[i + 1] === "\\" && depth === 0) {
      parts.push(s.slice(start, i));
      i++;
      start = i + 1;
      continue;
    }
    if (c === "\\") {
      i++; // skip the escaped / command character
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === sep && depth === 0) {
      parts.push(s.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(s.slice(start));
  return parts;
}

/**
 * "\begin{pmatrix} a & b \\ c & d \end{pmatrix}" → "{{a,b},{c,d}}". Assumes "\begin" was just consumed.
 * A vmatrix (bars) is a determinant.
 */
function parseEnv(r: Reader): string {
  const env = r.group().trim();
  if (!MATRIX_ENVS.has(env)) throw new LatexConvertError(`הסביבה ${env} לא נתמכת כאן בפתרון המהיר`);
  if (env === "array") r.group(); // the {cc|c} column layout
  const endTag = `\\end{${env}}`;
  const end = r.s.indexOf(endTag, r.i);
  if (end < 0) throw new LatexConvertError(`חסר \\end{${env}}`);
  const body = r.s.slice(r.i, end);
  r.i = end + endTag.length;
  const rows = splitTopLevel(body, "\\\\")
    .map((row) => row.trim())
    .filter(Boolean)
    .map((row) => splitTopLevel(row, "&").map((cell) => convert(cell.trim())));
  if (rows.length === 0) throw new LatexConvertError("המטריצה ריקה");
  if (rows.some((row) => row.length !== rows[0].length || row.includes(""))) throw new LatexConvertError("יש תא ריק במטריצה");
  const literal = `{${rows.map((row) => `{${row.join(",")}}`).join(",")}}`;
  return env === "vmatrix" || env === "Vmatrix" ? `Determinant(${literal})` : literal;
}

/** Reads "_{…}" / "^{…}" (in either order) after a big operator, skipping \limits. */
function readScripts(r: Reader): { sub: string | null; sup: string | null } {
  let sub: string | null = null;
  let sup: string | null = null;
  for (let k = 0; k < 3; k++) {
    r.skipSpaces();
    if (r.s.startsWith("\\limits", r.i) || r.s.startsWith("\\nolimits", r.i)) {
      r.command();
      continue;
    }
    if (r.peek() === "_" && sub === null) {
      r.i++;
      sub = r.group();
    } else if (r.peek() === "^" && sup === null) {
      r.i++;
      sup = r.group();
    } else break;
  }
  return { sub, sup };
}

const RELATION_COMMANDS = new Set(["le", "leq", "ge", "geq", "ne", "neq", "lt", "gt"]);

/**
 * The operand of a big operator is everything that follows, like TeX's "\sum_{k=1}^{n} k + 5",
 * up to an unbalanced closing bracket / \right or a relation sign at the top level.
 */
function restOf(r: Reader): string {
  const s = r.s;
  let depth = 0;
  let i = r.i;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") {
      const name = /^\\([a-zA-Z]+|.)/.exec(s.slice(i))?.[1] ?? "";
      if (depth === 0 && (name === "right" || RELATION_COMMANDS.has(name))) break;
      i += name.length;
    } else if ("([{".includes(c)) {
      depth++;
    } else if (")]}".includes(c)) {
      if (depth === 0) break;
      depth--;
    } else if (depth === 0 && "=<>".includes(c)) {
      break;
    }
  }
  const rest = s.slice(r.i, i);
  r.i = i;
  return rest;
}

/** "\sum_{k=1}^{n} k^2" → "Sum(k^(2),k,1,n)", "\prod…" → "Product(…)". */
function convertBigOperator(name: "sum" | "prod", r: Reader): string {
  const fn = name === "sum" ? "Sum" : "Product";
  const { sub, sup } = readScripts(r);
  const eq = sub ? /^([^=]+)=([\s\S]+)$/.exec(sub.trim()) : null;
  if (!eq || sup === null) throw new LatexConvertError(`חסרים גבולות ל-\\${name} (למשל \\${name}_{k=1}^{n})`);
  const body = convert(restOf(r).trim());
  if (!body) throw new LatexConvertError(`חסר ביטוי אחרי \\${name}`);
  return `${fn}(${body},${convert(eq[1].trim())},${convert(eq[2].trim())},${convert(sup.trim())})`;
}

/** "\lim_{x \to 0^{+}} \frac{1}{x}" → "LimitAbove(((1)/(x)),x,0)". */
function convertLimit(r: Reader): string {
  const { sub } = readScripts(r);
  const m = sub ? /^([\s\S]*?)\\(?:to|rightarrow|longrightarrow)([\s\S]+)$/.exec(sub.trim()) : null;
  if (!m) throw new LatexConvertError("חסר לאן המשתנה שואף (למשל \\lim_{x\\to 0})");
  const variable = convert(m[1].trim());
  let point = m[2].trim();
  let fn = "Limit";
  const side = /\^\{?\s*([+-])\s*\}?$/.exec(point);
  if (side) {
    fn = side[1] === "+" ? "LimitAbove" : "LimitBelow";
    point = point.slice(0, side.index).trim();
  }
  const body = convert(restOf(r).trim());
  if (!body) throw new LatexConvertError("חסר ביטוי אחרי \\lim");
  return `${fn}(${body},${variable},${convert(point)})`;
}

/** Source of a function's argument written without parentheses: "\sin 2x", "\ln\sqrt{x}", "\cos x^2". */
function bareArgument(r: Reader): string {
  const start = r.i;
  if (r.peek() === "|") {
    const close = r.s.indexOf("|", r.i + 1);
    if (close < 0) throw new LatexConvertError("חסר |");
    r.i = close + 1;
    return r.s.slice(start, r.i);
  }
  while (!r.done) {
    const c = r.peek();
    if (/[0-9.a-zA-Z]/.test(c)) {
      r.i++;
    } else if (c === "\\") {
      const save = r.i;
      const name = r.command();
      if (name === "frac" || name === "dfrac" || name === "tfrac") {
        if (save !== start) {
          r.i = save;
          break;
        }
        r.group();
        r.group();
        break;
      }
      if (name === "sqrt") {
        r.skipSpaces();
        if (r.peek() === "[") r.balanced("[", "]");
        r.group();
        break;
      }
      if (!(name in VALUES)) {
        r.i = save;
        break;
      }
      r.skipSpaces();
    } else if ((c === "^" || c === "_") && r.i > start) {
      r.i++;
      r.group();
    } else break;
  }
  return r.s.slice(start, r.i);
}

/** "\sin^2 x", "\sin(x)", "\log_2 8", "\ln x" … */
function convertFunction(name: string, r: Reader): string {
  let fn = FUNCTIONS[name];
  let base: string | null = null;
  let power: string | null = null;
  for (let k = 0; k < 2; k++) {
    r.skipSpaces();
    if (r.peek() === "_" && name === "log") {
      r.i++;
      base = convert(r.group());
    } else if (r.peek() === "^") {
      r.i++;
      power = convert(r.group());
    }
  }
  if (power === "-1" && name in INVERSE) {
    fn = INVERSE[name];
    power = null;
  }
  r.skipSpaces();
  while (r.startsWith("\\,") || r.startsWith("\\:") || r.startsWith("\\!")) r.i += 2;
  let arg: string;
  if (r.peek() === "(") {
    arg = convert(r.balanced("(", ")"));
  } else if (r.startsWith("\\begin")) {
    r.command();
    arg = parseEnv(r);
  } else if (r.startsWith("\\left(")) {
    r.i += "\\left".length;
    arg = convert(r.balanced("(", ")").replace(/\\right$/, ""));
  } else if (r.startsWith("\\left|")) {
    arg = `abs(${convert(r.leftBar())})`;
  } else if (r.peek() === "{") {
    arg = convert(r.balanced("{", "}"));
  } else {
    arg = convert(bareArgument(r));
    if (!arg) throw new LatexConvertError(`חסר ארגומנט ל-${name}`);
  }
  const call = base !== null ? `log(${base},${arg})` : `${fn}(${arg})`;
  return power ? `(${call})^(${power})` : call;
}

export interface ParsedInput {
  /** GeoGebra syntax of the whole input. */
  ggb: string;
  /** For a system of equations: each row. */
  rows?: string[];
  /** Variables found in the input, "x" first when present. */
  variables: string[];
}

const NOT_VARIABLES =
  /(?<![a-zA-Z])(sqrt|nroot|nCr|sin|cos|tan|cot|sec|csc|asin|acos|atan|sinh|cosh|tanh|ln|lg|log|exp|abs|pi|infinity|Determinant|Transpose|Invert|Sum|Product|LimitAbove|LimitBelow|Limit)(?![a-zA-Z])/g;

export function findVariables(ggb: string): string[] {
  const cleaned = ggb.replace(NOT_VARIABLES, " ").replace(/(?<![a-zA-Z])[fgh]'*\(/g, "(");
  const found = cleaned.match(/[a-zA-Zα-ωΑ-Ω](_\{[^}]*\})?/g) ?? [];
  const unique = [...new Set(found)];
  return unique.sort((a, b) => (a === "x" ? -1 : b === "x" ? 1 : a.localeCompare(b)));
}

/** Which letters are usually the unknown; everything else is treated as a parameter. */
const UNKNOWNS = ["x", "y", "z", "t", "w", "q", "n"];

/** Orders variables from "surely the unknown" to "surely a parameter". */
export function byLikelyUnknown(variables: string[]): string[] {
  const rank = (v: string) => {
    const i = UNKNOWNS.indexOf(v);
    return i < 0 ? UNKNOWNS.length : i;
  };
  return [...variables].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export function latexToGgb(latex: string): ParsedInput {
  const text = latex.trim();
  const env = /^\\begin\{(cases|aligned|array|gathered)\}(?:\{[^}]*\})?([\s\S]*)\\end\{\1\}$/.exec(text);
  // an array with several columns and no relations is an (augmented) matrix
  if (env && !(env[1] === "array" && env[2].includes("&") && !/[=<>]|\\[lg]eq?\b/.test(env[2]))) {
    const rows = env[2]
      .split(/\\\\/)
      .map((row) => row.trim())
      .filter(Boolean)
      .map(convert);
    return { ggb: `{${rows.join(", ")}}`, rows, variables: findVariables(rows.join(" ")) };
  }
  const ggb = convert(text);
  return { ggb, variables: findVariables(ggb) };
}

/** Denominators that appear in the LaTeX (outermost first), for "x ≠ …" conditions. */
export function denominators(latex: string): string[] {
  const out: string[] = [];
  const re = /\\[dt]?frac/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(latex))) {
    const r = new Reader(latex);
    r.i = m.index + m[0].length;
    try {
      r.group();
      out.push(r.group());
    } catch {
      return out;
    }
  }
  return out;
}

/**
 * Splits "f(x)=x^2+1" / "y=..." into its right-hand side, so derivative/integral
 * buttons work on the expression. Returns null when there's no such definition.
 */
export function definitionParts(latex: string): { lhs: string; rhs: string } | null {
  let depth = 0;
  for (let i = 0; i < latex.length; i++) {
    const c = latex[i];
    if (c === "{" || c === "(") depth++;
    else if (c === "}" || c === ")") depth--;
    else if (c === "=" && depth === 0) {
      const lhs = latex.slice(0, i).trim();
      const rhs = latex.slice(i + 1).trim();
      if (/^([a-zA-Z]'*(\\left)?\(\s*[a-zA-Z]\s*(\\right)?\)|y)$/.test(lhs) && rhs) return { lhs, rhs };
      return null;
    }
  }
  return null;
}

/** Reads "\int_{a}^{b} f(x)\,dx" typed as a whole. */
export function integralParts(latex: string): { body: string; variable: string; from?: string; to?: string } | null {
  const text = latex.trim();
  if (!text.startsWith("\\int")) return null;
  const r = new Reader(text);
  r.i = "\\int".length;
  let from: string | undefined;
  let to: string | undefined;
  for (let k = 0; k < 2; k++) {
    r.skipSpaces();
    if (r.startsWith("\\limits")) r.i += "\\limits".length;
    if (r.peek() === "_") {
      r.i++;
      from = r.group();
    } else if (r.peek() === "^") {
      r.i++;
      to = r.group();
    }
  }
  const m = /^([\s\S]*?)(?:\\[,:;! ]|\s)*(?:d|\\mathrm\{d\}|\\differentialD)\s*([a-zA-Z])\s*$/.exec(text.slice(r.i));
  if (!m || !m[1].trim()) return null;
  return { body: m[1].trim(), variable: m[2], from, to };
}
