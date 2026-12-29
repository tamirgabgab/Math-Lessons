import { quad } from "../analysis/quadrature";
import type { Step } from "../linalg/answers";
import { show4 } from "../stats/distributions";
import type { Told, Writer } from "../stats/conditioning";
import { gammaP, lnChoose, lnFactorial } from "../stats/special";

/**
 * Questions about a Poisson process: arrivals at a rate λ, N(t) of them until time t.
 * Every answer is found again in another way (waiting times against counts, adding up over the total).
 */

export type How = "eq" | "ge" | "le";
export const pmf = (k: number, m: number) => (k < 0 ? 0 : m === 0 ? Number(k === 0) : Math.exp(-m + k * Math.log(m) - lnFactorial(k)));
/** P(N ≥ k), from the waiting time of the k-th arrival. */
const atLeast = (k: number, m: number) => (k <= 0 ? 1 : m === 0 ? 0 : gammaP(k, m));
/** Few arrivals are added up when many are expected: 1 minus almost 1 would lose all the digits. */
export const chance = (how: How, k: number, m: number) => (how === "eq" ? pmf(k, m) : how === "ge" ? atLeast(k, m) : k < m ? sumTo(k, (i) => pmf(i, m)) : 1 - atLeast(k + 1, m));
/** The same probability, by adding up f(0), f(1)… */
const added = (how: How, k: number, f: (i: number) => number) => { const below = (n: number) => sumTo(n - 1, f); return how === "eq" ? below(k + 1) - below(k) : how === "ge" ? 1 - below(k) : below(k + 1); };
const binomial = (n: number, k: number, p: number) => (k < 0 || k > n ? 0 : p <= 0 ? Number(k === 0) : p >= 1 ? Number(k === n) : Math.exp(lnChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p)));
const close = (a: number, b: number) => Math.abs(a - b) < 1e-8 * (1 + Math.abs(b));
const sumTo = (n: number, f: (i: number) => number) => Array.from({ length: n + 1 }, (_, i) => f(i)).reduce((a, b) => a + b, 0);

/** More arrivals than this practically never happen. */
const most = (m: number) => Math.ceil(m + 12 * Math.sqrt(m) + 40);

const SIGN: Record<How, string> = { eq: "=", ge: "\\ge ", le: "\\le " };
const HOW: Record<How, string> = { eq: "בדיוק", ge: "לפחות", le: "לכל היותר" };
/** 1 אירוע, 3 אירועים */
const arrivals = (k: number, how?: How) => `${how ? `${HOW[how]} ` : ""}${k === 1 ? "הגעה אחת" : `$${k}$ הגעות`}`;
/** A probability to four digits, also a very small one. Only what is `sure` is exactly 0 or 1. */
export const chanceTex = (v: number, sure = false) => (sure ? `=${v}` : `\\approx ${show4(v)}`);
const factor = (t: string) => (/^-|[+]/.test(t) ? `\\left(${t}\\right)` : t);
const raised = (t: string, k: number) => `${/^\d+(\.\d+)?$/.test(t) ? t : `\\left(${t}\\right)`}^{${k}}`;
/** p^i(1-p)^j after a binomial coefficient. */
const powers = (p: string, i: number, q: string, j: number) => `${i ? `\\cdot ${raised(p, i)}` : ""}${j ? `\\cdot ${raised(q, j)}` : ""}`;
/** A Hebrew title has no formulas. */
const plain = (t: string) => t.replace(/\\frac\{(\d+)\}\{(\d+)\}/g, "$1/$2").replace(/\\sqrt\{(\d+)\}/g, "√$1");

export function rate(v: number, name = "λ") { if (!(v > 0)) throw new Error(`הקצב ${name} צריך להיות חיובי`); return v; }
export function duration(v: number, name: string) { if (!(v > 0)) throw new Error(`${name}: צריך להיות זמן חיובי`); return v; }
export function count(v: number, name: string, least = 0) { if (!Number.isInteger(v) || v < least || v > 170) throw new Error(`${name}: צריך להיות מספר שלם בין ${least} ל-170`); return v; }

