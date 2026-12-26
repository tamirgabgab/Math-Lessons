import { add, frac, mul, toNumber, type Fraction } from "../probability/fraction";
import { event, equal, minus, one, over, probability, write, type Chance, type Style } from "../chance/common";
import { solveBinomial, type BinomialAsk } from "../chance/binomial";
import { readEvent, type TableAsk } from "../chance/table";
import { solveDraws, solveStages, type DrawAsk, type Group, type StagesAsk } from "../chance/tree";
import { Notes } from "../steps/common";
import { lengthOf, working, type Way } from "./common";

const r = String.raw;
const sum = (list: readonly Fraction[]) => list.reduce(add, frac(0));
const value = (latex: string) => latex.split(/=|\\approx /).pop()!.replace(/\s/g, "");

/** A two-stage tree, written as a table: a line for each group. */
export const stagesWays = (ask: StagesAsk, main: Chance): Way[] => working([() => {
  const { groups, goal, which } = ask;
  const names = groups.map((g, i) => event(g.name.trim() || `A_${i + 1}`));
  const B = ask.event.trim() || "B";
  const [E, not] = [event(B), r`\overline{${event(B)}}`];
  const typed = groups.map((g) => (g.p.trim() ? probability(g.p, g.name) : null));
  const q = groups.map((g) => probability(g.q, g.name));
  const style: Style = [...typed, ...q].some((v) => v?.style === "fraction") ? "fraction" : "decimal";
  const known = sum(typed.flatMap((v) => (v ? [v.value] : [])));
  const p = typed.map((v) => v?.value ?? minus(one, known));
  const W = (x: Fraction) => write(x, style);
  const yes = p.map((x, i) => mul(x, q[i].value));
  const no = p.map((x, i) => minus(x, yes[i]));
  const [Y, N] = [sum(yes), sum(no)];
  const target = Math.min(which, groups.length - 1);
  const table = (cells: boolean, foot: boolean) => r`\begin{array}{|c|c|c|c|} \hline  & ${E} & ${not} & \\ \hline ${names.map((n, i) => r`${n} & ${cells ? W(yes[i]) : ""} & ${cells ? W(no[i]) : ""} & ${W(p[i])} \\ \hline`).join(" ")}  & ${foot ? W(Y) : ""} & ${foot ? W(N) : ""} & 1 \\ \hline \end{array}`;
  const notes = new Notes();
  notes.aside("בונים טבלה: שורה לכל קבוצה. ההסתברות של כל קבוצה היא סכום השורה שלה", table(false, false));
  names.forEach((n, i) => {
    notes.aside(`השורה של $${n}$: כופלים, ואת התא השני משלימים בחיסור`, r`\begin{aligned}P(${n}\cap ${E})&=${W(p[i])}\cdot ${W(q[i].value)}${equal(yes[i], style)}\\ P(${n}\cap ${not})&=${W(p[i])}-${W(yes[i])}${equal(no[i], style)}\end{aligned}`);
  });
  notes.aside("מחברים כל עמודה", table(true, true));
  let out: Fraction;
  if (goal === "both") { out = yes[target]; notes.aside("קוראים מהטבלה", `P(${names[target]}\\cap ${E})=${W(out)}`); }
  else if (goal === "total") { out = Y; notes.aside("קוראים מהטבלה: סכום העמודה", `P(${E})=${W(out)}`); }
  else {
    const [cell, all, name] = goal === "bayes" ? [yes[target], Y, E] : [no[target], N, not];
    out = over(cell, all);
    notes.aside(`ידוע ש-$${name}$ קרה, ולכן נשארים בעמודה שלו: התא חלקי סכום העמודה`, r`P(${names[target]}\mid ${name})=\frac{${W(cell)}}{${W(all)}}${equal(out, style)}`);
  }
  const compare = goal === "both"
    ? "כאן העץ קצר יותר: מספיק ענף אחד."
    : goal === "total" ? "כאן העץ קצר יותר: מספיק לכפול לאורך הענפים המתאימים ולחבר. הטבלה עדיפה כשיש כמה סעיפים."
    : "בהסתברות מותנית הטבלה נוחה יותר: המונה והמכנה כבר כתובים בה, וכל סעיף נוסף הוא רק חילוק. לשאלה אחת בלבד העץ קצר יותר.";
  return { title: "בעזרת טבלה", steps: notes.steps, verified: value(main.answer) === value(W(out)), compare };
}]);

