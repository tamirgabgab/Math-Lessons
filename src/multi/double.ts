import { limitOf } from "../analysis/asymptotic";
import { equalsTo, exact } from "../analysis/exact";
import { factorsOf } from "../analysis/factors";
import { integrate } from "../analysis/integrate";
import { nonElementary } from "../analysis/nonElementary";
import { constant, fromPoly, hasVariable, scaled, termsOf, toPoly, total } from "../analysis/poly";
import { quad } from "../analysis/quadrature";
import { simplify } from "../analysis/simplify";
import { decimal } from "../draw/nice";
import { bin, call, evaluate, num, substitute, variable, type Env, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { line, text, type Skeleton } from "../probability/shapes";
import { path } from "../stats/chart";
import { between, checkRegion, innerOf, partialIntegral, primitive, sideAt, swap, type Region, type Side, type Zone } from "../stats/region";
import { fraction, isLong, Notes, rounded } from "../steps/common";
import { written } from "../steps/radical";
import { exactly, isNothing, tex, tidy } from "./common";

/** Double integrals as they are written on a board: the region, the bounds, the inner integral, the outer one. */

export interface DoubleResult {
  steps: Step[];
  /** NaN when the integral diverges. */
  value: number;
  /** The exact value, when there is one. */
  form?: Expr | null;
  verified: boolean;
  note?: string;
  /** The order that was used. */
  outer: string;
}
const sideTex = (s: Side) => (typeof s === "number" ? (s < 0 ? "-\\infty" : "\\infty") : tex(s));
const endTex = (v: number) => (Number.isFinite(v) ? rounded(tex(endOf(v))) : sideTex(v));
/** (√33 − 1)/4 and not √33/4 − 1/4. */
const endOf = (v: number) => { const c = constant(v); const w = (c.t === "bin" || c.t === "neg") && /[+-]/.test(tex(c).slice(1)) ? written(v) : null; return w?.exact ? w.expr : c; };
const inBrackets = (e: Expr) => (e.t === "bin" && (e.op === "+" || e.op === "-") ? `\\left(${tex(e)}\\right)` : e.t === "num" && e.v === 1 ? "" : tex(e));
const d = (v: string) => `\\,d${v === "θ" ? "\\theta" : v}`;
const letter = (v: string) => (v === "θ" ? "\\theta" : v);

/** The bounds of a region, zone by zone. */
export interface Plan {
  outer: string;
  inner: string;
  zones: Zone[];
}
const planOf = (R: Region): Plan => ({ outer: R.outer, inner: innerOf(R.outer), zones: [{ from: R.a, to: R.b, parts: [{ low: R.low, high: R.high }] }] });
/** \int_0^1\int_x^1 f dy dx + … */
export const iterated = (f: Expr | null, { outer, inner, zones }: Plan) =>
  zones.flatMap((z) => z.parts.map((p) => `\\int_{${endTex(z.from)}}^{${endTex(z.to)}}\\int_{${sideTex(p.low)}}^{${sideTex(p.high)}} ${f ? inBrackets(f) : "f(x,y)"}${d(inner)}${d(outer)}`)).join("+");
const describe = ({ outer, inner, zones }: Plan) =>
  zones.flatMap((z) => z.parts.map((p) => `${endTex(z.from)}\\le ${letter(outer)}\\le ${endTex(z.to)},\\quad ${sideTex(p.low)}\\le ${letter(inner)}${p.high === Infinity ? "<" : "\\le "}${sideTex(p.high)}`).map((s) => s.replace("\\le \\infty", "<\\infty")));

/** "= ln 2 − 1/2", exact when there is a short form. */
export function writes(v: number, form: Expr | null): string {
  const e = exact(v);
  if (e.exact) return `=${e.latex.replace(/\\ln\\left\((\d+)\\right\)/g, "\\ln $1")}`;
  if (form) {
    const g = exactly(form);
    if (g) {
      const s = tex(g);
      if (!isLong(s) && s.length < 90 && Math.abs(evaluate(g, {}) - v) < 1e-8 * (1 + Math.abs(v))) return `=${s}\\approx ${decimal(v).latex}`;
    }
  }
  return equalsTo(v);
}

/** What stopped a way of integrating. */
class Stuck extends Error {}

/** ∫∫ f in the order of the plan. Throws Stuck when an antiderivative isn't found. */
function run(f: Expr, plan: Plan, notes: Notes): { value: number; form: Expr | null } {
  const { outer: u, inner: w, zones } = plan;
  const many = zones.length > 1 || zones.some((z) => z.parts.length > 1);
  if (many) notes.tell("מחשבים כל אינטגרל בנפרד ומחברים.");
  let sum = 0;
  const forms: (Expr | null)[] = [];
  const names: string[] = [];
  zones.forEach((z, k) => {
    const U = between(z.from, z.to, 0.41);
    const gs = z.parts.map((p): Expr => {
      const point: Env = { [u]: U, [w]: between(sideAt(p.low, u, U), sideAt(p.high, u, U), 0.53) };
      const g = partialIntegral(f, w, p.low, p.high, point);
      const good = g && [0.12, 0.37, 0.58, 0.86].every((t) => {
        const V = between(z.from, z.to, t);
        const n = quad((W) => evaluate(f, { [u]: V, [w]: W }), sideAt(p.low, u, V), sideAt(p.high, u, V));
        return Math.abs(evaluate(g, { [u]: V }) - n) < 1e-7 * (1 + Math.abs(n));
      });
      if (!good) {
        const never = [0.73, 1.3].every((t) => nonElementary(substitute(f, u, constant(t)), w));
        throw new Stuck(`ל-$\\int ${inBrackets(f)}${d(w)}$ ${never ? "**אין קדומה אלמנטרית**" : "לא מצאתי קדומה"}`);
      }
      const p0 = toPoly(g, u);
      const F0 = primitive(f, w, point);
      const raw = F0 && typeof p.low !== "number" && typeof p.high !== "number" ? bin("-", substitute(F0, w, p.high), substitute(F0, w, p.low)) : g;
      let nice = isNothing(g) ? num(0) : (p0 && oneTerm(raw, p0, u)) ?? (p0 ? fromPoly(p0, u) : tidy(upright(g)));
      if (!hasVariable(nice) && isLong(tex(nice)) && typeof p.low !== "number") {
        // (1 − 1/e)/2 and not 0.3161
        const F = primitive(f, w, point);
        const far = typeof p.high === "number" ? null : p.high;
        const exactG = F && far && exactly(bin("-", substitute(F, w, far), substitute(F, w, p.low)));
        if (exactG && Math.abs(evaluate(exactG, {}) - evaluate(g, {})) < 1e-9) nice = exactG;
      }
      const F = primitive(f, w, point);
      const bracket = F ? `\\left[${tex(tidyIn(F, point))}\\right]_{${letter(w)}=${sideTex(p.low)}}^{${letter(w)}=${sideTex(p.high)}}=` : "";
      notes.say(`${many && k + 1 ? `אינטגרל ${zones.length > 1 ? k + 1 : ""}: ` : ""}האינטגרל הפנימי לפי $${letter(w)}$. מתייחסים אל $${letter(u)}$ כאל קבוע`, `\\int_{${sideTex(p.low)}}^{${sideTex(p.high)}} ${inBrackets(f)}${d(w)}=${bracket}${tex(nice)}`);
      return nice;
    });
    const g = gs.length > 1 ? tidy(total(gs)) : gs[0];
    const n = quad((x) => evaluate(g, { [u]: x }), z.from, z.to);
    const poly = toPoly(g, u);
    const alone = poly && oneTerm(g, poly, u, 1);
    const found = alone ? alone : !hasVariable(g) && !fraction(evaluate(g, {})) ? bin("*", g, variable(u)) : poly ? fromPoly([0, ...poly.map((c, i) => c / (i + 1))], u) : integrate(g, u)?.F ?? null;
    const end = (v: number, side: 1 | -1) => {
      if (!found) return NaN;
      const direct = Number.isFinite(v) ? evaluate(found, { [u]: v }) : NaN;
      const l = Number.isFinite(direct) ? direct : limitOf(found, u, Number.isFinite(v) ? { at: v, side } : { at: v });
      return typeof l === "number" ? l : NaN;
    };
    const v = end(z.to, -1) - end(z.from, 1);
    if (!found || !(Math.abs(v - n) < 1e-7 * (1 + Math.abs(n)))) throw new Stuck(`ל-$\\int ${inBrackets(g)}${d(u)}$ ${!found && nonElementary(g, u) ? "**אין קדומה אלמנטרית**" : "לא מצאתי קדומה"}`);
    const limited = (x: number) => {
      const l = limitOf(found, u, { at: x });
      return typeof l === "number" ? l : NaN;
    };
    const place = (x: number) => (Number.isFinite(x) && Number.isFinite(evaluate(found, { [u]: x })) ? substitute(found, u, constant(x)) : Number.isFinite(x) || !found ? null : constant(clean(limited(x))));
    const [hi, lo] = [place(z.to), place(z.from)];
    const form = hi && lo ? bin("-", hi, lo) : null;
    forms.push(form);
    const name = zones.length > 1 ? `I_{${k + 1}}=` : "";
    names.push(`I_{${k + 1}}`);
    notes.say(`האינטגרל החיצוני לפי $${letter(u)}$`, `${name}\\int_{${endTex(z.from)}}^{${endTex(z.to)}} ${inBrackets(g)}${d(u)}=\\left[${tex(found)}\\right]_{${endTex(z.from)}}^{${endTex(z.to)}}${writes(v, form)}`);
    sum += v;
  });
  if (zones.length > 1) notes.say("מחברים", `${names.join("+")}${writes(sum, forms.every(Boolean) ? total(forms as Expr[]) : null)}`);
  return { value: sum, form: forms.every(Boolean) ? exactly(total(forms as Expr[])) : null };
}
/** cos(−v) = cos v */
const upright = (e: Expr): Expr => {
  if (e.t === "neg") return { t: "neg", a: upright(e.a) };
  if (e.t === "bin") return bin(e.op, upright(e.a), upright(e.b));
  if (e.t !== "call") return e;
  const [a] = e.args;
  return e.fn === "cos" && a.t === "neg" ? upright(call("cos", a.a)) : { ...e, args: e.args.map(upright) };
};
/** C·uᵏ with an exact C, (e − 1/e)/2 for one, when the usual form has a long decimal. `more` 1: its antiderivative. */
function oneTerm(g: Expr, p: readonly number[], u: string, more: 0 | 1 = 0): Expr | null {
  const ks = p.flatMap((c, k) => (Math.abs(c) > 1e-12 ? [k] : []));
  if (ks.length !== 1 || !ks[0] || !isLong(tex(constant(p[ks[0]] / (ks[0] * more + 1))))) return null;
  const C = exactly(substitute(g, u, num(1)));
  if (!C || isLong(tex(C)) || Math.abs(evaluate(C, {}) - p[ks[0]]) > 1e-9) return null;
  const k = ks[0] + more;
  const power = k === 1 ? variable(u) : bin("^", variable(u), num(k));
  return bin("*", (more && exactly(bin("/", C, num(k)))) || C, power);
}
const tidyIn = (F: Expr, point: Env) => {
  const s = simplify(F, point);
  return tex(s).length <= tex(F).length ? s : F;
};

/** The value with numbers only. */
export function numeric(f: Expr, { outer: u, inner: w, zones }: Plan): number {
  return zones.reduce((s, z) => s + z.parts.reduce((q, p) => q + quad((U) => quad((W) => evaluate(f, { [u]: U, [w]: W }), sideAt(p.low, u, U), sideAt(p.high, u, U)), z.from, z.to), 0), 0);
}

export function doubleIntegral(f: Expr, R: Region, order: "auto" | "given" | "other"): DoubleResult {
  checkRegion(R);
  const notes = new Notes();
  const own = planOf(R);
  const zones = swap(R);
  const other: Plan | null = zones && { outer: own.inner, inner: own.outer, zones };
  notes.say("התחום", `D=\\left\\{(x,y):\\ ${describe(own)[0]}\\right\\}`);
  if (order === "other" && !other) throw new Error("לא הצלחתי להפוך את הגבולות, ולכן אי אפשר להחליף כאן את סדר האינטגרציה");
  const check = numeric(f, own);
  if (!Number.isFinite(check)) throw new Error("האינטגרל לא התכנס, או שהפונקציה לא מוגדרת בחלק מהתחום");
  const ways = order === "given" ? [own] : order === "other" ? [other!] : [own, ...(other ? [other] : [])];
  const reasons: string[] = [];
  for (const plan of ways) {
    const mark = notes.steps.length;
    if (plan === own) notes.say("רושמים כאינטגרל נשנה", `\\iint_D ${inBrackets(f)}\\,dA=${iterated(f, plan)}`);
    else {
      for (const s of exchange(plan)) notes.tell(s);
      notes.say("האינטגרל בסדר ההפוך", `\\iint_D ${inBrackets(f)}\\,dA=${iterated(f, plan)}`);
    }
    const start = notes.steps.length;
    try {
      const { value, form } = run(f, plan, notes);
      return { steps: notes.steps, value, form, verified: Math.abs(value - check) < 1e-6 * (1 + Math.abs(check)), outer: plan.outer };
    } catch (e) {
      if (!(e instanceof Stuck)) throw e;
      reasons.push(e.message);
      notes.steps.length = plan === own ? start : mark;
      if (plan === own && other && order === "auto") notes.tell(`${e.message}, ולכן **מחליפים את סדר האינטגרציה**.`);
    }
  }
  const P = order === "auto" ? asPolar(R) : null;
  if (P) {
    try {
      const polar = polarIntegral(f, P);
      if (polar.verified && Math.abs(polar.value - check) < 1e-6 * (1 + Math.abs(check))) {
        if (other) notes.steps.pop();
        notes.tell(`${[...new Set(reasons)].join(", וגם ")}. התחום מתאים לקואורדינטות קוטביות, ולכן **עוברים אליהן**.`);
        return { ...polar, steps: [...notes.steps, ...polar.steps] };
      }
    } catch {
      // the numeric value is still shown
    }
  }
  if (order === "auto" && other) notes.steps.pop();
  notes.tell(`${reasons.join(".\n")}.`);
  notes.say("הערך המספרי", `\\iint_D ${inBrackets(f)}\\,dA${equalsTo(check)}`);
  return { steps: notes.steps, value: check, verified: false, note: `${reasons.length > 1 ? "בשני הסדרים" : "בסדר הזה"} אין לכלי קדומה, ולכן הערך חושב מספרית.`, outer: R.outer };
}

/** How the bounds of the other order are read from the drawing. */
const exchange = ({ outer: u, inner: w, zones }: Plan): string[] =>
  zones.map((z) => `עבור $${u}$ קבוע בין $${endTex(z.from)}$ ל-$${endTex(z.to)}$, $${w}$ נע ${z.parts.map((p) => `מ-$${sideTex(p.low)}$ עד $${sideTex(p.high)}$`).join(", וגם ")}.`);

/** Only the exchange of the order, for any f. */
export function swapSteps(R: Region): Step[] {
  const zones = swap(R);
  if (!zones) throw new Error("לא הצלחתי להפוך את הגבולות, ולכן אי אפשר להחליף כאן את סדר האינטגרציה");
  const notes = new Notes();
  const own = planOf(R);
  const other: Plan = { outer: own.inner, inner: own.outer, zones };
  notes.say("הסדר הנתון", iterated(null, own));
  notes.say("קוראים מהגבולות את התחום, ומציירים אותו", describe(own)[0]);
  const w = own.inner;
  for (const s of [R.low, R.high]) {
    if (typeof s === "number" || !hasVariable(s)) continue;
    const back = [...new Set(zones.flatMap((z) => z.parts.flatMap((p) => [p.low, p.high])).filter((c) => typeof c !== "number" && hasVariable(c) && [0.3, 0.7].some((t) => zones.some((z) => {
      const W = between(z.from, z.to, t);
      return Math.abs(sideAt(s, R.outer, sideAt(c, w, W)) - W) < 1e-7;
    }))).map(sideTex))];
    if (back.length) notes.say(`מבודדים את $${R.outer}$ מהגבול`, `${w}=${tex(s)}\\ \\Rightarrow\\ ${R.outer}=${back.join("\\ \\lor\\ " + R.outer + "=")}`);
  }
  for (const s of exchange(other)) notes.tell(s);
  if (zones.length > 1) notes.tell("הגבול מתחלף באמצע, ולכן מפצלים לסכום של אינטגרלים.");
  notes.say("הסדר ההפוך", `${iterated(null, own)}=${iterated(null, other)}`);
  return notes.steps;
}

// ---------- polar coordinates ----------

/** a ≤ θ ≤ b, and r between two functions of θ. */
export interface PolarRegion {
  a: number;
  b: number;
  low: Side;
  high: Side;
}
const theta = variable("θ");
const radius = variable("r");

/** c·v² */
const squareOf = (t: Expr): { c: number; name: string } | null => {
  const { c, items } = factorsOf(t);
  return items.length === 1 && items[0].power === 2 && items[0].base.t === "var" ? { c, name: items[0].base.name } : null;
};
/** f(r cosθ, r sinθ), with x² + y² = r² and x² − y² = r² cos2θ. */
export function polarize(f: Expr, right = false): Expr {
  const cos = call("cos", theta);
  const sin = call("sin", theta);
  const go = (e: Expr): Expr => {
    if (e.t === "var") return e.name === "x" ? bin("*", radius, cos) : e.name === "y" ? bin("*", radius, sin) : e;
    if (e.t === "neg") return { t: "neg", a: go(e.a) };
    if (e.t === "call") {
      const [a] = e.args;
      // arctan(y/x) = θ on the right side of the plane, ln r² = 2 ln r
      if (right && e.fn === "atan" && a.t === "bin" && a.op === "/" && a.a.t === "var" && a.a.name === "y" && a.b.t === "var" && a.b.name === "x") return theta;
      const args = e.args.map(go);
      if (e.fn === "ln") {
        const q = factorsOf(args[0]);
        if (q.c === 1 && q.items.length === 1 && q.items[0].base.t === "var" && q.items[0].base.name === "r") return scaled(q.items[0].power, call("ln", radius));
      }
      return { ...e, args };
    }
    if (e.t !== "bin") return e;
    if (e.op === "+" || e.op === "-") {
      const all = termsOf(e);
      const of = (v: string) => all.findIndex((t) => squareOf(t)?.name === v);
      const [i, j] = [of("x"), of("y")];
      if (i >= 0 && j >= 0) {
        const [p, q] = [squareOf(all[i])!.c, squareOf(all[j])!.c];
        const square = bin("^", radius, num(2));
        const rest = all.filter((_, k) => k !== i && k !== j).map(go);
        if (Math.abs(p - q) < 1e-12) return total([scaled(p, square), ...rest]);
        if (Math.abs(p + q) < 1e-12) return total([scaled(p, bin("*", square, call("cos", scaled(2, theta)))), ...rest]);
      }
    }
    return bin(e.op, go(e.a), go(e.b));
  };
  return simplify(go(f), { r: 1.3, "θ": 0.6 });
}

/** f(x + a, y + b) */
const moved = (f: Expr, [a, b]: readonly [number, number]) => tidy(substitute(substitute(f, "x", bin("+", variable("x"), constant(a))), "y", bin("+", variable("y"), constant(b))));

/** `centre`: r and θ are measured from there, for a circle that isn't around the origin. */
export function polarIntegral(f: Expr, P: PolarRegion, centre: readonly [number, number] = [0, 0]): DoubleResult {
  if (!(P.a < P.b) || P.b - P.a > 2 * Math.PI + 1e-9) throw new Error("הזווית צריכה לגדול, ולא ביותר מסיבוב שלם");
  for (let i = 1; i < 40; i++) {
    const t = P.a + ((P.b - P.a) * i) / 40;
    const [l, h] = [sideAt(P.low, "θ", t), sideAt(P.high, "θ", t)];
    if (Number.isNaN(l) || Number.isNaN(h)) throw new Error("אחד הגבולות של r לא מוגדר בכל הטווח של הזווית");
    if (l < -1e-9 || l > h + 1e-9) throw new Error("צריך 0 ≤ r, והגבול התחתון של r צריך להיות קטן מהעליון");
  }
  const away = centre.some(Boolean);
  const from = (i: 0 | 1) => (centre[i] ? `${endTex(centre[i])}+` : "");
  const notes = new Notes();
  const plan: Plan = { outer: "θ", inner: "r", zones: [{ from: P.a, to: P.b, parts: [{ low: P.low, high: P.high }] }] };
  notes.say("עוברים לקואורדינטות קוטביות. היעקוביאן הוא $r$", `x=${from(0)}r\\cos\\theta,\\quad y=${from(1)}r\\sin\\theta,\\quad dx\\,dy=r\\,dr\\,d\\theta`);
  notes.say("התחום בקואורדינטות קוטביות", describe(plan)[0]);
  const g = away ? polarize(moved(f, centre)) : polarize(f, P.a >= -Math.PI / 2 - 1e-9 && P.b <= Math.PI / 2 + 1e-9);
  if (hasVariable(f)) notes.say(away ? "הפונקציה אחרי ההצבה" : "הפונקציה, לפי $x^2+y^2=r^2$", `f(x,y)=${tex(f)}=${tex(g)}`);
  const whole = tidyPolar(bin("*", g, radius));
  notes.say("כופלים ביעקוביאן", `\\iint_D ${inBrackets(f)}\\,dA=${iterated(whole, plan)}`);
  const check = numeric(whole, plan);
  if (!Number.isFinite(check)) throw new Error("האינטגרל לא התכנס, או שהפונקציה לא מוגדרת בחלק מהתחום");
  const start = notes.steps.length;
  try {
    const { value, form } = run(whole, plan, notes);
    return { steps: notes.steps, value, form, verified: Math.abs(value - check) < 1e-6 * (1 + Math.abs(check)), outer: "θ" };
  } catch (e) {
    if (!(e instanceof Stuck)) throw e;
    notes.steps.length = start;
    notes.tell(`${e.message}.`);
    notes.say("הערך המספרי", `\\iint_D ${inBrackets(f)}\\,dA${equalsTo(check)}`);
    return { steps: notes.steps, value: check, verified: false, note: "אין לכלי קדומה, ולכן הערך חושב מספרית.", outer: "θ" };
  }
}
const tidyPolar = (e: Expr) => {
  const s = simplify(e, { r: 1.3, "θ": 0.6 });
  const t = tidy(s);
  return tex(t).length < tex(s).length ? t : s;
};

/** The same region in polar coordinates, when it's a part of a disc or a ring around the origin, or a disc that touches it. */
export function asPolar(R: Region): PolarRegion | null {
  if (![R.a, R.b].every(Number.isFinite) || typeof R.low === "number" || typeof R.high === "number") return null;
  const inside = (x: number, y: number) => {
    const [U, W] = R.outer === "x" ? [x, y] : [y, x];
    return U > R.a && U < R.b && W > sideAt(R.low, R.outer, U) && W < sideAt(R.high, R.outer, U);
  };
  const points: [number, number][] = [];
  const edge: [number, number][] = [];
  const add = (list: [number, number][], U: number, W: number) => list.push(R.outer === "x" ? [U, W] : [W, U]);
  for (let i = 0; i <= 240; i++) {
    const U = R.a + ((R.b - R.a) * Math.min(0.999999, Math.max(1e-6, i / 240)));
    const [l, h] = [sideAt(R.low, R.outer, U), sideAt(R.high, R.outer, U)];
    if (!Number.isFinite(l + h)) return null;
    for (const t of [0, 1]) add(edge, U, l + t * (h - l));
    for (const t of [0.01, 0.2, 0.4, 0.6, 0.8, 0.99]) add(points, U, l + t * (h - l));
  }
  const far = Math.max(...edge.map(([x, y]) => Math.hypot(x, y)));
  const near = Math.min(...edge.map(([x, y]) => Math.hypot(x, y)));
  const around = inside(1e-4 * far, 1.3e-4 * far) && inside(-1e-4 * far, 1.3e-4 * far) && inside(1e-4 * far, -1.3e-4 * far) && inside(-1.2e-4 * far, -1e-4 * far);
  const step = Math.PI / 12;
  const candidates: { P: PolarRegion; holds: (x: number, y: number) => boolean }[] = [];
  const sector = (a: number, b: number, r0: number) => {
    const holds = (x: number, y: number) => {
      const r = Math.hypot(x, y);
      let t = Math.atan2(y, x);
      while (t < a - 1e-9) t += 2 * Math.PI;
      return r > r0 && r < far && t < b;
    };
    candidates.push({ P: { a, b, low: constant(r0), high: constant(snapped(far)) }, holds });
  };
  if (around) sector(0, 2 * Math.PI, 0);
  else {
    // the largest gap between the directions of the points is outside the sector
    const ts = points.map(([x, y]) => Math.atan2(y, x)).sort((p, q) => p - q);
    let [gap, at] = [ts[0] + 2 * Math.PI - ts[ts.length - 1], 0];
    ts.forEach((t, i) => {
      if (i && t - ts[i - 1] > gap) [gap, at] = [t - ts[i - 1], i];
    });
    let a = Math.round(ts[at] / step) * step;
    let b = Math.round(ts[(at + ts.length - 1) % ts.length] / step) * step;
    if (b <= a) b += 2 * Math.PI;
    if (a < -1e-9 && b - a > 1.01 * Math.PI) [a, b] = [a + 2 * Math.PI, b + 2 * Math.PI];
    sector(clean(a), clean(b), near < 0.02 * far ? 0 : snapped(near));
    for (const [cx, cy] of [[far / 2, 0], [-far / 2, 0], [0, far / 2], [0, -far / 2]]) {
      const [lo, hi] = cx > 0 ? [-Math.PI / 2, Math.PI / 2] : cx < 0 ? [Math.PI / 2, (3 * Math.PI) / 2] : cy > 0 ? [0, Math.PI] : [Math.PI, 2 * Math.PI];
      candidates.push({ P: { a: lo, b: hi, low: num(0), high: scaled(Math.sign(cx || cy) * snapped(far), call(cx ? "cos" : "sin", theta)) }, holds: (x, y) => Math.hypot(x - cx, y - cy) < far / 2 });
    }
  }
  for (const { P, holds } of candidates) {
    let bad = 0;
    let seen = 0;
    for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) {
      const [x, y] = [((i + 0.37) / 30 - 1) * far * 1.05, ((j + 0.61) / 30 - 1) * far * 1.05];
      const [p, q] = [inside(x, y), holds(x, y)];
      if (p || q) seen++;
      if (p !== q) bad++;
    }
    if (seen > 20 && bad === 0) return P;
  }
  return null;
}
const clean = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);
/** The number that was meant, when the edge was sampled a little inside. */
const snapped = (v: number) => {
  for (const k of [1, 2, 4, 3]) if (Math.abs(v * v * k - Math.round(v * v * k)) < 2e-4 * k) return Math.sqrt(Math.round(v * v * k) / k);
  return v;
};

