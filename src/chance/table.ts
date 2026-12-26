import { add, frac, mul, toNumber, type Fraction } from "../probability/fraction";
import { buildTable } from "../probability/table";
import { Notes, NoWay } from "../steps/common";
import { equal, factor, minus, over, probability, same, write, type Chance, type Style } from "./common";

/** c + k·x */
interface Lin { c: Fraction; k: Fraction }
const ZERO = frac(0);
const constant = (c: Fraction): Lin => ({ c, k: ZERO });
const plus = (a: Lin, b: Lin): Lin => ({ c: add(a.c, b.c), k: add(a.k, b.k) });
const less = (a: Lin, b: Lin): Lin => ({ c: minus(a.c, b.c), k: minus(a.k, b.k) });
const by = (a: Lin, q: Fraction): Lin => ({ c: mul(a.c, q), k: mul(a.k, q) });
const plain = (a: Lin) => !a.k.n;

/** Events by the four cells of the table: A∩B, A∩B', A'∩B, A'∩B'. */
type Set4 = number;
const EVENTS: Record<string, Set4> = { A: 0b1100, "A'": 0b0011, B: 0b1010, "B'": 0b0101 };
const NAME = new Map<Set4, string>([[0b1100, "A"], [0b0011, "\\overline{A}"], [0b1010, "B"], [0b0101, "\\overline{B}"], [0b1000, "A\\cap B"], [0b0100, "A\\cap\\overline{B}"], [0b0010, "\\overline{A}\\cap B"], [0b0001, "\\overline{A}\\cap\\overline{B}"], [0b1111, "\\Omega"]]);
/** The lines of the table: two parts and their sum. */
const LINES: [Set4, Set4, Set4][] = [[0b1100, 0b0011, 0b1111], [0b1010, 0b0101, 0b1111], [0b1000, 0b0100, 0b1100], [0b0010, 0b0001, 0b0011], [0b1000, 0b0010, 0b1010], [0b0100, 0b0001, 0b0101]];
const P = (s: Set4) => `P(${nameOf(s)})`;
const nameOf = (s: Set4): string => NAME.get(s) ?? unionName(s);
/** Three cells are a union, and the one that is left is the intersection of the complements. */
function unionName(s: Set4): string {
  return { 0b1110: "A\\cup B", 0b1101: "A\\cup\\overline{B}", 0b1011: "\\overline{A}\\cup B", 0b0111: "\\overline{A}\\cup\\overline{B}" }[s] ?? "?";
}

interface Read { of: Set4; given: Set4 | null; latex: string }
/** P(A|B'), P(A∩B), P(AUB) */
export function readEvent(raw: string): Read {
  const s = raw.replace(/\\mid|\\vert|\//g, "|").replace(/\\cap|&|∩|\bוגם\b/g, "∩").replace(/\\cup|∪|U|\bאו\b/g, "∪").replace(/\\overline\s*\{?([AB])\}?/g, "$1'").replace(/[’′`]|\\prime|\^\{'\}/g, "'").replace(/\\left|\\right|\\text|[{}\s$^]/g, "").replace(/^P\((.*)\)$/i, "$1");
  const one = (t: string): Set4 => {
    const m = /^\(?([AB]'?)(?:([∩∪]?)([AB]'?))?\)?$/.exec(t);
    if (!m) throw new NoWay(`לא הצלחתי לקרוא את "${raw}". כותבים למשל P(A|B), ‏P(A∩B') או P(A∪B)`);
    if (!m[3]) return EVENTS[m[1]];
    return m[2] === "∪" ? EVENTS[m[1]] | EVENTS[m[3]] : EVENTS[m[1]] & EVENTS[m[3]];
  };
  const [of, given] = s.split("|");
  const [x, y] = [one(of), given === undefined ? null : one(given)];
  return { of: x, given: y, latex: `P(${nameOf(x)}${y === null ? "" : `\\mid ${nameOf(y)}`})` };
}

export interface TableAsk {
  /** P(A)=0.6, P(B|A)=0.5 */
  data: string;
  /** What to find. Empty: only the table. */
  ask: string;
  independent: boolean;
}

