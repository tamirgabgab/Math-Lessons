import { add, frac, mul, toNumber, type Fraction } from "../probability/fraction";
import { buildTree, type TreeDirection } from "../probability/tree";
import { Notes, NoWay } from "../steps/common";
import { equal, equalNumber, event, minus, one, over, probability, same, write, type Chance, type Style } from "./common";

/** Two stages: which of the groups, and then whether the event happens. */
export type StageGoal = "total" | "bayes" | "bayesNot" | "both";
export interface Group { name: string; p: string; q: string }
export interface StagesAsk {
  groups: Group[];
  event: string;
  goal: StageGoal;
  /** The group of the question. */
  which: number;
  direction?: TreeDirection;
}
const sum = (xs: Fraction[]) => xs.reduce(add, frac(0));

export function solveStages({ groups, event: B, goal, which, direction = "rtl" }: StagesAsk): Chance {
  const notes = new Notes();
  const filled = groups.map((g, i) => ({ name: g.name.trim() || `A_${i + 1}`, p: g.p, q: g.q }));
  if (filled.length < 2) throw new NoWay("צריך לפחות שתי קבוצות");
  if (new Set(filled.map((g) => g.name)).size < filled.length) throw new NoWay("לשתי קבוצות יש אותו שם");
  const b = B.trim() || "B";
  const [E, not] = [event(b), /[א-ת]/.test(b) ? `\\overline{${event(b)}}` : `\\overline{${b}}`];
  // the last group may stay empty: it is what is left
  const typed = filled.map((g) => (g.p.trim() ? probability(g.p, `ההסתברות של ${g.name}`) : null));
  const q = filled.map((g) => probability(g.q, `ההסתברות של ${b} בתוך ${g.name}`));
  const style: Style = [...typed, ...q].some((v) => v?.style === "fraction") ? "fraction" : "decimal";
  const empty = typed.filter((v) => !v).length;
  if (empty > 1) throw new NoWay("אפשר להשאיר ריקה רק הסתברות אחת של קבוצה");
  const known = sum(typed.flatMap((v) => (v ? [v.value] : [])));
  if (toNumber(known) > 1 + 1e-9 || (!empty && !same(toNumber(known), 1))) throw new NoWay(`סכום ההסתברויות של הקבוצות הוא ${toNumber(known)}, והוא צריך להיות 1`);
  const p = typed.map((v) => v?.value ?? minus(one, known));
  const W = (x: Fraction) => write(x, style);
  const names = filled.map((g) => event(g.name));
  const target = Math.min(which, filled.length - 1);
  const data = filled.map((_, i) => `$P(${names[i]})=${W(p[i])}$, $P(${E}\\mid ${names[i]})=${W(q[i].value)}$`).join("\n");
  const asked = { total: `P(${E})`, bayes: `P(${names[target]}\\mid ${E})`, bayesNot: `P(${names[target]}\\mid ${not})`, both: `P(${names[target]}\\cap ${E})` }[goal];
  const question = `נתון:\n${data}\nמצא את $${asked}$.`;

  if (empty) {
    const i = typed.findIndex((v) => !v);
    notes.aside("סכום ההסתברויות של כל הקבוצות הוא 1", `P(${names[i]})=1-${typed.filter(Boolean).map((v) => W(v!.value)).join("-")}=${W(p[i])}`);
  }
  const happens = goal !== "bayesNot";
  const second = q.map((v) => (happens ? v.value : minus(one, v.value)));
  const D = happens ? E : not;
  if (!happens) filled.forEach((_, i) => notes.aside(`המשלים בתוך $${names[i]}$`, `P(${not}\\mid ${names[i]})=1-${W(q[i].value)}=${W(second[i])}`));
  const leaf = p.map((x, i) => mul(x, second[i]));
  let result: Fraction;
  if (goal === "both") {
    result = leaf[target];
    notes.aside("כופלים לאורך הענף בעץ", `${asked}=P(${names[target]})\\cdot P(${E}\\mid ${names[target]})=${W(p[target])}\\cdot ${W(second[target])}${equal(result, style)}`);
  } else {
    notes.tell(`$${D}$ יכול לקרות דרך כל אחת מהקבוצות. כופלים לאורך כל ענף, ומחברים את הענפים.`);
    const total = sum(leaf);
    notes.aside("ההסתברות השלמה", `\\begin{aligned}P(${D})&=${names.map((n) => `P(${n})\\cdot P(${D}\\mid ${n})`).join(names.some((n) => /text/.test(n)) || names.length > 2 ? "\\\\ &\\quad+" : "+")}\\\\ &=${p.map((x, i) => `${W(x)}\\cdot ${W(second[i])}`).join("+")}${equal(total, style)}\\end{aligned}`);
    result = total;
    if (goal !== "total") {
      result = over(leaf[target], total);
      notes.tell(`עכשיו ידוע ש-$${D}$ קרה, ולכן מחפשים איזה חלק ממנו הגיע מהענף של $${names[target]}$.`);
      notes.aside("הסתברות מותנית", `${asked}=\\frac{P(${names[target]}\\cap ${D})}{P(${D})}=\\frac{${W(p[target])}\\cdot ${W(second[target])}}{${W(total)}}${equal(result, style)}`);
    }
  }
  // again with plain numbers, and from the parts of 1
  const float = p.map((x, i) => toNumber(x) * toNumber(second[i]));
  const all = float.reduce((s, x) => s + x, 0);
  const want = goal === "both" ? float[target] : goal === "total" ? all : float[target] / all;
  const verified = same(want, toNumber(result)) && same(p.reduce((s, x) => s + toNumber(x), 0), 1);
  const plain = (x: Fraction) => (x.d === 1 ? String(x.n) : style === "fraction" ? `${x.n}/${x.d}` : String(Number(toNumber(x).toFixed(4))));
  const probs: Record<string, string> = {};
  p.forEach((x, i) => { probs[i] = plain(x); probs[`${i}.0`] = plain(q[i].value); probs[`${i}.1`] = plain(minus(one, q[i].value)); });
  return {
    question, steps: notes.steps, answer: write(result, style), verified,
    sketch: buildTree({ stages: [filled.map((g) => g.name), [b, /[א-ת]/.test(b) ? `לא ${b}` : `${b}'`]], probs, direction, showProducts: true }),
  };
}

