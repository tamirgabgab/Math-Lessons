import { constant } from "../analysis/poly";
import { envs } from "../both/tidy";
import { bin, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { byLikelyUnknown } from "../solve/latexToGgb";
import { readParts, rowAt, withoutColors, write, type Part, type Range, type Row } from "../math/parts";
import { NoWay } from "../steps/common";
import { namesOf } from "../steps/formula";
import { put as putValue } from "../substitute/substitute";
import { put, solid, valueOf, valuesAround, type Atom } from "./work";

/** A letter in the place of an expression, t = x², and back. Pure. */

export interface Named {
  latex: string;
  /** Every place of the new letter. */
  ranges: Range[];
  /** The unknown that is still in the line. null: it's only in the letter now. */
  left: string | null;
}

/** A letter that can stand for something: not e, and not the d of dx. */
export const isName = (typed: string) => /^[abcf-zA-Z]$/.test(typed.trim());

/** Every row of the equation, from the outside in. */
const rowsOf = (row: Row, path: number[] = []): number[][] => [path, ...row.flatMap((p, i) => p.kids.flatMap((kid, k) => rowsOf(kid, [...path, i, k])))];
const isLetter = (p: Part, name: string) => p.kids.length === 0 && p.pieces[0].trim() === name;
/** Where a letter stands in the equation. */
const placesOf = (root: Row, name: string): Range[] => rowsOf(root).flatMap((path) => rowAt(root, path).flatMap((p, i) => (isLetter(p, name) ? [{ path, from: i, to: i + 1 }] : [])));
export const hasLetter = (latex: string, name: string) => placesOf(readParts(withoutColors(latex)), name).length > 0;

/** c and k when v = c·uᵏ. Only a tidy c, and a k that isn't a fraction. */
function powerOf(v: Expr, u: Expr): { c: number; k: number } | null {
  const points = envs([...new Set([...namesOf(v), ...namesOf(u)])])
    .map((env) => [evaluate(v, env), evaluate(u, env)])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) > 1e-12 && Math.abs(b) > 1e-12);
  const [p, q] = [points[0], points.find((x) => Math.abs(Math.log(Math.abs(x[1] / points[0][1]))) > 1e-6)];
  if (!p || !q) return null;
  const k = Math.round(Math.log(Math.abs(p[0] / q[0])) / Math.log(Math.abs(p[1] / q[1])));
  const c = Math.round((p[0] / p[1] ** k) * 60) / 60;
  return k && Math.abs(k) <= 9 && c && points.every(([a, b]) => Math.abs(a - c * b ** k) < 1e-7 * Math.max(1, Math.abs(a))) ? { c, k } : null;
}

