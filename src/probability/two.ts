import { valueTex, wordTex } from "./branches";
import { formatFraction, frac } from "./fraction";
import { COLORS, estimateTextWidth, rect, text, type Skeleton } from "./shapes";

/** Two experiments, each with a few results that are equally likely, as a board: a row for each result of the first and a column for each of the second. Pure. */

export const KINDS = { d6: { title: "קובייה", values: "1, 2, 3, 4, 5, 6" }, coin: { title: "מטבע", values: "עץ, פלי" }, d4: { title: "קובייה עם 4 פאות", values: "1, 2, 3, 4" }, d8: { title: "קובייה עם 8 פאות", values: "1, 2, 3, 4, 5, 6, 7, 8" }, own: { title: "סביבון", values: "1, 2, 3, 4, 5" } } as const;
export interface Experiment { kind: keyof typeof KINDS; /** The results that are typed for a spinner. */ values: string }
export const MOST = 10;
export const splitLabels = (s: string) => s.split(/[,،;]/).map((x) => x.trim()).filter(Boolean);
export const resultsOf = ({ kind, values }: Experiment) => splitLabels(kind === "own" ? values : KINDS[kind].values);

/** What a cell of the drawing keeps: its place, and the results that it's made of. */
export interface Outcome { i: number; j: number; a: string; b: string }

const CELL = 42;
/** Throws a message for the teacher. */
export function buildTwo(first: Experiment, second: Experiment): Skeleton[] {
  const [a, b] = [first, second].map(resultsOf);
  for (const list of [a, b]) if (list.length < 2 || list.length > MOST) throw new Error(`בכל ניסוי צריך בין 2 ל-${MOST} תוצאות, עם פסיק ביניהן`);
  const width = (list: readonly string[], least: number) => Math.max(least, ...list.map((s) => estimateTextWidth(s, 20) + 20));
  const [head, w] = [width(a, CELL), width(b, CELL)];
  const title = ({ kind }: Experiment, n: number) => `${KINDS[kind].title.split(" ")[0]} ${n}`;
  const out: Skeleton[] = [
    text(head + (b.length * w) / 2, -20, title(second, 2), { size: 20 }),
    text(-estimateTextWidth(title(first, 1), 20) / 2 - 12, CELL + (a.length * CELL) / 2, title(first, 1), { size: 20 }),
  ];
  b.forEach((value, j) => out.push(rect(head + j * w, 0, w, CELL, { fill: COLORS.header }), text(head + (j + 0.5) * w, CELL / 2, value, { size: 20 })));
  a.forEach((value, i) => {
    const y = (i + 1) * CELL;
    out.push(rect(0, y, head, CELL, { fill: COLORS.header }), text(head / 2, y + CELL / 2, value, { size: 20 }));
    b.forEach((other, j) => { const outcome: Outcome = { i, j, a: value, b: other }; out.push({ ...rect(head + j * w, y, w, CELL), customData: { outcome } }); });
  });
  return out;
}

// ---------- conditions in words ----------

const HELP = "לא הבנתי את התנאי. למשל: הסכום 7, המקסימום לפחות 4, הראשון זוגי, שווים, לפחות אחד 6";
const numberOf = (s: string) => (/^-?\d+(?:\.\d+)?$/.test(s) ? Number(s) : null);
type Test = (v: string) => boolean;

const COMPARE: [RegExp, (v: number, n: number) => boolean][] = [
  [/^(?:>=|≥|לפחות)/, (v, n) => v >= n],
  [/^(?:<=|≤|לכל היותר|עד)/, (v, n) => v <= n],
  [/^(?:>|גדול(?:ה|ים|ות)? מ)/, (v, n) => v > n],
  [/^(?:<|(?:קטן|קטנ(?:ה|ים|ות)) מ)/, (v, n) => v < n],
  [/^מתחלק(?:ת|ים|ות)? ב/, (v, n) => v % n === 0],
];
/** What is said about one value: 7, > 7, לפחות 7, בין 3 ל-5, זוגי. */
function testOf(said: string, words: ReadonlySet<string>): Test {
  const s = said.trim().replace(/^(?:הוא|היא|יוצא|יצא|שווה ל|של)[\s-]*/, "").replace(/^ל-/, "");
  const count = (test: (v: number) => boolean): Test => (v) => { const n = numberOf(v); if (n === null) throw new Error("התנאי הזה מתאים רק לתוצאות שהן מספרים"); return test(n); };
  for (const [sign, holds] of COMPARE) {
    const n = sign.test(s) ? numberOf(s.replace(sign, "").replace(/^[\s-]+(?=\d)/, "").trim()) : null;
    if (n === 0 && s.startsWith("מתחלק")) throw new Error("אי אפשר לחלק ב-0");
    if (n !== null) return count((v) => holds(v, n));
  }
  const range = /^בין (-?\d+(?:\.\d+)?) ל[\s-]*(-?\d+(?:\.\d+)?)$/.exec(s);
  if (range) return count((v) => v >= Number(range[1]) && v <= Number(range[2]));
  if (/^אי[\s-־]?זוגי(?:ת|ים|ות)?$/.test(s)) return count((v) => Math.abs(v % 2) === 1);
  if (/^זוגי(?:ת|ים|ות)?$/.test(s)) return count((v) => v % 2 === 0);
  if (s.startsWith("לא ")) { const is = testOf(s.slice(3), words); return (v) => !is(v); }
  const value = s.replace(/^=\s*/, "");
  // a word that no result has is a mistake, and not something that never happens
  if (numberOf(value) === null && !words.has(value)) throw new Error(HELP);
  return (v) => v === value || (numberOf(v) !== null && numberOf(v) === numberOf(value));
}

