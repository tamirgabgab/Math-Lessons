import { build, factorsOf } from "../analysis/factors";
import { integrate, type IntegralStep } from "../analysis/integrate";
import { constant, hasVariable, scaled, termsOf, toRational, total } from "../analysis/poly";
import { inverses } from "../analysis/simplify";
import { bin, call, derive, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { factorsIn, isNothing, primitivePart, same, tex } from "../multi/common";
import { fraction, isSum, Notes, NoWay } from "../steps/common";
import { cost } from "../steps/derivative";
import { rootsOf } from "../steps/equation";
import { primitive } from "../stats/region";
import { C, depends, logOf, neat, oneFraction, raise, shortest, valueOf, withConstant, withoutBars } from "./forms";
import type { First } from "./read";

/** First-order equations, each way as it is taught. Every solution is put back into the equation with numbers. */

export type Way = "separable" | "linear" | "bernoulli" | "homogeneous" | "exact" | "shift";
export const WAYS: Record<Way, string> = {
  separable: "הפרדת משתנים",
  linear: "לינארית, גורם אינטגרציה",
  bernoulli: "ברנולי",
  homogeneous: "הומוגנית, y = ux",
  exact: "מדויקת",
  shift: "הצבת צירוף u",
};
export interface OdeSolution {
  steps: Step[];
  verified: boolean;
  note?: string;
  /** y as functions of x and C. Empty when y can't be isolated. */
  general: Expr[];
  /** The equation of the curves, both sides, when y isn't isolated. */
  implicit?: [Expr, Expr];
  /** The solution with the given conditions. */
  particular?: Expr;
}

const [x, y] = [variable("x"), variable("y")];
const one = num(1);
const minus = (e: Expr): Expr => scaled(-1, e);
const inBrackets = (e: Expr) => (isSum(e) || e.t === "neg" ? `\\left(${tex(e)}\\right)` : tex(e));
const times = (e: Expr, d: string) => (e.t === "num" && e.v === 1 ? d : `${isSum(e) ? `\\left(${tex(e)}\\right)` : tex(e)}\\,${d}`);
const integral = (e: Expr, d: string) => `\\int ${times(e, d)}`;
const plus = (e: Expr, c = "C") => (isNothing(e) ? c : `${tex(e)}+${c}`);

const HARD: Partial<Record<IntegralStep["rule"], string>> = { parts: "אינטגרציה בחלקים", fractions: "שברים חלקיים", substitution: "הצבה", trig: "זהות טריגונומטרית", root: "הצבה טריגונומטרית" };
interface Found { F: Expr; how: string[] }
/** An antiderivative in the short form, and what was needed for it. */
export function anti(e: Expr, v: "x" | "y"): Found | null {
  if (isNothing(e)) return { F: num(0), how: [] };
  if (!hasVariable(e)) return { F: neat(bin("*", e, variable(v))), how: [] };
  const found = integrate(e, v);
  if (!found) return null;
  const short = neat(found.F);
  return { F: withoutBars(/"abs"/.test(JSON.stringify(found.F)) ? found.F : short), how: [...new Set(found.steps.map((s) => HARD[s.rule]).filter((h): h is string => !!h))] };
}
const methods = (...found: (Found | null)[]) => {
  const all = [...new Set(found.flatMap((f) => f?.how ?? []))];
  return all.length ? ` (${all.join(", ")})` : "";
};

const XS = [0.35, 0.8, 1.3, 1.9, 2.7, -0.6, -1.4, 0.12, -0.21];
const CS = [0.8, -1.3, 2.4, 5, -0.4];
const SPOTS = XS.flatMap((a) => [0.45, 1.2, 2.3, -0.7, -1.6].map((b) => ({ x: a, y: b })));
/** Do the curves F(x, y) = C satisfy y' = f? */
function levelsFit(F: Expr, f: Expr): boolean {
  const [Fx, Fy] = [derive(F, "x"), derive(F, "y")];
  let good = 0;
  for (const p of SPOTS) {
    const [a, b] = [-evaluate(Fx, p) / evaluate(Fy, p), evaluate(f, p)];
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (Math.abs(a - b) > 1e-6 * (1 + Math.abs(b))) return false;
    good++;
  }
  return good > 3;
}
/** Does y(x) satisfy y' = f? `holds` skips values that came from undoing a root. */
function curveFits(Y: Expr, f: Expr, holds: (x: number, y: number, c: number) => boolean = () => true): "yes" | "no" | "never" {
  const d = derive(Y, "x");
  let good = 0;
  for (const c of CS) for (const a of XS) {
    const at = { x: a, C: c };
    const v = evaluate(Y, at);
    if (!Number.isFinite(v) || !holds(a, v, c)) continue;
    const [l, r] = [evaluate(d, at), evaluate(f, { x: a, y: v })];
    if (!Number.isFinite(l) || !Number.isFinite(r)) continue;
    if (Math.abs(l - r) > 1e-6 * (1 + Math.abs(r))) return "no";
    good++;
  }
  return good > 2 ? "yes" : "never";
}

/** V(y) = K(x, C), and y itself when it can be isolated. */
interface Family {
  V: Expr;
  K: Expr;
  ys: Expr[];
  /** C as a function of the point: F(x, y) = C. */
  F: Expr;
}

/** From H(y) = G(x) + C to y. */
function isolate(H: Expr, G: Expr, notes: Notes, name = "y"): Family {
  const w = (e: Expr) => tex(name === "y" ? e : substitute(e, "y", variable(name)));
  const terms = termsOf(H);
  const logs = terms.map((t) => logOf(t));
  if (logs.every((l) => l)) {
    const list = logs as { c: number; u: Expr }[];
    const least = Math.min(...list.map((l) => Math.abs(l.c)));
    const c0 = list.some((l) => l.c > 0) ? least : -least;
    const powers = list.map((l) => l.c / c0);
    if (powers.every((p) => Math.abs(p - Math.round(p)) < 1e-9)) {
      // y/(1 − y) and not y/(y − 1): the sign belongs to the constant
      const bare = list.some((l) => l.u.t === "var");
      const turned = (u: Expr) => (bare && isSum(u) && evaluate(u, { y: 0 }) < 0 ? total([neat(scaled(-1, at(u, "y", 0))), minus(neat(bin("-", u, at(u, "y", 0))))]) : u);
      const V = build(1, list.map((l, i) => ({ base: turned(l.u), power: Math.round(powers[i]) })).sort((p, q) => q.power - p.power));
      const { e: K, m } = withConstant(raise(G, 1 / c0, true));
      const log = withoutBars(call("ln", call("abs", V)));
      if (list.length > 1 || Math.abs(c0 - 1) > 1e-9) notes.say(list.length > 1 ? `מאחדים את הלוגריתמים${Math.abs(c0 - 1) > 1e-9 ? `, ומחלקים ב-$${tex(constant(c0))}$. הקבוע נשאר קבוע` : ""}` : `מחלקים ב-$${tex(constant(c0))}$. הקבוע נשאר קבוע`, `${w(log)}=${plus(neat(scaled(1 / c0, G)))}`);
      notes.say("מעלים באקספוננט. $\\pm e^{C}$ הוא קבוע חדש, ומסמנים גם אותו ב-$C$", `${w(V)}=${tex(K)}`);
      const ys = undo(V, K);
      return { V, K, ys, F: bin("/", V, m) };
    }
  }
  // whole coefficients on the side of y
  const V = terms.every((t) => hasVariable(t)) ? primitivePart(H) : H;
  const k = SPOTS.map((p) => evaluate(V, p) / evaluate(H, p)).find((r) => Number.isFinite(r)) ?? 1;
  const right = neat(scaled(k, G));
  const K = isNothing(right) ? C : bin("+", right, C);
  if (Math.abs(k - 1) > 1e-9) notes.say(`כופלים ב-$${tex(constant(k))}$. גם $C$ מוכפל, ונשאר קבוע`, `${w(V)}=${tex(K)}`);
  return { V, K, ys: undo(V, K), F: bin("-", V, right) };
}

/** Solves V(y) = K for y. */
function undo(V: Expr, K: Expr): Expr[] {
  const r = toRational(V, "y");
  if (r && r[0].length <= 2 && r[1].length <= 2) {
    // (ay + b)/(cy + d) = K
    // a − cK begins with a positive number
    const sign = r[0][1] < 0 || (!r[0][1] && (r[1][1] ?? 0) > 0) ? -1 : 1;
    const [[b, a = 0], [d, c = 0]] = r.map((p) => p.map((v) => sign * v + 0));
    if (c === 0) return [shape(scaled(1 / a, bin("-", scaled(d, K), num(b))), b ? undefined : scaled(d / a, K))];
    const top = b ? bin("-", scaled(d, K), constant(b)) : scaled(d, K);
    const bottom = a ? bin("-", constant(a), scaled(c, K)) : scaled(-c, K);
    return [bin("/", top, bottom)].map((e) => neatWithC(e));
  }
  const { items } = factorsOf(V);
  const [i] = items;
  if (items.length === 1 && i.base.t === "var" && i.power === 3) return [call("cbrt", K)];
  const found = inverses(V, "y", K);
  const odd = items.length === 1 && i.base.t === "var" && i.power % 2 !== 0;
  return (odd ? found.slice(0, 1) : found).map(neatWithC);
}
/** y = K keeps the form of K: C e^x. */
const shape = (e: Expr, plain?: Expr) => (plain && factorsOf(plain).c === 1 ? plain : neatWithC(e));
const neatWithC = (e: Expr): Expr => {
  const inside = (t: Expr): Expr => (t.t === "call" ? { ...t, args: t.args.map((a) => neat(a)) } : t.t === "neg" ? { t: "neg", a: inside(t.a) } : t.t === "bin" ? { ...t, a: inside(t.a), b: inside(t.b) } : t);
  const deep = inside(e);
  const forms = [e, neat(e), deep, neat(deep)].filter((f) => f === e || same(f, e));
  return forms.sort((a, b) => cost(a) - cost(b))[0];
};

/** The branches of the family that really solve the equation, and whether a root had to be undone. */
function checked(family: Family, ys: Expr[], f: Expr) {
  const holds = (a: number, b: number, c: number) => {
    const [l, r] = [evaluate(family.V, { x: a, y: b }), evaluate(family.K, { x: a, C: c })];
    return Math.abs(l - r) < 1e-6 * (1 + Math.abs(r));
  };
  const good = ys.filter((Y) => curveFits(Y, f, holds) === "yes");
  return { good, partly: good.some((Y) => curveFits(Y, f) === "no"), bad: ys.some((Y) => curveFits(Y, f, holds) === "no") };
}

interface Way1 { steps: Notes; family: Family | null; ys: Expr[]; constants: Expr[]; verified: boolean; note?: string }

// ---------- the ways ----------

const at = (e: Expr, name: string, v: number) => substitute(e, name, num(v));

/** f = g(x) h(y), or null. */
export function split(f: Expr): { g: Expr; h: Expr } | null {
  const base = SPOTS.find((p) => { const v = evaluate(f, p); return Number.isFinite(v) && Math.abs(v) > 1e-9; });
  if (!base) return null;
  const z = evaluate(f, base);
  let seen = 0;
  for (const p of SPOTS) {
    const [a, b, c] = [evaluate(f, p), evaluate(f, { x: p.x, y: base.y }), evaluate(f, { x: base.x, y: p.y })];
    if (![a, b, c].every(Number.isFinite)) continue;
    if (Math.abs(a * z - b * c) > 1e-8 * (1 + Math.abs(a * z))) return null;
    seen++;
  }
  if (seen < 4) return null;
  if (!depends(f, "y")) return { g: f, h: one };
  if (!depends(f, "x")) return { g: one, h: factored(neat(at(f, "x", base.x))) };
  let best: { g: Expr; h: Expr; cost: number } | null = null;
  for (const x0 of [0, 1, 2, -1]) for (const y0 of [0, 1, 2, -1]) {
    const v = evaluate(f, { x: x0, y: y0 });
    if (!Number.isFinite(v) || Math.abs(v) < 1e-9) continue;
    let h = neat(at(f, "x", x0));
    let g = neat(bin("/", at(f, "y", y0), at(at(f, "x", x0), "y", y0)));
    // the number goes with x
    const c = termsOf(h).length === 1 ? factorsOf(h).c : termsOf(h).every((t) => evaluate(t, { y: 1 }) <= 0) ? -1 : 1;
    if (c !== 1) [h, g] = [neat(scaled(1 / c, h)), neat(scaled(c, g))];
    const price = cost(g) + cost(h);
    h = factored(h);
    if (!best || price < best.cost) best = { g, h, cost: price };
  }
  return best;
}

/** y(1 − y) and not y − y² */
function factored(h: Expr): Expr {
  if (termsOf(h).length < 2) return h;
  try {
    const items = factorsIn(h);
    if (items.length < 2) return h;
    const all = build(1, items);
    const k = SPOTS.map((p) => evaluate(h, p) / evaluate(all, p)).find(Number.isFinite) ?? NaN;
    // −y(y − 1) is y(1 − y)
    const turn = k < 0 ? items.findIndex((i) => isSum(i.base) && i.power === 1) : -1;
    const out = scaled(turn < 0 ? k : -k, build(1, items.map((i, n) => (n === turn ? { ...i, base: total(termsOf(i.base).map(minus).reverse()) } : i))));
    return same(out, h) ? out : h;
  } catch {
    return h;
  }
}
/** Where h(y) = 0: constant solutions, which are lost when dividing by h. */
function constantSolutions(h: Expr): Expr[] {
  if (!hasVariable(h)) return [];
  try {
    return (rootsOf(h, "y") ?? []).map((r) => r.expr);
  } catch {
    return [];
  }
}
/** 2(20 − y) as −2 · (y − 20), so that the number goes with x. */
function lineFirst({ g, h }: { g: Expr; h: Expr }): { g: Expr; h: Expr } {
  if (!isSum(h) || !isNothing(derive(derive(h, "y"), "y"))) return { g, h };
  let line = primitivePart(h);
  if (evaluate(derive(line, "y"), { y: 1 }) < 0) line = neat(minus(line));
  if (termsOf(line)[0].t === "num") line = total(termsOf(line).reverse());
  const k = evaluate(h, { y: 0.37 }) / evaluate(line, { y: 0.37 });
  return Number.isFinite(k) && !/\d\.\d{4}/.test(tex(constant(k))) ? { g: neat(scaled(k, g)), h: line } : { g, h };
}
const alsoZero = (constants: Expr[], ys: Expr[]) => constants.filter((c) => !ys.some((Y) => {
  const v = XS.map((a) => evaluate(Y, { x: a, C: 0 }) - evaluate(c, { x: a })).filter(Number.isFinite);
  return v.length > 1 && v.every((t) => Math.abs(t) < 1e-9);
}));

/** dy/h = g dx, with the letter that is used for y. */
function separate(g: Expr, h: Expr, notes: Notes, name = "y"): Family | null {
  const w = (e: Expr) => (name === "y" ? e : substitute(e, "y", variable(name)));
  const left = neat(bin("/", one, h));
  if (hasVariable(h)) notes.say(`מפרידים: כל מה שתלוי ב-$${name}$ בצד אחד, וכל מה שתלוי ב-$x$ בצד השני`, `${times(w(left), `d${name}`)}=${times(g, "dx")}`);
  notes.say("עושים אינטגרל על שני האגפים", `${integral(w(left), `d${name}`)}=${integral(g, "dx")}`);
  const [H, G] = [anti(left, "y"), anti(g, "x")];
  if (!H || !G) return null;
  notes.say(`מחשבים את האינטגרלים${methods(H, G)}. מספיק קבוע אחד`, `${tex(w(H.F))}=${plus(G.F)}`);
  return isolate(H.F, G.F, notes, name);
}

const OPEN = "האינטגרל שנשאר לא אלמנטרי, או שהכלי לא מכיר אותו. את הפתרונות עצמם רואים בשדה הכיוונים.";
function separable(f: Expr, notes: Notes): Way1 | null {
  const parts = split(f);
  if (!parts) return null;
  const { g, h } = lineFirst(parts);
  if (!hasVariable(h) && Math.abs(evaluate(h, {}) - 1) < 1e-12) {
    notes.tell("אגף ימין תלוי רק ב-$x$, ולכן מספיק אינטגרל.");
    const G = anti(f, "x");
    if (!G) {
      notes.say("אינטגרציה ישירה. לאינטגרל הזה לא נמצאה נוסחה, ולכן הוא נשאר בתוך התשובה", `y=\\int ${times(f, "dx")}+C`);
      return { steps: notes, family: null, ys: [], constants: [], verified: true, note: OPEN };
    }
    notes.say(`אינטגרציה ישירה${methods(G)}`, `y=\\int ${times(f, "dx")}=${plus(G.F)}`);
    const K = bin("+", G.F, C);
    return { steps: notes, family: { V: y, K, ys: [K], F: bin("-", y, G.F) }, ys: [K], constants: [], verified: true };
  }
  notes.tell("אגף ימין הוא מכפלה של פונקציה של $x$ בפונקציה של $y$, ולכן המשוואה ניתנת להפרדת משתנים.");
  notes.say("כותבים את הנגזרת כמנה", `\\frac{dy}{dx}=${hasVariable(g) || Math.abs(evaluate(g, {})) !== 1 ? `${isSum(g) ? inBrackets(g) : tex(g)}\\cdot ${inBrackets(h)}` : evaluate(g, {}) < 0 ? `-${inBrackets(h)}` : tex(h)}`);
  const constants = constantSolutions(h);
  if (constants.length) notes.aside(`לפני שמחלקים ב-$${tex(h)}$ בודקים מתי הוא מתאפס. אלה פתרונות קבועים`, constants.map((c) => `y=${tex(c)}`).join(",\\ "));
  const family = separate(g, h, notes);
  return family && { steps: notes, family, ys: family.ys, constants, verified: true };
}

/** u' + p u = q. The answer is u = P + C m, or the integral that has no formula. */
function linearCore(p: Expr, q: Expr, notes: Notes, name: string): { P: Expr | null; m: Expr; open?: string } | null {
  const I = anti(p, "x");
  if (!I) return null;
  const mu = neat(raise(I.F));
  notes.say(`גורם האינטגרציה${methods(I)}. מספיק גורם אחד, ולכן בלי קבוע ובלי ערך מוחלט`, `\\mu=e^{\\int ${times(p, "dx")}}${/"ln"/.test(JSON.stringify(I.F)) ? `=e^{${tex(I.F)}}` : ""}=${tex(mu)}`);
  const right = neat(bin("*", mu, q));
  const left = mu.t === "num" && mu.v === 1 ? name : /\\(sin|cos|tan|ln)/.test(tex(mu)) ? beside(mu, name) : `${inBrackets(mu)}\\, ${name}`;
  notes.say(`כופלים את המשוואה ב-$\\mu$. אגף שמאל הוא בדיוק הנגזרת של $\\mu ${name}$`, `\\left(${left}\\right)'=${tex(right)}`);
  const { e: Cm, m } = withConstant(bin("/", one, mu));
  const F = anti(right, "x");
  if (!F) {
    const open = `${name}=${m.t === "num" ? "" : tex(m)}\\left(\\int ${times(right, "dx")}+C\\right)`;
    notes.say("עושים אינטגרל ומבודדים. לאינטגרל הזה לא נמצאה נוסחה, ולכן הוא נשאר בתוך התשובה", open);
    return { P: null, m, open };
  }
  notes.say(`עושים אינטגרל${methods(F)}`, `${left}=${plus(F.F)}`);
  const P = neat(bin("/", F.F, mu));
  notes.say("מחלקים ב-$\\mu$", `${name}=${isNothing(P) ? tex(Cm) : `${tex(P)}+${tex(Cm)}`}`);
  return { P, m };
}
const withC = (P: Expr, m: Expr) => (isNothing(P) ? withConstant(m).e : bin("+", P, withConstant(m).e));

/** f = q(x) − p(x) y */
function linearParts(f: Expr): { p: Expr; q: Expr } | null {
  const q = neat(at(f, "y", 0));
  const p = shortest(neat(minus(at(derive(f, "y"), "y", 1))), neat(bin("-", at(f, "y", 0), at(f, "y", 1))));
  const back = bin("-", q, bin("*", p, y));
  return SPOTS.some((s) => Number.isFinite(evaluate(back, s))) && fits(back, f) ? { p, q } : null;
}
const fits = (a: Expr, b: Expr) => {
  const pairs = SPOTS.map((s) => [evaluate(a, s), evaluate(b, s)]).filter(([l, r]) => Number.isFinite(l) && Number.isFinite(r));
  return pairs.length > 3 && pairs.every(([l, r]) => Math.abs(l - r) < 1e-7 * (1 + Math.abs(r)));
};
const standard = (p: Expr, q: Expr, name: string) => `${name}'${isNothing(p) ? "" : p.t === "neg" ? `-${p.a.t === "num" && p.a.v === 1 ? "" : beside(p.a, name).slice(0, -name.length)}${name}` : p.t === "num" && p.v === 1 ? `+${name}` : p.t === "num" && p.v === -1 ? `-${name}` : p.t === "num" && p.v < 0 ? `-${tex(num(-p.v))} ${name}` : `+${beside(p, name)}`}=${tex(q)}`;
/** tan x · y and not tan x y */
const beside = (p: Expr, name: string) => `${inBrackets(p)}${/\\(sin|cos|tan|ln)/.test(tex(p)) ? "\\cdot" : ""} ${name}`;

function linear(f: Expr, notes: Notes): Way1 | null {
  const parts = linearParts(f);
  if (!parts || isNothing(parts.p)) return null;
  notes.tell("$y$ ו-$y'$ מופיעות במעלה ראשונה, ולכן המשוואה לינארית.");
  notes.say("הצורה התקנית: $y'+p(x)y=q(x)$", standard(parts.p, parts.q, "y"));
  const core = linearCore(parts.p, parts.q, notes, "y");
  if (!core) return null;
  if (!core.P) return { steps: notes, family: null, ys: [], constants: [], verified: true, note: OPEN };
  const Y = withC(core.P, core.m);
  return { steps: notes, family: { V: y, K: Y, ys: [Y], F: neat(bin("/", bin("-", y, core.P), core.m)) }, ys: [Y], constants: [], verified: true };
}

const POWERS = [2, 3, 4, -1, -2, -3, 0.5, 1.5, -0.5];
/** f = −p y + q yⁿ */
function bernoulliParts(f: Expr): { p: Expr; q: Expr; n: number } | null {
  if (linearParts(f)) return null;
  const [f1, f2] = [at(f, "y", 1), at(f, "y", 2)];
  for (const n of POWERS) {
    const q = neat(bin("/", bin("-", f2, bin("*", num(2), f1)), constant(2 ** n - 2)));
    const p = neat(bin("-", q, f1));
    if (isNothing(q)) continue;
    if (fits(bin("+", minus(bin("*", p, y)), bin("*", q, bin("^", y, constant(n)))), f)) return { p, q, n };
  }
  return null;
}
const power = (base: string, k: number) => (k === 1 ? base : `${base}^{${tex(constant(k))}}`);

function bernoulli(f: Expr, notes: Notes): Way1 | null {
  const parts = bernoulliParts(f);
  if (!parts || isNothing(parts.p)) return null;
  const { p, q, n } = parts;
  const k = 1 - n;
  notes.tell(`זו משוואת ברנולי, $y'+p(x)y=q(x)y^{n}$, עם $n=${tex(constant(n))}$.`);
  const yn = power("y", n);
  notes.say("הצורה התקנית", `${standard(p, q, "y")}${q.t === "num" && q.v === 1 ? "" : "\\,"} ${yn}`.replace(/=(-?)1\\, y/, "=$1y"));
  if (n > 0) notes.aside(`לפני שמחלקים ב-$${yn}$: גם זה פתרון`, "y=0");
  notes.say(`מחלקים ב-$${yn}$`, `${power("y", -n)} y'${standard(p, q, `${power("y", k)}`).replace(`${power("y", k)}'`, "")}`);
  notes.say("מציבים", `z=${power("y", k)},\\qquad z'=${tex(constant(k))}\\, ${power("y", -n)} y'`.replace("=1\\,", "=").replace("=-1\\,", "=-"));
  const [P1, Q1] = [neat(scaled(k, p)), neat(scaled(k, q))];
  notes.say(`כופלים ב-$${tex(constant(k))}$, ומקבלים משוואה לינארית ב-$z$`, standard(P1, Q1, "z"));
  const core = linearCore(P1, Q1, notes, "z");
  if (!core) return null;
  if (!core.P) return { steps: notes, family: null, ys: [], constants: n > 0 ? [num(0)] : [], verified: true, note: "האינטגרל שנשאר לא אלמנטרי, או שהכלי לא מכיר אותו." };
  const Z = withC(core.P, core.m);
  const V = k < 0 && Number.isInteger(k) ? bin("/", one, k === -1 ? y : bin("^", y, num(-k))) : bin("^", y, constant(k));
  const root = k === -1 ? [bin("/", one, Z)] : k === -2 ? [bin("/", one, call("sqrt", Z)), minus(bin("/", one, call("sqrt", Z)))] : k === 2 ? [call("sqrt", Z), minus(call("sqrt", Z))] : k === 0.5 ? [bin("^", Z, num(2))] : k === -0.5 ? [bin("/", one, bin("^", Z, num(2)))] : k === 3 ? [call("cbrt", Z)] : k === -3 ? [bin("/", one, call("cbrt", Z))] : inverses(V, "y", Z);
  const ys = root.map(neatWithC);
  notes.say("חוזרים אל $y$", `${power("y", k)}=${tex(Z)}`);
  return { steps: notes, family: { V, K: Z, ys, F: bin("/", bin("-", V, core.P), core.m) }, ys, constants: n > 0 ? [num(0)] : [], verified: true };
}

const isHomogeneous = (f: Expr) => {
  let seen = 0;
  for (const p of SPOTS.filter((s) => s.x > 0)) for (const t of [2, 0.5, 3.3]) {
    const [a, b] = [evaluate(f, p), evaluate(f, { x: t * p.x, y: t * p.y })];
    if (Number.isFinite(a) !== Number.isFinite(b)) return false;
    if (!Number.isFinite(a)) continue;
    if (Math.abs(a - b) > 1e-8 * (1 + Math.abs(a))) return false;
    seen++;
  }
  return seen > 3;
};
function homogeneous(f: Expr, notes: Notes): Way1 | null {
  if (!isHomogeneous(f) || !depends(f, "x") || !depends(f, "y")) return null;
  const u = variable("u");
  const phi = neat(at(f, "x", 1));
  const w = (e: Expr) => tex(substitute(e, "y", u));
  notes.tell("אם כופלים את $x$ ואת $y$ באותו מספר, אגף ימין לא משתנה. המשוואה הומוגנית: היא תלויה רק ביחס $\\frac{y}{x}$.");
  notes.say("מציבים $u=\\frac{y}{x}$", "y=ux,\\qquad y'=u+x u'");
  notes.say("אגף ימין לפי $u$", `u+x u'=${w(phi)}`);
  const h = factored(oneFraction(neat(bin("-", phi, y))));
  if (isNothing(h)) {
    notes.say("לכן $u$ קבוע", "x u'=0\\ \\Rightarrow\\ u=C");
    const Y = bin("*", C, x);
    return { steps: notes, family: { V: y, K: Y, ys: [Y], F: bin("/", y, x) }, ys: [Y], constants: [], verified: true };
  }
  notes.say("מעבירים את $u$ אגף. נשארה משוואה שניתנת להפרדה", `x\\,\\frac{du}{dx}=${w(h)}`);
  const flat = constantSolutions(h);
  if (flat.length) notes.aside(`מתי $${w(h)}=0$: ערכים קבועים של $u$, כלומר פתרונות שהם ישרים`, flat.map((c) => `y=${tex(neat(bin("*", c, x)))}`).join(",\\ "));
  const inner = separate(bin("/", one, x), h, notes, "u");
  if (!inner) return null;
  const V = neat(substitute(inner.V, "y", bin("/", y, x)));
  const ys = inner.ys.map((e) => neatWithC(bin("*", x, e)));
  const lines = flat.map((c) => neat(bin("*", c, x)));
  if (!ys.length) notes.say("חוזרים אל $y$: $u=\\frac{y}{x}$", `${tex(V)}=${tex(inner.K)}`);
  return { steps: notes, family: { V, K: inner.K, ys, F: substitute(inner.F, "y", bin("/", y, x)) }, ys, constants: lines, verified: true };
}

const POINT = { x: 0.7, y: 1.3 };
const isExact = (M: Expr, N: Expr) => isNothing(bin("-", derive(M, "y"), derive(N, "x")));
function exact(e: First, notes: Notes, factorToo: boolean): Way1 | null {
  let { M, N } = e;
  if (!depends(M, "y") && !depends(N, "x")) factorToo = true;
  const show = (m: Expr, n: Expr) => `${times(m, "dx")}+${times(n, "dy")}=0`.replace(/\+-/g, "-");
  notes.say("הצורה $M\\,dx+N\\,dy=0$", show(M, N));
  const [My, Nx] = [neat(derive(M, "y")), neat(derive(N, "x"))];
  if (isExact(M, N)) notes.say("בודקים אם המשוואה מדויקת. הנגזרות המעורבות שוות, ולכן כן", `\\frac{\\partial M}{\\partial y}=${tex(My)}=\\frac{\\partial N}{\\partial x}`);
  else {
    if (!factorToo) return null;
    notes.say("בודקים אם המשוואה מדויקת. הנגזרות שונות, ולכן לא", `\\frac{\\partial M}{\\partial y}=${tex(My)},\\qquad \\frac{\\partial N}{\\partial x}=${tex(Nx)}`);
    const byX = neat(bin("/", bin("-", My, Nx), N));
    const byY = neat(bin("/", bin("-", Nx, My), M));
    const v = !depends(byX, "y") ? "x" : !depends(byY, "x") ? "y" : null;
    if (!v) return null;
    // (x + y)/(x² + xy) is 1/x, which is easy to see from any value of the other letter
    const [raw, other] = v === "x" ? [byX, "y"] : [byY, "x"];
    const seen = [0, 1, 2].map((k) => neat(at(raw, other, k))).filter((t) => [0.7, 1.3, 2.6].every((k) => Number.isFinite(evaluate(t, { x: k, y: k }))));
    const rate = shortest(raw, ...seen);
    const I = anti(rate, v);
    if (!I) return null;
    const mu = neat(raise(I.F));
    notes.say(`מחפשים גורם אינטגרציה. הביטוי תלוי רק ב-$${v}$, ולכן יש גורם $\\mu(${v})$`, v === "x" ? `\\frac{M_y-N_x}{N}=${tex(rate)}` : `\\frac{N_x-M_y}{M}=${tex(rate)}`);
    notes.say("הגורם", `\\mu=e^{\\int ${times(rate, `d${v}`)}}=${tex(mu)}`);
    [M, N] = [neat(bin("*", mu, M)), neat(bin("*", mu, N))];
    if (!isExact(M, N)) return null;
    notes.say("כופלים ב-$\\mu$. עכשיו המשוואה מדויקת", show(M, N));
  }
  const F0 = primitive(M, "x", POINT);
  if (!F0) return null;
  const first = neat(F0);
  notes.say("מחפשים $F$ שמקיימת $F_x=M$ ו-$F_y=N$. עושים אינטגרל לפי $x$, והקבוע יכול להיות תלוי ב-$y$", `F=${integral(M, "dx")}=${plus(first, "\\varphi(y)")}`);
  const Fy = neat(derive(first, "y"));
  const rest = neat(bin("-", N, Fy));
  if (depends(rest, "x")) return null;
  notes.say("גוזרים לפי $y$ ומשווים ל-$N$", `F_y=${isNothing(Fy) ? "" : `${tex(Fy)}+`}\\varphi'(y)=${tex(N)}`);
  const phi = anti(rest, "y");
  if (!phi) return null;
  notes.say("לכן", `\\varphi'(y)=${tex(rest)}\\ \\Rightarrow\\ \\varphi(y)=${tex(phi.F)}`);
  const F = isNothing(phi.F) ? first : isNothing(first) ? phi.F : bin("+", first, phi.F);
  notes.say("הפתרון הוא קווי הגובה של $F$", `${tex(F)}=C`);
  // y in the first degree can be isolated
  const [a, b] = [neat(bin("-", at(F, "y", 1), at(F, "y", 0))), neat(at(F, "y", 0))];
  const ys = fits(bin("+", bin("*", a, y), b), F) && !isNothing(a) ? [neatWithC(bin("/", isNothing(b) ? C : bin("-", C, b), a))] : [];
  return { steps: notes, family: { V: F, K: C, ys, F }, ys, constants: [], verified: true };
}

/** y' = φ(ax + by) */
function shift(f: Expr, notes: Notes): Way1 | null {
  const [fx, fy] = [derive(f, "x"), derive(f, "y")];
  const ks = SPOTS.map((p) => evaluate(fx, p) / evaluate(fy, p)).filter(Number.isFinite);
  if (ks.length < 4 || ks.some((k) => Math.abs(k - ks[0]) > 1e-7 * (1 + Math.abs(k))) || Math.abs(ks[0]) < 1e-9) return null;
  const parts = fraction(ks[0], 12);
  if (!parts) return null;
  const [a, b] = parts;
  const phi = neat(substitute(at(f, "x", 0), "y", scaled(1 / b, y)));
  const w = (e: Expr) => tex(substitute(e, "y", variable("u")));
  const line = total([scaled(a, x), scaled(b, y)]);
  notes.tell(`$x$ ו-$y$ מופיעים רק בתוך הצירוף $${tex(line)}$, ולכן מסמנים אותו באות אחת.`);
  notes.say("מציבים", `u=${tex(line)},\\qquad u'=${tex(num(a))}${b < 0 ? "-" : "+"}${Math.abs(b) === 1 ? "" : Math.abs(b)}y'`);
  const h = neat(bin("+", num(a), scaled(b, phi)));
  notes.say("המשוואה לפי $u$", `u'=${w(h)}`);
  const flat = constantSolutions(h);
  const back = (e: Expr) => neatWithC(scaled(1 / b, bin("-", e, scaled(a, x))));
  if (flat.length) notes.aside(`מתי $${w(h)}=0$: ערכים קבועים של $u$`, flat.map((c) => `y=${tex(back(c))}`).join(",\\ "));
  const inner = separate(one, h, notes, "u");
  if (!inner) return null;
  const V = substitute(inner.V, "y", line);
  if (!inner.ys.length) notes.say("חוזרים אל $y$", `${tex(V)}=${tex(inner.K)}`);
  return { steps: notes, family: { V, K: inner.K, ys: inner.ys, F: substitute(inner.F, "y", line) }, ys: inner.ys.map(back), constants: flat.map(back), verified: true };
}

// ---------- choosing, and the condition ----------

const run = (e: First, way: Way, notes: Notes): Way1 | null => {
  switch (way) {
    case "separable": return separable(e.f, notes);
    case "linear": return linear(e.f, notes);
    case "bernoulli": return bernoulli(e.f, notes);
    case "homogeneous": return homogeneous(e.f, notes);
    case "exact": return exact(e, notes, true);
    case "shift": return shift(e.f, notes);
  }
};
/** The ways that fit the equation, the usual one first. */
export function waysOf(e: First): Way[] {
  const out: Way[] = [];
  const really = isExact(e.M, e.N) && depends(e.M, "y") && depends(e.N, "x");
  if (split(e.f)) out.push("separable");
  if (really && e.form === "differential") out.push("exact");
  const l = linearParts(e.f);
  if (l && !isNothing(l.p)) out.push("linear");
  if (isHomogeneous(e.f) && depends(e.f, "x") && depends(e.f, "y")) out.push("homogeneous");
  const b = bernoulliParts(e.f);
  if (b && !isNothing(b.p)) out.push("bernoulli");
  if (really && !out.includes("exact")) out.push("exact");
  if (!out.includes("separable") && depends(e.f, "x") && depends(e.f, "y") && shift(e.f, new Notes())) out.push("shift");
  if (!out.includes("exact") && (e.form === "differential" || !out.length) && !out.includes("separable")) out.push("exact");
  return out;
}

const NOTHING = "לא נמצאה דרך לפתור את המשוואה בנוסחה. אפשר לראות איך הפתרונות נראים בהדמיה \"שדה כיוונים\".";

export function solveFirst(e: First, chosen?: Way): OdeSolution & { way: Way; ways: Way[] } {
  const ways: Way[] = [];
  let answer: (OdeSolution & { way: Way }) | null = null;
  for (const way of waysOf(e)) {
    const s = attemptWay(e, way);
    if (!s) continue;
    ways.push(way);
    // a formula is better than an integral that stays open
    if (!answer || way === chosen || (answer.way !== chosen && !answer.general.length && !answer.implicit && (s.general.length || s.implicit))) answer = { ...s, way };
  }
  if (!answer) throw new NoWay(NOTHING);
  return { ...answer, ways };
}

function attemptWay(e: First, way: Way): OdeSolution | null {
  const notes = new Notes();
  notes.say("המשוואה", e.source);
  if (way !== "exact" && !/^\s*y\s*'\s*=/.test(e.source) && !(e.form === "prime" && (way === "linear" || way === "bernoulli"))) notes.say("מבודדים את $y'$", `y'=${tex(e.f)}`);
  const s = run(e, way, notes);
  if (!s) return null;
  const f = e.f;
  if (!s.family) {
    // the answer holds an integral
    if (e.conditions.length) notes.tell("כדי למצוא את $C$ לפי תנאי ההתחלה כותבים את האינטגרל מהנקודה $x_0$ ועד $x$, ואז $C$ הוא הערך של הביטוי בנקודה.");
    return { steps: notes.steps, verified: true, note: s.note, general: [] };
  }
  const { good, partly, bad } = checked(s.family, s.ys, f);
  const fit = levelsFit(s.family.F, f);
  if (!fit && !good.length) return null;
  const extra = alsoZero(s.constants, good);
  const general = good.map((Y) => `y=${tex(Y)}`);
  const pm = good.length === 2 && isNothing(bin("+", good[0], good[1])) ? `y=\\pm ${tex(good[0].t === "neg" ? good[0].a : good[0])}` : null;
  const last = notes.steps[notes.steps.length - 1];
  if (good.length === 1 && !extra.length && last.latex === general[0]) last.why = `${last.why}. זה הפתרון הכללי`;
  else if (good.length) notes.say(extra.length ? "הפתרון הכללי, ואיתו הפתרונות שהחלוקה איבדה" : "הפתרון הכללי", [pm ?? general.join(",\\quad "), ...extra.map((c) => `y=${tex(c)}`)].join("\\qquad "));
  else if (extra.length) notes.aside("נוסף על הפתרון הכללי יש גם את הפתרונות שהחלוקה איבדה", extra.map((c) => `y=${tex(c)}`).join(",\\ "));
  const out: OdeSolution = {
    steps: notes.steps,
    verified: s.verified && !bad && (fit || good.length > 0),
    note: s.note ?? (partly ? "בדרך העלינו בריבוע או הוצאנו שורש, ולכן כל נוסחה נכונה רק בתחום שבו גם השורה שלפניה מתקיימת." : undefined),
    general: good,
    ...(good.length ? {} : { implicit: [s.family.V, s.family.K] }),
  };
  const [condition] = e.conditions;
  return condition ? withCondition(e, s, out, notes, condition.at, condition.value) : out;
}

function withCondition(e: First, s: Way1, out: OdeSolution, notes: Notes, x0: Expr, y0: Expr): OdeSolution {
  const [a, b] = [evaluate(x0, {}), evaluate(y0, {})];
  const family = s.family!;
  const point = `y(${tex(x0)})=${tex(y0)}`;
  // a constant solution, or a line, through the point
  const steady = s.constants.find((c) => Math.abs(evaluate(c, { x: a }) - b) < 1e-9);
  const swap = (t: Expr) => substitute(substitute(t, "x", x0), "y", y0);
  const c0 = evaluate(swap(family.F), {});
  if (!Number.isFinite(c0)) {
    if (!steady) return { ...out, note: `אי אפשר להציב את $${point}$ בפתרון: המשוואה או הפתרון לא מוגדרים שם.` };
    notes.say(`תנאי ההתחלה $${point}$ נמצא על פתרון שמצאנו קודם`, `y=${tex(steady)}`);
    return { ...out, particular: steady };
  }
  const c = valueOf(swap(family.F));
  const single = out.general.length === 1;
  const spot = `\\Big|_{x=${tex(x0)}${single ? "" : `,\\,y=${tex(y0)}`}}`;
  notes.say(`מציבים את תנאי ההתחלה $${point}$`, `${single ? tex(y0) : tex(family.V)}=${tex(single ? out.general[0] : family.K)}\\ ${spot}\\ \\Rightarrow\\ C=${tex(c)}`);
  const found = s.ys.map((Y) => particularOf(Y, c)).find((Y) => {
    const v = evaluate(Y, { x: a });
    const d = evaluate(derive(Y, "x"), { x: a });
    const r = evaluate(e.f, { x: a, y: b });
    return Math.abs(v - b) < 1e-7 * (1 + Math.abs(b)) && (!Number.isFinite(d) || !Number.isFinite(r) || Math.abs(d - r) < 1e-6 * (1 + Math.abs(r)));
  });
  if (found) {
    notes.say("הפתרון שעובר בנקודה", `y=${tex(found)}`);
    const two = steady && depends(bin("-", found, steady), "x");
    if (two) notes.say("גם הפתרון הקבוע עובר בנקודה הזאת", `y=${tex(steady)}`);
    return { ...out, particular: found, ...(two ? { note: `דרך $${point}$ עוברים לפחות שני פתרונות, ולכן אין יחידות. משפט הקיום והיחידות לא חל כאן, כי $\\frac{\\partial f}{\\partial y}$ לא רציפה בסביבת הנקודה.` } : {}) };
  }
  const K = neat(substitute(family.K, "C", c));
  notes.say("הפתרון שעובר בנקודה, בצורה סתומה", `${tex(family.V)}=${tex(K)}`);
  return { ...out, implicit: [family.V, K] };
}
/** The number instead of C, in the shortest form. */
function particularOf(Y: Expr, c: Expr): Expr {
  const raw = substitute(Y, "C", c);
  const forms = [neat(raw), total(termsOf(Y).map((t) => neat(substitute(t, "C", c))))];
  return forms.sort((a, b) => cost(a) - cost(b))[0];
}
