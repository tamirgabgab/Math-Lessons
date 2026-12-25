import type { Answer } from "../draw/answers";
import type { Skeleton } from "../probability/shapes";
import { lawPicture } from "./lawPicture";
import { chiSquare, Z, type Law } from "./laws";
import { meanModel, type Means } from "./means";
import { lookup, tableFigure } from "./tables";
import { eq, num } from "./write";

export interface Interval { low: number; high: number; answers: Answer[]; picture: Skeleton[] }

const short = (v: number) => String(Number(v.toFixed(4)));
export function level(percent: number): { alpha: number; p: number; text: string } {
  if (!(percent >= 50 && percent < 100)) throw new Error("רמת הסמך צריכה להיות באחוזים, בין 50 ל-100. למשל 95");
  const alpha = 1 - percent / 100;
  return { alpha, p: 1 - alpha / 2, text: `${Number(percent.toFixed(4))}\\%` };
}

const critical = (law: Law, p: number): Answer => ({
  id: "critical",
  title: "הערך הקריטי",
  answer: `משאירים $\\frac{\\alpha}{2}$ בכל זנב, ולכן צריך את $${law.at("1-\\alpha/2")}$:\n$$${law.at(short(p))}\\approx ${num(law.quantile(p))}$$\n**מהטבלה:** ${lookup(law, p).text}`,
  figure: tableFigure(law, p),
});
/** Between the two quantiles of the picture. */
const middle = (law: Law, p: number) => { const q = law.quantile(p); const o = law.quantile(1 - p); return lawPicture(law, [[o, q]], [{ at: o }, { at: q }], "#a5d8ff"); };

const meaning = (percent: string, what: string, low: number, high: number): Answer => ({
  id: "meaning",
  title: "הפירוש במילים",
  answer: `ברמת סמך של $${percent}$, ${what} נמצא בין $${num(low)}$ ל-$${num(high)}$.\n**מה זה אומר:** השיטה מצליחה ב-$${percent}$ מהמדגמים. אם ניקח הרבה מדגמים ונבנה רווח מכל אחד, בערך $${percent}$ מהרווחים יכילו את הפרמטר.\n**מה זה לא אומר:** הפרמטר הוא מספר קבוע. אחרי שהרווח חושב, הוא בפנים או בחוץ, ואין כאן "הסתברות של $${percent}$".`,
});

export function meanInterval(m: Means, percent: number): Interval {
  const model = meanModel(m);
  const { p, text } = level(percent);
  const q = model.law.quantile(p);
  const margin = q * model.se;
  const [low, high] = [model.estimate - margin, model.estimate + margin];
  const Q = model.law.at("1-\\alpha/2");
  return {
    low, high, picture: middle(model.law, p),
    answers: [
      { id: "which", title: "באיזו התפלגות משתמשים", question: `בנה רווח סמך ברמה $${text}$ עבור $${model.symbol}$.`, answer: `${model.why}\n**הנחות:** ${model.assumptions}` },
      ...model.before,
      critical(model.law, p),
      { id: "margin", title: "הטעות (חצי אורך הרווח)", answer: `$$E=${Q}\\cdot ${model.seTex}=${num(q)}\\cdot ${model.seNumbers}${eq(margin)}$$` },
      { id: "interval", title: "רווח הסמך", question: `בנה רווח סמך ברמה $${text}$ עבור $${model.symbol}$.`, answer: `$$${model.tex}\\pm E=${model.numbers}\\pm ${num(margin)}$$\n$$${num(low)}\\le ${model.symbol}\\le ${num(high)}$$` },
      ...(m.kind === "one" ? [meaning(text, "ממוצע האוכלוסייה $\\mu$", low, high)] : [
        { id: "zero", title: "האם יש הבדל", answer: low > 0 || high < 0 ? `$0$ לא נמצא ברווח, ולכן ברמה הזאת יש הבדל מובהק. $${model.symbol}$ ${low > 0 ? "חיובי" : "שלילי"}.` : `$0$ נמצא ברווח, ולכן הנתונים לא מראים הבדל מובהק. זה לא מוכיח שאין הבדל.` },
        meaning(text, model.meaning, low, high),
      ]),
    ],
  };
}

