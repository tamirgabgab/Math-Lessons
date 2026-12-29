import { quad } from "../analysis/quadrature";
import { decimal, nice } from "../draw/nice";
import type { Step, Worked } from "../linalg/answers";
import { div, joinTerms, Q, sub, type Rat } from "../linalg/field";
import { show4, type Distribution } from "./distributions";

/** Questions that are solved by conditioning: a random number of terms, an experiment in two stages, and the first step of a process. */

export type Told = Worked & { told: string };

/** How numbers are written: fractions, unless a decimal was typed. */
export function writer(fractions: boolean) {
  const nicely = (v: number) => {
    const n = (fractions ? nice : decimal)(v);
    // 1/λ² can be small, and must not become 0
    return n.exact || Math.abs(v) >= 0.01 ? n : { exact: false, latex: show4(v) };
  };
  return {
    show: (v: number) => nicely(v).latex,
    eq: (v: number) => (nicely(v).exact ? "=" : "\\approx ") + nicely(v).latex,
  };
}
export type Writer = ReturnType<typeof writer>;
/** A number inside a product, and one that is squared. */
const factor = (t: string) => (t.startsWith("-") ? `\\left(${t}\\right)` : t);
const squared = (t: string) => `${/^-|frac|sqrt/.test(t) ? `\\left(${t}\\right)` : t}^2`;
const close = (a: number, b: number) => Math.abs(a - b) < 1e-6 * (1 + Math.abs(b));

/** E(g(X)), added up or integrated from the law itself. */
function expected(d: Distribution, g: (x: number) => number): number {
  if (d.kind === "continuous") return quad((x) => g(x) * d.pdf(x), ...d.support);
  const last = Math.min(d.support[1], Math.ceil(d.mean + 60 * Math.sqrt(d.variance) + 60));
  let sum = 0;
  for (let k = d.support[0]; k <= last; k++) sum += g(k) * d.pdf(k);
  return sum;
}

// ---------- a random number of terms ----------

/** A law that was chosen, or only its mean and variance. */
export type Part = Distribution | { mean: number; variance: number };
const isLaw = (p: Part): p is Distribution => "pdf" in p;

export function randomSum(N: Part, X: Part, { show, eq }: Writer): Told {
  if (isLaw(N) && (N.kind !== "discrete" || N.support[0] < 0)) throw new Error("N הוא מספר המחוברים, ולכן הערכים שלו הם 0, 1, 2 וכן הלאה");
  if (N.mean < 0 || N.variance < 0 || X.variance < 0) throw new Error(N.mean < 0 ? "התוחלת של N לא יכולה להיות שלילית" : "שונות לא יכולה להיות שלילית");
  const [m, v, mu, s2] = [N.mean, N.variance, X.mean, X.variance];
  const [mean, within, among] = [m * mu, m * s2, v * mu * mu];
  const variance = within + among;
  const say = (name: string, p: Part) => (isLaw(p) ? `$${name}\\sim ${p.latex.name}$` : `ל-$${name}$ תוחלת $${show(p.mean)}$ ושונות $${show(p.variance)}$`);
  const steps: Step[] = [
    { latex: `E(N)${eq(m)},\\quad V(N)${eq(v)},\\quad E(X)${eq(mu)},\\quad V(X)${eq(s2)}`, why: "כל מה שצריך לדעת על שני המשתנים" },
    { latex: "E(S\\mid N=n) = E(X_1+\\dots+X_n) = n\\,E(X)", why: "כשיודעים ש-$N=n$ זה סכום של מספר קבוע של מחוברים. $N$ בלתי תלוי ב-$X_i$, ולכן ההתפלגות שלהם לא משתנה" },
    { latex: `E(S\\mid N) = E(X)\\cdot N = ${factor(show(mu))}N`, why: "זה משתנה מקרי: הוא תלוי בערך של $N$" },
    { latex: `E(S) = E\\left(E(S\\mid N)\\right) = E(X)\\,E(N) = ${factor(show(mu))}\\cdot ${factor(show(m))}${eq(mean)}`, why: "נוסחת התוחלת השלמה" },
    { latex: `V(S\\mid N) = V(X)\\cdot N = ${factor(show(s2))}N`, why: "המחוברים בלתי תלויים, ולכן השונויות מתחברות" },
    { latex: "V(S) = E\\left(V(S\\mid N)\\right)+V\\left(E(S\\mid N)\\right)", why: "נוסחת השונות השלמה" },
    { latex: `V(S) = V(X)\\,E(N)+\\left(E(X)\\right)^2V(N) = ${factor(show(s2))}\\cdot ${factor(show(m))}+${squared(show(mu))}\\cdot ${factor(show(v))}${eq(variance)}`, why: "$E(X)$ קבוע, ולכן הוא יוצא מהשונות בריבוע" },
  ];
  const verified = !isLaw(N) || (close(expected(N, (n) => n * mu), mean) && close(expected(N, (n) => n * s2 + (n * mu) ** 2) - mean ** 2, variance));
  return {
    told: `$S=X_1+\\dots+X_N$ הוא סכום של מספר מקרי של מחוברים. ${say("N", N)}, ${say("X_i", X)}, וכל המשתנים בלתי תלויים.`,
    steps,
    answers: [
      { id: "mean", title: "התוחלת של הסכום", question: "מצא את $E(S)$.", answer: `$E(S)=E(N)\\,E(X)${eq(mean)}$`, verified },
      { id: "variance", title: "השונות של הסכום", question: "מצא את $V(S)$ ואת סטיית התקן.", answer: `$V(S)=E(N)\\,V(X)+V(N)\\left(E(X)\\right)^2${eq(variance)}$\n$\\sigma(S)=\\sqrt{V(S)}${eq(Math.sqrt(variance))}$`, verified },
      { id: "parts", title: "מאיפה באה השונות", question: "איזה חלק מהשונות בא מ-$N$, ואיזה מהמחוברים?", answer: `מהמחוברים: $E(N)\\,V(X)${eq(within)}$\nמכך שהמספר שלהם מקרי: $V(N)\\left(E(X)\\right)^2${eq(among)}$`, verified },
    ],
  };
}

