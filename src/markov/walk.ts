import type { Step } from "../linalg/answers";
import { Q, rat, toNumber, type Rat } from "../linalg/field";
import { readValue } from "../linalg/read";
import { NoWay } from "../steps/common";
import { stationary, type Answer } from "./answers";
import { classesOf, isRounded, isStationary, nameTex, writing, type Chain } from "./chain";

/** Random walks: on all the whole numbers, on a segment with walls, and on a graph. */
export function readChance(text: string): Rat {
  const p = readValue(Q, text);
  if (p.n <= 0n || p.n >= p.d) throw new NoWay("ההסתברות p צריכה להיות בין 0 ל-1");
  return p;
}
const whole = (text: string, name: string, low: number, high: number) => {
  const n = Number(text.trim().replace("−", "-"));
  if (!text.trim() || !Number.isInteger(n) || n < low || n > high) throw new NoWay(`${name} הוא מספר שלם מ-${low} עד ${high}`);
  return n;
};
export function choose(n: number, k: number): bigint {
  let out = 1n;
  for (let i = 1; i <= k; i++) out = (out * BigInt(n - k + i)) / BigInt(i);
  return out;
}
const pow = (a: Rat, n: number): Rat => rat(a.n ** BigInt(n), a.d ** BigInt(n));
const power = (s: string, n: number) => (n === 0 ? "" : n === 1 ? s : `${/frac/.test(s) ? `\\left(${s}\\right)` : s}^{${n}}`);

/** S_n = X₁ + … + X_n, steps of +1 and −1. */
export function freeWalk(pText: string, nText: string, kText: string): Answer & { value: Rat } {
  const p = readChance(pText);
  const n = whole(nText, "מספר הצעדים", 1, 200);
  const k = whole(kText, "המקום", -200, 200);
  const F = writing(pText.includes("."));
  const q = Q.add(Q.one, Q.neg(p));
  const [P, R] = [F.tex(p), F.tex(q)];
  const question = `הילוך מקרי על השלמים מתחיל ב-$0$. בכל צעד הוא עולה ב-$1$ בהסתברות $${P}$ ויורד ב-$1$ בהסתברות $${R}$. מצאו את $P(S_{${n}}=${k})$, את התוחלת ואת השונות של $S_{${n}}$, וקבעו אם ההילוך נשנה.`;
  const steps: Step[] = [{ why: "אם U הוא מספר הצעדים למעלה, אז n − U הם למטה", latex: `S_n=U-(n-U)=2U-n,\\quad U\\sim B(n,p)` }];
  const up = (n + k) / 2;
  let value = Q.zero;
  if (!Number.isInteger(up)) steps.push({ text: `אחרי $${n}$ צעדים אפשר להיות רק במקום **${n % 2 ? "אי-זוגי" : "זוגי"}**, ולכן $P(S_{${n}}=${k})=0$.` });
  else if (Math.abs(k) > n) steps.push({ text: `אי אפשר להגיע ל-$${k}$ ב-$${n}$ צעדים, ולכן $P(S_{${n}}=${k})=0$.` });
  else {
    value = Q.mul(rat(choose(n, up)), Q.mul(pow(p, up), pow(q, n - up)));
    steps.push({ why: "כמה צעדים למעלה צריך", latex: `2U-${n}=${k}\\ \\Rightarrow\\ U=${up}` });
    const factors = [`\\binom{${n}}{${up}}`, power(P, up), power(R, n - up)].filter(Boolean).join("\\cdot ");
    steps.push({ why: "מציבים בהתפלגות הבינומית", latex: `P(S_{${n}}=${k})=${factors}${isRounded(value, pText.includes(".")) ? "\\approx" : "="}${F.tex(value)}` });
  }
  const mean = Q.mul(rat(BigInt(n)), Q.add(p, Q.neg(q)));
  const variance = Q.mul(rat(4n * BigInt(n)), Q.mul(p, q));
  steps.push({ why: "התוחלת", latex: `E(S_n)=n(p-q)=${n}\\left(${P}-${R}\\right)=${F.tex(mean)}` });
  steps.push({ why: "השונות", latex: `V(S_n)=4npq=4\\cdot ${n}\\cdot ${P}\\cdot ${R}=${F.tex(variance)}` });
  const fair = p.n * 2n === p.d;
  steps.push({ text: fair
    ? "$p=\\frac12$, ולכן ההילוך **נשנה**: בהסתברות $1$ הוא חוזר ל-$0$. אבל הזמן הממוצע עד החזרה הוא אינסופי, ואין התפלגות סטציונרית."
    : `$p\\ne\\frac12$, ולכן ההילוך **חולף**: לפי החוק החזק של המספרים הגדולים $\\frac{S_n}{n}\\to p-q=${F.tex(Q.add(p, Q.neg(q)))}$, והוא הולך ל-$${p.n * 2n > p.d ? "" : "-"}\\infty$.` });
  // the law again, one step at a time
  let law = new Map([[0, 1]]);
  const [a, b] = [toNumber(p), toNumber(q)];
  for (let i = 0; i < n; i++) {
    const next = new Map<number, number>();
    for (const [x, w] of law) { next.set(x + 1, (next.get(x + 1) ?? 0) + w * a); next.set(x - 1, (next.get(x - 1) ?? 0) + w * b); }
    law = next;
  }
  const average = [...law].reduce((s, [x, w]) => s + x * w, 0);
  const square = [...law].reduce((s, [x, w]) => s + x * x * w, 0);
  const verified = Math.abs((law.get(k) ?? 0) - toNumber(value)) < 1e-9 && Math.abs(average - toNumber(mean)) < 1e-6 && Math.abs(square - average ** 2 - toNumber(variance)) < 1e-5;
  return { question, steps, value, verified };
}