/** Writes a letter instead of a part, everywhere that it is in the equation: x⁴ − 5x² + 6 = 0 is t² − 5t + 6 = 0, t = x². */
export function nameIt(latex: string, range: Range, typed: string): Named {
  const name = typed.trim();
  let root = readParts(withoutColors(latex));
  if (placesOf(root, name).length) throw new NoWay(`האות $${name}$ כבר נמצאת במשוואה. בוחרים אות אחרת`);
  const known: Atom[] = [];
  const u = valueOf(root, range, known);
  if (!u || !namesOf(u).length) throw new NoWay("אות מחליפה ביטוי שיש בו משתנה, למשל x²");
  const part = rowAt(root, range.path).slice(range.from, range.to);
  const own = write(part.length === 1 && part[0].kind === "bracket" && part[0].kids.length === 1 ? part[0].kids[0] : part).trim();
  const letter = variable(name);
  /** t = √x says that x isn't negative, so only values where t exists count. */
  const same = (a: Expr, b: Expr) => {
    const [p, q] = [substitute(a, name, u), substitute(b, name, u)];
    const values = envs([...new Set([...namesOf(p), ...namesOf(q), ...namesOf(u)])]).filter((env) => Number.isFinite(evaluate(u, env))).map((env) => [evaluate(p, env), evaluate(q, env)]);
    return values.some(([v]) => Number.isFinite(v)) && values.every(([v, w]) => (Number.isFinite(v) ? Math.abs(v - w) <= 1e-7 * Math.max(1, Math.abs(v)) : !Number.isFinite(w)));
  };
  /** What stands there is the same expression as before, after the letter goes back to what it is. */
  const swap = (at: Range, by: Expr): boolean => {
    const old = valuesAround(root, at.path, known);
    for (const boxed of [false, true]) {
      const next = put(root, at, by, boxed);
      const now = valuesAround(next.root, at.path, known);
      if (now.length === old.length && now.every((x, i) => (x && old[i] ? same(x, old[i]!) : !x === !old[i]))) {
        root = next.root;
        return true;
      }
    }
    return false;
  };
  if (!swap(range, letter)) throw new NoWay("לא הצלחתי להחליף את החלק הזה בתוך המשוואה");

  /** The places that are c·uᵏ, the longest first. */
  const find = (fits: (x: { c: number; k: number }, at: Range) => boolean): boolean => {
    for (const path of rowsOf(root)) {
      const row = rowAt(root, path);
      for (let from = 0; from < row.length; from++)
        for (let to = row.length; to > from; to--) {
          const at = { path, from, to };
          if (!solid(row[from]) || !solid(row[to - 1])) continue;
          const v = valueOf(root, at, known);
          const is = v && namesOf(v).length && !namesOf(v).includes(name) ? powerOf(v, u) : null;
          if (!is || !fits(is, at)) continue;
          const power = Math.abs(is.k) === 1 ? letter : bin("^", letter, num(Math.abs(is.k)));
          if (swap(at, is.k < 0 ? bin("/", constant(is.c), power) : is.c === 1 ? power : bin("*", constant(is.c), power))) return true;
        }
    }
    return false;
  };
  // the expression itself, then its powers, and then 2^{x+1}, which is 2t
  while (find(({ c, k }) => c === 1 && k === 1));
  while (find(({ c }) => c === 1));
  while (find((_, { path, from, to }) => to === from + 1 && rowAt(root, path)[from].kind === "script"));

  const unknown = byLikelyUnknown(namesOf(u)).find((n) => placesOf(root, n).length) ?? null;
  const line = write(root).replace(new RegExp(`(\\d)\\\\cdot\\s*(?=${name}(?![a-zA-Z]))`, "g"), "$1"); // 5·t is 5t
  return { latex: `${line},\\ ${name}=${own}`, ranges: placesOf(readParts(line), name), left: unknown };
}

/** t = x² where it is written after a comma, as `nameIt` does. */
const GIVEN = /,(?:\s|\\[ ,;:]|\\q?quad)*(\\?[a-zA-Zα-ω]+)\s*=([^,=<>]+)$/;
export function givenIn(latex: string): { name: string; as: string } | null {
  const m = GIVEN.exec(withoutColors(latex));
  if (!m || !/^(?:[a-zA-Z]|\\[a-z]+|[α-ω])$/.test(m[1])) return null;
  try {
    const row = readParts(m[2]);
    const e = valueOf(row, { path: [], from: 0, to: row.length });
    return e && namesOf(e).length && !namesOf(e).includes(m[1]) ? { name: m[1], as: m[2].trim() } : null;
  } catch {
    return null;
  }
}
/** The letter that comes back: x of t = x². */
export function unknownOf(as: string): string {
  const row = readParts(as);
  return byLikelyUnknown(namesOf(valueOf(row, { path: [], from: 0, to: row.length })!))[0];
}

/** t = 2 is x² = 2. null when the letter isn't in the line. */
export function bringBack(latex: string, { name, as }: { name: string; as: string }): string | null {
  const own = givenIn(latex);
  if (own?.name === name) return null; // the line that gives the letter
  // t₁ = 2, t₂ = 3 are two values of the same letter
  const line = withoutColors(latex).replace(new RegExp(`${name.replace("\\", "\\\\")}\\s*_\\s*(?:\\{\\s*\\d\\s*\\}|\\d)`, "g"), `${name} `);
  if (!hasLetter(line, name)) return null;
  // dt isn't d(x²): in an integral the letter goes back by hand
  if (new RegExp(`(?:(?<![a-zA-Z\\\\])d|\\\\mathrm\\{d\\}|\\\\differentialD)\\s*${name.replace("\\", "\\\\")}(?![a-zA-Z])`).test(line)) return null;
  const row = readParts(as);
  return putValue(line, new Map([[name, { tex: as, e: valueOf(row, { path: [], from: 0, to: row.length })! }]])).trim();
}
