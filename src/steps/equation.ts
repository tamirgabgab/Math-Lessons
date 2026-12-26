import { isArc, solveArcs } from "./arcs";
import { expand } from "../analysis/simplify";
import { build, collect, factorsOf, isExp, itemExpr } from "../analysis/factors";
import { constant, degree, fromPoly, hasVariable, polyAt, polyDivide, polyMul, scaled, termsOf, toPoly, toRational, total, trim, type Poly } from "../analysis/poly";
import { bin, call, derive, evaluate, neg, num, substitute, variable, type Expr } from "../investigate/expr";
import { findRoots } from "../investigate/numeric";
import { at, close, fraction, isolate, isSum, isWhole, isZero, list, Notes, NoWay, parts, polyLcm, polySum, ratio, replacePart, rounded, isLong, samePoly, splitSquare, surd, tex, whole, writePoly, type Solved } from "./common";
import { sortRoots, writeSet, type Root } from "./sets";

/** Every number solves it. */
export const ALL = "all";
export type Found = Root[] | typeof ALL;

const root = (expr: Expr): Root => {
  const value = evaluate(expr, {});
  return isLong(tex(expr)) ? { expr: num(Number(value.toFixed(4))), value, approx: true } : { expr, value };
};
/** A tidy constant: whole numbers and roots are calculated, ln 3/ln 2 stays as it is. */
export function tidyConstant(e: Expr): Expr {
  const c = evaluate(e, {});
  const f = fraction(c, 400);
  if (f) return ratio(f[0], f[1]);
  if (parts(e, (x) => x.t === "call" && /^(ln|log|lg)$/.test(x.fn)).length) return e;
  return constant(c);
}
const letterFor = (v: string) => (v === "t" ? "u" : "t");
const rootsTex = (roots: readonly Root[], v: string) =>
  roots.length === 1 ? `${v}${roots[0].approx ? "\\approx " : "="}${tex(roots[0].expr)}` : roots.map((r, i) => `${v}_{${i + 1}}${r.approx ? "\\approx " : "="}${tex(r.expr)}`).join(",\\quad ");

// ---------- polynomials ----------

/** p = 0. The equation itself is already written. */
export function solvePoly(p0: Poly, v: string, notes: Notes): Found {
  const p = trim(p0);
  const x = variable(v);
  const n = degree(p);
  if (n < 0) return ALL;
  if (n === 0) return [];
  if (n === 1) {
    const r = root(isWhole(p) ? ratio(-p[0], p[1]) : tidyConstant(constant(-p[0] / p[1])));
    if (p[1] !== 1 && p[0] !== 0) notes.say("מבודדים את הנעלם", `${tex(fromPoly([0, p[1]], v))}=${tex(constant(-p[0]))}`);
    notes.say(p[1] === 1 || p[0] === 0 ? "מבודדים את הנעלם" : `מחלקים ב-$${tex(constant(p[1]))}$`, `${v}=${tex(r.expr)}`);
    return [r];
  }
  const low = p.findIndex((c) => c !== 0);
  if (low > 0) {
    const rest = p.slice(low);
    if (degree(rest) === 0) {
      notes.say("חזקה שווה לאפס רק כשהבסיס אפס", `${v}=0`);
      return [root(num(0))];
    }
    const common = low === 1 ? v : `${v}^{${low}}`;
    notes.say("מוציאים גורם משותף", `${common}\\left(${writePoly(rest, v)}\\right)=0`);
    notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", `${v}=0\\ \\lor\\ ${writePoly(rest, v)}=0`);
    const more = solvePoly(rest, v, notes);
    return more === ALL ? ALL : sortRoots([root(num(0)), ...more]);
  }
  // only one power: ax^n + c = 0
  if (p.slice(1, n).every((c) => c === 0)) {
    const c = -p[0] / p[n];
    notes.say("מבודדים את החזקה", `${v}^{${n}}=${tex(constant(c))}`);
    return takeRoot(x, n, constant(c), v, notes);
  }
  if (n === 2) return quadratic(p, v, notes);
  // a quadratic in x^k
  if (n % 2 === 0 && p.every((c, i) => c === 0 || i % (n / 2) === 0)) {
    const k = n / 2;
    const t = letterFor(v);
    const q = [p[0], p[k], p[n]];
    notes.say(`מציבים $${t}=${v}^{${k}}$`, `${writePoly(q, t)}=0`);
    const ts = quadratic(q, t, notes);
    if (ts === ALL) return ALL;
    return back(bin("^", x, num(k)), ts, v, notes);
  }
  if (isWhole(p)) {
    const r = rationalRoot(p);
    if (r) {
      const divisor: Poly = r[1] === 1 ? [-r[0], 1] : [-r[0], r[1]];
      const { quotient } = polyDivide(p, divisor);
      const q = quotient.map((c) => Math.round(c * 1e9) / 1e9);
      const value = tex(ratio(r[0], r[1]));
      notes.say(`מנחשים שורש: $${v}=${value}$ מאפס את הפולינום, ולכן הוא מתחלק ב-$${writePoly(divisor, v)}$`, `\\left(${writePoly(divisor, v)}\\right)\\left(${writePoly(q, v)}\\right)=0`);
      notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", `${v}=${value}\\ \\lor\\ ${writePoly(q, v)}=0`);
      const more = solvePoly(q, v, notes);
      return more === ALL ? ALL : sortRoots([root(ratio(r[0], r[1])), ...more]);
    }
  }
  return numeric(fromPoly(p, v), num(0), v, notes);
}

function rationalRoot(p: Poly): [number, number] | null {
  const divisors = (n: number) => Array.from({ length: Math.min(200, Math.abs(n)) }, (_, i) => i + 1).filter((d) => n % d === 0);
  if (Math.abs(p[0]) > 1e6 || Math.abs(p[p.length - 1]) > 1e4) return null;
  for (const q of divisors(p[p.length - 1])) for (const d of divisors(p[0])) for (const s of [1, -1]) if (Math.abs(polyAt(p, (s * d) / q)) < 1e-7) return [s * d, q];
  return null;
}

function quadratic(p0: Poly, v: string, notes: Notes): Found {
  const p = trim(p0);
  const [c, b, a] = p;
  if (b === 0 || c === 0) return solvePoly(p, v, notes);
  const d = b * b - 4 * a * c;
  const w = (x: number) => (x < 0 ? `\\left(${tex(constant(x))}\\right)` : tex(constant(x)));
  if (d < -1e-12) {
    notes.say("הדיסקרימיננטה שלילית, ולכן אין פתרון ממשי", `\\Delta=${w(b)}^2-4\\cdot ${w(a)}\\cdot ${w(c)}=${tex(constant(d))}<0`);
    return [];
  }
  const formula = `${v}_{1,2}=\\frac{${b < 0 ? `-\\left(${tex(constant(b))}\\right)` : `-${tex(constant(b))}`}\\pm\\sqrt{${w(b)}^2-4\\cdot ${w(a)}\\cdot ${w(c)}}}{2\\cdot ${w(a)}}`;
  if (Math.abs(d) < 1e-12) {
    const r = root(tidyConstant(constant(-b / (2 * a))));
    notes.say("נוסחת השורשים. הדיסקרימיננטה היא אפס, ולכן יש פתרון אחד", `${formula}=${tex(r.expr)}`);
    return [r];
  }
  let roots: Root[];
  let middle: string;
  if (isWhole(p)) {
    const [k, m] = splitSquare(d);
    const under = m === 1 ? String(k) : `${k === 1 ? "" : k}\\sqrt{${m}}`;
    middle = `\\frac{${-b}\\pm ${under}}{${2 * a}}`;
    roots = [surd(-b, -k, m, 2 * a), surd(-b, k, m, 2 * a)].map(root);
  } else {
    middle = `\\frac{${tex(constant(-b))}\\pm\\sqrt{${tex(constant(d))}}}{${tex(constant(2 * a))}}`;
    roots = [-1, 1].map((s) => root(tidyConstant(constant((-b + s * Math.sqrt(d)) / (2 * a)))));
  }
  notes.say("נוסחת השורשים", `${formula}=${middle}`);
  roots = sortRoots(roots);
  notes.say("הפתרונות", rootsTex(roots, v));
  return roots;
}