export const WALLS = { back: "חוזרים פנימה", stay: "נשארים במקום" };
export type Wall = keyof typeof WALLS;
/** The states 0, 1, …, N. */
export function segmentChain(pText: string, size: string, wall: Wall): Chain {
  const p = readChance(pText);
  const N = whole(size, "הקצה N", 1, 6);
  const q = Q.add(Q.one, Q.neg(p));
  const P = Array.from({ length: N + 1 }, (_, i) => Array.from({ length: N + 1 }, (_, j): Rat => {
    if (i === 0) return j === 1 ? (wall === "back" ? Q.one : p) : j === 0 && wall === "stay" ? q : Q.zero;
    if (i === N) return j === N - 1 ? (wall === "back" ? Q.one : q) : j === N && wall === "stay" ? p : Q.zero;
    return j === i + 1 ? p : j === i - 1 ? q : Q.zero;
  }));
  return { P, names: P.map((_, i) => String(i)), F: writing(pText.includes(".")) };
}
export function segmentWalk(pText: string, size: string, wall: Wall): Answer & { chain: Chain; pi: Rat[] | null } {
  const c = segmentChain(pText, size, wall);
  const { steps, verified, pi } = stationary(c, "balance");
  const [N, p] = [c.P.length - 1, c.F.tex(readChance(pText))];
  return {
    chain: c, pi, verified,
    question: `הילוך מקרי על $0,1,\\ldots,${N}$ עולה ב-$1$ בהסתברות $${p}$ ויורד ב-$1$ בהסתברות $${c.F.tex(Q.add(Q.one, Q.neg(readChance(pText))))}$. בקצוות ${wall === "back" ? "הוא חוזר פנימה בהסתברות $1$" : "הוא נשאר במקום כשהצעד מוציא אותו החוצה"}. מצאו את ההתפלגות הסטציונרית.`,
    steps: [{ why: "מטריצת המעברים", latex: `P=\\left(\\begin{array}{${"c".repeat(N + 1)}}${c.P.map((r) => r.map((x) => c.F.tex(x)).join("&")).join("\\\\")}\\end{array}\\right)` }, ...steps],
  };
}

