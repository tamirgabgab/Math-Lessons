import { setting, type El } from "./cases";
import { applyOp, arrowTex, readOp, rowsTex, type RowOp } from "./matrix";
import { gridsIn, plainMath } from "./read";

/** The next matrix after the row operations that the teacher typed. Pure: it only calculates, and never chooses an operation. */

const MATRIX = /(\\left\s*[([]|[([])?\s*\\begin\{(array|[pb]?matrix)\}(\{[^}]*\})?((?:(?!\\begin)[\s\S])*?)\\end\{\2\}\s*(\\right\s*[)\]]|[)\]])?(?:\\[,;:! ]|\s)*$/;
/** A name, the operation that led here, or nothing. In A·x = b it isn't the whole system. */
const BEFORE = /(?:^|^(?:(?!\\begin)[\s\S])*=|\\sim|\\to|\\(?:long)?rightarrow|\\xrightarrow\{[\s\S]*\})(?:\\[,;:! ]|\\q?quad|\s|\\$)*$/i;

/** The matrix that the equation ends with: its numbers, and how to write others in its place. */
function matrixIn(latex: string): { cells: string[][]; write: (rows: string[][]) => string } | null {
  const m = MATRIX.exec(latex);
  if (!m || !BEFORE.test(latex.slice(0, m.index))) return null;
  const [, open = "", env, columns = "", , close = ""] = m;
  if (Boolean(open) !== Boolean(close) || (!open && !/^[pb]/.test(env)) || m[0].includes("\\hline")) return null;
  const cells = gridsIn(m[0])[0]?.cells;
  return cells && cells.length > 1 ? { cells, write: (rows) => `${open}\\begin{${env}}${columns}${rowsTex(rows)}\\end{${env}}${close}` } : null;
}
/** How many rows can be worked on. 0: it isn't a matrix with round or square brackets. */
export const rowsIn = (latex: string): number => matrixIn(latex)?.cells.length ?? 0;

/** R2-3R1, or several with commas between them, one after the other. */
export function afterRows(latex: string, typed: string): { latex: string; notes: string[] } {
  const matrix = matrixIn(latex);
  if (!matrix) throw new Error("לא מצאתי כאן מטריצה.");
  const texts = typed.split(/[,;]/).filter((t) => t.trim());
  const all = [...matrix.cells.flat(), ...texts.map((t) => t.replace(/r_?\{?\d+\}?/gi, ""))];
  const { F, letter, base, read } = setting(all.some((t) => /(?<![a-z\\])i(?![a-z])/i.test(plainMath(t))) ? "C" : "R", all);
  let M: El[][] = matrix.cells.map((row) => row.map(read));
  const ops = texts.map((t): RowOp<El> => {
    const op = readOp(F, t, M.length, read);
    M = applyOp(F, M, op);
    return op;
  });
  // k·R with a letter in k: it's an operation only where k is a number that isn't zero
  const limits = letter ? ops.flatMap((op) => (op.t === "swap" ? [] : [op.k.n, op.k.d, ...(op.t === "add" ? [op.m.d] : [])])).filter((p) => p.length > 1).map((p) => `$${F.tex({ n: p, d: [base.one] }, true)}\\ne 0$`) : [];
  return {
    latex: `${arrowTex(F, ops)}\\ ${matrix.write(M.map((row) => row.map((x) => F.tex(x))))}`,
    notes: limits.length ? [`הפעולה מותרת רק כאשר ${[...new Set(limits)].join(" וגם ")}.`] : [],
  };
}