// ---------- two stages ----------

export type Second = "binomial" | "poisson" | "uniform" | "exponential" | "discrete" | "normal";
interface SecondLaw {
  title: string;
  /** The number that has to be typed, when there is one. */
  param?: { label: string; initial: string };
  latex: (k: string) => string;
  /** E(Y|X) = a + bX */
  mean: (k: number) => [number, number];
  /** V(Y|X) = a + bX + cX² */
  variance: (k: number) => [number, number, number];
  why: string;
  /** Why X isn't suitable, "" when it is. */
  needs: (x: Distribution) => string;
}
const NOT_NEGATIVE = (x: Distribution) => (x.support[0] < 0 ? "כאן X לא יכול להיות שלילי" : "");
const POSITIVE = (x: Distribution) => (x.support[0] < 0 || (x.kind === "discrete" && x.support[0] === 0) ? "כאן X צריך להיות תמיד חיובי" : "");
const WHOLE = (x: Distribution, from: number) => (x.kind !== "discrete" || x.support[0] < from ? `כאן הערכים של X הם מספרים שלמים מ-${from}` : "");

export const SECOND: Record<Second, SecondLaw> = {
  binomial: { title: "X ניסיונות, Y הוא מספר ההצלחות", param: { label: "ההסתברות להצלחה p", initial: "1/2" }, latex: (p) => `B(X,\\ ${p})`, mean: (p) => [0, p], variance: (p) => [0, p * (1 - p), 0], why: "בהתפלגות בינומית התוחלת $np$ והשונות $np(1-p)$, וכאן $n=X$", needs: (x) => WHOLE(x, 0) },
  poisson: { title: "פואסון עם קצב cX", param: { label: "הקצב לכל יחידה של X", initial: "2" }, latex: (c) => `Pois(${c === "1" ? "" : c}X)`, mean: (c) => [0, c], variance: (c) => [0, c, 0], why: "בהתפלגות פואסון התוחלת והשונות שוות לקצב", needs: NOT_NEGATIVE },
  uniform: { title: "מספר מקרי בין 0 ל-X", latex: () => "U(0,\\ X)", mean: () => [0, 1 / 2], variance: () => [0, 0, 1 / 12], why: "בהתפלגות אחידה על קטע התוחלת היא האמצע, והשונות היא ריבוע האורך חלקי 12", needs: POSITIVE },
  discrete: { title: "מספר שלם מ-1 עד X", latex: () => "U[1,\\ X]", mean: () => [1 / 2, 1 / 2], variance: () => [-1 / 12, 0, 1 / 12], why: "בהתפלגות אחידה בדידה מ-1 עד $n$ התוחלת $\\frac{n+1}{2}$ והשונות $\\frac{n^2-1}{12}$, וכאן $n=X$", needs: (x) => WHOLE(x, 1) },
  exponential: { title: "מעריכית עם תוחלת X", latex: () => "Exp\\left(\\frac{1}{X}\\right)", mean: () => [0, 1], variance: () => [0, 0, 1], why: "בהתפלגות מעריכית התוחלת $\\frac{1}{\\lambda}$ והשונות $\\frac{1}{\\lambda^2}$, וכאן $\\lambda=\\frac{1}{X}$", needs: POSITIVE },
  normal: { title: "נורמלית סביב X (מדידה עם טעות)", param: { label: "סטיית התקן σ", initial: "1" }, latex: (s) => `N(X,\\ ${squared(s)})`, mean: () => [0, 1], variance: (s) => [s * s, 0, 0], why: "התוחלת היא $X$, והשונות לא תלויה בו", needs: () => "" },
};