/** The lines of P(N = k), P(N ≥ k) or P(N ≤ k) for a Poisson variable with the mean m. */
function poissonLines(name: string, how: How, k: number, m: number, { show }: Writer): Step[] {
  const M = show(m);
  const term = (i: number) => (i === 0 ? "1" : i === 1 ? M : `\\frac{${raised(M, i)}}{${i}!}`);
  const value = chanceTex(chance(how, k, m));
  if (how === "eq") return [{ latex: `P(${name}=${k})=e^{-${M}}${k ? `\\cdot ${term(k)}` : ""}${value}`, why: "נוסחת פואסון: $P(N=k)=e^{-m}\\frac{m^k}{k!}$, כאשר $m$ היא התוחלת" }];
  const last = how === "ge" ? k - 1 : k;
  if (last < 0) return [{ latex: `P(${name}\\ge 0)=1`, why: "מספר ההגעות תמיד לפחות 0" }];
  const total = last <= 4 ? Array.from({ length: last + 1 }, (_, i) => term(i)).join("+") : `1+${term(1)}+\\dots+${term(last)}`;
  const inside = `e^{-${M}}${last ? `\\left(${total}\\right)` : ""}`;
  return how === "ge"
    ? [{ latex: `P(${name}\\ge ${k})=1-P(${name}\\le ${last})`, why: "קל יותר לחשב את המשלים, כי שם יש מספר סופי של אפשרויות" }, { latex: `P(${name}\\ge ${k})=1-${inside}${value}`, why: "מחברים את ההסתברויות מ-0" }]
    : [{ latex: `P(${name}\\le ${k})=${inside}${value}`, why: "מחברים את ההסתברויות מ-0" }];
}
const intro = (l: string) => `הגעות מתרחשות לפי תהליך פואסון בקצב $\\lambda=${l}$ ליחידת זמן.`;

/** How many arrivals until time t. */
export function counting(l: number, t: number, how: How, k: number, w: Writer): Told {
  const m = l * t;
  const { show, eq } = w;
  const value = chance(how, k, m);
  const verified = close(value, added(how, k, (i) => pmf(i, m)));
  return {
    told: intro(show(l)),
    steps: [
      { latex: `N(${show(t)})\\sim Pois(\\lambda t)=Pois(${show(m)})`, why: `התוחלת היא קצב כפול זמן: $${show(l)}\\cdot ${factor(show(t))}${eq(m)}$` },
      ...poissonLines(`N(${show(t)})`, how, k, m, w),
    ],
    answers: [
      { id: "p", title: `ההסתברות: ${HOW[how]} ${k}`, question: `מה ההסתברות שבקטע זמן באורך $${show(t)}$ יש ${arrivals(k, how)}?`, answer: `$P\\left(N(${show(t)})${SIGN[how]}${k}\\right)${chanceTex(value, how === "ge" && !k)}$`, verified },
      { id: "moments", title: "תוחלת, שונות וסטיית תקן", question: `מצא את התוחלת, השונות וסטיית התקן של מספר ההגעות בזמן $${show(t)}$.`, answer: `$E(N(${show(t)}))=V(N(${show(t)}))=\\lambda t${eq(m)}$\n$\\sigma${eq(Math.sqrt(m))}$` },
      { id: "none", title: "אף הגעה", question: `מה ההסתברות שבקטע זמן באורך $${show(t)}$ אין אף הגעה?`, answer: `$P\\left(N(${show(t)})=0\\right)=e^{-${show(m)}}${chanceTex(Math.exp(-m))}$\nזה גם $P(T_1>${show(t)})$: ההגעה הראשונה עוד לא קרתה.` },
    ],
  };
}

