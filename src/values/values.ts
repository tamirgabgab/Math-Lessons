import { inside, middle } from "../board/ink";
import type { Box } from "../board/placement";
import { evaluate, num } from "../investigate/expr";
import { definitionParts } from "../solve/latexToGgb";
import { compile } from "../sim/plane";
import { number, valueAt } from "../study/base";
import type { Root } from "../steps/sets";
import { tex } from "../steps/common";
import { toPlain } from "../word/plain";

/** A table of values of a function: from a list of x to the texts in its cells, and from the cells back to points. Pure. */

/** More columns than this don't fit on the screen. */
const MOST = 15;
/** A longer exact value is written as a decimal number. */
const LONG = 11;
const NONE = "—";

/** -2, -1, 0, 1/2, π */
export function readXs(typed: string): Root[] {
  const parts = typed.split(/[,;]/.test(typed) ? /[,;]/ : /\s+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length > MOST) throw new Error(`אפשר עד ${MOST} ערכים בטבלה אחת`);
  return parts.map((x) => read(x) ?? number(x, `הערך ${x}`));
}

/** A number that is written in a cell: −2, √3/2, e², ≈0.693. null: it isn't one. */
function read(text: string): Root | null {
  const s = text
    .replace(/[\u200e\u200f\u2066-\u2069≈\s]/g, "")
    .replace(/[−–]/g, "-")
    .replace(/[⁻⁰¹²³⁴-⁹]+/g, (up) => `^{${[...up].map((c) => "0123456789-"["⁰¹²³⁴⁵⁶⁷⁸⁹⁻".indexOf(c)]).join("")}}`)
    .replace(/√\(/g, "sqrt(");
  try {
    return s ? number(s, text) : null;
  } catch {
    return null;
  }
}

/** The text of a cell. */
function cell(value: Root): string {
  if (!Number.isFinite(value.value)) return NONE;
  const { expr, value: v } = value;
  const same = (n: number) => Math.abs(n - v) <= 1e-12 * (1 + Math.abs(v));
  // a very small value can be known as √0, and a long decimal number as a rounded one
  if (!value.approx && same(evaluate(expr, {}))) {
    const text = toPlain(tex(expr));
    if (text.length <= LONG) return text;
  }
  const digits = String(Number(v.toPrecision(10)));
  if (digits.length <= LONG && !digits.includes("e") && Math.abs(Number(digits) - v) <= 1e-12 * Math.abs(v)) return digits;
  const short = String(Number(Math.abs(v) < 0.01 ? v.toPrecision(2) : v.toFixed(3)));
  return `≈${short.includes("e-") ? "0" : short}`;
}

/** f(x) as it's written in the line, and its values. */
function functionOf(latex: string) {
  const { expr, v } = compile(latex);
  const head = definitionParts(latex.trim())?.lhs ?? `f(${v})`;
  const at = (x: Root): Root => (Number.isFinite(evaluate(expr, { [v]: x.value })) ? valueAt(expr, v, x) : { expr: num(0), value: NaN });
  return { v, head, at };
}

/** The two rows of the table, with their names, and how it looks when it's full and when only the x are written. */
export function tableOf(latex: string, typed: string): { xs: string[]; ys: string[]; full: string; blank: string } | null {
  const xs = readXs(typed);
  if (!xs.length) return null;
  const { v, head, at } = functionOf(latex);
  const [top, bottom] = [xs, xs.map(at)].map((row) => row.map(cell));
  // the same texts, so that what is shown before is exactly what is added
  const row = (name: string, cells: readonly string[]) => [name, ...cells.map((x) => `\\text{${x}}`)].join(" & ");
  const look = (cells: readonly string[]) => `\\begin{array}{c|${"c".repeat(xs.length)}}${row(v, top)}\\\\ \\hline ${row(head, cells)}\\end{array}`;
  return { xs: [v, ...top], ys: [toPlain(head), ...bottom], full: look(bottom), blank: look(bottom.map(() => "")) };
}

/** The columns of a table on the board, without the one of the names: the text in each cell of the first row, and in the one under it. */
export function columnsOf(cells: readonly Box[], texts: readonly (Box & { text: string })[]): { x: string; y: string }[] {
  const top = Math.min(...cells.map((c) => c.y));
  const row = (first: boolean) =>
    cells
      .filter((c) => Math.abs(c.y - top) < c.height / 2 === first)
      .sort((a, b) => a.x - b.x)
      .slice(1)
      .map((c) => texts.find((t) => inside(middle(t), c))?.text ?? "");
  const under = row(false);
  return row(true).map((x, i) => ({ x, y: under[i] ?? "" }));
}

/** The points of the table as it's written now. An empty y is calculated, and one that was changed is taken as it is. */
export function pointsIn(latex: string, columns: readonly { x: string; y: string }[]): { x: number; y: number }[] {
  const { at } = functionOf(latex);
  return columns.flatMap(({ x, y }) => {
    const left = read(x);
    if (!left) return [];
    const right = at(left);
    // the cell can hold a rounded value of the same number
    const value = !y.trim() || y.trim() === cell(right) ? right.value : read(y)?.value ?? NaN;
    return Number.isFinite(value) ? [{ x: left.value, y: value }] : [];
  });
}