/** The table as a tree, when the conditions that are given are its branches. */
export const tableWays = (ask: TableAsk, main: Chance): Way[] => working((["A", "B"] as const).map((X) => () => {
  const Y = X === "A" ? "B" : "A";
  if (!ask.ask.trim()) return null;
  const given = ask.data.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean).map((part) => {
    const [name, v] = part.split("=");
    const e = readEvent(name);
    return { latex: e.latex, ...probability((v ?? "").replace(/\\frac\{(\d+)\}\{(\d+)\}/, "$1/$2"), name) };
  });
  const style: Style = given.some((g) => g.style === "fraction") ? "fraction" : "decimal";
  const bar = (s: string) => r`\overline{${s}}`;
  const find = (latex: string) => given.find((g) => g.latex.replace(/\s/g, "") === latex.replace(/\s/g, ""))?.value;
  const either = (yes: string, no: string) => { const [a, b] = [find(yes), find(no)]; return a ?? (b ? minus(one, b) : null); };
  const p = either(`P(${X})`, `P(${bar(X)})`);
  const q = [X, bar(X)].map((x) => either(r`P(${Y}\mid ${x})`, r`P(${bar(Y)}\mid ${x})`));
  if (!p || !q[0] || !q[1]) return null;
  const text = (f: Fraction) => (style === "fraction" ? `${f.n}/${f.d}` : String(toNumber(f)));
  const groups: Group[] = [{ name: X, p: text(p), q: text(q[0]) }, { name: bar(X), p: text(minus(one, p)), q: text(q[1]) }];
  const asked = readEvent(ask.ask.replace(/=.*$/, "")).latex.replace(/\s/g, "");
  const goals: [string, StagesAsk["goal"], number][] = [
    [`P(${Y})`, "total", 0],
    ...[X, bar(X)].flatMap((x, i): [string, StagesAsk["goal"], number][] => [[r`P(${x}\mid ${Y})`, "bayes", i], [r`P(${x}\mid ${bar(Y)})`, "bayesNot", i], [X === "A" ? r`P(${x}\cap ${Y})` : r`P(${Y}\cap ${x})`, "both", i]]),
  ];
  const goal = goals.find(([name]) => name.replace(/\s/g, "") === asked);
  if (!goal) return null;
  const tree = solveStages({ groups, event: Y, goal: goal[1], which: goal[2] });
  const steps = [{ text: `ההסתברויות המותנות שנתונות הן בדיוק הענפים של עץ: קודם $${X}$ או $${bar(X)}$, ואחר כך $${Y}$ או $${bar(Y)}$.` }, ...tree.steps];
  const answer = readAnswer(main.answer, asked);
  return {
    title: "בעזרת עץ", steps, verified: tree.verified && answer === value(tree.answer),
    compare: lengthOf(tree.steps) < lengthOf(main.steps) ? "כאן העץ קצר יותר: הנתונים הם ההסתברויות של הענפים, ולא צריך למלא את כל התאים. הטבלה עדיפה כשנתונים חיתוכים, או כשיש כמה סעיפים." : "כאן שתי הדרכים באותו אורך בערך.",
  };
}));
/** Several answers may stand in one line: the independence is there too. */
const readAnswer = (answer: string, asked: string) => value(answer.split(/,\s*\\(?:quad|qquad)|,\\ /).find((s) => s.replace(/\s/g, "").startsWith(asked)) ?? answer);

/** Adding the cases, or going through the complement. */
export const drawsWays = (ask: DrawAsk, main: Chance): Way[] => working([() => {
  if (!["least", "same", "different"].includes(ask.goal) || (ask.goal === "least" && ask.k < 1)) return null;
  const other = solveDraws({ ...ask, other: true });
  return through(other, main, ask.goal === "least" && ask.draws - ask.k + 1 > ask.k);
}]);
export const binomialWays = (ask: BinomialAsk, main: Chance): Way[] => working([() => {
  if (!["least", "most", "between"].includes(ask.goal)) return null;
  const [n, k, j] = [ask.n, ask.k, ask.j].map(Number);
  const inside = ask.goal === "least" ? n - k + 1 : ask.goal === "most" ? k + 1 : j - k + 1;
  const outside = n + 1 - inside;
  if (!outside || inside + outside > 12) return null;
  return through(solveBinomial({ ...ask, other: true }), main, outside < inside);
}]);
/** `used`: the first way went through the complement. */
function through(other: Chance, main: Chance, used: boolean): Way {
  const [a, b] = [lengthOf(main.steps), lengthOf(other.steps)];
  return {
    title: used ? "חישוב ישיר" : "דרך המשלים", steps: other.steps, verified: other.verified && value(other.answer) === value(main.answer),
    compare: a < b ? "כאן הדרך הראשונה קצרה יותר, כי יש בה פחות מקרים לחשב. כדאי לספור את המקרים בשני הצדדים לפני שמתחילים." : a > b ? "כאן הדרך הזאת קצרה יותר, כי יש בה פחות מקרים לחשב." : "כאן שתי הדרכים באותו אורך: מספר המקרים שווה בערך.",
  };
}
