import { build, expOf, factorsOf, isExp, linear } from "../analysis/factors";
import { constant, degree, fromPoly, hasVariable, polyAdd, scaled, solveLinear, termsOf, total, trim, type Poly } from "../analysis/poly";
import { expand } from "../analysis/simplify";
import { bin, call, derive, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { exactly, flat, isNothing, tex } from "../multi/common";
import { fraction, isSum, isWhole, Notes, NoWay, splitSquare, surd, whole } from "../steps/common";
import { cost } from "../steps/derivative";
import { anti, type OdeSolution } from "./first";
import { depends, neat, valueOf } from "./forms";
import type { Second } from "./read";

/** a y'' + b y' + c y = g(x) with constant coefficients, and Euler's equation. */

export type Path = "guess" | "variation";
export const PATHS: Record<Path, string> = { guess: "ניחוש (מקדמים לא ידועים)", variation: "וריאציית הפרמטרים" };
const x = variable("x");
const [C1, C2] = [variable("C_1"), variable("C_2")];
const val = (e: Expr) => evaluate(e, {});
const POINTS = [0.35, 0.8, 1.25, 1.9, 2.6, -0.45, -1.1];

/** k·y', with the sign in front and without a 1. */
const term = (e: Expr, name: string, first = false) => {
  if (isNothing(e)) return "";
  const minus = e.t === "neg" || (e.t === "num" && e.v < 0);
  const size = minus ? scaled(-1, e) : e;
  const k = size.t === "num" && size.v === 1 ? "" : isSum(size) ? `\\left(${tex(size)}\\right)` : `${tex(size)} `;
  return `${minus ? "-" : first ? "" : "+"}${k}${name}`;
};
const sum = (parts: [Expr, string][]) => {
  let out = "";
  for (const [e, name] of parts) out += term(e, name, !out);
  return out || "0";
};
const equation = (a: Expr, b: Expr, c: Expr, g: Expr | string, v = "y") => `${sum([[a, `${v}''`], [b, `${v}'`], [c, v]])}=${typeof g === "string" ? g : tex(g)}`;
const inBrackets = (e: Expr) => (isSum(e) || e.t === "neg" ? `\\left(${tex(e)}\\right)` : tex(e));

/** e^{αx}, x^α … times something. */
const times = (a: Expr, b: Expr): Expr => (a.t === "num" && a.v === 1 ? b : b.t === "num" && b.v === 1 ? a : bin("*", a, b));

interface Roots { kind: "two" | "double" | "complex"; r1: Expr; r2: Expr; /** r = α ± iβ */ alpha: Expr; beta: Expr }
/** The roots of the characteristic equation, with the steps. */
function characteristic(p: Poly, notes: Notes, why: string): Roots {
  const q = whole(p);
  const [c, b, a] = q;
  const v = "r";
  notes.say(why, `${tex(fromPoly(q, v))}=0`);
  const D = b * b - 4 * a * c;
  const exact = isWhole(q);
  const half = (sign: number): Expr => {
    if (!exact) return constant((-b + sign * Math.sqrt(D)) / (2 * a));
    const [k, m] = splitSquare(D);
    return D === 0 ? constant(-b / (2 * a)) : surd(-b, sign * k, m, 2 * a);
  };
  const zero = num(0);
  if (Math.abs(D) < 1e-9) {
    const r = half(0);
    notes.say("שורש אחד כפול", `r_1=r_2=${tex(r)}`);
    return { kind: "double", r1: r, r2: r, alpha: r, beta: zero };
  }
  if (D > 0) {
    const [r1, r2] = [half(-1), half(1)].sort((s, t) => val(s) - val(t));
    notes.say("שני שורשים ממשיים שונים", `r_1=${tex(r1)},\\qquad r_2=${tex(r2)}`);
    return { kind: "two", r1, r2, alpha: zero, beta: zero };
  }
  const alpha = constant(-b / (2 * a));
  const beta = (() => {
    if (!exact) return constant(Math.sqrt(-D) / Math.abs(2 * a));
    const [k, m] = splitSquare(-D);
    return surd(0, k, m, Math.abs(2 * a));
  })();
  const i = beta.t === "num" && beta.v === 1 ? "i" : `${tex(beta)}\\,i`;
  notes.say("הדיסקרימיננטה שלילית: שורשים מרוכבים $\\alpha\\pm i\\beta$", `r=${val(alpha) === 0 ? "" : tex(alpha)}\\pm ${i}\\qquad \\alpha=${tex(alpha)},\\ \\beta=${tex(beta)}`);
  return { kind: "complex", r1: alpha, r2: alpha, alpha, beta };
}

const expX = (r: Expr): Expr => (Math.abs(val(r)) < 1e-12 ? num(1) : expOf(times(r, x).t === "bin" ? neat(bin("*", r, x)) : x));
const angle = (b: Expr) => neat(bin("*", b, x));

/** Two independent solutions of the homogeneous equation, and their combination as it is written. */
function basis(R: Roots, euler: boolean, notes: Notes, name: string): { y1: Expr; y2: Expr; yh: Expr } {
  const mix = (a: Expr, b: Expr) => bin("+", times2(C1, a), times2(C2, b));
  const lnx = call("ln", x);
  const power = (r: Expr): Expr => (euler ? neat(bin("^", x, r)) : expX(r));
  if (R.kind === "two") {
    const [y1, y2] = [power(R.r1), power(R.r2)];
    const yh = mix(y1, y2);
    notes.say(euler ? "שני פתרונות בלתי תלויים: $x^{r_1}$ ו-$x^{r_2}$" : "שני פתרונות בלתי תלויים: $e^{r_1x}$ ו-$e^{r_2x}$", `${name}=${tex(yh)}`);
    return { y1, y2, yh };
  }
  if (R.kind === "double") {
    const y1 = power(R.r1);
    const y2 = euler ? neat(bin("*", y1, lnx)) : times(x, y1);
    const yh = mix(y1, y2);
    notes.say(euler ? "שורש כפול: הפתרון השני מוכפל ב-$\\ln x$" : "שורש כפול: הפתרון השני מוכפל ב-$x$", `${name}=${tex(yh)}`);
    return { y1, y2, yh };
  }
  const front = power(R.alpha);
  const inside = euler ? neat(bin("*", R.beta, lnx)) : angle(R.beta);
  const [cos, sin] = [call("cos", inside), call("sin", inside)];
  const both = mix(cos, sin);
  const yh = front.t === "num" ? both : bin("*", front, both);
  notes.say(euler ? "פתרונות ממשיים: $x^{\\alpha}\\cos(\\beta\\ln x)$ ו-$x^{\\alpha}\\sin(\\beta\\ln x)$" : "פתרונות ממשיים: $e^{\\alpha x}\\cos\\beta x$ ו-$e^{\\alpha x}\\sin\\beta x$", `${name}=${tex(yh)}`);
  return { y1: times(front, cos), y2: times(front, sin), yh };
}
/** C₁ in front, also of a fraction: C₁/x. */
const times2 = (k: Expr, e: Expr): Expr => (e.t === "num" && e.v === 1 ? k : e.t === "bin" && e.op === "/" ? bin("/", times2(k, e.a), e.b) : bin("*", k, e));

// ---------- undetermined coefficients ----------

/** P(x) e^{αx} cos βx + Q(x) e^{αx} sin βx */
interface Group { alpha: number; beta: number; P: Poly; Q: Poly }
/** sin²x, sin x cos x and sinh x as sums of single waves and powers of e. */
export function singleWaves(g: Expr): Expr {
  const isWave = (e: Expr) => e.t === "call" && (e.fn === "sin" || e.fn === "cos");
  const open = (t: Expr): Expr[] => {
    const { c, items } = factorsOf(t);
    const hyper = items.find((i) => i.base.t === "call" && (i.base.fn === "sinh" || i.base.fn === "cosh") && i.power === 1);
    const less = (list: typeof items, extra: Expr[]) => extra.flatMap((e) => {
      const f = factorsOf(e);
      return open(build(c * f.c, [...list, ...f.items]));
    });
    if (hyper && hyper.base.t === "call") {
      const u = hyper.base.args[0];
      return less(items.filter((i) => i !== hyper), [scaled(0.5, expOf(u)), scaled(hyper.base.fn === "sinh" ? -0.5 : 0.5, expOf(neat(scaled(-1, u))))]);
    }
    const waves = items.filter((i) => isWave(i.base) && Number.isInteger(i.power) && i.power > 0);
    if (waves.reduce((s, i) => s + i.power, 0) < 2) return [t];
    const [first, second] = waves[0].power > 1 ? [waves[0], waves[0]] : waves;
    const rest = items.map((i) => ({ ...i, power: i.power - (i === first ? 1 : 0) - (i === second ? 1 : 0) })).filter((i) => i.power);
    const [p, q] = [first.base, second.base] as Extract<Expr, { t: "call" }>[];
    const [a, b] = [p.args[0], q.args[0]];
    const wave = (fn: string, k: number, e: Expr): Expr => {
      const inner = neat(e);
      if (isNothing(inner)) return num(fn === "cos" ? k : 0);
      const down = inner.t === "neg" || evaluate(inner, { x: 1 }) < 0;
      return scaled(down && fn === "sin" ? -k : k, call(fn, down ? neat(scaled(-1, inner)) : inner));
    };
    const [sum, gap] = [bin("+", a, b), bin("-", a, b)];
    const parts = p.fn === "sin" && q.fn === "sin" ? [wave("cos", 0.5, gap), wave("cos", -0.5, sum)] : p.fn === "cos" && q.fn === "cos" ? [wave("cos", 0.5, gap), wave("cos", 0.5, sum)] : [wave("sin", 0.5, sum), wave("sin", p.fn === "sin" ? 0.5 : -0.5, gap)];
    return less(rest, parts.filter((e) => !isNothing(e)));
  };
  return total(expand(g).flatMap(open));
}
/** The right side as such sums, or null when it isn't made of them. */
export function groupsOf(g: Expr): Group[] | null {
  const out: Group[] = [];
  for (const t of expand(g)) {
    const { c, items } = factorsOf(t);
    let [k, alpha, beta, wave, scale] = [0, 0, 0, "", c];
    for (const { base, power } of items) {
      const inner = isExp(base);
      if (base.t === "var" && base.name === "x" && Number.isInteger(power) && power >= 0) k += power;
      else if (inner) {
        const l = linear(inner, "x");
        if (!l) return null;
        const [m, s] = asLine(l, inner);
        alpha += power * s;
        scale *= Math.exp(power * m);
      } else if (base.t === "call" && (base.fn === "sin" || base.fn === "cos") && power === 1 && !wave) {
        const l = linear(base.args[0], "x");
        if (!l) return null;
        const [m, s] = asLine(l, base.args[0]);
        if (Math.abs(m) > 1e-12) return null;
        wave = base.fn;
        beta = Math.abs(s);
        if (s < 0 && wave === "sin") scale = -scale;
      } else return null;
    }
    let group = out.find((o) => Math.abs(o.alpha - alpha) < 1e-9 && Math.abs(o.beta - beta) < 1e-9);
    if (!group) out.push((group = { alpha, beta, P: [0], Q: [0] }));
    const part: Poly = [...Array<number>(k).fill(0), scale];
    if (wave === "sin") group.Q = polyAdd(group.Q, part);
    else group.P = polyAdd(group.P, part);
  }
  return out;
}
/** Constant and slope of a line, whatever order they come in. */
const asLine = (_: unknown, e: Expr): [number, number] => {
  const m = evaluate(e, { x: 0 });
  return [m, evaluate(e, { x: 1 }) - m];
};

const NAMES = ["A", "B", "D", "E", "F", "G", "H", "K", "L", "M"];
/** Polynomials whose coefficients are combinations of the letters: one list of numbers for each power. */
type Lettered = number[][];
const combine = (row: readonly number[]): Expr => total(row.map((c, i) => (Math.abs(c) < 1e-12 ? num(0) : scaled(c, variable(NAMES[i])))));
const lettered = (p: Lettered): Expr => {
  const parts: Expr[] = [];
  for (let k = p.length - 1; k >= 0; k--) {
    const c = combine(p[k]);
    if (c.t === "num" && c.v === 0) continue;
    const power = k === 0 ? null : k === 1 ? x : bin("^", x, num(k));
    if (!power) parts.push(c);
    else if (isSum(c)) parts.push(bin("*", c, power));
    else parts.push(c.t === "neg" ? { t: "neg", a: bin("*", c.a, power) } : bin("*", c, power));
  }
  return total(parts);
};

function guess(a: number, b: number, c: number, G: Group, notes: Notes, label: string): Expr | null {
  const wave = G.beta > 1e-12;
  const n = Math.max(degree(G.P), degree(G.Q), 0);
  const at = [a * (G.alpha ** 2 - G.beta ** 2) + b * G.alpha + c, 2 * a * G.alpha * G.beta + b * G.beta];
  const root = at.every((v) => Math.abs(v) < 1e-9);
  const s = !root ? 0 : !wave && Math.abs(2 * a * G.alpha + b) < 1e-9 ? 2 : 1;
  const count = (n + 1) * (wave ? 2 : 1);
  if (count > NAMES.length) return null;
  const rows = n + s + 1;
  const empty = (): Lettered => Array.from({ length: rows }, () => Array<number>(count).fill(0));
  // the letters go from the highest power down
  const start = (offset: number): Lettered => {
    const p = empty();
    for (let j = 0; j <= n; j++) p[s + n - j][offset + j] = 1;
    return p;
  };
  const [P, Q] = [start(0), wave ? start(n + 1) : empty()];
  const d = (p: Lettered): Lettered => p.map((_, k) => (p[k + 1] ?? []).map((v) => v * (k + 1))).map((r) => (r.length ? r : Array<number>(count).fill(0)));
  const add = (...list: [number, Lettered][]): Lettered => P.map((_, k) => Array.from({ length: count }, (_, i) => list.reduce((t, [m, p]) => t + m * p[k][i], 0)));
  const step = ([p, q]: [Lettered, Lettered]): [Lettered, Lettered] => [add([1, d(p)], [G.alpha, p], [G.beta, q]), add([1, d(q)], [G.alpha, q], [-G.beta, p])];
  const y0: [Lettered, Lettered] = [P, Q];
  const y1 = step(y0);
  const y2 = step(y1);
  const front = expX(constant(G.alpha));
  const [cos, sin] = [call("cos", angle(constant(G.beta))), call("sin", angle(constant(G.beta)))];
  const body = ([p, q]: [Lettered, Lettered]): Expr => (wave ? total([times0(lettered(p), cos), times0(lettered(q), sin)]) : lettered(p));
  const show = (y: [Lettered, Lettered]) => {
    const inner = body(y);
    return front.t === "num" ? tex(inner) : isSum(inner) ? `\\left(${tex(inner)}\\right)${tex(front)}` : `${tex(inner)} ${tex(front)}`;
  };
  const right = tex(total([times0(fromPoly(G.P, "x"), cos), times0(fromPoly(G.Q, "x"), sin)].map((e, i) => (wave ? e : i ? num(0) : fromPoly(G.P, "x")))));
  const shape = tex(front.t === "num" ? num(1) : front);
  const name = `$${wave ? `${G.alpha ? "\\alpha\\pm i\\beta" : "\\pm i\\beta"}=${G.alpha ? `${tex(constant(G.alpha))}` : ""}\\pm ${G.beta === 1 ? "" : tex(constant(G.beta))}i` : `r=${tex(constant(G.alpha))}`}$`;
  notes.say(
    s ? `${name} הוא ${s === 2 ? "שורש כפול" : "שורש"} של המשוואה האופיינית, ולכן הניחוש הרגיל מוכפל ב-$${s === 2 ? "x^{2}" : "x"}$` : `מנחשים פתרון מאותה צורה כמו אגף ימין: ${wave ? "גם סינוס וגם קוסינוס" : n ? `פולינום כללי ממעלה ${n}` : G.alpha ? "קבוע כפול האקספוננט" : "קבוע"}`,
    `${label}=${show(y0)}`,
  );
  if (show(y1) === "0") notes.say("הנגזרות מתאפסות", `${label}'=${label}''=0`);
  else {
    notes.say("גוזרים פעמיים", `${label}'=${show(y1)}`);
    notes.say("הנגזרת השנייה", `${label}''=${show(y2)}`);
  }
  const L: [Lettered, Lettered] = [0, 1].map((i) => add([a, y2[i]], [b, y1[i]], [c, y0[i]])) as [Lettered, Lettered];
  notes.say(front.t === "num" ? "מציבים במשוואה" : `מציבים במשוואה ומחלקים ב-$${shape}$`, `${tex(body(L))}=${right}`);
  const system: number[][] = [];
  const values: number[] = [];
  for (const [side, given] of [[L[0], G.P], ...(wave ? [[L[1], G.Q]] : [])] as [Lettered, Poly][]) for (let k = rows - 1; k >= 0; k--) {
    if (side[k].every((v) => Math.abs(v) < 1e-12) && Math.abs(given[k] ?? 0) < 1e-12) continue;
    system.push(side[k]);
    values.push(given[k] ?? 0);
  }
  if (system.length !== count) return null;
  const solved = solveLinear(system, values);
  if (!solved) return null;
  const lines = system.map((r, i) => `${tex(combine(r))}=${tex(constant(values[i]))}`);
  notes.say("משווים מקדמים", lines.length > 1 ? `\\begin{cases}${lines.join("\\\\")}\\end{cases}` : lines[0]);
  notes.say("פותרים", solved.map((v, i) => `${NAMES[i]}=${tex(constant(v))}`).join(",\\quad "));
  const poly = (p: Lettered): Poly => trim(p.map((r) => r.reduce((t, v, i) => t + v * solved[i], 0)).map((v) => (Math.abs(v) < 1e-12 ? 0 : v)));
  const [p, q] = [fromPoly(poly(P), "x"), fromPoly(poly(Q), "x")];
  const inner = wave ? total([times0(p, cos), times0(q, sin)]) : p;
  const terms = termsOf(inner);
  return front.t === "num" ? inner : terms.length === 1 ? spread(inner, front) : bin("*", inner, front);
}
const times0 = (p: Expr, w: Expr): Expr => (p.t === "num" && p.v === 0 ? p : p.t === "num" ? scaled(p.v, w) : p.t === "neg" && !isSum(p.a) ? { t: "neg", a: times(p.a, w) } : times(p, w));
/** (x²/2)·e^x with the number in front */
const spread = (e: Expr, front: Expr): Expr => {
  const { c, items } = factorsOf(e);
  return build(c, [...items, { base: front, power: 1 }]);
};

// ---------- variation of parameters ----------

const positiveX = (e: Expr): Expr => (e.t === "call" ? (e.fn === "abs" && e.args[0].t === "var" ? e.args[0] : { ...e, args: e.args.map(positiveX) }) : e.t === "neg" ? { t: "neg", a: positiveX(e.a) } : e.t === "bin" ? { ...e, a: positiveX(e.a), b: positiveX(e.b) } : e);

/** c·xᵏ, when e is one for x > 0: the Wronskian of Euler's equation. */
function asPower(e: Expr): Expr | null {
  const [w1, w2] = [1, 2].map((t) => evaluate(e, { x: t }));
  const k = Number(Math.log2(w2 / w1).toFixed(9));
  const out = scaled(w1, neat(bin("^", x, constant(k))));
  return [0.4, 1.7, 3.1].every((t) => Math.abs(evaluate(out, { x: t }) - evaluate(e, { x: t })) < 1e-8 * (1 + Math.abs(evaluate(e, { x: t })))) ? out : null;
}

function variation(a: Expr, g: Expr, y1: Expr, y2: Expr, notes: Notes, euler: boolean): Expr | null {
  const h = neat(bin("/", g, a));
  notes.say("מחפשים פתרון שבו הקבועים הם פונקציות", `y_p=u_1 y_1+u_2 y_2,\\qquad y_1=${tex(y1)},\\ y_2=${tex(y2)}`);
  if (!isNothing(bin("-", a, num(1)))) notes.aside("מחלקים במקדם של $y''$. אגף ימין החדש", `f(x)=${tex(h)}`);
  const [d1, d2] = [neat(derive(y1, "x")), neat(derive(y2, "x"))];
  notes.say("התנאים על $u_1'$ ו-$u_2'$", `\\begin{cases} u_1'\\cdot ${inBrackets(y1)}+u_2'\\cdot ${inBrackets(y2)}=0 \\\\ u_1'\\cdot ${inBrackets(d1)}+u_2'\\cdot ${inBrackets(d2)}=${tex(h)}\\end{cases}`);
  const raw = bin("-", bin("*", y1, d2), bin("*", y2, d1));
  const W = (euler && asPower(raw)) || neat(raw);
  notes.say("הוורונסקיאן", `W=y_1y_2'-y_2y_1'=${tex(W)}`);
  const [r1, r2] = [neat(scaled(-1, bin("/", bin("*", y2, h), W))), neat(bin("/", bin("*", y1, h), W))];
  notes.say("כלל קרמר", `u_1'=-\\frac{y_2 f}{W}=${tex(r1)},\\qquad u_2'=\\frac{y_1 f}{W}=${tex(r2)}`);
  const [u1, u2] = [r1, r2].map((r) => {
    const found = anti(r, "x");
    // Euler's equation is solved for x > 0
    return found && euler ? { ...found, F: neat(positiveX(found.F)) } : found;
  });
  if (!u1 || !u2) return null;
  const how = [...new Set([...u1.how, ...u2.how])];
  notes.say(`עושים אינטגרל${how.length ? ` (${how.join(", ")})` : ""}, בלי קבועים`, `u_1=${tex(u1.F)},\\qquad u_2=${tex(u2.F)}`);
  const whole = neat(bin("+", bin("*", u1.F, y1), bin("*", u2.F, y2)));
  // what is already in y_h
  const parts = termsOf(neat(whole).t === "bin" && isSum(whole) ? whole : flat(whole));
  const own = parts.filter((t) => ![y1, y2].some((y) => !depends(bin("/", t, y), "x")));
  const yp = own.length < parts.length && own.length ? total(own) : whole;
  notes.say("מציבים", `y_p=${tex(whole)}`);
  if (yp !== whole) notes.say("מחובר שהוא כפולה של $y_1$ או של $y_2$ כבר נמצא ב-$y_h$, ולכן משמיטים אותו", `y_p=${tex(yp)}`);
  return yp;
}

// ---------- the whole solution ----------

const isConst = (e: Expr) => !depends(e, "x");
/** Does y solve the equation for several values of the constants? */
function solves(Y: Expr, { a, b, c, g }: Second): boolean {
  const d1 = derive(Y, "x");
  const d2 = derive(d1, "x");
  let good = 0;
  for (const [p, q] of [[1.3, -0.7], [0, 0], [-2.1, 0.9]]) for (const t of POINTS) {
    const env = { x: t, C_1: p, C_2: q };
    const [l, r] = [evaluate(a, env) * evaluate(d2, env) + evaluate(b, env) * evaluate(d1, env) + evaluate(c, env) * evaluate(Y, env), evaluate(g, env)];
    if (!Number.isFinite(l) || !Number.isFinite(r)) continue;
    if (Math.abs(l - r) > 1e-6 * (1 + Math.abs(r) + Math.abs(evaluate(Y, env)))) return false;
    good++;
  }
  return good > 4;
}

export function solveSecond(e: Second, chosen: Path = "guess"): OdeSolution & { path: Path | null; paths: Path[] } {
  let { a, b, c, g } = e;
  const notes = new Notes();
  notes.say("המשוואה", e.source);
  let euler = false;
  if (![a, b, c].every(isConst)) {
    // after dividing: the same powers of x everywhere
    const k = [0, 1, 2, -1, -2].find((n) => {
      const by = bin("^", x, num(n));
      return isConst(bin("*", by, bin("/", a, bin("^", x, num(2))))) && isConst(bin("*", by, bin("/", b, x))) && isConst(bin("*", by, c));
    });
    if (k === undefined) {
      const same = [b, c, g].map((q) => neat(bin("/", q, a)));
      if (!same.slice(0, 2).every(isConst)) throw new NoWay("המקדמים תלויים ב-x. הכלי פותר מקדמים קבועים, או משוואת אוילר: ax²y''+bxy'+cy=g(x). כשהמקדמים פולינומים אפשר לבחור למעלה ב\"טור חזקות\"");
      [a, b, c, g] = [num(1), ...same] as [Expr, Expr, Expr, Expr];
      notes.say("מחלקים במקדם של $y''$", equation(a, b, c, g));
    } else {
      euler = true;
      if (k) [a, b, c, g] = [a, b, c, g].map((q) => neat(bin("*", bin("^", x, num(k)), q))) as [Expr, Expr, Expr, Expr];
      if (k) notes.say(`כופלים ב-$${tex(neat(bin("^", x, num(k))))}$`, equation(a, b, c, g));
      notes.tell("זו משוואת אוילר: ליד כל נגזרת עומדת החזקה המתאימה של $x$. פותרים עבור $x>0$.");
    }
  }
  const zero = isNothing(g);
  if (!zero) notes.say("קודם המשוואה ההומוגנית", equation(a, b, c, num(0)));
  const [A, B, Cc] = euler ? [neat(bin("/", a, bin("^", x, num(2)))), neat(bin("/", b, x)), c].map(val) : [a, b, c].map(val);
  const R = euler
    ? characteristic([Cc, B - A, A], notes, `מציבים $y=x^{r}$. אז $xy'=r x^{r}$ ו-$x^2y''=r(r-1)x^{r}$, ומחלקים ב-$x^{r}$`)
    : characteristic([Cc, B, A], notes, "מציבים $y=e^{rx}$ ומחלקים ב-$e^{rx}$. זו המשוואה האופיינית");
  const { y1, y2, yh } = basis(R, euler, notes, zero ? "y" : "y_h");
  const single = zero || euler ? g : singleWaves(g);
  const groups = zero || euler ? null : groupsOf(single);
  const paths: Path[] = zero ? [] : groups ? ["guess", "variation"] : ["variation"];
  let yp: Expr | null = null;
  let path: Path | null = zero ? null : paths.includes(chosen) ? chosen : paths[0];
  if (!zero) {
    notes.say("עכשיו פתרון פרטי אחד של המשוואה המלאה", equation(a, b, c, g));
    const byGuess = () => {
      const found: Expr[] = [];
      if (!groupsOf(g)) notes.say("כותבים את אגף ימין כסכום, בעזרת זהויות", `${tex(g)}=${tex(single)}`);
      if (groups!.length > 1) notes.tell("אגף ימין הוא סכום, ולכן מחפשים פתרון פרטי לכל מחובר בנפרד ומחברים (סופרפוזיציה).");
      for (const [i, G] of groups!.entries()) {
        const one = guess(A, B, Cc, G, notes, groups!.length > 1 ? `y_{p${i + 1}}` : "y_p");
        if (!one) return null;
        found.push(one);
      }
      const all = total(found);
      notes.say("הפתרון הפרטי", `y_p=${tex(all)}`);
      return all;
    };
    const byVariation = () => variation(a, g, y1, y2, notes, euler);
    yp = notes.attempt(path === "guess" ? byGuess : byVariation);
    if (!yp && path === "variation" && paths.includes("guess")) {
      yp = notes.attempt(byGuess);
      path = "guess";
    } else if (!yp && path === "guess") {
      yp = notes.attempt(byVariation);
      path = "variation";
    }
    if (!yp) throw new NoWay("לא נמצא פתרון פרטי: האינטגרלים של וריאציית הפרמטרים לא אלמנטריים, או שהכלי לא מכיר אותם. אפשר לראות את הפתרון ההומוגני אם כותבים 0 באגף ימין.");
  }
  const general = yp ? bin("+", yh, yp) : yh;
  if (yp) notes.say("הפתרון הכללי הוא סכום: $y=y_h+y_p$", `y=${tex(yh)}+${tex(yp)}`.replace(/\+-/g, "-"));
  const verified = solves(general, { ...e, a, b, c, g });
  const out = { steps: notes.steps, verified, general: [general], path, paths };
  if (!e.conditions.length) return out;
  if (e.conditions.length === 1) return { ...out, note: "במשוואה מסדר שני צריך שני תנאים כדי למצוא את שני הקבועים." };
  return withConditions(e, out, y1, y2, yp ?? num(0), general, notes, euler ? null : R);
}

function withConditions(e: Second, out: OdeSolution & { path: Path | null; paths: Path[] }, y1: Expr, y2: Expr, yp: Expr, general: Expr, notes: Notes, R: Roots | null) {
  const slope = derive(general, "x");
  if (e.conditions.some((c) => c.order === 1)) notes.say("גוזרים את הפתרון הכללי", `y'=${tex(cleanSlope(y1, y2, yp, slope, R))}`);
  const rows = e.conditions.map(({ order, at, value }) => {
    const put = (f: Expr) => valueOf(substitute(order ? derive(f, "x") : f, "x", at));
    const p = put(yp);
    return { m: [put(y1), put(y2)], p, r: valueOf(bin("-", value, p)), name: `y${order ? "'" : ""}(${tex(at)})=${tex(value)}` };
  });
  if (rows.some((r) => ![...r.m, r.r].every((v) => Number.isFinite(val(v))))) return { ...out, note: "אי אפשר להציב את התנאים: הפתרון לא מוגדר בנקודה." };
  const line = (r: (typeof rows)[number]) => `${sum([[r.m[0], "C_1"], [r.m[1], "C_2"]])}${isNothing(r.p) ? "" : term(r.p, "").trimEnd() || (val(r.p) > 0 ? "+1" : "-1")}=${tex(e.conditions[rows.indexOf(r)].value)}`;
  notes.say(`מציבים את התנאים $${rows.map((r) => r.name).join(",\\ ")}$`, `\\begin{cases}${rows.map(line).join("\\\\")}\\end{cases}`);
  const [[p, q], [s, t]] = rows.map((r) => r.m);
  const [u, v] = rows.map((r) => r.r);
  const det = val(p) * val(t) - val(q) * val(s);
  if (Math.abs(det) < 1e-10) {
    const free = Math.abs(val(p) * val(v) - val(s) * val(u)) < 1e-9 && Math.abs(val(q) * val(v) - val(t) * val(u)) < 1e-9;
    notes.tell(free ? "שתי המשוואות תלויות, ולכן יש אינסוף פתרונות שמקיימים את התנאים." : "אין קבועים שמקיימים את שתי המשוואות, ולכן אין פתרון לבעיית השפה.");
    return { ...out, note: "אלה תנאי שפה (בשתי נקודות שונות). משפט הקיום והיחידות לא חל עליהם." };
  }
  const D = exactly(bin("-", bin("*", p, t), bin("*", q, s))) ?? constant(det);
  const solve = (top: Expr, value: number) => {
    const top1 = exactly(top);
    const nice = constant(value);
    const forms = [nice, ...(top1 ? [neat(bin("/", top1, D)), bin("/", top1, D)] : [])].filter((f) => Math.abs(val(f) - value) < 1e-9 * (1 + Math.abs(value))).map((f): Expr => (f.t === "bin" && f.op === "/" && f.a.t === "num" && f.a.v < 0 ? { t: "neg", a: { ...f, a: num(-f.a.v) } } : f));
    return forms.sort((k, l) => cost(k) - cost(l))[0];
  };
  const c1 = solve(bin("-", bin("*", u, t), bin("*", q, v)), (val(u) * val(t) - val(q) * val(v)) / det);
  const c2 = solve(bin("-", bin("*", p, v), bin("*", s, u)), (val(p) * val(v) - val(s) * val(u)) / det);
  notes.say("פותרים", `C_1=${tex(c1)},\\qquad C_2=${tex(c2)}`);
  const particular = finish(general, y1, y2, yp, c1, c2);
  notes.say("הפתרון שמקיים את התנאים", `y=${tex(particular)}`);
  return { ...out, particular };
}
/** y' term by term. A long form is better than a wrong grouping. */
function cleanSlope(y1: Expr, y2: Expr, yp: Expr, raw: Expr, R: Roots | null): Expr {
  const d = (e: Expr) => neat(derive(e, "x"));
  const front = (k: Expr, e: Expr): Expr => {
    if (isNothing(e)) return num(0);
    if (!hasVariable(e)) return scaled(val(e), k);
    if (isSum(e)) return bin("*", k, e);
    const { c, items } = factorsOf(e);
    return scaled(c, times2(k, build(1, items)));
  };
  if (R?.kind === "complex" && !isNothing(R.alpha)) {
    // e^{αx}((αC₁ + βC₂)cos βx + (αC₂ − βC₁)sin βx)
    const u = angle(R.beta);
    const by = (k: Expr, c: Expr) => (k.t === "num" || k.t === "neg" ? scaled(val(k), c) : times(k, c));
    const inside = bin("+", bin("*", total([by(R.alpha, C1), by(R.beta, C2)]), call("cos", u)), bin("*", bin("-", by(R.alpha, C2), by(R.beta, C1)), call("sin", u)));
    return total([bin("*", expX(R.alpha), inside), ...(isNothing(yp) ? [] : [d(yp)])]);
  }
  const out = total([front(C1, d(y1)), front(C2, d(y2)), ...(isNothing(yp) ? [] : [d(yp)])]);
  const env = { x: 0.7, C_1: 1.3, C_2: -0.4 };
  return Math.abs(evaluate(out, env) - evaluate(raw, env)) < 1e-8 ? out : raw;
}
function finish(general: Expr, y1: Expr, y2: Expr, yp: Expr, c1: Expr, c2: Expr): Expr {
  const product = (k: Expr, y: Expr): Expr => {
    if (isNothing(k)) return num(0);
    if (!hasVariable(y)) return k;
    const f = factorsOf(y);
    const v = val(k);
    return fraction(v) ? build(v * f.c, f.items) : v < 0 && k.t === "neg" ? { t: "neg", a: times(k.a, y) } : times(k, y);
  };
  const apart = total([product(c1, y1), product(c2, y2), yp]);
  const inPlace = substitute(substitute(general, "C_1", c1), "C_2", c2);
  const forms = [apart, neat(apart), ...(isNothing(c1) || isNothing(c2) ? [] : [neat(inPlace)])];
  const ok = (f: Expr) => POINTS.every((t) => {
    const [l, r] = [evaluate(f, { x: t }), evaluate(inPlace, { x: t })];
    return !Number.isFinite(r) || Math.abs(l - r) < 1e-7 * (1 + Math.abs(r));
  });
  return forms.filter(ok).sort((p, q) => cost(p) - cost(q))[0] ?? inPlace;
}
