import { build, factorsOf } from "../analysis/factors";
import { constant, fromPoly, hasVariable, scaled, termsOf, toPoly, total, degree } from "../analysis/poly";
import { derive, evaluate, isConstant, num, substitute, variable, bin, type Expr } from "../investigate/expr";
import { close, isLong, Notes, NoWay, whole } from "../steps/common";
import { written } from "../steps/radical";
import { ALL, solveIt } from "../steps/equation";
import type { Root } from "../steps/sets";
import { factorsIn, flat, isNothing, positive, primitivePart, tex } from "./common";

/** Two equations in x and y, solved by hand: split into factors, isolate, substitute. */
export interface Point {
  x: Root;
  y: Root;
}
export interface Pairs {
  points: Point[];
  /** Whole curves of solutions, as equations. */
  curves: Expr[];
}
type V = "x" | "y";
const other = (v: V): V => (v === "x" ? "y" : "x");
const root = (value: number, approx = false): Root => (approx ? { expr: num(Number(value.toFixed(4))), value, approx } : { expr: exactRoot(value), value });
/** (17 + √33)/8, where `constant` only has a decimal. */
function exactRoot(v: number): Expr {
  const c = constant(v);
  if (!isLong(tex(c))) return c;
  const w = written(v);
  return w.exact ? w.expr : c;
}
const zero = (e: Expr) => `${tex(e)}=0`;
export const pointTex = (p: Point) => `\\left(${tex(p.x.expr)},\\,${tex(p.y.expr)}\\right)`;
const only = (e: Expr): V | null => (isConstant(e, "x") ? (isConstant(e, "y") ? null : "y") : isConstant(e, "y") ? "x" : null);

/** The roots of an equation in one unknown. A linear one takes a single line. */
function roots(e0: Expr, v: V, why: string, notes: Notes, before = ""): Root[] | typeof ALL {
  if (isNothing(e0)) return ALL;
  const p0 = toPoly(e0, v);
  const p = p0 && whole(p0);
  const e = p ? fromPoly(p, v) : e0;
  if (p && degree(p) === 0) {
    notes.aside(why, `${before}${tex(e)}\\ne 0`);
    return [];
  }
  if (p && degree(p) === 1) {
    const r = root(-p[0] / p[1]);
    notes.aside(why, `${before}${p[0] === 0 && p[1] === 1 ? "" : `${zero(e)}\\ \\Rightarrow\\ `}${v}=${tex(r.expr)}`);
    return [r];
  }
  notes.aside(why, `${before}${zero(e)}`);
  return solveIt(e, num(0), v, notes);
}

/** v^k = h(the other unknown), when every power of v in both equations is a multiple of k. */
function isolated(e: Expr, v: V, k: number): Expr | null {
  const rest: Expr[] = [];
  const own: Expr[] = [];
  for (const t of termsOf(flat(e))) {
    if (isConstant(t, v)) {
      rest.push(t);
      continue;
    }
    const f = factorsOf(t);
    const mine = f.items.find((i) => i.base.t === "var" && i.base.name === v);
    if (!mine || mine.power !== k || f.items.some((i) => i !== mine && !isConstant(i.base, v))) return null;
    own.push(build(f.c, f.items.filter((i) => i !== mine)));
  }
  if (!own.length) return null;
  const a = total(own);
  const minus = total(rest.map((t) => scaled(-1, t)));
  if (!hasVariable(a)) return flat(scaled(1 / evaluate(a, {}), minus));
  return factorsOf(a).c < 0 ? bin("/", flat(scaled(-1, minus)), flat(scaled(-1, a))) : bin("/", flat(minus), flat(a));
}
/** e with v^k replaced by h. null when v appears in another way. */
function put(e: Expr, v: V, k: number, h: Expr): Expr | null {
  if (k === 1) return substitute(e, v, h);
  const out: Expr[] = [];
  for (const t of termsOf(flat(e))) {
    if (isConstant(t, v)) {
      out.push(t);
      continue;
    }
    const f = factorsOf(t);
    const mine = f.items.find((i) => i.base.t === "var" && i.base.name === v);
    if (!mine || mine.power % k || f.items.some((i) => i !== mine && !isConstant(i.base, v))) return null;
    out.push(bin("*", build(f.c, f.items.filter((i) => i !== mine)), bin("^", h, num(mine.power / k))));
  }
  return total(out);
}

const curveKey = (e: Expr) => JSON.stringify(primitivePart(e));

