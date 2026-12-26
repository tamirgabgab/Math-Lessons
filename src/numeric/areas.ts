import { integrate } from "../analysis/integrate";
import { quad } from "../analysis/quadrature";
import { nice } from "../draw/nice";
import { evaluate } from "../investigate/expr";
import { isSumTex, type Notes, NoWay, type Solved } from "../steps/common";
import { bounded, cell, derived, equal, Lines, paren, plain, range, small, table, type Fn, type Given } from "./common";

const r = String.raw;
export type Rule = "left" | "right" | "mid" | "trapezoid" | "simpson";
export const RULES: Record<Rule, string> = { left: "מלבנים, קצה שמאלי", right: "מלבנים, קצה ימני", mid: "מלבנים, אמצע", trapezoid: "טרפזים", simpson: "סימפסון" };
export interface AreaTask { g: Given; a: number; b: number; n: number; eps: number }
export interface Answer extends Solved { question: string; value: number }

/** The points of a rule and how many times each value is taken. The sum is multiplied by `front`·h. */
export function pointsOf(rule: Rule, a: number, b: number, n: number): { xs: number[]; weights: number[]; front: number } {
  const h = (b - a) / n;
  const at = (i: number) => a + i * h;
  const list = <T>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));
  if (rule === "left") return { xs: list(n, at), weights: list(n, () => 1), front: 1 };
  if (rule === "right") return { xs: list(n, (i) => at(i + 1)), weights: list(n, () => 1), front: 1 };
  if (rule === "mid") return { xs: list(n, (i) => at(i + 0.5)), weights: list(n, () => 1), front: 1 };
  const ends = (i: number) => i === 0 || i === n;
  if (rule === "trapezoid") return { xs: list(n + 1, at), weights: list(n + 1, (i) => (ends(i) ? 1 : 2)), front: 1 / 2 };
  return { xs: list(n + 1, at), weights: list(n + 1, (i) => (ends(i) ? 1 : i % 2 ? 4 : 2)), front: 1 / 3 };
}
export function ruleSum(f: Fn, rule: Rule, a: number, b: number, n: number): number {
  const { xs, weights, front } = pointsOf(rule, a, b, n);
  return front * ((b - a) / n) * xs.reduce((s, x, i) => s + weights[i] * f(x), 0);
}
/** |error| ≤ M·(b − a)^p / (q·nᵏ), where M bounds the derivative of this order. */
export const BOUNDS: Record<Rule, { order: number; p: number; q: number; k: number }> = {
  left: { order: 1, p: 2, q: 2, k: 1 }, right: { order: 1, p: 2, q: 2, k: 1 }, mid: { order: 2, p: 3, q: 24, k: 2 },
  trapezoid: { order: 2, p: 3, q: 12, k: 2 }, simpson: { order: 4, p: 5, q: 180, k: 4 },
};
const FORMULA: Record<Rule, string> = {
  left: r`\int_a^b f(x)\,dx\approx h\left[f(x_0)+f(x_1)+\dots+f(x_{n-1})\right]`,
  right: r`\int_a^b f(x)\,dx\approx h\left[f(x_1)+f(x_2)+\dots+f(x_n)\right]`,
  mid: r`\int_a^b f(x)\,dx\approx h\left[f(m_1)+f(m_2)+\dots+f(m_n)\right],\qquad m_i=\frac{x_{i-1}+x_i}{2}`,
  trapezoid: r`\int_a^b f(x)\,dx\approx\frac{h}{2}\left[f(x_0)+2f(x_1)+\dots+2f(x_{n-1})+f(x_n)\right]`,
  simpson: r`\int_a^b f(x)\,dx\approx\frac{h}{3}\left[f(x_0)+4f(x_1)+2f(x_2)+4f(x_3)+\dots+4f(x_{n-1})+f(x_n)\right]`,
};
const primes = (k: number) => (k < 4 ? "'".repeat(k) : `^{(${k})}`);