const both = (a: string, b: string, make: (a: number, b: number) => number): string => {
  const [x, y] = [numberOf(a), numberOf(b)];
  if (x === null || y === null) throw new Error("סכום, הפרש, מקסימום ומינימום יש רק כשהתוצאות הן מספרים");
  return String(Number(make(x, y).toPrecision(12)));
};
/** What the condition is about. The first that fits. */
const ABOUT: [RegExp, (said: Test) => (o: Outcome) => boolean][] = [
  [/^ה?סכום/, (is) => ({ a, b }) => is(both(a, b, (x, y) => x + y))],
  [/^ה?הפרש/, (is) => ({ a, b }) => is(both(a, b, (x, y) => Math.abs(x - y)))],
  [/^ה?מכפלה/, (is) => ({ a, b }) => is(both(a, b, (x, y) => x * y))],
  [/^ה?(?:מקסימום|מקס|גדול(?! מ)|גבוה(?! מ))/, (is) => ({ a, b }) => is(both(a, b, Math.max))],
  [/^ה?(?:מינימום|מינ|קטן(?! מ)|נמוך(?! מ))/, (is) => ({ a, b }) => is(both(a, b, Math.min))],
  [/^ה?ראשו(?:ן|נה)/, (is) => ({ a }) => is(a)],
  [/^ה?שני(?:יה|ה)?(?=\s|$|[=<>≤≥])/, (is) => ({ b }) => is(b)],
  [/^(?:לפחות (?:אחד|אחת|פעם אחת)|יצא)/, (is) => ({ a, b }) => is(a) || is(b)],
  [/^בדיוק (?:אחד|אחת|פעם אחת)/, (is) => ({ a, b }) => is(a) !== is(b)],
  [/^(?:שניהם|שתיהן|פעמיים)/, (is) => ({ a, b }) => is(a) && is(b)],
];

/** The results that fit a condition: הסכום 7, "הסכום 7 או המקסימום 2", "לא שווים". Throws a message for the teacher. */
export const matching = (all: readonly Outcome[], typed: string): Outcome[] => all.filter(readCondition(typed, new Set(all.flatMap(({ a, b }) => [a, b]))));
function readCondition(typed: string, words: ReadonlySet<string>): (o: Outcome) => boolean {
  const s = typed.trim().replace(/\s+/g, " ").replace(/־/g, "-");
  for (const [word, join] of [[" או ", "some"], [" וגם ", "every"]] as const) {
    if (!s.includes(word)) continue;
    const parts = s.split(word).map((part) => readCondition(part, words));
    return (o) => parts[join]((is) => is(o));
  }
  if (s.startsWith("לא ")) { const is = readCondition(s.slice(3), words); return (o) => !is(o); }
  if (/^(?:(?:שניהם|שתיהן) )?(?:שווים|שוות|זהים|זהות|אותה תוצאה|דאבל)$/.test(s)) return ({ a, b }) => a === b;
  if (/^(?:(?:שניהם|שתיהן) )?(?:שונים|שונות)$/.test(s)) return ({ a, b }) => a !== b;
  for (const [about, make] of ABOUT) {
    const m = about.exec(s);
    if (m) return make(testOf(s.slice(m[0].length), words));
  }
  throw new Error(HELP);
}

// ---------- the probability ----------

/** P(הסכום 7)=6/36=1/6, and with a condition P(A|B)=(2/36)/(6/36)=2/6=1/3. */
export function twoTex(all: number, picked: number, given: number | null, typed: string, typedGiven: string): string {
  const name = (s: string, letter: string) => (s.trim() ? wordTex(s.trim()) : letter);
  const tex = (n: number, d: number) => `\\frac{${n}}{${d}}`;
  const short = (n: number, d: number) => { const value = valueTex(formatFraction(frac(n, d), "fraction")); return value === tex(n, d) ? "" : `=${value}`; };
  if (given === null) return `P\\left(${name(typed, "A")}\\right)=${tex(picked, all)}${short(picked, all)}`;
  if (!given) throw new Error("התנאי לא קורה אף פעם, ולכן אי אפשר לחלק בהסתברות שלו");
  const letters = typed.trim() || typedGiven.trim() ? "" : "=\\frac{P\\left(A\\cap B\\right)}{P\\left(B\\right)}";
  return `P\\left(${name(typed, "A")}\\mid ${name(typedGiven, "B")}\\right)${letters}=\\frac{${tex(picked, all)}}{${tex(given, all)}}=${tex(picked, given)}${short(picked, given)}`;
}
