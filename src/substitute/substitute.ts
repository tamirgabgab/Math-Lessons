import { poles } from "../calc/calc";
import { lettersIn, readTyped } from "../calc/read";
import { scaled, total } from "../analysis/poly";
import { bin, evaluate, num, parseExpr, substitute, toNotebook, variable, type Expr } from "../investigate/expr";
import { tidy } from "../multi/common";
import { byLikelyUnknown, latexToGgb } from "../solve/latexToGgb";
import { close, isLong } from "../steps/common";
import { valueAt } from "../study/base";

const r = String.raw;

// ---------- writing a value in place of a letter ----------

const FUNCTION = /^\\(?:sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log|lg|exp)$/;
/** Commands whose group isn't math that a letter can be replaced in. */
const WORDS = /^\\(?:text|textbf|mathrm|operatorname|begin|end|mathbb|label|tag|color)$/;

type Kind = "open" | "factor" | "sign" | "function" | "script" | "command";

/** What a value looks like, and what it needs around it. */
export interface Value { tex: string; e: Expr }
const isSum = (e: Expr) => e.t === "bin" && (e.op === "+" || e.op === "-");
const isWhole = (e: Expr) => e.t === "num" && e.v >= 0;
const isShort = (tex: string) => /^(?:\d|[a-zA-Z]|\\[a-zA-Z]+)$/.test(tex.trim());

const indexed = (tex: string) => tex.replace(/_(\w)$/, "_{$1}");

