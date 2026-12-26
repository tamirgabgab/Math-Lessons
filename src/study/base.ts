import { readFunction } from "../investigate/investigate";
import { constant, hasVariable } from "../analysis/poly";
import { simplify } from "../analysis/simplify";
import { bin, derive, evaluate, num, parseExpr, substitute, type Expr } from "../investigate/expr";
import { findRoots, samplePoints } from "../investigate/numeric";
import { latexToGgb } from "../solve/latexToGgb";
import { isArc } from "../steps/arcs";
import { at, isLong, Notes, NoWay, parts, tex } from "../steps/common";
import { ALL, conditions, domainStep, edges, solveIt } from "../steps/equation";
import { written } from "../steps/radical";
import { sortRoots, type Root } from "../steps/sets";
import { Angles, hasWave } from "../trig/angles";
import { Solver } from "../trig/solve";
import { exactly } from "./exactly";

/** A function with its domain, for every solver of this folder. */
export interface Fun {
  f: Expr;
  v: string;
  name: string;
  /** f(x), or y */
  head: string;
  trig: boolean;
  range: { lo: Root; hi: Root; closed: boolean } | null;
  defined: (x: number) => boolean;
  /** The finite points where the domain is cut. The ends of the range are among them. */
  cuts: Root[];
  value: (x: number) => number;
}

export const number = (raw: string, name: string): Root => {
  let expr: Expr;
  try {
    // typed by hand: ln(2), sqrt(3), 2pi
    const s = raw.trim().replace(/π/g, "\\pi ").replace(/√\s*(\d+)/g, "\\sqrt{$1}").replace(/(?<![\\a-z])sqrt\s*\(([^()]*)\)/g, "\\sqrt{$1}").replace(/(?<![\\a-z])(pi|ln)(?![a-z])/g, "\\$1 ");
    expr = parseExpr(latexToGgb(s).ggb);
  } catch {
    throw new NoWay(`לא הצלחתי לקרוא את ${name}`);
  }
  if (hasVariable(expr) || !Number.isFinite(evaluate(expr, {}))) throw new NoWay(`${name}: צריך להיות מספר`);
  const value = evaluate(expr, {});
  const w = written(value);
  return { expr: w.exact ? w.expr : exactly(value, [expr]) ?? w.expr, value };
};

/** Reads f(x) = …; the ends of the range are typed apart. */
export function readFun(latex: string, range: { from: string; to: string; closed: boolean } | null = null): Fun {
  const read = readFunction(latex);
  if (read.parameters.length) throw new NoWay(`יש כאן אות נוספת (${read.parameters.join(", ")}). צריך להציב בה מספר. כדי למצוא אותה לפי משיק או נקודת קיצון יש את הכלי "משיקים ושטחים"`);
  const { expr: f, v, name } = read;
  if (!hasVariable(f)) throw new NoWay("זו פונקציה קבועה, ואין מה לחקור");
  const ends = range && { lo: number(range.from, "תחילת התחום"), hi: number(range.to, "סוף התחום"), closed: range.closed };
  if (ends && ends.lo.value >= ends.hi.value) throw new NoWay("הקצה השמאלי של התחום צריך להיות קטן מהימני");
  if (read.trig && !ends) throw new NoWay("בפונקציה טריגונומטרית צריך לבחור תחום, למשל מ-0 עד 2π");
  const inner = domainStep(f, v, new Notes()).holds;
  const inRange = (x: number) => !ends || (x > ends.lo.value - 1e-9 && x < ends.hi.value + 1e-9 && (ends.closed || (x > ends.lo.value + 1e-9 && x < ends.hi.value - 1e-9)));
  const fun: Fun = { f, v, name, head: name === "y" ? "y" : `${name}(${v})`, trig: read.trig, range: ends, defined: (x) => inner(x) && inRange(x), cuts: [], value: (x) => at(f, v, x) };
  const list = conditions(f);
  const cuts = read.trig ? list.flatMap((c) => zerosOf(c.e, fun, new Notes()).roots) : edges(list, v);
  if (!cuts) throw new NoWay("לא הצלחתי למצוא את תחום ההגדרה");
  // √x/(x + 1): −1 is far outside the domain, so nothing happens there
  const beside = (x: number) => [x, x - 1e-6 * (1 + Math.abs(x)), x + 1e-6 * (1 + Math.abs(x))].some(inner);
  fun.cuts = sortRoots([...cuts.filter((c) => beside(c.value) && (!ends || (c.value > ends.lo.value - 1e-9 && c.value < ends.hi.value + 1e-9))), ...(ends ? [ends.lo, ends.hi] : [])]);
  return fun;
}

