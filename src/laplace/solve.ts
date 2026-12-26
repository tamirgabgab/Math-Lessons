import { constant, degree, fromPoly, hasVariable, polyAdd, polyMul, total, trim, type Poly } from "../analysis/poly";
import { rule } from "../fields/common";
import { bin, derive, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { tidy } from "../multi/common";
import { pieces } from "../ode/read";
import { readIn } from "../stats/read";
import { Notes, NoWay, wrapped } from "../steps/common";
import { factored, fractionOf, invertInto, inverts } from "./inverse";
import { readTime, type Answer } from "./transform";
import { lap, plus, readTerms, T, tex, timeExpr, transformOf, type Term } from "./terms";

/** What the transform is for: initial value problems, convolutions and integral equations. */

const PRIME = String.raw`(?:'|\\prime)`;
const D = String.raw`(?:d|\\mathrm\{d\}|\\differentialD)\s*`;
/** y''', y'', y' in the ways they are typed. */
const ORDERS = [3, 2, 1].map((n) => new RegExp(String.raw`y\s*(?:'{${n}}|\^\{?\s*(?:${PRIME}\s*){${n}}\}?${n === 3 ? String.raw`|\^\{\(3\)\}` : ""}${n === 2 ? String.raw`|\^\{?\\doubleprime\}?` : ""})(?:\s*(?:\\left)?\(\s*t\s*(?:\\right)?\))?|\\d?frac\{${D}${n > 1 ? String.raw`\^\{?${n}\}?\s*` : ""}y\}\{${D}t${n > 1 ? String.raw`\^\{?${n}\}?` : ""}\}`, "g"));
const HOLD = ["U", "P", "Q", "W"];
const CONDITION = new RegExp(String.raw`^\s*(?:\\[,;:! ]\s*)*y\s*((?:${PRIME})*|\^\{?\s*(?:${PRIME}\s*)+\}?|\^\{?\\doubleprime\}?)\s*(?:\\left)?\(\s*(-?[\d.]+)\s*(?:\\right)?\)\s*=(.*)$`, "s");

export interface Problem {
  /** The coefficients of y, y', y''… */
  a: number[];
  g: Expr;
  /** y(0), y'(0)… */
  start: number[];
}
export function readProblem(latex: string): Problem {
  if (!latex.trim()) throw new Error("חסרה משוואה");
  const start: number[] = [];
  const equations: string[] = [];
  for (const p of pieces(latex)) {
    const m = CONDITION.exec(p);
    if (!m) {
      equations.push(p);
      continue;
    }
    if (Number(m[2]) !== 0) throw new NoWay("בהתמרת לפלס תנאי ההתחלה הם ב-t=0");
    const order = /doubleprime/.test(m[1]) ? 2 : (m[1].match(/'|\\prime/g) ?? []).length;
    const v = evaluate(readIn(m[3], [], "none").e, {});
    if (!Number.isFinite(v)) throw new Error("בתנאי ההתחלה צריך מספר");
    start[order] = v;
  }
  if (equations.length !== 1) throw new Error("צריך משוואה אחת, ואחריה תנאי ההתחלה עם פסיקים: y''+y=t, y(0)=0, y'(0)=1");
  let s = equations[0];
  // an equation in x is the same one
  if (!/(?<![a-zA-Z\\])t(?![a-zA-Z])/.test(s)) s = s.replace(/(?<![a-zA-Z\\])x(?![a-zA-Z])/g, "t");
  if (/''''|\^\{\([4-9]\)\}/.test(s)) throw new NoWay("הכלי פותר עד סדר שלישי");
  ORDERS.forEach((r, i) => (s = s.replace(r, ` ${HOLD[3 - i]} `)));
  s = s.replace(/y(?:\s*(?:\\left)?\(\s*t\s*(?:\\right)?\))?/g, " U ");
  const sides = s.split("=");
  if (sides.length !== 2) throw new Error("צריך משוואה אחת עם סימן =");
  const [L, R] = sides.map((x) => {
    try {
      return readIn(x, ["t", ...HOLD], "none").e;
    } catch (e) {
      const why = e instanceof Error && /האות (\S+)/.exec(e.message);
      throw why ? new Error(`המשתנה הוא t והפונקציה היא y. במקום האות ${why[1]} צריך לכתוב מספר`) : e;
    }
  });
  const E = bin("-", L, R);
  const at = (t: number, values: readonly number[]) => evaluate(E, { t, ...Object.fromEntries(HOLD.map((h, i) => [h, values[i]])) });
  const [zero, unit] = [[0, 0, 0, 0], (i: number) => [0, 1, 2, 3].map((k) => Number(k === i))];
  const a = trim([0, 1, 2, 3].map((i) => at(1.3, unit(i)) - at(1.3, zero)));
  if (degree(a) < 1) throw new Error("זו לא משוואה דיפרנציאלית. כותבים למשל y''+y=t, y(0)=0, y'(0)=1");
  const g0 = tidy({ t: "neg", a: HOLD.reduce((e, h) => substitute(e, h, num(0)), E) });
  // linear, with constant coefficients
  for (const t of [0.6, 2.1]) for (const v of [[0.7, -1.2, 2.3, 0.4], [1.9, 0.8, -0.6, 1.5]]) {
    const line = v.reduce((sum, y, i) => sum + (a[i] ?? 0) * y, 0) - evaluate(g0, { t });
    if (Math.abs(at(t, v) - line) > 1e-7 * (1 + Math.abs(line))) throw new NoWay("הכלי פותר בלפלס משוואה לינארית עם מקדמים קבועים");
  }
  if (start.length > degree(a)) throw new Error(`במשוואה מסדר ${degree(a)} יש רק ${degree(a) === 1 ? "תנאי התחלה אחד" : `${degree(a)} תנאי התחלה`}`);
  for (let i = 0; i < degree(a); i++) if (start[i] === undefined) throw new Error(`חסר תנאי התחלה: y${"'".repeat(i)}(0). כותבים אותו אחרי פסיק`);
  return { a, g: g0, start };
}

const primes = (n: number) => `y${"'".repeat(n)}`;
/** c·name in a sum. */
const term = (c: number, name: string) => (c === 1 ? name : c === -1 ? `-${name}` : `${tex(constant(c))}${name}`);
export const problemTex = ({ a, g }: Problem) => `${plus(a.map((c, i) => (c ? term(c, primes(i)) : "")).reverse().filter(Boolean))}=${tex(g)}`;

export function solveProblem(latex: string): Answer & { y: Expr } {
  const p = readProblem(latex);
  const { a, g, start } = p;
  const n = degree(a);
  const notes = new Notes();
  const equation = problemTex(p);
  // sⁿY − sⁿ⁻¹y(0) − …
  const before = (k: number): Poly => trim(Array.from({ length: Math.max(1, k) }, (_, i) => (i < k ? start[k - 1 - i] : 0)));
  const one = (k: number) => {
    const free = before(k);
    const Y = k === 0 ? "Y" : k === 1 ? "sY" : `s^{${k}}Y`;
    return degree(free) < 0 ? Y : `${Y}${tex(fromPoly(free.map((c) => -c), "s")).replace(/^(?!-)/, "+")}`;
  };
  for (let k = 1; k <= n; k++) if (a[k]) {
    const general = `${k === 1 ? "s" : `s^{${k}}`}Y${Array.from({ length: k }, (_, i) => `-${k - 1 - i === 0 ? "" : k - 1 - i === 1 ? "s" : `s^{${k - 1 - i}}`}${primes(i)}(0)`).join("")}`;
    notes.aside(k === 1 || !a.slice(1, k).some(Boolean) ? "מתמירים כל נגזרת, ומציבים את תנאי ההתחלה. מסמנים $Y=\\mathcal{L}\\{y\\}$" : "ובאותה דרך", `${lap(primes(k))}=${general}=${one(k)}`);
  }
  const { terms: right, rewritten } = readTerms(g);
  if (rewritten) notes.aside("כותבים את אגף ימין כסכום, בעזרת זהויות", `${tex(g)}=${tex(rewritten)}`);
  const G = total(right.map(transformOf));
  if (right.length) notes.aside("ההתמרה של אגף ימין, מהטבלה", `${lap(tex(g))}=${tex(G)}`);
  const bracket = (c: number, k: number) => (c === 1 && k === n ? one(k) : k && degree(before(k)) >= 0 ? `${c === 1 ? "" : c === -1 ? "-" : tex(constant(c))}\\left(${one(k)}\\right)` : term(c, one(k)));
  notes.say("המשוואה אחרי ההתמרה", `${plus(a.map((c, k) => (c ? bracket(c, k) : "")).reverse().filter(Boolean))}=${tex(G)}`);
  const free = a.reduce<Poly>((s, c, k) => (k && c ? polyAdd(s, before(k), c) : s), [0]);
  const char = fromPoly(a, "s");
  const Yside = degree(a) === 1 && !a[0] ? `${tex(char)}\\,Y` : `\\left(${tex(char)}\\right)Y`;
  const rest = [...(right.length ? [tex(G)] : []), ...(degree(free) >= 0 ? [tex(fromPoly(free, "s"))] : [])];
  notes.say("מכנסים את $Y$, ומעבירים את כל השאר לאגף ימין", `${Yside}=${rest.length ? plus(rest) : "0"}`);
  const f = right.length ? fractionOf(right) : { N: [0] as Poly, D: [1] as Poly };
  const [N, Den] = [polyAdd(f.N, polyMul(free, f.D)), polyMul(f.D, a)];
  let shown = "";
  if (degree(N) >= 0) {
    const lead = Den[Den.length - 1];
    shown = tex(factored(N.map((c) => c / lead), Den.map((c) => c / lead)));
    notes.say("מבודדים את $Y$ וכותבים כשבר אחד", `Y(s)=${shown}`);
  }
  const terms = invertInto(N, Den, notes, "Y(s)", "y(t)", shown);
  const y = timeExpr(terms);
  return { question: `פתרו בעזרת התמרת לפלס: $${equation}$, כאשר $${start.map((v, i) => `${primes(i)}(0)=${tex(constant(v))}`).join(",\\ ")}$.`, steps: notes.steps, verified: solves(p, y), y };
}
/** y in the equation and in the conditions, by numbers. */
function solves({ a, g, start }: Problem, y: Expr): boolean {
  const ds = [y];
  while (ds.length < a.length) ds.push(derive(ds[ds.length - 1], "t"));
  const near = (p: number, q: number, size = 0) => Math.abs(p - q) < 1e-6 * (1 + Math.abs(p) + size);
  return start.every((v, i) => near(evaluate(ds[i], { t: 0 }), v)) && [0.2, 0.9, 1.7, 2.8].every((t) => {
    const values = a.map((c, i) => c * evaluate(ds[i], { t }));
    return near(values.reduce((s, v) => s + v, 0), evaluate(g, { t }), values.reduce((s, v) => s + Math.abs(v), 0));
  });
}

// ---------- convolution ----------

const TAU = variable("τ");
const greek = (s: string) => s.replace(/τ/g, "\\tau ");
/** e at another time. */
const inBrackets = (e: Expr, to: Expr) => greek(wrapped(substitute(e, "t", to)));
const LAG = bin("-", T, TAU);

export function convolution(f0: string, g0: string): Answer & { h: Expr } {
  const [f, g] = [readTime(f0), readTime(g0)];
  const [a, b] = [readTerms(f).terms, readTerms(g).terms];
  if (!a.length || !b.length) throw new Error("הקונבולוציה עם אפס היא אפס");
  const notes = new Notes();
  notes.say("ההגדרה", `(f*g)(t)=\\int_0^t f(\\tau)g(t-\\tau)\\,d\\tau=\\int_0^t ${inBrackets(f, TAU)}\\cdot ${inBrackets(g, LAG)}\\,d\\tau`);
  notes.aside("משפט הקונבולוציה: ההתמרה של קונבולוציה היא מכפלה", `${lap("f*g")}=F(s)\\cdot G(s)`);
  const [F, G] = [a, b].map((x) => total(x.map(transformOf)));
  notes.aside("ההתמרות, מהטבלה", `F(s)=${tex(F)},\\qquad G(s)=${tex(G)}`);
  const [p, q] = [fractionOf(a), fractionOf(b)];
  const [N, Den] = [polyMul(p.N, q.N), polyMul(p.D, q.D)];
  const shown = tex(factored(N, Den));
  notes.say("כופלים", `F(s)G(s)=${shown}`);
  const terms = invertInto(N, Den, notes, "F(s)G(s)", "(f*g)(t)", shown);
  const h = timeExpr(terms);
  const verified = inverts(N, Den, terms) && [0.7, 1.9, 3.1].every((t) => {
    const direct = rule((u) => evaluate(f, { t: u }) * evaluate(g, { t: t - u }), 0, t, 6);
    return Math.abs(direct - evaluate(h, { t })) < 1e-7 * (1 + Math.abs(direct));
  });
  return { question: `חשבו את הקונבולוציה $f*g$, כאשר $f(t)=${tex(f)}$ ו-$g(t)=${tex(g)}$.`, steps: notes.steps, verified, h };
}

// ---------- integral equations ----------

/** y(t) = g(t) + ∫₀ᵗ k(t − τ) y(τ) dτ */
export function integralEquation(g0: string, k0: string): Answer & { y: Expr } {
  const [g, k] = [readTime(g0), readTime(k0)];
  const [a, b] = [readTerms(g).terms, readTerms(k).terms];
  if (!a.length) throw new Error("כש-g היא אפס הפתרון היחיד הוא y=0");
  if (!b.length) throw new Error("הגרעין k הוא אפס, ולכן y=g ואין מה לפתור");
  const notes = new Notes();
  const minus = b.length === 1 && b[0].c < 0;
  const seen: Term[] = minus ? b.map((t) => ({ ...t, c: -t.c })) : b;
  const kernel = minus ? timeExpr(seen) : k;
  const unit = tex(kernel) === "1";
  const equation = `y(t)=${tex(g)}${minus ? "-" : "+"}\\int_0^t ${unit ? "" : inBrackets(kernel, LAG)}\\,y(\\tau)\\,d\\tau`;
  notes.say("האינטגרל הוא קונבולוציה", `y=${tex(g)}${minus ? "-" : "+"}${wrapped(kernel)}*y`);
  const [G, K] = [total(a.map(transformOf)), total(seen.map(transformOf))];
  notes.aside("ההתמרות, מהטבלה", `${lap(tex(g))}=${tex(G)},\\qquad ${lap(tex(kernel))}=${tex(K)}`);
  notes.say("מתמירים. קונבולוציה הופכת למכפלה", `Y=${tex(G)}${minus ? "-" : "+"}${wrapped(K)}\\cdot Y`);
  const [p, q] = [fractionOf(a), fractionOf(b)];
  // Y(1 − K) = G
  const left = polyAdd(q.D, q.N, -1);
  if (degree(left) < 1 && !hasVariable(fromPoly(left, "s"))) throw new NoWay("למשוואה הזאת אין פתרון שהכלי יודע לכתוב");
  notes.say("מכנסים את $Y$", `Y\\left(1${minus ? "+" : "-"}${wrapped(K)}\\right)=${tex(G)}`);
  const [N, Den] = [polyMul(p.N, q.D), polyMul(p.D, left)];
  const lead = Den[Den.length - 1];
  const shown = tex(factored(N.map((c) => c / lead), Den.map((c) => c / lead)));
  notes.say("מבודדים את $Y$ וכותבים כשבר אחד", `Y(s)=${shown}`);
  const terms = invertInto(N, Den, notes, "Y(s)", "y(t)", shown);
  const y = timeExpr(terms);
  const verified = [0.4, 1.3, 2.4].every((t) => {
    const [l, r] = [evaluate(y, { t }), evaluate(g, { t }) + rule((u) => evaluate(k, { t: t - u }) * evaluate(y, { t: u }), 0, t, 6)];
    return Math.abs(l - r) < 1e-7 * (1 + Math.abs(l) + Math.abs(r));
  });
  return { question: `פתרו את המשוואה האינטגרלית $${equation}$.`, steps: notes.steps, verified, y };
}
