import { sameValue } from "../both/tidy";
import { valuesOf } from "../calc/decimals";
import { lettersIn, readTyped } from "../calc/read";
import { bin, evaluate, num, parseExpr, substitute, toNotebook, type Expr } from "../investigate/expr";
import { readParts, withoutColors, write, type Row } from "../math/parts";
import { latexToGgb } from "../solve/latexToGgb";
import { close } from "../steps/common";
import { pieces } from "../units/formula";
import { equationOf, substituted, Undefined, type Read, type Value } from "./substitute";

/** Every solution goes back into the equation it came from: x = 2, x = 3 under x² − 5x + 6 = 0. Pure. */

/** `within`: half of the last digit, when the value is only a decimal one. */
interface Found extends Value { within?: number }
export type Solution = Map<string, Found>;

const NAME = /^(\\?[a-zA-Z]+)(?:_(?:(\w)|\{([\w,]*)\}))?$/;
const nameOf = (tex: string): string | null => {
  try {
    const e = parseExpr(latexToGgb(tex).ggb);
    return e.t === "var" ? e.name : null;
  } catch {
    return null;
  }
};

const APPROX = /^\\(?:approx|simeq)$/;
function found(row: Row, about: boolean): Found[] {
  const tex = write(row).trim();
  const all = valuesOf(tex);
  const [number, digits = "", power = "0"] = /^-?\d*\.?(\d*)(?:\\cdot10\^\{?(-?\d+)\}?)?$/.exec(tex.replace(/\s/g, "")) ?? [];
  return all.map((e) => ({ e, tex: all.length > 1 ? toNotebook(e) : tex, ...(about && number ? { within: 0.5 * 10 ** (Number(power) - digits.length) } : {}) }));
}

/** Unknowns: an equation where one of them is left over can't be checked. Any other letter is a parameter. */
const UNKNOWN = new Set(["x", "y", "z", "t"]);

/** What a line gives, value by value: R_1 is `full` R_{1}, and `letter` R with the index 1. */
interface Given { letter: string; full: string | null; index: string; values: Found[] }
/** The values in a line that is only an answer. null: it isn't one, and x=√(x+6) or y=5−x are equations. */
function givens(latex: string): Given[] | null {
  const out: Given[] = [];
  try {
    for (const row of pieces(readParts(withoutColors(latex)))) {
      const sides: Row[] = [[]];
      const signs: string[] = [];
      for (const p of row) {
        if (p.kind === "relation") { signs.push(p.pieces[0]); sides.push([]); } else sides[sides.length - 1].push(p);
      }
      const point = row[row.length - 1];
      if (!signs.length && point.kind === "bracket" && row.length <= 2) {
        const at = pieces(point.kids[0]);
        if (at.length !== 2) return null;
        out.push(...at.map((x, i) => ({ letter: "xy"[i], full: null, index: "", values: found(x, false) })));
        continue;
      }
      if (!signs.every((s) => s === "=" || APPROX.test(s))) return null;
      const left = write(sides[0]).trim();
      const [, name, one, more] = NAME.exec(left) ?? [];
      const letter = name && nameOf(name);
      // of x = √2 ≈ 1.41 the exact value is the one that is checked
      const values = found(sides[signs.length && 1], APPROX.test(signs[0] ?? ""));
      const last = out[out.length - 1];
      if (signs.length ? !letter : !last) return null;
      out.push(signs.length ? { letter: letter!, full: one || more ? nameOf(left) : null, index: one ?? more ?? "", values } : { ...last, values }); // x = 2, 3
    }
  } catch {
    return null;
  }
  return out.some((g) => g.values.some((v) => lettersIn(v.e).some((x) => x === g.letter || x === g.full || UNKNOWN.has(x)))) ? null : out;
}

