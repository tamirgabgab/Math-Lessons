import { decimal, need } from "../draw/nice";
import { UNITS, type UnitId } from "../draw/growth";
import { desmosNumber, type GraphSeed } from "../graph/seed";
import type { Step } from "../linalg/answers";
import { COLORS, type Skeleton } from "../probability/shapes";
import { Notes, NoWay } from "../steps/common";
import { drawSketch, windowOf, type Sketch } from "../study/sketch";

/** Growth and decay with more than one process: two quantities, a rate that changes on the way, and a rate from two measurements. */
export type Form = "up" | "down" | "q" | "half" | "double";
export interface Rate { form: Form; value: string }
export interface Two { a: string; rateA: Rate; b: string; rateB: Rate; delay: string; times: string }
export interface Stages { m0: string; first: Rate; t1: string; second: Rate; t2: string; end: string; total: string }
export interface Measured { t1: string; m1: string; t2: string; m2: string; target: string }
export interface Grown { question: string; steps: Step[]; verified: boolean; note?: string; sketch: Skeleton[]; seed: GraphSeed; found: Record<string, number> }

/** Large amounts don't need four digits after the point. */
const places = (v: number) => (Math.abs(v) >= 100 ? 2 : 4);
const N = (v: number, digits = places(v)) => decimal(v, digits).latex;
const about = (v: number, digits = places(v)) => `${decimal(v, digits).exact ? "=" : "\\approx "}${N(v, digits)}`;
/** In a sentence: "$16.03$ בערך" */
const roughly = (v: number, after = "", digits = 2) => `$${N(v, digits)}${after}$${decimal(v, digits).exact ? "" : " בערך"}`;
type Unit = { one: string; many: string };
/** The unit goes before "בערך". */
const time = (v: number, unit: Unit, digits = 2) => (near(v, 1) ? unit.one : `$${N(v, digits)}$ ${unit.many}${decimal(v, digits).exact ? "" : " בערך"}`);
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-7 * (1 + Math.abs(a) + Math.abs(b));
const positive = (v: number, name: string) => { if (!(v > 0)) throw new NoWay(`${name}: צריך להיות מספר חיובי`); return v; };

/** M₀·f^{…}: the factor for one unit, and how it's written with any exponent. */
interface Factor { q: number; power: (exponent: string) => string; ln: string; say: string; desmos: (x: string) => string }
export function factorOf(r: Rate, unit: Unit, what: string): Factor {
  const v = need(r.value, what);
  if (r.form === "half" || r.form === "double") {
    positive(v, what);
    const half = r.form === "half";
    const base = half ? "\\left(\\frac{1}{2}\\right)" : "2";
    return { q: (half ? 0.5 : 2) ** (1 / v), power: (x) => `${base}^{\\frac{${x.replace(/^\\left\((.*)\\right\)$/, "$1")}}{${N(v)}}}`, ln: `\\frac{\\ln ${half ? "\\frac{1}{2}" : "2"}}{${N(v)}}`, say: `${half ? "זמן מחצית החיים" : "זמן ההכפלה"} הוא $${N(v)}$ ${unit.many}`, desmos: (x) => `${half ? "0.5" : "2"}^{\\frac{${x}}{${desmosNumber(v)}}}` };
  }
  const q = r.form === "q" ? v : 1 + ((r.form === "up" ? 1 : -1) * v) / 100;
  if (!(q > 0)) throw new NoWay(`${what}: ירידה של 100% או יותר לא משאירה כלום`);
  const s = N(q);
  const base = /^[\d.]+$/.test(s) ? s : `\\left(${s}\\right)`;
  return { q, power: (x) => (x === "1" ? base : `${base}^{${x}}`), ln: `\\ln ${s}`, say: r.form === "q" ? `מקדם השינוי בכל ${unit.one} הוא $${s}$` : `${r.form === "up" ? "גדילה" : "ירידה"} של $${N(v)}\\%$ בכל ${unit.one}`, desmos: (x) => `${desmosNumber(q)}^{${x}}` };
}
const given = (r: Rate, f: Factor) => (r.form === "up" || r.form === "down" ? `q=1${r.form === "up" ? "+" : "-"}\\frac{${N(need(r.value, ""))}}{100}=${N(f.q)}` : null);
/** 1.05 → "גדילה של 5%" */
const percentOf = (q: number) => { const p = (q - 1) * 100; return Math.abs(p) < 1e-9 ? "אין שינוי" : `${p > 0 ? "גדילה" : "ירידה"} של ${roughly(Math.abs(p), "\\%")}`; };