/** The time until the n-th arrival. `passed`: how long we have been waiting already. */
export function waiting(l: number, n: number, t: number, passed: number, w: Writer): Told {
  const { show, eq } = w;
  const m = l * t;
  const value = chance("le", n - 1, m);
  const L = show(l);
  const l1 = L === "1" ? "" : L;
  const density = (x: number) => Math.exp(Math.log(l) + (n - 1) * Math.log(l * x) - l * x - lnFactorial(n - 1));
  const verified = Math.abs(1 - quad(density, 0, t) - value) < 1e-6;
  const [mean, variance] = [n / l, n / l ** 2];
  return {
    told: intro(L),
    steps: [
      { latex: n === 1 ? `T_1\\sim Exp(${L})` : `T_{${n}}=W_1+\\dots+W_{${n}}\\sim \\Gamma(${n},\\ ${L})`, why: n === 1 ? "הזמן עד ההגעה הראשונה הוא מעריכי, עם אותו קצב" : "הזמנים בין ההגעות בלתי תלויים, וכל אחד מהם מעריכי עם אותו קצב" },
      { latex: `\\{T_{${n}}>${show(t)}\\}=\\{N(${show(t)})\\le ${n - 1}\\}`, why: `ההגעה ה-${n} אחרי זמן $${show(t)}$ בדיוק כשעד אז היו ${n === 1 ? "אפס הגעות" : `פחות מ-${n} הגעות`}` },
      { latex: `N(${show(t)})\\sim Pois(${show(m)})`, why: `$\\lambda t=${L}\\cdot ${factor(show(t))}${eq(m)}$` },
      ...poissonLines(`N(${show(t)})`, "le", n - 1, m, w),
      ...(passed > 0 ? [{ text: `**חוסר זיכרון:** הזמן מרגע מסוים עד ההגעה הבאה הוא $Exp(${L})$, ולא משנה כמה כבר חיכינו.` }] : []),
    ],
    answers: [
      { id: "later", title: `ההגעה ה-${n} אחרי זמן ${plain(show(t))}`, question: `מה ההסתברות שמחכים יותר מ-$${show(t)}$ עד ההגעה ה-${n}?`, answer: `$P(T_{${n}}>${show(t)})${chanceTex(value)}$`, verified },
      { id: "sooner", title: "וההסתברות שהיא קודם", answer: `$P(T_{${n}}\\le ${show(t)})=1-P(T_{${n}}>${show(t)})${chanceTex(chance("ge", n, m))}$`, verified },
      { id: "moments", title: "תוחלת ושונות", question: `מצא את התוחלת והשונות של הזמן עד ההגעה ה-${n}.`, answer: `$E(T_{${n}})=\\frac{${n}}{\\lambda}${eq(mean)}$\n$V(T_{${n}})=\\frac{${n}}{\\lambda^2}${eq(variance)}$` },
      { id: "density", title: "הצפיפות", question: `כתוב את הצפיפות של $T_{${n}}$.`, answer: `$$f(t)=${n === 1 ? `${l1}e^{-${l1}t}` : `\\frac{${l1 && raised(L, n)}t^{${n - 1}}}{${n - 1}!}\\,e^{-${l1}t}`},\\quad t\\ge 0$$` },
      ...(passed > 0 ? [{ id: "memory", title: "כבר חיכינו", question: `כבר חיכינו $${show(passed)}$ בלי אף הגעה. מה ההסתברות שנחכה עוד יותר מ-$${show(t)}$?`, answer: `לפי חוסר הזיכרון: $P(T_1>${show(passed)}+${show(t)}\\mid T_1>${show(passed)})=P(T_1>${show(t)})=e^{-${show(m)}}${chanceTex(Math.exp(-m))}$`, verified: close(Math.exp(-l * (passed + t)) / Math.exp(-l * passed), Math.exp(-m)) }] : []),
    ],
  };
}