export function solvePair(first: Expr, second: Expr, notes: Notes): Pairs {
  const out: Pairs = { points: [], curves: [] };
  const holds = (x: number, y: number) => [first, second].every((e) => Math.abs(evaluate(e, { x, y })) < 1e-6);
  const add = (p: Point) => {
    if (!holds(p.x.value, p.y.value)) notes.tell(`הביטויים לא מוגדרים ב-$${pointTex(p)}$, ולכן פוסלים אותה.`);
    else if (!out.points.some((q) => close(q.x.value, p.x.value) && close(q.y.value, p.y.value))) out.points.push(p);
  };
  const curve = (e: Expr) => {
    if (!out.curves.some((c) => curveKey(c) === curveKey(e))) out.curves.push(primitivePart(e));
  };

  /** p = 0 and q = 0. `name`: the number of the case we are in, such as "2.". */
  function go(p: Expr, q: Expr, depth: number, name = "") {
    if (depth > 6) throw new NoWay("המערכת מסובכת מדי לכלי");
    if (isNothing(q)) {
      curve(p);
      notes.tell(`המשוואה השנייה מתקיימת תמיד, ולכן **כל הנקודות** על $${zero(p)}$ הן פתרון.`);
      return;
    }
    if (isNothing(p)) return go(q, p, depth + 1, name);
    // a product
    for (const [e, rest] of [[p, q], [q, p]] as const) {
      const all = factorsIn(e).filter((i) => i.power > 0);
      const fs = all.filter((i) => !positive(i.base)).map((i) => i.base).filter((b, i, list) => list.findIndex((c) => curveKey(c) === curveKey(b)) === i);
      if (!fs.length) {
        notes.tell(`$${tex(e)}$ אף פעם לא מתאפס, ולכן אין כאן פתרון.`);
        return;
      }
      if (fs.length === 1) continue;
      notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", `${fs.map(zero).join("\\ \\lor\\ ")}`);
      fs.forEach((f, i) => {
        notes.tell(`**מקרה ${name}${i + 1}:** $${zero(f)}$`);
        go(f, rest, depth + 1, `${name}${i + 1}.`);
      });
      return;
    }
    const bare = (e: Expr) => factorsIn(e).filter((i) => i.power > 0 && !positive(i.base))[0].base;
    const [P, Q] = [bare(p), bare(q)];
    // an equation with one unknown
    const alone = [[P, Q], [Q, P]].filter(([e]) => only(e)).sort((a, b) => degree(toPoly(a[0], only(a[0])!) ?? [0, 0, 0, 0, 1]) - degree(toPoly(b[0], only(b[0])!) ?? [0, 0, 0, 0, 1]))[0];
    if (alone) {
      const [e, rest] = alone;
      const v = only(e)!;
      const p1 = toPoly(e, v);
      // y = 0 is already written as the case
      const found = p1 && degree(p1) === 1 && p1[0] === 0 ? [root(0)] : roots(e, v, "במשוואה הזאת יש נעלם אחד", notes);
      if (found === ALL) return;
      if (!found.length) notes.tell("אין כאן פתרון ממשי.");
      for (const r of found) {
        const w = other(v);
        const s = flat(substitute(rest, v, r.expr));
        const got = roots(s, w, "מציבים במשוואה השנייה", notes, `${v}=${tex(r.expr)}:\\quad `);
        if (got === ALL) {
          curve(primitivePart(bin("-", variable(v), r.expr)));
          notes.tell(`המשוואה השנייה מתקיימת תמיד, ולכן **כל הנקודות** על $${v}=${tex(r.expr)}$ הן פתרון.`);
          continue;
        }
        if (!got.length) notes.tell("אין כאן פתרון ממשי.");
        for (const t of got) add(v === "x" ? { x: r, y: t } : { x: t, y: r });
      }
      return;
    }
    // isolate, and substitute in the other one
    const ways = [[P, Q], [Q, P]].flatMap(([e, rest]) => (["y", "x"] as const).flatMap((v) => [1, 2].map((k) => {
      const h = isolated(e, v, k);
      const into = h && put(rest, v, k, h);
      return h && into ? { v, k, h, rest, into, cost: (/\\frac/.test(tex(h)) ? 3 : 0) + (k - 1) * 2 + tex(h).length / 40 + tex(flat(into)).length / 60 } : null;
    }))).filter((w) => w !== null).sort((a, b) => a.cost - b.cost);
    for (const { v, k, h, into } of ways) {
      const u = other(v);
      const mark = [notes.steps.length, out.points.length, out.curves.length];
      try {
        const left = k === 1 ? v : `${v}^{${k}}`;
        notes.aside(`מבודדים את $${left}$`, `${left}=${tex(h)}`);
        if (isNothing(into)) {
          curve(primitivePart(bin("-", bin("^", variable(v), num(k)), h)));
          notes.tell(`הצבה במשוואה השנייה נותנת $0=0$, ולכן **כל הנקודות** על $${left}=${tex(h)}$ הן פתרון.`);
          return;
        }
        const clean = hasDivision(into) ? into : primitivePart(into);
        const got = roots(clean, u, "מציבים במשוואה השנייה ומפשטים", notes);
        if (got === ALL) return;
        if (!got.length) notes.tell("אין כאן פתרון ממשי.");
        for (const r of got) {
          const c = evaluate(h, { [u]: r.value });
          if (!Number.isFinite(c)) continue;
          const values = k === 1 ? [c] : c < -1e-9 ? [] : c < 1e-9 ? [0] : [Math.sqrt(c), -Math.sqrt(c)];
          const list = values.map((s) => root(s, r.approx));
          const shown = list.length === 2 ? `${v}=\\pm ${tex(list[0].expr)}` : list.length ? `${v}=${tex(list[0].expr)}` : `${left}=${tex(constant(c))}<0`;
          notes.aside(`מוצאים את $${v}$`, `${u}=${tex(r.expr)}:\\quad ${shown}`);
          for (const s of list) add(v === "x" ? { x: s, y: r } : { x: r, y: s });
        }
        return;
      } catch (e) {
        if (!(e instanceof NoWay)) throw e;
        notes.steps.length = mark[0];
        out.points.length = mark[1];
        out.curves.length = mark[2];
      }
    }
    throw new NoWay("לא מצאתי דרך פשוטה לפתור את המערכת");
  }

  go(first, second, 0);
  // from left to right, and from the bottom up
  out.points.sort((a, b) => a.x.value - b.x.value || a.y.value - b.y.value);
  return out;
}
const hasDivision = (e: Expr): boolean => (e.t === "bin" ? (e.op === "/" && hasVariable(e.b)) || hasDivision(e.a) || hasDivision(e.b) : e.t === "neg" ? hasDivision(e.a) : e.t === "call" && e.args.some(hasDivision));

