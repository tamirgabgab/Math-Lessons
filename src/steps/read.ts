import { fromBoard } from "../region/read";
import { readSum } from "../progression/sigma";
import { looksPiecewise, readPiecewise } from "../piecewise/read";
import { definitionParts, integralParts, latexToGgb, LatexConvertError } from "../solve/latexToGgb";
import { hasVariable } from "../analysis/poly";
import { parseExpr, type Expr } from "../investigate/expr";
import { holdsMatrix } from "../linalg/input";
import { gridsIn } from "../linalg/read";
import { looksLikeChain } from "../markov/chain";
import { complexKind } from "../complex/read";
import { hasWave, readRelation } from "../trig/angles";
import { looksLikeOde } from "../ode/read";
import { looksLikeSystem } from "../systems/read";
import type { ToolId } from "../profiles/profiles";
import { NoWay, type Solved } from "./common";
import { binomialOf, solveBinomial, type Asked } from "./binomial";
import { quotientOf, solveDivision, type Division } from "./division";
import { solveFractions } from "./fractions";
import { solveDefinition, type Definition } from "./definition";
import { solveDerivative } from "./derivative";
import { solveEquation } from "./equation";
import { exactSteps, wantsExact } from "./exact";
import { holdsFactorial, solveFactorial } from "./factorial";
import { candidates, solveFormula } from "./formula";
import { solveInequality, solveTogether, type Part, type Relation } from "./inequality";
import { simplifySteps, worthSimplifying } from "./reduce";
import { solveLeibniz, type Accumulated } from "./leibniz";
import { solveLetterLimit } from "./letterLimit";
import { solveLimit, type LimitInput } from "./limit";
import { solveSystem, type Pair } from "./system";

/** What an exercise asks for, as read from its LaTeX. */
export type Exercise =
  | { kind: "equation"; L: Expr; R: Expr; v: string }
  | { kind: "inequality"; L: Expr; rel: Relation; R: Expr; v: string }
  | { kind: "together"; list: Part[]; chain: boolean; v: string }
  | { kind: "system"; pairs: Pair[] }
  | ({ kind: "limit" } & LimitInput)
  | ({ kind: "accumulated" } & Accumulated)
  /** Several letters: one of them is isolated. `all` lists them, the likely one first. */
  | { kind: "formula"; L: Expr; R: Expr; v: string; all: string[]; both?: boolean }
  | { kind: "simplify"; f: Expr; positive?: boolean; /** The angles are in degrees. */ degrees?: boolean }
  | ({ kind: "definition" } & Definition)
  | ({ kind: "division" } & Division)
  | { kind: "binomial"; f: Expr; v: string; asked: Asked }
  | { kind: "fractions"; f: Expr; v: string }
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

/** "a < b ≤ c" as its pieces and its signs. */
function chainOf(ggb: string): { pieces: Expr[]; rels: Relation[] } | null {
  const rels = ggb.match(/<=|>=|[<>≤≥]/g);
  if (!rels || /[=≠]/.test(ggb.replace(/<=|>=/g, ""))) return null;
  return { pieces: ggb.split(/<=|>=|[<>≤≥]/).map(parseExpr), rels: rels.map((x) => RELATIONS[x]) };
}
const partsOf = ({ pieces, rels }: { pieces: Expr[]; rels: Relation[] }): Part[] => rels.map((rel, i) => ({ L: pieces[i], rel, R: pieces[i + 1] }));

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