export interface Segment { from: number; to: number; k: number }
/** The numbers of arrivals in two segments, which may overlap. */
export function twoSegments(l: number, A: Segment, B: Segment, w: Writer): Told {
  const { show, eq } = w;
  for (const [x, name] of [[A, "הראשון"], [B, "השני"]] as const) if (!(x.from >= 0 && x.to > x.from)) throw new Error(`הקטע ${name}: הסוף צריך להיות אחרי ההתחלה, ושניהם לא שליליים`);
  const [from, to] = [Math.max(A.from, B.from), Math.min(A.to, B.to)];
  const common = Math.max(0, to - from);
  const [a, b] = [A, B].map((x) => l * (x.to - x.from));
  const c = l * common;
  const joint = sumTo(Math.min(A.k, B.k), (i) => pmf(i, c) * pmf(A.k - i, a - c) * pmf(B.k - i, b - c));
  const name = (x: Segment) => `\\left(${show(x.from)},${show(x.to)}\\right]`;
  // over every value of the first count the joint law gives back the law of the second
  const verified = close(sumTo(most(a), (j) => sumTo(Math.min(j, B.k), (i) => pmf(i, c) * pmf(j - i, a - c) * pmf(B.k - i, b - c))), pmf(B.k, b));
  // one segment inside the other can't have more arrivals
  const never = (common >= A.to - A.from && A.k > B.k) || (common >= B.to - B.from && B.k > A.k);
  const steps: Step[] = [{ latex: `N_1\\sim Pois(${show(a)}),\\qquad N_2\\sim Pois(${show(b)})`, why: `$N_1$ הוא מספר ההגעות בקטע $${name(A)}$, ו-$N_2$ בקטע $${name(B)}$. רק האורך של הקטע קובע` }];
  const event = `P(N_1=${A.k},\\ N_2=${B.k})`;
  if (common === 0) {
    steps.push(
      { text: "לקטעים אין חלק משותף, ולכן $N_1$ ו-$N_2$ **בלתי תלויים**, וההסתברות של שניהם היא מכפלה." },
      { latex: `${event}=P(N_1=${A.k})\\cdot P(N_2=${B.k})${chanceTex(pmf(A.k, a))}\\cdot ${chanceTex(pmf(B.k, b)).replace(/^(=|\\approx )/, "")}${chanceTex(joint)}` },
    );
  } else {
    const least = Math.min(A.k, B.k);
    const parts = [["X", c, "בחלק המשותף"], ["Y", a - c, "רק בקטע הראשון"], ["Z", b - c, "רק בקטע השני"]] as const;
    steps.push(
      { text: `לקטעים יש חלק משותף, $\\left(${show(from)},${show(to)}\\right]$, ולכן $N_1$ ו-$N_2$ **תלויים**. מחלקים לשלושה חלקים זרים, שבהם הספירות בלתי תלויות:\n${parts.map(([n, m, where]) => `- $${n}\\sim Pois(${show(m)})$: ${where}`).join("\n")}` },
      { latex: "N_1=X+Y,\\qquad N_2=X+Z" },
      { latex: `${event}=\\sum_{i=0}^{${least}}P(X=i)\\,P(Y=${A.k}-i)\\,P(Z=${B.k}-i)`, why: "מתנים במספר ההגעות בחלק המשותף" },
      { latex: `${event}${chanceTex(joint, never)}`, why: never ? "קטע אחד נמצא בתוך השני, ולכן בקטע הקצר לא יכולות להיות יותר הגעות" : least <= 3 ? `המחוברים: $${Array.from({ length: least + 1 }, (_, i) => chanceTex(pmf(i, c) * pmf(A.k - i, a - c) * pmf(B.k - i, b - c)).replace(/^(=|\\approx )/, "")).join(",\\ ")}$` : "מציבים ומחברים" },
    );
  }
  return {
    told: `${intro(show(l))} $N_1$ הוא מספר ההגעות בקטע $${name(A)}$, ו-$N_2$ הוא מספר ההגעות בקטע $${name(B)}$.`,
    steps,
    answers: [
      { id: "joint", title: "שתי הספירות יחד", question: `מצא את $${event}$.`, answer: `$${event}${chanceTex(joint, never)}$`, verified },
      { id: "given", title: "התניה", question: `מצא את $P(N_2=${B.k}\\mid N_1=${A.k})$.`, answer: `$P(N_2=${B.k}\\mid N_1=${A.k})=\\frac{${event}}{P(N_1=${A.k})}${chanceTex(joint / pmf(A.k, a), never)}$${common === 0 ? "\nזה בדיוק $P(N_2=" + B.k + ")$, כי הספירות בלתי תלויות." : ""}`, verified },
      { id: "cov", title: "השונות המשותפת", question: "מצא את $Cov(N_1,N_2)$ ואת מקדם המתאם.", answer: common === 0 ? "$Cov(N_1,N_2)=0$, כי הספירות בלתי תלויות." : `$Cov(N_1,N_2)=V(X)=\\lambda\\cdot ${factor(show(common))}${eq(c)}$, כי רק החלק המשותף משפיע על שתיהן.\n$\\rho=\\frac{${show(c)}}{\\sqrt{${factor(show(a))}\\cdot ${factor(show(b))}}}${eq(c / Math.sqrt(a * b))}$` },
    ],
  };
}

