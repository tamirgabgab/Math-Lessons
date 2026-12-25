import type { Answer } from "../draw/answers";
import { COLORS, type Skeleton } from "../probability/shapes";
import { checkShare, enough } from "./intervals";
import { lawPicture } from "./lawPicture";
import { chiSquare, Z, type Law } from "./laws";
import { meanModel, type Means } from "./means";
import { bracket, lookup, tableFigure } from "./tables";
import { eq, num, par, probability } from "./write";

export type Side = "two" | "right" | "left";
export interface TestReport { law: Law; statistic: number; critical: number[]; p: number; reject: boolean; answers: Answer[]; picture: Skeleton[] }

const short = (v: number) => String(Number(v.toFixed(4)));

export function checkAlpha(alpha: number) {
  if (!(alpha > 0 && alpha <= 0.5)) throw new Error("רמת המובהקות α צריכה להיות בין 0 ל-0.5. למשל 0.05");
}

export function pValue(law: Law, s: number, side: Side): number {
  const upper = law.symmetric ? law.cdf(-s) : 1 - law.cdf(s);
  return side === "two" ? Math.min(1, 2 * Math.min(upper, 1 - upper)) : side === "right" ? upper : 1 - upper;
}

interface Plan {
  question: string;
  hypotheses: string;
  /** The alternative as it is said in the conclusion. */
  claim: string;
  which: Answer;
  before?: Answer[];
  /** The statistic: formula = numbers. */
  formula: string;
  law: Law;
  statistic: number;
  side: Side;
  alpha: number;
  after?: Answer[];
}

/** The five steps that every test shares. */
function report({ question, hypotheses, claim, which, before = [], formula, law, statistic: s, side, alpha, after = [] }: Plan): TestReport {
  checkAlpha(alpha);
  if (!Number.isFinite(s)) throw new Error("אי אפשר לחשב את הסטטיסטי מהנתונים האלה");
  const q = side === "two" ? 1 - alpha / 2 : 1 - alpha;
  const c = law.quantile(q);
  const critical = side === "two" ? [-c, c] : side === "right" ? [c] : [-c];
  const reject = side === "two" ? Math.abs(s) > c : side === "right" ? s > c : s < -c;
  const p = pValue(law, s, side);
  const L = law.letter;
  const region = side === "two" ? `|${L}|>${num(c)}` : side === "right" ? `${L}>${num(c)}` : `${L}<${num(-c)}`;
  const tail = side === "two" ? `2P\\left(${L}\\ge ${num(Math.abs(s))}\\right)` : side === "right" ? `P\\left(${L}\\ge ${num(s)}\\right)` : `P\\left(${L}\\le ${num(s)}\\right)`;
  const table = bracket(law, side === "left" ? Math.max(0, -s) : side === "right" && law.symmetric ? Math.max(0, s) : s, side === "two");
  const areas: [number, number][] = side === "two" ? [[-Infinity, -c], [c, Infinity]] : side === "right" ? [[c, Infinity]] : [[-Infinity, -c]];
  return {
    law, statistic: s, critical, p, reject,
    picture: lawPicture(law, areas, [...critical.map((at) => ({ at })), { at: s, color: COLORS.sets[0], tall: true, label: num(s) }]),
    answers: [
      { id: "hypotheses", title: "1. ההשערות", question, answer: `$$${hypotheses}$$\nרמת המובהקות: $\\alpha=${short(alpha)}$` },
      { ...which, id: "which", title: "2. איזה מבחן, ולמה" },
      ...before,
      { id: "statistic", title: "3. הסטטיסטי", answer: `$$${formula}${eq(s)}$$\nאם $H_0$ נכונה, הוא מתפלג $${law.name}$.` },
      { id: "region", title: "4. אזור הדחייה", answer: `${side === "two" ? "המבחן דו-צדדי, ולכן מחלקים את $\\alpha$ לשני הזנבות." : law.symmetric ? `המבחן חד-צדדי, ולכן כל $\\alpha$ בזנב ${side === "right" ? "הימני" : "השמאלי"}.` : "רק ערכים **גדולים** מעידים נגד $H_0$, ולכן כל $\\alpha$ בזנב הימני."}\n$$${law.at(short(q))}\\approx ${num(c)}$$\nדוחים את $H_0$ אם $${region}$.\n**מהטבלה:** ${lookup(law, q).text}`, figure: tableFigure(law, q) },
      { id: "p", title: "5. ה-p-value", answer: `ההסתברות לקבל תוצאה קיצונית לפחות כמו שלנו, **אם $H_0$ נכונה**:\n$$p=${tail}${probability(p)}$$${table ? `\nמטבלה מודפסת אפשר רק לתחום אותו: $${table}$` : ""}` },
      { id: "conclusion", title: "6. המסקנה", question, answer: `${reject ? `הסטטיסטי $${num(s)}$ **בתוך** אזור הדחייה, וגם $p<\\alpha$. שתי הדרכים נותנות אותה מסקנה: **דוחים את $H_0$**.\nברמת מובהקות $${short(alpha)}$ הנתונים תומכים בכך ש${claim}.` : `הסטטיסטי $${num(s)}$ **לא** באזור הדחייה, וגם $p\\ge\\alpha$. שתי הדרכים נותנות אותה מסקנה: **לא דוחים את $H_0$**.\nברמת מובהקות $${short(alpha)}$ אין די ראיות לכך ש${claim}. זה לא מוכיח ש-$H_0$ נכונה.`}` },
      ...after,
    ],
  };
}

