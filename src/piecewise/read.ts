import { limitOf } from "../analysis/asymptotic";
import { definedNear } from "../analysis/points";
import { hasVariable } from "../analysis/poly";
import { bin, evaluate, hasTrig, num, parseExpr, type Expr } from "../investigate/expr";
import { checkLimit, guessLimit } from "../investigate/numeric";
import { latexToGgb } from "../solve/latexToGgb";
import { at, NoWay, Notes, tex } from "../steps/common";
import { conditions, domainStep, edges } from "../steps/equation";
import { sortRoots, type Root } from "../steps/sets";
import { number, type Fun } from "../study/base";

/** A function with a rule for each part of the line. */
export interface Piecewise {
  v: string;
  name: string;
  /** f(x), or y */
  head: string;
  rules: { f: Expr; condition: string }[];
  /** The points where the rule changes, or where the domain ends. */
  seams: Root[];
  /** The rule on each interval between the seams, and at each seam. −1: not defined. */
  on: number[];
  at: number[];
  letters: string[];
}

type Bound = { x: Root; within: boolean } | null;
export interface Part { lo: Bound; hi: Bound; not: Root | null }

const lettersIn = (e: Expr): string[] => [...new Set(e.t === "var" ? [e.name] : e.t === "neg" ? lettersIn(e.a) : e.t === "bin" ? [...lettersIn(e.a), ...lettersIn(e.b)] : e.t === "call" ? e.args.flatMap(lettersIn) : [])];

/** f(x)=\begin{cases} … \end{cases}, and not a system of equations. */
export const looksPiecewise = (latex: string) => /^\s*(?:[a-zA-Z]\s*(?:\\left)?\(\s*[a-z]\s*(?:\\right)?\)|y)\s*=\s*(?:\\left\\\{)?\s*\\begin\{(?:cases|array)\}/.test(latex);

/** The rows of \begin{cases}, each with its two columns. */
export function rowsOf(latex: string): { head: string; rows: [string, string][] } {
  const m = /^([\s\S]*?)(?:\\left\\\{)?\\begin\{(cases|array)\}(?:\{[^}]*\})?([\s\S]*)\\end\{\2\}/.exec(latex.trim());
  if (!m) throw new NoWay("צריך פונקציה עם שורות: כלל ותחום בכל שורה");
  const rows = m[3].split(/\\\\(?:\[[^\]]*\])?/).map((r) => r.trim()).filter(Boolean).map((r): [string, string] => {
    // without &, the condition is after the comma
    const [f, ...rest] = r.includes("&") ? r.split("&") : r.split(/,|\\quad|\\text\{\s*,?\s*\}/);
    return [f.trim().replace(/[,;]$/, ""), rest.join(" ").trim()];
  });
  return { head: m[1].replace(/=\s*$/, "").trim(), rows };
}
export const joinRows = (head: string, rows: readonly (readonly [string, string])[]) => `${head}=\\begin{cases}${rows.map(([f, c]) => `${f}&${c}`).join("\\\\ ")}\\end{cases}`;

const plain = (s: string) => s.replace(/\\(?:left|right)\b/g, "").replace(/\\leqslant|\\leq|\\le(?![a-z])|<=/g, "≤").replace(/\\geqslant|\\geq|\\ge(?![a-z])|>=/g, "≥").replace(/\\neq|\\ne(?![a-z])|!=/g, "≠").replace(/\\lt(?![a-z])/g, "<").replace(/\\gt(?![a-z])/g, ">").replace(/\\text\{([^{}]*)\}/g, "$1").replace(/\\[,;: ]|\\q?quad/g, " ").trim();

/** A condition of an equation on the board, the way it is typed: 0≤x<π/2. */
export const typed = (raw: string) => plain(raw).replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, a: string, b: string) => `${/[+-]/.test(a) ? `(${a})` : a}/${/[+\-\\]/.test(b) ? `(${b})` : b}`).replace(/\\pi\s*/g, "π").replace(/\\infty/g, "∞").replace(/\\sqrt\{([^{}]*)\}/g, "sqrt($1)").replace(/\\ln/g, "ln").replace(/\s+/g, " ").replace(/ ?([<>≤≥≠=]) ?/g, "$1").trim();

