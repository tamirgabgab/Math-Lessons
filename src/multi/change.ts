import { build } from "../analysis/factors";
import { constant, hasVariable, scaled, solveLinear, termsOf, total } from "../analysis/poly";
import { simplify } from "../analysis/simplify";
import { bin, evaluate, num, substitute, variable, type Env, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { drawFigure } from "../analytic/figure";
import type { Skeleton } from "../probability/shapes";
import { drawRegion } from "../region/picture";
import { readRegion, relate, type Constraint } from "../region/read";
import { polygons, regionOf, type Region } from "../region/shape";
import { zonesOf } from "../region/solve";
import { level, field } from "../sim/contour";
import { sideAt, type Zone } from "../stats/region";
import { cost } from "../steps/derivative";
import { fraction, isLong, Notes, NoWay } from "../steps/common";
import { solveFormula } from "../steps/formula";
import { partial, primitivePart, tex, tidy } from "./common";
import { doubleIntegral, numeric, writes } from "./double";

/**
 * A change of variables in a double integral, with any u and v: the Jacobian, the new region and the integral.
 * The new plane is calculated with the names x and y as well (the region, the bounds and the integral are the
 * ones of the other tools), and `renamed` writes u and v.
 */

/** u and v by x and y, or x and y by u and v. */
export type Given = "uv" | "xy";
export interface Changed {
  steps: Step[];
  value: number;
  verified: boolean;
  note?: string;
  picture: Skeleton[];
}
type P = readonly [number, number];
/** A point of the old region and its place in the new one. */
interface Pair { x: number; y: number; u: number; v: number }

/** x → u and y → v in LaTeX, without touching commands. */
export const renamed = (latex: string) => latex.replace(/\\[a-zA-Z]+|[a-zA-Z]+/g, (w) => (w.startsWith("\\") ? w : w.replace(/x/g, "u").replace(/y/g, "v")));
const inText = (s: string) => s.replace(/\$([^$]*)\$/g, (_, m: string) => `$${renamed(m)}$`);
const uv = (e: Expr) => renamed(tex(e));
/** An expression in u and v, in the names that the other tools know. */
const named = (e: Expr) => substitute(substitute(e, "u", variable("x")), "v", variable("y"));
const inUV = (e: Expr) => substitute(substitute(e, "x", variable("u")), "y", variable("v"));
/** e(A, B): x and y replaced together. */
const compose = (e: Expr, A: Expr, B: Expr) => named(substitute(substitute(e, "x", inUV(A)), "y", inUV(B)));
const near = (a: number, b: number, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const nice = (c: number) => { const f = fraction(c, 60); return f ? f[0] / f[1] : isLong(tex(constant(c))) ? null : c; };
const spread = <T>(list: readonly T[], n: number): T[] => (list.length <= n ? [...list] : Array.from({ length: n }, (_, i) => list[Math.floor(((i + 0.5) * list.length) / n)]));

/** The values of an expression in x and y, as c, αu + βv + γ or c·uᵖ·v^q. null when it's none of them. */
function fit(e: Expr, all: readonly Pair[]): Expr | null {
  const ps = spread(all, 40);
  const ys = ps.map((p) => evaluate(e, { x: p.x, y: p.y }));
  if (!ys.every(Number.isFinite)) return null;
  const holds = (g: Expr) => ps.every((p, i) => near(evaluate(g, { x: p.u, y: p.v }), ys[i]));
  const checked = (g: Expr) => (holds(g) ? g : null);
  if (ys.every((y) => near(y, ys[0], 1e-9))) { const c = nice(ys[0]); if (c !== null) return checked(constant(c)); }
  const three = [0, Math.floor(ps.length / 2) + 1, ps.length - 1];
  const linear = solveLinear(three.map((i) => [ps[i].u, ps[i].v, 1]), three.map((i) => ys[i]));
  if (linear) {
    const [a, b, c] = linear.map((k) => (Math.abs(k) < 1e-9 ? 0 : nice(k)));
    if (a !== null && b !== null && c !== null) {
      const found = checked(total([[a, variable("x")], [b, variable("y")], [c, num(1)]].filter(([k]) => k !== 0).map(([k, w]) => ((w as Expr).t === "num" ? constant(k as number) : scaled(k as number, w as Expr)))));
      if (found) return overOne(found);
    }
  }
  const real = ps.map((p, i) => ({ ...p, y0: ys[i] })).filter((p) => Math.abs(p.u) > 1e-6 && Math.abs(p.v) > 1e-6 && Math.abs(p.y0) > 1e-9);
  if (real.length < 5) return null;
  const at = [0, Math.floor(real.length / 2) + 1, real.length - 1];
  const logs = solveLinear(at.map((i) => [Math.log(Math.abs(real[i].u)), Math.log(Math.abs(real[i].v)), 1]), at.map((i) => Math.log(Math.abs(real[i].y0))));
  if (!logs) return null;
  const [i, j] = logs.map((k) => Math.round(k * 6) / 6);
  if (Math.abs(i - logs[0]) > 1e-6 || Math.abs(j - logs[1]) > 1e-6) return null;
  const [p, q] = [real[0].u, real[0].v];
  const c = nice(real[0].y0 / ((Number.isInteger(i) ? p : Math.abs(p)) ** i * (Number.isInteger(j) ? q : Math.abs(q)) ** j));
  if (c === null) return null;
  // √(uv) and √(u/v), and not a product of two roots
  if (Math.abs(i) === 0.5 && Math.abs(j) === 0.5) {
    const inside = build(1, [{ base: variable("x"), power: 2 * i }, { base: variable("y"), power: 2 * j }]);
    return checked(scaled(c, { t: "call", fn: "sqrt", args: [inside] }));
  }
  const items = [{ base: variable("x"), power: i }, { base: variable("y"), power: j }].filter((t) => t.power);
  const parts = items.some((t) => t.power < 0) ? fraction(c, 60) : null;
  // u²/(2v) and not a half times u²/v
  return checked(parts ? bin("/", build(parts[0], items.filter((t) => t.power > 0)), build(parts[1], items.filter((t) => t.power < 0).map((t) => ({ ...t, power: -t.power })))) : build(c, items));
}
/** (u + v)/2 and not u/2 + v/2 */
function overOne(e: Expr): Expr {
  const parts = termsOf(e).map((t) => fraction(evaluate(t, { x: 1, y: 1 }), 60));
  if (parts.length < 2 || parts.some((p) => !p)) return e;
  const q = parts.reduce((m, p) => Math.max(m, p![1]), 1);
  return q > 1 && parts.every((p) => q % p![1] === 0) ? bin("/", total(termsOf(e).map((t) => scaled(q, t))), num(q)) : e;
}

/** The shortest form that keeps the values on the new region. */
function shortest(e: Expr, all: readonly Pair[]): Expr {
  const ps = spread(all, 25).map((p): Env => ({ x: p.u, y: p.v }));
  const forms: Expr[] = [e];
  for (const make of [() => tidy(e), () => simplify(e, ps[0]), () => tidy(simplify(e, ps[0]))]) {
    try {
      const f = make();
      if (ps.every((p) => near(evaluate(f, p), evaluate(e, p)))) forms.push(f);
    } catch {
      // that form isn't for this expression
    }
  }
  return forms.sort((a, b) => cost(a) - cost(b) || tex(a).length - tex(b).length)[0];
}

/** e(x, y) by u and v. null when x or y are left in it. */
function moved(e: Expr, all: readonly Pair[], back: readonly [Expr, Expr] | null): Expr | null {
  const go = (x: Expr): Expr | null => {
    if (!hasVariable(x)) return x;
    const own = fit(x, all);
    if (own) return own;
    if (x.t === "var") return back && (x.name === "x" ? back[0] : back[1]);
    if (x.t === "neg") { const a = go(x.a); return a && { t: "neg", a }; }
    if (x.t === "call") { const args = x.args.map(go); return args.every(Boolean) ? { ...x, args: args as Expr[] } : null; }
    if (x.t !== "bin") return null;
    const [a, b] = [go(x.a), go(x.b)];
    return a && b && bin(x.op, a, b);
  };
  const out = go(e);
  return out && shortest(out, all);
}

/** All the ways to isolate x and y from u = U(x, y) and v = V(x, y), in the names u and v. */
function inverses(U: Expr, V: Expr): [Expr, Expr][] {
  const out: [Expr, Expr][] = [];
  const solve = (L: Expr, R: Expr, w: string) => { try { return solveFormula(L, R, w, true).found; } catch { return []; } };
  for (const [[A, a], [B, b]] of [[[U, "u"], [V, "v"]], [[V, "v"], [U, "u"]]] as [Expr, string][][]) for (const w of ["y", "x"]) {
    const other = w === "x" ? "y" : "x";
    for (const W of solve(A, variable(a), w)) for (const O of solve(substitute(B, w, W), variable(b), other)) {
      if (JSON.stringify(O).includes(`"name":"${w}"`)) continue;
      const own = substitute(W, other, O);
      out.push(w === "x" ? [own, O] : [O, own]);
    }
    if (out.length) return out;
  }
  return out;
}

/** The sum over small cells of the new region, each with the area of its real picture in the old one: no Jacobian is used. */
function byCells(f: Expr, zones: readonly Zone[], outer: string, map: (p: P) => P, n = 140): number {
  let sum = 0;
  for (const z of zones) for (const part of z.parts) {
    const place = (i: number, j: number): P => {
      const a = z.from + (z.to - z.from) * (i / n);
      const [l, h] = [sideAt(part.low, outer, a), sideAt(part.high, outer, a)];
      const w = l + (h - l) * (j / n);
      return map(outer === "x" ? [a, w] : [w, a]);
    };
    let row = Array.from({ length: n + 1 }, (_, j) => place(1e-7, j));
    for (let i = 1; i <= n; i++) {
      const next = Array.from({ length: n + 1 }, (_, j) => place(i === n ? n - 1e-7 : i, j));
      for (let j = 0; j < n; j++) {
        const c = [row[j], next[j], next[j + 1], row[j + 1]];
        const area = Math.abs(c.reduce((s, p, k) => s + p[0] * c[(k + 1) % 4][1] - c[(k + 1) % 4][0] * p[1], 0)) / 2;
        const [x, y] = place(i - 0.5, j + 0.5);
        const v = evaluate(f, { x, y });
        if (area && Number.isFinite(v)) sum += v * area;
      }
      row = next;
    }
  }
  return sum;
}
const countOf = (zones: readonly Zone[]) => zones.reduce((s, z) => s + z.parts.length, 0);
const plans = (r: Region) => (["x", "y"] as const).map((outer) => ({ outer, zones: zonesOf(r, outer) })).filter((p): p is { outer: "x" | "y"; zones: Zone[] } => !!p.zones?.length && p.zones.every((z) => Number.isFinite(z.from) && Number.isFinite(z.to))).sort((a, b) => countOf(a.zones) - countOf(b.zones));

/** Points well inside the region. */
function inside(r: Region, n = 70): P[] {
  const b = r.box;
  const out: P[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const [x, y] = [b.left + ((b.right - b.left) * (i + 0.37)) / n, b.bottom + ((b.top - b.bottom) * (j + 0.61)) / n];
    if (r.list.every((c) => c.value(x, y) > 0)) out.push([x, y]);
  }
  return out;
}

const usesNew = (row: string) => /(?<![a-zA-Z\\])[uv]+(?![a-zA-Z])/.test(row);
const inOld = (row: string) => row.replace(/(?<![a-zA-Z\\])[uv]+(?![a-zA-Z])/g, (w) => w.replace(/u/g, "x").replace(/v/g, "y"));
const rowsOf = (text: string) => text.split(/[;\n]|,(?![^()]*\))/).map((s) => s.trim()).filter(Boolean);
/** 0 ≤ u and u ≤ 2 as 0 ≤ u ≤ 2. Every line remembers which conditions it holds. */
function chains(list: readonly Constraint[]): { latex: string; of: number[] }[] {
  const all = list.map((c, i) => { const less = c.rel === "<" || c.rel === "\\le "; const [a, b] = less ? [c.L, c.R] : [c.R, c.L]; return { a, b, rel: c.strict ? "<" : "\\le ", i }; });
  const out: { latex: string; of: number[] }[] = [];
  const used = new Set<number>();
  for (const p of all) {
    if (used.has(p.i)) continue;
    const next = all.find((q) => q.i !== p.i && !used.has(q.i) && ((hasVariable(p.b) && tex(q.a) === tex(p.b)) || (hasVariable(p.a) && tex(q.b) === tex(p.a))));
    used.add(p.i);
    if (!next) { out.push({ latex: list[p.i].latex, of: [p.i] }); continue; }
    used.add(next.i);
    const [low, high] = hasVariable(p.b) && tex(next.a) === tex(p.b) ? [p, next] : [next, p];
    out.push({ latex: `${tex(low.a)}${low.rel}${tex(low.b)}${high.rel}${tex(high.b)}`, of: [p.i, next.i] });
  }
  return out;
}
const flip = { "<": ">", ">": "<", "\\le ": "\\ge ", "\\ge ": "\\le " } as const;

/** The same inequality without a number in front: (u + v)/2 ≥ 0 is u + v ≥ 0. */
function cleaned(L: Expr, rel: Constraint["rel"], R: Expr): Constraint {
  if (!hasVariable(R) && Math.abs(evaluate(R, {})) < 1e-12 && hasVariable(L)) {
    try {
      const short = primitivePart(L);
      const env = [{ x: 0.37, y: 1.21 }, { x: -1.3, y: 0.77 }].find((p) => Math.abs(evaluate(short, p)) > 1e-9)!;
      const k = evaluate(L, env) / evaluate(short, env);
      if (Number.isFinite(k) && k !== 0 && near(evaluate(L, { x: 2.1, y: 0.9 }), k * evaluate(short, { x: 2.1, y: 0.9 }))) {
        const side = k > 0 ? rel : flip[rel];
        const at = (x: number, y: number) => evaluate(short, { x, y });
        const [c, a, b] = [at(0, 0), at(1, 0) - at(0, 0), at(0, 1) - at(0, 0)];
        // u ≥ −v and not u + v ≥ 0
        if (Math.abs(a) > 1e-9 && Math.abs(b) > 1e-9 && near(at(2.3, -1.7), c + 2.3 * a - 1.7 * b)) return relate(variable("x"), a > 0 ? side : flip[side], total([scaled(-b / a, variable("y")), ...(Math.abs(c) > 1e-9 ? [constant(-c / a)] : [])]));
        return relate(short, side, R);
      }
    } catch {
      // it stays as it is
    }
  }
  return relate(L, rel, R);
}

/** Without the conditions that the others already promise. */
function needed(list: readonly Constraint[], images: readonly P[]): { kept: Constraint[]; free: Constraint[] } {
  const [xs, ys] = [images.map((p) => p[0]), images.map((p) => p[1])];
  const span = (v: number[]) => { const [lo, hi] = [Math.min(...v), Math.max(...v)]; const more = (hi - lo) * 0.6 + 1e-3; return [lo - more, hi + more]; };
  const [[left, right], [bottom, top]] = [span(xs), span(ys)];
  let kept = [...list];
  const free: Constraint[] = [];
  for (const c of [...list].reverse()) {
    const others = kept.filter((k) => k !== c);
    if (!others.length) continue;
    let sure = true;
    for (let i = 0; i < 150 && sure; i++) for (let j = 0; j < 150 && sure; j++) {
      const [x, y] = [left + ((right - left) * (i + 0.43)) / 150, bottom + ((top - bottom) * (j + 0.57)) / 150];
      if (others.every((k) => k.value(x, y) > 0) && !(c.value(x, y) > 0)) sure = false;
    }
    if (sure) { kept = others; free.unshift(c); }
  }
  return { kept, free };
}

export function changeVariables(f: Expr, given: Given, first: Expr, second: Expr, region: string): Changed {
  const notes = new Notes();
  const rows = rowsOf(region);
  if (!rows.length) throw new NoWay("חסר התחום, למשל 0≤x+y≤2, -1≤x-y≤1");
  const own = rows.filter(usesNew);
  const old = rows.filter((s) => !usesNew(s));
  const fresh = own.length ? readRegion(own.map(inOld)) : [];
  let olds = old.length ? readRegion(old) : [];
  let pairs: Pair[];
  let rOld: Region | null = null;
  let back: readonly [Expr, Expr] | null = null;
  /** ∂(x, y)/∂(u, v) with its sign. */
  let J: Expr | null = null;
  const matrix = (a: Expr, b: Expr, write: (e: Expr) => string) => { const all = [partial(a, "x"), partial(a, "y"), partial(b, "x"), partial(b, "y")]; return { all, tex: `\\begin{vmatrix} ${write(all[0])} & ${write(all[1])} \\\\ ${write(all[2])} & ${write(all[3])} \\end{vmatrix}` }; };
  const determinant = ([a, b, c, d]: Expr[]) => tidy(bin("-", bin("*", a, d), bin("*", b, c)));

  if (given === "uv") {
    const [U, V] = [first, second];
    // 1 ≤ u ≤ 2 is an inequality in x and y as well
    const mapped = fresh.map((c) =>  relate(compose(c.L, U, V), c.rel, compose(c.R, U, V)));
    olds = [...olds, ...mapped];
    rOld = regionOf(olds);
    if (!rOld.inner) throw new NoWay("אין לתחום שטח");
    if (!rOld.bounded) throw new NoWay("התחום לא חסום. מוסיפים אי־שוויון שסוגר אותו");
    pairs = inside(rOld).map(([x, y]) => ({ x, y, u: evaluate(U, { x, y }), v: evaluate(V, { x, y }) }));
    if (pairs.some((p) => !Number.isFinite(p.u + p.v))) throw new NoWay("ההחלפה לא מוגדרת בכל התחום");
    notes.say("ההחלפה", `u=${tex(U)},\\qquad v=${tex(V)}`);
    const D = matrix(U, V, tex);
    const det = determinant(D.all);
    const signs = spread(pairs, 400).map((p) => evaluate(det, { x: p.x, y: p.y }));
    if (signs.every((s) => Math.abs(s) < 1e-9)) throw new NoWay("היעקוביאן הוא אפס: u ו-v תלויים זה בזה, ולכן זאת לא החלפת משתנים");
    if (signs.some((s) => s > 0) && signs.some((s) => s < 0)) throw new NoWay("היעקוביאן מתאפס בתוך התחום ומחליף סימן, ולכן ההחלפה לא חד־חד־ערכית שם. צריך לפצל את התחום, למשל עם התנאי x>0");
    const [X, Y] = [fit(variable("x"), pairs), fit(variable("y"), pairs)];
    if (X && Y) back = [X, Y];
    else {
      const all = inverses(U, V).map(([a, b]) => [named(a), named(b)] as const);
      const right = (e: readonly [Expr, Expr], p: Pair) => near(evaluate(e[0], { x: p.u, y: p.v }), p.x, 1e-6) && near(evaluate(e[1], { x: p.u, y: p.v }), p.y, 1e-6);
      const some = spread(pairs, 300);
      const whole = all.find((e) => some.every((p) => right(e, p)));
      if (whole) back = [shortest(whole[0], pairs), shortest(whole[1], pairs)];
      else if (all.length > 1 && some.every((p) => all.some((e) => right(e, p)))) throw new NoWay("ההחלפה לא חד־חד־ערכית בתחום הזה: יש נקודות שונות עם אותם u ו-v. מוסיפים לתחום תנאי, למשל x>0");
    }
    if (back) notes.say("מבודדים את $x$ ואת $y$", `x=${uv(back[0])},\\qquad y=${uv(back[1])}`);
    notes.say("הדטרמיננטה של הנגזרות החלקיות של $u$ ושל $v$", `\\frac{\\partial(u,v)}{\\partial(x,y)}=\\begin{vmatrix} u_x & u_y \\\\ v_x & v_y \\end{vmatrix}=${D.tex}=${tex(det)}`);
    J = hasVariable(det) ? moved(bin("/", num(1), det), pairs, back) : constant(1 / evaluate(det, {}));
    const turned = tex(hasVariable(det) ? tidy(bin("/", num(1), det)) : J!);
    notes.say("היעקוביאן הוא ההופכי שלה", `\\frac{\\partial(x,y)}{\\partial(u,v)}=${turned}${J && hasVariable(det) ? `=${uv(J)}` : ""}`);
    if (!J) {
      // x² + y² has no short form by u and v, but it may cancel
      const whole = tidy(bin("/", f, signs[0] > 0 ? det : { t: "neg", a: det }));
      if (!fit(whole, pairs)) throw new NoWay("לא הצלחתי לכתוב את היעקוביאן בעזרת u ו-v. אפשר לנסות החלפה אחרת, או לתת את x ואת y לפי u ו-v");
    }
    const absolute = signs[0] > 0 ? det : ({ t: "neg", a: det } as Expr);
    const list = olds.filter((c) => !c.hidden).map((c) => {
      const [L, R] = [moved(c.L, pairs, back), moved(c.R, pairs, back)];
      // x > 0 can't be written by x² − y² and xy. It only chooses one of two copies, and the check at the end sees if it does more
      return { from: c, to: L && R ? cleaned(L, c.rel, R) : null };
    });
    return finish(list, absolute);
  }

  const [X, Y] = [first, second];
  back = [X, Y];
  const inNew = (e: Expr) => tidy(compose(e, X, Y));
  const list = [...olds.filter((c) => !c.hidden).map((c) => ({ from: c, to: cleaned(inNew(c.L), c.rel, inNew(c.R)) })), ...fresh.filter((c) => !c.hidden).map((c) => ({ from: c, to: c }))];
  const rNew = regionOf(list.map((c) => c.to));
  if (!rNew.inner) throw new NoWay("אין לתחום שטח");
  if (!rNew.bounded) throw new NoWay("התחום של u ו-v לא חסום. מוסיפים לו תנאי, למשל 0≤u≤1");
  pairs = inside(rNew).map(([u, v]) => ({ u, v, x: evaluate(X, { x: u, y: v }), y: evaluate(Y, { x: u, y: v }) }));
  if (pairs.some((p) => !Number.isFinite(p.x + p.y))) throw new NoWay("ההחלפה לא מוגדרת בכל התחום");
  if (olds.length && !fresh.length) { const r = regionOf(olds); if (r.bounded && r.inner) rOld = r; }
  notes.say("ההחלפה", `x=${uv(X)},\\qquad y=${uv(Y)}`);
  const D = matrix(X, Y, uv);
  J = determinant(D.all);
  const signs = spread(pairs, 400).map((p) => evaluate(J!, { x: p.u, y: p.v }));
  if (signs.every((s) => Math.abs(s) < 1e-9)) throw new NoWay("היעקוביאן הוא אפס, ולכן זאת לא החלפת משתנים");
  if (signs.some((s) => s > 0) && signs.some((s) => s < 0)) throw new NoWay("היעקוביאן מתאפס בתוך התחום ומחליף סימן, ולכן ההחלפה לא חד־חד־ערכית שם. מוסיפים תנאי, למשל u≥0");
  notes.say("היעקוביאן הוא הדטרמיננטה של הנגזרות החלקיות", `\\frac{\\partial(x,y)}{\\partial(u,v)}=\\begin{vmatrix} x_u & x_v \\\\ y_u & y_v \\end{vmatrix}=${D.tex}=${uv(J)}`);
  return finish(list, null);

  /** From here the two directions are the same: the new region, the new integral, and the check. */
  function finish(list: { from: Constraint; to: Constraint | null }[], absolute: Expr | null): Changed {
    const written = list.filter((c): c is { from: Constraint; to: Constraint } => !!c.to);
    const { kept, free } = needed(written.map((c) => c.to), pairs.map((p): P => [p.u, p.v]));
    const table = written.filter((c) => c.from !== c.to && !free.includes(c.to));
    const shown = chains(table.map((c) => c.from)).map((row) => ({ a: row.latex, b: chains(row.of.map((i) => table[i].to)).map((c) => renamed(c.latex)).join(",\\ ") }));
    if (shown.length) notes.say("מעבירים כל גבול של התחום למשתנים החדשים", shown.length > 1 ? `\\begin{array}{rcl} ${shown.map((x) => `${x.a} & \\Rightarrow & ${x.b}`).join(" \\\\ ")} \\end{array}` : `${shown[0].a}\\ \\Rightarrow\\ ${shown[0].b}`);
    const extra = list.filter((c) => !c.to || free.includes(c.to)).map((c) => `$${c.from === c.to ? renamed(c.from.latex) : c.from.latex}$`);
    if (extra.length) notes.tell(`${extra.join(", ")} ${extra.length > 1 ? "לא מוסיפים" : "לא מוסיף"} גבול חדש ל-$D'$.`);
    notes.say("התחום החדש", `D':\\ ${chains(kept).map((c) => renamed(c.latex)).join(",\\quad ")}`);
    const r2 = regionOf(kept);
    if (!r2.inner || !r2.bounded) throw new NoWay("לא הצלחתי למצוא תחום חסום של u ו-v");
    const [plan] = plans(r2);
    if (!plan) throw new NoWay("לא הצלחתי למצוא את הגבולות של u ושל v");

    const F = moved(f, pairs, back);
    const size = J && (evaluate(J, { x: pairs[0].u, y: pairs[0].v }) < 0 ? shortest({ t: "neg", a: J }, pairs) : J);
    let g: Expr | null = null;
    if (F && size) {
      if (hasVariable(f)) notes.say("הפונקציה במשתנים החדשים", `f(x,y)=${tex(f)}=${uv(F)}`);
      g = (absolute && fit(bin("/", f, absolute), pairs)) || shortest(bin("*", F, size), pairs);
    } else if (absolute) {
      const quotient = tidy(bin("/", f, absolute));
      g = fit(quotient, pairs);
      if (g) notes.say("אין צורך לבודד את $x$ ואת $y$: אחרי הכפל ביעקוביאן הם מצטמצמים", `f(x,y)\\cdot\\left|\\frac{\\partial(x,y)}{\\partial(u,v)}\\right|=\\frac{${tex(f)}}{${tex(absolute)}}=${uv(g)}`);
    }
    if (!g) throw new NoWay("לא הצלחתי לכתוב את הפונקציה בעזרת u ו-v. אפשר לנסות החלפה אחרת");
    const wrapped = (s: string, e: Expr) => (e.t === "bin" && (e.op === "+" || e.op === "-") ? `\\left(${s}\\right)` : s);
    const one = (e: Expr) => e.t === "num" && e.v === 1;
    const same = F && size && !one(F) && !one(size);
    const under = `\\iint_D ${one(f) ? "" : wrapped(tex(f), f)}\\,dx\\,dy`;
    notes.say("עוברים למשתנים החדשים. לא שוכחים את הערך המוחלט של היעקוביאן", `${under}=${same ? `\\iint_{D'} ${wrapped(uv(F), F)}\\cdot ${wrapped(uv(size), size)}\\,du\\,dv=` : ""}\\iint_{D'} ${wrapped(uv(g), g)}\\,du\\,dv`);

    // the integral itself is the one of the usual double integral
    let [value, exact, verified] = [0, [] as Expr[] | null, true];
    let note: string | undefined;
    const many = countOf(plan.zones) > 1;
    let part = 0;
    for (const z of plan.zones) for (const p of z.parts) {
      part++;
      if (many) notes.tell(`**החלק $D'_{${part}}$:**`);
      const got = doubleIntegral(g, { outer: plan.outer, a: z.from, b: z.to, low: p.low, high: p.high }, "auto");
      const domain = many ? `D'_{${part}}` : "D'";
      const steps = got.steps.map((s): Step => ({ ...s, ...(s.latex ? { latex: renamed(s.latex).replace(/\\iint_D(?!')/g, `\\iint_{${domain}}`).replace(/^D=/, `${domain}=`).replace(/\\,dA/g, "\\,du\\,dv") } : {}), ...(s.why ? { why: inText(s.why) } : {}), ...(s.text ? { text: inText(s.text) } : {}) }));
      notes.steps.push(...steps);
      value += got.value;
      verified &&= got.verified;
      note ??= got.note;
      if (got.form && exact) exact.push(got.form);
      else exact = null;
    }
    if (many) notes.say("מחברים", `${under}${writes(value, exact && total(exact))}`);

    // the same integral without the change, or with the real area of small cells
    const checks: number[] = [];
    const direct = rOld && plans(rOld)[0];
    if (direct) checks.push(numeric(f, { outer: direct.outer, inner: direct.outer === "x" ? "y" : "x", zones: direct.zones }));
    if (back) checks.push(byCells(f, plan.zones, plan.outer, ([x, y]) => [evaluate(back![0], { x, y }), evaluate(back![1], { x, y })]));
    const known = checks.filter(Number.isFinite);
    const agrees = known.some((c) => near(c, value, 1.5e-3));
    const twice = direct && Number.isFinite(checks[0]) && Math.abs(value) > 1e-9 ? checks[0] / value : 1;
    if (!agrees && Math.abs(twice - Math.round(twice)) < 1e-3 && twice > 1.5) throw new NoWay("ההחלפה לא חד־חד־ערכית בתחום הזה: יש נקודות שונות עם אותם u ו-v. מוסיפים לתחום תנאי, למשל x>0");
    const lost = list.find((c) => !c.to);
    if (!agrees && lost) throw new NoWay(`לא הצלחתי לכתוב את הגבול ${lost.from.edge.replace(/[{}\\]/g, "")} בעזרת u ו-v`);
    return { steps: notes.steps, value, verified: verified && agrees, note, picture: bothPictures(r2) };
  }

  /** The two regions side by side, with the same corners and the lines u = const, v = const in both. */
  function bothPictures(r2: Region): Skeleton[] {
    const us = pairs.map((p) => p.u);
    const vs = pairs.map((p) => p.v);
    const inner = (v: number[]) => { const [lo, hi] = [Math.min(...v), Math.max(...v)]; return [0.25, 0.5, 0.75].map((t) => lo + t * (hi - lo)); };
    const [cu, cv] = [inner(us), inner(vs)];
    const letters = "ABCDEFGH";
    const grid = (box: Region["box"], U: (x: number, y: number) => number, V: (x: number, y: number) => number, list: readonly Constraint[]) =>
      ([[U, cu, "#e03131"], [V, cv, "#2f9e44"]] as const).flatMap(([w, cs, color]) => cs.flatMap((c) => level(field((x, y) => (list.every((k) => k.value(x, y) > 0) ? w(x, y) : NaN), { ...box, nx: 110, ny: 110 }), c).filter((ps) => ps.length > 1).map((ps) => ({ ps: ps.map(([x, y]) => ({ x, y })), color, dashed: true }))));
    const point = (name: string, x: number, y: number) => ({ name, p: { x: { expr: num(0), value: x }, y: { expr: num(0), value: y } } }) as unknown as Parameters<typeof drawRegion>[1]["points"][number];
    // the corners by the old region when it's known, and otherwise by the new one
    const ends: { a: P; b: P }[] = given === "uv" && rOld
      ? rOld.corners.map((p) => { const [x, y] = [p.x.value, p.y.value]; return { a: [x, y] as const, b: [evaluate(first, { x, y }), evaluate(second, { x, y })] as const }; })
      : r2.corners.map((p) => { const [x, y] = [p.x.value, p.y.value]; return { a: [evaluate(first, { x, y }), evaluate(second, { x, y })] as const, b: [x, y] as const }; });
    const good = ends.filter((e) => [...e.a, ...e.b].every(Number.isFinite)).slice(0, letters.length);
    const old = given === "uv" ? (x: number, y: number): P => [evaluate(first, { x, y }), evaluate(second, { x, y })] : null;
    let left: Skeleton[];
    if (rOld && old) {
      left = drawRegion(rOld, { points: good.map((e, i) => point(letters[i], ...e.a)) }, undefined, grid(rOld.box, (x, y) => old(x, y)[0], (x, y) => old(x, y)[1], rOld.list));
    } else {
      // the picture of the new region under the map
      const map = ([x, y]: P) => ({ x: evaluate(first, { x, y }), y: evaluate(second, { x, y }) });
      const lines = grid(r2.box, (x) => x, (_, y) => y, r2.list).map((t) => ({ ...t, ps: dense(t.ps.map((p): P => [p.x, p.y])).map(map) }));
      const areas = polygons(r2).map((ps) => ({ ps: dense([...ps, ps[0]]).map(map).filter((p) => Number.isFinite(p.x + p.y)) }));
      left = drawFigure({ curves: [], areas, traces: [...areas.map((a) => ({ ps: a.ps, color: "#1971c2" })), ...lines], points: good.map((e, i) => ({ p: { x: e.a[0], y: e.a[1] }, name: letters[i] })) });
    }
    const right = drawRegion(r2, { points: good.map((e, i) => point(`${letters[i]}'`, ...e.b)) }, undefined, grid(r2.box, (x) => x, (_, y) => y, r2.list));
    const width = Math.max(...left.map((s) => (s.x ?? 0) + ("points" in s && s.points ? Math.max(...(s.points as P[]).map((p) => p[0])) : 0)));
    const shift = width + 110;
    const y = 230;
    return [
      ...left,
      { type: "arrow", x: width + 26, y, points: [[0, 0], [44, 0]] as never, strokeColor: "#495057", strokeWidth: 2, roughness: 0 } as Skeleton,
      ...right.map((s) => ({ ...s, x: (s.x ?? 0) + shift, ...(s.type === "text" ? { text: s.text.replace(/x/g, "u").replace(/y/g, "v") } : {}) }) as Skeleton),
    ];
  }
}
/** A straight edge may become a curve, so it needs points in the middle. */
const dense = (ps: readonly P[]): P[] => ps.flatMap((p, i) => { const q = ps[i + 1]; return q ? Array.from({ length: 6 }, (_, k): P => [p[0] + ((q[0] - p[0]) * k) / 6, p[1] + ((q[1] - p[1]) * k) / 6]) : [p]; });