/** g(x)^n = c, for a constant c. */
function takeRoot(g: Expr, n: number, c: Expr, v: string, notes: Notes): Found {
  const value = evaluate(c, {});
  const inside = tex(g);
  if (Math.abs(value) < 1e-12) return next([num(0)]);
  const r = tidyConstant(n === 2 ? call("sqrt", num(Math.abs(value))) : num(Math.abs(value) ** (1 / n)));
  const pretty = close(evaluate(r, {}) ** n, Math.abs(value)) && r.t !== "num" ? r : Number.isInteger(evaluate(r, {})) ? r : n === 2 ? r : call("nroot", constant(Math.abs(value)), num(n));
  if (n % 2) return next([value < 0 ? neg(pretty) : pretty]);
  if (value < 0) {
    notes.say("חזקה זוגית לא יכולה להיות שלילית, ולכן אין פתרון ממשי", `${tex(bin("^", g, num(n)))}=${tex(c)}<0`);
    return [];
  }
  notes.say("מוציאים שורש. יש שתי אפשרויות", `${inside}=\\pm ${tex(pretty)}`);
  if (g.t === "var") return [neg(pretty), pretty].map(root);
  return next([neg(pretty), pretty], true);
  function next(values: Expr[], said = false): Found {
    if (g.t === "var") {
      notes.say("מוציאים שורש", `${v}=${tex(values[0])}`);
      return values.map(root);
    }
    if (!said) notes.say("מוציאים שורש", `${inside}=${tex(values[0])}`);
    return union(values.map((y, i) => {
      if (values.length > 1) notes.say(i ? "האפשרות השנייה" : "האפשרות הראשונה", `${inside}=${tex(y)}`);
      return solveIt(g, y, v, notes);
    }));
  }
}

const union = (all: Found[]): Found => (all.some((x) => x === ALL) ? ALL : sortRoots((all as Root[][]).flat()));

/** From the values of t = g(x) back to x. */
function back(g: Expr, ts: readonly Root[], v: string, notes: Notes, letter = letterFor(v)): Found {
  return union(ts.map((t) => {
    notes.say(`חוזרים מ-$${letter}$ ל-$${v}$`, `${tex(g)}=${tex(t.expr)}`);
    return solveIt(g, t.expr, v, notes);
  }));
}

// ---------- everything else ----------

const isRootNode = (x: Expr) => x.t === "call" && (x.fn === "sqrt" || x.fn === "cbrt" || x.fn === "nroot") && hasVariable(x);
export const isLog = (x: Expr) => x.t === "call" && /^(ln|lg|log)$/.test(x.fn) && hasVariable(x);
export const isPower = (x: Expr) => (x.t === "bin" && x.op === "^" && !hasVariable(x.a) && hasVariable(x.b)) || (x.t === "call" && x.fn === "exp" && hasVariable(x));
const isAbs = (x: Expr) => x.t === "call" && x.fn === "abs" && hasVariable(x);
const isWave = (x: Expr) => x.t === "call" && /^(a?(sin|cos|tan)|cot|sinh|cosh|tanh)$/.test(x.fn) && hasVariable(x);
export const baseOf = (x: Expr): Expr => (isExp(x) ? { t: "const", name: "e" } : (x as Extract<Expr, { t: "bin" }>).a);
export const exponentOf = (x: Expr): Expr => isExp(x) ?? (x as Extract<Expr, { t: "bin" }>).b;
export const logBase = (x: Expr): Expr => { const c = x as Extract<Expr, { t: "call" }>; return c.fn === "lg" ? num(10) : c.fn === "log" && c.args[1] ? c.args[0] : { t: "const", name: "e" }; };
export const logInside = (x: Expr): Expr => { const c = x as Extract<Expr, { t: "call" }>; return c.args[1] ?? c.args[0]; };