export function checkShare(k: number, n: number) {
  if (!Number.isInteger(n) || n < 1) throw new Error("גודל המדגם n צריך להיות מספר שלם חיובי");
  if (!Number.isInteger(k) || k < 0 || k > n) throw new Error(`מספר ההצלחות צריך להיות מספר שלם בין 0 ל-${n}`);
}
/** The usual rule for the normal approximation. */
export const enough = (n: number, p: number) => n * p >= 5 && n * (1 - p) >= 5;

export function proportionInterval(k: number, n: number, percent: number): Interval {
  checkShare(k, n);
  if (k === 0 || k === n) throw new Error("כשאין הצלחות, או כשכל הניסיונות הצליחו, הנוסחה הזאת נותנת רווח באורך 0 ולא מתאימה");
  const { p, text } = level(percent);
  const share = k / n;
  const se = Math.sqrt((share * (1 - share)) / n);
  const q = Z.quantile(p);
  const [low, high] = [share - q * se, share + q * se];
  const ok = enough(n, share);
  return {
    low, high, picture: middle(Z, p),
    answers: [
      { id: "which", title: "באיזו התפלגות משתמשים", answer: `$$\\hat p=\\frac{${k}}{${n}}${eq(share)}$$\nבודקים את הקירוב הנורמלי: $n\\hat p=${k}$ ו-$n(1-\\hat p)=${n - k}$. ${ok ? "שניהם לפחות $5$, ולכן מותר להשתמש ב-$Z$." : "אחד מהם קטן מ-$5$, ולכן **הקירוב לא טוב כאן**, והרווח שיתקבל לא אמין."}`, ...(ok ? {} : { verified: false }) },
      critical(Z, p),
      { id: "margin", title: "הטעות (חצי אורך הרווח)", answer: `$$E=z_{1-\\alpha/2}\\sqrt{\\frac{\\hat p(1-\\hat p)}{n}}=${num(q)}\\sqrt{\\frac{${num(share)}\\cdot ${num(1 - share)}}{${n}}}${eq(q * se)}$$` },
      { id: "interval", title: "רווח הסמך", question: `במדגם של $${n}$ נמצאו $${k}$ הצלחות. בנה רווח סמך ברמה $${text}$ לפרופורציה $p$.`, answer: `$$\\hat p\\pm E=${num(share)}\\pm ${num(q * se)}$$\n$$${num(low)}\\le p\\le ${num(high)}$$` },
      meaning(text, "הפרופורציה באוכלוסייה $p$", low, high),
    ],
  };
}

export function varianceInterval(n: number, sd: number, percent: number): Interval {
  if (!Number.isInteger(n) || n < 2) throw new Error("גודל המדגם n צריך להיות מספר שלם, לפחות 2");
  if (!(sd > 0)) throw new Error("סטיית התקן S צריכה להיות חיובית");
  const { p, text } = level(percent);
  const law = chiSquare(n - 1);
  const [big, small] = [law.quantile(p), law.quantile(1 - p)];
  const S = (n - 1) * sd * sd;
  const [low, high] = [S / big, S / small];
  return {
    low, high, picture: middle(law, p),
    answers: [
      { id: "which", title: "באיזו התפלגות משתמשים", answer: `לשונות משתמשים בחי-בריבוע: $\\frac{(n-1)S^2}{\\sigma^2}\\sim\\chi^2_{n-1}$, כאן עם $${n - 1}$ דרגות חופש.\n**הנחה:** האוכלוסייה **נורמלית**. כאן ההנחה חשובה גם כש-$n$ גדול.` },
      { id: "critical", title: "שני ערכים קריטיים", answer: `ההתפלגות לא סימטרית, ולכן צריך שני ערכים:\n$$${law.at(short(1 - p))}\\approx ${num(small)}\\qquad ${law.at(short(p))}\\approx ${num(big)}$$\n**מהטבלה:** ${lookup(law, p).text} ובאותה שורה גם העמודה $${short(1 - p)}$.`, figure: tableFigure(law, p) },
      { id: "interval", title: "רווח הסמך לשונות", question: `במדגם של $${n}$ תצפיות $S${eq(sd)}$. בנה רווח סמך ברמה $${text}$ לשונות $\\sigma^2$.`, answer: `$$\\frac{(n-1)S^2}{\\chi^2_{n-1,\\,1-\\alpha/2}}\\le\\sigma^2\\le\\frac{(n-1)S^2}{\\chi^2_{n-1,\\,\\alpha/2}}$$\n$$\\frac{${num(S)}}{${num(big)}}\\le\\sigma^2\\le\\frac{${num(S)}}{${num(small)}}$$\n$$${num(low)}\\le\\sigma^2\\le ${num(high)}$$\n**שים לב:** מחלקים בערך **הגדול** כדי לקבל את הגבול הקטן, והרווח לא סימטרי סביב $S^2$.` },
      { id: "sd", title: "לסטיית התקן", answer: `מוציאים שורש משני הגבולות:\n$$${num(Math.sqrt(low))}\\le\\sigma\\le ${num(Math.sqrt(high))}$$` },
      meaning(text, "השונות $\\sigma^2$", low, high),
    ],
  };
}

