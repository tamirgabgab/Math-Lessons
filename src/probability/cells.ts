import { equal, valueTex, wordTex } from "./branches";
import { add, formatFraction, formatProb, frac, parseProb, sumAll, toNumber, type Fraction, type ProbValue } from "./fraction";

/** A probability from the cells of a two-way table that were clicked. Of a table of counts, each number is divided by the total. Pure. */

/** What a cell of the drawing keeps: its place in the grid, where 0 is the names, and whether it's the sum of its row, of its column or of everything. */
export interface CellMark { row: number; col: number; sum?: "row" | "col" | "all" }
export interface Table {
  rows: string[];
  cols: string[];
  /** cells[row][col] */
  cells: string[][];
  /** The sums, where they are written. */
  rowSums: string[];
  colSums: string[];
  all: string;
}

/** The table as it's written on the board now. */
export function tableOf(marks: readonly (CellMark & { text: string })[]): Table {
  const at = (test: (m: CellMark) => boolean) => marks.find(test)?.text.trim() ?? "";
  const plain = marks.filter((m) => m.row && m.col && !m.sum);
  const [rows, cols] = (["row", "col"] as const).map((key) => [...new Set(plain.map((m) => m[key]))].sort((a, b) => a - b));
  return {
    rows: rows.map((r) => at((m) => m.row === r && !m.col)), cols: cols.map((c) => at((m) => !m.row && m.col === c)),
    cells: rows.map((r) => cols.map((c) => at((m) => m.row === r && m.col === c))),
    rowSums: rows.map((r) => at((m) => m.sum === "row" && m.row === r)), colSums: cols.map((c) => at((m) => m.sum === "col" && m.col === c)), all: at((m) => m.sum === "all"),
  };
}

/** What a click means: "0,1" is a cell, "0," a whole row and ",1" a whole column. */
export const placeOf = ({ row, col, sum }: CellMark, sums: boolean): string | null => {
  if (row && col && !sum) return `${row - 1},${col - 1}`;
  // the names stand for the whole line where no sums are written
  if (!sum && (sums || row === col)) return null;
  return sum === "row" || (!sum && row) ? `${row - 1},` : sum === "all" ? null : `,${col - 1}`;
};
const parts = (place: string) => place.split(",").map((s) => (s === "" ? null : Number(s))) as [number | null, number | null];
const isLine = (place: string) => parts(place).includes(null);
/** Whether two places share a cell, and whether the second holds all of the first. */
const meet = (a: string, b: string) => { const [p, q] = [parts(a), parts(b)]; return p.every((v, i) => v === null || q[i] === null || v === q[i]); };
export const within = (a: string, b: string) => { const [p, q] = [parts(a), parts(b)]; return q.every((v, i) => v === null || v === p[i]); };
/** A row and a column: A∪B. */
const crossing = (list: readonly string[]) => list.length === 2 && list.every(isLine) && meet(list[0], list[1]);

/** With a condition, only the cells inside it can be asked about. */
export const canPickCell = (place: string, given: readonly string[] | null) => !given || (!isLine(place) && given.some((g) => within(place, g)));
/** One more place, or one less. No cell is counted twice, except in A∪B, which has a formula for it. */
export function toggledCell(picked: readonly string[], place: string): string[] {
  if (picked.includes(place)) return picked.filter((p) => p !== place);
  const next = picked.length === 1 && crossing([picked[0], place]) ? [...picked, place] : [...picked.filter((p) => !meet(p, place)), place];
  return next.sort((a, b) => Number(isLine(b)) - Number(isLine(a)) || b.indexOf(",") - a.indexOf(",") || a.localeCompare(b));
}

/** 8/15 has no short decimal form, so it stays a fraction. */
const exactly = (v: Fraction, style: "fraction" | "decimal") => { const text = formatFraction(v, style); return equal(v, text) === "=" ? text : formatFraction(v, "fraction"); };