/** The solutions in a line: x=2, x=3 or x_{1,2}=±√2, a system x=1, y=2, and points (1,2), (3,4). `isLetter`: R_1 is a letter of the equation, and not the first value of R. */
export function readAnswer(latex: string, isLetter: (full: string) => boolean = () => false): Solution[] | null {
  const all = givens(latex);
  if (!all) return null;
  const named = all.map((g) => ({ ...g, own: g.full !== null && isLetter(g.full) }));
  // x_1=1, x_2=2, y_1=3, y_2=2: the first ones go together
  const byIndex = named.every((g) => g.index && !g.own) && new Set(named.map((g) => g.letter)).size > 1;
  const out: { index: string; of: Map<string, Found[]> }[] = [];
  for (const { letter, full, own, index, values } of named) {
    const name = own ? full! : letter;
    let to = byIndex ? out.find((s) => s.index === index) : out[out.length - 1];
    if (!to || (!byIndex && to.of.has(name))) out.push((to = { index, of: new Map() }));
    to.of.set(name, values);
  }
  // with ± there are two solutions, and in a system the signs go together
  return out.flatMap(({ of }) => Array.from({ length: Math.max(...[...of.values()].map((v) => v.length)) }, (_, i) => new Map([...of].map(([k, v]) => [k, v[i] ?? v[0]]))));
}