/** All the zeros of e that a student would look for, with the way to them. `complete` is false when numbers find another one. */
export function zerosOf(e: Expr, fun: Fun, notes: Notes, right: Expr = num(0)): { roots: Root[]; complete: boolean } {
  const { v, range } = fun;
  const inRange = (x: number) => !range || (x > range.lo.value - 1e-9 && x < range.hi.value + 1e-9);
  const D = bin("-", e, right);
  let roots: Root[] | null = null;
  if (hasWave(e) || hasWave(right)) {
    roots = notes.attempt(() => {
      try {
        const A = new Angles("rad");
        const s = new Solver(A, v);
        const found = s.solve(A.read(e), A.read(right));
        if (found === "all") return [];
        notes.steps.push(...s.notes.steps);
        const out: Root[] = [];
        for (const f of found) for (let k = Math.ceil((range!.lo.value - 1e-9 - f.at) / f.every); f.at + k * f.every <= range!.hi.value + 1e-9 && out.length < 60; k++) out.push(rootAt(f.at + k * f.every));
        return sortRoots(out);
      } catch {
        return null;
      }
    });
    if (!roots) {
      roots = numeric();
      notes.aside("אין דרך אלגברית פשוטה. הפתרונות בתחום נמצאו בחישוב מספרי", roots.length ? roots.map((r) => `${v}${r.approx ? "\\approx " : "="}${tex(r.expr)}`).join(",\\ ") : `${v}\\in\\varnothing`);
    } else if (roots.length) notes.aside("הפתרונות בתחום", `${v}=${roots.map((r) => tex(r.expr)).join(",\\ ")}`);
    else notes.tell("אין פתרון בתחום.");
  } else {
    // x − 2arctan x = 0 has no algebra
    const found = parts(e, isArc).length ? notes.attempt(() => { try { return solveIt(e, right, v, notes); } catch { return null; } }) ?? unsolved() : solveIt(e, right, v, notes);
    if (found === ALL) throw new NoWay("הביטוי מתאפס בכל מקום");
    roots = sortRoots(found.filter((r) => inRange(r.value)));
  }
  const real = roots.filter((r) => { const y = at(D, v, r.value); return !Number.isFinite(y) || Math.abs(y) < 1e-6 * (1 + Math.abs(at(right, v, r.value)) + Math.abs(r.value)); });
  const seen = numeric();
  return { roots: real, complete: seen.every((s) => real.some((r) => Math.abs(r.value - s.value) < 1e-4 * (1 + Math.abs(s.value)))) };

  function unsolved(): Root[] {
    const found = numeric();
    notes.aside("אין דרך אלגברית פשוטה. הפתרונות נמצאו בחישוב מספרי", found.length ? found.map((r) => `${v}${r.approx ? "\\approx " : "="}${tex(r.expr)}`).join(",\\ ") : `${v}\\in\\varnothing`);
    return found;
  }
  function numeric(): Root[] {
    const d = derive(D, v);
    const [lo, hi] = range ? [range.lo.value, range.hi.value] : [-Infinity, Infinity];
    const xs = findRoots((x) => at(D, v, x), (x) => at(d, v, x), samplePoints(lo, hi));
    const ends = range ? [lo, hi].filter((x) => Math.abs(at(D, v, x)) < 1e-9) : [];
    return sortRoots([...xs, ...ends].map(rootAt));
  }
}
export const rootAt = (x: number): Root => { const w = written(Math.abs(x) < 1e-12 ? 0 : x); return { expr: w.expr, value: x, ...(w.exact ? {} : { approx: true }) }; };

/** f at a point, exactly when it can be written. */
export function valueAt(f: Expr, v: string, x: Root): Root {
  const y = at(f, v, x.value);
  const short = written(Math.abs(y) < 1e-11 ? 0 : y);
  if (short.exact) return { expr: short.expr, value: y };
  if (!x.approx) {
    const known = exactly(y, [substitute(f, v, x.expr)]);
    if (known) return { expr: known, value: y };
    try {
      const e = simplify(substitute(f, v, x.expr), {});
      const t = tex(e);
      if (!isLong(t) && t.length < 60 && Math.abs(evaluate(e, {}) - y) < 1e-9 * (1 + Math.abs(y))) return { expr: e, value: y };
    } catch {
      // the rounded value is enough
    }
  }
  return { expr: num(Number(y.toFixed(4))), value: y, approx: true };
}
export const eq = (r: Root) => `${r.approx ? "\\approx " : "="}${tex(r.expr)}`;
export const pointTex = (x: Root, y: Root) => `\\left(${tex(x.expr)},\\ ${tex(y.expr)}\\right)`;

/** f with the number written in place of x, before anything is calculated: 2·(−1)³ − 3. */
export function plugged(f: Expr, v: string, x: Root): string {
  const s = tex(x.expr);
  const boxed = `\\left(${s}\\right)`;
  const names = tex(f);
  // a digit before the number needs a dot between them
  return names
    .replace(new RegExp(`(\\d|\\})?(\\s*)(?<![\\\\a-zA-Z])${v}(?![a-zA-Z])`, "g"), (whole, before: string | undefined, _gap: string, i: number) => {
      const powered = names[i + whole.length] === "^";
      const inside = /^-|[+\-/]|\\frac/.test(s) || (powered && !/^\d+$/.test(s)) ? boxed : s;
      return before && /\d/.test(before) ? `${before}\\cdot ${inside}` : `${before ?? ""} ${inside}`;
    })
    .replaceAll(`\\sqrt{ ${boxed}}`, `\\sqrt{${s}}`);
}
export const exactNumber = (x: number) => constant(x);
