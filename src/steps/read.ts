import { definitionParts, integralParts, latexToGgb, LatexConvertError } from "../solve/latexToGgb";
import { hasVariable } from "../analysis/poly";
import { bin, parseExpr, type Expr } from "../investigate/expr";
import { holdsMatrix } from "../linalg/input";
import { looksLikeOde } from "../ode/read";
import type { ToolId } from "../profiles/profiles";
import { fraction, NoWay, parts, type Solved } from "./common";
import { complexKind } from "../complex/read";
import { solveDerivative } from "./derivative";
import { solveEquation } from "./equation";
import { solveInequality, type Relation } from "./inequality";
import { solveLimit, type LimitInput } from "./limit";
import { solveSystem, type Pair } from "./system";
import { isTrig, readWithin, solveTrig, type Within } from "./trig";

/** What an exercise asks for, as read from its LaTeX. */
export type Exercise =
  | { kind: "equation"; L: Expr; R: Expr; v: string; within?: Within }
  | { kind: "inequality"; L: Expr; rel: Relation; R: Expr; v: string }
  | { kind: "system"; pairs: Pair[] }
  | ({ kind: "limit" } & LimitInput)
  | { kind: "function"; f: Expr; v: string; name: string; asked: boolean };

const RELATIONS: Record<string, Relation> = { "<": "<", ">": ">", "<=": "\\le ", ">=": "\\ge ", "≤": "\\le ", "≥": "\\ge " };

function top(ggb: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < ggb.length; i++) {
    if ("({[".includes(ggb[i])) depth++;
    else if (")}]".includes(ggb[i])) depth--;
    else if (ggb[i] === sep && depth === 0) {
      out.push(ggb.slice(start, i));
      start = i + 1;
    }
  }
  return [...out, ggb.slice(start)];
}

const lettersOf = (e: Expr, out = new Set<string>()): Set<string> => {
  if (e.t === "var") out.add(e.name);
  else if (e.t === "neg") lettersOf(e.a, out);
  else if (e.t === "bin") {
    lettersOf(e.a, out);
    lettersOf(e.b, out);
  } else if (e.t === "call") e.args.forEach((x) => lettersOf(x, out));
  return out;
};
function unknown(...list: Expr[]): string {
  const all = [...new Set(list.flatMap((e) => [...lettersOf(e)]))];
  if (all.length > 1) throw new NoWay(`יש כאן כמה אותיות (${all.join(", ")}). הכלי פותר עם נעלם אחד, ולכן צריך להציב מספרים בשאר`);
  if (!all.length) throw new NoWay("אין כאן נעלם");
  return all[0];
}

/** 60° is π/3: the answers are always in radians. */
const inRadians = (latex: string) =>
  latex.replace(/(\d+(?:\.\d+)?)\s*(?:\^\s*\{?\s*\\circ\s*\}?|°|\\degree)/g, (_, d: string) => {
    const f = fraction(Number(d) / 180);
    if (!f || !f[0]) return f ? "0" : `\\frac{${d}\\pi}{180}`;
    const top = f[0] === 1 ? "\\pi" : `${f[0]}\\pi`;
    return f[1] === 1 ? `{${top}}` : `\\frac{${top}}{${f[1]}}`;
  });