const SIGN: Record<Side, string> = { two: "\\ne", right: ">", left: "<" };
const hypotheses = (symbol: string, value: string, side: Side) => `H_0:\\ ${symbol}=${value}\\qquad H_1:\\ ${symbol}${SIGN[side]}${value}`;

/** `truth`: a value of μ for which the power is wanted (one sample, known σ). */
export function meanTest(m: Means, mu0: number, side: Side, alpha: number, truth: number | null = null): TestReport {
  checkAlpha(alpha);
  const model = meanModel(m);
  if (!(model.se > 0)) throw new Error("סטיית התקן צריכה להיות חיובית");
  const s = (model.estimate - mu0) / model.se;
  const L = model.law.letter;
  const zero = m.kind !== "one" && mu0 === 0;
  const claim = `$${model.symbol}${SIGN[side]}${num(mu0)}$`;
  return report({
    question: `בדוק ברמת מובהקות $\\alpha=${short(alpha)}$ את ההשערה $H_0:\\ ${model.symbol}=${num(mu0)}$ מול $H_1:\\ ${model.symbol}${SIGN[side]}${num(mu0)}$.`,
    hypotheses: hypotheses(model.symbol, num(mu0), side),
    claim: `-${claim}`,
    which: { id: "which", title: "", answer: `${model.why}\n**הנחות:** ${model.assumptions}` },
    before: model.before,
    formula: `${L}=\\frac{${model.tex}${zero ? "" : `-${m.kind === "one" ? "\\mu_0" : "\\Delta_0"}`}}{${model.seTex}}=\\frac{${model.numbers}${zero ? "" : mu0 < 0 ? `-${par(mu0)}` : `-${num(mu0)}`}}{${model.seNumbers}}`,
    law: model.law, statistic: s, side, alpha,
    after: [
      ...(side === "two" ? [duality(model.symbol, model.estimate, model.se * model.law.quantile(1 - alpha / 2), mu0, alpha)] : []),
      ...(truth !== null && m.kind === "one" && m.sigma !== undefined ? powerAnswers(mu0, truth, model.se, side, alpha) : []),
    ],
  });
}

const duality = (symbol: string, estimate: number, margin: number, value: number, alpha: number): Answer => {
  const inside = Math.abs(estimate - value) <= margin;
  return { id: "duality", title: "אותה מסקנה מרווח סמך", answer: `רווח סמך ברמה $${Number(((1 - alpha) * 100).toFixed(4))}\\%$: $${num(estimate - margin)}\\le ${symbol}\\le ${num(estimate + margin)}$.\nהערך $${num(value)}$ ${inside ? "נמצא בתוכו, ולכן לא דוחים" : "לא נמצא בו, ולכן דוחים"} את $H_0$. במבחן דו-צדדי זה תמיד מתאים.` };
};

/** The limits of the sample mean at which H₀ is rejected, and the chance to be there when the mean is `truth`. */
export function power(mu0: number, truth: number, se: number, side: Side, alpha: number): { limits: number[]; beta: number } {
  const c = Z.quantile(side === "two" ? 1 - alpha / 2 : 1 - alpha) * se;
  const limits = side === "two" ? [mu0 - c, mu0 + c] : side === "right" ? [mu0 + c] : [mu0 - c];
  const at = (x: number) => Z.cdf((x - truth) / se);
  return { limits, beta: side === "two" ? at(limits[1]) - at(limits[0]) : side === "right" ? at(limits[0]) : 1 - at(limits[0]) };
}