/** When two quantities are equal, or one is k times the other. */
export function twoQuantities(ask: Two, unitId: UnitId): Grown {
  const unit = UNITS[unitId];
  const notes = new Notes();
  const a = positive(need(ask.a, "הכמות הראשונה"), "הכמות הראשונה");
  const b = positive(need(ask.b, "הכמות השנייה"), "הכמות השנייה");
  const [A, B] = [factorOf(ask.rateA, unit, "הקצב של הכמות הראשונה"), factorOf(ask.rateB, unit, "הקצב של הכמות השנייה")];
  const d = ask.delay.trim() ? need(ask.delay, "ההפרש בין ההתחלות") : 0;
  if (d < 0) throw new NoWay("ההפרש בין ההתחלות צריך להיות חיובי. אם השנייה התחילה קודם, מחליפים ביניהן");
  const k = ask.times.trim() ? positive(need(ask.times, "פי כמה"), "פי כמה") : 1;
  const one = near(k, 1);
  const shifted = d ? `\\left(t-${N(d)}\\right)` : "t";
  const inB = d ? `t-${N(d)}` : "t";
  for (const [r, f, name] of [[ask.rateA, A, "הראשונה"], [ask.rateB, B, "השנייה"]] as const) { const g = given(r, f); if (g) notes.aside(`מקדם השינוי של הכמות ${name}`, g); }
  notes.aside("כותבים נוסחה לכל כמות", `A(t)=${N(a)}\\cdot ${A.power("t")},\\qquad B(t)=${N(b)}\\cdot ${B.power(inB)}`);
  if (d) notes.tell(`הכמות השנייה התחילה ${time(d, unit, 4)} אחרי הראשונה, ולכן בזמן $t$ עברו עליה רק $t-${N(d)}$ ${unit.many}.`);
  const right = b * k;
  notes.aside(one ? "הכמויות שוות" : `הראשונה גדולה פי $${N(k)}$ מהשנייה`, `${N(a)}\\cdot ${A.power("t")}=${one ? "" : `${N(k)}\\cdot `}${N(b)}\\cdot ${B.power(inB)}`);
  const slope = Math.log(A.q) - Math.log(B.q);
  if (Math.abs(slope) < 1e-12) throw new NoWay(near(a, right * B.q ** -d) ? "שתי הכמויות משתנות באותו קצב ושוות תמיד" : "שתי הכמויות משתנות באותו קצב, ולכן היחס ביניהן קבוע ולא יהיה שוויון");
  const t = (Math.log(right / a) - d * Math.log(B.q)) / slope;
  const simple = !d && ![ask.rateA.form, ask.rateB.form].some((f) => f === "half" || f === "double");
  if (simple) {
    const base = `\\left(\\frac{${N(A.q)}}{${N(B.q)}}\\right)`;
    notes.aside(`מחלקים ב-$${N(a)}$ וב-$${B.power("t")}$. לשתי החזקות אותו מעריך, ולכן אפשר לחלק את הבסיסים`, `${base}^{t}=\\frac{${N(right)}}{${N(a)}}${/[.\\]/.test(N(right / a)) && !decimal(right / a).exact ? "" : `=${N(right / a)}`}`);
    notes.aside("מוציאים לוגריתם משני האגפים", `t\\cdot \\ln ${base}=\\ln ${N(right / a).startsWith("\\") || decimal(right / a).exact ? N(right / a) : `\\frac{${N(right)}}{${N(a)}}`}`);
    notes.aside("מחלקים", `t=\\frac{\\ln ${N(right / a)}}{\\ln ${base}}${about(t)}`);
  } else {
    notes.aside("מוציאים לוגריתם משני האגפים. מכפלה הופכת לסכום, והמעריך יורד", `\\ln ${N(a)}+t\\cdot ${A.ln}=\\ln ${N(right)}+${shifted}\\cdot ${B.ln}`);
    notes.aside("מעבירים את כל ה-$t$ לאגף אחד", `t\\left(${A.ln}-${B.ln.startsWith("-") ? `\\left(${B.ln}\\right)` : B.ln}\\right)=\\ln ${N(right)}-\\ln ${N(a)}${d ? `-${N(d)}\\cdot ${B.ln}` : ""}`);
    notes.aside("מחלקים", `t=\\frac{\\ln ${N(right)}-\\ln ${N(a)}${d ? `-${N(d)}\\cdot ${B.ln}` : ""}}{${A.ln}-${B.ln}}${about(t)}`);
  }
  const FA = (x: number) => a * A.q ** x;
  const FB = (x: number) => b * B.q ** (x - d);
  const fits = t >= d - 1e-9 && t >= -1e-9;
  if (!fits) notes.tell(t < 0 ? "הזמן שלילי: זה קרה **לפני** תחילת המדידה, ומכאן ואילך זה לא יקרה." : "הזמן קטן מהזמן שבו הכמות השנייה התחילה, ולכן אחרי שהתחילה זה לא יקרה.");
  else {
    notes.tell(`**תשובה.** ${one ? "הכמויות יהיו שוות" : `הראשונה תהיה גדולה פי $${N(k)}$ מהשנייה`} כעבור ${time(t, unit)}${d ? " מההתחלה של הראשונה" : ""}.`);
    notes.aside("הכמות באותו זמן", `A(t)=${N(a)}\\cdot ${A.power(N(t))}${about(FA(t))}`);
    if (one) notes.tell(`לפני כן ${slope > 0 ? "השנייה" : "הראשונה"} גדולה יותר, ואחרי כן ${slope > 0 ? "הראשונה" : "השנייה"}, כי מקדם השינוי שלה גדול יותר.`);
  }
  const from = fits ? 0 : Math.min(t, 0);
  const to = fits ? Math.max(t * 1.6, d + 1) : Math.max(d + Math.abs(t), 5);
  const shape: Sketch = {
    curves: [{ f: FA, color: COLORS.sets[0], name: "A", from, to }, { f: FB, color: COLORS.sets[1], name: "B", from: Math.max(from, d ? d : from), to }],
    points: [{ x: 0, y: a, color: COLORS.sets[0] }, { x: d, y: b, color: COLORS.sets[1] }, ...(fits ? (one ? [{ x: t, y: FA(t), label: spot(t, FA(t)) }] : [{ x: t, y: FA(t), color: COLORS.sets[0], label: spot(t, FA(t)) }, { x: t, y: FB(t), color: COLORS.sets[1], label: spot(t, FB(t)), below: true }]) : [])],
  };
  return {
    question: `כמות אחת היא בהתחלה $${N(a)}$ (${A.say}). ${d ? `כמות שנייה, $${N(b)}$, התחילה ${time(d, unit, 4)} אחריה` : `כמות שנייה היא בהתחלה $${N(b)}$`} (${B.say}).\nכעבור כמה זמן ${one ? "יהיו שתי הכמויות שוות" : `תהיה הכמות הראשונה גדולה פי $${N(k)}$ מהשנייה`}?`,
    steps: notes.steps, sketch: drawSketch({ ...shape, variable: "t", box: boxOf(shape, from, to) }), found: { t, amount: FA(t) },
    verified: near(FA(t), k * FB(t)),
    seed: seedOf([[`A\\left(x\\right)=${desmosNumber(a)}\\cdot ${A.desmos("x")}`, 0], [`B\\left(x\\right)=${desmosNumber(b)}\\cdot ${B.desmos(d ? `\\left(x-${desmosNumber(d)}\\right)` : "x")}${d ? `\\left\\{x\\ge ${desmosNumber(d)}\\right\\}` : ""}`, 1]], fits ? [[t, FA(t)]] : [], boxOf(shape, from, to)),
  };
}