/** F(x) = ∫ with a letter in a limit, or d/dx of it. null when this isn't one. */
function accumulated(latex: string): Exercise | null {
  if (!latex.includes("\\int")) return null;
  const strip = (s: string) => { const m = /^\s*(?:\\left)?\(([\s\S]*?)(?:\\right)?\)\s*$/.exec(s); return (m && m[1].includes("\\int") ? m[1] : s).trim(); };
  const asked = /^\\[dt]?frac\s*(?:\{\s*d\s*\}|d)\s*\{\s*d\s*[a-zA-Z]\s*\}([\s\S]+)$/.exec(latex);
  const primed = /^(?:\\left)?\(([\s\S]+?)(?:\\right)?\)\s*(?:'|\^\{?\\prime\}?)\s*$/.exec(latex);
  const named = /^([a-zA-Z])\s*(?:\\left)?\(\s*([a-zA-Z])\s*(?:\\right)?\)\s*=([\s\S]+)$/.exec(latex);
  const body = strip(asked ? asked[1] : primed ? primed[1] : named ? named[3] : latex);
  const whole = integralParts(body);
  if (!whole || whole.from === undefined || whole.to === undefined) return null;
  const read = (s: string) => parseExpr(latexToGgb(s).ggb);
  const infinite = (s: string) => /\\infty|∞/.test(s);
  if (infinite(whole.from) || infinite(whole.to)) return null;
  const [a, b] = [read(whole.from), read(whole.to)];
  const letters = [...new Set([...lettersOf(a), ...lettersOf(b)])];
  if (!letters.length) return null;
  if (letters.length > 1) throw new NoWay(`יש בגבולות האינטגרל כמה אותיות (${letters.join(", ")}). צריך אות אחת`);
  const f = read(whole.body);
  const inside = [...lettersOf(f)].filter((x) => x !== whole.variable);
  if (inside.length) throw new NoWay(inside.includes(letters[0]) ? `${letters[0]} מופיע גם בתוך האינטגרל. קודם מוציאים אותו החוצה, או משתמשים ב"פיינמן" בכלי "אינטגרלים"` : `יש בתוך האינטגרל אות נוספת (${inside.join(", ")}). צריך להציב בה מספר`);
  if (letters[0] === whole.variable) throw new NoWay(`${letters[0]} הוא גם משתנה האינטגרציה וגם בגבול. כותבים בתוך האינטגרל אות אחרת, למשל t`);
  return { kind: "accumulated", f, t: whole.variable, a, b, v: letters[0], name: named?.[1] ?? "F" };
}

const DEGREE = /\^\s*(\{\s*\\circ\s*\}|\\circ)|°/;

/** Reads the exercise. Throws a message in Hebrew when it isn't one of those that this tool solves. */
export function readExercise(source: string): Exercise {
  const typed = source.trim().replace(/[.,;]\s*$/, "");
  // sin 15°: without letters, so it's a value and not an equation
  const degrees = DEGREE.test(typed) && !/[=<>≤≥]|\\(le|ge|lt|gt)(?!ft)/.test(typed);
  const latex = degrees ? typed.replace(new RegExp(DEGREE, "g"), " ") : typed;
  if (!latex) throw new LatexConvertError("מקלידים כאן תרגיל");
  const sum = accumulated(latex);
  if (sum) return sum;
  if (integralParts(latex) || /^\\(int|iint|oint)/.test(latex)) throw new NoWay("לאינטגרל יש כלי משלו: \"אינטגרלים\"");
  if (/\\sum/.test(latex)) throw new NoWay("לטור יש כלי משלו: \"מעבדת סדרות וטורים\"");
  if (/\\begin\{[pbvV]?matrix\}/.test(latex)) throw new NoWay("למטריצה יש כלי משלו: \"דירוג מטריצות ומערכות\"");

  // (x³ − 1) : (x − 1)
  const colon = /^([^:=]+):([^:=]+)$/.exec(latex.replace(/\\colon/g, ":").replace(/\\:/g, " "));
  if (colon) {
    const [a, b] = [colon[1], colon[2]].map((s) => parseExpr(latexToGgb(s.trim()).ggb));
    const v = unknown(a, b);
    const f: Expr = { t: "bin", op: "/", a, b };
    if (quotientOf(f, v)) return { kind: "division", f, v, layout: "top" };
  }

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
    const chains = parsed.rows.map(chainOf);
    if (chains.every((c) => c)) {
      const all = chains.flatMap((c) => partsOf(c!));
      return { kind: "together", list: all, chain: false, v: unknown(...all.flatMap((p) => [p.L, p.R])) };
    }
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
    const far = /^\(?([+-]?)\(?(∞|infinity|Infinity)\)?\)?$/.exec(point);
    const to = far ? (far[1] === "-" ? -1 : Infinity) : parseExpr(point);
    if (typeof to !== "number" && lettersOf(to).has(v)) throw new NoWay("המשתנה לא יכול להופיע גם בנקודה שאליה הוא שואף");
    return { kind: "limit", f, v, to, side: limit[1] === "Above" ? 1 : limit[1] === "Below" ? -1 : null };
  }
  if (/Limit/.test(parsed.ggb)) throw new NoWay("הכלי פותר גבול אחד בכל פעם, בלי ביטוי לפניו");

  const chain = chainOf(parsed.ggb);
  if (chain) {
    const { pieces, rels } = chain;
    if (rels.length === 1) return { kind: "inequality", L: pieces[0], rel: rels[0], R: pieces[1], v: unknown(...pieces) };
    const up = (rel: Relation) => rel === "<" || rel === "\\le ";
    if (rels.length > 2 || up(rels[0]) !== up(rels[1])) throw new NoWay("באי־שוויון כפול שני הסימנים צריכים להיות באותו כיוון, כמו 1<x+2<5");
    return { kind: "together", list: partsOf(chain), chain: true, v: unknown(...pieces) };
  }
  if (parsed.ggb.includes("≠")) throw new NoWay("הכלי פותר משוואות ואי־שוויונות מהסוגים <, >, ≤, ≥");
  if (parsed.ggb.includes("=")) {
    const sides = top(parsed.ggb, "=");
    if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) throw new NoWay("צריכה להיות משוואה אחת, עם ביטוי בכל אגף");
    const [L, R] = sides.map(parseExpr);
    const all = candidates(L, R);
    if (all.length > 1) return { kind: "formula", L, R, v: all[0], all };
    return { kind: "equation", L, R, v: unknown(L, R) };
  }
  const f = parseExpr(parsed.ggb);
  if (degrees && !lettersOf(f).size) return { kind: "simplify", f, degrees };
  const named = def ? /\(\s*([a-zA-Z])/.exec(def.lhs)?.[1] : undefined;
  const letters = [...lettersOf(f)];
  const v = named ?? (letters.length ? (letters.includes("x") ? "x" : letters[0]) : "x");
  if (!def && (letters.length !== 1 || /!|nCr/.test(parsed.ggb) || /\\binom/.test(latex))) return { kind: "simplify", f };
  if (def && !named && letters.length > 1) {
    const L = parseExpr(latexToGgb(def.lhs).ggb);
    const all = candidates(L, f);
    return { kind: "formula", L, R: f, v: all[0], all };
  }
  if (letters.some((x) => x !== v)) throw new NoWay(`יש כאן כמה אותיות (${letters.join(", ")}). צריך להציב מספרים בכולן חוץ מהמשתנה`);
  return { kind: "function", f, v, name: def ? (/^[a-zA-Z]/.exec(def.lhs)?.[0] ?? "f") : "f", asked: false };
}