function powerAnswers(mu0: number, truth: number, se: number, side: Side, alpha: number): Answer[] {
  const { limits, beta } = power(mu0, truth, se, side, alpha);
  const keep = side === "two" ? `${num(limits[0])}\\le\\overline X\\le ${num(limits[1])}` : `\\overline X${side === "right" ? "\\le" : "\\ge"}${num(limits[0])}`;
  const z = (x: number) => `\\Phi\\left(${num((x - truth) / se)}\\right)`;
  const wrong = truth === mu0 || (side === "right" && truth < mu0) || (side === "left" && truth > mu0);
  return [
    { id: "limits", title: "גבולות אי-הדחייה במונחי הממוצע", answer: `מתרגמים את הערך הקריטי חזרה ל-$\\overline X$: $\\mu_0\\pm z\\cdot\\frac{\\sigma}{\\sqrt n}$. לא דוחים כאשר\n$$${keep}$$` },
    { id: "beta", title: "טעות מסוג שני ועוצמה", question: `מה עוצמת המבחן אם התוחלת האמיתית היא $\\mu=${num(truth)}$?`, answer: `מחשבים את ההסתברות לא לדחות כשבאמת $\\mu=${num(truth)}$:\n$$\\beta=P\\left(${keep}\\mid\\mu=${num(truth)}\\right)=${side === "two" ? `${z(limits[1])}-${z(limits[0])}` : side === "right" ? z(limits[0]) : `1-${z(limits[0])}`}${probability(beta)}$$\nהעוצמה: $1-\\beta${probability(1 - beta)}$${wrong ? "\n**שים לב:** הערך הזה לא שייך ל-$H_1$, ולכן לא מדברים כאן על עוצמה." : ""}`, ...(wrong ? { verified: false } : {}) },
  ];
}

export function proportionTest(k: number, n: number, p0: number, side: Side, alpha: number): TestReport {
  checkShare(k, n);
  if (!(p0 > 0 && p0 < 1)) throw new Error("הפרופורציה בהשערת האפס צריכה להיות בין 0 ל-1");
  const share = k / n;
  const ok = enough(n, p0);
  return report({
    question: `במדגם של $${n}$ נמצאו $${k}$ הצלחות. בדוק ברמת מובהקות $\\alpha=${short(alpha)}$ את ההשערה $H_0:\\ p=${num(p0)}$ מול $H_1:\\ p${SIGN[side]}${num(p0)}$.`,
    hypotheses: hypotheses("p", num(p0), side),
    claim: `-$p${SIGN[side]}${num(p0)}$`,
    which: { id: "which", title: "", answer: `מבחן $Z$ לפרופורציה, לפי הקירוב הנורמלי.\n**בודקים:** $np_0${eq(n * p0)}$ ו-$n(1-p_0)${eq(n * (1 - p0))}$. ${ok ? "שניהם לפחות $5$." : "אחד מהם קטן מ-$5$, ולכן **הקירוב לא טוב כאן**. עדיף לחשב ישירות בהתפלגות הבינומית."}`, ...(ok ? {} : { verified: false }) },
    before: [{ id: "share", title: "הפרופורציה במדגם", answer: `$$\\hat p=\\frac{${k}}{${n}}${eq(share)}$$\n**שים לב:** במבחן מציבים בשורש את $p_0$, כי מחשבים תחת $H_0$. ברווח סמך מציבים את $\\hat p$.` }],
    formula: `Z=\\frac{\\hat p-p_0}{\\sqrt{\\frac{p_0(1-p_0)}{n}}}=\\frac{${num(share)}-${num(p0)}}{\\sqrt{\\frac{${num(p0)}\\cdot ${num(1 - p0)}}{${n}}}}`,
    law: Z, statistic: (share - p0) / Math.sqrt((p0 * (1 - p0)) / n), side, alpha,
  });
}