/** The formula with the values written in the places of the letters, and nothing calculated: 2·(−1)³ − 3. */
export function put(latex: string, values: ReadonlyMap<string, Value>): string {
  const split = (s: string) => s.match(/\\[a-zA-Z]+|\\.|\d+(?:\.\d+)?|\s+|[\s\S]/g) ?? [];
  // R_1 that has a value is one letter, and any other index stays where it is
  const tokens = latex.split(/((?:\\[a-zA-Z]+|(?<!\\[a-zA-Z]*)[a-zA-Z])_(?:\w|\{\w+\}))/).flatMap((s, i) => (i % 2 && values.has(indexed(s)) ? [s] : split(s)));
  const out: string[] = [];
  /** What stands just before, without spaces. */
  let before: Kind = "open";
  /** sin and log: the power or the base that follows is still a part of the name. */
  let named = false;
  /** Every open brace: what it is the group of. */
  const groups: { of: "function" | "factor"; left: number }[] = [];
  /** How many groups the last command still waits for: 2 after \\frac. */
  let left = 0;
  /** What stands before the next thing, after one group or one letter that belonged to a script or a command. */
  const closed = (was: Kind): Kind => (was === "script" && named ? "function" : was === "command" && --left > 0 ? "command" : "factor");
  /** Digits that were put in, so that a number after them needs a dot. */
  let placed = false;
  const nextOf = (i: number) => {
    let k = i + 1;
    while (k < tokens.length && /^\s+$/.test(tokens[k])) k++;
    return tokens[k] ?? "";
  };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (/^\s+$/.test(t) || /^\\[,;:! ]$/.test(t)) {
      out.push(t);
      continue;
    }
    if (WORDS.test(t)) {
      // copied as it is, with its group
      out.push(t);
      let depth = 0;
      while (++i < tokens.length) {
        out.push(tokens[i]);
        if (tokens[i] === "{") depth++;
        else if (tokens[i] === "}" && --depth === 0) break;
        else if (depth === 0 && !/^\s+$/.test(tokens[i])) break;
      }
      before = t === "\\operatorname" ? "function" : "open";
      named = before === "function";
      continue;
    }
    const value = /^[a-zA-Z]$/.test(t) || /^\\(?:alpha|beta|gamma|theta|lambda|mu|omega|varphi)$/.test(t) || /_./.test(t) ? values.get(indexed(t)) : undefined;
    if (value && nextOf(i) !== "_" && !/^['′]$/.test(nextOf(i)) && !(nextOf(i) === "(" && /^[fgh]$/.test(t))) {
      const { tex, e } = value;
      const next = nextOf(i);
      const powered = next === "^";
      if (before === "script" || before === "command") {
        // x^n, \sqrt x and \frac x2: the value is a group of its own
        out.push(isShort(tex) && /^[a-zA-Z\d]$/.test(tex) ? tex : `{${tex}}`);
        before = closed(before);
        placed = true;
        continue;
      }
      const alone = before === "open" && !powered && /^(?:[)}\]=<>,|&]|\\(?:right|le|ge|leq|geq|ne|neq|\\)|)$/.test(next);
      const first = before === "open" && !powered && /^[+\-)}\]=<>,|&]?$/.test(next);
      const boxed = powered ? !isWhole(e) && !(e.t === "var" || e.t === "const") : isSum(e) ? !alone : /^-/.test(tex.trim()) ? !first : before === "function" && !isWhole(e) && e.t !== "const" && e.t !== "var" && !/^\\(?:frac|sqrt)/.test(tex);
      const text = boxed ? r`\left(${tex}\right)` : tex;
      if (before === "factor" && !boxed && /^(?:[\d.]|\\frac)/.test(tex)) out.push(r`\cdot `);
      else if (before === "function" && !boxed) out.push(" ");
      out.push(text);
      before = "factor";
      named = false;
      placed = true;
      continue;
    }
    if (/^\d/.test(t) || /^[a-zA-Z]$/.test(t)) {
      if (placed && before === "factor" && /^\d/.test(t)) out.push(r`\cdot `);
      out.push(/^[a-zA-Z]$/.test(t) && /\\[a-zA-Z]+$/.test(out.join("").trimEnd()) && !/\s$/.test(out[out.length - 1] ?? "") ? ` ${t}` : t);
      before = closed(before);
      placed = false;
      continue;
    }
    if (FUNCTION.test(t)) {
      out.push(t);
      before = "function";
      named = true;
      placed = false;
      continue;
    }
    if (t === "{") {
      groups.push({ of: before === "script" && named ? "function" : "factor", left: before === "command" ? left : 0 });
      out.push(t);
      before = "open";
    } else if (t === "}") {
      const g = groups.pop();
      out.push(t);
      // the second group of a fraction comes after the first
      left = Math.max(0, (g?.left ?? 0) - 1);
      before = g?.of === "function" ? "function" : left ? "command" : "factor";
      placed = false;
    } else if (t === "^" || t === "_") {
      out.push(t);
      before = "script";
    } else if (/^[+\-=<>*/,&|]$/.test(t) || /^\\(?:cdot|times|le|ge|leq|geq|ne|neq|pm|mp|\\)$/.test(t)) {
      out.push(t);
      before = /^[=<>,&|]$/.test(t) || /^\\(?:le|ge|leq|geq|ne|neq|\\)$/.test(t) ? "open" : "sign";
      named = placed = false;
    } else if (/^[([]$/.test(t) || t === "\\left" || t === "\\{") {
      if (t === "\\left") {
        out.push(t, tokens[++i] ?? "");
      } else out.push(t);
      before = "open";
      named = false;
    } else if (/^[)\]]$/.test(t) || t === "\\right") {
      if (t === "\\right") out.push(t, tokens[++i] ?? "");
      else out.push(t);
      before = "factor";
      placed = false;
    } else if (/^\\(?:[dt]?frac|sqrt|binom)$/.test(t)) {
      if (placed && before === "factor" && t !== "\\sqrt") out.push(r`\cdot `);
      out.push(t);
      before = "command";
      left = t === "\\sqrt" ? 1 : 2;
      placed = false;
    } else {
      out.push(t);
      before = t.startsWith("\\") ? "factor" : before;
      placed = false;
    }
  }
  return out.join("");
}

// ---------- reading what was typed ----------

const GREEK: Record<string, string> = { "\\alpha": "α", "\\beta": "β", "\\gamma": "γ", "\\theta": "θ", "\\lambda": "λ", "\\mu": "μ", "\\omega": "ω", "\\varphi": "φ" };