export function solveTable({ data, ask, independent }: TableAsk): Chance {
  const notes = new Notes();
  const parts = data.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new NoWay("צריך לכתוב נתונים, למשל P(A)=0.6, P(B|A)=0.5");
  let style: Style = "decimal";
  const givens = parts.map((part) => {
    const i = part.indexOf("=");
    if (i < 0) throw new NoWay(`ב-"${part}" חסר סימן שוויון`);
    const p = probability(part.slice(i + 1).replace(/\\frac\{(\d+)\}\{(\d+)\}/, "$1/$2"), part.slice(0, i).trim());
    if (p.style === "fraction") style = "fraction";
    return { ...readEvent(part.slice(0, i)), value: p.value };
  });
  const W = (a: Fraction) => write(a, style);
  const goal = ask.trim() ? readEvent(ask.replace(/=.*$/, "")) : null;
  const question = `נתון: ${givens.map((g) => `$${g.latex}=${W(g.value)}$`).join(", ")}.\n${[goal ? `מצא את $${goal.latex}$.` : "השלם את טבלת ההסתברויות.", independent ? "האם $A$ ו-$B$ בלתי תלויים?" : ""].filter(Boolean).join(" ")}`;

  const known = new Map<Set4, Lin>([[0b1111, constant(frac(1))]]);
  let x: Fraction | null = null;
  const lin = (a: Lin): string => {
    if (plain(a)) return W(a.c);
    const k = Math.abs(toNumber(a.k)) === 1 ? "" : W(frac(Math.abs(a.k.n), a.k.d));
    if (!a.c.n) return `${a.k.n < 0 ? "-" : ""}${k}x`;
    return `${W(a.c)}${a.k.n < 0 ? "-" : "+"}${k}x`;
  };
  const wrap = (a: Lin) => (plain(a) ? factor(a.c, style) : /[+-]/.test(lin(a)) ? `\\left(${lin(a)}\\right)` : lin(a));
  /** Two expressions of the same thing: they give x, or they agree, or the data is wrong. */
  const meet = (a: Lin, b: Lin, why: string): void => {
    const d = less(a, b);
    if (plain(d)) {
      if (Math.abs(toNumber(d.c)) > 1e-9) throw new NoWay("הנתונים סותרים זה את זה");
      return;
    }
    x = mul(frac(-d.c.n, d.c.d), frac(d.k.d, d.k.n));
    notes.aside(why, `${lin(a)}=${lin(b)}\\ \\Rightarrow\\ x${equal(x, style)}`);
    for (const [s, l] of known) known.set(s, constant(add(l.c, mul(l.k, x))));
  };
  const put = (s: Set4, l: Lin, why: string, latex: string) => {
    const old = known.get(s);
    if (old) return meet(old, l, `שתי דרכים לכתוב את $${P(s)}$`);
    known.set(s, l);
    notes.aside(why, latex);
  };

  for (const g of givens) {
    if (g.given !== null) continue;
    if (NAME.has(g.of)) { if (known.has(g.of)) meet(known.get(g.of)!, constant(g.value), "נתון"); else known.set(g.of, constant(g.value)); continue; }
    const rest = 0b1111 & ~g.of;
    put(rest, constant(minus(frac(1), g.value)), `המשלים של $${nameOf(g.of)}$ הוא $${nameOf(rest)}$`, `${P(rest)}=1-${W(g.value)}=${W(minus(frac(1), g.value))}`);
  }
  const conditions = givens.filter((g) => g.given !== null);
  const used = new Set<object>();
  /** One more value from what is known. */
  const advance = (): boolean => {
    for (const g of conditions) {
      if (used.has(g)) continue;
      const [cell, base] = [g.of & g.given!, g.given!];
      if (!NAME.has(cell) || !NAME.has(base)) throw new NoWay(`את $${g.latex}$ הכלי לא יודע לקרוא כנתון`.replace(/\$/g, ""));
      if (cell === 0 || cell === base) throw new NoWay("הנתון המותנה לא מוסיף מידע");
      const [c, b] = [known.get(cell), known.get(base)];
      const other = base & ~cell;
      if (b) {
        used.add(g);
        const v = by(b, g.value);
        if (c) meet(c, v, `לפי ההסתברות המותנית $${g.latex}$`);
        else put(cell, v, `כופלים: $P(X\\cap Y)=P(Y)\\cdot P(X\\mid Y)$`, `${P(cell)}=${P(base)}\\cdot ${g.latex}=${wrap(b)}\\cdot ${W(g.value)}${plain(v) ? equal(v.c, style) : `=${lin(v)}`}`);
        return true;
      }
      if (c && g.value.n) {
        used.add(g);
        const v = by(c, frac(g.value.d, g.value.n));
        put(base, v, "מההגדרה של הסתברות מותנית", `${g.latex}=\\frac{${P(cell)}}{${P(base)}}\\ \\Rightarrow\\ ${P(base)}=\\frac{${lin(c)}}{${W(g.value)}}${plain(v) ? equal(v.c, style) : `=${lin(v)}`}`);
        return true;
      }
      // the other part of the same line: P(A'|B) = 1 − P(A|B)
      if (known.has(other) && g.value.n !== g.value.d) {
        used.add(g);
        const q = minus(frac(1), g.value);
        const v = by(known.get(other)!, frac(q.d, q.n));
        put(base, v, "המשלים בתוך אותו תנאי", `P(${nameOf(other)})=${W(q)}\\cdot ${P(base)}\\ \\Rightarrow\\ ${P(base)}=\\frac{${lin(known.get(other)!)}}{${W(q)}}${plain(v) ? equal(v.c, style) : `=${lin(v)}`}`);
        return true;
      }
    }
    for (const [a, b, t] of LINES) {
      const have = [a, b, t].filter((s) => known.has(s));
      if (have.length !== 2) continue;
      const missing = [a, b, t].find((s) => !known.has(s))!;
      if (missing === t) {
        const v = plus(known.get(a)!, known.get(b)!);
        put(t, v, "חיבור בטבלה", `${P(t)}=${lin(known.get(a)!)}+${wrap(known.get(b)!)}=${lin(v)}`);
      } else {
        const part = missing === a ? b : a;
        const v = less(known.get(t)!, known.get(part)!);
        put(missing, v, t === 0b1111 ? "המשלים" : "חיסור בטבלה", `${P(missing)}=${t === 0b1111 ? "1" : lin(known.get(t)!)}-${wrap(known.get(part)!)}${lin(v) === `${t === 0b1111 ? "1" : lin(known.get(t)!)}-${lin(known.get(part)!)}` ? "" : `=${lin(v)}`}`);
      }
      return true;
    }
    // everything on a line is known, but one of them has x
    for (const [a, b, t] of LINES) {
      const [p, q, s] = [a, b, t].map((k) => known.get(k));
      if (!p || !q || !s) continue;
      const gap = less(plus(p, q), s);
      if (plain(gap)) {
        if (Math.abs(toNumber(gap.c)) > 1e-9) throw new NoWay("הנתונים סותרים זה את זה");
        continue;
      }
      meet(plus(p, q), s, `השורה או העמודה של $${nameOf(t)}$ בטבלה`);
      return true;
    }
    return false;
  };
  const finish = () => { while (known.size < 9 || conditions.some((g) => !used.has(g)) || [...known.values()].some((l) => !plain(l))) if (!advance()) break; };
  finish();
  if (known.size < 9 && conditions.some((g) => !used.has(g))) {
    // one unknown: the base of a condition that is still waiting
    const g = conditions.find((c) => !used.has(c))!;
    notes.aside("חסר נתון ישיר, ולכן מסמנים באות", `${P(g.given!)}=x`);
    known.set(g.given!, { c: ZERO, k: frac(1) });
    finish();
  }
  // the givens that were already known are checked too
  const value = (s: Set4): number | null => { const l = known.get(s); return l && plain(l) ? toNumber(l.c) : null; };
  const cells = [0b1000, 0b0100, 0b0010, 0b0001].map(value);
  const complete = cells.every((c) => c !== null);
  if (cells.some((c) => c !== null && (c < -1e-9 || c > 1 + 1e-9))) throw new NoWay("הנתונים לא אפשריים: מתקבלת הסתברות שלילית או גדולה מ-1");
  const measure = (s: Set4) => [0b1000, 0b0100, 0b0010, 0b0001].reduce((t, bit, i) => t + (s & bit ? cells[i]! : 0), 0);
  if (!complete) throw new NoWay("הנתונים לא מספיקים כדי להשלים את הטבלה");
  const verified = givens.every((g) => Math.abs((g.given === null ? measure(g.of) : measure(g.of & g.given) / measure(g.given)) - toNumber(g.value)) < 1e-9);
  const exact = (s: Set4): Fraction => (NAME.has(s) ? known.get(s)!.c : minus(frac(1), known.get(0b1111 & ~s)!.c));

  const row = (a: Set4, b: Set4, t: Set4) => [a, b, t].map((s) => W(exact(s))).join(" & ");
  notes.aside("הטבלה המלאה", `\\begin{array}{|c|c|c|c|} \\hline  & B & \\overline{B} & \\\\ \\hline A & ${row(0b1000, 0b0100, 0b1100)} \\\\ \\hline \\overline{A} & ${row(0b0010, 0b0001, 0b0011)} \\\\ \\hline  & ${row(0b1010, 0b0101, 0b1111)} \\\\ \\hline \\end{array}`);

  let answer = "";
  let right = verified;
  if (goal) {
    if (goal.given === null) {
      const v = exact(goal.of);
      if (NAME.has(goal.of)) notes.aside("קוראים מהטבלה", `${goal.latex}${equal(v, style)}`);
      else {
        const rest = 0b1111 & ~goal.of;
        notes.aside(`המשלים של $${nameOf(goal.of)}$ הוא $${nameOf(rest)}$`, `${goal.latex}=1-${P(rest)}=1-${W(exact(rest))}${equal(v, style)}`);
      }
      answer = `${goal.latex}${equal(v, style)}`;
      right &&= same(measure(goal.of), toNumber(v));
    } else {
      const both = goal.of & goal.given;
      const [top, bottom] = [both ? exact(both) : ZERO, exact(goal.given)];
      const v = over(top, bottom);
      const short = both === goal.of ? "" : `=\\frac{${both ? P(both) : "0"}}{${P(goal.given)}}`;
      notes.aside("הסתברות מותנית: החיתוך חלקי התנאי", `${goal.latex}${short || `=\\frac{${P(both)}}{${P(goal.given)}}`}=\\frac{${W(top)}}{${W(bottom)}}${equal(v, style)}`);
      answer = `${goal.latex}${equal(v, style)}`;
      right &&= same(measure(both) / measure(goal.given), toNumber(v));
    }
  }
  if (independent) {
    const [a, b, ab] = [exact(0b1100), exact(0b1010), exact(0b1000)];
    const product = mul(a, b);
    const yes = same(toNumber(product), toNumber(ab));
    notes.aside("בודקים אי־תלות: האם $P(A\\cap B)=P(A)\\cdot P(B)$?", `P(A)\\cdot P(B)=${W(a)}\\cdot ${W(b)}${equal(product, style)}${yes ? "=" : "\\ne "}${W(ab)}`);
    notes.tell(yes ? "**המאורעות בלתי תלויים.**" : "**המאורעות תלויים.**");
    answer += `${answer ? ",\\ " : ""}\\text{${yes ? "בלתי תלויים" : "תלויים"}}`;
  }
  const text = (s: Set4) => { const f = exact(s); return f.d === 1 ? String(f.n) : style === "fraction" ? `${f.n}/${f.d}` : String(Number(toNumber(f).toFixed(4))); };
  return {
    question, steps: notes.steps, answer: answer || "\\text{הטבלה}", verified: right,
    sketch: buildTable({ rowHeaders: ["A", "A'"], colHeaders: ["B", "B'"], cells: [[text(0b1000), text(0b0100)], [text(0b0010), text(0b0001)]], corner: "", totals: true, rtl: false }),
  };
}