function check({ g, a, b, n, eps }: AreaTask, rule?: Rule) {
  if (!(a < b)) throw new NoWay("צריך a < b");
  if (!Number.isInteger(n) || n < 1 || n > 200) throw new NoWay("מספר החלקים n צריך להיות שלם, עד 200");
  if (rule === "simpson" && n % 2) throw new NoWay("בשיטת סימפסון מספר החלקים n חייב להיות זוגי, כי כל פרבולה עוברת על שני חלקים");
  if (!(eps > 0 && eps < 1)) throw new NoWay("הדיוק צריך להיות מספר חיובי קטן, למשל 0.001");
  for (let i = 0; i <= 200; i++) if (!Number.isFinite(g.f(a + ((b - a) * i) / 200))) throw new NoWay("הפונקציה לא מוגדרת בכל הקטע");
}
/** The value of the integral: exact when it has an antiderivative, and always a number. */
function exact(g: Given, a: number, b: number): { value: number; tex: string } {
  const value = quad(g.f, a, b);
  let F: ReturnType<typeof integrate> = null;
  try { F = integrate(g.e, g.v); } catch { /* only the number is written */ }
  const same = F && Math.abs(evaluate(F.F, { [g.v]: b }) - evaluate(F.F, { [g.v]: a }) - value) < 1e-8 * (1 + Math.abs(value));
  const s = nice(value);
  return { value, tex: same && s.exact ? `=${s.latex}${/^-?\d+$/.test(s.latex) ? "" : `\\approx ${plain(value, 8)}`}` : `\\approx ${plain(value, 8)}` };
}
const integralTex = ({ g, a, b }: AreaTask) => { const t = g.tex; return `\\int_{${nice(a).latex}}^{${nice(b).latex}}${isSumTex(t) || t.startsWith("-") ? `\\left(${t}\\right)` : t}\\,d${g.v}`; };

