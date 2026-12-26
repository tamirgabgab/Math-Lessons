import { NoWay } from "../steps/common";

/** Two triangles that share a side: a triangle with a line from A to D on BC, or a quadrilateral with the diagonal AC. */
export type Shape = "triangle" | "line" | "bisector" | "median" | "altitude" | "quad" | "cyclic" | "parallelogram" | "trapezoid" | "isosceles";
export const SHAPES: Record<Shape, string> = {
  triangle: "משולש",
  line: "משולש, D על BC",
  bisector: "משולש, AD חוצה זווית",
  median: "משולש, AD תיכון",
  altitude: "משולש, AD גובה",
  quad: "מרובע עם האלכסון AC",
  cyclic: "מרובע חסום במעגל",
  parallelogram: "מקבילית",
  trapezoid: "טרפז (AB ∥ CD)",
  isosceles: "טרפז שווה שוקיים",
};
/** D is on BC. */
export const inner = (s: Shape) => s === "line" || s === "bisector" || s === "median" || s === "altitude";
export const quadrilateral = (s: Shape) => !inner(s) && s !== "triangle";
export const points = (s: Shape): string[] => (s === "triangle" ? ["A", "B", "C"] : ["A", "B", "C", "D"]);
export const triangles = (s: Shape): string[] => (s === "triangle" ? ["ABC"] : inner(s) ? ["ABD", "ACD", "ABC"] : ["ABC", "ACD"]);

/** Keys: s:AB is a length, a:ABC an angle, R:ABC the radius of the circle around a triangle, S:ABC an area. */
export type Key = string;
const sorted = (s: string) => [...s].sort().join("");
export const side = (p: string, q: string): Key => `s:${sorted(p + q)}`;
/** ∠ABD and ∠ABC are the same when D is on BC. */
export function angle(p: string, v: string, q: string, shape: Shape): Key {
  let [a, b] = [p, q];
  if (inner(shape)) {
    if (v === "B") [a, b] = [a === "D" ? "C" : a, b === "D" ? "C" : b];
    if (v === "C") [a, b] = [a === "D" ? "B" : a, b === "D" ? "B" : b];
  }
  const [x, y] = [a, b].sort();
  return `a:${x}${v}${y}`;
}
export const radius = (t: string, shape: Shape): Key => (shape === "cyclic" || shape === "isosceles" ? "R:ABC" : `R:${sorted(t)}`);
export const nameOf = (k: Key): string => (k[0] === "s" ? k.slice(2) : k[0] === "a" ? `\\sphericalangle ${k.slice(2)}` : k[0] === "R" ? (k === "R:ABC" ? "R" : `R_{${k.slice(2)}}`) : `S_{${k.slice(2)}}`);

export interface Given { key: Key; value: number }
export interface Read { givens: Given[]; /** The letter of the lengths: 2a. */ unit: string }

/** What a teacher types: AB = 5, ABC = 60, B = 60, AD = 2a, R = 4. */
export function readKey(raw: string, shape: Shape): Key {
  const s = raw.replace(/∠|∢|\\sphericalangle|\\angle|°|[\s{}$]/g, "");
  const ps = points(shape);
  const bad = () => new NoWay(`לא הצלחתי לקרוא את "${raw.trim()}". צלע כותבים AB, זווית ABC, ושטח SABC`);
  if (s === "R") return "R:ABC";
  if (s === "S") return quadrilateral(shape) ? "S:ABCD" : "S:ABC";
  const area = /^S_?\(?([A-D]{3,4})\)?$/.exec(s);
  if (area) {
    const t = sorted(area[1]);
    if (t === "ABCD" ? !quadrilateral(shape) : !triangles(shape).some((x) => sorted(x) === t)) throw bad();
    return `S:${t}`;
  }
  if (!/^[A-D]{1,3}$/.test(s) || new Set(s).size < s.length || [...s].some((c) => !ps.includes(c))) throw bad();
  if (s.length === 2) {
    if (quadrilateral(shape) && sorted(s) === "BD") throw new NoWay("הכלי עובד עם האלכסון AC. אפשר לשנות את שמות הקודקודים כך שהאלכסון הנתון יהיה AC");
    return side(s[0], s[1]);
  }
  if (s.length === 3) {
    if (quadrilateral(shape) && (sorted(s) === "ABD" || sorted(s) === "BCD") && !["BAD", "DAB", "BCD", "DCB"].includes(s)) throw new NoWay("הכלי עובד עם האלכסון AC, ולכן הזוויות הן של המשולשים ABC ו-ACD");
    if (inner(shape) && ["BDC", "CDB", "DBC", "CBD", "BCD", "DCB"].includes(s)) throw bad();
    return angle(s[0], s[1], s[2], shape);
  }
  // one letter is the angle of the whole shape
  const around: Record<string, [string, string]> = quadrilateral(shape) ? { A: ["B", "D"], B: ["A", "C"], C: ["B", "D"], D: ["A", "C"] } : { A: ["B", "C"], B: ["A", "C"], C: ["A", "B"] };
  const n = around[s];
  if (!n) throw bad();
  return angle(n[0], s, n[1], shape);
}

export function readData(raw: string, shape: Shape, number: (s: string) => number | null): Read {
  const givens: Given[] = [];
  let unit: string | null = null;
  const parts = raw.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new NoWay("צריך לכתוב נתונים, למשל AB=6, AC=8, BAC=60");
  for (const part of parts) {
    const at = part.split("=").map((s) => s.trim());
    if (at.length < 2 || at.some((s) => !s)) throw new NoWay(`ב-"${part}" צריך סימן שוויון ומספר`);
    // AB = BC = 5
    const value = at[at.length - 1];
    for (const name of at.slice(0, -1)) {
      const key = readKey(name, shape);
      let text = value.replace(/°|\^\\circ|\^\{\\circ\}/g, "");
      if (key[0] === "s" || key[0] === "R") {
        const m = /^(.*?)\s*\*?\s*([a-z])$/.exec(text.replace(/(sqrt|√)/g, "√"));
        const letter = m && !/√\($/.test(m[1]) ? m[2] : "";
        if (unit !== null && unit !== letter) throw new NoWay("או שכל האורכים הם מספרים, או שכולם כפולות של אותה אות (למשל 3a ו-5a)");
        unit = letter;
        if (letter) text = m![1] || "1";
      }
      if (key[0] === "S") throw new NoWay("שטח אפשר לחפש, אבל לא לתת כנתון");
      const v = number(text);
      if (v === null) throw new NoWay(`לא הצלחתי לקרוא את "${value}"`);
      if (v <= 0 || (key[0] === "a" && v >= 180)) throw new NoWay(`${name}: ${key[0] === "a" ? "זווית צריכה להיות בין 0° ל-180°" : "אורך צריך להיות חיובי"}`);
      if (givens.some((g) => g.key === key)) throw new NoWay(`${name} מופיע פעמיים`);
      givens.push({ key, value: v });
    }
  }
  return { givens, unit: unit ?? "" };
}