export function readCondition(raw: string, v: string): Part | "rest" {
  const s = plain(raw).replace(/^(?:אם|כאשר|עבור|if|for)\s*/, "");
  if (/אחרת|otherwise|else/.test(s)) return "rest";
  const parts = s.split(/([<>≤≥≠=])/).map((x) => x.trim());
  const isV = (x: string) => x === v;
  const bound = (x: string): Root | null => (/^[+-]?\s*\\?infty$|^[+-]?∞$/.test(x) ? null : number(x, `הקצה "${x}" בתחום`));
  const wrong = () => new NoWay(`לא הצלחתי לקרוא את התחום "${raw}". כותבים למשל ${v}<1, או 1≤${v}<3, או ${v}≠0`);
  if (parts.some((x) => !x)) throw wrong();
  if (parts.length === 3) {
    const [a, sign, b] = parts;
    if (!isV(a) && !isV(b)) throw wrong();
    const x = bound(isV(a) ? b : a);
    if (sign === "=" || sign === "≠") {
      if (!x) throw wrong();
      return sign === "=" ? { lo: { x, within: true }, hi: { x, within: true }, not: null } : { lo: null, hi: null, not: x };
    }
    const edge: Bound = x && { x, within: sign === "≤" || sign === "≥" };
    const above = (sign === ">" || sign === "≥") === isV(a);
    return above ? { lo: edge, hi: null, not: null } : { lo: null, hi: edge, not: null };
  }
  if (parts.length === 5 && isV(parts[2])) {
    const [a, s1, , s2, b] = parts;
    const up = /[<≤]/.test(s1) && /[<≤]/.test(s2);
    if (!up && !(/[>≥]/.test(s1) && /[>≥]/.test(s2))) throw wrong();
    const ends = [[a, s1], [b, s2]].map(([x, sign]): Bound => { const r = bound(x); return r && { x: r, within: /[≤≥]/.test(sign) }; });
    const [lo, hi] = up ? ends : [ends[1], ends[0]];
    if (lo && hi && (lo.x.value > hi.x.value || (lo.x.value === hi.x.value && !(lo.within && hi.within)))) throw new NoWay(`התחום "${raw}" ריק`);
    return { lo, hi, not: null };
  }
  throw wrong();
}
export const inside = (p: Part, x: number) => {
  const same = (r: Root) => Math.abs(r.value - x) < 1e-9 * (1 + Math.abs(x));
  if (p.not) return !same(p.not);
  return (!p.lo || x > p.lo.x.value || same(p.lo.x)) && (!p.lo || p.lo.within || !same(p.lo.x)) && (!p.hi || x < p.hi.x.value || same(p.hi.x)) && (!p.hi || p.hi.within || !same(p.hi.x));
};

