import { loadSetting } from "../settings";
import { evaluate, isConstant, parseExpr, substitute, toLatex, variable, type Expr } from "../investigate/expr";
import { definitionParts, latexToGgb } from "../solve/latexToGgb";
import type { GraphSeed } from "./seed";

export type GraphExpression = GraphSeed["expressions"][number];

const UNREADABLE = "את הביטוי הזה אי אפשר להציג בגרף. אפשר לסמן פונקציה, משוואה או נקודה";
export const NAMES: Record<string, string> = { α: "\\alpha ", β: "\\beta ", γ: "\\gamma ", δ: "\\delta ", ε: "\\epsilon ", θ: "\\theta ", λ: "\\lambda ", μ: "\\mu ", ρ: "\\rho ", σ: "\\sigma ", φ: "\\phi ", ω: "\\omega " };
const write = (e: Expr) => toLatex(e).replace(/[α-ω]/g, (c) => NAMES[c] ?? c);
const letter = (name: string) => name.replace(/[α-ω]/g, (c) => NAMES[c]?.trim() ?? c);

function letters(e: Expr, out = new Set<string>()): Set<string> {
  if (e.t === "var") out.add(e.name);
  else if (e.t === "neg") letters(e.a, out);
  else if (e.t === "bin") [e.a, e.b].forEach((x) => letters(x, out));
  else if (e.t === "call") e.args.forEach((x) => letters(x, out));
  return out;
}

/** Splits at commas or relations that aren't inside parentheses. */
function split(s: string, at: RegExp): { parts: string[]; signs: string[] } {
  const parts: string[] = [];
  const signs: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    if ("({".includes(s[i])) depth++;
    else if (")}".includes(s[i])) depth--;
    else if (depth === 0) {
      const m = at.exec(s.slice(i));
      if (!m) continue;
      parts.push(s.slice(start, i));
      signs.push(m[0]);
      i += m[0].length - 1;
      start = i + 1;
    }
  }
  return { parts: [...parts, s.slice(start)], signs };
}
const SIGNS: Record<string, string> = { "=": "=", "<": "<", ">": ">", "<=": "\\le ", ">=": "\\ge " };

/** It has to have a value somewhere; "lim", for example, is read as a name without one. */
function check(e: Expr) {
  const names = [...letters(e)];
  const works = [0.37, 1.3, 2.6, 5.2, -0.7, -2.4, 11].some((x, i) => Number.isFinite(evaluate(e, Object.fromEntries(names.map((n, j) => [n, n === "x" || n === "y" ? x + j * 0.31 : 1 + i * 0.5])))));
  if (!works) throw new Error(UNREADABLE);
}

/** One row: a function, an equation, an inequality or a point, in Desmos LaTeX. `free` collects letters that need a slider. */
function row(ggb: string, free: Set<string>): GraphExpression[] {
  const point = /^([A-Z](?:_\{\w+\})?)?\*?\((.*)\)$/.exec(ggb);
  if (point) {
    const { parts } = split(point[2], /^,/);
    if (parts.length === 2) {
      const [a, b] = parts.map(parseExpr);
      for (const e of [a, b]) letters(e).forEach((n) => free.add(n));
      return [{ latex: `\\left(${write(a)},${write(b)}\\right)`, ...(point[1] ? { label: point[1].replace(/[_{}]/g, "") } : {}) }];
    }
  }
  const { parts, signs } = split(ggb, /^(<=|>=|!=|=|<|>)/);
  if (signs.some((s) => !(s in SIGNS))) throw new Error(UNREADABLE);
  let sides = parts.map(parseExpr);
  sides.forEach(check);
  const used = new Set(sides.flatMap((e) => [...letters(e)]));
  const plane = used.has("y");
  // an equation in one other letter, such as t, is drawn along the x axis
  if (!used.has("x") && !plane && used.size === 1) {
    const [only] = used;
    sides = sides.map((e) => substitute(e, only, variable("x")));
    used.clear();
    used.add("x");
  }
  if (!used.has("x") && !plane) throw new Error(UNREADABLE);
  used.forEach((n) => n !== "x" && n !== "y" && free.add(n));
  const bare = (e: Expr, name: string) => e.t === "var" && e.name === name;

  if (!signs.length) return [{ latex: `y=${write(sides[0])}` }];
  if (signs.length === 1 && signs[0] === "=" && !plane) {
    const [a, b] = sides;
    if ((bare(a, "x") && isConstant(b, "x")) || (bare(b, "x") && isConstant(a, "x"))) return [{ latex: `x=${write(bare(a, "x") ? b : a)}` }];
    // the solutions of an equation in x are where the two graphs meet
    const zero = (e: Expr) => e.t === "num" && e.v === 0;
    return zero(b) ? [{ latex: `y=${write(a)}` }] : zero(a) ? [{ latex: `y=${write(b)}` }] : [{ latex: `y=${write(a)}` }, { latex: `y=${write(b)}` }];
  }
  return [{ latex: sides.map((e, i) => `${i ? SIGNS[signs[i - 1]] : ""}${write(e)}`).join("") }];
}

