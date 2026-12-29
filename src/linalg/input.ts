import { setting, type El, type Numbers, type Setting } from "./cases";
import { combination, fractions, type Frac } from "./field";
import { matrixTex, vectorTex } from "./matrix";
import { equationsIn, gridFromText, gridsIn, linearForm, plainMath, readValue, unknownsOf, type Grid } from "./read";

/** What the grid holds. `names`: the unknowns, when it came from equations. */
export interface GridValue extends Grid {
  names?: string[];
}
export const LIMIT = { rows: 6, columns: 7 };

function fits<G extends GridValue>(g: G): G {
  if (g.cells.length > LIMIT.rows || g.cells[0].length > LIMIT.columns) throw new Error(`הכלי מתאים למטריצה עד ${LIMIT.rows}×${LIMIT.columns}`);
  return g;
}

/** Equations, one in a line → the augmented matrix. */
export function systemGrid(numbers: Numbers, source: string): GridValue {
  const lines = equationsIn(source).map((l) => l.split("="));
  if (!lines.length || lines.some((l) => l.length !== 2 || !l[0].trim() || !l[1].trim())) throw new Error("כותבים משוואה בכל שורה, למשל 2x+y=3");
  const names = unknownsOf(lines.flat());
  if (!names.length) throw new Error("לא מצאתי נעלמים. הנעלמים הם x, y, z, w או x1, x2 וכן הלאה");
  const s = setting(numbers, lines.flat(), names);
  const cells = lines.map(([left, right]) => {
    const row = linearForm(s.F, `${left}-(${right})`, names, s.letters);
    return [...row.slice(0, -1), s.F.neg(row[names.length])].map((x) => plainMath(s.F.tex(x)).replace(/\(\((\d+)\)\/\((\d+)\)\)/g, "$1/$2"));
  });
  return fits({ cells, bar: true, names });
}
/** A matrix or a system from LaTeX or from text that was pasted. null: nothing of the kind is there. */
export function gridFrom(numbers: Numbers, source: string): GridValue | null {
  const found = gridsIn(source)[0];
  if (found) return fits({ ...found, cells: found.cells.map((r) => r.map((c) => c.replace(/\(\((-?\w+)\)\/\((\w+)\)\)/g, "$1/$2"))) });
  if (source.includes("=") && unknownsOf(equationsIn(source)).length) return systemGrid(numbers, source);
  if (source.includes("\\")) return null;
  const text = gridFromText(source);
  return text && fits(text);
}
/** Can the tools open this equation? Used for the button of an equation on the board. */
export function holdsMatrix(latex: string): boolean {
  if (gridsIn(latex).length) return true;
  const lines = equationsIn(latex);
  if (lines.length < 2 || !lines.every((l) => l.split("=").length === 2)) return false;
  try {
    systemGrid("R", latex);
    return true;
  } catch {
    return false;
  }
}

/** The system in equations, as LaTeX. */
export function systemTex(F: Setting["F"], M: El[][], names: readonly string[]): string {
  const n = names.length;
  return `\\left\\{\\begin{array}{l} ${M.map((r) => `${combination(F, r.slice(0, n), names)} = ${r.length > n ? F.tex(r[n]) : 0}`).join(" \\\\ ")} \\end{array}\\right.`;
}

// ---------- vectors ----------

export type Space = "tuple" | "poly" | "matrix";
const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const topLevel = (text: string): string[] => {
  const out = [""];
  let depth = 0;
  for (const ch of text) {
    if ("([{".includes(ch)) depth++;
    if (")]}".includes(ch)) depth--;
    if (ch === "," && !depth) out.push("");
    else out[out.length - 1] += ch;
  }
  return out.map((t) => t.trim());
};
/** (1, 2, 3) or 1, 2, 3 or 1 2 3 */
export function components(line: string): string[] {
  let s = plainMath(line).replace(/^\w\s*=\s*/, "");
  if (/^\(.*,.*\)$/.test(s) && topLevel(s).length === 1) s = s.slice(1, -1);
  return s.includes(",") ? topLevel(s) : s.split(/\s+/);
}

