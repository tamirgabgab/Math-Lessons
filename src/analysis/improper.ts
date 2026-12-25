import type { Answer } from "../draw/answers";
import { evaluate, toNotebook as toLatex, type Expr } from "../investigate/expr";
import { growth, size } from "./asymptotic";
import { equalsTo, exact } from "./exact";
import { definedNear, suspects } from "./points";
import { quad } from "./quadrature";

export interface ImproperResult {
  verdict: "converges" | "absolute" | "conditional" | "diverges" | "unknown" | "proper";
  value: number | null;
  answers: Answer[];
}

interface Piece {
  /** What happens at this end, as a paragraph line. */
  text: string;
  verdict: "converges" | "conditional" | "diverges" | "unknown";
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const P = (p: number) => exact(p).latex;
const line = (n: number) => (Number.isFinite(n) ? exact(n).latex : `${n < 0 ? "-" : ""}\\infty`);

/** Convergence of the integral next to one end. null: the function is bounded there, nothing to check. */
function endPiece(e: Expr, v: string, at: number, side: 1 | -1): Piece | null {
  const infinite = !Number.isFinite(at);
  const g = growth(e, v, { at, side });
  const name = infinite ? `ב-$${line(at)}$` : `ליד $x=${line(at)}$ (${side > 0 ? "מימין" : "משמאל"})`;
  if (!g || !g.s.terms.length) return { text: `${name}: לא הוכרע.`, verdict: "unknown" };
  if (!infinite && (size(g) ?? 1) <= 0) return null;
  const top = g.s.terms[0];
  // near a finite point the variable t is 1/|x − p|
  const dist = infinite ? (at < 0 ? "|x|" : "x") : near(at, 0) ? (side > 0 ? "x" : "|x|") : side > 0 ? `(x${at < 0 ? "+" : "-"}${line(Math.abs(at))})` : `(${line(at)}-x)`;
  if (g.big.length) {
    const small = g.big[0].c < 0;
    return small
      ? { text: `${name}: הפונקציה דועכת מעריכית, מהר יותר מ-$\\frac{1}{x^2}$. **מתכנס** לפי מבחן ההשוואה.`, verdict: "converges" }
      : { text: `${name}: הפונקציה גדלה מעריכית. **מתבדר.**`, verdict: "diverges" };
  }
  const p = infinite ? -top.a : top.a;
  const logs = top.b !== 0 || top.d !== 0;
  const power = near(p, 0) ? "1" : p < 0 ? `${dist}^{${P(-p)}}` : near(p, 0.5) ? `\\frac{1}{\\sqrt{${dist.replace(/^\(|\)$/g, "")}}}` : near(p, 1) ? `\\frac{1}{${dist.replace(/^\(|\)$/g, "")}}` : `\\frac{1}{${dist}^{${P(p)}}}`;
  const edge = near(p, 1);
  const good = edge ? top.b < -1 - 1e-9 || (near(top.b, -1) && top.d < -1 - 1e-9) : infinite ? p > 1 : p < 1;
  const rule = edge && logs ? "המקרה הגבולי $p=1$ עם לוגריתם: מציבים $u=\\ln$ ובודקים את החזקה שלו" : infinite ? `$p=${P(p)}${good ? ">1" : "\\le 1"}$` : `$p=${P(p)}${good ? "<1" : "\\ge 1"}$`;
  const like = `מתנהגת כמו $${P(Math.abs(top.c)) === "1" ? "" : `${P(Math.abs(top.c))} \\cdot `}${power}$${logs ? " כפול חזקה של לוגריתם" : ""}`;
  if (g.osc) {
    if (good) return { text: `${name}: $|f(x)|$ חסומה על ידי פונקציה ש${like}, ${rule}. **מתכנס בהחלט.**`, verdict: "converges" };
    if (infinite && g.osc.linear && g.smooth && size(g) === -1) return { text: `${name}: הגורם המתנדנד הוא בעל קדומה חסומה, והגורם השני יורד ל-0. **מתכנס** לפי מבחן דיריכלה, אבל לא בהחלט.`, verdict: "conditional" };
    return { text: `${name}: יש תנודה שלא דועכת, לא הוכרע אוטומטית.`, verdict: "unknown" };
  }
  return { text: `${name}: ${like}, ${rule}. **${good ? "מתכנס" : "מתבדר"}** לפי מבחן ההשוואה הגבולי.`, verdict: good ? "converges" : "diverges" };
}

export function analyseIntegral(e: Expr, v: string, a: number, b: number): ImproperResult {
  if (!(a < b)) throw new Error("הגבול התחתון צריך להיות קטן מהעליון");
  const f = (x: number) => evaluate(e, { [v]: x });
  const inner = suspects(e, v, a, b).filter((x) => x > a && x < b);
  const problems: { at: number; pieces: Piece[] }[] = [];
  for (const at of [...new Set([a, ...inner, b])]) {
    const sides = ([-1, 1] as const).filter((s) => (at === a ? s === 1 : at === b ? s === -1 : true));
    for (const s of sides) if (Number.isFinite(at) && !definedNear(e, v, at, s)) throw new Error(`הפונקציה לא מוגדרת ליד $x=${line(at)}$ בתוך תחום האינטגרציה`.replace(/\$/g, ""));
    const pieces = sides.map((s) => endPiece(e, v, at, Number.isFinite(at) ? s : 1)).filter((p) => p !== null);
    if (pieces.length) problems.push({ at, pieces });
  }
  const integral = `\\int_{${line(a)}}^{${line(b)}}${toLatex(e)}\\,d${v}`;
  const answers: Answer[] = [];
  if (problems.length) {
    answers.push({
      id: "points",
      title: "נקודות הבעיה",
      question: `באילו נקודות האינטגרל $${integral}$ לא אמיתי?`,
      answer: problems.map(({ at }) => (Number.isFinite(at) ? `$x=${line(at)}$: הפונקציה לא חסומה` : `$${line(at)}$: הקטע לא חסום`)).join("\n"),
    });
    const cuts = splitPoints(a, b, problems.map((p) => p.at));
    if (cuts.length > 2) {
      const parts = cuts.slice(1).map((to, i) => `\\int_{${line(cuts[i])}}^{${line(to)}}`);
      answers.push({ id: "split", title: "הפיצול", answer: `$$\\int_{${line(a)}}^{${line(b)}}=${parts.join("+")}$$\nבכל חלק יש נקודת בעיה אחת בלבד. האינטגרל מתכנס רק אם **כל** החלקים מתכנסים.` });
    }
    answers.push({ id: "tests", title: "בדיקת כל נקודה", answer: problems.flatMap((p) => p.pieces.map((x) => x.text)).join("\n") });
  }
  const all = problems.flatMap((p) => p.pieces.map((x) => x.verdict));
  const verdict: ImproperResult["verdict"] = !all.length ? "proper" : all.includes("diverges") ? "diverges" : all.includes("unknown") ? "unknown" : all.includes("conditional") ? "conditional" : "converges";
  let value: number | null = null;
  if (verdict === "converges" || verdict === "proper") {
    const cuts = [a, ...inner, b];
    const total = cuts.slice(1).reduce((s, to, i) => s + quad(f, cuts[i], to), 0);
    value = Number.isFinite(total) ? total : null;
  }
  const words = { proper: "זה אינטגרל רגיל: הקטע סופי והפונקציה חסומה.", converges: "האינטגרל **מתכנס**.", absolute: "", conditional: "האינטגרל **מתכנס בתנאי**.", diverges: "האינטגרל **מתבדר**, כי לפחות אחד החלקים מתבדר.", unknown: "לא הוכרע, בדוק ידנית." };
  answers.push({ id: "verdict", title: "המסקנה", question: `האם האינטגרל $${integral}$ מתכנס?`, answer: `${words[verdict]}${value === null ? "" : `\n$${integral}${equalsTo(clean(value))}$`}`, verified: verdict === "unknown" ? false : undefined });
  return { verdict, value, answers };
}

/** One problem point per part: a cut at every inner problem, and one more between two neighbours. */
function splitPoints(a: number, b: number, problems: number[]): number[] {
  const cuts = [...new Set([a, ...problems, b])].sort((x, y) => x - y);
  return cuts.flatMap((x, i) => {
    const y = cuts[i + 1];
    if (y === undefined || !problems.includes(x) || !problems.includes(y)) return [x];
    const middle = x === -Infinity ? (y === Infinity ? 0 : y - 1) : y === Infinity ? x + 1 : (x + y) / 2;
    return [x, middle];
  });
}

/** Quadrature is good to about 1e-10, a little less than the number recogniser wants. */
export const clean = (v: number) => {
  const r = Number(v.toPrecision(11));
  return exact(r).exact ? r : v;
};
