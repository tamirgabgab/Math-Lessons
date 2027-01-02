import { bin, evaluate, neg, num, parseExpr, substitute, variable, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { latexToGgb } from "../solve/latexToGgb";
import { close, fraction, NoWay, ratio, tex as write, wrapped, type Solved } from "../steps/common";
import { solveEquation } from "../steps/equation";
import { solveSystem, type Pair } from "../steps/system";

/** Word problems with a table: each row has a rate, a time and an amount, and amount = rate · time. */
export type Subject = "motion" | "work" | "percent" | "trade" | "mixture" | "area";
export interface Row {
  name: string;
  rate: string;
  time: string;
  amount: string;
}
export type Drawing = "toward" | "same" | "back" | "corner" | "chain" | "job" | "percent" | "trade" | "jars" | "rects";
export interface Problem {
  subject: Subject;
  rows: Row[];
  /** Equations in v1, t1, s1 (or N1, t1, A1), x and y. */
  relations: string[];
  /** What x and y are. */
  x: string;
  y: string;
  drawing: Drawing;
}

export type Column = "rate" | "time" | "amount";
export const COLUMNS: readonly Column[] = ["rate", "time", "amount"];
export const LETTERS: Record<Subject, Record<Column, string>> = {
  motion: { rate: "v", time: "t", amount: "s" }, work: { rate: "N", time: "t", amount: "A" },
  percent: { rate: "b", time: "k", amount: "a" }, trade: { rate: "p", time: "n", amount: "c" },
  mixture: { rate: "c", time: "m", amount: "d" }, area: { rate: "a", time: "b", amount: "s" },
};
export const HEADERS: Record<Subject, Record<Column, string>> = {
  motion: { rate: "מהירות", time: "זמן", amount: "דרך" }, work: { rate: "הספק", time: "זמן", amount: "עבודה" },
  percent: { rate: "ערך לפני", time: "מקדם", amount: "ערך אחרי" }, trade: { rate: "מחיר ליחידה", time: "כמות", amount: "סכום" },
  mixture: { rate: "ריכוז", time: "כמות התמיסה", amount: "כמות החומר" }, area: { rate: "אורך", time: "רוחב", amount: "שטח" },
};
/** The columns whose names are feminine: "לא חיובית". */
const FEMININE: Record<Subject, readonly Column[]> = { motion: ["rate", "amount"], work: ["amount"], percent: [], trade: ["time"], mixture: ["time", "amount"], area: [] };
const HOURS: readonly Subject[] = ["motion", "work"];
/** An equation of the right form, for the messages. */
const SAMPLE: Record<Subject, string> = { motion: "s1+s2=300", work: "A1+A2=1", percent: "a2=192", trade: "c1+c2=500", mixture: "d1+d2=d3", area: "s2=s1+4" };

/** Σ of the names in an equation: v1 → a letter that nothing else uses. */
const HIDDEN = "ABCDEFGHJKLM";
const slot = (row: number, c: Column) => HIDDEN[row * 3 + COLUMNS.indexOf(c)];
export const nameOf = (s: Subject, row: number, c: Column) => `${LETTERS[s][c]}_{${row + 1}}`;

/** 1:20 → 1⅓ hours, and 2x, 300/x, x+20 as they are written. */
export function readCell(text: string, what: string): Expr {
  const raw = text.trim().replace(/−/g, "-").replace(/(\d+(?:\.\d+)?)\s*%/g, (_, n: string) => String(Number(n) / 100));
  const clock = /^(\d+):([0-5]\d)$/.exec(raw);
  if (clock) return ratio(Number(clock[1]) * 60 + Number(clock[2]), 60);
  let e: Expr;
  try {
    e = parseExpr(latexToGgb(raw).ggb);
  } catch {
    throw new NoWay(`לא הצלחתי לקרוא את ${what}: ${raw}. אפשר לכתוב מספר, x+20, 300/x או שעות כמו 1:20`);
  }
  const other = [...lettersOf(e)].find((l) => l !== "x" && l !== "y");
  if (other) throw new NoWay(`בטבלה משתמשים רק בנעלמים x ו-y, ויש ב${what} גם ${other}`);
  return e;
}
export function lettersOf(e: Expr, out = new Set<string>()): Set<string> {
  if (e.t === "var") out.add(e.name);
  else if (e.t === "neg") lettersOf(e.a, out);
  else if (e.t === "bin") { lettersOf(e.a, out); lettersOf(e.b, out); }
  else if (e.t === "call") e.args.forEach((x) => lettersOf(x, out));
  return out;
}

const tex = (e: Expr) => write(e);
const product = (a: Expr, b: Expr): Expr => {
  if ((a.t === "num" && a.v === 0) || (b.t === "num" && b.v === 0)) return num(0);
  if (a.t === "num" && b.t === "num") return ratioOf(a.v * b.v);
  if (a.t === "num" && a.v === 1) return b;
  if (a.t === "neg") return neg(product(a.a, b));
  if (b.t === "num" && b.v === 1) return a;
  // 2·(x/3) and (1/x)·3 are one quotient
  if (a.t === "bin" && a.op === "/" && !(b.t === "bin" && b.op === "/")) return bin("/", product(a.a, b), a.b);
  if (b.t === "bin" && b.op === "/" && !(a.t === "bin" && a.op === "/")) return bin("/", product(a, b.a), b.b);
  return b.t === "num" ? bin("*", b, a) : bin("*", a, b);
};
const quotient = (a: Expr, b: Expr): Expr => {
  if (a.t === "num" && b.t === "num" && b.v) return ratioOf(a.v / b.v);
  if (b.t === "num" && b.v === 1) return a;
  // 1 : (1/x) = x
  if (b.t === "bin" && b.op === "/") return product(a, b.a.t === "num" && b.a.v === 1 ? b.b : bin("/", b.b, b.a));
  return bin("/", a, b);
};
const ratioOf = (v: number) => { const f = fraction(v); return f ? ratio(f[0], f[1]) : num(v); };

export interface Table {
  cells: Record<Column, Expr>[];
  /** The cell of each row that was calculated. null when the row was full. */
  filled: (Column | null)[];
}
/** The table in numbers, when x and y are known. */
export const valuesAt = (t: Table, vars: Record<string, number>) => t.cells.map((c) => Object.fromEntries(COLUMNS.map((x) => [x, evaluate(c[x], vars)])) as Record<Column, number>);
export function complete(p: Problem): Table {
  const names = HEADERS[p.subject];
  if (p.rows.length < 1 || p.rows.length > 4) throw new NoWay("אפשר לכתוב עד 4 שורות");
  const filled: (Column | null)[] = [];
  const cells = p.rows.map((row, i) => {
    const who = row.name.trim() || `שורה ${i + 1}`;
    const empty = COLUMNS.filter((c) => !row[c].trim());
    if (empty.length > 1) throw new NoWay(`בשורה "${who}" צריך למלא לפחות שניים: ${COLUMNS.map((c) => names[c]).join(", ")}. מה שלא נתון מסמנים ב-x`);
    const own = Object.fromEntries(COLUMNS.filter((c) => row[c].trim()).map((c) => [c, readCell(row[c], `ה${names[c]} של "${who}"`)])) as Record<Column, Expr>;
    filled.push(empty[0] ?? null);
    if (empty[0] === "amount") own.amount = product(own.rate, own.time);
    if (empty[0] === "time") own.time = quotient(own.amount, own.rate);
    if (empty[0] === "rate") own.rate = quotient(own.amount, own.time);
    return own;
  });
  return { cells, filled };
}

const RELATION = /([vtsnakbpcmd])_?\{?([1-9])\}?/gi;
interface Relation { L: Expr; R: Expr }
export function readRelation(text: string, p: Problem): Relation {
  const sides = text.split("=");
  if (sides.length !== 2 || sides.some((s) => !s.trim())) throw new NoWay(`המשוואה "${text.trim()}" צריכה להיות מהצורה ${SAMPLE[p.subject]}`);
  const own = LETTERS[p.subject];
  const [L, R] = sides.map((side) => {
    // "1:20" is a time here too
    const clocks = side.replace(/(\d+):([0-5]\d)/g, (_, h: string, m: string) => `(${Number(h) * 60 + Number(m)}/60)`);
    const hidden = clocks.replace(RELATION, (all, letter: string, digit: string) => {
      const c = COLUMNS.find((x) => own[x].toLowerCase() === letter.toLowerCase());
      if (!c) throw new NoWay(`אין כאן ${all}. האותיות הן ${COLUMNS.map((x) => `${own[x]} ל${HEADERS[p.subject][x]}`).join(", ")}`);
      if (Number(digit) > p.rows.length) throw new NoWay(`אין שורה ${digit} בטבלה, ולכן אין ${all}`);
      return ` ${slot(Number(digit) - 1, c)} `;
    });
    const loose = /[A-Z]/.exec(clocks.replace(RELATION, ""));
    if (loose) throw new NoWay(`ל-${loose[0]} צריך להוסיף את מספר השורה, למשל ${own.amount}1`);
    let e: Expr;
    try {
      e = parseExpr(latexToGgb(hidden).ggb);
    } catch {
      throw new NoWay(`לא הצלחתי לקרוא את המשוואה "${text.trim()}"`);
    }
    const other = [...lettersOf(e)].find((l) => l !== "x" && l !== "y" && !HIDDEN.includes(l));
    if (other) throw new NoWay(`במשוואה "${text.trim()}" יש אות לא מוכרת: ${other}`);
    return e;
  });
  return { L, R };
}
export const eachSlot = (p: Problem, e: Expr, by: (row: number, c: Column) => Expr) =>
  p.rows.reduce<Expr>((s, _, i) => COLUMNS.reduce<Expr>((t, c) => substitute(t, slot(i, c), by(i, c)), s), e);

/** The table as it's written on a board: the columns go from the right. */
export function tableTex(p: Problem, t: Table): string {
  const head = [...COLUMNS].reverse().map((c) => `\\text{${HEADERS[p.subject][c].replace("כמות ה", "ה")} }${LETTERS[p.subject][c]}`);
  const rows = t.cells.map((cell, i) => [...[...COLUMNS].reverse().map((c) => { const s = tex(cell[c]); return s.includes("\\frac") ? `\\displaystyle ${s}` : s; }), `\\text{${(p.rows[i].name.trim() || `שורה ${i + 1}`).replace(/[\\{}$%&#_^~]/g, " ")}}`]);
  return `\\begin{array}{|c|c|c|r|} \\hline ${[[...head, ""], ...rows].map((r) => r.join(" & ")).join(" \\\\ \\hline ")} \\\\ \\hline \\end{array}`;
}

/** 1.5 → 1:30, for hours that aren't whole. */
export function clock(hours: number): string | null {
  const minutes = Math.round(hours * 60);
  if (Math.abs(hours * 60 - minutes) > 1e-6 || minutes % 60 === 0 || hours <= 0) return null;
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  const parts = [h === 1 ? "שעה" : h === 2 ? "שעתיים" : h ? `${h} שעות` : "", m === 1 ? "דקה" : `${m} דקות`].filter(Boolean);
  return parts.join(" ו-").replace("ו-דקה", "ודקה");
}

export interface WordSolution {
  table: string;
  steps: Step[];
  verified: boolean;
  /** Every cell of the table in the solution that fits. */
  values: Record<Column, number>[] | null;
  /** x and y in that solution. */
  unknowns?: Record<string, number>;
  note?: string;
}

export function solveProblem(p: Problem): WordSolution {
  const t = complete(p);
  const names = HEADERS[p.subject];
  const own = LETTERS[p.subject];
  const steps: Step[] = [];
  const used = new Set<string>([...t.cells.flatMap((c) => COLUMNS.flatMap((x) => [...lettersOf(c[x])])), ...p.relations.flatMap((r) => { const e = r.trim() ? readRelation(r, p) : null; return e ? [...lettersOf(e.L), ...lettersOf(e.R)] : []; })].filter((l) => l === "x" || l === "y"));
  if (!used.size) throw new NoWay("אין בטבלה נעלם. מסמנים ב-x את מה שמחפשים");
  const meaning = ([["x", p.x], ["y", p.y]] as const).filter(([v, m]) => used.has(v) && m.trim());
  if (meaning.length) steps.push({ text: `**נעלמים.** נסמן: ${meaning.map(([v, m]) => `$${v}$ = ${m.trim()}`).join(", ")}.` });
  const table = tableTex(p, t);
  steps.push({ why: `**טבלה.** את התא שחסר בכל שורה משלימים לפי $${own.amount}=${own.rate}\\cdot ${own.time}$`, latex: table });
  const about = t.filled.flatMap((c, i) => (c ? [`${nameOf(p.subject, i, c)}=${tex(t.cells[i][c])}`] : []));
  if (about.length) steps.push({ why: "כך השלמנו את התאים", latex: about.join(",\\qquad ") });

  // the equations: the ones that were typed, and a full row that has an unknown
  const pairs: Pair[] = [];
  p.relations.filter((r) => r.trim()).forEach((r) => {
    const { L, R } = readRelation(r, p);
    const put = (e: Expr) => eachSlot(p, e, (i, c) => t.cells[i][c]);
    const show = (e: Expr) => tex(eachSlot(p, e, (i, c) => variable(nameOf(p.subject, i, c))));
    const pair: Pair = [put(L), put(R)];
    pairs.push(pair);
    const said = `${show(L)}=${show(R)}`;
    const now = `${tex(pair[0])}=${tex(pair[1])}`;
    steps.push({ why: `**${"משוואה"}${p.relations.filter((x) => x.trim()).length > 1 ? ` ${pairs.length}` : ""}.** לפי הנתונים`, latex: said });
    if (now !== said) steps.push({ why: "מציבים מהטבלה", latex: now });
  });
  t.filled.forEach((c, i) => {
    const cell = t.cells[i];
    if (c || !COLUMNS.some((x) => lettersOf(cell[x]).size)) return;
    pairs.push([product(cell.rate, cell.time), cell.amount]);
    steps.push({ why: `**משוואה.** בשורה "${p.rows[i].name.trim() || i + 1}" כל התאים מלאים, ולכן $${own.rate}\\cdot ${own.time}=${own.amount}$ היא משוואה`, latex: `${wrapped(cell.rate)}\\cdot ${wrapped(cell.time)}=${tex(cell.amount)}` });
  });
  if (pairs.length !== used.size) {
    throw new NoWay(pairs.length < used.size
      ? used.size === 1 ? "חסרה משוואה: משפט מהשאלה שעוד לא השתמשנו בו, למשל s1=s2" : `יש ${used.size} נעלמים, ולכן צריך ${used.size} משוואות. יש ${pairs.length}`
      : used.size === 1 ? "יש נעלם אחד, ולכן צריך משוואה אחת בלבד. לפעמים אפשר לרוקן תא אחד בטבלה" : "יש יותר משוואות מנעלמים");
  }
  const solved: Solved = used.size === 1 ? solveEquation(pairs[0][0], pairs[0][1], [...used][0]) : solveSystem(pairs);
  // the first line repeats the equation
  steps.push(...solved.steps.slice(used.size === 1 && solved.steps[0]?.latex === steps[steps.length - 1].latex ? 1 : 0));

  const letters = [...used].sort();
  const valuesOf = (s: Record<string, { value: number }>) => {
    const vars = Object.fromEntries(letters.map((l) => [l, s[l].value]));
    return valuesAt(t, vars);
  };
  const all = solved.solutions ?? [];
  // an emptying pipe has a negative rate, and then its amount is negative too
  const signs = (row: number, c: Column) => p.subject === "work" && c !== "time" && /^\s*[-−]/.test(p.rows[row].rate || p.rows[row].amount) ? -1 : 1;
  // water has no substance in it: a zero that was typed is fine
  const empty = p.rows.map((row) => COLUMNS.some((c) => /^\s*0\s*%?\s*$/.test(row[c])));
  const wrong = (v: Record<Column, number>[]) => v.flatMap((row, i) => COLUMNS.filter((c) => !(row[c] * signs(i, c) > 1e-9) && !(empty[i] && c !== "time" && Math.abs(row[c]) < 1e-9)).map((c) => ({ i, c, value: row[c] })))[0];
  const fits = all.filter((s) => !wrong(valuesOf(s)) && letters.every((l) => s[l].value > 1e-9));
  for (const s of all) {
    if (fits.includes(s)) continue;
    const bad = wrong(valuesOf(s));
    const said = letters.map((l) => `${l}=${tex(s[l].expr)}`).join(",\\ ");
    const reason = bad ? `ה${names[bad.c]} של "${p.rows[bad.i].name.trim() || `שורה ${bad.i + 1}`}" לא ${signs(bad.i, bad.c) < 0 ? "מתאים" : FEMININE[p.subject].includes(bad.c) ? "חיובית" : "חיובי"}` : "הנעלם צריך להיות חיובי";
    steps.push({ why: `פוסלים את הפתרון, כי ${reason}`, latex: `${said}\\ \\times` });
  }
  if (!fits.length) {
    steps.push({ text: "**אין פתרון שמתאים לבעיה.** כדאי לבדוק את הנתונים ואת המשוואה." });
    return { table, steps, verified: solved.verified, values: null, note: solved.note };
  }
  const chosen = fits[0];
  const values = valuesOf(chosen);
  const said = letters.map((l) => {
    const time = HOURS.includes(p.subject) && t.cells.some((c) => c.time.t === "var" && c.time.name === l) ? clock(chosen[l].value) : null;
    const m = l === "x" ? p.x.trim() : p.y.trim();
    return `${m ? `${m}: ` : ""}$${l}=${tex(chosen[l].expr)}$${time ? ` (${time})` : ""}`;
  });
  steps.push({ text: `**תשובה.** ${said.join(", ")}.${fits.length > 1 ? " יש עוד פתרון שמתאים, והוא רשום למעלה." : ""}` });
  const check = t.cells.map((cell, i) => COLUMNS.map((c) => {
    const e = letters.reduce<Expr>((s, l) => substitute(s, l, chosen[l].expr), cell[c]);
    const f = fraction(values[i][c]);
    return `${nameOf(p.subject, i, c)}=${f ? tex(ratio(f[0], f[1])) : lettersOf(e).size ? "" : `${Number(values[i][c].toFixed(3))}`}`;
  }).join(",\\ "));
  steps.push({ why: "בדיקה: כל הגדלים בטבלה אחרי ההצבה", latex: check.length === 1 ? check[0] : `\\begin{array}{l} ${check.join(" \\\\ ")} \\end{array}` });
  const product_ = values.every((v) => close(v.rate * v.time, v.amount));
  return { table, steps, verified: solved.verified && product_, values, unknowns: Object.fromEntries(letters.map((l) => [l, chosen[l].value])), note: solved.note };
}