/** Every arrival is of the first kind with probability p. */
export function splitting(l: number, p: number, t: number, j: number, k: number, w: Writer): Told {
  if (!(p > 0 && p < 1)) throw new Error("p צריך להיות בין 0 ל-1");
  const { show, eq } = w;
  const [a, b, m] = [l * p * t, l * (1 - p) * t, l * t];
  const joint = pmf(j, a) * pmf(k, b);
  const n = j + k;
  const T = show(t);
  // from all the arrivals: how many there are, and which of them are of the first kind
  const verified = close(pmf(n, m) * binomial(n, j, p), joint) && close(sumTo(most(b), (i) => pmf(i + j, m) * binomial(i + j, j, p)), pmf(j, a));
  return {
    told: `${intro(show(l))} כל הגעה היא מסוג א בהסתברות $${show(p)}$, אחרת היא מסוג ב, בלי תלות בשאר.`,
    steps: [
      { latex: `\\lambda_1=\\lambda p=${show(l)}\\cdot ${factor(show(p))}${eq(l * p)},\\qquad \\lambda_2=\\lambda(1-p)${eq(l * (1 - p))}`, why: "פיצול: ההגעות מכל סוג הן תהליך פואסון בפני עצמן" },
      { latex: `N_1(${T})\\sim Pois(${show(a)}),\\qquad N_2(${T})\\sim Pois(${show(b)})`, why: `מכפילים כל קצב בזמן $${T}$` },
      { text: "שני התהליכים **בלתי תלויים**, גם אם זה מפתיע: לדעת כמה הגיעו מסוג א לא אומר כלום על סוג ב." },
      ...poissonLines(`N_1(${T})`, "eq", j, a, w),
      { latex: `P(N_1=${j},\\ N_2=${k})=P(N_1=${j})\\cdot P(N_2=${k})${chanceTex(joint)}`, why: "מכפלה, כי הם בלתי תלויים" },
    ],
    answers: [
      { id: "one", title: `סוג א: בדיוק ${j}`, question: `מה ההסתברות שבזמן $${T}$ יש בדיוק ${arrivals(j)} מסוג א?`, answer: `$P(N_1=${j})${chanceTex(pmf(j, a))}$`, verified },
      { id: "both", title: `סוג א ${j} וסוג ב ${k}`, question: `מה ההסתברות שבזמן $${T}$ יש ${arrivals(j)} מסוג א ו${k === 1 ? "הגעה אחת" : `-$${k}$ הגעות`} מסוג ב?`, answer: `$P(N_1=${j},\\ N_2=${k})${chanceTex(joint)}$`, verified },
      { id: "given", title: `מתוך ${n} הגעות`, question: `ידוע שהיו בסך הכול ${arrivals(n)}. מה ההסתברות ש-$${j}$ מהן מסוג א?`, answer: `$N_1\\mid N=${n}\\sim B\\left(${n},\\ ${show(p)}\\right)$, ולכן\n$P(N_1=${j}\\mid N=${n})=\\binom{${n}}{${j}}${powers(show(p), j, show(1 - p), k)}${chanceTex(binomial(n, j, p))}$`, verified: close(joint / pmf(n, m), binomial(n, j, p)) },
      { id: "first", title: "ההגעה הראשונה מסוג א", question: "מה התוחלת של הזמן עד ההגעה הראשונה מסוג א?", answer: `$T\\sim Exp(${show(l * p)})$, ולכן $E(T)=\\frac{1}{\\lambda p}${eq(1 / (l * p))}$` },
    ],
  };
}