/** Solutions that Newton's method finds from many starting points. It checks that nothing is missing. */
export function numericPairs(p: Expr, q: Expr, reach = 6): [number, number][] {
  const J = [derive(p, "x"), derive(p, "y"), derive(q, "x"), derive(q, "y")];
  const out: [number, number][] = [];
  const n = 18;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    let [x, y] = [-reach + (2 * reach * i) / n + 0.013, -reach + (2 * reach * j) / n + 0.021];
    for (let k = 0; k < 40; k++) {
      const env = { x, y };
      const [a, b, c, d] = J.map((e) => evaluate(e, env));
      const [f, g] = [evaluate(p, env), evaluate(q, env)];
      const det = a * d - b * c;
      if (!Number.isFinite(det) || Math.abs(det) < 1e-14) break;
      const [dx, dy] = [(f * d - b * g) / det, (a * g - f * c) / det];
      x -= dx;
      y -= dy;
      if (!Number.isFinite(x + y) || Math.abs(x) + Math.abs(y) > 1e3) break;
      if (Math.abs(dx) + Math.abs(dy) < 1e-13 * (1 + Math.abs(x) + Math.abs(y))) {
        const det2 = J.map((e) => evaluate(e, { x, y }));
        // a point where the expressions aren't defined can be approached as closely as we like
        const near = { x: Number(x.toFixed(9)), y: Number(y.toFixed(9)) };
        // a flat place far away looks like a solution
        if (Math.abs(evaluate(p, { x, y })) + Math.abs(evaluate(q, { x, y })) < 1e-9 && Math.abs(det2[0] * det2[3] - det2[1] * det2[2]) > 1e-7 && [p, q].every((e) => Number.isFinite(evaluate(e, near))) && !out.some(([s, t]) => Math.abs(s - x) + Math.abs(t - y) < 1e-6)) out.push([x, y]);
        break;
      }
    }
  }
  return out;
}

/** The points of a system: with steps when there is a way, otherwise only the numbers. */
export function solvePoints(p: Expr, q: Expr, notes: Notes): Pairs & { verified: boolean; approx: boolean } {
  const seen = numericPairs(p, q);
  const mark = notes.steps.length;
  try {
    const found = solvePair(p, q, notes);
    const complete = seen.every(([x, y]) => found.points.some((s) => Math.abs(s.x.value - x) + Math.abs(s.y.value - y) < 1e-4) || found.curves.some((c) => Math.abs(evaluate(c, { x, y })) < 1e-5));
    return { ...found, verified: complete, approx: found.points.some((s) => s.x.approx || s.y.approx) };
  } catch (e) {
    if (!(e instanceof NoWay)) throw e;
    // Newton's method also finds points outside the range that is promised
    const inside = seen.filter((p) => p.every((v) => Math.abs(v) <= 6));
    if (!inside.length || inside.length > 12) throw new NoWay(`${e.message}. הכלי פותר מערכות שאפשר לפרק לגורמים או לבודד בהן נעלם, בלי משוואות טריגונומטריות`);
    notes.steps.length = mark;
    notes.tell("לא מצאתי פתרון אלגברי למערכת. הנקודות האלה נמצאו מספרית, ורק בתחום $|x|,|y|\\le 6$.");
    const near = (v: number) => {
      const c = constant(v);
      return /\d\.\d{5}/.test(tex(c)) ? root(v, true) : { expr: c, value: v };
    };
    const points = inside.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([x, y]) => ({ x: near(x), y: near(y) }));
    return { points, curves: [], verified: false, approx: true };
  }
}