/** M = M₀·q₁^{t₁}·q₂^{t₂}. One of the six is empty; with a total time both times may be. */
export function changedRate(ask: Stages, unitId: UnitId): Grown {
  const unit = UNITS[unitId];
  const notes = new Notes();
  const opt = (raw: string, name: string) => (raw.trim() && raw.trim() !== "?" ? need(raw, name) : null);
  let m0 = opt(ask.m0, "הכמות בהתחלה");
  let end = opt(ask.end, "הכמות בסוף");
  let [t1, t2] = [opt(ask.t1, "הזמן בקצב הראשון"), opt(ask.t2, "הזמן בקצב השני")];
  const total = opt(ask.total, "הזמן הכולל");
  const [emptyA, emptyB] = [ask.first, ask.second].map((r) => !r.value.trim() || r.value.trim() === "?");
  const A = emptyA ? null : factorOf(ask.first, unit, "הקצב הראשון");
  const B = emptyB ? null : factorOf(ask.second, unit, "הקצב השני");
  if (m0 !== null) positive(m0, "הכמות בהתחלה");
  if (end !== null) positive(end, "הכמות בסוף");
  if ([t1, t2, total].some((t) => t !== null && t < 0)) throw new NoWay("הזמנים צריכים להיות חיוביים");
  if (total !== null) {
    if (t1 !== null && t2 === null) t2 = total - t1;
    else if (t2 !== null && t1 === null) t1 = total - t2;
    else if (t1 !== null && t2 !== null && !near(t1 + t2, total)) throw new NoWay("סכום שני הזמנים לא שווה לזמן הכולל. כדאי למחוק אחד מהם");
    if ((t1 ?? 0) < 0 || (t2 ?? 0) < 0) throw new NoWay("הזמן הכולל קצר מדי");
  }
  const split = total !== null && t1 === null && t2 === null;
  const missing = [m0, end, A, B, ...(split ? [null] : [t1, t2])].filter((x) => x === null).length;
  if (missing === 0) throw new NoWay("כל הנתונים מלאים. צריך להשאיר ריק את מה שמחפשים");
  if (missing > 1) throw new NoWay(`חסרים ${missing} נתונים, ואפשר למצוא רק אחד. משאירים ריק רק את מה שמחפשים`);
  const stage = (r: Rate, f: Factor | null) => (f ? f.say : `קצב לא ידוע${r.form === "half" ? " (מחפשים זמן מחצית חיים)" : ""}`);
  for (const [r, f, name] of [[ask.first, A, "הראשון"], [ask.second, B, "השני"]] as const) { const g = f && given(r, f); if (g) notes.aside(`מקדם השינוי בקצב ${name}`, g); }
  const P = (f: Factor | null, name: string, t: string) => (f ? f.power(t) : `${name}^{${t}}`);
  const [e1, e2] = split ? ["t", `${N(total!)}-t`] : [t1 === null ? "t_1" : N(t1), t2 === null ? "t_2" : N(t2)];
  notes.aside("הכמות שבסוף השלב הראשון היא הכמות שבהתחלת השלב השני, ולכן כופלים בשני המקדמים", `M=M_0\\cdot ${P(A, "q_1", e1)}\\cdot ${P(B, "q_2", e2)}`);
  notes.aside("מציבים את הנתונים", `${end === null ? "M" : N(end)}=${m0 === null ? "M_0" : N(m0)}\\cdot ${P(A, "q_1", e1)}\\cdot ${P(B, "q_2", e2)}`);
  const found: Record<string, number> = {};
  let [qa, qb] = [A?.q ?? NaN, B?.q ?? NaN];
  if (end === null) {
    const middle = m0! * qa ** t1!;
    end = middle * qb ** t2!;
    notes.aside("הכמות בסוף השלב הראשון", `${N(m0!)}\\cdot ${A!.power(N(t1!))}${about(middle)}`);
    notes.aside("והכמות בסוף", `M=${N(m0!)}\\cdot ${A!.power(N(t1!))}\\cdot ${B!.power(N(t2!))}${about(end)}`);
    found.end = end;
  } else if (m0 === null) {
    m0 = end / (qa ** t1! * qb ** t2!);
    notes.aside("מחלקים בשני המקדמים", `M_0=\\frac{${N(end)}}{${A!.power(N(t1!))}\\cdot ${B!.power(N(t2!))}}${about(m0)}`);
    found.m0 = m0;
  } else if (split || t1 === null || t2 === null) {
    const ratio = end / m0;
    if (split) {
      if (near(qa, qb)) throw new NoWay("שני הקצבים שווים, ולכן אי אפשר לדעת מתי הקצב השתנה");
      const t = (Math.log(ratio) - total! * Math.log(qb)) / (Math.log(qa) - Math.log(qb));
      notes.aside(`נסמן ב-$t$ את הזמן בקצב הראשון, ואז בקצב השני עברו $${N(total!)}-t$ ${unit.many}. מחלקים ב-$${N(m0)}$ ומוציאים לוגריתם`, `t\\cdot ${A!.ln}+\\left(${N(total!)}-t\\right)\\cdot ${B!.ln}=\\ln ${N(ratio)}`);
      notes.aside("מכנסים את $t$ ומחלקים", `t=\\frac{\\ln ${N(ratio)}-${N(total!)}\\cdot ${B!.ln}}{${A!.ln}-${B!.ln}}${about(t)}`);
      if (t < -1e-9 || t > total! + 1e-9) throw new NoWay(`הזמן שיוצא (${Number(t.toFixed(3))}) לא נמצא בין 0 לזמן הכולל, ולכן הנתונים לא אפשריים`);
      [t1, t2] = [t, total! - t];
    } else {
      const first = t1 === null;
      const [f, g, known] = first ? [A!, B!, t2!] : [B!, A!, t1!];
      const rest = ratio / g.q ** known;
      notes.aside("מחלקים בכל מה שידוע", `${f.power(first ? "t_1" : "t_2")}=\\frac{${N(end)}}{${N(m0)}\\cdot ${g.power(N(known))}}${about(rest)}`);
      if (near(f.q, 1)) throw new NoWay("בשלב הזה הכמות לא משתנה, ולכן אי אפשר למצוא את הזמן");
      const t = Math.log(rest) / Math.log(f.q);
      notes.aside("מוציאים לוגריתם ומחלקים", `${first ? "t_1" : "t_2"}=\\frac{\\ln ${N(rest)}}{${f.ln}}${about(t)}`);
      if (t < -1e-9) throw new NoWay(`הזמן יוצא שלילי (${Number(t.toFixed(3))}): לפי הנתונים האלה הכמות הזו לא מתקבלת בשלב הזה`);
      if (first) t1 = t; else t2 = t;
    }
    found.t1 = t1!;
    found.t2 = t2!;
  } else {
    const first = !A;
    const [g, known, own] = first ? [B!, t2, t1] : [A!, t1, t2];
    if (!own) throw new NoWay("הזמן של השלב הזה הוא 0, ולכן אי אפשר למצוא את הקצב שלו");
    const rest = end / m0 / g.q ** known;
    const q = rest ** (1 / own);
    const name = first ? "q_1" : "q_2";
    notes.aside("מחלקים בכל מה שידוע", `${name}^{${N(own)}}=\\frac{${N(end)}}{${N(m0)}\\cdot ${g.power(N(known))}}${about(rest)}`);
    notes.aside(`מוציאים שורש מסדר $${N(own)}$`, `${name}=${near(own, 2) ? `\\sqrt{${N(rest)}}` : `\\sqrt[${N(own)}]{${N(rest)}}`}${about(q)}`);
    notes.tell(`**תשובה.** ${percentOf(q)} בכל ${unit.one}.`);
    life(notes, q, unit);
    if (first) qa = q; else qb = q;
    found.q = q;
  }
  const [M0, M, T1, T2] = [m0!, end!, t1!, t2!];
  const all = T1 + T2;
  const mean = all > 0 ? (M / M0) ** (1 / all) : 1;
  notes.tell(`בסך הכול הכמות ${near(M, M0) ? "לא השתנתה" : `${M > M0 ? "גדלה" : "קטנה"} ב-${roughly(Math.abs(M / M0 - 1) * 100, "\\%")}, תוך ${time(all, unit)}`}. זה כמו קצב קבוע אחד: ${percentOf(mean)} בכל ${unit.one} (ולא הממוצע של האחוזים).`);
  const G = (x: number) => (x <= T1 ? M0 * qa ** x : M0 * qa ** T1 * qb ** (x - T1));
  const shape: Sketch = {
    curves: [{ f: G, color: COLORS.sets[0], from: 0, to: T1 }, { f: G, color: COLORS.sets[1], from: T1, to: all }],
    points: [{ x: 0, y: M0, label: spot(0, M0) }, { x: T1, y: G(T1), label: spot(T1, G(T1)) }, { x: all, y: M, label: spot(all, M) }],
  };
  const box = boxOf(shape, 0, all);
  const asked = found.end !== undefined ? "מה תהיה הכמות בסוף?" : found.m0 !== undefined ? "מה הייתה הכמות בהתחלה?" : found.q !== undefined ? `באיזה אחוז השתנתה הכמות בכל ${unit.one} בשלב ה${!A ? "ראשון" : "שני"}?` : split ? "כעבור כמה זמן השתנה הקצב?" : `כמה זמן נמשך השלב ה${found.t1 !== undefined && ask.t1.trim() === "" ? "ראשון" : "שני"}?`;
  const long = (t: string, v: number | null) => (t.trim() && t.trim() !== "?" ? ` במשך ${time(v!, unit, 4)}` : "");
  return {
    question: `${ask.m0.trim() && found.m0 === undefined ? `כמות התחלתית היא $${N(M0)}$. ` : ""}בשלב הראשון: ${stage(ask.first, A)}${long(ask.t1, T1)}. אחר כך הקצב השתנה, ובשלב השני: ${stage(ask.second, B)}${long(ask.t2, T2)}.${total !== null ? ` כל התהליך נמשך ${time(total, unit, 4)}.` : ""}${found.end === undefined ? ` הכמות בסוף היא $${N(M)}$.` : ""}\n${asked}`,
    steps: notes.steps, found, sketch: drawSketch({ ...shape, variable: "t", box }), verified: near(M0 * qa ** T1 * qb ** T2, M),
    seed: seedOf([[`y=${desmosNumber(M0)}\\cdot ${desmosNumber(qa)}^{x}\\left\\{0\\le x\\le ${desmosNumber(T1)}\\right\\}`, 0], [`y=${desmosNumber(G(T1))}\\cdot ${desmosNumber(qb)}^{x-${desmosNumber(T1)}}\\left\\{${desmosNumber(T1)}\\le x\\le ${desmosNumber(all)}\\right\\}`, 1]], [[T1, G(T1)], [all, M]], box),
  };
}

