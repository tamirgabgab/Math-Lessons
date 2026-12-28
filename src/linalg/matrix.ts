import { div, joinTerms, sub, times1, type Field } from "./field";

export type Matrix<T> = readonly (readonly T[])[];

export const identity = <T>(F: Field<T>, n: number): T[][] => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? F.one : F.zero)));
export const transpose = <T>(M: Matrix<T>): T[][] => (M[0] ?? []).map((_, j) => M.map((r) => r[j]));
export const dot = <T>(F: Field<T>, a: readonly T[], b: readonly T[]) => a.reduce((s, x, i) => F.add(s, F.mul(x, b[i])), F.zero);
export const multiply = <T>(F: Field<T>, A: Matrix<T>, B: Matrix<T>): T[][] => { const columns = transpose(B); return A.map((r) => columns.map((c) => dot(F, r, c))); };
export const beside = <T>(A: Matrix<T>, B: Matrix<T>): T[][] => A.map((r, i) => [...r, ...B[i]]);
export const equal = <T>(F: Field<T>, A: Matrix<T>, B: Matrix<T>) => A.length === B.length && A.every((r, i) => r.length === B[i].length && r.every((x, j) => F.isZero(sub(F, x, B[i][j]))));
export const isZeroRow = <T>(F: Field<T>, r: readonly T[]) => r.every(F.isZero);

// ---------- row operations ----------

/** k·Rᵢ, a swap, or k·Rᵢ + m·Rⱼ. Rows are counted from 0. */
export type RowOp<T> = { t: "swap"; i: number; j: number } | { t: "scale"; i: number; k: T } | { t: "add"; i: number; j: number; k: T; m: T };

export function applyOp<T>(F: Field<T>, M: Matrix<T>, op: RowOp<T>): T[][] {
  return M.map((row, r) => {
    if (op.t === "swap") return [...M[r === op.i ? op.j : r === op.j ? op.i : r]];
    if (r !== op.i) return [...row];
    return op.t === "scale" ? row.map((x) => F.mul(op.k, x)) : row.map((x, c) => F.add(F.mul(op.k, x), F.mul(op.m, M[op.j][c])));
  });
}
export function opTex<T>(F: Field<T>, op: RowOp<T>): string {
  const R = (i: number) => `R_{${i + 1}}`;
  if (op.t === "swap") return `${R(op.i)}\\leftrightarrow ${R(op.j)}`;
  if (op.t === "scale") return times1(F.tex(op.k, true), R(op.i));
  return joinTerms([times1(F.tex(op.k, true), R(op.i)), times1(F.tex(op.m, true), R(op.j))]);
}