export function proportionsTest([k1, n1]: [number, number], [k2, n2]: [number, number], side: Side, alpha: number): TestReport {
  checkShare(k1, n1);
  checkShare(k2, n2);
  const [a, b, p] = [k1 / n1, k2 / n2, (k1 + k2) / (n1 + n2)];
  if (p === 0 || p === 1) throw new Error("אין הבדל בין המדגמים: בשניהם כולם הצליחו או כולם נכשלו");
  const ok = enough(n1, p) && enough(n2, p);
  return report({
    question: `במדגם הראשון $${k1}$ הצלחות מתוך $${n1}$, ובשני $${k2}$ מתוך $${n2}$. בדוק ברמת מובהקות $\\alpha=${short(alpha)}$ אם $p_1${SIGN[side]}p_2$.`,
    hypotheses: `H_0:\\ p_1=p_2\\qquad H_1:\\ p_1${SIGN[side]}p_2`,
    claim: `-$p_1${SIGN[side]}p_2$`,
    which: { id: "which", title: "", answer: `מבחן $Z$ להפרש של שתי פרופורציות, במדגמים בלתי תלויים. ${ok ? "בכל מדגם צפויות לפחות $5$ הצלחות ו-$5$ כישלונות, ולכן הקירוב הנורמלי מתאים." : "באחד המדגמים צפויות פחות מ-$5$ הצלחות או כישלונות, ולכן **הקירוב לא טוב כאן**."}`, ...(ok ? {} : { verified: false }) },
    before: [{ id: "pooled", title: "הפרופורציה המשותפת", answer: `$\\hat p_1${eq(a)}$ ו-$\\hat p_2${eq(b)}$. תחת $H_0$ יש $p$ אחד לשני המדגמים, ולכן מאחדים אותם:\n$$\\hat p=\\frac{${k1}+${k2}}{${n1}+${n2}}${eq(p)}$$` }],
    formula: `Z=\\frac{\\hat p_1-\\hat p_2}{\\sqrt{\\hat p(1-\\hat p)\\left(\\frac{1}{n_1}+\\frac{1}{n_2}\\right)}}=\\frac{${num(a)}-${num(b)}}{\\sqrt{${num(p)}\\cdot ${num(1 - p)}\\left(\\frac{1}{${n1}}+\\frac{1}{${n2}}\\right)}}`,
    law: Z, statistic: (a - b) / Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2)), side, alpha,
  });
}

// ---------- χ² ----------

const small = (expected: number[]) => expected.filter((e) => e < 5).length;
const rule = (expected: number[]) => (small(expected) ? `ב-${small(expected)} תאים השכיחות הצפויה קטנה מ-$5$. **הקירוב לא טוב כאן**, וכדאי לאחד קטגוריות.` : "כל השכיחויות הצפויות הן לפחות $5$, ולכן הקירוב לחי-בריבוע מתאים.");
const counts = (xs: number[]) => {
  if (xs.some((x) => !Number.isInteger(x) || x < 0)) throw new Error("השכיחויות הנצפות הן ספירות, ולכן צריכות להיות מספרים שלמים ולא שליליים");
};
/** Σ (O−E)²/E, with every term, or the first ones and the last. */
function terms(observed: number[], expected: number[]): string {
  const each = observed.map((o, i) => `\\frac{(${o}-${num(expected[i])})^2}{${num(expected[i])}}`);
  return each.length <= 4 ? each.join("+") : `${each.slice(0, 2).join("+")}+\\dots+${each[each.length - 1]}`;
}

/** `ratios`: the expected proportions in any scale (1:1:2 or 0.25, 0.25, 0.5). `estimated`: parameters estimated from the data. */
export function fitTest(observed: number[], ratios: number[], estimated: number, alpha: number): TestReport {
  counts(observed);
  const k = observed.length;
  if (k < 2) throw new Error("צריך לפחות שתי קטגוריות");
  if (ratios.length !== k) throw new Error(`יש ${k} שכיחויות נצפות ו-${ratios.length} הסתברויות. צריך אותו מספר`);
  if (ratios.some((x) => !(x > 0))) throw new Error("ההסתברויות תחת H0 צריכות להיות חיוביות");
  if (!Number.isInteger(estimated) || estimated < 0 || k - 1 - estimated < 1) throw new Error("מספר הפרמטרים שנאמדו גדול מדי: לא נשארו דרגות חופש");
  const n = observed.reduce((s, x) => s + x, 0);
  const whole = ratios.reduce((s, x) => s + x, 0);
  const expected = ratios.map((x) => (n * x) / whole);
  const df = k - 1 - estimated;
  const row = (name: string, xs: number[]) => `${name}&${xs.map(num).join("&")}`;
  return report({
    question: `השכיחויות שנצפו: $${observed.join(",\\ ")}$. בדוק ברמת מובהקות $\\alpha=${short(alpha)}$ אם הן מתאימות להסתברויות $${ratios.map((x) => num(x / whole)).join(",\\ ")}$.`,
    hypotheses: `H_0:\\ p_i=p_i^{(0)}\\ \\ \\forall i\\qquad H_1:\\ \\exists i:\\ p_i\\ne p_i^{(0)}`,
    claim: "ההתפלגות שונה מזו של $H_0$",
    which: { id: "which", title: "", answer: `מבחן חי-בריבוע לטיב התאמה. דרגות החופש: מספר הקטגוריות פחות $1$${estimated ? `, ופחות $${estimated}$ פרמטרים שנאמדו מהנתונים` : ""}: $${k}-1${estimated ? `-${estimated}` : ""}=${df}$.\n${rule(expected)}`, ...(small(expected) ? { verified: false } : {}) },
    before: [{ id: "expected", title: "השכיחויות הצפויות", answer: `$n=${n}$, ולכן $E_i=n\\cdot p_i^{(0)}$:\n$$\\begin{array}{c|${"c".repeat(k)}}${row("O_i", observed)}\\\\\\hline ${row("E_i", expected)}\\end{array}$$` }],
    formula: `\\chi^2=\\sum\\frac{(O_i-E_i)^2}{E_i}=${terms(observed, expected)}`,
    law: chiSquare(df), statistic: observed.reduce((s, o, i) => s + (o - expected[i]) ** 2 / expected[i], 0), side: "right", alpha,
  });
}

