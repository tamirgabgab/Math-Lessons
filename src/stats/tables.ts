import { COLORS, rect, text, type Skeleton } from "../probability/shapes";
import type { Answer } from "../draw/answers";
import { chiSquare, fisher, student, type Law } from "./laws";

/** How a value is read from a printed table, and the part of the table around it. */
export interface Lookup {
  text: string;
  rows: string[];
  columns: string[];
  cells: string[][];
  /** [row, column] of the cells to mark. */
  marked: [number, number][];
  corner: string;
}

const T_COLUMNS = [0.9, 0.95, 0.975, 0.99, 0.995];
const CHI_COLUMNS = [0.025, 0.05, 0.95, 0.975, 0.99];
const short = (v: number) => String(Number(v.toFixed(4)));
/** The same table in another row. */
const inRow = (law: Law, k: number, p: number) => (law.id === "t" ? student(k) : chiSquare(k)).quantile(p);
const near = (k: number) => (k <= 1 ? [1, 2, 3] : [k - 1, k, k + 1]);

export function lookup(law: Law, p: number): Lookup {
  const P = short(p);
  if (law.id === "z") {
    const z = law.quantile(p);
    const low = Math.floor(z * 100 + 1e-9);
    const phi = (hundredths: number) => law.cdf(hundredths / 100).toFixed(4);
    // which of the two neighbours is printed as exactly p
    const hit = [low, low + 1].find((h) => Number(phi(h)) === Number(p.toFixed(4)));
    const used = hit === undefined ? [low, low + 1] : [hit];
    const place = (h: number) => [Math.floor(h / 10), h % 10] as const;
    const [row, column] = place(used[0]);
    const rows = row === 0 ? [0, 1, 2] : [row - 1, row, row + 1];
    const first = Math.min(5, Math.max(0, column - 2));
    const columns = [0, 1, 2, 3, 4].map((i) => first + i);
    const name = (h: number) => (h / 100).toFixed(2);
    return {
      text: hit === undefined
        ? `בטבלת $\\Phi$ מחפשים את ההסתברות $${P}$ **בתוך** הטבלה. היא נופלת בין $\\Phi(${name(low)})=${phi(low)}$ ל-$\\Phi(${name(low + 1)})=${phi(low + 1)}$, ולכן לוקחים $z\\approx${z.toFixed(3)}$.`
        : `בטבלת $\\Phi$ מחפשים את ההסתברות $${P}$ **בתוך** הטבלה. היא בשורה $${(row / 10).toFixed(1)}$ ובעמודה $0.0${column}$, ולכן $z=${name(hit)}$.`,
      corner: "z",
      rows: rows.map((x) => (x / 10).toFixed(1)),
      columns: columns.map((c) => `0.0${c}`),
      cells: rows.map((x) => columns.map((c) => phi(x * 10 + c))),
      marked: used.flatMap((h) => { const [x, c] = place(h); const at: [number, number] = [rows.indexOf(x), columns.indexOf(c)]; return at.includes(-1) ? [] : [at]; }),
    };
  }
  if (law.id === "f") {
    const [a, b] = law.df;
    const [tops, sides] = [near(a), near(b)];
    return {
      text: `לכל הסתברות יש טבלת $F$ נפרדת. לוקחים את הטבלה של $${P}$, בעמודה $${a}$ (דרגות החופש של המונה) ובשורה $${b}$ (של המכנה).`,
      corner: `F ${P}`,
      rows: sides.map(String),
      columns: tops.map(String),
      cells: sides.map((s) => tops.map((t) => fisher(t, s).quantile(p).toFixed(2))),
      marked: [[sides.indexOf(b), tops.indexOf(a)]],
    };
  }
  const df = Math.floor(law.df[0] + 1e-9);
  const columns = [...new Set([...(law.id === "t" ? T_COLUMNS : CHI_COLUMNS), Number(P)])].sort((x, y) => x - y);
  const rows = near(df);
  const between = law.df[0] !== df ? ` דרגות החופש אינן מספר שלם, ולכן מעגלים למטה ל-$${df}$.` : "";
  const missing = df > 30 ? ` ברוב הטבלאות אין שורה לכל מספר מעל $30$, ואז לוקחים את השורה הקרובה מלמטה: $${[30, 40, 60, 80, 100, 120].filter((k) => k <= df).pop()}$.` : "";
  return {
    text: `בטבלת $${law.id === "t" ? "t" : "\\chi^2"}$: השורה היא דרגות החופש, $${df}$, והעמודה היא ההסתברות משמאל, $${P}$.${between}${missing}`,
    corner: "df",
    rows: rows.map(String),
    columns: columns.map(short),
    cells: rows.map((k) => columns.map((c) => inRow(law, k, c).toFixed(3))),
    marked: [[rows.indexOf(df), columns.indexOf(Number(P))]],
  };
}

export function tablePicture({ rows, columns, cells, marked, corner }: Lookup): Skeleton[] {
  const [w, h] = [82, 38];
  const out: Skeleton[] = [];
  const cell = (r: number, c: number, value: string, head: boolean, on = false) => {
    out.push(rect(c * w, r * h, w, h, { fill: on ? "#ffec99" : head ? COLORS.header : "transparent" }), text(c * w + w / 2, r * h + h / 2, value, { size: 17, color: on ? COLORS.sets[1] : head ? COLORS.muted : COLORS.ink }));
  };
  cell(0, 0, corner, true);
  columns.forEach((v, c) => cell(0, c + 1, v, true));
  rows.forEach((v, r) => {
    cell(r + 1, 0, v, true);
    cells[r].forEach((x, c) => cell(r + 1, c + 1, x, false, marked.some(([a, b]) => a === r && b === c)));
  });
  return out;
}

export const tableFigure = (law: Law, p: number): NonNullable<Answer["figure"]> => ({ name: "הוסף קטע מהטבלה", shapes: tablePicture(lookup(law, p)) });

/** What a printed table of t or χ² says about a p-value: only two bounds. */
export function bracket(law: Law, statistic: number, two: boolean): string | null {
  if (law.id !== "t" && law.id !== "chi") return null;
  const k = two ? 2 : 1;
  const df = Math.floor(law.df[0] + 1e-9);
  const at = Math.abs(statistic);
  const levels = [0.1, 0.05, 0.025, 0.01, 0.005];
  const inside = levels.filter((a) => inRow(law, df, 1 - a) <= at);
  const outside = levels.filter((a) => inRow(law, df, 1 - a) > at);
  const [high, low] = [inside.pop(), outside[0]];
  if (high === undefined) return `p>${short(levels[0] * k)}`;
  return low === undefined ? `p<${short(high * k)}` : `${short(low * k)}<p<${short(high * k)}`;
}