export function twoStages(X: Distribution, second: Second, k: number, { show, eq }: Writer): Told {
  const S = SECOND[second];
  const wrong = S.needs(X);
  if (wrong) throw new Error(wrong);
  if (second === "binomial" ? k < 0 || k > 1 : S.param && k <= 0) throw new Error(second === "binomial" ? "ההסתברות p צריכה להיות בין 0 ל-1" : `${S.param!.label} צריך להיות חיובי`);
  const [a, b] = S.mean(k);
  const [c0, c1, c2] = S.variance(k);
  const [m, v] = [X.mean, X.variance];
  const second2 = v + m * m;
  const mean = a + b * m;
  const [within, among] = [c0 + c1 * m + c2 * second2, b * b * v];
  const variance = within + among;
  /** a + bX + cX², with what stands for X and X². */
  const line = (cs: number[], put: string[]) => joinTerms(cs.flatMap((c, i) => (c === 0 ? [] : [!i ? show(c) : c === 1 ? put[i - 1] : `${show(c)}${/^[\d\\-]/.test(put[i - 1]) ? "\\cdot " : ""}${put[i - 1]}`])).reverse()) || "0";
  const [ex, ex2] = [factor(show(m)), factor(show(second2))];
  const steps: Step[] = [
    { latex: `E(X)${eq(m)},\\quad V(X)${eq(v)}`, why: `השלב הראשון: $X\\sim ${X.latex.name}$` },
    { latex: `E(Y\\mid X) = ${line([a, b], ["X"])},\\quad V(Y\\mid X) = ${line([c0, c1, c2], ["X", "X^2"])}`, why: S.why },
    { latex: `E(Y) = E\\left(E(Y\\mid X)\\right) = ${line([a, b], ["E(X)"])}${a || b !== 1 ? ` = ${line([a, b], [ex])}` : ""}${eq(mean)}`, why: "נוסחת התוחלת השלמה" },
    { latex: "V(Y) = E\\left(V(Y\\mid X)\\right)+V\\left(E(Y\\mid X)\\right)", why: "נוסחת השונות השלמה" },
    ...(c2 ? [{ latex: `E(X^2) = V(X)+E^2(X) = ${show(v)}+${squared(show(m))}${eq(second2)}`, why: "נחוץ לחלק הראשון" }] : []),
    { latex: `E\\left(V(Y\\mid X)\\right) = ${line([c0, c1, c2], ["E(X)", "E(X^2)"])}${c1 || c2 ? ` = ${line([c0, c1, c2], [ex, ex2])}${eq(within)}` : ""}`, why: "ממוצע השונויות בשלב השני" },
    { latex: `V\\left(E(Y\\mid X)\\right) = ${b === 1 ? "V(X)" : `${squared(show(b))}V(X) = ${squared(show(b))}\\cdot ${factor(show(v))}`}${eq(among)}`, why: "השונות שבאה מהשלב הראשון. קבוע שמוסיפים לא משפיע, וקבוע שכופלים בו יוצא בריבוע" },
    { latex: `V(Y) = ${show(within)}+${show(among)}${eq(variance)}` },
  ];
  // the second way: E(Y) and E(Y²), added up over the values of X
  const at = (x: number) => a + b * x;
  const verified = close(expected(X, at), mean) && close(expected(X, (x) => c0 + c1 * x + c2 * x * x + at(x) ** 2) - mean ** 2, variance);
  return {
    told: `ניסוי בשני שלבים: $X\\sim ${X.latex.name}$, ואם ידוע $X$ אז $Y\\mid X\\sim ${S.latex(show(k))}$.`,
    steps,
    answers: [
      { id: "conditional", title: "התוחלת והשונות המותנות", question: "מצא את $E(Y\\mid X)$ ואת $V(Y\\mid X)$.", answer: `$E(Y\\mid X)=${line([a, b], ["X"])}$\n$V(Y\\mid X)=${line([c0, c1, c2], ["X", "X^2"])}$`, verified },
      { id: "mean", title: "התוחלת של Y", question: "מצא את $E(Y)$.", answer: `$E(Y)=E\\left(E(Y\\mid X)\\right)${eq(mean)}$`, verified },
      { id: "variance", title: "השונות של Y", question: "מצא את $V(Y)$.", answer: `$V(Y)=E\\left(V(Y\\mid X)\\right)+V\\left(E(Y\\mid X)\\right)=${show(within)}+${show(among)}${eq(variance)}$`, verified },
    ],
  };
}