/** "x=3, a=1/2", or only "3" for the letter that is most likely meant. */
export function readValues(raw: string, main: string): Map<string, Expr> {
  const out = new Map<string, Expr>();
  for (const part of raw.split(/[,;]/).map((s) => s.trim()).filter(Boolean)) {
    const m = /^([a-zA-Zα-ω])\s*=\s*(.+)$/.exec(part);
    if (!m && part.includes("=")) throw new Error(/=\s*$/.test(part) ? "חסר ערך אחרי סימן השוויון" : `לא הצלחתי לקרוא את "${part}". כותבים למשל x=3`);
    let e: Expr;
    try {
      e = readTyped(m ? m[2] : part, "any");
    } catch {
      throw new Error(`לא הצלחתי לקרוא את הערך "${m ? m[2] : part}". אפשר לכתוב למשל 3, 1/2, √2 או a+h`);
    }
    out.set(m ? m[1] : main, e);
  }
  if (!out.size) throw new Error("כותבים למשל x=3");
  return out;
}

// ---------- the line ----------

interface Side { tex: string; e: Expr }
export interface Read { head: string | null; sides: Side[]; rel: string | null; letters: string[]; main: string }

/** Where the relation stands, when it isn't inside a group. */
function relation(latex: string): { left: string; rel: string; right: string } | null | "many" {
  let depth = 0;
  const found: { i: number; rel: string }[] = [];
  const re = /\\(?:leq|geq|neq|le|ge|ne)(?![a-zA-Z])|\\[a-zA-Z]+|\\.|[{}()=<>]/g;
  for (let m = re.exec(latex); m; m = re.exec(latex)) {
    if (/^[{(]$/.test(m[0])) depth++;
    else if (/^[})]$/.test(m[0])) depth--;
    else if (depth === 0 && /^(?:[=<>]|\\(?:leq|geq|neq|le|ge|ne))$/.test(m[0])) found.push({ i: m.index, rel: m[0] });
  }
  if (!found.length) return null;
  if (found.length > 1) return "many";
  const { i, rel } = found[0];
  return { left: latex.slice(0, i).trim(), rel, right: latex.slice(i + rel.length).trim() };
}

const NOT_HERE = "כאן אפשר להציב בפונקציה, בביטוי, במשוואה או באי־שוויון אחד";
const side = (tex: string): Side => {
  try {
    return { tex, e: parseExpr(latexToGgb(tex).ggb) };
  } catch {
    throw new Error(NOT_HERE);
  }
};