/** Reads f(x) = \begin{cases} … \end{cases}. */
export function readPiecewise(latex: string): Piecewise {
  const { head, rows } = rowsOf(latex);
  const h = /^([a-zA-Z])\s*(?:\\left)?\(\s*([a-z])\s*(?:\\right)?\)$/.exec(head);
  const [name, v] = h ? [h[1], h[2]] : ["y", "x"];
  if (!h && head && head !== "y") throw new NoWay("הפונקציה צריכה להתחיל ב-f(x)= או ב-y=");
  if (rows.length < 2) throw new NoWay("צריך לפחות שתי שורות. לפונקציה אחת יש את הכלי \"חקירת פונקציה\"");
  if (rows.length > 5) throw new NoWay("הכלי עובד עם עד חמש שורות");
  const parts: (Part | "rest")[] = [];
  const rules = rows.map(([f, c], i) => {
    if (!f) throw new NoWay(`בשורה ${i + 1} חסרה הפונקציה`);
    if (!c) throw new NoWay(`בשורה ${i + 1} חסר התחום, למשל ${v}<1`);
    let e: Expr;
    try { e = parseExpr(latexToGgb(f).ggb); } catch { throw new NoWay(`לא הצלחתי לקרוא את הפונקציה בשורה ${i + 1}`); }
    parts.push(readCondition(c, v));
    return { f: e, condition: "" };
  });
  if (parts.filter((p) => p === "rest").length > 1) throw new NoWay("\"אחרת\" יכול להופיע רק בשורה אחת");
  const all = sortRoots(parts.flatMap((p) => (p === "rest" ? [] : [p.lo?.x, p.hi?.x, p.not].filter((x): x is Root => !!x))));
  const rest = parts.indexOf("rest");
  const owner = (x: number, where: string) => {
    const own = parts.flatMap((p, i) => (p !== "rest" && inside(p, x) ? [i] : []));
    if (own.length > 1) throw new NoWay(`${where} שייך גם לשורה ${own[0] + 1} וגם לשורה ${own[1] + 1}. בכל נקודה צריך להיות כלל אחד`);
    return own[0] ?? rest;
  };
  const mids = all.length ? [all[0].value - 1, ...all.slice(1).map((x, i) => (x.value + all[i].value) / 2), all[all.length - 1].value + 1] : [0];
  const on = mids.map((x) => owner(x, `התחום שסביב ${v}=${Number(x.toFixed(2))}`));
  const points = all.map((x) => owner(x.value, `${v}=${tex(x.expr)}`));
  // a point where nothing changes isn't a seam
  const keep = all.map((_, i) => !(on[i] === on[i + 1] && on[i] === points[i]));
  const m: Piecewise = {
    v, name, head: name === "y" ? "y" : `${name}(${v})`, rules,
    seams: all.filter((_, i) => keep[i]), at: points.filter((_, i) => keep[i]), on: [on[0], ...on.slice(1).filter((_, i) => keep[i])],
    letters: [...new Set(rules.flatMap((x) => lettersIn(x.f)))].filter((l) => l !== v).sort(),
  };
  const lost = rules.findIndex((_, i) => !m.on.includes(i) && !m.at.includes(i));
  if (lost >= 0) throw new NoWay(`לשורה ${lost + 1} לא נשאר תחום`);
  if (m.letters.length > 4) throw new NoWay("הכלי עובד עם עד ארבע אותיות");
  rules.forEach((x, i) => { x.condition = conditionTex(m, i); });
  return m;
}

/** Where rule i holds, written from the seams. */
export function conditionTex(m: Piecewise, i: number): string {
  const { v, seams } = m;
  const out: string[] = [];
  const T = (k: number) => tex(seams[k].expr);
  const holes = seams.flatMap((_, k) => (m.on[k] === i && m.on[k + 1] === i && m.at[k] !== i ? [k] : []));
  if (m.on.every((x) => x === i) && holes.length) return holes.map((k) => `${v}\\ne ${T(k)}`).join(",\\ ");
  for (let k = 0; k <= seams.length; k++) {
    if (m.on[k] !== i) {
      if (k < seams.length && m.at[k] === i && m.on[k + 1] !== i) out.push(`${v}=${T(k)}`);
      continue;
    }
    let last = k;
    while (last < seams.length && m.at[last] === i && m.on[last + 1] === i) last++;
    const [lo, hi] = [k > 0 ? { t: T(k - 1), within: m.at[k - 1] === i } : null, last < seams.length ? { t: T(last), within: m.at[last] === i } : null];
    out.push(lo && hi ? `${lo.t}${lo.within ? "\\le " : "<"}${v}${hi.within ? "\\le " : "<"}${hi.t}` : lo ? `${v}${lo.within ? "\\ge " : ">"}${lo.t}` : hi ? `${v}${hi.within ? "\\le " : "<"}${hi.t}` : `${v}\\in\\mathbb{R}`);
    k = last;
  }
  return out.join("\\ \\lor\\ ");
}

