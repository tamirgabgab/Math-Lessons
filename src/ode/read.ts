import { bin, derive, evaluate, isConstant, num, substitute, type Env, type Expr } from "../investigate/expr";
import { readIn } from "../stats/read";
import { NoWay } from "../steps/common";
import { neat, shortest } from "./forms";

/** Reads a differential equation for y(x), with its conditions, from the LaTeX of one formula. */

export interface Condition {
  /** 0: a value of y. 1: a value of y'. */
  order: 0 | 1;
  at: Expr;
  value: Expr;
}
export interface First {
  order: 1;
  /** y' = f(x, y) */
  f: Expr;
  /** M dx + N dy = 0, as it was given. */
  M: Expr;
  N: Expr;
  /** Was it written with dx and dy? */
  form: "prime" | "differential";
  /** The equation as it was typed. */
  source: string;
  conditions: Condition[];
}
export interface Second {
  order: 2;
  /** a y'' + b y' + c y = g(x) */
  a: Expr;
  b: Expr;
  c: Expr;
  g: Expr;
  source: string;
  conditions: Condition[];
}
export type Ode = First | Second;

const D = String.raw`(?:d|\\mathrm\{d\}|\\differentialD)\s*`;
const SECOND = new RegExp(String.raw`\\d?frac\{${D}\^\{?2\}?\s*y\}\{${D}x\^\{?2\}?\}|\\ddot\{?\s*y\}?|y\s*(?:''|\^\{\s*(?:\\prime\s*\\prime|'')\s*\}|\^\{?\\doubleprime\}?)`, "g");
const FIRST = new RegExp(String.raw`\\d?frac\{${D}y\}\{${D}x\}|${D}y\s*/\s*${D}x|\\dot\{?\s*y\}?|y\s*(?:'|\^\{\s*(?:\\prime|')\s*\}|\^\\prime)`, "g");
const [DX, DY] = [new RegExp(String.raw`(?<![a-zA-Z\\])${D}x(?![a-zA-Z])`, "g"), new RegExp(String.raw`(?<![a-zA-Z\\])${D}y(?![a-zA-Z])`, "g")];

/** Does the formula hold a derivative of y, or dx and dy? */
export const looksLikeOde = (latex: string) => latex.includes("=") && (matches(latex, SECOND) || matches(latex, FIRST) || (matches(latex, DX) && matches(latex, DY) && !latex.includes("\\int")));
const matches = (s: string, r: RegExp) => s.search(r) >= 0;

/** The parts between commas and line ends that aren't inside brackets. */
export function pieces(latex: string): string[] {
  const s = latex.replace(/\\(begin|end)\{(cases|aligned|array|gathered)\}(\{[^}]*\})?/g, "").replace(/\\q?quad|\\[,;:! ](?=\s)|&/g, " ").replace(/\\\\(\[[^\]]*\])?|\\newline/g, "\n");
  const out = [""];
  let depth = 0;
  for (const [i, c] of [...s].entries()) {
    if ("({[".includes(c)) depth++;
    if (")}]".includes(c)) depth--;
    if (depth <= 0 && (c === "\n" || ((c === "," || c === ";") && s[i - 1] !== "\\"))) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((p) => p.trim()).filter((p) => p.replace(/\\[,;:! ]/g, "").trim());
}
const CONDITION = /^\s*(?:\\[,;:! ]\s*)*y\s*('|\^\{\s*(?:\\prime|')\s*\}|\^\\prime)?\s*(?:\\left)?\(([^=x]*?)(?:\\right)?\)\s*=(.*)$/s;