/** L = R. The equation itself is already written. The result may hold numbers that don't fit, which are checked at the end. */
export function solveIt(L: Expr, R: Expr, v: string, notes: Notes): Found {
  if (!hasVariable(L) && !hasVariable(R)) return close(evaluate(L, {}), evaluate(R, {})) ? ALL : [];
  if (!hasVariable(L)) return solveIt(R, L, v, notes);
  if (L.t === "var" && !hasVariable(R)) return [root(tidyConstant(R))];
  if (L.t === "neg" && !hasVariable(R)) {
    const r = tidyConstant(neg(R));
    notes.say("כופלים ב-$-1$", `${tex(L.a)}=${tex(r)}`);
    return solveIt(L.a, r, v, notes);
  }

  // a product that equals zero
  if (isZero(R)) {
    const positive = factorsOf(L).items.filter((i) => isPower(i.base));
    const items = factorsOf(L).items.filter((i) => i.power > 0 && hasVariable(i.base) && !isPower(i.base));
    if (positive.length && !(factorsOf(L).items.length === 1 && isSum(L))) {
      const left = items.map((i) => `${tex(i.base)}=0`);
      notes.say(`$${tex(itemExpr(positive[0]))}$ תמיד חיובי ולא מתאפס${left.length ? ", ולכן הגורם השני שווה לאפס" : ""}`, left.length ? list(left) : `${tex(itemExpr(positive[0]))}>0`);
      return union(items.map((i) => solveIt(i.base, num(0), v, notes)));
    }
    if (items.length > 1 || (items.length === 1 && (items[0].power !== 1 || factorsOf(L).items.length > 1))) {
      const alone = items.map((i) => tex(i.base));
      notes.say(items.length > 1 ? "מכפלה שווה לאפס כשאחד הגורמים שווה לאפס" : factorsOf(L).items.length > 1 ? "שבר שווה לאפס כשהמונה שווה לאפס" : "חזקה שווה לאפס כשהבסיס שווה לאפס", list(alone.map((x) => `${x}=0`)));
      return union(items.map((i) => {
        if (items.length > 1 && i.base.t !== "var") notes.say("פותרים כל גורם בנפרד", `${tex(i.base)}=0`);
        return solveIt(i.base, num(0), v, notes);
      }));
    }
  }

  const [l, r] = [toPoly(L, v), toPoly(R, v)];
  // (x − 1)² = 9
  if (!hasVariable(R)) {
    const f = factorsOf(L);
    const [item] = f.items;
    if (f.items.length === 1 && isSum(item.base) && Number.isInteger(item.power) && item.power > 1) {
      const c = tidyConstant(bin("/", R, constant(f.c)));
      if (Math.abs(f.c - 1) > 1e-12) notes.say(`מחלקים ב-$${tex(constant(f.c))}$`, `${tex(itemExpr(item))}=${tex(c)}`);
      return takeRoot(item.base, item.power, c, v, notes);
    }
  }
  if (l && r && degree(l) === 1 && !hasVariable(R) && !fraction(evaluate(R, {}))) return linearIn(l, R, v, notes);
  if (l && r) {
    const exact = notes.attempt(() => constantQuadratic(L, R, v, notes));
    if (exact) return exact;
    const open = /\\left\(/.test(tex(L) + tex(R));
    return polynomials(l, r, v, notes, open);
  }
  const D = bin("-", L, R);
  if (toRational(D, v)) return fractions(L, R, v, notes);

  const [abs, roots, logs, powers] = [isAbs, isRootNode, isLog, isPower].map((test) => parts(D, test));
  if (parts(D, isWave).length) {
    const arcs = parts(D, isWave).every(isArc) ? notes.attempt(() => solveArcs(L, R, v, notes, solveIt)) : null;
    if (arcs) return arcs;
    const t = substitution(D, v, notes);
    if (t) return t;
    throw new NoWay("למשוואה טריגונומטרית יש כלי משלה: \"משוואות וזהויות טריגונומטריות\"");
  }
  if (abs.length) return absolute(L, R, abs, v, notes);
  const found =
    (powers.length && !logs.length && !roots.length ? notes.attempt(() => exponential(L, R, powers, v, notes)) : null) ??
    (logs.length && !powers.length && !roots.length ? notes.attempt(() => logarithmic(L, R, logs, v, notes)) : null) ??
    notes.attempt(() => commonFactor(D, v, notes)) ??
    notes.attempt(() => substitution(D, v, notes)) ??
    (roots.length && !logs.length && !powers.length ? notes.attempt(() => radical(L, R, roots, v, notes)) : null);
  if (found) return found;
  // (2x + 1)^(2/3) = 4. A power that isn't whole needs a positive base
  const f = factorsOf(L);
  if (!hasVariable(R) && f.items.length === 1 && !Number.isInteger(f.items[0].power) && !roots.length) {
    const { base, power } = f.items[0];
    const q = fraction(power, 12);
    const c = evaluate(R, {}) / f.c;
    if (q && c > 0) {
      const y = tidyConstant(num(c ** (1 / power)));
      notes.say(`מעלים בחזקת $${tex(ratio(q[1], q[0]))}$`, `${tex(base)}=${tex(y)}`);
      return solveIt(base, y, v, notes);
    }
  }
  return numeric(L, R, v, notes);
}

/** ax + b = c, for a constant such as e² that is kept as it is. */
function linearIn(l: Poly, c: Expr, v: string, notes: Notes): Found {
  const [b, a] = l;
  const right = b === 0 ? c : b < 0 ? bin("+", c, constant(-b)) : bin("-", c, constant(b));
  const x = a === 1 ? right : a === -1 ? tidySum(neg(right), v) : a < 0 ? scaled(1 / a, right) : Number.isInteger(a) ? bin("/", right, num(a)) : scaled(1 / a, right);
  notes.say("מבודדים את הנעלם", `${v}=${tex(x)}`);
  return [root(x)];
}

/** Constants added up: the fractions become one number, and e² or ln 2 stay as they are. */
function constants(list: readonly Expr[]): Expr {
  const all = list.flatMap((x) => termsOf(x));
  const plain = (x: Expr) => !!fraction(evaluate(x, {}), 400);
  const sum = all.filter(plain).reduce((s, x) => s + evaluate(x, {}), 0);
  const rest = [...all.filter((x) => !plain(x)), constant(sum)];
  // 36 − 4e² and not −4e² + 36
  return total([...rest.filter((x) => evaluate(x, {}) > 0), ...rest.filter((x) => evaluate(x, {}) < 0)]);
}

/** x² + x = e²: a constant that isn't a fraction stays inside the root as it is. */
function constantQuadratic(L: Expr, R: Expr, v: string, notes: Notes): Root[] | null {
  const of: Expr[][] = [[], [], []];
  for (const t of expand(bin("-", L, R))) {
    const f = factorsOf(t);
    const own = f.items.find((i) => hasVariable(i.base));
    if (own && (own.base.t !== "var" || ![1, 2].includes(own.power) || f.items.some((i) => i !== own && hasVariable(i.base)))) return null;
    of[own?.power ?? 0].push(build(f.c, f.items.filter((i) => i !== own)));
  }
  const [c, b, a] = of.map(constants);
  const values = [c, b, a].map((x) => evaluate(x, {}));
  const known = (x: number) => fraction(x, 400);
  if (!known(values[2]) || !values[2] || values.slice(0, 2).every((x) => known(x) || known(x * x))) return null;
  if (values[2] < 0) return constantQuadratic(R, L, v, notes);
  if ([c, b].some((x) => isLong(tex(x)))) return null;
  const [k, kb] = [ratio(...known(values[2])!), known(values[1])];
  const x = variable(v);
  const line = total([scaled(values[2], bin("^", x, num(2))), ...(values[1] ? [kb ? scaled(values[1], x) : bin("*", b, x)] : []), c]);
  notes.say("מעבירים את הכול לאגף אחד", `${tex(line)}=0`);
  const inside = constants([kb ? constant(values[1] ** 2) : bin("^", b.t === "neg" ? b.a : b, num(2)), ...termsOf(c).map((t) => scaled(-4 * values[2], t))]);
  const d = evaluate(inside, {});
  const w = (e: Expr) => (e.t === "neg" || isSum(e) || (e.t === "num" && e.v < 0) ? `\\left(${tex(e)}\\right)` : tex(e));
  if (d < -1e-12) {
    notes.say("הדיסקרימיננטה שלילית, ולכן אין פתרון ממשי", `\\Delta=${tex(inside)}<0`);
    return [];
  }
  const start = constants(termsOf(neg(b)));
  const low = scaled(2, k);
  const over = (top: Expr): Expr => (evaluate(low, {}) === 1 ? top : bin("/", top, low));
  if (d < 1e-12) {
    const e = over(start);
    notes.say("הדיסקרימיננטה היא אפס, ולכן יש פתרון אחד", `${v}=${tex(e)}`);
    return [{ expr: e, value: evaluate(e, {}) }];
  }
  const S = call("sqrt", inside);
  const both = (s: number) => over(isZero(start) ? scaled(s, S) : bin(s > 0 ? "+" : "-", start, S));
  notes.say("נוסחת השורשים", `${v}_{1,2}=\\frac{-${w(b)}\\pm\\sqrt{${w(b)}^2-4\\cdot ${w(k)}\\cdot ${w(c)}}}{2\\cdot ${w(k)}}`);
  const roots = sortRoots([-1, 1].map((s) => ({ expr: both(s), value: evaluate(both(s), {}) })));
  notes.say("הפתרונות", rootsTex(roots, v));
  return roots;
}

function polynomials(l0: Poly, r0: Poly, v: string, notes: Notes, open = false): Found {
  let [l, r] = [l0, r0];
  if (degree(polySum([l, r.map((c) => -c)])) < 1) {
    const c = polySum([l, r.map((x) => -x)])[0] ?? 0;
    const none = Math.abs(c) < 1e-12;
    notes.say("אחרי כינוס איברים הנעלם מצטמצם", none ? "0=0" : `${tex(constant(c))}=0`);
    return none ? ALL : [];
  }
  // no fractions: x/2 + x/3 = 5 is 3x + 2x = 30
  const q = [...l, ...r].map((c) => fraction(c, 1000)).reduce<number | null>((m, f) => (m && f ? (m * f[1]) / gcdOf(m, f[1]) : null), 1);
  const ready = [l, r].some((p) => degree(p) < 1) && [l, r].some((p) => degree(p) > 1 && p.filter((c) => c !== 0).length === 1 && p[p.length - 1] === 1);
  if (q && q > 1 && !ready) {
    [l, r] = [l, r].map((p) => p.map((c) => Math.round(c * q)));
    notes.say(`כופלים ב-$${q}$ כדי להיפטר מהשברים`, `${writePoly(l, v)}=${writePoly(r, v)}`);
    open = false;
  }
  const p = trim(polySum([l, r.map((c) => -c)]));
  const n = degree(p);
  const opening = open ? "פותחים סוגריים, " : "";
  if (n === 1) {
    if (open) notes.say("פותחים סוגריים", `${writePoly(l, v)}=${writePoly(r, v)}`);
    const s = p[1] < 0 ? -1 : 1;
    if ((degree(l) > 0 && degree(r) > 0) || l[0] !== 0) notes.say("מעבירים אגפים ומכנסים איברים דומים", `${writePoly([0, s * p[1]], v)}=${tex(constant(-s * p[0]))}`);
    const x = root(isWhole(whole(p)) ? ratio(-whole(p)[0], whole(p)[1]) : tidyConstant(constant(-p[0] / p[1])));
    if (Math.abs(p[1]) !== 1) notes.say(`מחלקים ב-$${tex(constant(s * p[1]))}$`, `${v}=${tex(x.expr)}`);
    return [x];
  }
  const ordered = whole(p);
  if (degree(r) < 1 && l.slice(1, -1).every((c) => c === 0) && l[0] === 0 && r[0]) return solvePoly(ordered, v, notes); // x² = 9
  if (!(degree(r) < 0 && samePoly(l, ordered)) || open) notes.say(`${opening}מעבירים את הכול לאגף אחד`, `${writePoly(ordered, v)}=0`);
  return solvePoly(ordered, v, notes);
}

/** x²eˣ − eˣ = 0 is eˣ(x² − 1) = 0. */
function commonFactor(D: Expr, v: string, notes: Notes): Found | null {
  const terms = termsOf(D).map((t) => factorsOf(t));
  if (terms.length < 2) return null;
  const common = terms[0].items.map((i) => {
    const same = terms.map((t) => t.items.find((j) => JSON.stringify(j.base) === JSON.stringify(i.base))?.power ?? 0);
    return { base: i.base, power: Math.min(...same) };
  }).filter((i) => i.power >= 1 && Number.isInteger(i.power) && hasVariable(i.base));
  if (!common.length) return null;
  const rest = total(terms.map((t) => build(t.c, t.items.map((i) => ({ ...i, power: i.power - (common.find((c) => JSON.stringify(c.base) === JSON.stringify(i.base))?.power ?? 0) })).filter((i) => i.power !== 0))));
  const product = bin("*", build(1, common), rest);
  notes.say("מוציאים גורם משותף", `${tex(product)}=0`);
  return solveIt(product, num(0), v, notes);
}

/** Fractions with the variable in a denominator. */
function fractions(L: Expr, R: Expr, v: string, notes: Notes): Found {
  const side = (e: Expr) => termsOf(e).map((t) => toRational(t, v)!).map(([n, d]) => {
    const f = fraction(d[d.length - 1]);
    return f && degree(d) === 0 ? ([n.map((c) => c / d[0]), [1]] as [Poly, Poly]) : ([n, d] as [Poly, Poly]);
  });
  const join = (list: [Poly, Poly][]) => list.reduce<[Poly, Poly][]>((out, [n, d]) => {
    const same = out.find(([, e]) => samePoly(e, d));
    if (same) same[0] = trim(polySum([same[0], n]));
    else out.push([n, d]);
    return out;
  }, []);
  const [ls, rs] = [join(side(L)), join(side(R))];
  const all = [...ls, ...rs];
  const common = all.map(([, d]) => d).filter((d) => degree(d) > 0).reduce<Poly>((m, d) => polyLcm(m, d), [1]);
  const lifted = (list: [Poly, Poly][]) => list.map(([n, d]) => [n, trim(polyDivide(common, d).quotient)] as const);
  const write = (list: [Poly, Poly][]) => {
    const terms = lifted(list).filter(([n]) => degree(n) >= 0).map(([n, k]) => degree(k) === 0 ? fromPoly(n.map((c) => c * k[0]), v) : [n, k].every((p) => p.filter((c) => c).length === 1) ? fromPoly(polyMul(n, k), v) : degree(n) === 0 ? scaled(n[0], fromPoly(k, v)) : bin("*", fromPoly(k, v), fromPoly(n, v)));
    return terms.length ? tex(total(terms)) : "0";
  };
  notes.say(`כופלים במכנה המשותף $${tex(factored(common, v))}$`, `${write(ls)}=${write(rs)}`);
  const sum = (list: [Poly, Poly][]) => trim(polySum(lifted(list).map(([n, k]) => polyMul(n, k))));
  return polynomials(sum(ls), sum(rs), v, notes);
}

/** A polynomial as a product, when its roots are rational. */
export function factored(p: Poly, v: string): Expr {
  let rest = whole(p);
  const lead = p[p.length - 1] / rest[rest.length - 1];
  const items: { base: Expr; power: number }[] = [];
  const add = (q: Poly) => {
    const base = fromPoly(q, v);
    const same = items.find((i) => JSON.stringify(i.base) === JSON.stringify(base));
    if (same) same.power++;
    else items.push({ base, power: 1 });
  };
  while (degree(rest) > 1) {
    const r = rest[0] === 0 ? ([0, 1] as const) : isWhole(rest) ? rationalRoot(rest) : null;
    if (!r) break;
    const q: Poly = [-r[0] + 0, r[1]];
    add(q);
    rest = polyDivide(rest, q).quotient.map((c) => Math.round(c * 1e9) / 1e9 + 0);
  }
  if (degree(rest) > 0) add(rest);
  const out = items.sort((a, b) => Number(b.base.t === "var") - Number(a.base.t === "var")).map(itemExpr).reduce<Expr>((a, b) => bin("*", a, b), num(1));
  return scaled(lead * (degree(rest) === 0 ? rest[0] : 1), out);
}

/** The variable appears only inside one part, or in a part and its powers: t is put in its place. */
function substitution(D: Expr, v: string, notes: Notes): Found | null {
  const t = letterFor(v);
  const tryPart = (g: Expr, E: Expr): Found | null => {
    if (parts(E, (x) => x.t === "var" && x.name === v).length) return null;
    const sides = toRational(E, t);
    if (!sides || degree(sides[0]) < 2 && degree(sides[1]) < 1) return null;
    const p = degree(sides[1]) < 1 ? whole(sides[0]) : null;
    notes.say(`מציבים $${t}=${tex(g)}$`, `${p ? writePoly(p, t) : tex(E)}=0`);
    const ts = p ? solvePoly(p, t, notes) : fractions(E, num(0), t, notes);
    if (ts === ALL) return ALL;
    const allowed = ts.filter((r) => {
      const sign = isRootNode(g) || isAbs(g) ? r.value >= 0 : isPower(g) ? r.value > 0 : true;
      if (!sign) notes.say(`$${tex(g)}$ לא יכול להיות ${isPower(g) ? "אפס או שלילי" : "שלילי"}, ולכן הערך הזה נפסל`, `${t}=${tex(r.expr)}\\ \\times`);
      return sign;
    });
    return back(g, allowed, v, notes, t);
  };
  // √x with x: x = t²
  for (const g of parts(D, isRootNode)) {
    const c = g as Extract<Expr, { t: "call" }>;
    if (c.args[0].t !== "var") continue;
    const n = c.fn === "sqrt" ? 2 : c.fn === "cbrt" ? 3 : evaluate(c.args[1], {});
    const found = tryPart(g, substitute(replacePart(D, g, variable(t)), v, bin("^", variable(t), num(n))));
    if (found) return found;
  }
  for (const g of parts(D, (x) => (x.t === "call" || isPower(x)) && hasVariable(x))) {
    const found = tryPart(g, replacePart(D, g, variable(t)));
    if (found) return found;
  }
  return null;
}

function absolute(L: Expr, R: Expr, abs: Expr[], v: string, notes: Notes): Found {
  const D = bin("-", L, R);
  if (abs.length === 1) {
    const alone = isolate(D, abs[0]);
    const inside = (abs[0] as Extract<Expr, { t: "call" }>).args[0];
    if (!alone) return substitution(D, v, notes) ?? numeric(L, R, v, notes);
    const g = tidySum(scaled(-1 / alone.c, total(alone.rest)), v);
    notes.say("מבודדים את הערך המוחלט", `${tex(abs[0])}=${tex(g)}`);
    if (!hasVariable(g) && evaluate(g, {}) < 0) {
      notes.say("ערך מוחלט לא יכול להיות שלילי", `${tex(abs[0])}=${tex(g)}<0`);
      return [];
    }
    return split(inside, g);
  }
  if (abs.length === 2 && termsOf(D).length === 2) {
    const [a, b] = abs.map((x) => (x as Extract<Expr, { t: "call" }>).args[0]);
    const [p, q] = [isolate(D, abs[0]), isolate(D, abs[1])];
    if (p && q && close(p.c, -q.c)) return split(a, b);
  }
  return numeric(L, R, v, notes);

  function split(f: Expr, g: Expr): Found {
    const minus = tidySum(neg(g), v);
    if (isZero(g)) return solveIt(f, num(0), v, notes);
    notes.say("מפרידים לשני מקרים", `${tex(f)}=${tex(g)}\\ \\lor\\ ${tex(f)}=${tex(minus)}`);
    return union([g, minus].map((y, i) => {
      if (hasVariable(g) || f.t !== "var") notes.say(i ? "המקרה השני" : "המקרה הראשון", `${tex(f)}=${tex(y)}`);
      return solveIt(f, y, v, notes);
    }));
  }
}
const tidySum = (e: Expr, v: string): Expr => {
  const p = toPoly(e, v);
  return p ? fromPoly(p, v) : collect(total(expand(e)), true);
};

// ---------- powers and logarithms ----------

/** log of a to the base b, when it is a simple fraction: 8 = 2³. */
export function powerIn(a: number, b: number): [number, number] | null {
  if (a <= 0 || b <= 0 || b === 1) return null;
  return fraction(Math.log(a) / Math.log(b), 12);
}
export const simplestBase = (values: number[]): number | null => {
  const wide = values.filter((x) => x > 0 && Math.abs(x - 1) > 1e-12);
  if (!wide.length) return null;
  if (wide.some((x) => Math.abs(x - Math.E) < 1e-12)) return wide.every((x) => powerIn(x, Math.E)) ? Math.E : null;
  for (let b = 2; b <= 100; b++) if (wide.every((x) => powerIn(x, b))) return b;
  return null;
};
export const constantBase = (b: number): Expr => (Math.abs(b - Math.E) < 1e-12 ? { t: "const", name: "e" } : constant(b));

function exponential(L: Expr, R: Expr, powers: Expr[], v: string, notes: Notes): Found | null {
  const D = bin("-", L, R);
  const terms = termsOf(collect(total(expand(D)), true));
  const single = (t: Expr) => {
    const f = factorsOf(t);
    if (!f.items.length) return { c: f.c, a: 1, g: num(0) as Expr };
    // a product of powers is one power of a common base
    if (!f.items.every((i) => isPower(i.base))) return null;
    if (f.items.length === 1) return { c: f.c, a: evaluate(baseOf(f.items[0].base), {}), g: tidySum(scaled(f.items[0].power, exponentOf(f.items[0].base)), v) };
    const b = simplestBase(f.items.map((i) => evaluate(baseOf(i.base), {})));
    if (!b) return null;
    return { c: f.c, a: b, g: tidySum(total(f.items.map((i) => { const [p, q] = powerIn(evaluate(baseOf(i.base), {}), b)!; return scaled((p / q) * i.power, exponentOf(i.base)); })), v) };
  };
  const all = terms.map(single);
  if (all.every(Boolean) && all.length === 2) {
    const [p, q] = all as { c: number; a: number; g: Expr }[];
    // c·a^g = d
    const [m, k] = q.a === 1 ? [p, q] : [q, p];
    if (k.a === 1) {
      const y = -k.c / m.c;
      const power = tex(bin("^", constantBase(m.a), m.g));
      const value = tidyConstant(constant(y));
      notes.say("מבודדים את החזקה", `${power}=${tex(value)}`);
      if (y <= 0) {
        notes.say("חזקה של בסיס חיובי היא תמיד חיובית, ולכן אין פתרון", `${power}>0`);
        return [];
      }
      const n = powerIn(y, m.a);
      const small = simplestBase([m.a, y]);
      if (n && (n[1] !== 1 || m.a < 1) && small) {
        const [[f, d], [k2, d2]] = [powerIn(m.a, small)!, powerIn(y, small)!];
        const g = tidySum(scaled(f / d, m.g), v);
        notes.say("כותבים את שני האגפים באותו בסיס", `${tex(constantBase(small))}^{${tex(g)}}=${tex(constantBase(small))}^{${tex(ratio(k2, d2))}}`);
        return equalExponents(g, ratio(k2, d2));
      }
      if (n) {
        if (n[0] !== 0 && !(n[0] === 1 && n[1] === 1)) notes.say("כותבים את שני האגפים באותו בסיס", `${power}=${tex(constantBase(m.a))}^{${tex(ratio(n[0], n[1]))}}`);
        else if (n[0] === 0) notes.say("כותבים את 1 כחזקת אפס", `${power}=${tex(constantBase(m.a))}^{0}`);
        return equalExponents(m.g, ratio(n[0], n[1]));
      }
      const log = Math.abs(m.a - Math.E) < 1e-12 ? call("ln", constant(y)) : bin("/", call("ln", constant(y)), call("ln", constant(m.a)));
      notes.say(Math.abs(m.a - Math.E) < 1e-12 ? "מפעילים ln על שני האגפים" : "מפעילים ln על שני האגפים ומחלקים", `${tex(m.g)}=${tex(log)}`);
      return solveLinearIn(m.g, log);
    }
    const base = simplestBase([p.a, q.a, ...(close(p.c, -q.c) ? [] : [-q.c / p.c])]);
    if (base) {
      const shift = powerIn(-q.c / p.c, base);
      if (shift) {
        const lift = (x: { a: number; g: Expr }, more: number) => { const [n, d] = powerIn(x.a, base)!; return tidySum(bin("+", scaled(n / d, x.g), constant(more)), v); };
        const [f, g] = [lift(p, 0), lift(q, shift[0] / shift[1])];
        const b = tex(constantBase(base));
        notes.say("כותבים את שני האגפים באותו בסיס", `${b}^{${tex(f)}}=${b}^{${tex(g)}}`);
        return equalExponents(f, g);
      }
    }
    if (-q.c / p.c > 0 && close(p.a, q.a)) {
      // e^(2x) = 2e^x
      const power = bin("^", constantBase(p.a), tidySum(bin("-", p.g, q.g), v));
      const right = constant(-q.c / p.c);
      notes.say(`מחלקים ב-$${tex(bin("^", constantBase(q.a), q.g))}$. החזקה תמיד חיובית, ולכן מותר`, `${tex(power)}=${tex(right)}`);
      return solveIt(power, right, v, notes);
    }
    if (-q.c / p.c > 0) {
      // different bases: f·ln a = g·ln b + ln c
      const lnOf = (a: number): Expr => (Math.abs(a - Math.E) < 1e-12 ? num(1) : call("ln", constant(a)));
      const [f, g] = [toPoly(p.g, v), toPoly(q.g, v)];
      const c = -q.c / p.c;
      if (!f || !g || degree(f) > 1 || degree(g) > 1) return null;
      const times = (x: Expr, y: Expr) => (x.t === "num" && x.v === 1 ? y : bin("*", isSum(x) ? x : x, y));
      const right = bin("*", q.g, lnOf(q.a));
      notes.say("הבסיסים שונים, לכן מפעילים ln על שני האגפים", `${tex(times(p.g, lnOf(p.a)))}=${tex(Math.abs(c - 1) < 1e-12 ? right : bin("+", right, lnOf(c)))}`);
      const [la, lb] = [Math.log(p.a), Math.log(q.a)];
      const [f1, f0, g1, g0] = [f[1] ?? 0, f[0], g[1] ?? 0, g[0]];
      const top = total([scaled(g0, lnOf(q.a)), scaled(-f0, lnOf(p.a)), ...(Math.abs(c - 1) < 1e-12 ? [] : [lnOf(c)])].filter((x) => !(x.t === "num" && x.v === 0) && Math.abs(evaluate(x, {})) > 1e-12));
      const bottom = total([scaled(f1, lnOf(p.a)), scaled(-g1, lnOf(q.a))].filter((x) => Math.abs(evaluate(x, {})) > 1e-12));
      const k = f1 * la - g1 * lb;
      if (Math.abs(k) < 1e-12) return null;
      const x = Math.abs(evaluate(top, {})) < 1e-12 ? num(0) : tidyConstant(bin("/", top, bottom));
      if (!isZero(x)) notes.say("מוציאים את הנעלם מחוץ לסוגריים", `${v}\\left(${tex(bottom)}\\right)=${tex(top)}`);
      notes.say("מבודדים את הנעלם", `${v}=${tex(x)}`);
      return [root(x)];
    }
    return [];
  }
  // several powers of one base: t = b^(kx)
  const values = powers.map((x) => evaluate(baseOf(x), {}));
  const base = simplestBase(values);
  const lines = powers.map((x) => toPoly(exponentOf(x), v));
  if (!base || lines.some((p) => !p || degree(p) > 1)) return null;
  const rates = powers.map((x, i) => { const [n, d] = powerIn(values[i], base)!; return { x, rate: (n / d) * lines[i]![1], shift: base ** ((n / d) * lines[i]![0]) }; });
  const unit = rates.map((r) => fraction(r.rate, 12)).reduce<[number, number] | null>((g, f) => (g && f ? [gcdOf(g[0] * f[1], f[0] * g[1]), g[1] * f[1]] : null), [0, 1]);
  if (!unit || !unit[0]) return null;
  const step = unit[0] / unit[1];
  const t = letterFor(v);
  const E = rates.reduce((e, { x, rate, shift }) => replacePart(e, x, scaled(1, bin("*", tidyConstant(constant(shift)), powerOfT(variable(t), Math.round(rate / step))))), D);
  const g = powers.find((_, i) => close(rates[i].rate, step) && close(rates[i].shift, 1)) ?? bin("^", constantBase(base), scaled(step, variable(v)));
  const sides = toRational(E, t);
  if (!sides) return null;
  if (powers.length > 1) notes.say("כותבים את כל החזקות בעזרת אותו ביטוי", list(rates.filter((r) => !close(r.rate, step) || !close(r.shift, 1)).map(({ x, rate, shift }) => {
    const k = Math.round(rate / step);
    return `${tex(x)}=${tex(scaled(1, bin("*", tidyConstant(constant(shift)), powerOfT(g, k))))}`;
  }), ",\\quad "));
  const p = degree(sides[1]) < 1 ? whole(sides[0]) : null;
  notes.say(`מציבים $${t}=${tex(g)}$, ולכן $${t}>0$`, `${p ? writePoly(p, t) : tex(E)}=0`);
  const ts = p ? solvePoly(p, t, notes) : fractions(E, num(0), t, notes);
  if (ts === ALL) return ALL;
  const good = ts.filter((r) => r.value > 0);
  const bad = ts.filter((r) => r.value <= 0);
  if (bad.length) notes.say(`$${tex(g)}$ תמיד חיובי, ולכן ${bad.length > 1 ? "הערכים האלה נפסלים" : "הערך הזה נפסל"}`, list(bad.map((r) => `${t}=${tex(r.expr)}\\ \\times`), ",\\quad "));
  return back(g, good, v, notes, t);

  function equalExponents(f: Expr, g: Expr): Found {
    notes.say("הבסיסים שווים, ולכן גם המעריכים שווים", `${tex(f)}=${tex(g)}`);
    return solveIt(f, g, v, notes);
  }
  function solveLinearIn(f: Expr, y: Expr): Found {
    if (f.t === "var") return [root(y)];
    const p = toPoly(f, v);
    if (!p || degree(p) !== 1) return solveIt(f, y, v, notes);
    const x = scaled(1 / p[1], p[0] === 0 ? y : bin("-", y, constant(p[0])));
    const clean = p[1] !== 1 && Number.isInteger(p[1]) ? bin("/", p[0] === 0 ? y : p[0] < 0 ? bin("+", y, constant(-p[0])) : bin("-", y, constant(p[0])), num(p[1])) : x;
    notes.say("מבודדים את הנעלם", `${v}=${tex(clean)}`);
    return [root(clean)];
  }
}
const powerOfT = (t: Expr, k: number): Expr => (k === 1 ? t : k === -1 ? bin("/", num(1), t) : k < 0 ? bin("/", num(1), bin("^", t, num(-k))) : bin("^", t, num(k)));
const gcdOf = (a: number, b: number): number => (b ? gcdOf(b, a % b) : Math.abs(a));

function logarithmic(L: Expr, R: Expr, logs: Expr[], v: string, notes: Notes): Found | null {
  const D = bin("-", L, R);
  const terms = termsOf(D);
  const read = terms.map((t) => {
    if (!hasVariable(t)) return { c: evaluate(t, {}), log: null };
    const f = factorsOf(t);
    return f.items.length === 1 && f.items[0].power === 1 && isLog(f.items[0].base) ? { c: f.c, log: f.items[0].base } : null;
  });
  if (!read.every(Boolean)) return null;
  const all = read as { c: number; log: Expr | null }[];
  const bases = logs.map((x) => logBase(x));
  if (bases.some(hasVariable)) return variableBase();
  const values = [...new Set(bases.map((b) => evaluate(b, {})))];
  const base = values.length === 1 ? values[0] : simplestBase(values);
  if (!base || base <= 0) return null;
  const B = constantBase(base);
  const log = (x: Expr): Expr => (Math.abs(base - Math.E) < 1e-12 ? call("ln", x) : base === 10 && logs.some((l) => (l as { fn: string }).fn === "lg") ? call("lg", x) : call("log", B, x));
  let items = all.filter((x) => x.log).map((x) => ({ c: x.c / (values.length > 1 ? Math.log(evaluate(logBase(x.log!), {})) / Math.log(base) : 1), f: logInside(x.log!) }));
  let k = -all.filter((x) => !x.log).reduce((s, x) => s + x.c, 0);
  if (values.length > 1) notes.say(`עוברים לבסיס $${tex(B)}$`, `${tex(total(items.map((i) => scaled(i.c, log(i.f)))))}=${tex(constant(k))}`);
  // whole coefficients, and the plus signs on the left
  const scale = items.map((i) => fraction(i.c, 24)).reduce<number | null>((m, f) => (m && f ? (m * f[1]) / gcdOf(m, f[1]) : null), 1);
  if (!scale) return null;
  const shared = items.map((i) => Math.round(i.c * scale)).reduce(gcdOf, 0);
  const factor = (scale / shared) * (items.every((i) => i.c < 0) ? -1 : 1);
  items = items.map((i) => ({ ...i, c: Math.round(i.c * factor) }));
  k = k * factor;
  const [plus, minus] = [items.filter((i) => i.c > 0), items.filter((i) => i.c < 0)];
  const product = (list: typeof items) => list.map(({ f, c }) => (Math.abs(c) === 1 ? f : bin("^", f, num(Math.abs(c))))).reduce<Expr>((a, b) => bin("*", a, b), num(1));
  if (plus.length === 1 && !minus.length && plus[0].c === 1) {
    const y = tidyConstant(bin("^", B, constant(k)));
    notes.say("מבודדים את הלוגריתם", `${tex(log(plus[0].f))}=${tex(constant(k))}`);
    const nice = fraction(base ** k, 400) ? y : bin("^", B, constant(k));
    notes.say(`לפי ההגדרה: $\\log_a b=c$ פירושו $b=a^c$`, `${tex(plus[0].f)}=${isZero(constant(k)) || k === 1 || !fraction(base ** k, 400) ? tex(nice) : `${tex(bin("^", B, constant(k)))}=${tex(nice)}`}`);
    return solveIt(plus[0].f, nice, v, notes);
  }
  if (Math.abs(k) < 1e-12 && minus.length) {
    const [f, g] = [product(plus), product(minus)];
    if (items.length > 2 || items.some((i) => Math.abs(i.c) > 1)) notes.say("חוקי הלוגריתמים: סכום הופך למכפלה ומקדם הופך לחזקה", `${tex(log(f))}=${tex(log(g))}`);
    else notes.say("לוגריתם בכל אגף", `${tex(log(f))}=${tex(log(g))}`);
    notes.say("הלוגריתמים שווים, ולכן גם מה שבתוכם שווה", `${tex(f)}=${tex(g)}`);
    return solveIt(f, g, v, notes);
  }
  const inside = minus.length ? bin("/", product(plus), product(minus)) : product(plus);
  notes.say("חוקי הלוגריתמים: סכום הוא לוגריתם של מכפלה, והפרש הוא לוגריתם של מנה", `${tex(log(inside))}=${tex(constant(k))}`);
  const y = fraction(base ** k, 400) ? tidyConstant(bin("^", B, constant(k))) : bin("^", B, constant(k));
  notes.say(`לפי ההגדרה: $\\log_a b=c$ פירושו $b=a^c$`, `${tex(inside)}=${tex(y)}`);
  return solveIt(inside, y, v, notes);

  /** log_x 8 = 3 */
  function variableBase(): Found | null {
    if (terms.length > 2 || logs.length !== 1 || hasVariable(logInside(logs[0]))) return null;
    const one = all.find((x) => x.log)!;
    const c = -(all.find((x) => !x.log)?.c ?? 0) / one.c;
    const f = fraction(c, 12);
    if (!f || !c) return null;
    notes.say(`לפי ההגדרה: $\\log_a b=c$ פירושו $b=a^c$`, `${tex(bin("^", logBase(logs[0]), constant(c)))}=${tex(logInside(logs[0]))}`);
    if (Number.isInteger(c) && c > 0) return solveIt(bin("^", logBase(logs[0]), num(c)), logInside(logs[0]), v, notes);
    const y = tidyConstant(num(evaluate(logInside(logs[0]), {}) ** (1 / c)));
    notes.say("מוציאים שורש", `${tex(logBase(logs[0]))}=${tex(y)}`);
    return solveIt(logBase(logs[0]), y, v, notes);
  }
}

function radical(L: Expr, R: Expr, roots: Expr[], v: string, notes: Notes): Found | null {
  const D = bin("-", L, R);
  if (roots.length > 2) return null;
  const node = roots.sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length)[0] as Extract<Expr, { t: "call" }>;
  const alone = isolate(D, node);
  if (!alone) return null;
  const n = node.fn === "sqrt" ? 2 : node.fn === "cbrt" ? 3 : evaluate(node.args[1], {});
  const g = roots.length > 1 ? collect(scaled(-1 / alone.c, total(alone.rest)), true) : tidySum(scaled(-1 / alone.c, alone.rest.length ? total(alone.rest) : num(0)), v);
  notes.say("משאירים את השורש לבד באגף אחד", `${tex(node)}=${tex(g)}`);
  if (!hasVariable(g) && n === 2 && evaluate(g, {}) < 0) {
    notes.say("שורש ריבועי לא יכול להיות שלילי, ולכן אין פתרון", `${tex(node)}\\ge 0`);
    return [];
  }
  const power = n === 2 ? "מעלים בריבוע (בסוף צריך לבדוק את הפתרונות)" : `מעלים בחזקת ${n}`;
  if (roots.length === 1) {
    const right = hasVariable(g) ? bin("^", g, num(n)) : tidyConstant(bin("^", g, num(n)));
    notes.say(power, `${tex(node.args[0])}=${tex(right)}`);
    return solveIt(node.args[0], hasVariable(right) ? tidySum(right, v) : right, v, notes);
  }
  if (n !== 2) return null;
  // (a + √b)² is written open, and one root is left
  const once = total(expand(bin("^", g, num(2))));
  const right = collect(total(expand(once)), true);
  notes.say(power, `${tex(node.args[0])}=${tex(right)}`);
  return solveIt(node.args[0], right, v, notes);
}