export function independenceTest(table: number[][], alpha: number): TestReport {
  const [r, c] = [table.length, table[0]?.length ?? 0];
  if (r < 2 || c < 2) throw new Error("צריך טבלה עם לפחות שתי שורות ושתי עמודות");
  if (table.some((row) => row.length !== c)) throw new Error("בכל השורות צריך להיות אותו מספר ערכים");
  counts(table.flat());
  const rows = table.map((row) => row.reduce((s, x) => s + x, 0));
  const columns = table[0].map((_, j) => table.reduce((s, row) => s + row[j], 0));
  const n = rows.reduce((s, x) => s + x, 0);
  if ([...rows, ...columns].includes(0)) throw new Error("יש שורה או עמודה שכולה אפסים. צריך להוריד אותה");
  const expected = rows.map((x) => columns.map((y) => (x * y) / n));
  const df = (r - 1) * (c - 1);
  const grid = (cells: string[][], bottom?: string) => `\\begin{array}{${"c".repeat(c)}${bottom ? "|c" : ""}}${cells.map((x) => x.join("&")).join("\\\\")}${bottom ? `\\\\\\hline ${bottom}` : ""}\\end{array}`;
  return report({
    question: `נתונה טבלת השכיחויות\n$$${grid(table.map((x) => x.map(String)))}$$\nבדוק ברמת מובהקות $\\alpha=${short(alpha)}$ אם שני המשתנים תלויים.`,
    hypotheses: "H_0:\\ p_{ij}=p_{i\\cdot}\\,p_{\\cdot j}\\ \\ \\forall i,j\\qquad H_1:\\ \\exists i,j:\\ p_{ij}\\ne p_{i\\cdot}\\,p_{\\cdot j}",
    claim: "יש תלות בין שני המשתנים",
    which: { id: "which", title: "", answer: `$H_0$ אומרת ששני המשתנים **בלתי תלויים**. מבחן חי-בריבוע לאי-תלות, עם $(r-1)(c-1)=${r - 1}\\cdot ${c - 1}=${df}$ דרגות חופש.\n${rule(expected.flat())}`, ...(small(expected.flat()) ? { verified: false } : {}) },
    before: [
      { id: "totals", title: "סכומי השורות והעמודות", answer: `$$${grid(table.map((x, i) => [...x.map(String), String(rows[i])]), [...columns, n].join("&"))}$$` },
      { id: "expected", title: "השכיחויות הצפויות", answer: `סכום השורה כפול סכום העמודה, חלקי הסך הכול: $E_{11}=\\frac{${rows[0]}\\cdot ${columns[0]}}{${n}}${eq(expected[0][0])}$.\n$$E=\\left(${grid(expected.map((x) => x.map(num)))}\\right)$$` },
    ],
    formula: `\\chi^2=\\sum\\frac{(O_{ij}-E_{ij})^2}{E_{ij}}=${terms(table.flat(), expected.flat())}`,
    law: chiSquare(df), statistic: table.flat().reduce((s, o, i) => s + (o - expected.flat()[i]) ** 2 / expected.flat()[i], 0), side: "right", alpha,
  });
}