export const TITLES: Record<Exercise["kind"], string> = { equation: "משוואה", inequality: "אי־שוויון", together: "אי־שוויונות", system: "מערכת משוואות", limit: "גבול", accumulated: "נגזרת של אינטגרל", formula: "בידוד", simplify: "פישוט", definition: "נגזרת לפי ההגדרה", division: "חילוק פולינומים", binomial: "הבינום של ניוטון", fractions: "שברים חלקיים", function: "נגזרת" };

export function solveExercise(e: Exercise, hopital = false): Solved & { usedRule?: boolean } {
  switch (e.kind) {
    case "equation": return holdsFactorial(e.L, e.R) ? solveFactorial(e.L, "=", e.R, e.v) : solveEquation(e.L, e.R, e.v);
    case "inequality": return holdsFactorial(e.L, e.R) ? solveFactorial(e.L, e.rel, e.R, e.v) : solveInequality(e.L, e.rel, e.R, e.v);
    case "together": return solveTogether(e.list, e.v, e.chain);
    case "system": return solveSystem(e.pairs);
    case "limit": return [...lettersOf(e.f), ...(typeof e.to === "number" ? [] : lettersOf(e.to))].some((x) => x !== e.v) ? solveLetterLimit(e) : solveLimit(e, hopital);
    case "accumulated": return solveLeibniz(e);
    case "formula": return solveFormula(e.L, e.R, e.v, e.both);
    case "division": return solveDivision(e);
    case "binomial": {
      const B = binomialOf(e.f);
      if (!B) throw new NoWay("זאת לא חזקה של סכום של שני איברים");
      return solveBinomial(B, e.asked, e.v);
    }
    case "fractions": return solveFractions(e.f, e.v);
    case "definition": return solveDefinition(e);
    case "simplify": if (wantsExact(e.f)) return exactSteps(e.f, { degrees: e.degrees });
      return simplifySteps(e.f, e.positive);
    case "function": return solveDerivative(e.f, e.v, e.name);
  }
}