// ---------- the first step ----------

const add = (...v: Rat[]) => v.reduce((s, x) => Q.add(s, x), Q.zero);
/** 1/2 E_1, but only E_1 for a coefficient of 1. */
const part = (k: Rat, letter: string) => (Q.isZero(k) ? [] : [k.n === k.d ? letter : `${Q.tex(k)}${letter}`]);

/** The expected number of trials until a sequence of successes (1) and failures (0) appears. */
export function untilPattern(pattern: string, p: Rat): Told {
  const n = pattern.length;
  if (!/^[01]{1,6}$/.test(pattern)) throw new Error("הרצף הוא 1 עד 6 תווים: 1 להצלחה ו-0 לכישלון, למשל 101");
  const q = sub(Q, Q.one, p);
  if (p.n <= 0n || q.n < 0n || (!q.n && pattern.includes("0"))) throw new Error("ההסתברות p צריכה להיות בין 0 ל-1, כך שהרצף אפשרי");
  const chance = (c: string) => (c === "1" ? p : q);
  /** How much of the pattern has appeared after `seen`. */
  const state = (seen: string) => { let k = Math.min(n, seen.length); while (!seen.endsWith(pattern.slice(0, k))) k--; return k; };
  const E = (i: number) => `E_{${i}}`;
  const steps: Step[] = [
    { text: `נסמן ב-$${E(0)}$ את תוחלת מספר הניסיונות מההתחלה, וב-$E_{i}$ את התוחלת של מה שנשאר אחרי שכבר הופיעו $i$ הסימנים הראשונים של הרצף. כשהרצף הושלם לא נשאר כלום: $${E(n)}=0$.` },
  ];
  // E_i = E_0 − less[i]
  const less = [Q.zero];
  const states: Step[] = [];
  for (let i = 0; i < n; i++) {
    const [good, bad] = [chance(pattern[i]), chance(pattern[i] === "1" ? "0" : "1")];
    const back = state(pattern.slice(0, i) + (pattern[i] === "1" ? "0" : "1"));
    const [stays, returns] = pattern[i] === "1" ? ["משאיר", "מחזיר"] : ["משאירה", "מחזירה"];
    steps.push({ latex: `${E(i)} = 1+${joinTerms([...part(good, E(i + 1)), ...part(bad, E(back))])}`, why: `ניסיון אחד כבר נעשה. ${pattern[i] === "1" ? "הצלחה מקדמת" : "כישלון מקדם"} ל-$${E(i + 1)}$${bad.n ? `, ו${pattern[i] === "1" ? "כישלון" : "הצלחה"} ${back === i ? `${stays} ב-$${E(back)}$${back ? ", כי הסוף של מה שיצא הוא עדיין התחלה של הרצף" : ""}` : `${returns} ל-$${E(back)}$${back ? ", כי חלק ממה שיצא הוא התחלה של הרצף" : ""}`}` : ""}` });
    less.push(div(Q, sub(Q, add(Q.one, less[i]), Q.mul(bad, less[back])), good));
    states.push({ latex: `${E(i + 1)} = ${E(0)}-${Q.tex(less[i + 1])}`, why: i ? `מציבים במשוואה של $${E(i)}$ את מה שכבר ידוע, ומבודדים את $${E(i + 1)}$` : `מבודדים את $${E(1)}$ מהמשוואה הראשונה` });
  }
  const value = less[n];
  steps.push({ text: "כל משוואה נותנת את הנעלם הבא לפי $E_{0}$:" }, ...states, { latex: `0 = ${E(0)}-${Q.tex(value)}\\ \\Rightarrow\\ ${E(0)} = ${Q.tex(value)}`, why: `$${E(n)}=0$` });
  // the second way: 1/P(beginning) for every beginning of the pattern that is also its end
  const other = add(...Array.from({ length: n }, (_, i) => pattern.slice(0, i + 1)).filter((s) => pattern.endsWith(s)).map((s) => Q.inv([...s].reduce((t, c) => Q.mul(t, chance(c)), Q.one))));
  return {
    told: `חוזרים על ניסוי עם הסתברות $${Q.tex(p)}$ להצלחה, עד שמופיע הרצף $${pattern}$ ($1$ הוא הצלחה, $0$ הוא כישלון).`,
    steps,
    answers: [{ id: "expected", title: "תוחלת מספר הניסיונות", question: `כמה ניסיונות צריך בממוצע עד שמופיע הרצף $${pattern}$?`, answer: `$${E(0)}=${Q.tex(value)}$`, verified: Q.isZero(sub(Q, value, other)) }],
  };
}