/** The last way: the roots on a wide range, with numbers. */
function numeric(L: Expr, R: Expr, v: string, notes: Notes): Found {
  const roots = numericRoots(bin("-", L, R), v);
  notes.say("אין דרך אלגברית פשוטה. הפתרונות נמצאו בחישוב מספרי, בקירוב", roots.length ? rootsTex(roots.map((x) => ({ expr: num(Number(x.toFixed(4))), value: x, approx: true })), v) : `${v}\\in\\varnothing`);
  return roots.map((x) => {
    const c = constant(x);
    return c.t === "num" && !Number.isInteger(c.v) ? { expr: num(Number(x.toFixed(4))), value: x, approx: true } : { expr: c, value: x };
  });
}
function numericRoots(D: Expr, v: string): number[] {
  let d: Expr;
  try {
    d = derive(D, v);
  } catch {
    d = num(NaN);
  }
  const xs = [...Array.from({ length: 1501 }, (_, i) => -1000 + i * 0.66 + 1e-4), ...Array.from({ length: 12001 }, (_, i) => -30 + i * 0.005 + 1e-5), ...Array.from({ length: 1501 }, (_, i) => 30.01 + i * 0.66)].sort((a, b) => a - b);
  return findRoots((x) => at(D, v, x), (x) => at(d, v, x), xs);
}