/** P(A∩B)=12/50, P(A∩B)+P(A∩C)=…, and with a condition P(A|B)=P(A∩B)/P(B)=…. Throws a message for the teacher. */
export function cellsTex(table: Table, picked: readonly string[], given: readonly string[] | null): string {
  const flat = table.cells.flat().map(parseProb);
  const whole = sumAll(flat);
  const big = (v: ProbValue | null) => v?.kind === "number" && toNumber(v.value) > 1 + 1e-9;
  const all = parseProb(table.all);
  const sum = whole?.kind === "number" ? toNumber(whole.value) : null;
  // 12 students, and not 0.12
  const counts = flat.every((v) => v.kind !== "number" || v.value.d === 1) && (big(all) || big(whole) || flat.some(big));
  if (counts && !big(all) && !whole) throw new Error("בטבלה של כמויות צריך את הסך הכול. משלימים את כל התאים, או כותבים אותו בפינה.");
  if (!counts && sum !== null && Math.abs(sum - 1) > 0.02) throw new Error(`סכום ההסתברויות בטבלה הוא ${Number(sum.toFixed(4))}, ולא 1. כדאי לבדוק את המספרים.`);
  const N = big(all) ? all : whole;
  const n = N?.kind === "number" ? N.value : null;

  const names = (place: string) => { const [r, c] = parts(place); return [r === null ? null : table.rows[r], c === null ? null : table.cols[c]].filter((x) => x !== null).map(wordTex); };
  const event = (place: string) => names(place).join("\\cap ");
  /** The number of a place, out of the total when the table counts. */
  const amount = (place: string): { tex: string; value: Fraction | null; style: "fraction" | "decimal" } => {
    const [r, c] = parts(place);
    const cells = r === null ? table.cells.map((row) => row[c!]) : c === null ? table.cells[r] : [table.cells[r][c]];
    const written = parseProb(r === null ? table.colSums[c!] : c === null ? table.rowSums[r] : cells[0]);
    const added = sumAll(cells.map(parseProb));
    // a sum that the table wrote was rounded
    const rounded = written.kind === "number" && added?.kind === "number" && Math.abs(toNumber(written.value) - toNumber(added.value)) < 1e-3;
    const v = written.kind === "empty" || rounded ? added : written;
    if (!v || v.kind === "empty") {
      if (isLine(place) && cells.every((x) => x.trim()) && !counts) return { tex: cells.map((x) => valueTex(formatProb(parseProb(x)))).join("+"), value: null, style: "decimal" };
      throw new Error(isLine(place) ? "בשורה או בעמודה הזאת יש תא ריק. כותבים בו מספר, ואז לוחצים שוב." : "התא הזה ריק. כותבים בו מספר, ואז לוחצים שוב.");
    }
    if (!counts) return { tex: valueTex(v.kind === "number" ? exactly(v.value, v.style) : formatProb(v)), value: v.kind === "number" ? v.value : null, style: v.kind === "number" ? v.style : "decimal" };
    if (v.kind !== "number" || !n) return { tex: `\\frac{${valueTex(formatProb(v))}}{${n ? formatFraction(n, "decimal") : ""}}`, value: null, style: "fraction" };
    return { tex: `\\frac{${formatFraction(v.value, "decimal")}}{${formatFraction(n, "decimal")}}`, value: frac(v.value.n * n.d, v.value.d * n.n), style: "fraction" };
  };
  /** The places added up, without counting twice what is in both lines of A∪B. */
  const total = (list: readonly string[]) => {
    const both = crossing(list) ? list.map((p) => parts(p)).reduce(([r, c], [x, y]) => [r ?? x, c ?? y]).join(",") : null;
    const [plus, less] = [list.map(amount), both === null ? null : amount(both)];
    const every = less ? [...plus, less] : plus;
    const value = every.every((p) => p.value) ? every.reduce((sum, p) => add(sum, p === less ? frac(-p.value!.n, p.value!.d) : p.value!), frac(0)) : null;
    const tex = `${plus.map((p) => p.tex).join("+")}${less ? `-${/[+-]/.test(less.tex) ? `\\left(${less.tex}\\right)` : less.tex}` : ""}`;
    return { tex, value, both, style: every.every((p) => p.style === "fraction") ? ("fraction" as const) : ("decimal" as const) };
  };
  /** The whole line, when all of its cells were clicked. */
  const lineOf = (list: readonly string[]) => {
    const lines = [...table.rows.map((_, r) => `${r},`), ...table.cols.map((_, c) => `,${c}`)];
    return list.length > 1 && !list.some(isLine) ? lines.find((l) => list.every((p) => within(p, l)) && list.length === (l.endsWith(",") ? table.cols : table.rows).length) : undefined;
  };
  const ending = (v: Fraction, style: "fraction" | "decimal", before: string) => { const text = formatFraction(v, style); return valueTex(text) === before ? "" : `${equal(v, text)}${valueTex(text)}`; };

  if (!given) {
    const line = lineOf(picked);
    const list = line ? [line] : picked;
    const top = total(list);
    const [a, b] = list.map(event);
    const names = top.both !== null ? `P(${a}\\cup ${b})=P(${a})+P(${b})-P(${event(top.both)})` : list.length <= 2 ? list.map((p) => `P(${event(p)})`).join("+") : "P";
    return `${names}=${top.tex}${top.value ? ending(top.value, top.style, top.tex) : ""}`;
  }
  const [top, bottom] = [total(picked), total(given)];
  const of = lineOf(given) ?? (given.length === 1 ? given[0] : null);
  const base = of !== null ? event(of) : bottom.both !== null ? given.map(event).join("\\cup ") : null;
  // inside the column B only the name of the row is asked about
  const asked = (place: string) => { const [r] = parts(place); return of && isLine(of) ? wordTex(parts(of)[0] === null ? table.rows[r!] : table.cols[parts(place)[1]!]) : event(place); };
  const name = base === null ? "P" : picked.length <= 2 ? picked.map((p) => `P(${asked(p)}\\mid ${base})`).join("+") : "P";
  const start = `${name}${base !== null && picked.length === 1 && of !== picked[0] ? `=\\frac{P(${event(picked[0])})}{P(${base})}` : ""}=\\frac{${top.tex}}{${bottom.tex}}`;
  if (!top.value || !bottom.value) return start;
  if (!bottom.value.n) throw new Error("ההסתברות של התנאי היא 0, ולכן אי אפשר לחלק בה.");
  const value = frac(top.value.n * bottom.value.d, top.value.d * bottom.value.n);
  const out = (v: Fraction) => (counts && n ? formatFraction(frac(v.n * n.n, v.d * n.d), "decimal") : exactly(v, top.style === bottom.style ? top.style : "decimal"));
  const middle = `\\frac{${valueTex(out(top.value))}}{${valueTex(out(bottom.value))}}`;
  const short = start.endsWith(`=${middle}`) ? "" : `=${middle}`;
  return `${start}${short}${ending(value, counts || (top.style === "fraction" && bottom.style === "fraction") ? "fraction" : "decimal", middle)}`;
}