export interface Door {
  p: Rat;
  time: Rat;
  /** After it everything starts again. */
  back: boolean;
}
/** The expected time in a process where some of the choices lead back to the beginning. */
export function untilOut(doors: readonly Door[]): Told {
  if (doors.some((d) => d.p.n < 0n || d.time.n < 0n)) throw new Error("הסתברות וזמן לא יכולים להיות שליליים");
  const total = add(...doors.map((d) => d.p));
  if (total.n !== total.d) throw new Error(`סכום ההסתברויות הוא ${total.d === 1n ? total.n : `${total.n}/${total.d}`} ולא 1`);
  const r = add(...doors.filter((d) => d.back).map((d) => d.p));
  const stay = sub(Q, Q.one, r);
  if (!stay.n) throw new Error("כל האפשרויות מחזירות להתחלה, ולכן התהליך לא נגמר");
  const fixed = add(...doors.map((d) => Q.mul(d.p, d.time)));
  const value = div(Q, fixed, stay);
  const used = doors.filter((d) => d.p.n);
  const steps: Step[] = [
    { text: "נסמן ב-$E$ את תוחלת הזמן עד היציאה, ונתנה בבחירה הראשונה. אפשרות שמחזירה להתחלה עולה את הזמן שלה, ואחריה התוחלת היא שוב $E$." },
    { latex: `E = ${used.map((d) => `${Q.tex(d.p)}\\cdot ${d.back ? `\\left(${Q.tex(d.time)}+E\\right)` : Q.tex(d.time)}`).join("+")}`, why: "נוסחת התוחלת השלמה" },
    { latex: `E = ${joinTerms([Q.tex(fixed), ...part(r, "E")])}`, why: "פותחים סוגריים ומכנסים" },
    ...(r.n ? [{ latex: `${Q.tex(stay)}E = ${Q.tex(fixed)}`, why: "מעבירים אגף" }] : []),
    { latex: `E = ${Q.tex(value)}` },
  ];
  // the second way: the rounds that go back, and then the one that leads out
  const mean = (back: boolean, whole: Rat) => (whole.n ? div(Q, add(...doors.filter((d) => d.back === back).map((d) => Q.mul(d.p, d.time))), whole) : Q.zero);
  const other = add(Q.mul(div(Q, r, stay), mean(true, r)), mean(false, stay));
  return {
    told: `בכל שלב בוחרים אפשרות אחת, בלי תלות במה שהיה קודם:\n${used.map((d) => `- בהסתברות $${Q.tex(d.p)}$: זמן $${Q.tex(d.time)}$, ${d.back ? "וחוזרים להתחלה" : "ויוצאים"}`).join("\n")}`,
    steps,
    answers: [{ id: "expected", title: "תוחלת הזמן עד היציאה", question: "מהי תוחלת הזמן עד היציאה?", answer: `$E=${Q.tex(value)}$`, verified: Q.isZero(sub(Q, value, other)) }],
  };
}
