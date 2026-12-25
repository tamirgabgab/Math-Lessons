import { limitOf } from "../analysis/asymptotic";
import { exact } from "../analysis/exact";
import { clean } from "../analysis/improper";
import { collect } from "../analysis/factors";
import { integrate } from "../analysis/integrate";
import { constant, hasVariable, scaled, total } from "../analysis/poly";
import { suspects } from "../analysis/points";
import { quad } from "../analysis/quadrature";
import { inverses, simplify } from "../analysis/simplify";
import type { Answer } from "../draw/answers";
import { bin, call, derive, evaluate, num, substitute, toNotebook, variable, type Env, type Expr } from "../investigate/expr";
import { findRoots, samplePoints } from "../investigate/numeric";

/** The density of a function of X, step by step through the CDF. */
export interface Density {
  f: Expr;
  /** Letters without a value (λ), taken to be positive. */
  parameters: string[];
  a: number;
  b: number;
}
export interface TransformResult {
  answers: Answer[];
  /** The density of Y, one formula for each part of the range. null when it wasn't found or didn't pass the check. */
  parts: { from: number; to: number; f: Expr }[] | null;
}

const tex = toNotebook;
const line = (n: number) => (Number.isFinite(n) ? exact(n).latex : `${n < 0 ? "-" : ""}\\infty`);
/** Two different values for every letter; the answer may not depend on the choice. */
const trial = (parameters: string[], k: number): Env => Object.fromEntries(parameters.map((p, i) => [p, 1.3 + 0.7 * i + 0.4 * k]));
const range = (v: string, a: number, b: number) => (a === -Infinity && b === Infinity ? `-\\infty<${v}<\\infty` : a === -Infinity ? `${v}<${line(b)}` : b === Infinity ? `${v}>${line(a)}` : `${line(a)}<${v}<${line(b)}`);
const near = (x: number, y: number) => x === y || Math.abs(x - y) < 1e-8 * (1 + Math.abs(x));

/** Checks the density itself. The message suggests the constant that would fix it. */
export function checkDensity({ f, parameters, a, b }: Density): void {
  if (!(a < b)) throw new Error("התחום של X צריך להתחיל לפני שהוא נגמר");
  const env = trial(parameters, 0);
  const at = (x: number) => evaluate(f, { ...env, x });
  const [lo, hi] = [Number.isFinite(a) ? a : -8, Number.isFinite(b) ? b : 8];
  if (Array.from({ length: 50 }, (_, i) => at(lo + ((hi - lo) * (i + 0.5)) / 50)).some((y) => !(y >= 0))) throw new Error("הצפיפות צריכה להיות מוגדרת ולא שלילית בכל התחום של X");
  const area = clean(quad(at, a, b));
  if (Math.abs(area - 1) > 1e-6) {
    const fix = Number.isFinite(area) && area > 0 && !parameters.length ? `. כדי שיצא 1 צריך לכפול ב-${exact(1 / area).exact ? evaluateText(1 / area) : (1 / area).toFixed(4)}` : "";
    throw new Error(`השטח מתחת לצפיפות הוא ${Number.isFinite(area) ? evaluateText(area) : "אינסופי"} ולא 1${fix}`);
  }
}
/** A number for a plain-text message: 1/3, 0.25. */
export const evaluateText = (v: number) => {
  const m = /^(-?)\\frac\{(\d+)\}\{(\d+)\}$/.exec(exact(v).latex);
  return m ? `${m[1]}${m[2]}/${m[3]}` : String(Number(v.toFixed(4)));
};

interface Branch {
  /** x between these two, where g is monotone. */
  x0: number;
  x1: number;
  up: boolean;
  /** The values of g there. */
  lo: number;
  hi: number;
  h: Expr;
}