/** An identity or an equation where every letter is inside a sine, a cosine or a tangent. */
function isTrig(latex: string): boolean {
  try {
    const { L, R } = readRelation(latex);
    const sides = [L, R];
    const free = (e: Expr): boolean => (e.t === "call" && /^(sin|cos|tan|cot)$/.test(e.fn) ? false : e.t === "var" ? true : e.t === "neg" ? free(e.a) : e.t === "bin" ? free(e.a) || free(e.b) : e.t === "call" && e.args.some(free));
    return sides.some(hasWave) && !sides.some(free);
  } catch {
    return false;
  }
}

/** The tool that solves an equation of the board in steps. null when none of them reads it. */
export function solverFor(latex: string): ToolId | null {
  if (looksPiecewise(latex)) {
    try {
      readPiecewise(latex);
      return "piecewise";
    } catch {
      return null;
    }
  }
  // a limit at a point of the plane, or a function that has a value of its own there
  if (/\\lim[^a-zA-Z]*_[\s{]*(\\left)?\s*\(\s*x\s*,\s*y/.test(latex) || (/\\begin\{cases\}/.test(latex) && /\(\s*x\s*,\s*y\s*(\\right)?\s*\)\s*(\\neq?|=)/.test(latex))) return "approach";
  if (fromBoard(latex)) return "region";
  if (looksLikeSystem(latex)) return "systems";
  // y(t), and not y(x)
  if (looksLikeOde(latex)) return /(?<![a-zA-Z\\])t(?![a-zA-Z])/.test(latex) && !/(?<![a-zA-Z\\])x(?![a-zA-Z])/.test(latex) ? "laplace" : "ode";
  if (/\\o?int/.test(latex) && /d\s*x/.test(latex) && /d\s*y/.test(latex) && !/\\i+int|\\int[^d]*\\int/.test(latex)) return "fields";
  if (integralParts(latex)) {
    try {
      return accumulated(latex) ? "steps" : "integral";
    } catch {
      return "integral";
    }
  }
  if (/^\s*\\sum/.test(latex)) {
    try {
      return readSum(latex) ? "progression" : "series";
    } catch {
      return "series";
    }
  }
  if (isTrig(latex)) return "trig";
  if (/[zi]/.test(latex) && complexKind(latex)) return "complex";
  try {
    if (!/\\begin\{[pbvV]?matrix\}/.test(latex)) {
      const e = readExercise(latex);
      const small = e.kind !== "system" || (e.pairs.length === 2 && new Set(e.pairs.flat().flatMap((x) => [...lettersOf(x)])).size === 2);
      if (small) return (e.kind === "function" && !hasVariable(e.f)) || (e.kind === "simplify" && !worthSimplifying(e.f)) ? null : "steps";
    }
  } catch {
    // a system with three unknowns goes to the row reduction
  }
  if (/^\s*\\begin\{vmatrix\}/.test(latex)) return "matrix";
  if (gridsIn(latex).some((g) => looksLikeChain(g.cells))) return "markov";
  return holdsMatrix(latex) ? "rowreduce" : null;
}