// ---------- the domain, the check and the answer ----------

export interface Condition {
  e: Expr;
  rel: "\\ne " | "\\ge " | ">";
}
export const satisfied = (c: Condition, y: number) => (c.rel === "\\ne " ? Math.abs(y) > 1e-9 : c.rel === ">" ? y > 1e-9 : y > -1e-9);

/** What has to hold so that e is defined. */
export function conditions(e: Expr): Condition[] {
  const out = new Map<string, Condition>();
  const add = (c: Expr, rel: Condition["rel"]) => {
    if (hasVariable(c)) out.set(JSON.stringify([c, rel]), { e: c, rel });
  };
  const go = (x: Expr) => {
    if (x.t === "neg") go(x.a);
    else if (x.t === "bin") {
      go(x.a);
      go(x.b);
      if (x.op === "/") {
        // e^x and √x + 1 are never zero
        for (const i of factorsOf(x.b).items) if (!isPower(i.base)) add(i.base, "\\ne ");
      }
      if (x.op === "^" && hasVariable(x.a)) {
        const k = hasVariable(x.b) ? NaN : evaluate(x.b, {});
        if (k < 0) add(x.a, "\\ne ");
        if (!Number.isInteger(k)) add(x.a, k > 0 ? "\\ge " : ">");
      }
    } else if (x.t === "call") {
      x.args.forEach(go);
      if (x.fn === "sqrt" || (x.fn === "nroot" && evaluate(x.args[1], {}) % 2 === 0)) add(x.args[0], "\\ge ");
      if (isLog(x)) {
        add(logInside(x), ">");
        if (hasVariable(logBase(x))) {
          add(logBase(x), ">");
          add(bin("-", logBase(x), num(1)), "\\ne ");
        }
      }
      // arcsin u needs −1 ≤ u ≤ 1. A sine is always there
      if ((x.fn === "asin" || x.fn === "acos") && !(x.args[0].t === "call" && /^(sin|cos)$/.test(x.args[0].fn))) {
        add(bin("+", num(1), x.args[0]), "\\ge ");
        add(bin("-", num(1), x.args[0]), "\\ge ");
      }
      if (x.fn === "tan") add(call("cos", x.args[0]), "\\ne ");
    }
  };
  go(e);
  const all = [...out.values()];
  // x ≥ 0 together with x ≠ 0 is x > 0
  const merged = all.map((c) => (c.rel === "\\ge " && all.some((d) => d.rel !== "\\ge " && JSON.stringify(d.e) === JSON.stringify(c.e)) ? { ...c, rel: ">" as const } : c));
  const strict = (c: Condition) => merged.some((d) => d.rel === ">" && JSON.stringify(d.e) === JSON.stringify(c.e));
  return merged.filter((c, i) => (c.rel === "\\ne " ? !strict(c) : merged.findIndex((d) => d.rel === c.rel && JSON.stringify(d.e) === JSON.stringify(c.e)) === i));
}