/** The rate and the first amount from two measurements, and when another amount is reached. */
export function measured(ask: Measured, unitId: UnitId): Grown {
  const unit = UNITS[unitId];
  const notes = new Notes();
  const [t1, t2] = [need(ask.t1, "הזמן של המדידה הראשונה"), need(ask.t2, "הזמן של המדידה השנייה")];
  const [m1, m2] = [positive(need(ask.m1, "הכמות במדידה הראשונה"), "הכמות במדידה הראשונה"), positive(need(ask.m2, "הכמות במדידה השנייה"), "הכמות במדידה השנייה")];
  if (t2 <= t1) throw new NoWay("המדידה השנייה צריכה להיות אחרי הראשונה");
  const gap = t2 - t1;
  notes.aside("כל מדידה נותנת משוואה", `M_0\\cdot q^{${N(t1)}}=${N(m1)},\\qquad M_0\\cdot q^{${N(t2)}}=${N(m2)}`);
  const q = (m2 / m1) ** (1 / gap);
  notes.aside("מחלקים את המשוואה השנייה בראשונה: $M_0$ מצטמצם, והמעריכים נחסרים", `\\frac{M_0\\cdot q^{${N(t2)}}}{M_0\\cdot q^{${N(t1)}}}=q^{${N(gap)}}=\\frac{${N(m2)}}{${N(m1)}}${decimal(m2 / m1).exact ? `=${N(m2 / m1)}` : ""}`);
  if (!near(gap, 1)) notes.aside(`מוציאים שורש מסדר $${N(gap)}$`, `q=${near(gap, 2) ? "\\sqrt" : `\\sqrt[${N(gap)}]`}{${decimal(m2 / m1).exact ? N(m2 / m1) : `\\frac{${N(m2)}}{${N(m1)}}`}}${about(q)}`);
  notes.tell(`**הקצב.** ${percentOf(q)} בכל ${unit.one}.`);
  const m0 = m1 / q ** t1;
  if (t1) notes.aside("מציבים את $q$ באחת המשוואות כדי למצוא את הכמות בהתחלה", `M_0=\\frac{${N(m1)}}{q^{${N(t1)}}}${about(m0)}`);
  notes.aside("הנוסחה", `M(t)=${N(m0)}\\cdot ${N(q)}^{t}`);
  if (!decimal(q, 4).exact) notes.tell("ממשיכים לחשב עם הערך המלא של $q$ ולא עם העיגול.");
  life(notes, q, unit);
  const found: Record<string, number> = { q, m0 };
  if (ask.target.trim()) {
    const m = positive(need(ask.target, "הכמות המבוקשת"), "הכמות המבוקשת");
    if (near(q, 1)) throw new NoWay("הכמות לא משתנה, ולכן לא תגיע לערך אחר");
    const t = Math.log(m / m0) / Math.log(q);
    notes.aside(`מתי הכמות היא $${N(m)}$?`, `${N(m0)}\\cdot q^{t}=${N(m)}\\ \\Rightarrow\\ t=\\frac{\\ln \\frac{${N(m)}}{${N(m0)}}}{\\ln q}${about(t)}`);
    if (t < 0) notes.tell("הזמן שלילי: זה היה לפני תחילת המדידה.");
    found.t = t;
  }
  const G = (x: number) => m0 * q ** x;
  const [from, to] = [Math.min(0, t1, found.t ?? 0), Math.max(t2, found.t ?? 0) + gap * 0.4];
  const shape: Sketch = { curves: [{ f: G, color: COLORS.sets[0], from, to }], points: [...(t1 ? [{ x: 0, y: m0 }] : []), { x: t1, y: m1, label: spot(t1, m1) }, { x: t2, y: m2, label: spot(t2, m2) }, ...(found.t !== undefined ? [{ x: found.t, y: G(found.t), label: spot(found.t, G(found.t)), color: COLORS.sets[1] }] : [])] };
  const box = boxOf(shape, from, to);
  return {
    question: `כמות משתנה בקצב קבוע באחוזים. ${t1 ? `כעבור ${time(t1, unit, 4)}` : "בהתחלה"} היא הייתה $${N(m1)}$, וכעבור ${time(t2, unit, 4)} היא הייתה $${N(m2)}$.\n1. מצא באיזה אחוז היא משתנה בכל ${unit.one}.${t1 ? "\n2. מה הייתה הכמות בהתחלה?" : ""}${ask.target.trim() ? `\n${t1 ? 3 : 2}. מתי הכמות היא $${N(need(ask.target, ""))}$?` : ""}`,
    steps: notes.steps, found, sketch: drawSketch({ ...shape, variable: "t", box }),
    verified: near(G(t1), m1) && near(G(t2), m2) && (found.t === undefined || near(G(found.t), need(ask.target, ""))),
    seed: seedOf([[`y=${desmosNumber(m0)}\\cdot ${desmosNumber(q)}^{x}`, 0]], [[t1, m1], [t2, m2]], box),
  };
}

