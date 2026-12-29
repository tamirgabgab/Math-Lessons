import { lettersIn, readTyped } from "../calc/read";
import { bin, evaluate, num, parseExpr, substitute, variable, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { NoWay } from "../steps/common";

/** Reading an equation as its sides, and what was typed as an operation on all of them. */

const r = String.raw;

/** A side: e, or e ± pm after a square root was taken. */
export interface Side { e: Expr; pm: Expr | null }
export interface Relation { sides: Side[]; rels: Rel[] }
export type Rel = "=" | "<" | ">" | "\\le " | "\\ge " | "\\ne ";

const RELS: Record<string, Rel> = { "=": "=", "<": "<", ">": ">", "\\lt": "<", "\\gt": ">", "\\le": "\\le ", "\\leq": "\\le ", "\\ge": "\\ge ", "\\geq": "\\ge ", "\\ne": "\\ne ", "\\neq": "\\ne " };
/** Letters that nobody writes in an equation here. They stand for y′, dx and f(x), which are read as one thing. */
const SPARE = [..."ΞΨΥΗΚΝΤΖΧΟ"];
const NOT_HERE = "כאן אפשר לעבוד על משוואה או על אי־שוויון";

/** A letter for each name, always the same one. */
const spareLetters = (names: Map<string, string>) => (name: string) => {
  const letter = [...names].find(([, n]) => n === name)?.[0] ?? SPARE[names.size];
  if (!letter) throw new NoWay("יש כאן יותר מדי נגזרות ופונקציות");
  names.set(letter, name);
  return letter;
};

/** dT where a differential stands: at the end of a term. */
const DIFFERENTIAL = /(?<=^|[{=+\-]|\\,)\s*d\s*([a-zA-Z])(?=\s*(?:$|[}=+\-,]))/g;
/** What only the whole equation says: which letters are functions, so that kN(t) isn't a product, and whether there are two differentials. */
interface Context { functions: Set<string>; wide: boolean }
const contextOf = (equation: string): Context => ({
  functions: new Set([...equation.matchAll(/([a-zA-Z])\s*(?:'|\^\{?\s*\\prime)|frac\{\s*d\s*([a-zA-Z])\s*\}|(?<![\\a-zA-Z\d)}])([a-zA-Z])\s*(?:\\left)?\(\s*[xt]\s*(?:\\right)?\)/g)].map((m) => m[1] ?? m[2] ?? m[3])),
  wide: new Set([...equation.matchAll(DIFFERENTIAL)].map((m) => m[1])).size > 1,
});
/** y′, dy/dx, dx and f(x) are one letter each, and their name is how they're written. */
function atomize(latex: string, context: Context): { text: string; names: Map<string, string> } {
  const names = new Map<string, string>();
  const letter = spareLetters(names);
  const put = (name: string) => `{${letter(name)}}`;
  const text = latex
    .replace(/\\[dt]?frac\{\s*(?:\\,)?d\s*([a-zA-Z])\s*\}\{\s*(?:\\,)?d\s*([a-zA-Z])\s*\}/g, (_, y, x) => put(r`\frac{d${y}}{d${x}}`))
    .replace(/([a-zA-Z])\s*(?:\^\{?((?:\s*\\prime)+)\s*\}?|('+))\s*((?:\\left)?\(\s*[a-zA-Z]\s*(?:\\right)?\))?/g, (_, f, p, q, arg) => put(`${f}${"'".repeat(q ? q.length : p.match(/prime/g)!.length)}${arg ? `(${/[a-zA-Z](?=\s*(?:\\right)?\))/.exec(arg)![0]})` : ""}`))
    .replace(/(?<![\\a-zA-Z])([fgh])\s*(?:\\left)?\(\s*([a-zA-Z])\s*(?:\\right)?\)/g, (_, f, x) => put(`${f}(${x})`))
    // v(t), v(0) and 2v(0), but not 2x(3) and not x(x)
    .replace(/(?<!\\[a-zA-Z]*)(?![ei]\b)([a-zA-Z])\s*(?:\\left)?\(\s*([xt]|-?\d+(?:\.\d+)?|\\pi|\\frac\{[^{}]*\}\{[^{}]*\}|[a-z]_\{?0\}?)\s*(?:\\right)?\)/g, (all, f, x, at: number, whole: string) => (f === x || (/[a-zA-Z\d)}]/.test(whole[at - 1] ?? "") && !context.functions.has(f) && x !== "0") ? all : put(`${f}${x.includes("frac") ? `\\left(${x}\\right)` : `(${x})`}`)))
    .replace(/(?<![\\a-zA-Z])d\s*([xytuvrsz])(?![a-zA-Z])/g, (_, x) => put(`d${x}`));
  // dT and dN only beside another one: m = dV isn't a differential
  return { text: context.wide ? text.replace(DIFFERENTIAL, (_, x) => put(`d${x}`)) : text, names };
}
const named = (e: Expr, names: ReadonlyMap<string, string>): Expr => [...names].reduce((x, [letter, name]) => substitute(x, letter, variable(name)), e);

/** The relation signs that aren't inside a group, and what stands between them. */
function split(latex: string): { parts: string[]; rels: string[] } {
  const parts: string[] = [];
  const rels: string[] = [];
  let depth = 0;
  let from = 0;
  const re = /\\(?:leq|geq|neq|le|ge|ne|lt|gt)(?![a-zA-Z])|\\[a-zA-Z]+|\\.|[{}()=<>]/g;
  for (let m = re.exec(latex); m; m = re.exec(latex)) {
    if (/^[{(]$/.test(m[0])) depth++;
    else if (/^[})]$/.test(m[0])) depth--;
    else if (depth === 0 && m[0] in RELS) {
      parts.push(latex.slice(from, m.index));
      rels.push(m[0]);
      from = m.index + m[0].length;
    }
  }
  return { parts: [...parts, latex.slice(from)].map((s) => s.trim()), rels };
}

export function readSide(tex: string, context = contextOf(tex)): Side {
  const { text, names } = atomize(tex, context);
  const letter = "Λ";
  const both = /\\pm/.test(text);
  let e: Expr;
  try {
    e = parseExpr(latexToGgb(text.replace(/\\pm\s*(?=\d)/g, `+${letter}\\cdot `).replace(/\\pm(?![a-zA-Z])/g, `+${letter}`)).ggb);
  } catch {
    throw new NoWay(NOT_HERE);
  }
  if (lettersIn(e).some((x) => /^(?:x|y)?_?\{?\w,/.test(x)) || !tex) throw new NoWay(NOT_HERE);
  if (!both) return { e: named(e, names), pm: null };
  const out = splitSign(e, letter);
  if (!out) throw new NoWay("אחרי ± אפשר להמשיך רק בחיבור, חיסור, כפל וחילוק");
  return { e: named(out.e, names), pm: named(out.pm!, names) };
}
/** a ± b, from an expression where the sign is a letter. */
function splitSign(e: Expr, s: string): Side | null {
  const holds = (x: Expr) => lettersIn(x).includes(s);
  if (!holds(e)) return { e, pm: null };
  if (e.t === "var") return { e: num(0), pm: num(1) };
  if (e.t === "neg") {
    const a = splitSign(e.a, s);
    return a && { e: bin("*", num(-1), a.e), pm: a.pm };
  }
  if (e.t !== "bin" || e.op === "^") return null;
  const [a, b] = [splitSign(e.a, s), splitSign(e.b, s)];
  if (!a || !b) return null;
  if (e.op === "+" || e.op === "-") return a.pm && b.pm ? null : { e: bin(e.op, a.e, b.e), pm: a.pm ?? b.pm };
  if (b.pm && (a.pm || e.op === "/")) return null;
  return a.pm ? { e: bin(e.op, a.e, b.e), pm: bin(e.op, a.pm, b.e) } : { e: bin(e.op, a.e, b.e), pm: bin(e.op, a.e, b.pm!) };
}

/** What isn't one expression, or isn't read here. */
export const BEYOND = /\\(?:int|iint|oint|sum|prod|lim|begin|vec|overline|text|lor|vee|cup|Rightarrow|Leftrightarrow|mp|infty|ldots|dots)(?![a-zA-Z])|,/;

/** An equation or an inequality, also a double one. What was added after it, such as x ≠ 0 or a > 0, isn't read again. */
export function readRelation(latex: string): Relation {
  const source = latex
    .trim()
    .replace(/^\s*(?:\\(?:Rightarrow|Leftrightarrow|Longrightarrow|iff|implies)(?![a-zA-Z])|\\[,;: ])\s*/, "")
    .replace(/,[^,=]*(?:\\neq?(?![a-zA-Z])|[<>])[^=]*$/, "")
    // C₁ = 2C, after y was isolated
    .replace(/,(?:\\[ ,;:]|\s)*C_\{?\d\}?\s*=[^=,]*$/, "")
    .replace(/[.,;]\s*$/, "")
    .replace(/\\(?:displaystyle|limits)(?![a-zA-Z])/g, "");
  if (BEYOND.test(source.replace(/\\,/g, " "))) throw new NoWay(NOT_HERE);
  const { parts, rels } = split(source);
  if (!rels.length || parts.some((p) => !p)) throw new NoWay(NOT_HERE);
  const context = contextOf(source);
  return { sides: parts.map((p) => readSide(p, context)), rels: rels.map((x) => RELS[x]) };
}

// ---------- what was typed ----------

export type Operation =
  | { kind: "add" | "times" | "over"; by: Expr }
  | { kind: "power" | "root"; n: number }
  | { kind: "ln" | "exp"; base: number | "e" }
  | { kind: "derive"; v: string | null }
  /** `from` and `to`: the ends of the variable. `value`: of the function at `from`. */
  | { kind: "integrate"; v: string | null; from?: Expr; to?: Expr; value?: Expr; /** The function of the value. */ of?: string }
  | { kind: "separate" }
  | { kind: "isolate"; /** null: the function that is there. */ v: string | null }
  /** An expression where the letter `#2` is equation number 2, and `#` the selected one. */
  | { kind: "combine"; e: Expr; ids: number[] };
export interface Typed { op: Operation; /** a > 0, typed after a comma. */ sign: { of: Expr; positive: boolean } | null }

const HOW = "כותבים את הפעולה ואחריה את הביטוי, למשל +3, -2x, ·4 או :2";
const WORDS = new Set(["sin", "cos", "tan", "cot", "asin", "acos", "atan", "arcsin", "arccos", "arctan", "ln", "lg", "log", "sqrt", "cbrt", "abs", "exp", "pi", "nCr", "sinh", "cosh", "tanh"]);

/** ax is a times x, and dx is one thing. */
export function readValue(raw: string, how = HOW): Expr {
  const s = raw.trim();
  if (!s) throw new NoWay(how);
  if (/=|<|>/.test(s)) throw new NoWay("כותבים רק את הפעולה, בלי סימן שוויון");
  const names = new Map<string, string>();
  const put = spareLetters(names);
  const text = s
    .replace(/(?<![a-zA-Z])d([xytuvrsz])(?![a-zA-Z])/g, (_, x) => put(`d${x}`))
    .replace(/([a-zA-Z])('+)(\([a-zA-Z]\))?/g, (_, y, p, arg) => put(`${y}${p}${arg ?? ""}`))
    .replace(/(?<![a-zA-Z\d)])([a-zA-Z])\((-?\d+|[xt])\)|([a-zA-Z])\(0\)/g, (all, f, x, g) => (f && f === x ? all : put(g ? `${g}(0)` : `${f}(${x})`)))
    .replace(/[a-zA-Z]{2,}/g, (w) => {
      const word = [...WORDS].filter((x) => w.endsWith(x) || w.startsWith(x)).sort((a, b) => b.length - a.length)[0];
      if (!word) return [...w].join("*");
      const [before, after] = w.startsWith(word) ? ["", w.slice(word.length)] : [w.slice(0, -word.length), ""];
      return `${[...before].map((c) => `${c}*`).join("")}${word}${after ? (word === "pi" ? `*${[...after].join("*")}` : `(${[...after].join("*")})`) : ""}`;
    })
    .replace(/([a-zA-Z\d)])\s+(?=[a-zA-Z\d(])/g, "$1*")
    .replace(/(?<![a-zA-Z])([a-zA-Z])\(/g, "$1*(")
    .replace(new RegExp(`([a-zA-Z\\d)${SPARE.join("")}])\\s*(?=[${SPARE.join("")}])`, "g"), "$1*")
    .replace(new RegExp(`([${SPARE.join("")}])\\s*(?=[a-zA-Z\\d(])`, "g"), "$1*");
  try {
    return named(readTyped(text, "any"), names);
  } catch {
    throw new NoWay(`לא הצלחתי לקרוא את "${s}". ${how}`);
  }
}

const SQUARES: Record<string, number> = { "²": 2, "³": 3, "⁴": 4 };

/** ∫, ∫dt, ∫_0^t dt, and after a comma v(0) = 5. null: it's another operation. */
function readIntegral(s: string, tail: string): Extract<Operation, { kind: "integrate" }> | null {
  const sign = /^(?:∫|int|אינטגרל)\s*/.exec(s)?.[0];
  if (sign === undefined) return null;
  const END = r`(\{[^{}]*\}|\([^()]*\)|[^\s^{}()]+?)`;
  const m = new RegExp(r`^(?:(?:_\s*${END}\s*\^\s*|מ-?\s*${END}\s+עד\s+)${END})?\s*(?:d\s*([a-zA-Z]))?$`).exec(s.slice(sign.length));
  if (!m) throw new NoWay("כותבים ∫, ‏∫dt או עם גבולות: ∫_0^t dt");
  const end = (x: string) => {
    if (/∞|inf/.test(x)) throw new NoWay("כאן הגבולות הם מספרים או אותיות, לא אינסוף");
    return readValue(x.replace(/^\{(.*)\}$/, "$1"), "הגבולות הם מספרים או אותיות, למשל ∫_0^t dt");
  };
  const out: Extract<Operation, { kind: "integrate" }> = { kind: "integrate", v: m[4] ?? null };
  if (m[3]) [out.from, out.to] = [end(m[1] ?? m[2]), end(m[3])];
  if (!tail) return out;
  const start = /^([a-zA-Z])\s*\(([^()]+)\)\s*=\s*(.+)$/.exec(tail);
  if (!start) throw new NoWay("אחרי פסיק אפשר לכתוב תנאי התחלה, למשל ∫_0^t, v(0)=5");
  const at = end(start[2]);
  const gap = out.from && bin("-", at, out.from);
  if (gap && Math.abs(evaluate(gap, Object.fromEntries(lettersIn(gap).map((n, i) => [n, 1.37 + i])))) > 1e-9) throw new NoWay("תנאי ההתחלה צריך להיות בגבול התחתון של האינטגרל");
  return { ...out, from: at, value: end(start[3]), of: start[1] };
}

/** Reads the line. `numbers`: the numbers of the equations in the lesson, so that (2) in it is an equation. */
export function readOperation(raw: string, numbers: readonly number[] = []): Typed {
  const [first, ...tail] = raw.replace(/[−–]/g, "-").split(/[,;](?![^()]*\))/);
  const s = first.trim().replace(/^\(\s*\)\s*(?=[\^²³⁴'])/, "").replace(/\\cdot/g, "·");
  if (!s) throw new NoWay(HOW);
  let sign: Typed["sign"] = null;
  const integral = readIntegral(s, tail.join(",").trim());
  if (integral) return { op: integral, sign };
  if (tail.length) {
    const m = /^(.+?)\s*([<>])\s*0$/.exec(tail.join(",").trim());
    if (!m) throw new NoWay("אחרי פסיק אפשר לכתוב תנאי, למשל :a, a>0");
    sign = { of: readValue(m[1]), positive: m[2] === ">" };
  }
  const done = (op: Operation): Typed => ({ op, sign });

  const equations = [...s.matchAll(/\(\s*(\d+)\s*\)/g)].map((m) => Number(m[1]));
  if (equations.length && equations.every((n) => numbers.includes(n))) return done(combination(s, equations));
  const lost = equations.find((n) => !numbers.includes(n));
  if (lost !== undefined && (/^\d*\s*[·*]?\s*\(\s*\d+\s*\)/.test(s) || (numbers.length && equations.some((n) => numbers.includes(n))))) throw new NoWay(`אין בשיעור משוואה מספר (${lost}). מספרים משוואה בכפתור "מספר"`);

  let m = /^(?:\^\s*(?:\{|\()?\s*(\d+)\s*(?:\}|\))?|([²³⁴]))$/.exec(s);
  if (m) return done({ kind: "power", n: m[1] ? Number(m[1]) : SQUARES[m[2]] });
  if ((m = /^\^\s*[({]?\s*1\s*\/\s*(\d+)\s*[)}]?$/.exec(s))) return done({ kind: "root", n: Number(m[1]) });
  if (/^(?:√|sqrt|שורש)\s*(?:\(\s*\))?$/.test(s)) return done({ kind: "root", n: 2 });
  if (/^(?:∛|cbrt|3√|³√)\s*(?:\(\s*\))?$/.test(s)) return done({ kind: "root", n: 3 });
  if (/^ln\s*(?:\(\s*\))?$/i.test(s)) return done({ kind: "ln", base: "e" });
  if ((m = /^(?:lg|log)\s*_?\s*\{?(\d*)\}?\s*(?:\(\s*\))?$/i.exec(s))) return done({ kind: "ln", base: m[1] ? Number(m[1]) : 10 });
  if ((m = /^(e|\d+(?:\.\d+)?)\s*\^\s*(?:\(\s*\))?$/.exec(s))) return done({ kind: "exp", base: m[1] === "e" ? "e" : Number(m[1]) });
  if ((m = /^(?:d\s*\/\s*d\s*([a-zA-Z])|'|′|גזירה|נגזרת)$/.exec(s))) return done({ kind: "derive", v: m[1] ?? null });
  if (/^(?:dy\s*\|\s*dx|הפרדה|הפרדת משתנים)$/.test(s)) return done({ kind: "separate" });
  if ((m = /^(?:([a-zA-Z])\s*=|בידוד)$/.exec(s))) return done({ kind: "isolate", v: m[1] ?? null });

  if (/^\+\s*./.test(s)) return done({ kind: "add", by: readValue(s.slice(1)) });
  if (/^-\s*./.test(s)) return done({ kind: "add", by: readValue(s) });
  if ((m = /^[·*×∙•]\s*(.+)$/.exec(s))) return done({ kind: "times", by: readValue(m[1]) });
  if ((m = /^[:/÷]\s*(.+)$/.exec(s))) return done({ kind: "over", by: readValue(m[1]) });
  throw new NoWay(HOW);
}

/** (1)-2(2), 3(1)+(2), (2):(1). With an operation in front the selected equation comes first: -2(2). */
function combination(s: string, ids: number[]): Operation {
  const letters = [..."ΞΨΥΗΚ"];
  const uses = new Map<number, string>();
  for (const n of ids) if (!uses.has(n)) uses.set(n, letters[uses.size] ?? "Κ");
  const text = s.replace(/\(\s*(\d+)\s*\)/g, (_, n) => ` ${uses.get(Number(n))} `);
  const whole = /^[+\-·*×:/÷]/.test(text) ? `Λ ${text}` : text;
  let e: Expr;
  try {
    e = readTyped(whole.replace(/([\d)a-zα-ωΞΨΥΗΚΛ])\s*(?=[ΞΨΥΗΚΛ])/g, "$1*").replace(/([ΞΨΥΗΚΛ])\s*(?=[\da-z(])/g, "$1*"), "any");
  } catch {
    throw new NoWay("כותבים למשל (1)-2·(2), ‏(1)+(2) או (2):(1)");
  }
  for (const [n, letter] of uses) e = substitute(e, letter, variable(`#${n}`));
  return { kind: "combine", e: substitute(e, "Λ", variable("#")), ids: [...uses.keys()] };
}