/** "sin x = 1/2, 0 ≤ x ≤ 2π": the equation, and the part of the line. */
function withRange(latex: string): { rest: string; range: string } | null {
  const m = /^([\s\S]*?=[\s\S]*?)(?:,|;|\\quad|\\qquad)(?:\s|\\quad|\\qquad|\\,|\\;|\\ )*([^,=]*(?:\\leq?|<|≤|\\leqslant|\\lt)[^=]*|[a-zA-Z]\s*\\in[\s\S]*)$/.exec(latex);
  return m && { rest: m[1].replace(/(?:\\quad|\\qquad|\\,|\\;|\\ |\s)+$/, ""), range: m[2].trim() };
}
function rangeOf(range: string): Within {
  const set = /^([a-zA-Z])\s*\\in\s*(?:\\left)?\s*([[(])([\s\S]*?),([\s\S]*?)(?:\\right)?\s*([\])])$/.exec(range);
  if (set) return readWithin({ a: parseExpr(latexToGgb(set[3]).ggb), b: parseExpr(latexToGgb(set[4]).ggb) }, set[2] === "[", set[5] === "]", set[1]);
  const m = /^([\s\S]*?)(\\leqslant|\\leq|\\le|\\lt|<|≤)\s*([a-zA-Z])\s*(\\leqslant|\\leq|\\le|\\lt|<|≤)([\s\S]*)$/.exec(range);
  if (!m) throw new NoWay("את התחום כותבים אחרי פסיק, כמו 0≤x≤2π");
  const closed = (s: string) => /le|≤/.test(s);
  return readWithin({ a: parseExpr(latexToGgb(m[1]).ggb), b: parseExpr(latexToGgb(m[5]).ggb) }, closed(m[2]), closed(m[4]), m[3]);
}