/** A paragraph that begins another exercise, or a part of one. */
export const startsExercise = (source: string) => /(?:^|\n)\s*(?:[א-ת]['׳]?[.)]|\(?\d+[.)]|תרגיל|שאלה|דוגמה|סעיף|פתר|מצא|חשב|נתו)|אין פתרון/.test(source);
export const NONE_FOUND = /אין פתרון|\\(?:emptyset|varnothing)/;

const flat = (tex: string) => tex.replace(/\\left|\\right|[\s{}]/g, "");
/** x−1=−3 under |x−1|=3, or x+3=0 under (x−2)(x+3)=0: one case of an equation that is higher. */
const isCase = (line: readonly Read[], above: readonly string[]) =>
  line.some((r) => r.sides.some((s) => /.[+-]./.test(s.tex) && above.some((x) => flat(x).includes(flat(s.tex)))));

/** Equations of which one that holds is enough: x−2=0 או x−3=0. */
type Either = Read[];
const equationsIn = (latex: string): Read[] => {
  try {
    return pieces(readParts(withoutColors(latex))).flatMap((p) => equationOf(write(p)) ?? []);
  } catch {
    return [];
  }
};
/** The equations that a solution goes into, from the lines above it, the nearest first: the first line of the same exercise, which ends where another answer about the letter begins. */
export function originalOf(rows: readonly string[], names: ReadonlySet<string>, read: (latex: string) => Solution[] | null): Either[] {
  const lines: Read[][] = [];
  const texts: string[] = [];
  for (const [i, latex] of rows.entries()) {
    const nothing = NONE_FOUND.test(latex);
    if (nothing || read(latex)?.some((s) => [...s.keys()].some((n) => names.has(n)))) {
      if (lines.length ? isCase(lines[0], rows.slice(i + 1)) : !nothing) continue; // also x = 4/2 and then x = 2
      break;
    }
    const own = equationsIn(latex).filter((r) => r.letters.some((x) => names.has(x)) && !r.letters.some((x) => UNKNOWN.has(x) && !names.has(x)));
    if (own.length) { lines.unshift(own); texts.unshift(latex); }
  }
  // a system that was written line after line
  let use = 1;
  while (lines.slice(0, use).flat().length < names.size && use < lines.length) use++;
  return lines.slice(0, use).flatMap((own, i) => (names.size === 1 && !texts[i].includes("\\begin") ? [own] : own.map((r) => [r])));
}

const WHOLE = ["k", "n", "m"];
/** With letters in it: is it true for every value of them? k, n and m that came with the solution are whole numbers. null: it depends on a letter that the solution says nothing about. */
function always({ sides, letters }: Read, solution: Solution): boolean | null {
  const all = [...solution].reduce((d, [k, v]) => substitute(d, k, v.e), bin("-", sides[0].e, sides[1].e));
  const whole = lettersIn(all).filter((x) => WHOLE.includes(x) && !letters.includes(x));
  const at = [-1, 0, 1, 2].map((n) => whole.reduce<Expr>((d, x) => substitute(d, x, num(n)), all));
  if (at.every((d) => sameValue(d, num(0)))) return true;
  const told = new Set([...solution.values()].flatMap((v) => lettersIn(v.e)));
  const open = lettersIn(all).filter((x) => !told.has(x));
  // a+2=a+3 is false for every a
  return open.length && !sameValue(at[0], open.reduce<Expr>((d, x) => substitute(d, x, bin("+", { t: "var", name: x }, num(1))), at[0])) ? null : false;
}
/** How far the two sides may be from each other because the solution was rounded. */
function room({ sides }: Read, solution: Solution): number {
  const gap = (by: number) => {
    const env = Object.fromEntries([...solution].map(([k, v]) => [k, evaluate(v.e, {}) + by * (v.within ?? 0)]));
    return evaluate(sides[0].e, env) - evaluate(sides[1].e, env);
  };
  const [at, ...around] = [0, -1, 1].map(gap);
  return 1.2 * Math.max(0, ...around.map((y) => Math.abs(y - at)).filter(Number.isFinite));
}

const OUT = "\\quad\\text{✗ נפסל}";
/** A line for each solution: x = 2: 2² − 5·2 + 6 = 0 ✓ */
function checkLines(equations: readonly Either[], solutions: readonly Solution[]): string[] {
  return solutions.map((s) => {
    const head = [...s].map(([k, v]) => `${toNotebook(readTyped(k, "any"))}${v.within ? "\\approx " : "="}${v.tex}`).join(",\\ ");
    const about = [...s.values()].some((v) => v.within);
    const check = (eq: Read): { line: string; holds: boolean | null } => {
      try {
        const allowed = about ? room(eq, s) : 0;
        const { line, holds } = substituted(eq, new Map([...s].filter(([k]) => eq.letters.includes(k))), (x, y) => close(x, y) || Math.abs(x - y) <= allowed);
        if (holds !== null) return { line, holds };
        const all = always(eq, s);
        return { line: all ? `${line}\\ \\checkmark` : line, holds: all };
      } catch (e) {
        if (!(e instanceof Undefined)) throw e;
        return { line: `\\text{${e.message}}`, holds: false };
      }
    };
    const done = equations.map((either) => {
      const all = either.map(check);
      const good = all.find((x) => x.holds) ?? all.find((x) => x.holds === null);
      return good ? good.line : all.map((x) => x.line).join(",\\quad ") + OUT;
    });
    return `${head}:\\quad ${done.join(",\\quad ")}`;
  });
}

/** The check of an answer against the lines above it, the nearest first. null: it isn't an answer, or it's not known what it answers. */
export function checkAnswer(answer: string, above: Iterable<string>): string[] | null {
  if (!givens(answer)) return null;
  const rows = [...above];
  /** The nearest equation with the letter says if the index is a part of its name. */
  const isLetter = (full: string) => {
    for (const row of rows) {
      if (givens(row)) continue;
      const letters = equationsIn(row).flatMap((r) => r.letters);
      if (letters.includes(full)) return true;
      if (letters.includes(full.split("_")[0])) return false;
    }
    return false;
  };
  const read = (latex: string) => readAnswer(latex, isLetter);
  const solutions = read(answer)!;
  const equations = originalOf(rows, new Set(solutions.flatMap((s) => [...s.keys()])), read);
  // i isn't a parameter, and complex numbers have a tool of their own
  if (!equations.length || [...solutions.flatMap((s) => [...s.values()].flatMap((v) => lettersIn(v.e))), ...equations.flat().flatMap((r) => r.letters)].includes("i")) return null;
  try {
    return checkLines(equations, solutions);
  } catch {
    return null;
  }
}