/** M for a rule, and what it gives: the bound for this n and the n for an accuracy. */
export function boundOf(t: AreaTask, rule: Rule): { M: number; d: Given; bound: number; need: number } | null {
  const { order, p, q, k } = BOUNDS[rule];
  let d: Given;
  try { d = derived(t.g, order); } catch { return null; }
  const { max } = range(d.f, t.a, t.b);
  if (!Number.isFinite(max) || max > 1e8) return null;
  const M = max < 1e-12 ? 0 : bounded(max, true).value;
  const front = (M * (t.b - t.a) ** p) / q;
  let need = Math.max(1, Math.ceil((front / t.eps) ** (1 / k) - 1e-9));
  if (rule === "simpson" && need % 2) need++;
  return { M, d, bound: front / t.n ** k, need: rule === "simpson" ? Math.max(2, need) : need };
}
function writeBound(n: Notes, t: AreaTask, rule: Rule): number | null {
  const { order, p, q, k } = BOUNDS[rule];
  const name = `f${primes(order)}`;
  n.aside(`חסם השגיאה, כאשר $M$ הוא הערך הגדול ביותר של $\\left|${name}\\right|$ בקטע`, r`\left|\text{השגיאה}\right|\le\frac{M\left(b-a\right)^{${p}}}{${q}\,n${k > 1 ? `^{${k}}` : ""}}`);
  const all = boundOf(t, rule);
  if (!all) { n.tell(`בקטע הזה $${name}$ לא חסומה, ולכן החסם לא נותן מספר.`); return null; }
  if (all.d.tex.length < 90) n.say("הנגזרת שבחסם", `${name}(${t.g.v})=${all.d.tex}`);
  const M = plain(all.M, 8);
  if (all.M === 0) { n.tell(`$${name}=0$ בכל הקטע, ולכן אין שגיאה: השיטה מדויקת לפונקציה הזאת.`); return 0; }
  const { max } = range(all.d.f, t.a, t.b);
  const top = bounded(max, true);
  const wide = nice(t.b - t.a).latex.replace(/^(.*(?:frac|pi|sqrt).*)$/, "\\left($1\\right)");
  n.aside(`בקטע הזה $\\left|${name}\\right|\\le ${top.tex}$`, r`\left|\text{השגיאה}\right|\le\frac{${top.exact ? top.tex : M}\cdot ${wide}^{${p}}}{${q}\cdot ${t.n}${k > 1 ? `^{${k}}` : ""}}\approx ${small(all.bound)}`);
  n.aside(`כמה חלקים מספיקים לדיוק של $${small(t.eps)}$`, r`\frac{${top.exact ? top.tex : M}\cdot ${wide}^{${p}}}{${q}\,n${k > 1 ? `^{${k}}` : ""}}\le ${small(t.eps)}\ \Longrightarrow\ n\ge ${all.need}${rule === "simpson" ? r`\quad(\text{זוגי})` : ""}`);
  return all.bound;
}
export function area(t: AreaTask, rule: Rule): Answer {
  check(t, rule);
  const { g, a, b, n: parts } = t;
  const n = new Lines();
  const h = (b - a) / parts;
  const { xs, weights } = pointsOf(rule, a, b, parts);
  const d = 6;
  n.say("רוחב של כל חלק", `h=\\frac{b-a}{n}=\\frac{${nice(b).latex}-${paren(nice(a).latex)}}{${parts}}=${nice(h).exact ? nice(h).latex : `${plain(h, d)}`}`);
  n.aside(rule === "simpson" ? "על כל שני חלקים מעבירים פרבולה דרך שלוש הנקודות" : rule === "trapezoid" ? "בכל חלק מחליפים את הגרף במיתר, ומקבלים טרפז" : `בכל חלק מלבן, שגובהו הוא ערך הפונקציה ב${rule === "left" ? "קצה השמאלי" : rule === "right" ? "קצה הימני" : "אמצע"}`, FORMULA[rule]);
  const weighted = weights.some((w) => w !== 1);
  const name = rule === "mid" ? "m_i" : "x_i";
  const from = rule === "right" || rule === "mid" ? 1 : 0;
  n.aside("ערכי הפונקציה", table(["i", name, `f(${name})`, ...(weighted ? [r`\text{מקדם}`] : [])], xs.map((x, i) => [String(i + from), plain(x, d), cell(g.f(x), d), ...(weighted ? [String(weights[i])] : [])]), 14));
  const value = ruleSum(g.f, rule, a, b, parts);
  const outside = rule === "simpson" ? `\\frac{${plain(h, d)}}{3}` : rule === "trapezoid" ? `\\frac{${plain(h, d)}}{2}` : plain(h, d);
  const terms = xs.map((x, i) => `${weights[i] === 1 ? "" : `${weights[i]}\\cdot `}${weights[i] === 1 && i === 0 ? plain(g.f(x), 4) : paren(plain(g.f(x), 4))}`);
  const inside = terms.length > 7 ? [...terms.slice(0, 4), "\\dots", ...terms.slice(-2)] : terms;
  n.say("מציבים", `${integralTex(t)}\\approx ${outside}\\left[${inside.join("+")}\\right]${equal(value, d)}`);
  const true_ = exact(g, a, b);
  const bound = writeBound(n, t, rule);
  n.aside("להשוואה, הערך של האינטגרל והשגיאה בפועל", `${integralTex(t)}${true_.tex},\\qquad \\left|\\text{השגיאה}\\right|\\approx ${small(Math.abs(value - true_.value))}`);
  const verified = Number.isFinite(true_.value) && (bound === null || Math.abs(value - true_.value) <= bound * (1 + 1e-6) + 1e-9);
  return { question: `חשבו בקירוב את $${integralTex(t)}$ בשיטת ${rule === "simpson" ? "סימפסון" : rule === "trapezoid" ? "הטרפזים" : `המלבנים (${RULES[rule].split(", ")[1]})`} עם $n=${parts}$ חלקים, והעריכו את השגיאה.`, steps: n.steps, answer: `${integralTex(t)}\\approx ${plain(value, d)}`, verified, value };
}
export function compareAreas(t: AreaTask): Answer {
  check(t);
  const { g, a, b } = t;
  const n = new Lines();
  const true_ = exact(g, a, b);
  const start = t.n % 2 ? t.n + 1 : t.n;
  const sizes = [start, 2 * start, 4 * start, 8 * start];
  const rules: Rule[] = ["left", "mid", "trapezoid", "simpson"];
  const short: Record<Rule, string> = { left: "קצה שמאלי", right: "קצה ימני", mid: "אמצע", trapezoid: "טרפזים", simpson: "סימפסון" };
  n.say("הערך שאליו משווים", `${integralTex(t)}${true_.tex}`);
  if (t.n % 2) n.tell(`סימפסון דורשת מספר זוגי של חלקים, ולכן מתחילים מ-$n=${start}$.`);
  const names = rules.map((x) => `\\text{${short[x]}}`);
  n.aside("הקירוב בכל שיטה", table(["n", ...names], sizes.map((m) => [String(m), ...rules.map((x) => plain(ruleSum(g.f, x, a, b, m), 6))])));
  n.aside("השגיאה בכל שיטה", table(["n", ...names], sizes.map((m) => [String(m), ...rules.map((x) => { const e = Math.abs(ruleSum(g.f, x, a, b, m) - true_.value); return e < 1e-13 ? "0" : small(e); })])));
  n.aside(`כמה חלקים מספיקים לדיוק של $${small(t.eps)}$, לפי החסמים`, table(names, [rules.map((x) => { const q = boundOf(t, x); return q ? String(q.need) : "-"; })]));
  n.tell("המלבנים בקצה הם הגסים ביותר. האמצע והטרפזים טועים בכיוונים הפוכים, והאמצע מדויק בערך פי 2. סימפסון היא ממוצע משוקלל של שניהם, ולכן היא מדויקת הרבה יותר בפונקציה חלקה.");
  // Simpson with n parts is (2·midpoint + trapezoid)/3 with n/2 parts
  const mix = (2 * ruleSum(g.f, "mid", a, b, start) + ruleSum(g.f, "trapezoid", a, b, start)) / 3;
  return { question: `חשבו בקירוב את $${integralTex(t)}$ בכל השיטות, והשוו ביניהן.`, steps: n.steps, answer: `${integralTex(t)}\\approx ${plain(true_.value, 8)}`, verified: Number.isFinite(true_.value) && Math.abs(mix - ruleSum(g.f, "simpson", a, b, 2 * start)) < 1e-9 * (1 + Math.abs(mix)), value: true_.value };
}