/** Reads the exercise. Throws a message in Hebrew when it isn't one of those that this tool solves. */
export function readExercise(source: string): Exercise {
  const latex = inRadians(source.trim().replace(/[.,;]\s*$/, ""));
  if (!latex) throw new LatexConvertError("מקלידים כאן תרגיל");
  const ranged = withRange(latex);
  if (ranged) {
    const e = readExercise(ranged.rest);
    if (e.kind !== "equation" || !parts(bin("-", e.L, e.R), isTrig).length) throw new NoWay("תחום אחרי פסיק כותבים רק במשוואה טריגונומטרית");
    return { ...e, within: rangeOf(ranged.range) };
  }
  if (integralParts(latex) || /^\\(int|iint|oint)/.test(latex)) throw new NoWay("לאינטגרל יש כלי משלו: \"אינטגרלים\"");
  if (/\\sum/.test(latex)) throw new NoWay("לטור יש כלי משלו: \"מעבדת סדרות וטורים\"");
  if (/\\begin\{[pbvV]?matrix\}/.test(latex)) throw new NoWay("למטריצה יש כלי משלו: \"דירוג מטריצות ומערכות\"");

  // d/dx (…), (…)'
  const asked = /^\\[dt]?frac\s*(?:\{\s*d\s*\}|d)\s*\{\s*d\s*([a-zA-Z])\s*\}([\s\S]+)$/.exec(latex);
  const primed = /^(?:\\left)?\(([\s\S]+?)(?:\\right)?\)\s*(?:'|\^\{?\\prime\}?)\s*$/.exec(latex);
  if (asked || primed) {
    const f = parseExpr(latexToGgb((asked ? asked[2] : primed![1]).trim()).ggb);
    const v = asked ? asked[1] : unknown(f);
    return { kind: "function", f, v, name: "f", asked: true };
  }

  const def = definitionParts(latex);
  const parsed = latexToGgb(def ? def.rhs : latex);
  if (parsed.rows) {
    const pairs = parsed.rows.map((row): Pair => {
      const sides = top(row, "=");
      if (sides.length !== 2 || /[<>≤≥]/.test(row)) throw new NoWay("במערכת צריכה להיות משוואה אחת בכל שורה");
      return [parseExpr(sides[0]), parseExpr(sides[1])];
    });
    return { kind: "system", pairs };
  }

  const limit = /^Limit(Above|Below)?\(([\s\S]*)\)$/.exec(parsed.ggb.trim());
  if (limit) {
    const inside = top(limit[2], ",");
    const point = inside.pop()!.trim();
    const v = inside.pop()!.trim();
    const f = parseExpr(inside.join(","));
    if ([...lettersOf(f)].some((x) => x !== v)) throw new NoWay("יש בגבול אות נוספת. צריך להציב בה מספר");
    const far = /^\(?([+-]?)\(?(∞|infinity|Infinity)\)?\)?$/.exec(point);
    const to = far ? (far[1] === "-" ? -1 : Infinity) : parseExpr(point);
    if (typeof to !== "number" && hasVariable(to)) throw new NoWay("הנקודה שאליה שואפים צריכה להיות מספר");
    return { kind: "limit", f, v, to, side: limit[1] === "Above" ? 1 : limit[1] === "Below" ? -1 : null };
  }
  if (/Limit/.test(parsed.ggb)) throw new NoWay("הכלי פותר גבול אחד בכל פעם, בלי ביטוי לפניו");

  const cut = /<=|>=|[<>≤≥]/.exec(parsed.ggb);
  if (cut) {
    const [a, b] = [parsed.ggb.slice(0, cut.index), parsed.ggb.slice(cut.index + cut[0].length)];
    if (/[<>=≤≥]/.test(b)) throw new NoWay("אי־שוויון כפול פותרים כשני אי־שוויונות נפרדים, ולוקחים את החיתוך");
    const [L, R] = [parseExpr(a), parseExpr(b)];
    return { kind: "inequality", L, rel: RELATIONS[cut[0]], R, v: unknown(L, R) };
  }
  if (parsed.ggb.includes("≠")) throw new NoWay("הכלי פותר משוואות ואי־שוויונות מהסוגים <, >, ≤, ≥");
  if (parsed.ggb.includes("=")) {
    const sides = top(parsed.ggb, "=");
    if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) throw new NoWay("צריכה להיות משוואה אחת, עם ביטוי בכל אגף");
    const [L, R] = sides.map(parseExpr);
    return { kind: "equation", L, R, v: unknown(L, R) };
  }
  const f = parseExpr(parsed.ggb);
  const named = def ? /\(\s*([a-zA-Z])/.exec(def.lhs)?.[1] : undefined;
  const letters = [...lettersOf(f)];
  const v = named ?? (letters.length ? (letters.includes("x") ? "x" : letters[0]) : "x");
  if (letters.some((x) => x !== v)) throw new NoWay(`יש כאן כמה אותיות (${letters.join(", ")}). צריך להציב מספרים בכולן חוץ מהמשתנה`);
  return { kind: "function", f, v, name: def ? (/^[a-zA-Z]/.exec(def.lhs)?.[0] ?? "f") : "f", asked: false };
}

export const TITLES: Record<Exercise["kind"], string> = { equation: "משוואה", inequality: "אי־שוויון", system: "מערכת משוואות", limit: "גבול", function: "נגזרת" };

export function solveExercise(e: Exercise, hopital = false): Solved & { usedRule?: boolean } {
  switch (e.kind) {
    case "equation": return e.within ? solveTrig(e.L, e.R, e.v, e.within) : solveEquation(e.L, e.R, e.v);
    case "inequality": return solveInequality(e.L, e.rel, e.R, e.v);
    case "system": return solveSystem(e.pairs);
    case "limit": return solveLimit(e, hopital);
    case "function": return solveDerivative(e.f, e.v, e.name);
  }
}

/** The tool that solves an equation of the board in steps. null when none of them reads it. */
export function solverFor(latex: string): ToolId | null {
  if (looksLikeOde(latex)) return "ode";
  if (integralParts(latex)) return "integral";
  if (/^\s*\\sum/.test(latex)) return "series";
  if (/[zi]/.test(latex) && complexKind(latex)) return "complex";
  try {
    if (!/\\begin\{[pbvV]?matrix\}/.test(latex)) {
      const e = readExercise(latex);
      const small = e.kind !== "system" || (e.pairs.length === 2 && new Set(e.pairs.flat().flatMap((x) => [...lettersOf(x)])).size === 2);
      if (small) return e.kind === "function" && !hasVariable(e.f) ? null : "steps";
    }
  } catch {
    // a system with three unknowns goes to the row reduction
  }
  if (/^\s*\\begin\{vmatrix\}/.test(latex)) return "matrix";
  return holdsMatrix(latex) ? "rowreduce" : null;
}