/** What to draw for an equation from the board. Throws a message in Hebrew when there is nothing to draw. */
export function graphExpressions(latex: string): GraphExpression[] {
  const source = latex.trim().replace(/(\\,|\\;|\\quad|[.,;\s])+$/, "");
  const free = new Set<string>();
  let out: GraphExpression[];
  try {
    const def = definitionParts(source);
    const parsed = latexToGgb(def ? def.rhs : source);
    if (parsed.ggb.includes("{{")) throw new Error(UNREADABLE);
    if (def && def.lhs !== "y") {
      const expr = parseExpr(parsed.ggb);
      const v = /\(\s*([a-zA-Z])/.exec(def.lhs)![1];
      check(expr);
      const e = v === "x" ? expr : substitute(expr, v, variable("x"));
      letters(e).forEach((n) => n !== "x" && free.add(n));
      // f' would be read by Desmos as the derivative of its own f
      out = [{ latex: `${/^[fgh]/.test(def.lhs) && !def.lhs.includes("'") ? `${def.lhs[0]}\\left(x\\right)` : "y"}=${write(e)}` }];
    } else if (def) {
      const e = parseExpr(parsed.ggb);
      check(e);
      letters(e).forEach((n) => n !== "x" && n !== "y" && free.add(n));
      out = [{ latex: `y=${write(e)}` }];
    } else out = (parsed.rows ?? [parsed.ggb]).flatMap((r) => row(r, free));
  } catch {
    // the reader's own messages talk about the solver
    throw new Error(UNREADABLE);
  }
  return [...out, ...[...free].map((n) => ({ latex: `${letter(n)}=1`, slider: { min: -10, max: 10, step: 0.1 } }))];
}

/** The colours that new functions get, one after the other. */
export const palette = () => loadSetting("graphColors");
const definedName = (latex: string) => /^([a-zA-Z]|\\[a-z]+)(_\{\w+\})?(?:\\left\(x\\right\)|\(x\))?\s*=/.exec(latex);

/** Fits new expressions into a graph that already has some: other colours, no second f and no second slider for a. */
export function mergeExpressions(existing: readonly string[], added: readonly GraphExpression[]): GraphExpression[] {
  const taken = new Set(existing.map((l) => definedName(l)?.[0].replace(/\s|\\left|\\right/g, "")).filter((n) => n && !/^[xy]=$/.test(n)));
  let color = existing.filter((l) => l.trim() && !/^([a-wz]|\\[a-z]+)(_\{\w+\})?=/.test(l)).length;
  return added.flatMap((e) => {
    if (existing.includes(e.latex)) return [];
    const name = definedName(e.latex)?.[0].replace(/\s|\\left|\\right/g, "");
    const slider = name !== undefined && !name.includes("(") && !/^[xy]=$/.test(name);
    if (slider) return taken.has(name) ? [] : [e];
    const latex = name && taken.has(name) ? `y=${e.latex.slice(e.latex.indexOf("=") + 1)}` : e.latex;
    return [{ ...e, latex, color: e.color ?? palette()[color++ % palette().length] }];
  });
}
