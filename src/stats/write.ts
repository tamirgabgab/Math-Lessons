import { readNumber } from "../draw/nice";
import { show4 } from "./distributions";

/** Writing numbers the way they are written in a statistics exercise: up to four digits, and ≈ only when something was cut. */
const isShort = (v: number) => Math.abs(v - Number(v.toFixed(4))) < 1e-11 * Math.max(1, Math.abs(v));
export const num = (v: number) => show4(Math.abs(v) < 1e-13 ? 0 : v);
/** "=5.25" or "≈2.1314" */
export const eq = (v: number) => `${isShort(v) ? "=" : "\\approx "}${num(v)}`;
/** A number after a minus or a dot: negative ones get parentheses. */
export const par = (v: number) => (v < 0 ? `\\left(${num(v)}\\right)` : num(v));
export const probability = (p: number) => (p < 1e-4 ? "<0.0001" : eq(p));
/** "+0.5" or "-1.2", for a term that comes after another one. */
export const signed = (v: number) => `${v < 0 ? "-" : "+"}${num(Math.abs(v))}`;

/** Numbers separated by spaces, commas or lines. */
export function readList(raw: string, name = "הנתונים"): number[] {
  const parts = raw.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) throw new Error(`חסרים מספרים בשדה ${name}`);
  return parts.map((x) => {
    const v = readNumber(x);
    if (v === null) throw new Error(`לא הצלחתי לקרוא את "${x}" בשדה ${name}`);
    return v;
  });
}

/** A table pasted from Excel or typed by hand. A first line (or first cell of each line) of words is taken as titles. */
export function readTable(raw: string, by: "columns" | "rows"): { titles: string[]; groups: number[][] } {
  const lines = raw.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  if (!lines.length) throw new Error("חסרים נתונים. אפשר להדביק עמודות מאקסל");
  // an empty cell between two tabs is a missing value; anywhere else spaces only separate
  const cells = lines.map((l) => (l.includes("\t") ? l.split("\t") : l.replace(/[()]/g, " ").split(/[\s,;]+/).filter(Boolean)).map((c) => c.trim()));
  // between tabs a comma belongs to the number: 1,250 is a thousand, 80,5 is a decimal
  const clean = (c: string) => (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(c) ? c.replace(/,/g, "") : /^-?\d+,\d+$/.test(c) ? c.replace(",", ".") : c);
  const width = Math.max(...cells.map((c) => c.length));
  const lists = by === "rows" ? cells : Array.from({ length: width }, (_, j) => cells.map((c) => c[j] ?? ""));
  const titles: string[] = [];
  const groups = lists.map((list, i) => {
    const [first, ...rest] = list;
    const titled = !!first && readNumber(clean(first)) === null;
    titles.push(titled ? first : "");
    return (titled ? rest : list).filter(Boolean).map((c) => {
      const v = readNumber(clean(c));
      if (v === null) throw new Error(`לא הצלחתי לקרוא את "${c}" ב${by === "rows" ? "שורה" : "עמודה"} ${i + 1}`);
      return v;
    });
  }).filter((g, i) => g.length || void titles.splice(i, 1));
  return { titles, groups };
}