// ---------- drawing from a bag ----------

export type DrawGoal = "exactly" | "least" | "allFirst" | "same" | "different" | "sameFirst" | "firstGiven";
export interface DrawAsk {
  colours: { name: string; count: string }[];
  draws: number;
  back: boolean;
  goal: DrawGoal;
  /** How many of the first colour. */
  k: number;
  /** The other way: through the complement when adding is shorter, and the other way around. */
  other?: boolean;
  direction?: TreeDirection;
}
const choose = (n: number, k: number) => { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return Math.round(c); };

export function solveDraws({ colours, draws: n, back, goal, k, other = false, direction = "rtl" }: DrawAsk): Chance {
  const notes = new Notes();
  const list = colours.map((c, i) => ({ name: c.name.trim() || `כדורים מצבע ${i + 1}`, count: Number(c.count) }));
  if (list.length < 2) throw new NoWay("צריך לפחות שני צבעים");
  if (list.some((c) => !Number.isInteger(c.count) || c.count < 1 || c.count > 500)) throw new NoWay("מספר הכדורים מכל צבע צריך להיות מספר שלם חיובי");
  if (!Number.isInteger(n) || n < 2 || n > 6) throw new NoWay("מספר ההוצאות צריך להיות בין 2 ל-6");
  const N = list.reduce((s, c) => s + c.count, 0);
  if (!back && n > N) throw new NoWay("אין מספיק כדורים להוציא בלי החזרה");
  if ((goal === "exactly" || goal === "least" || goal === "firstGiven") && (!Number.isInteger(k) || k < 0 || k > n)) throw new NoWay(`המספר צריך להיות בין 0 ל-${n}`);
  const [first] = list;
  const others = N - first.count;
  const some = (j: number) => (j === 1 ? `אחד מה${first.name}` : `${j} ${first.name}`);
  const T = (s: string) => `\\text{${s}}`;

  /** The factors along one path, for the colours in this order. */
  const path = (kinds: number[], size: number[]): [number, number][] => {
    const left = [...size];
    let all = N;
    return kinds.map((c) => {
      const f: [number, number] = [Math.max(0, left[c]), all];
      if (!back) { left[c]--; all--; }
      return f;
    });
  };
  const value = (f: [number, number][]) => f.reduce((s, [a, b]) => mul(s, frac(a, b)), frac(1));
  const shown = (f: [number, number][]) => f.map(([a, b]) => `\\frac{${a}}{${b}}`).join("\\cdot ");
  const sizes2 = [first.count, others];
  const kinds = (j: number) => [...Array<number>(j).fill(0), ...Array<number>(n - j).fill(1)];
  /** Exactly j of the first colour: one path times the number of orders. */
  const exactly = (j: number, say = true): Fraction => {
    const f = path(kinds(j), sizes2);
    const orders = choose(n, j);
    const out = mul(value(f), frac(orders));
    if (say) notes.aside(orders > 1 ? `בדיוק ${some(j)}. לכל סדר יש אותה הסתברות, ויש $\\binom{${n}}{${j}}=${orders}$ סדרים` : j === n ? `כל ה-${n} ${first.name}` : `בלי ${first.name}`, `P(${T(`${j} ${first.name}`)})=${orders > 1 ? `${orders}\\cdot ` : ""}${shown(f)}${equal(out, "fraction")}`);
    return out;
  };
  const all = (c: number, say = true): Fraction => {
    const f = path(Array<number>(n).fill(c), list.map((x) => x.count));
    const out = value(f);
    if (say) notes.aside(`כולם ${list[c].name}`, `P(${T(`כולם ${list[c].name}`)})=${shown(f)}${equal(out, "fraction")}`);
    return out;
  };

  const words: Record<DrawGoal, string> = {
    exactly: `שיצאו בדיוק ${some(k)}`, least: `שיצאו לפחות ${some(k)}`, allFirst: `שכולם ${first.name}`, same: "שכולם מאותו צבע", different: "שכולם מצבעים שונים",
    sameFirst: `שכולם ${first.name}, אם ידוע שכולם מאותו צבע`, firstGiven: `שכולם ${first.name}, אם ידוע שיצאו לפחות ${some(k)}`,
  };
  const question = `בכד יש ${N} כדורים: ${list.map((c) => `${c.count} ${c.name}`).join(", ")}. מוציאים ${n} כדורים זה אחר זה, ${back ? "עם" : "בלי"} החזרה.\nמה ההסתברות ${words[goal]}?`;
  notes.tell(back ? `יש $${N}$ כדורים. מחזירים את הכדור אחרי כל הוצאה, ולכן ההסתברויות לא משתנות.` : `יש $${N}$ כדורים. לא מחזירים, ולכן אחרי כל הוצאה יש כדור אחד פחות: גם במכנה, וגם במונה של הצבע שיצא.`);

  /** Adds, or goes through the complement when that is shorter. */
  const least = (j: number): Fraction => {
    if (j === 0) return one;
    const [up, down] = [n - j + 1, j];
    if (down < up !== other) {
      notes.tell(other ? "מחשבים דרך המשלים." : "קצר יותר לחשב את המשלים.");
      const parts = Array.from({ length: j }, (_, i) => exactly(i));
      const out = parts.reduce(minus, one);
      notes.aside("משלימים ל-1", `P(${T(`לפחות ${j}`)})=1-${parts.map((x) => write(x, "fraction")).join("-")}${equal(out, "fraction")}`);
      return out;
    }
    const parts = Array.from({ length: up }, (_, i) => exactly(j + i));
    const out = sum(parts);
    if (parts.length > 1) notes.aside("מחברים את המקרים", `P(${T(`לפחות ${j}`)})=${parts.map((x) => write(x, "fraction")).join("+")}${equal(out, "fraction")}`);
    return out;
  };
  const sameColour = (): Fraction => {
    notes.tell("מחשבים לכל צבע בנפרד, ומחברים.");
    const parts = list.map((_, i) => all(i));
    const out = sum(parts);
    notes.aside("מחברים", `P(${T("אותו צבע")})=${parts.map((x) => write(x, "fraction")).join("+")}${equal(out, "fraction")}`);
    return out;
  };

  const differentColours = (): Fraction => {
    if (n > list.length) throw new NoWay(`מוציאים ${n} כדורים ויש רק ${list.length} צבעים, ולכן אי אפשר שכולם שונים`);
    const orders = Array.from({ length: n }, (_, i) => i + 1).reduce((s, x) => s * x, 1);
    const sets: number[][] = [];
    const pick = (from: number, got: number[]) => { if (got.length === n) sets.push(got); else for (let i = from; i < list.length; i++) pick(i + 1, [...got, i]); };
    pick(0, []);
    notes.tell(`לכל בחירה של צבעים יש $${n}!=${orders}$ סדרים, ולכולם אותה הסתברות.`);
    const parts = sets.map((s) => {
      const f = path(s, list.map((c) => c.count));
      const out = mul(value(f), frac(orders));
      notes.aside(s.map((i) => list[i].name).join(", "), `${orders}\\cdot ${shown(f)}${equal(out, "fraction")}`);
      return out;
    });
    const out = sum(parts);
    if (parts.length > 1) notes.aside("מחברים", `P(${T("צבעים שונים")})=${parts.map((x) => write(x, "fraction")).join("+")}${equal(out, "fraction")}`);
    return out;
  };
  /** With two draws the colours are the same or different. */
  const complement = (find: () => Fraction, name: string, opposite: string): Fraction => {
    if (n !== 2) throw new NoWay("המשלים קצר רק בשתי הוצאות");
    notes.tell(`בשתי הוצאות המשלים של "${name}" הוא "${opposite}".`);
    const p = find();
    const out = minus(one, p);
    notes.aside("משלימים ל-1", `P(${T(name)})=1-${write(p, "fraction")}${equal(out, "fraction")}`);
    return out;
  };

  let result: Fraction;
  if (goal === "exactly") result = exactly(k);
  else if (goal === "allFirst") result = all(0);
  else if (goal === "least") result = least(k);
  else if (goal === "same") result = other ? complement(differentColours, "אותו צבע", "צבעים שונים") : sameColour();
  else if (goal === "different") result = other ? complement(sameColour, "צבעים שונים", "אותו צבע") : differentColours();
  else {
    const given = goal === "sameFirst" ? sameColour() : least(k);
    const both = all(0, goal !== "sameFirst" && !notes.steps.some((s) => s.why === `כל ה-${n} ${first.name}`));
    result = over(both, given);
    notes.tell(goal === "sameFirst" ? `אם כולם ${first.name}, אז הם בוודאי מאותו צבע. לכן החיתוך הוא "כולם ${first.name}".` : `אם כולם ${first.name}, אז בוודאי יצאו לפחות ${k}. לכן החיתוך הוא "כולם ${first.name}".`);
    notes.aside("הסתברות מותנית", `P=\\frac{${write(both, "fraction")}}{${write(given, "fraction")}}${equal(result, "fraction")}`);
  }
  const v = toNumber(result);
  if (result.d > 1) notes.aside("כמספר עשרוני", `${write(result, "fraction")}${equalNumber(v)}`);

  // every path of the tree, one by one
  let [hit, base] = [0, 0];
  const walk = (left: number[], total: number, got: number[], p: number) => {
    if (!p) return;
    if (got.length === n) {
      const c = got.filter((x) => x === 0).length;
      const uniform = got.every((x) => x === got[0]);
      const given = goal === "sameFirst" ? uniform : goal === "firstGiven" ? c >= k : true;
      if (!given) return;
      base += p;
      if (goal === "exactly" ? c === k : goal === "least" ? c >= k : goal === "same" ? uniform : goal === "different" ? new Set(got).size === n : c === n) hit += p;
      return;
    }
    left.forEach((x, i) => walk(back ? left : left.map((y, j) => y - Number(i === j)), back ? total : total - 1, [...got, i], (p * x) / total));
  };
  walk(list.map((c) => c.count), N, [], 1);
  const verified = same(hit / base, v);

  // the tree: by colours, or the first colour against the others when there are too many leaves
  const lump = list.length ** n > 27 || (goal !== "same" && goal !== "different" && goal !== "sameFirst" && list.length > 2);
  const names = lump ? [first.name, list.length === 2 ? list[1].name : "אחר"] : list.map((c) => c.name);
  const sizes = lump ? sizes2 : list.map((c) => c.count);
  let sketch: Chance["sketch"] = [];
  if (names.length ** n <= 27) {
    const probs: Record<string, string> = {};
    const fill = (left: number[], total: number, at: number[]) => {
      if (at.length === n) return;
      left.forEach((x, i) => {
        probs[[...at, i].join(".")] = `${Math.max(0, x)}/${total}`;
        fill(back ? left : left.map((y, j) => y - Number(i === j)), back ? total : Math.max(1, total - 1), [...at, i]);
      });
    };
    fill(sizes, N, []);
    sketch = buildTree({ stages: Array.from({ length: n }, () => names), probs, direction, showProducts: true });
  }
  return { question, steps: notes.steps, answer: write(result, "fraction"), verified, sketch };
}