/** Two independent processes together. */
export function merging(l1: number, l2: number, t: number, how: How, k: number, w: Writer): Told {
  const { show, eq } = w;
  const [l, p] = [l1 + l2, l1 / (l1 + l2)];
  const m = l * t;
  const T = show(t);
  const value = chance(how, k, m);
  // the convolution of the two counts
  const both = (n: number) => sumTo(n, (i) => pmf(i, l1 * t) * pmf(n - i, l2 * t));
  const verified = close(added(how, k, both), value);
  return {
    told: `שני תהליכי פואסון בלתי תלויים: הגעות מסוג א בקצב $\\lambda_1=${show(l1)}$ ומסוג ב בקצב $\\lambda_2=${show(l2)}$ ליחידת זמן.`,
    steps: [
      { latex: `\\lambda=\\lambda_1+\\lambda_2=${show(l1)}+${show(l2)}${eq(l)}`, why: "מיזוג: כל ההגעות יחד הן תהליך פואסון, והקצבים מתחברים" },
      { latex: `N(${T})\\sim Pois(${show(m)})`, why: `$${factor(show(l))}\\cdot ${factor(T)}${eq(m)}$` },
      ...poissonLines(`N(${T})`, how, k, m, w),
      { latex: `P(T_1<T_2)=\\int_0^\\infty \\lambda_1e^{-\\lambda_1t}\\cdot e^{-\\lambda_2t}\\,dt=\\frac{\\lambda_1}{\\lambda_1+\\lambda_2}${eq(p)}`, why: "איזה סוג מגיע קודם: סוג א מגיע בזמן $t$, ועד אז סוג ב עוד לא הגיע" },
    ],
    answers: [
      { id: "p", title: `יחד ${HOW[how]} ${k}`, question: `מה ההסתברות שבזמן $${T}$ יש בסך הכול ${arrivals(k, how)}?`, answer: `$P\\left(N(${T})${SIGN[how]}${k}\\right)${chanceTex(value, how === "ge" && !k)}$`, verified },
      { id: "first", title: "מי מגיע ראשון", question: "מה ההסתברות שההגעה הבאה היא מסוג א?", answer: `$P=\\frac{\\lambda_1}{\\lambda_1+\\lambda_2}${eq(p)}$\nזה נכון לכל הגעה, בלי תלות בזמן ובהגעות הקודמות.`, verified: Math.abs(quad((x) => l1 * Math.exp(-l * x), 0, 40 / l) - p) < 1e-6 },
      { id: "wait", title: "הזמן עד ההגעה הבאה", question: "מה התוחלת של הזמן עד ההגעה הבאה, מאיזה סוג שלא תהיה?", answer: `המינימום של שני הזמנים הוא $Exp(${show(l)})$, ולכן התוחלת היא $\\frac{1}{\\lambda_1+\\lambda_2}${eq(1 / l)}$` },
    ],
  };
}