/** "1-2, 2-3": every edge once. */
export function graphChain(text: string): { chain: Chain; edges: [number, number][] } {
  const pairs = text.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = /^([^\s-–−]+)\s*[-–−]\s*([^\s-–−]+)$/.exec(x);
    if (!m) throw new NoWay(`לא הצלחתי לקרוא את הצלע "${x}". כותבים למשל 1-2, 2-3, 3-1`);
    return [m[1], m[2]] as const;
  });
  if (!pairs.length) throw new NoWay("כותבים את הצלעות, למשל 1-2, 2-3, 3-1");
  const names = [...new Set(pairs.flat())].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (names.length > 8) throw new NoWay("הכלי מתאים לגרף עד 8 קודקודים");
  const edges = pairs.map(([a, b]): [number, number] => [names.indexOf(a), names.indexOf(b)]);
  if (edges.some(([a, b]) => a === b)) throw new NoWay("צלע מחברת שני קודקודים שונים");
  if (new Set(edges.map((e) => [...e].sort().join())).size !== edges.length) throw new NoWay("יש צלע שמופיעה פעמיים");
  const near = names.map((_, i) => edges.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])));
  const P = names.map((_, i) => names.map((_, j) => (near[i].includes(j) ? rat(1n, BigInt(near[i].length)) : Q.zero)));
  return { chain: { P, names, F: writing(false) }, edges };
}
export function graphWalk(text: string): Answer & { chain: Chain; pi: Rat[] } {
  const { chain: c, edges } = graphChain(text);
  const classes = classesOf(c.P);
  if (classes.length > 1) throw new NoWay("הגרף לא קשיר, ולכן אין התפלגות סטציונרית יחידה. מוסיפים צלע שמחברת את החלקים");
  const degree = c.P.map((r) => r.filter((x) => x.n).length);
  const all = 2 * edges.length;
  const pi = degree.map((d) => rat(BigInt(d), BigInt(all)));
  const { period } = classes[0];
  return {
    chain: c, pi, verified: isStationary(c.P, pi),
    question: `הילוך מקרי על גרף עם הצלעות $${edges.map(([a, b]) => `${nameTex(c.names[a])}\\text{–}${nameTex(c.names[b])}`).join(",\\ ")}$: בכל צעד עוברים לשכן, וכל השכנים שווי הסתברות. מצאו את ההתפלגות הסטציונרית.`,
    steps: [
      { why: "הסתברות המעבר לשכן היא אחד חלקי מספר השכנים", latex: "p_{ij}=\\frac{1}{\\deg(i)}" },
      { why: "מספר השכנים של כל קודקוד", latex: degree.map((d, i) => `\\deg(${nameTex(c.names[i])})=${d}`).join(",\\ ") },
      { why: "אם $\\pi_i=\\frac{\\deg(i)}{C}$, מתקיים איזון מפורט בכל צלע", latex: "\\pi_i\\,p_{ij}=\\frac{\\deg(i)}{C}\\cdot\\frac{1}{\\deg(i)}=\\frac1C=\\pi_j\\,p_{ji}" },
      { why: "הסכום הוא 1, ולכן C הוא סכום הדרגות, פעמיים מספר הצלעות", latex: `C=\\sum_i\\deg(i)=2\\cdot ${edges.length}=${all}` },
      { why: "ההתפלגות הסטציונרית", latex: `\\pi=\\left(${pi.map((x) => Q.tex(x)).join(",\\,")}\\right)` },
      { text: period === 1
        ? "בגרף יש מעגל באורך אי-זוגי, ולכן השרשרת לא מחזורית, ו-$P^n$ מתכנסת ל-$\\pi$."
        : "אין בגרף מעגל באורך אי-זוגי (הוא דו-צדדי), ולכן המחזור הוא $2$ ו-$P^n$ לא מתכנסת. $\\pi$ היא החלק היחסי של הזמן בכל קודקוד." },
    ],
  };
}