export interface VectorSet {
  s: Setting;
  sets: El[][][];
  write: (v: readonly El[]) => string;
  dim: number;
  /** How many columns a matrix has. */
  columns: number;
}
const cellsOf = (space: Space, t: string): string[][] => (space === "tuple" ? [components(t)] : (gridsIn(t)[0]?.cells ?? t.split(";").map(components)));
/** Several lists of vectors of the same space, a vector in each line. Everything is turned into coordinates. `ready`: numbers that are shared with another space. */
export function readVectors(numbers: Numbers, space: Space, texts: readonly string[], names: readonly string[], ready?: Setting): VectorSet {
  const all = texts.map(lines);
  all.forEach((l, i) => {
    if (!l.length) throw new Error(`חסרים וקטורים: ${names[i]}`);
    if (l.length > 6) throw new Error("אפשר להכניס עד 6 וקטורים");
  });
  if (space === "poly") {
    const s = ready ?? setting(numbers, all.flat(), ["x"]);
    const X = fractions(s.F, "x");
    const letters = { ...Object.fromEntries(Object.entries(s.letters).map(([k, v]) => [k, { n: [v], d: [s.F.one] }])), x: { n: [s.F.zero, s.F.one], d: [s.F.one] }, ...(s.F.i !== undefined ? { i: { n: [s.F.i], d: [s.F.one] } } : {}) } as Record<string, Frac<El>>;
    const polys = all.map((l) => l.map((t) => {
      const p = readValue(X, t, letters);
      if (p.d.length > 1) throw new Error(`${t} אינו פולינום`);
      return [...p.n];
    }));
    const dim = Math.max(1, ...polys.flat().map((p) => p.length));
    if (dim > 6) throw new Error("הכלי מתאים לפולינומים עד מעלה 5");
    const powers = Array.from({ length: dim }, (_, k) => (k === 0 ? "" : k === 1 ? "x" : `x^{${k}}`));
    return { s, dim, columns: dim, sets: polys.map((l) => l.map((p) => [...p, ...Array(dim - p.length).fill(s.F.zero)])), write: (v) => combination(s.F, v, powers) };
  }
  const cells = all.map((l) => l.map((t) => cellsOf(space, t)));
  const flat = cells.flat();
  const [rows, columns] = [flat[0].length, flat[0][0].length];
  if (flat.some((m) => m.length !== rows || m.some((r) => r.length !== columns))) throw new Error(space === "tuple" ? "לכל הווקטורים צריך להיות אותו מספר רכיבים" : "כל המטריצות צריכות להיות באותו גודל. כותבים ‎1 2; 3 4");
  if (rows * columns > 6) throw new Error("הכלי מתאים לעד 6 רכיבים");
  const s = ready ?? setting(numbers, flat.flat(2));
  const sets = cells.map((l) => l.map((m) => m.flat().map(s.read)));
  return { s, sets, dim: rows * columns, columns, write: (v) => (space === "tuple" ? vectorTex(s.F, v) : matrixTex(s.F, Array.from({ length: rows }, (_, i) => v.slice(i * columns, (i + 1) * columns)))) };
}
/** The two spaces of a map. The degree of the polynomials is chosen, because 1 and x are also polynomials of degree 2. */
export function readSides(numbers: Numbers, sides: readonly { space: Space; text: string; name: string; degree: number }[]) {
  const typed = sides.flatMap((x) => lines(x.text).flatMap((l) => (x.space === "poly" ? [l] : cellsOf(x.space, l).flat())));
  const s = setting(numbers, typed, sides.some((x) => x.space === "poly") ? ["x"] : []);
  const read = sides.map((x) => {
    const set = readVectors(numbers, x.space, [x.text], [x.name], s);
    if (x.space !== "poly") return set;
    const dim = x.degree + 1;
    if (set.dim > dim) throw new Error(`${x.name}: יש כאן פולינום ממעלה גבוהה מ-${x.degree}`);
    return { ...set, dim, columns: dim, sets: set.sets.map((l) => l.map((v) => [...v, ...Array(dim - v.length).fill(s.F.zero)] as El[])) };
  });
  return {
    s,
    sets: read.map((x) => x.sets[0]),
    /** The spaces, written with the numbers of one case. */
    sides: (F: Setting["F"]) => read.map((set, i) => ({ space: sides[i].space, dim: set.dim, columns: set.columns, write: writeIn(sides[i].space, F, set) })),
  };
}
/** The same set, written with the numbers of one case. */
export const writeIn = (space: Space, F: Setting["F"], { dim, columns }: VectorSet): VectorSet["write"] => {
  if (space === "tuple") return (v) => vectorTex(F, v);
  if (space === "poly") return (v) => combination(F, v, Array.from({ length: dim }, (_, k) => (k === 0 ? "" : k === 1 ? "x" : `x^{${k}}`)));
  return (v) => matrixTex(F, Array.from({ length: v.length / columns }, (_, i) => v.slice(i * columns, (i + 1) * columns)));
};

/** T(x,y,z) = (x+y, 2z) → the letters and the components. */
export function readMap(source: string): { names: string[]; parts: string[] } {
  const text = plainMath(source.replace(/\\(?:to|mapsto|rightarrow)(?![a-z])/g, "=").replace(/→|->/g, "=")).replace(/\s+/g, "");
  const m = /^[A-Z]?\(([^()]*)\)=(.+)$/.exec(text);
  if (!m) throw new Error("כותבים את ההעתקה כך: T(x,y,z) = (x+y, 2z)");
  const names = m[1].split(",").map((n) => n.replace(/^([a-z])(\d)$/i, "$1_$2"));
  if (names.some((n) => !/^[a-z](_\w)?$/i.test(n)) || new Set(names).size !== names.length) throw new Error("בסוגריים של T כותבים משתנים שונים, למשל T(x,y,z)");
  const parts = components(m[2]);
  if (names.length > 6 || parts.length > 6) throw new Error("הכלי מתאים לעד 6 משתנים ו-6 רכיבים");
  return { names, parts };
}
export function mapMatrix(numbers: Numbers, source: string, more: readonly string[] = []): { s: Setting; A: El[][] } {
  const { names, parts } = readMap(source);
  const s = setting(numbers, [...parts, ...more], names);
  const A = parts.map((p) => {
    const row = linearForm(s.F, p, names, s.letters);
    if (!s.F.isZero(row[names.length])) throw new Error(`ההעתקה לא לינארית: ברכיב ${p} יש קבוע, ולכן T(0) ≠ 0`);
    return row.slice(0, -1);
  });
  return { s, A };
}