export const write = (m: Piecewise, fs: readonly Expr[] = m.rules.map((x) => x.f), head = m.head) => `${head}=\\begin{cases}${m.rules.map((x, i) => `${tex(fs[i])} & ${x.condition}`).join("\\\\ ")}\\end{cases}`;

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * (1 + Math.abs(b));
export const seamAt = (m: Piecewise, x: number) => m.seams.findIndex((s) => near(x, s.value));
/** The rule at x, or −1. */
export function ruleAt(m: Piecewise, x: number): number {
  const k = seamAt(m, x);
  return k >= 0 ? m.at[k] : m.on[m.seams.filter((s) => s.value < x).length];
}
/** f(x), by the rule that holds there. */
export const ownValueAt = (m: Piecewise, x: number, fs: readonly Expr[] = m.rules.map((r) => r.f)) => { const i = ruleAt(m, x); return i < 0 ? NaN : at(fs[i], m.v, x); };
/** The rule just beside a point. */
export const ruleBeside = (m: Piecewise, x: number, side: 1 | -1) => { const k = seamAt(m, x); return k >= 0 ? m.on[side < 0 ? k : k + 1] : ruleAt(m, x); };

/** The limit from one side, by calculation only. null: not known. */
export function sideLimit(f: Expr, v: string, c: number, side: 1 | -1): number | "none" | null {
  if (Number.isFinite(c) && !definedNear(f, v, c, side)) return null;
  const own = Number.isFinite(c) ? at(f, v, c) : NaN;
  const value = (x: number) => at(f, v, x);
  if (Number.isFinite(own) && checkLimit(value, c, side, own)) return own;
  try {
    const n = limitOf(f, v, { at: c, side });
    if (n !== null) return typeof n === "number" && Math.abs(n) < 1e-13 ? 0 : n;
  } catch { /* the numbers decide */ }
  return guessLimit(value, c, side);
}

/** One rule as a function of its own, for the solvers of study/. */
export function ruleFun(m: Piecewise, i: number, f: Expr = m.rules[i].f): Fun {
  const holds = domainStep(f, m.v, new Notes()).holds;
  const defined = (x: number) => ruleAt(m, x) === i && holds(x);
  const wave = hasTrig(f);
  let range: Fun["range"] = null;
  if (wave) {
    const own = m.on.flatMap((r, k) => (r === i ? [k] : []));
    if (own.includes(0) || own.includes(m.seams.length)) throw new NoWay(`הכלל $${tex(f)}$ טריגונומטרי, ובתחום אינסופי יש לו אינסוף נקודות כאלה. צריך תחום סופי, למשל $-2\\pi\\le ${m.v}<0$`);
    if (own.length) range = { lo: m.seams[own[0] - 1], hi: m.seams[own[own.length - 1]], closed: true };
  }
  return { f, v: m.v, name: m.name, head: m.head, trig: wave, range, defined, cuts: [], value: (x) => at(f, m.v, x) };
}

/** Points inside the part of a rule where its own expression isn't defined, such as 1/(x − 2). */
export function holesOf(m: Piecewise, i: number, f: Expr = m.rules[i].f): Root[] {
  return (edges(conditions(f), m.v) ?? []).filter((c) => seamAt(m, c.value) < 0 && ruleAt(m, c.value) === i);
}
/** Just the question. */
export const given = (m: Piecewise) => `נתונה הפונקציה $${write(m)}$.`;
export const isNumber = (e: Expr) => !hasVariable(e) && Number.isFinite(evaluate(e, {}));
export const quotient = (f: Expr, value: Expr, v: string, c: Root): Expr => {
  const zero = (e: Expr) => !hasVariable(e) && Math.abs(evaluate(e, {})) < 1e-12;
  const minus = (a: Expr, b: Expr): Expr => (zero(b) ? a : isNumber(b) && evaluate(b, {}) < 0 ? bin("+", a, b.t === "neg" ? b.a : num(-evaluate(b, {}))) : bin("-", a, b));
  return bin("/", minus(f, value), minus({ t: "var", name: v }, c.expr));
};