/** The points where the conditions change, when they can be found. */
export function edges(list: readonly Condition[], v: string): Root[] | null {
  const out: Root[] = [];
  for (const c of list) {
    try {
      const found = solveIt(c.e, num(0), v, new Notes());
      if (found === ALL) return null;
      out.push(...found);
    } catch {
      return null;
    }
  }
  return sortRoots(out);
}

/** Writes the line of the domain, and returns a test for it. */
export function domainStep(e: Expr, v: string, notes: Notes): { holds: (x: number) => boolean; set: string } {
  const all = conditions(e);
  const holds = (x: number) => all.every((c) => satisfied(c, at(c.e, v, x)));
  if (!all.length) return { holds, set: `${v}\\in\\mathbb{R}` };
  const shown = all.flatMap((c) => {
    // 1 + u ≥ 0 and 1 − u ≥ 0 come from arcsin u: −1 ≤ u ≤ 1
    const u = c.rel === "\\ge " && c.e.t === "bin" && c.e.a.t === "num" && c.e.a.v === 1 ? c.e : null;
    const twin = u && all.some((d) => d.rel === c.rel && d.e.t === "bin" && d.e.op !== u.op && JSON.stringify([d.e.a, d.e.b]) === JSON.stringify([u.a, u.b]));
    if (u && twin) return u.op === "+" ? [`-1\\le ${tex(u.b)}\\le 1`] : [];
    return [`${tex(c.e)}${c.rel}0`];
  }).join(",\\quad ");
  const points = edges(all, v);
  const set = points && !points.some((p) => p.approx) ? writeSet(points, holds, v) : null;
  notes.aside("תחום ההגדרה", !set || set === shown.replace(/0$/, "0") && all[0].e.t === "var" || set === shown ? shown : `${shown}\\ \\Rightarrow\\ ${set}`);
  return { holds, set: set ?? shown };
}

