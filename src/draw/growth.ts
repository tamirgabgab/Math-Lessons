import type { Answer } from "./answers";
import { decimal } from "./nice";

export const UNITS = {
  year: { one: "שנה", many: "שנים" },
  month: { one: "חודש", many: "חודשים" },
  day: { one: "יום", many: "ימים" },
  hour: { one: "שעה", many: "שעות" },
  minute: { one: "דקה", many: "דקות" },
} as const;
export type UnitId = keyof typeof UNITS;

export interface GrowthInput {
  /** Amount at the start, growth factor per unit, time, amount at the end. One (or none) is missing. */
  m0: number | null;
  q: number | null;
  t: number | null;
  mt: number | null;
  unit: { one: string; many: string };
}

const n = (v: number) => decimal(v).latex;
const about = (v: number) => (decimal(v).exact ? "=" : "\\approx");
/** The base of a power; anything longer than a number needs brackets. */
const base = (v: number) => (/^[\d.]+$/.test(n(v)) ? n(v) : "\\left(" + n(v) + "\\right)");

/** Solves M(t) = M₀·qᵗ for the missing value, with the steps written out. */
export function solveGrowth({ m0, q, t, mt, unit }: GrowthInput): Answer[] {
  const missing = [m0, q, t, mt].filter((v) => v === null).length;
  if (missing > 1) throw new Error("צריך למלא שלושה מתוך ארבעת הנתונים");
  if ([m0, q, mt].some((v) => v !== null && v <= 0)) throw new Error("הכמויות ומקדם הגדילה צריכים להיות חיוביים");
  const out: Answer[] = [];
  if (mt === null) {
    mt = m0! * q! ** t!;
    out.push({ id: "mt", title: "הכמות בסוף", question: `מה תהיה הכמות כעבור $${n(t!)}$ ${unit.many}?`, answer: `$M(${n(t!)}) = ${n(m0!)} \\cdot ${base(q!)}^{${n(t!)}} ${about(mt)} ${n(mt)}$` });
  } else if (m0 === null) {
    m0 = mt / q! ** t!;
    out.push({ id: "m0", title: "הכמות בהתחלה", question: "מה הייתה הכמות ההתחלתית?", answer: `$M_0 = \\frac{${n(mt)}}{${base(q!)}^{${n(t!)}}} ${about(m0)} ${n(m0)}$` });
  } else if (q === null) {
    if (t === 0) throw new Error("כשהזמן הוא 0 אי אפשר למצוא את מקדם הגדילה");
    q = (mt / m0) ** (1 / t!);
    out.push({ id: "q", title: "מקדם הגדילה", question: `מצא את מקדם הגדילה לכל ${unit.one}.`, answer: `$q = \\sqrt[${n(t!)}]{\\frac{${n(mt)}}{${n(m0)}}} ${about(q)} ${n(q)}$` });
  } else if (t === null) {
    if (q === 1) throw new Error("כש-q=1 הכמות לא משתנה, ולכן אין זמן מתאים");
    t = Math.log(mt / m0) / Math.log(q);
    out.push({ id: "t", title: "הזמן", question: `כעבור כמה ${unit.many} תהיה הכמות $${n(mt)}$?`, answer: `$t = \\frac{\\ln\\left(\\frac{${n(mt)}}{${n(m0)}}\\right)}{\\ln ${n(q)}} ${about(t)} ${n(t)}$${t < 0 ? "\nהזמן שלילי: זה קרה לפני ההתחלה." : ""}` });
  } else if (Math.abs(m0 * q ** t - mt) > 1e-6 * mt) throw new Error("ארבעת הנתונים לא מסתדרים יחד. כדאי למחוק אחד מהם");

  const [M0, Q] = [m0!, q!];
  out.push({ id: "model", title: "הנוסחה", question: "רשום נוסחה לכמות כעבור זמן t.", answer: `$M(t) = ${n(M0)} \\cdot ${base(Q)}^{t}$` });
  const percent = decimal((Q - 1) * 100, 2).latex;
  out.push({ id: "percent", title: "אחוז השינוי", question: `בכמה אחוזים משתנה הכמות בכל ${unit.one}?`, answer: Q === 1 ? "אין שינוי" : `${Q > 1 ? "גדילה" : "דעיכה"} של $${percent.replace("-", "")}\\%$ בכל ${unit.one}` });
  if (Q !== 1) {
    const k = Q > 1 ? 2 : 0.5;
    const time = Math.log(k) / Math.log(Q);
    out.push({
      id: "double",
      title: Q > 1 ? "זמן הכפלה" : "זמן מחצית חיים",
      question: Q > 1 ? "כעבור כמה זמן הכמות מוכפלת?" : "כעבור כמה זמן נשארת מחצית מהכמות?",
      answer: `$${base(Q)}^{t} = ${Q > 1 ? "2" : "\\frac{1}{2}"} \\ \\Rightarrow\\ t = \\frac{\\ln ${Q > 1 ? "2" : "\\frac{1}{2}"}}{\\ln ${n(Q)}} ${about(time)} ${n(time)}$`,
    });
  }
  return out;
}