function life(notes: Notes, q: number, unit: { many: string }) {
  if (near(q, 1)) return;
  const half = q < 1;
  const t = Math.log(half ? 0.5 : 2) / Math.log(q);
  notes.aside(half ? "זמן מחצית החיים" : "זמן ההכפלה", `q^{T}=${half ? "\\frac{1}{2}" : "2"}\\ \\Rightarrow\\ T=\\frac{\\ln ${half ? "\\frac{1}{2}" : "2"}}{\\ln q}${about(t)}\\ \\text{${unit.many}}`);
}
const spot = (x: number, y: number) => { const s = (v: number) => String(Number(v.toFixed(2))).replace("-", "−"); return `(${s(x)}, ${s(y)})`; };
function boxOf(s: Sketch, from: number, to: number): NonNullable<Sketch["box"]> {
  const b = windowOf(s, [from, to]);
  const wide = Math.max(to - from, 1);
  return { ...b, left: from - wide * 0.08, right: to + wide * 0.12, bottom: Math.min(b.bottom, -b.top * 0.08) };
}
const seedOf = (curves: [string, number][], points: [number, number][], bounds: NonNullable<Sketch["box"]>): GraphSeed => ({
  expressions: [...curves.map(([latex, i]) => ({ latex, color: i ? "#c74440" : "#2d70b3" })), ...points.map(([x, y]) => ({ latex: `\\left(${desmosNumber(x)},${desmosNumber(y)}\\right)`, color: "#000000" }))],
  bounds,
});
