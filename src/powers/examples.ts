/** The ready examples of the tool. Each one is solved in the tests. */
const r = String.raw;
/** Name, general term, first n. */
export const EXAMPLES: [string, string, string][] = [
  ["סביב 2", r`\frac{(x-2)^n}{n\cdot 3^n}`, "1"],
  ["רק חזקות אי־זוגיות", r`\frac{(-1)^nx^{2n+1}}{2n+1}`, "0"],
  ["עם עצרת", r`\frac{x^n}{n!}`, "0"],
  ["רק במרכז", r`n!\,x^n`, "0"],
  ["עצרת מול nⁿ", r`\frac{n!\,x^n}{n^n}`, "1"],
  ["מבחן השורש", r`\left(\frac{n}{2n+1}\right)^nx^n`, "1"],
  ["מקדם בתוך הסוגריים", r`\frac{(2x-1)^n}{n^2}`, "1"],
  ["מקדמי בינום", r`\frac{(2n)!}{(n!)^2}x^n`, "0"],
];
export const SUMS: [string, string, string][] = [
  ["n במונה", r`nx^n`, "1"],
  ["n² במונה", r`n^2x^n`, "1"],
  ["n במכנה", r`\frac{x^n}{n}`, "1"],
  ["שברים חלקיים", r`\frac{x^n}{n(n+1)}`, "1"],
  ["arctan", r`\frac{(-1)^nx^{2n+1}}{2n+1}`, "0"],
  ["עצרת עם פולינום", r`\frac{n^2x^n}{n!}`, "0"],
  ["עצרת זוגית", r`\frac{(-1)^n4^nx^{2n}}{(2n)!}`, "0"],
  ["סביב 2", r`\frac{(x-2)^n}{3^n}`, "0"],
];
export const NUMBERS: [string, string, string][] = [
  ["Σ n/2ⁿ", r`\frac{n}{2^n}`, "1"],
  ["Σ n²/3ⁿ", r`\frac{n^2}{3^n}`, "1"],
  ["הרמוני מתחלף", r`\frac{(-1)^{n+1}}{n}`, "1"],
  ["לייבניץ", r`\frac{(-1)^n}{2n+1}`, "0"],
  ["עם לוגריתם", r`\frac{1}{n\cdot 2^n}`, "1"],
  ["עם e", r`\frac{2^n}{n!}`, "0"],
  ["קוסינוס של π", r`\frac{(-1)^n\pi^{2n}}{(2n)!}`, "0"],
];
/** Name, function, centre. */
export const FUNCTIONS: [string, string, string][] = [
  ["טור הנדסי", r`\frac{1}{2+x}`, "0"],
  ["arctan", r`\arctan x`, "0"],
  ["עם e", r`xe^{-x^2}`, "0"],
  ["שברים חלקיים", r`\frac{1}{x^2-3x+2}`, "0"],
  ["לוגריתם של מנה", r`\ln\frac{1+x}{1-x}`, "0"],
  ["ln סביב 2", r`\ln x`, "2"],
  ["סינוס בריבוע", r`\sin^2x`, "0"],
  ["שורש", r`\frac{1}{\sqrt{1-x^2}}`, "0"],
  ["חילוק ב-x²", r`\frac{1-\cos x}{x^2}`, "0"],
];
/** Name, general term, first n, interval. */
export const RANGES: [string, string, string, string][] = [
  ["סינוס חסום", r`\frac{\sin(nx)}{n^2}`, "1", "R"],
  ["מקסימום בנגזרת", r`\frac{x}{1+n^4x^2}`, "1", "R"],
  ["טור הנדסי עד הקצה", r`x^n`, "0", "[0,1)"],
  ["סכום לא רציף", r`x^n(1-x)`, "0", "[0,1]"],
  ["קופץ ב-0", r`\frac{x^2}{(1+x^2)^n}`, "0", "[-1,1]"],
  ["לייבניץ במקום M", r`\frac{(-1)^nx^n}{n}`, "1", "[0,1]"],
  ["דיריכלה", r`\frac{\cos(nx)}{n}`, "1", "[1,2]"],
];