/** An equation with both of its sides. null: it isn't one, or its left side is only the name of a function. */
export function equationOf(latex: string): Read | null {
  try {
    const at = relation(latex);
    if (!at || at === "many" || at.rel !== "=" || /^[a-zA-Z](?:_\{?\w+\}?)?'*\s*(?:\\left)?\(.*\)$/.test(at.left) || !readFormula(latex)) return null;
    const sides = [side(at.left), side(at.right)];
    const letters = [...new Set(sides.flatMap((s) => lettersIn(s.e)))];
    return { head: null, sides, rel: "=", letters, main: letters[0] };
  } catch {
    return null;
  }
}

/** What a formula lets one put in. Throws when it isn't something with letters that have a value. */
export function readFormula(latex: string): Read {
  const source = latex.trim().replace(/[.,;]\s*$/, "").replace(/\\(?:displaystyle|limits)(?![a-zA-Z])/g, "");
  if (/\\(?:int|iint|oint|sum|prod|lim|begin|vec|overline)(?![a-zA-Z])|\\pm/.test(source)) throw new Error(NOT_HERE);
  const at = relation(source);
  if (at === "many") throw new Error(NOT_HERE);
  if (!at) {
    const one = side(source);
    const letters = byLikelyUnknown(lettersIn(one.e));
    if (!letters.length) throw new Error("אין כאן אות להציב בה");
    return { head: null, sides: [one], rel: null, letters, main: letters[0] };
  }
  // f(x)=…, f'(x)=…, a_n=…, y=…: the left side is only a name
  const f = /^[a-zA-Z](?:_\{?\w+\}?)?(?:'*|\^\{?(?:\\prime)+\}?)(?:\\left)?\(\s*([a-zA-Z])(?:\s*,\s*[a-zA-Z])*\s*(?:\\right)?\)$/.exec(at.left);
  const seq = /^[a-zA-Z]_(?:([a-zA-Z])|\{([a-zA-Z](?:[+-]\d+)?)\})$/.exec(at.left);
  if (at.rel === "=" && (f || seq || /^[a-zA-Z](?:'*)$/.test(at.left))) {
    const body = side(at.right);
    const letters = byLikelyUnknown(lettersIn(body.e)).filter((x) => f || seq || x !== at.left);
    const arg = f?.[1] ?? seq?.[1] ?? seq?.[2]?.[0];
    if (letters.length && (f || seq || !lettersIn(body.e).includes(at.left))) return { head: at.left, sides: [body], rel: "=", letters: arg ? [arg, ...letters.filter((x) => x !== arg)] : letters, main: arg ?? letters[0] };
    if (f && !letters.length) return { head: at.left, sides: [body], rel: "=", letters: [f[1]], main: f[1] };
  }
  const sides = [side(at.left), side(at.right)];
  const letters = byLikelyUnknown([...new Set(sides.flatMap((s) => lettersIn(s.e)))]);
  if (!letters.length) throw new Error("אין כאן אות להציב בה");
  return { head: null, sides, rel: at.rel, letters, main: letters[0] };
}

/** The formula has no value there: a zero below, or a negative number in a root. A number that is only too big is another error. */
export class Undefined extends Error {}
const undefinedAt = (e: Expr): string => {
  const inner = (x: Expr): string | null => {
    const down = x.t === "neg" ? inner(x.a) : x.t === "bin" ? (inner(x.a) ?? inner(x.b)) : x.t === "call" ? (x.args.map(inner).find(Boolean) ?? null) : null;
    if (down) return down;
    if (x.t === "bin" && x.op === "/" && Math.abs(evaluate(x.b, {})) < 1e-12) return "המכנה מתאפס";
    if (x.t === "call" && x.fn === "sqrt" && evaluate(x.args[0], {}) < 0) return "מתחת לשורש יש מספר שלילי";
    if (x.t === "call" && /^(ln|lg|log)$/.test(x.fn) && evaluate(x.args[x.args.length - 1], {}) <= 0) return "הלוגריתם הוא של מספר שאינו חיובי";
    return null;
  };
  return `הביטוי לא מוגדר בערך הזה${inner(e) ? `: ${inner(e)}` : ""}`;
};

/** A polynomial in any letters: the powers of the letters, and the coefficient. */
type Poly = Map<string, number>;
function polynomial(e: Expr, letters: readonly string[]): Poly | null {
  const go = (x: Expr) => polynomial(x, letters);
  const one = letters.map(() => 0);
  const times = (a: Poly, b: Poly) => {
    const out: Poly = new Map();
    for (const [p, c] of a) for (const [q, d] of b) {
      const other = q.split(",").map(Number);
      const key = p.split(",").map((k, i) => Number(k) + other[i]).join();
      out.set(key, (out.get(key) ?? 0) + c * d);
    }
    return out;
  };
  if (!lettersIn(e).length) return new Map([[one.join(), evaluate(e, {})]]);
  if (e.t === "var") return new Map([[letters.map((x) => Number(x === e.name)).join(), 1]]);
  if (e.t === "neg") return go({ t: "bin", op: "*", a: num(-1), b: e.a });
  if (e.t !== "bin") return null;
  const a = go(e.a);
  if (!a) return null;
  if (e.op === "/" || e.op === "^") {
    if (lettersIn(e.b).length) return null;
    const k = evaluate(e.b, {});
    if (e.op === "/") return new Map([...a].map(([p, c]) => [p, c / k]));
    if (!Number.isInteger(k) || k < 1 || k > 6) return null;
    return Array.from({ length: k - 1 }).reduce<Poly>((out) => times(out, a), a);
  }
  const b = go(e.b);
  if (!b) return null;
  if (e.op === "*") return times(a, b);
  const out = new Map(a);
  for (const [p, c] of b) out.set(p, (out.get(p) ?? 0) + (e.op === "-" ? -c : c));
  return out;
}
/** (a+h)² multiplied out: a² + 2ah + h² */
function opened(e: Expr): Expr {
  const letters = lettersIn(e);
  const p = polynomial(e, letters);
  if (!p) return tidy(e);
  const degree = (k: string) => k.split(",").reduce((s, x) => s + Number(x), 0);
  const terms = [...p]
    .filter(([, c]) => Math.abs(c) > 1e-12)
    .sort(([a], [b]) => degree(b) - degree(a) || (a < b ? 1 : -1))
    .map(([k, c]) => scaled(c, k.split(",").map((n, i) => bin("^", variable(letters[i]), num(Number(n)))).reduce((x, y) => bin("*", x, y))));
  return total(terms.length ? terms : [num(0)]);
}

/** All together: with x=y, y=x nothing is replaced twice. */
function filled(e: Expr, values: ReadonlyMap<string, Expr>): Expr {
  for (const k of values.keys()) e = substitute(e, k, variable(`#${k}`));
  for (const [k, v] of values) e = substitute(e, `#${k}`, v);
  return e;
}
/** The line after a substitution with everything multiplied out: 5x²+4x−9=0. From the second power on it's compared with zero. null: only numbers are left. */
export function opening({ sides, rel }: Read, values: ReadonlyMap<string, Value>): string | null {
  const own = new Map([...values].map(([k, v]) => [k, v.e]));
  const [a, b] = sides.map((s) => filled(s.e, own));
  if (!rel || !b || ![a, b].some((e) => lettersIn(e).length)) return null;
  const all = bin("-", a, b);
  const p = rel === "=" ? polynomial(all, lettersIn(all)) : null;
  const powers = [...(p ?? [])].filter(([, c]) => Math.abs(c) > 1e-12).map(([k]) => k.split(",").reduce((s, x) => s + Number(x), 0));
  if (Math.max(0, ...powers) < 2) return `${toNotebook(opened(a))}${rel}${rel.startsWith("\\") ? " " : ""}${toNotebook(opened(b))}`;
  const left = toNotebook(opened(all));
  return `${left.startsWith("-") ? toNotebook(opened(bin("-", b, a))) : left}=0`;
}

/** A side after the substitution: what it looks like before the calculation, and its value. */
function work(s: Side, values: ReadonlyMap<string, Expr>, shown: ReadonlyMap<string, Value>) {
  const e = filled(s.e, values);
  const plugged = put(s.tex, shown);
  if (lettersIn(e).length) {
    return { plugged, value: null, result: toNotebook([...values.values()].some(isSum) ? opened(e) : tidy(e)), about: false };
  }
  const y = evaluate(e, {});
  if (!Number.isFinite(y) || (Math.abs(y) > 1e15 && poles(e))) throw new Undefined(undefinedAt(e));
  if (Math.abs(y) > 1e15) throw new Error("המספר גדול מדי לחישוב מדויק");
  const found = valueAt(e, "#", { expr: num(0), value: 0 });
  const result = toNotebook(found.expr);
  return { plugged, value: y, result, about: Boolean(found.approx) || isLong(result) };
}

const bare = (s: string) => s.replace(/\\left|\\right|\s|\\,/g, "").replace(/\{(\w)\}/g, "$1");
const NOT: Record<string, string> = { "=": "\\ne ", "<": "\\not< ", ">": "\\not> ", "\\le": "\\not\\le ", "\\leq": "\\not\\le ", "\\ge": "\\not\\ge ", "\\geq": "\\not\\ge ", "\\ne": "=", "\\neq": "=" };

/** The line that goes under the equation: f(3)=3²−4·3+1=−2, or 3²−4=5 ✓ for an equation. */
export function substitution(latex: string, raw: string): string {
  const read = readFormula(latex);
  const values = readValues(raw, read.main);
  const absent = [...values.keys()].find((k) => !read.letters.includes(k));
  if (absent) throw new Error(`האות ${absent} לא מופיעה כאן. האותיות הן: ${read.letters.join(", ")}`);
  return substituted(read, new Map([...values].map(([k, e]) => [k, { tex: toNotebook(e), e }]))).line;
}

/** The same line for values that are already known, and whether the equation holds there. null: there are letters in it. `same`: when two sides are equal. */
export function substituted(read: Read, values: ReadonlyMap<string, Value>, same = close): { line: string; holds: boolean | null } {
  const shown = new Map(values);
  for (const [k, value] of values) {
    const greek = Object.entries(GREEK).find(([, g]) => g === k.split("_")[0]);
    if (greek) shown.set(greek[0] + k.slice(1), value);
  }
  const names = new Map([...values].map(([k, v]) => [k, v.e]));
  const open = (line: string) => ({ line, holds: null });
  const done = read.sides.map((s) => work(s, names, shown));
  /** 3²−4=5, and only 5 when there was nothing to calculate. */
  const chain = (w: (typeof done)[number]) => (bare(w.plugged) === bare(w.result) ? w.plugged : `${w.plugged}${w.about ? "\\approx " : "="}${w.result}`);
  if (!read.rel) return open(chain(done[0]));
  if (read.head) {
    const arg = /^[a-zA-Z]'*$/.test(read.head) ? null : read.head;
    const head = arg ? (/_/.test(arg) && !/\(/.test(arg) ? sequenceHead(arg, shown) : put(arg.replace(/^([^(]+)/, "$1"), shown)) : lettersIn(read.sides[0].e).length === 1 && names.size === 1 ? `${read.head}\\left(${[...shown.values()][0].tex}\\right)` : read.head;
    return open(`${head}=${chain(done[0])}`);
  }
  const [a, b] = done;
  if (a.value === null || b.value === null) return open(`${a.plugged}${read.rel} ${b.plugged}`);
  const [x, y] = [a.value, b.value];
  const equal = same(x, y);
  const holds = read.rel === "=" ? equal : /ne/.test(read.rel) ? !equal : read.rel === "<" ? x < y && !equal : read.rel === ">" ? x > y && !equal : /le/.test(read.rel) ? x < y || equal : x > y || equal;
  const rel = holds && read.rel === "=" && !close(x, y) ? "\\approx " : holds ? `${read.rel}${read.rel.startsWith("\\") ? " " : ""}` : NOT[read.rel];
  const mark = holds ? "\\ \\checkmark" : "";
  // a right side that is only a number closes the line
  if (bare(b.plugged) === bare(b.result)) return { holds, line: `${chain(a)}${bare(a.plugged) === bare(a.result) || !(read.rel === "=" && holds && bare(a.result) === bare(b.result)) ? `${rel}${b.result}` : ""}${mark}` };
  return { holds, line: `${chain(a)},\\quad ${chain(b)}\\quad\\Rightarrow\\quad ${a.result}${rel}${b.result}${mark}` };
}
/** a_n with n=3 is a_3, and a_{n+1} is a_4 */
function sequenceHead(head: string, shown: ReadonlyMap<string, Value>): string {
  const m = /^([a-zA-Z])_\{?([a-zA-Z])([+-]\d+)?\}?$/.exec(head)!;
  const value = shown.get(m[2]);
  if (!value) return head;
  const at = value.e.t === "num" ? String(value.e.v + Number(m[3] ?? 0)) : `${value.tex}${m[3] ?? ""}`;
  return `${m[1]}_{${at}}`;
}
export const canSubstitute = (latex: string): boolean => {
  try {
    return readFormula(latex).letters.length > 0;
  } catch {
    return false;
  }
};