/** The smallest sample whose margin of error is at most E. */
export function sampleSize(input: { kind: "mean"; sigma: number; E: number } | { kind: "share"; p: number | null; E: number }, percent: number): { n: number; answers: Answer[] } {
  const { p: P, text } = level(percent);
  const { E } = input;
  if (!(E > 0)) throw new Error("הטעות E צריכה להיות חיובית");
  const q = Z.quantile(P);
  const share = input.kind === "share" ? input.p ?? 0.5 : 0;
  if (input.kind === "share" && !(share > 0 && share < 1)) throw new Error("הפרופורציה המשוערת צריכה להיות בין 0 ל-1");
  if (input.kind === "share" && E >= 1) throw new Error("הטעות בפרופורציה צריכה להיות קטנה מ-1. למשל 0.03 עבור 3%");
  if (input.kind === "mean" && !(input.sigma > 0)) throw new Error("סטיית התקן σ צריכה להיות חיובית");
  const raw = input.kind === "mean" ? ((q * input.sigma) / E) ** 2 : (q * q * share * (1 - share)) / (E * E);
  const n = Math.ceil(raw - 1e-9);
  const formula = input.kind === "mean"
    ? `n\\ge\\left(\\frac{z_{1-\\alpha/2}\\,\\sigma}{E}\\right)^2=\\left(\\frac{${num(q)}\\cdot ${num(input.sigma)}}{${num(E)}}\\right)^2`
    : `n\\ge\\frac{z_{1-\\alpha/2}^2\\,p(1-p)}{E^2}=\\frac{${num(q)}^2\\cdot ${num(share)}\\cdot ${num(1 - share)}}{${num(E)}^2}`;
  return {
    n,
    answers: [
      { ...critical(Z, P), answer: critical(Z, P).answer },
      ...(input.kind === "share" ? [{ id: "worst", title: "איזה p מציבים", answer: input.p === null ? "אין הערכה מוקדמת ל-$p$, ולכן לוקחים את המקרה הגרוע $p=\\frac12$: שם $p(1-p)$ הכי גדול." : `יש הערכה מוקדמת, $p${eq(share)}$. בלי הערכה כזאת לוקחים $p=\\frac12$, המקרה הגרוע.` }] : []),
      { id: "size", title: "גודל המדגם", question: `מה גודל המדגם הדרוש כדי שהטעות תהיה לכל היותר $${num(E)}$ ברמת סמך $${text}$?`, answer: `$$${formula}${eq(raw)}$$\n**מעגלים תמיד כלפי מעלה:** $n=${n}$` },
      { id: "half", title: "ואם רוצים חצי מהטעות", answer: "$E$ בריבוע במכנה. לכן כדי להקטין את הטעות פי $2$ צריך מדגם גדול פי $4$." },
    ],
  };
}