/** The region, with one ray from the inner radius to the outer one. */
export function polarPicture(P: PolarRegion): Skeleton[] {
  const SIZE = 340;
  const finite = Number.isFinite(sideAt(P.high, "θ", (P.a + P.b) / 2));
  const ts = Array.from({ length: 121 }, (_, i) => P.a + ((P.b - P.a) * i) / 120);
  const r = (s: Side, t: number) => Math.max(0, Math.min(sideAt(s, "θ", t), finite ? 1e6 : 3));
  const at = (rad: number, t: number): [number, number] => [rad * Math.cos(t), rad * Math.sin(t)];
  const [lows, highs] = [P.low, P.high].map((s) => ts.map((t) => at(r(s, t), t)));
  const all = [...lows, ...highs, [0, 0] as [number, number]];
  const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  const k = SIZE / Math.max(x1 - x0, y1 - y0);
  const page = ([x, y]: [number, number]): [number, number] => [(x - x0) * k, (y1 - y) * k];
  const [ox, oy] = page([0, 0]);
  const [W, H] = [(x1 - x0) * k, (y1 - y0) * k];
  const mid = P.a + (P.b - P.a) * 0.15;
  const [p, q] = [page(at(r(P.low, mid), mid)), page(at(r(P.high, mid), mid))];
  const out: Skeleton[] = [
    path([...lows.map(page), ...[...highs].reverse().map(page), page(lows[0])], { color: "transparent", fill: "#a5d8ff", width: 1 }),
    line(-24, oy, W + 24, oy, { width: 1 }),
    line(ox, H + 24, ox, -24, { width: 1 }),
    text(W + 38, oy, "x", { size: 18 }),
    text(ox, -38, "y", { size: 18 }),
  ];
  if (finite) out.push(path(highs.map(page), { width: 2 }));
  if (lows.some((v) => Math.hypot(...v) > 1e-9)) out.push(path(lows.map(page), { width: 2 }));
  if (P.b - P.a < 2 * Math.PI - 1e-6) for (const i of [0, 120]) if (Math.hypot(highs[i][0] - lows[i][0], highs[i][1] - lows[i][1]) * k > 2) out.push(path([page(lows[i]), page(highs[i])], { width: 2 }));
  if (Math.hypot(p[0] - ox, p[1] - oy) > 3) out.push(path([[ox, oy], p], { color: "#868e96", width: 1, dashed: true }));
  out.push(path([p, q], { color: "#e03131", width: 4 }), text((p[0] + q[0]) / 2 + 12, (p[1] + q[1]) / 2 + 14, "r", { size: 18, color: "#e03131" }));
  const arcs = Array.from({ length: 13 }, (_, i) => page(at(34 / k, (mid * i) / 12)));
  if (Math.abs(mid) > 0.12) out.push(path(arcs, { color: "#2f9e44", width: 2 }), text(...page(at(52 / k, mid / 2)), "θ", { size: 18, color: "#2f9e44" }));
  return out;
}