/** What the teacher types: R2-3R1, R1<->R3, R2/5, 2R3, R2-(a+1)R1. */
export function readOp<T>(F: Field<T>, source: string, rows: number, read: (s: string) => T): RowOp<T> {
  const bad = new Error("לא הצלחתי לקרוא את הפעולה. דוגמאות: ‎R2-3R1, ‎R1<->R3, ‎R2/5, ‎2R3");
  const s = source.toUpperCase() === source ? source : source.replace(/r(?=_?\{?\d)/g, "R");
  const text = s.replace(/\s+/g, "").replace(/R_?\{?(\d+)\}?/g, "R$1").replace(/−/g, "-");
  const row = (n: string) => {
    const i = Number(n) - 1;
    if (i < 0 || i >= rows) throw new Error(`אין במטריצה שורה ${n}`);
    return i;
  };
  const swap = /^R(\d+)(?:<->|<>|↔|<=>|\\leftrightarrow)R(\d+)$/.exec(text);
  if (swap) {
    const [i, j] = [row(swap[1]), row(swap[2])];
    if (i === j) throw bad;
    return { t: "swap", i, j };
  }
  const target = /^R(\d+)(?:->|→|=|:=|\\to)(.+)$/.exec(text);
  const body = target ? target[2] : text;
  // signs that are outside brackets split the terms
  const terms: string[] = [];
  let depth = 0;
  for (const ch of body) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (!terms.length || (!depth && (ch === "+" || ch === "-") && !/[*/(+-]$/.test(terms[terms.length - 1]))) terms.push(ch);
    else terms[terms.length - 1] += ch;
  }
  const parsed = terms.map((term) => {
    const m = /^([+-]?)(.*?)\*?R(\d+)(?:\/(.+))?$/.exec(term);
    if (!m || /R/.test(m[2])) throw bad;
    let k = m[2] ? read(m[2]) : F.one;
    if (m[4]) k = div(F, k, read(m[4]));
    return { row: row(m[3]), k: m[1] === "-" ? F.neg(k) : k };
  });
  const i = target ? row(target[1]) : parsed[0]?.row;
  const main = parsed.filter((p) => p.row === i);
  const other = parsed.filter((p) => p.row !== i);
  if (main.length !== 1 || other.length > 1) throw bad;
  if (F.isZero(main[0].k)) throw new Error("אי אפשר לכפול שורה ב-0, כי אז הולך לאיבוד מידע");
  return other.length ? { t: "add", i, j: other[0].row, k: main[0].k, m: other[0].k } : { t: "scale", i, k: main[0].k };
}

// ---------- reduction ----------

export interface Reduction<T> {
  ops: RowOp<T>[];
  matrix: T[][];
  /** One short sentence in Hebrew, with $formulas$. */
  why: string;
}
export type Goal = "echelon" | "canonical";

/**
 * What a student should do next, or null when the matrix has the wanted form. Rows are cleared a column at a time.
 * `columns`: only these are reduced (the rest is a right-hand side). `adds`: without multiplying a row, for a determinant.
 */
export function nextStep<T>(F: Field<T>, M: Matrix<T>, goal: Goal, columns = M[0].length, adds = false): Reduction<T> | null {
  const run = (ops: RowOp<T>[], why: string): Reduction<T> => ({ ops, matrix: ops.reduce<T[][]>((m, op) => applyOp(F, m, op), M.map((r) => [...r])), why });
  const pivots: [number, number][] = [];
  let top = 0;
  for (let c = 0; c < columns && top < M.length; c++) {
    const rows = M.map((_, i) => i).filter((i) => i >= top && !F.isZero(M[i][c]));
    if (!rows.length) continue;
    const below = rows.filter((i) => i > top);
    const dirty = below.length > 0;
    if (F.isZero(M[top][c]) || dirty) {
      const best = [...rows].sort((a, b) => Number(easy(F, M, b, c, rows)) - Number(easy(F, M, a, c, rows)) || level(F, M[a][c]) - level(F, M[b][c]) || a - b)[0];
      const better = () => !easy(F, M, top, c, rows) && (easy(F, M, best, c, rows) || level(F, M[best][c]) < level(F, M[top][c]));
      if (best !== top && (F.isZero(M[top][c]) || better())) {
        const why = F.isZero(M[top][c]) ? `בשורה ${top + 1} יש 0 בעמודה ${c + 1}, ולכן מחליפים שורות` : `מעבירים למעלה את $${F.tex(M[best][c], true)}$, כי נוח יותר לאפס בעזרתו`;
        return run([{ t: "swap", i: top, j: best }], why);
      }
      const p = M[top][c];
      return run(
        below.map((i) => ({ t: "add", i, j: top, k: F.one, m: F.neg(div(F, M[i][c], p)) })),
        `מאפסים את עמודה ${c + 1} מתחת לאיבר הפותח $${F.tex(p, true)}$${depends(F, p) ? `. מניחים ש-$${F.tex(p, true)} \\ne 0$` : ""}`,
      );
    }
    pivots.push([top, c]);
    top++;
  }
  if (goal === "echelon" || adds) return null;
  const scale = pivots.filter(([i, c]) => !F.isZero(sub(F, M[i][c], F.one)));
  if (scale.length) {
    const unsure = scale.map(([i, c]) => M[i][c]).filter((p) => depends(F, p));
    return run(scale.map(([i, c]) => ({ t: "scale", i, k: F.inv(M[i][c]) })), `${scale.length === 1 ? `מחלקים את שורה ${scale[0][0] + 1} באיבר הפותח שלה` : "מחלקים כל שורה באיבר הפותח שלה"}, כדי לקבל 1${unsure.length ? `. מניחים ש-$${unsure.map((p) => `${F.tex(p, true)} \\ne 0`).join(",\\ ")}$` : ""}`);
  }
  for (const [i, c] of [...pivots].reverse()) {
    const above = M.map((_, r) => r).filter((r) => r < i && !F.isZero(M[r][c]));
    if (above.length) return run(above.map((r) => ({ t: "add", i: r, j: i, k: F.one, m: F.neg(M[r][c]) })), `מאפסים את עמודה ${c + 1} מעל ה-1 הפותח`);
  }
  return null;
}
/** Does the pivot divide the whole column without fractions? */
const easy = <T>(F: Field<T>, M: Matrix<T>, pivot: number, c: number, rows: readonly number[]) => rows.every((i) => !F.tex(div(F, M[i][c], M[pivot][c])).includes("\\frac"));
const level = <T>(F: Field<T>, x: T) => Math.floor(F.weight(x));
/** Does the number depend on a parameter? */
const depends = <T>(F: Field<T>, x: T) => /[a-zA-Z]/.test(F.tex(x).replace(/\\[a-z]+/g, "").replace(/i/g, F.i !== undefined ? "" : "i"));

export function reduceAll<T>(F: Field<T>, M: Matrix<T>, goal: Goal, columns?: number, adds = false): Reduction<T>[] {
  const out: Reduction<T>[] = [];
  for (let now = M; out.length < 60; ) {
    const step = nextStep(F, now, goal, columns, adds);
    if (!step) return out;
    out.push(step);
    now = step.matrix;
  }
  throw new Error("המטריצה גדולה מדי לדירוג בצעדים");
}

/** The canonical form and its pivot columns. */
export function rref<T>(F: Field<T>, M: Matrix<T>, onPivot?: (p: T) => void): { R: T[][]; pivots: number[] } {
  const R = M.map((r) => [...r]);
  const pivots: number[] = [];
  for (let c = 0; c < (R[0]?.length ?? 0) && pivots.length < R.length; c++) {
    const top = pivots.length;
    const rows = R.map((_, i) => i).filter((i) => i >= top && !F.isZero(R[i][c]));
    if (!rows.length) continue;
    const best = rows.reduce((a, b) => (F.weight(R[b][c]) < F.weight(R[a][c]) ? b : a));
    [R[top], R[best]] = [R[best], R[top]];
    onPivot?.(R[top][c]);
    const k = F.inv(R[top][c]);
    R[top] = R[top].map((x) => F.mul(k, x));
    R.forEach((row, i) => {
      if (i === top || F.isZero(row[c])) return;
      const m = row[c];
      R[i] = row.map((x, j) => sub(F, x, F.mul(m, R[top][j])));
    });
    pivots.push(c);
  }
  return { R, pivots };
}
export const rankOf = <T>(F: Field<T>, M: Matrix<T>) => rref(F, M).pivots.length;

export interface Solution<T> {
  /** A solution, or null when there is none. */
  point: T[] | null;
  /** A basis of the solutions of the homogeneous system. */
  kernel: T[][];
  pivots: number[];
  free: number[];
  rank: number;
  rankAugmented: number;
}
export function solve<T>(F: Field<T>, A: Matrix<T>, b: readonly T[]): Solution<T> {
  const n = A[0].length;
  const { R, pivots: all } = rref(F, beside(A, b.map((x) => [x])));
  const pivots = all.filter((c) => c < n);
  const free = Array.from({ length: n }, (_, j) => j).filter((j) => !pivots.includes(j));
  const kernel = free.map((f) => {
    const v = Array.from({ length: n }, () => F.zero);
    v[f] = F.one;
    pivots.forEach((c, i) => (v[c] = F.neg(R[i][f])));
    return v;
  });
  const point = all.length > pivots.length ? null : Array.from({ length: n }, (_, j) => (pivots.includes(j) ? R[pivots.indexOf(j)][n] : F.zero));
  return { point, kernel, pivots, free, rank: pivots.length, rankAugmented: all.length };
}
export const kernelOf = <T>(F: Field<T>, A: Matrix<T>) => solve(F, A, A.map(() => F.zero)).kernel;

export function determinant<T>(F: Field<T>, A: Matrix<T>): T {
  let M = A.map((r) => [...r]);
  let d = F.one;
  for (let c = 0; c < M.length; c++) {
    const rows = M.map((_, i) => i).filter((i) => i >= c && !F.isZero(M[i][c]));
    if (!rows.length) return F.zero;
    const best = rows.reduce((a, b) => (F.weight(M[b][c]) < F.weight(M[a][c]) ? b : a));
    if (best !== c) {
      [M[c], M[best]] = [M[best], M[c]];
      d = F.neg(d);
    }
    d = F.mul(d, M[c][c]);
    const k = F.inv(M[c][c]);
    M = M.map((r, i) => (i <= c || F.isZero(r[c]) ? r : r.map((x, j) => sub(F, x, F.mul(F.mul(r[c], k), M[c][j])))));
  }
  return d;
}

// ---------- LaTeX ----------

export const rowsTex = (rows: readonly (readonly string[])[]) => rows.map((r) => r.join(" & ")).join(rows.flat().some((x) => x.includes("\\frac")) ? " \\\\[6pt] " : " \\\\ ");
/** `bars`: a line before each of these columns. */
export function gridTex(rows: readonly (readonly string[])[], bars: readonly number[] = [], shape: "()" | "||" = "()"): string {
  const n = rows[0]?.length ?? 0;
  const columns = Array.from({ length: n }, (_, j) => `${bars.includes(j) && j > 0 ? "|" : ""}c`).join("");
  const [l, r] = shape === "()" ? ["(", ")"] : ["|", "|"];
  return `\\left${l}\\begin{array}{${columns}} ${rowsTex(rows)} \\end{array}\\right${r}`;
}
export const matrixTex = <T>(F: Field<T>, M: Matrix<T>, bars: readonly number[] = [], shape?: "()" | "||", factored = false) => gridTex(M.map((r) => r.map((x) => F.tex(x, factored))), bars, shape);
export const vectorTex = <T>(F: Field<T>, v: readonly T[]) => `\\left(${v.map((x) => F.tex(x)).join(", ")}\\right)`;
export const columnTex = <T>(F: Field<T>, v: readonly T[]) => matrixTex(F, v.map((x) => [x]));
export const spanTex = <T>(vs: readonly (readonly T[])[], write: (v: readonly T[]) => string) => (vs.length ? `\\operatorname{span}\\left\\{${vs.map(write).join(",\\ ")}\\right\\}` : "\\{0\\}");
export const arrowTex = <T>(F: Field<T>, ops: readonly RowOp<T>[]) => `\\xrightarrow{${ops.length > 1 ? `\\substack{${ops.map((o) => opTex(F, o)).join("\\\\")}}` : opTex(F, ops[0])}}`;

export const VARIABLES = (n: number, numbered = n > 4) => (!numbered ? ["x", "y", "z", "w"].slice(0, n) : Array.from({ length: n }, (_, i) => `x_{${i + 1}}`));