const number = (latex: string) => {
  const { e } = readIn(latex, [], "none");
  if (!Number.isFinite(evaluate(e, {}))) throw new Error("בתנאי ההתחלה צריך מספר");
  return e;
};
const SPOTS: Env[] = [[0.7, 1.3, 0.4, 1.9], [1.6, 0.45, -1.2, 0.8], [2.4, 2.2, 1.7, -0.6], [0.35, 0.8, 2.6, 1.1], [1.15, 1.75, -0.35, -2.3]].map(([x, y, P, Q]) => ({ x, y, P, Q, A: P, B: Q }));
const agree = (e: Expr, g: Expr) => {
  const pairs = SPOTS.map((s) => [evaluate(e, s), evaluate(g, s)]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  return pairs.length > 1 && pairs.every(([a, b]) => Math.abs(a - b) < 1e-7 * (1 + Math.abs(a)));
};
const put = (e: Expr, values: Record<string, number>) => Object.entries(values).reduce((x, [k, v]) => substitute(x, k, num(v)), e);
/** The coefficient of a letter that appears only in the first degree. */
const slope = (e: Expr, name: string, others: Record<string, number>) => shortest(neat(put(derive(e, name), { ...others, [name]: 1 })), neat(bin("-", put(e, { ...others, [name]: 1 }), put(e, { ...others, [name]: 0 }))));

/** The equation, and the conditions as they were typed. In its two sides y'' is Q and y' is P. */
export function splitOde(latex: string) {
  if (!latex.trim()) throw new Error("חסרה משוואה");
  const conditions: { order: 0 | 1; at: string; value: string }[] = [];
  const equations: string[] = [];
  for (const p of pieces(latex)) {
    const m = CONDITION.exec(p);
    if (m) conditions.push({ order: m[1] ? 1 : 0, at: m[2], value: m[3] });
    else equations.push(p);
  }
  if (equations.length !== 1) throw new Error(equations.length ? "צריך משוואה אחת. תנאי התחלה נכתבים אחרי פסיק: y(0)=1" : "חסרה משוואה");
  // y(x) is y
  const source = equations[0];
  const s = source.replace(/y\s*(?:\\left)?\(\s*x\s*(?:\\right)?\)/g, "y").replace(/('+|\\prime\}?)\s*(?:\\left)?\(\s*x\s*(?:\\right)?\)/g, "$1");
  if (/'''|\^\{\(\d\)\}/.test(s)) throw new Error("הכלי פותר מסדר ראשון ושני בלבד");
  if (!looksLikeOde(s)) throw new Error("זו לא משוואה דיפרנציאלית. כותבים למשל y'=xy, או y''-3y'+2y=e^x");
  const sides = s.replace(SECOND, " Q ").replace(FIRST, " P ").split("=");
  if (sides.length !== 2) throw new Error("צריך משוואה אחת עם סימן =");
  return { source, sides, conditions };
}

export function readOde(latex: string): Ode {
  const { source, sides, conditions: typed } = splitOde(latex);
  const conditions = typed.map((c): Condition => ({ order: c.order, at: number(c.at), value: number(c.value) }));
  const differential = !/ [PQ] /.test(sides.join("="));
  const side = (t: string) => {
    try {
      return readIn(t, ["x", "y", "P", "Q", "A", "B"], "none").e;
    } catch (e) {
      const why = e instanceof Error && /האות (\S+)/.exec(e.message);
      throw why ? new Error(`המשתנה הוא x והפונקציה היא y. במקום האות ${why[1]} צריך לכתוב מספר`) : e;
    }
  };
  const [L, R] = sides.map((t) => side(differential ? t.replace(DX, " A ").replace(DY, " B ") : t));
  const E = bin("-", L, R);
  if (!isConstant(E, "Q")) return { ...second(E, conditions), source };
  if (conditions.some((c) => c.order === 1)) throw new Error("במשוואה מסדר ראשון יש תנאי אחד, על y");
  if (conditions.length > 1) throw new Error("במשוואה מסדר ראשון יש תנאי אחד בלבד");
  const [M, N] = differential ? [slope(E, "A", { B: 0 }), slope(E, "B", { A: 0 })] : [neat(put(E, { P: 0 })), slope(E, "P", {})];
  const line = differential ? bin("+", bin("*", M, { t: "var", name: "A" }), bin("*", N, { t: "var", name: "B" })) : bin("+", bin("*", N, { t: "var", name: "P" }), M);
  if (!agree(E, line)) throw new NoWay("הנגזרת מופיעה כאן לא במעלה ראשונה. צריך קודם לבודד את y'");
  const f = neat({ t: "neg", a: bin("/", M, N) });
  if (!SPOTS.some((p) => Number.isFinite(evaluate(f, p)))) throw new NoWay("אי אפשר לבודד את y' מהמשוואה");
  return { order: 1, f, M, N, form: differential ? "differential" : "prime", source, conditions };
}

function second(E: Expr, conditions: Condition[]): Omit<Second, "source"> {
  if (conditions.length > 2) throw new Error("במשוואה מסדר שני יש שני תנאים");
  const zero = { P: 0, Q: 0, y: 0 };
  const a = slope(E, "Q", { P: 0, y: 0 });
  const b = slope(E, "P", { Q: 0, y: 0 });
  const c = slope(E, "y", { P: 0, Q: 0 });
  const g = neat({ t: "neg", a: put(E, zero) });
  const v = (name: string): Expr => ({ t: "var", name });
  const line = bin("-", bin("+", bin("+", bin("*", a, v("Q")), bin("*", b, v("P"))), bin("*", c, v("y"))), g);
  if (!agree(E, line)) throw new NoWay("המשוואה מסדר שני לא לינארית. הכלי פותר מסדר שני רק כשהיא לינארית עם מקדמים קבועים, או משוואת אוילר");
  return { order: 2, a, b, c, g, conditions };
}
