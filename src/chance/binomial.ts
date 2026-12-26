import { binomial, buildBinomialChart } from "../draw/binomial";
import { frac, mul, toNumber, type Fraction } from "../probability/fraction";
import { Notes, NoWay } from "../steps/common";
import { equalNumber, minus, one, probability, write, type Chance } from "./common";

export type BinomialGoal = "exactly" | "least" | "most" | "between" | "given" | "findP" | "ratio" | "findN";
export interface BinomialAsk {
  goal: BinomialGoal;
  n: string;
  p: string;
  k: string;
  /** The second number: the end of the range, or what is given. */
  j: string;
  /** The probability that is known, or how many times bigger. */
  q: string;
  /** The longer way: through the complement when adding is shorter, and the other way around. */
  other?: boolean;
}
const choose = (n: number, k: number) => { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return Math.round(c); };
const count = (raw: string, name: string, from: number, to: number) => {
  const v = Number(raw.trim() || NaN);
  if (!Number.isInteger(v) || v < from || v > to) throw new NoWay(`${name}: צריך להיות מספר שלם בין ${from} ל-${to}`);
  return v;
};
const N = (v: number) => String(Number(v.toFixed(4)));

export function solveBinomial(ask: BinomialAsk): Chance {
  const notes = new Notes();
  const { goal } = ask;
  if (goal === "findN") return smallest();
  const n = count(ask.n, "מספר הניסויים", 1, 100);
  if (goal === "findP" || goal === "ratio") return success();
  const { value: p, style } = probability(ask.p, "ההסתברות להצלחה");
  const q = minus(one, p);
  const [P, Q] = [write(p, style), write(q, style)];
  const [bp, bq] = [p, q].map((x) => (x.d === 1 || style === "decimal" ? write(x, style) : `\\left(${write(x, style)}\\right)`));
  const dist = binomial(n, toNumber(p));
  const k = count(ask.k, "k", 0, n);
  const j = goal === "between" || goal === "given" ? count(ask.j, "המספר השני", 0, n) : 0;
  if (goal === "between" && j < k) throw new NoWay("הקצה השני צריך להיות גדול מהראשון");
  if (goal === "given" && j > k) throw new NoWay("המספר שבתנאי צריך להיות קטן או שווה למספר שבשאלה");
  const times = (i: number) => (i === 1 ? "הצלחה אחת" : `${i} הצלחות`);
  const words = { exactly: `$P(X=${k})$: בדיוק ${times(k)}`, least: `$P(X\\ge ${k})$: לפחות ${times(k)}`, most: `$P(X\\le ${k})$: לכל היותר ${times(k)}`, between: `$P(${k}\\le X\\le ${j})$: בין ${k} ל-${j} הצלחות`, given: `$P(X\\ge ${k}\\mid X\\ge ${j})$: לפחות ${times(k)}, אם ידוע שהייתה לפחות ${j === 1 ? "הצלחה אחת" : `${j}`}` }[goal];
  const question = `חוזרים על ניסוי $${n}$ פעמים, בלי תלות בין הניסויים. ההסתברות להצלחה בכל ניסוי היא $${P}$.\nמצא את ${words}.`;
  notes.tell(`יש $${n}$ ניסויים בלתי תלויים עם אותה הסתברות להצלחה, ולכן ההתפלגות בינומית.`);
  notes.aside("הנתונים", `n=${n},\\quad p=${P},\\quad 1-p=${Q}`);
  notes.aside("נוסחת ברנולי", "P(X=k)=\\binom{n}{k}p^k(1-p)^{n-k}");

  /** The exact fraction, as long as its numbers are small. */
  const exact = (i: number): Fraction | null => (p.d ** n < 2e6 ? mul(frac(p.n ** i * (p.d - p.n) ** (n - i), p.d ** n), frac(choose(n, i))) : null);
  const said = new Set<number>();
  const show = (i: number) => {
    if (said.has(i)) return;
    said.add(i);
    const powers = [i ? `${bp}^{${i}}` : "", n - i ? `${bq}^{${n - i}}` : ""].filter(Boolean).join("\\cdot ");
    const e = style === "fraction" ? exact(i) : null;
    notes.aside(i === 0 ? "אף הצלחה: כל הניסויים נכשלים" : i === n ? "כל הניסויים מצליחים" : "", `P(X=${i})=${i === 0 || i === n ? "" : `\\binom{${n}}{${i}}`}${i === 0 || i === n ? "" : "\\cdot "}${powers}${i === 0 || i === n ? "" : `=${choose(n, i)}\\cdot ${powers}`}${e ? `=${write(e, "fraction")}` : equalNumber(dist[i])}`);
    const last = notes.steps[notes.steps.length - 1];
    last.latex = last.latex?.replaceAll("^{1}", "");
    if (!notes.steps[notes.steps.length - 1].why) delete notes.steps[notes.steps.length - 1].why;
  };
  /** P(from ≤ X ≤ to), by adding or by the complement. */
  const range = (from: number, to: number, name: string): number => {
    const inside = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const outside = Array.from({ length: n + 1 }, (_, i) => i).filter((i) => i < from || i > to);
    const total = inside.reduce((s, i) => s + dist[i], 0);
    if (!outside.length) { notes.aside("זה קורה תמיד", `${name}=1`); return 1; }
    const flip = outside.length < inside.length !== !!ask.other;
    const why = ask.other ? "מחשבים דרך המשלים" : "קצר יותר לחשב את המשלים";
    const list = flip ? outside : inside;
    if (list.length > 8) {
      notes.aside(flip ? `${why}. מחברים את האיברים (במחשבון)` : "מחברים את האיברים (במחשבון)", `${name}=${flip ? "1-" : ""}\\sum_{k=${list[0]}}^{${list[list.length - 1]}}\\binom{${n}}{k}${bp}^k\\cdot ${bq}^{${n}-k}${equalNumber(total)}`);
      return total;
    }
    if (flip) notes.tell(`${why}.`);
    if (list.length > 1 || flip) notes.aside(flip ? "המשלים" : "מחברים את כל האפשרויות", `${name}=${flip ? "1-" : ""}${flip && list.length > 1 ? "\\left(" : ""}${list.map((i) => `P(X=${i})`).join("+")}${flip && list.length > 1 ? "\\right)" : ""}`);
    list.forEach(show);
    const e = style === "fraction" ? list.map(exact) : [];
    const parts = list.map((i, at) => (e[at] ? write(e[at]!, "fraction") : N(dist[i])));
    if (list.length > 1 || flip) notes.aside("מציבים", `${name}=${flip ? "1-" : ""}${flip && list.length > 1 ? "\\left(" : ""}${parts.join("+")}${flip && list.length > 1 ? "\\right)" : ""}${equalNumber(total)}`);
    return total;
  };
  let value: number;
  let chosen = (i: number) => i === k;
  if (goal === "exactly") { show(k); value = dist[k]; }
  else if (goal === "least") { value = range(k, n, `P(X\\ge ${k})`); chosen = (i) => i >= k; }
  else if (goal === "most") { value = range(0, k, `P(X\\le ${k})`); chosen = (i) => i <= k; }
  else if (goal === "between") { value = range(k, j, `P(${k}\\le X\\le ${j})`); chosen = (i) => i >= k && i <= j; }
  else {
    notes.tell(`אם היו לפחות ${k} הצלחות, אז בוודאי היו לפחות ${j}. לכן החיתוך הוא $X\\ge ${k}$.`);
    notes.aside("הסתברות מותנית", `P(X\\ge ${k}\\mid X\\ge ${j})=\\frac{P(X\\ge ${k})}{P(X\\ge ${j})}`);
    const top = range(k, n, `P(X\\ge ${k})`);
    const bottom = range(j, n, `P(X\\ge ${j})`);
    if (!bottom) throw new NoWay("ההסתברות של התנאי היא 0");
    value = top / bottom;
    notes.aside("מחלקים", `\\frac{${N(top)}}{${N(bottom)}}${equalNumber(value)}`);
    chosen = (i) => i >= k;
  }
  const e = goal === "exactly" && style === "fraction" ? exact(k) : null;
  // the same sum again, with the pattern of Pascal and not with logarithms
  let row = [1];
  for (let i = 0; i < n; i++) row = Array.from({ length: row.length + 1 }, (_, t) => (row[t] ?? 0) * toNumber(q) + (row[t - 1] ?? 0) * toNumber(p));
  const sumOf = (test: (i: number) => boolean) => row.reduce((s, x, i) => (test(i) ? s + x : s), 0);
  const check = sumOf(chosen) / (goal === "given" ? sumOf((i) => i >= j) : 1);
  return { question, steps: notes.steps, answer: e ? write(e, "fraction") : equalNumber(value).replace(/^=/, ""), verified: Math.abs(check - value) < 1e-9, sketch: buildBinomialChart(dist, chosen) };

  /** p, from a probability that is known. */
  function success(): Chance {
    if (goal === "findP") {
      const { value: known, style: s } = probability(ask.q, "ההסתברות הנתונה");
      const v = toNumber(known);
      if (v <= 0 || v >= 1) throw new NoWay("ההסתברות הנתונה צריכה להיות בין 0 ל-1, בלי הקצוות");
      const rest = minus(one, known);
      const root = (1 - v) ** (1 / n);
      notes.tell("\"לפחות הצלחה אחת\" הוא המשלים של \"אף הצלחה\".");
      notes.aside("המשלים", `P(X=0)=1-${write(known, s)}=${write(rest, s)}`);
      notes.aside("אף הצלחה: כל הניסויים נכשלו", `(1-p)^{${n}}=${write(rest, s)}`);
      notes.aside("מוציאים שורש. ההסתברות לא שלילית, ולכן יש רק פתרון אחד", `1-p=\\sqrt${n === 2 ? "" : `[${n}]`}{${write(rest, s)}}${equalNumber(root)}`);
      notes.aside("ההסתברות להצלחה", `p${equalNumber(1 - root)}`);
      return end(1 - root, `חוזרים על ניסוי $${n}$ פעמים, בלי תלות. ההסתברות שתהיה לפחות הצלחה אחת היא $${write(known, s)}$.\nמצא את ההסתברות להצלחה בניסוי אחד.`, (d) => Math.abs(1 - d[0] - v) < 1e-9, (i) => i >= 1);
    }
    const a = count(ask.k, "k", 0, n);
    const b = count(ask.j, "המספר השני", 0, n);
    if (a === b) throw new NoWay("צריך שני מספרים שונים של הצלחות");
    const times = Number(ask.q.trim().includes("/") ? toNumber(frac(Number(ask.q.split("/")[0]), Number(ask.q.split("/")[1]) || 1)) : ask.q.trim() || NaN);
    if (!(times > 0)) throw new NoWay("צריך לכתוב פי כמה, למשל 2");
    const [hi, lo] = [Math.max(a, b), Math.min(a, b)];
    const step = hi - lo;
    // C(n,a)pᵃqⁿ⁻ᵃ = c·C(n,b)pᵇqⁿ⁻ᵇ
    const ratio = a > b ? (times * choose(n, b)) / choose(n, a) : choose(n, a) / (times * choose(n, b));
    const t = ratio ** (1 / step);
    const p0 = t / (1 + t);
    const c = times === 1 ? "" : `${N(times)}\\cdot `;
    const term = (i: number) => (`${choose(n, i) === 1 ? "" : `${choose(n, i)}`}${i ? `p^{${i}}` : ""}${n - i ? `(1-p)^{${n - i}}` : ""}` || "1").replaceAll("^{1}", "");
    notes.aside("כותבים את הנתון לפי נוסחת ברנולי", `\\binom{${n}}{${a}}p^{${a}}(1-p)^{${n - a}}=${c}\\binom{${n}}{${b}}p^{${b}}(1-p)^{${n - b}}`.replaceAll("^{1}", ""));
    notes.aside("מחשבים את המקדמים", `${term(a)}=${c}${term(b)}`);
    const common = [lo ? `p^{${lo}}` : "", n - hi ? `(1-p)^{${n - hi}}` : ""].filter(Boolean).join("").replaceAll("^{1}", "");
    const pw = (s: string) => (step === 1 ? s : `${s}^{${step}}`);
    const [left, right] = a > b ? [`${choose(n, a)}${pw("p")}`, `${N(times * choose(n, b))}${pw("(1-p)")}`] : [`${choose(n, a)}${pw("(1-p)")}`, `${N(times * choose(n, b))}${pw("p")}`];
    notes.aside(common ? `מחלקים ב-$${common}$. מותר, כי $0<p<1$` : "מסדרים", `${left}=${right}`);
    if (step > 1) notes.aside("מחלקים ומוציאים שורש. שני הבסיסים חיוביים", `\\frac{p}{1-p}=\\sqrt[${step === 2 ? "" : step}]{${N(ratio)}}${equalNumber(t)}`.replace("\\sqrt[]", "\\sqrt"));
    const f = nearFraction(p0);
    notes.aside("פותרים משוואה ממעלה ראשונה", `p${f ? `=${write(f, "fraction")}` : equalNumber(p0)}`);
    return end(p0, `חוזרים על ניסוי $${n}$ פעמים, בלי תלות. ההסתברות לבדיוק ${a === 1 ? "הצלחה אחת" : `$${a}$ הצלחות`} ${times === 1 ? "שווה להסתברות" : `גדולה פי $${N(times)}$ מההסתברות`} לבדיוק ${b === 1 ? "הצלחה אחת" : `$${b}$ הצלחות`}.\nמצא את ההסתברות להצלחה בניסוי אחד ($0<p<1$).`, (d) => Math.abs(d[a] - times * d[b]) < 1e-9, (i) => i === a || i === b, f);
  }
  function end(p0: number, question: string, fits: (dist: number[]) => boolean, chosen: (i: number) => boolean, f: Fraction | null = null): Chance {
    const dist = binomial(n0(), p0);
    return { question, steps: notes.steps, answer: `p${f ? `=${write(f, "fraction")}` : equalNumber(p0)}`, verified: fits(dist), sketch: buildBinomialChart(dist, chosen) };
  }
  function n0() { return count(ask.n, "מספר הניסויים", 1, 100); }

  /** The smallest n with P(X ≥ 1) ≥ q. */
  function smallest(): Chance {
    const { value: p1, style: s } = probability(ask.p, "ההסתברות להצלחה");
    const { value: known, style: s2 } = probability(ask.q, "ההסתברות הנדרשת");
    const [a, v] = [toNumber(p1), toNumber(known)];
    if (a <= 0 || a >= 1 || v <= 0 || v >= 1) throw new NoWay("שתי ההסתברויות צריכות להיות בין 0 ל-1, בלי הקצוות");
    const [q1, rest] = [minus(one, p1), minus(one, known)];
    const edge = Math.log(1 - v) / Math.log(1 - a);
    const n1 = Math.ceil(edge - 1e-9);
    const Q1 = write(q1, s);
    notes.tell("\"לפחות הצלחה אחת\" הוא המשלים של \"אף הצלחה\".");
    notes.aside("כותבים אי־שוויון", `1-${/frac/.test(Q1) ? `\\left(${Q1}\\right)` : Q1}^n\\ge ${write(known, s2)}`);
    notes.aside("מבודדים את החזקה", `${/frac/.test(Q1) ? `\\left(${Q1}\\right)` : Q1}^n\\le ${write(rest, s2)}`);
    notes.aside(`מוציאים $\\ln$ ומחלקים ב-$\\ln ${Q1}$. הוא שלילי, ולכן הסימן מתהפך`, `n\\ge\\frac{\\ln ${write(rest, s2)}}{\\ln ${Q1}}${equalNumber(edge)}`);
    notes.aside("$n$ הוא מספר שלם, ולכן מעגלים כלפי מעלה", `n=${n1}`);
    const at = (n: number) => 1 - (1 - a) ** n;
    notes.aside("בדיקה", `n=${n1}:\\ ${N(at(n1))}\\ge ${write(known, s2)}${n1 > 1 ? `,\\qquad n=${n1 - 1}:\\ ${N(at(n1 - 1))}<${write(known, s2)}` : ""}`);
    return {
      question: `ההסתברות להצלחה בניסוי היא $${write(p1, s)}$. כמה פעמים לפחות צריך לחזור על הניסוי, כדי שההסתברות ללפחות הצלחה אחת תהיה לא פחות מ-$${write(known, s2)}$?`,
      steps: notes.steps, answer: `n=${n1}`, verified: at(n1) >= v - 1e-12 && (n1 === 1 || at(n1 - 1) < v), sketch: n1 <= 60 ? buildBinomialChart(binomial(n1, a), (i) => i >= 1) : [],
    };
  }
}
function nearFraction(v: number): Fraction | null {
  for (let d = 1; d <= 400; d++) if (Math.abs(v * d - Math.round(v * d)) < 1e-9) return frac(Math.round(v * d), d);
  return null;
}