/** Solves an equation in one unknown, in the steps that are written on a board. */
export function solveEquation(L: Expr, R: Expr, v: string): Solved {
  const notes = new Notes();
  notes.say("המשוואה", `${tex(L)}=${tex(R)}`);
  const D = bin("-", L, R);
  const { holds: inDomain, set } = domainStep(D, v, notes);
  const conditional = notes.steps.length > 1;
  const found = solveIt(L, R, v, notes);
  if (found === ALL) {
    const latex = set;
    notes.say(conditional ? "המשוואה נכונה לכל מספר בתחום ההגדרה" : "המשוואה נכונה לכל מספר", latex);
    return { steps: notes.steps, answer: latex, verified: true };
  }
  const fits = (r: Root) => inDomain(r.value) && Math.abs(at(L, v, r.value) - at(R, v, r.value)) < 1e-6 * (1 + Math.abs(at(L, v, r.value)));
  const good = found.filter(fits);
  const bad = found.filter((r) => !fits(r));
  const squared = notes.steps.some((s) => s.why?.startsWith("מעלים בריבוע"));
  for (const r of bad) {
    const [a, b] = [at(L, v, r.value), at(R, v, r.value)];
    if (!inDomain(r.value) || !Number.isFinite(a) || !Number.isFinite(b)) notes.aside("הפתרון הזה לא בתחום ההגדרה, ולכן הוא נפסל", `${v}=${tex(r.expr)}\\ \\times`);
    else notes.aside("מציבים במשוואה המקורית: האגפים לא שווים, ולכן הפתרון נפסל", `${v}=${tex(r.expr)}:\\quad ${tex(tidyConstant(constant(a)))}\\ne ${tex(tidyConstant(constant(b)))}`);
  }
  if (good.length && (squared || (conditional && !bad.length))) notes.aside(squared ? "בודקים בהצבה במשוואה המקורית: מתאים" : "בתחום ההגדרה", rootsTex(good, v));
  else if (good.length) notes.say("התשובה", rootsTex(good, v));
  const answer = good.length ? rounded(rootsTex(good, v)) : "אין פתרון";
  if (!good.length) notes.tell("**אין פתרון.**");
  // nothing that numbers find may be missing
  const seen = numericRoots(D, v).filter((x) => inDomain(x));
  const complete = seen.every((x) => good.some((r) => Math.abs(r.value - x) < 1e-4 * (1 + Math.abs(x))));
  const approx = good.some((r) => r.approx);
  return { steps: notes.steps, answer, verified: complete, solutions: good.map((r) => ({ [v]: r })), note: approx ? "הפתרונות מקורבים: אין להם ביטוי פשוט, או שהכלי לא מכיר דרך אלגברית." : undefined };
}

/** Only the solutions, for the other solvers. */
export function rootsOf(e: Expr, v: string): Root[] | null {
  const found = solveIt(e, num(0), v, new Notes());
  if (found === ALL) return null;
  return found.filter((r) => Math.abs(at(e, v, r.value)) < 1e-6);
}