export function transform(d: Density, g: Expr): TransformResult {
  checkDensity(d);
  const { f, parameters, a, b } = d;
  if (!hasVariable(g)) throw new Error("‏g(X) צריכה להיות תלויה ב-X");
  const [e0, e1] = [trial(parameters, 0), trial(parameters, 1)];
  const y = variable("y");

  const find = (env: Env): Branch[] => {
    const plain = parameters.reduce((s, p) => substitute(s, p, num(env[p])), g);
    const dg = derive(plain, "x");
    const G = (x: number) => evaluate(plain, { x });
    const xs = samplePoints(a, b);
    const breaks = [...suspects(plain, "x", a, b), ...findRoots((x) => evaluate(dg, { x }), (x) => evaluate(derive(dg, "x"), { x }), xs)].filter((x) => x > a && x < b).map((x) => (Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : x));
    const cuts = [a, ...[...new Set(breaks)].sort((p, q) => p - q).filter((x, i, all) => i === 0 || x - all[i - 1] > 1e-7), b];
    if (cuts.length > 12) throw new Error("לפונקציה יש יותר מדי קטעי מונוטוניות בתחום הזה");
    const edge = (x: number, side: 1 | -1) => {
      const l = limitOf(plain, "x", { at: x, side });
      const v = typeof l === "number" ? l : G(x);
      if (Number.isNaN(v)) throw new Error("הפונקציה לא מוגדרת בכל התחום של X");
      return Number.isFinite(v) ? clean(v) + 0 : v;
    };
    return cuts.slice(1).map((x1, i) => {
      const x0 = cuts[i];
      const [p, q] = [edge(x0, 1), edge(x1, -1)];
      if (p === q) throw new Error("הפונקציה קבועה בחלק מהתחום, ולכן ל-Y אין צפיפות רגילה");
      return { x0, x1, up: q > p, lo: Math.min(p, q), hi: Math.max(p, q), h: y };
    });
  };
  const branches = find(e0);
  const other = find(e1);
  if (branches.length !== other.length || branches.some((p, i) => !near(p.x0, other[i].x0) || !near(p.lo, other[i].lo) || !near(p.hi, other[i].hi))) throw new Error("התחום של Y תלוי בפרמטר. הצב מספר במקום האות");

  // the inverse on every branch
  const all = inverses(g, "x", y);
  const between = (lo: number, hi: number, t: number) => (Number.isFinite(lo) && Number.isFinite(hi) ? lo + t * (hi - lo) : Number.isFinite(lo) ? lo + t / (1 - t) : Number.isFinite(hi) ? hi - t / (1 - t) : Math.log(t / (1 - t)));
  for (const s of branches) {
    const h = all.find((c) => [0.23, 0.5, 0.81].every((t) => {
      const v = between(s.lo, s.hi, t);
      const x = evaluate(c, { ...e0, y: v });
      return x > s.x0 - 1e-9 && x < s.x1 + 1e-9 && Math.abs(evaluate(g, { ...e0, x }) - v) < 1e-7 * (1 + Math.abs(v));
    }));
    if (!h) return { parts: null, answers: [{ id: "none", title: "לא נמצאה פונקציה הפוכה", verified: false, answer: `לא הצלחתי לבודד את $x$ מתוך $y=${tex(g)}$. את הטרנספורמציה צריך לפתור ידנית.` }] };
    s.h = simplify(h, { ...e0, y: between(s.lo, s.hi, 0.4) });
  }

  const ends = [...new Set(branches.flatMap((s) => [s.lo, s.hi]))].sort((p, q) => p - q).filter((v, i, list) => i === 0 || !near(v, list[i - 1]));
  const zones = ends.slice(1).map((to, i) => {
    const from = ends[i];
    const active = branches.filter((s) => s.lo < to - 1e-9 && s.hi > from + 1e-9);
    const point = { ...e0, y: between(from, to, 0.4) };
    const terms = active.map((s) => simplify(bin("*", substitute(f, "x", s.h), call("abs", derive(s.h, "y"))), point));
    // {g(X) ≤ y} as intervals of X
    const pieces: { from: string; to: string; F: string }[] = [];
    let open: { from: string; low: string | null } | null = null;
    const close = (end: string, up: string | null) => {
      if (open) pieces.push({ from: open.from, to: end, F: `${up === null ? "1" : `F_X\\left(${up}\\right)`}${open.low === null ? "" : `-F_X\\left(${open.low}\\right)`}` });
      open = null;
    };
    for (const s of branches) {
      const below = s.hi <= from + 1e-9;
      const cut = active.includes(s);
      const h = tex(s.h);
      const starts = below || (cut && s.up);
      if (starts && !open) open = { from: line(s.x0), low: near(s.x0, a) ? null : line(s.x0) };
      if (cut && s.up) close(h, h);
      if (cut && !s.up) open = { from: h, low: h };
      if (!cut && !below) open = null;
      if (near(s.x1, b)) close(line(b), null);
    }
    return { from, to, active, f: collect(total(terms), true), pieces, terms };
  });

  // an independent check: the area is 1, and P(Y ≤ y) agrees with counting where g(x) ≤ y
  const N = 20_000;
  const [lo, hi] = [Number.isFinite(a) ? a : -40, Number.isFinite(b) ? b : 40];
  const step = (hi - lo) / N;
  const measure = (v: number) => {
    let s = 0;
    for (let i = 0; i < N; i++) {
      const x = lo + (i + 0.5) * step;
      if (evaluate(g, { ...e0, x }) <= v) s += evaluate(f, { ...e0, x }) * step;
    }
    return s;
  };
  const area = (from: number, to: number, e: Expr) => quad((v) => evaluate(e, { ...e0, y: v }), from, to);
  let before = 0;
  let verified = true;
  for (const z of zones) {
    const middle = between(z.from, z.to, 0.5);
    if (!(Math.abs(before + area(z.from, middle, z.f) - measure(middle)) < 5e-3)) verified = false;
    before += area(z.from, z.to, z.f);
  }
  if (!(Math.abs(before - 1) < 1e-4)) verified = false;

  const G = tex(g);
  const X = `$f_X(x)=${tex(f)}$, $${range("x", a, b)}$`;
  const conditions = parameters.length ? ` ($${parameters.map((p) => `${tex(variable(p))}>0`).join(",\\ ")}$)` : "";
  const answers: Answer[] = [
    { id: "range", title: "התחום של Y", question: `ל-$X$ צפיפות ${X}${conditions}. מצא את הצפיפות של $Y=${G.replace(/(?<![\\a-zA-Z])x(?![a-zA-Z])/g, "X")}$.`, answer: `$${range("y", ends[0], ends[ends.length - 1])}$${branches.length > 1 ? `\nהפונקציה לא מונוטונית: היא מתחלפת ב-${branches.slice(1).map((s) => `$x=${line(s.x0)}$`).join(", ")}, ולכן יש כמה ענפים.` : `\nהפונקציה ${branches[0].up ? "עולה" : "יורדת"} בכל התחום, ולכן יש ענף אחד.`}` },
    { id: "inverse", title: "הפונקציה ההפוכה", answer: branches.map((s) => `$x=${tex(s.h)}$${branches.length > 1 ? `, כאשר $${range("x", s.x0, s.x1)}$` : ""}`).join("\n") },
    {
      id: "cdf",
      title: "פונקציית ההצטברות",
      answer: zones.map((z) => `${zones.length > 1 ? `עבור $${range("y", z.from, z.to)}$:\n` : ""}$F_Y(y)=P\\left(${G.replace(/(?<![\\a-zA-Z])x(?![a-zA-Z])/g, "X")}\\le y\\right)=${z.pieces.map((p) => (p.from === "-\\infty" || (near(a, 0) && p.from === "0") || p.from === line(a) ? `P\\left(X\\le ${p.to}\\right)` : p.to === line(b) ? `P\\left(X\\ge ${p.from}\\right)` : `P\\left(${p.from}\\le X\\le ${p.to}\\right)`)).join("+")}$\n$=${z.pieces.map((p) => p.F).join("+")}$`).join("\n"),
    },
    { id: "derive", title: "גוזרים", answer: `$f_Y(y)=F_Y'(y)=${branches.length > 1 ? "\\sum_i " : ""}f_X\\left(${branches.length > 1 ? "h_i" : "h"}(y)\\right) \\cdot \\left|${branches.length > 1 ? "h_i" : "h"}'(y)\\right|$\n${branches.map((s) => `$h(y)=${tex(s.h)}$, $|h'(y)|=${tex(simplify(call("abs", derive(s.h, "y")), { ...e0, y: between(s.lo, s.hi, 0.4) }))}$`).join("\n")}` },
    { id: "pdf", title: "הצפיפות של Y", verified, answer: `${zones.map((z) => `$$f_Y(y)=${tex(z.f)}\\qquad ${range("y", z.from, z.to)}$$`).join("\n")}\nבשאר המקומות הצפיפות היא 0.` },
  ];
  return { answers, parts: verified ? zones.map(({ from, to, f: e }) => ({ from, to, f: e })) : null };
}

/** The largest or the smallest of n independent copies of X. */
export function extreme(d: Density, kind: "max" | "min", n: number | null): TransformResult {
  checkDensity(d);
  const { f, parameters, a, b } = d;
  if (n !== null && (!Number.isInteger(n) || n < 1 || n > 1000)) throw new Error("n צריך להיות מספר שלם בין 1 ל-1000, או ריק");
  const env = trial(parameters, 0);
  const middle = Number.isFinite(a) ? (Number.isFinite(b) ? (a + b) / 2 : a + 1) : Number.isFinite(b) ? b - 1 : 0.3;
  const point = { ...env, x: middle, n: n ?? 4 };
  // F(x) = ∫ from a to x; without letters the antiderivative engine finds it, and with a letter only e^(−λx) is common
  const F = parameters.length ? withLetters(f, parameters, a, point) : cumulative(f, a, point);
  const known = F && [0.2, 0.5, 0.8].every((t) => {
    const x = Number.isFinite(b) && Number.isFinite(a) ? a + t * (b - a) : middle + t;
    return Math.abs(evaluate(F, { ...env, x }) - quad((u) => evaluate(f, { ...env, x: u }), a, x)) < 1e-7;
  });
  const base = known ? F! : null;
  const power = n === null ? "n" : String(n);
  const less = n === null ? "n-1" : String(n - 1);
  const N: Expr = n === null ? variable("n") : num(n);
  const M: Expr = n === null ? bin("-", variable("n"), num(1)) : num(n - 1);
  const Y = kind === "max" ? "\\max\\{X_1,\\dots,X_n\\}" : "\\min\\{X_1,\\dots,X_n\\}";
  const tail = base && simplify(bin("-", num(1), base), point);
  const inner = kind === "max" ? base : tail;
  const cdf = inner && (kind === "max" ? bin("^", inner, N) : bin("-", num(1), simplify(bin("^", inner, N), point)));
  const pdf = inner && simplify(bin("*", N, bin("*", bin("^", inner, M), f)), point);
  let verified = false;
  if (pdf && cdf) verified = Math.abs(quad((x) => evaluate(pdf, { ...point, x }), a, b) - 1) < 1e-5;
  const answers: Answer[] = [
    { id: "x", title: "פונקציית ההצטברות של X", question: `$X_1,\\dots,X_{${power}}$ בלתי תלויים, לכל אחד צפיפות $f(x)=${tex(f)}$, $${range("x", a, b)}$. מצא את הצפיפות של $Y=${Y}$.`, answer: base ? `$F_X(x)=${tex(base)}$, $${range("x", a, b)}$` : "אין לה נוסחה אלמנטרית, ולכן משאירים $F_X(x)$.", ...(base ? {} : { verified: false }) },
    { id: "cdf", title: "פונקציית ההצטברות של Y", answer: kind === "max" ? `המקסימום קטן מ-$y$ רק אם **כולם** קטנים מ-$y$:\n$F_Y(y)=P(X_1\\le y,\\dots,X_{${power}}\\le y)=\\left(F_X(y)\\right)^{${power}}$${cdf ? `\n$=${tex(rename(cdf))}$` : ""}` : `המינימום גדול מ-$y$ רק אם **כולם** גדולים מ-$y$:\n$F_Y(y)=1-P(X_1>y,\\dots,X_{${power}}>y)=1-\\left(1-F_X(y)\\right)^{${power}}$${cdf ? `\n$=${tex(rename(cdf))}$` : ""}` },
    { id: "pdf", title: "הצפיפות של Y", ...(pdf && !verified ? { verified } : {}), answer: `$f_Y(y)=${kind === "max" ? `${power}\\left(F_X(y)\\right)^{${less}}f_X(y)` : `${power}\\left(1-F_X(y)\\right)^{${less}}f_X(y)`}$${pdf ? `\n$$f_Y(y)=${tex(rename(pdf))}\\qquad ${range("y", a, b)}$$` : ""}` },
  ];
  return { answers, parts: verified && pdf && n !== null ? [{ from: a, to: b, f: rename(pdf) }] : null };
}
const rename = (e: Expr) => substitute(e, "x", variable("y"));

function cumulative(f: Expr, a: number, point: Env): Expr | null {
  if (!hasVariable(f)) return simplify(scaled(evaluate(f, {}), bin("-", variable("x"), constant(a))), point);
  const F = integrate(f, "x")?.F;
  if (!F) return null;
  const start = Number.isFinite(a) ? evaluate(F, { x: a }) : limitOf(F, "x", { at: a });
  return typeof start === "number" && Number.isFinite(start) ? simplify(total([F, constant(-clean(start))]), point) : null;
}

/** k · e^(cx) · const with letters: the only antiderivative that is needed for them. */
function withLetters(f: Expr, parameters: string[], a: number, point: Env): Expr | null {
  if (!Number.isFinite(a) || !parameters.length) return null;
  const d = simplify(bin("/", derive(f, "x"), f), point);
  const constantRatio = [0.3, 1.1, 2.4].map((x) => evaluate(d, { ...point, x }));
  if (constantRatio.some((r) => !near(r, constantRatio[0])) || constantRatio[0] === 0) return null;
  const F = bin("/", f, d);
  return simplify(bin("-", F, substitute(F, "x", constant(a))), point);
}