/** It's known that n arrivals came until time t: how many of them came until time s. */
export function given(l: number, t: number, n: number, s: number, how: How, k: number, w: Writer): Told {
  if (!(s < t)) throw new Error("הקטע הקצר s צריך להיות קטן מ-t");
  if (k > n) throw new Error(`מתוך ${n} הגעות לא יכולות להיות ${k}`);
  const { show, eq } = w;
  const p = s / t;
  const [S, T, P] = [show(s), show(t), show(p)];
  const range = how === "eq" ? [k, k] : how === "ge" ? [k, n] : [0, k];
  const over = (f: (i: number) => number) => sumTo(range[1] - range[0], (i) => f(range[0] + i));
  const sure = range[0] === 0 && range[1] === n;
  const value = sure ? 1 : over((i) => binomial(n, i, p));
  // from the definition, with the independent counts of the two parts
  const verified = close(over((i) => pmf(i, l * s) * pmf(n - i, l * (t - s))) / pmf(n, l * t), value);
  const term = (i: number) => `\\binom{${n}}{${i}}${powers(P, i, show(1 - p), n - i)}`;
  const event = `P\\left(N(${S})${SIGN[how]}${k}\\mid N(${T})=${n}\\right)`;
  return {
    told: `${intro(show(l))} ידוע שעד זמן $${T}$ היו בדיוק ${arrivals(n)}.`,
    steps: [
      { text: `כשידוע כמה הגעות היו עד זמן $${T}$, הזמנים שלהן מתחלקים כמו ${n === 1 ? "נקודה אחת שנבחרה" : `$${n}$ נקודות שנבחרו`} **באקראי ובאופן אחיד** בקטע $[0,${T}]$. הקצב $\\lambda$ כבר לא משנה.` },
      { latex: `\\frac{P(N(${S})=i)\\,P(N(${T})-N(${S})=${n}-i)}{P(N(${T})=${n})}=\\binom{${n}}{i}\\left(\\frac{${S}}{${T}}\\right)^i\\left(1-\\frac{${S}}{${T}}\\right)^{${n}-i}`, why: "זה יוצא מההגדרה של הסתברות מותנית: כל ה-$e$ וה-$\\lambda$ מצטמצמים" },
      { latex: `N(${S})\\mid N(${T})=${n}\\ \\sim\\ B\\left(${n},\\ ${P}\\right)`, why: `כל הגעה נופלת בקטע $[0,${S}]$ בהסתברות $\\frac{${S}}{${T}}${eq(p)}$` },
      { latex: `${event}=${range[1] - range[0] <= 2 ? Array.from({ length: range[1] - range[0] + 1 }, (_, i) => term(range[0] + i)).join("+") : `\\sum_{i=${range[0]}}^{${range[1]}}\\binom{${n}}{i}\\left(${P}\\right)^{i}\\left(${show(1 - p)}\\right)^{${n}-i}`}${chanceTex(value, sure)}` },
    ],
    answers: [
      { id: "p", title: `עד זמן ${plain(S)}: ${HOW[how]} ${k}`, question: `מה ההסתברות ש${HOW[how]} $${k}$ מהן היו עד זמן $${S}$?`, answer: `$${event}${chanceTex(value, sure)}$`, verified },
      { id: "mean", title: "כמה בממוצע", question: `מה התוחלת של מספר ההגעות עד זמן $${S}$, כשידוע שעד $${T}$ היו $${n}$?`, answer: `$${n}\\cdot \\frac{${S}}{${T}}${eq(n * p)}$` },
      { id: "times", title: "מתי ההגעות", question: "מה התוחלת של זמן ההגעה הראשונה והאחרונה?", answer: n === 1 ? `ההגעה היחידה אחידה בקטע, ולכן $E(T_1\\mid N(${T})=1)=\\frac{${T}}{2}${eq(t / 2)}$` : `$${n}$ נקודות אחידות מחלקות את הקטע ל-$${n + 1}$ חלקים שווים בממוצע:\n$E(T_1\\mid N(${T})=${n})=\\frac{${T}}{${n + 1}}${eq(t / (n + 1))}$\n$E(T_{${n}}\\mid N(${T})=${n})=\\frac{${n}\\cdot ${factor(T)}}{${n + 1}}${eq((n * t) / (n + 1))}$` },
    ],
  };
}

