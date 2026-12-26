import { constant, hasVariable, scaled } from "../analysis/poly";
import { bin, call, derive, evaluate, num, variable, type Env, type Expr } from "../investigate/expr";
import { exactly, partial } from "../multi/common";
import { polarize, writes, type DoubleResult } from "../multi/double";
import type { Region } from "../stats/region";
import { readIn } from "../stats/read";
import { Notes, NoWay, rounded } from "../steps/common";
import { before, close, factor, isNothing, lengthOf, neat, put, r, rule, same, sum, tex, under, vector, type Answer } from "./common";
import { curlOf, form, overCircle, overRegion, regionTex, workOf, type Path } from "./line";
import { level, nested, type Level } from "./nested";

/** Surface integrals, Gauss and Stokes, on the surfaces of the course. */

/** The part of the plane under a surface. */
export type Base = { kind: "disc"; R: number } | { kind: "region"; region: Region };
export type Surface =
  | { kind: "graph"; g: Expr; base: Base }
  | { kind: "sphere"; R: number; half: boolean }
  | { kind: "cylinder"; R: number; from: number; to: number };
export type Body =
  | { kind: "ball"; R: number; half: boolean }
  | { kind: "box"; sides: readonly [number, number, number] }
  | { kind: "between"; low: Expr; high: Expr; R: number }
  | { kind: "tetra"; cuts: readonly [number, number, number] };
export type Lid = "none" | "top" | "bottom";

const [X, Y, Z] = ["x", "y", "z"].map(variable);
const [TH, PH, RHO] = ["θ", "φ", "ρ"].map(variable);
const times = (...list: Expr[]) => list.reduce((a, b) => bin("*", a, b));
const sq = (e: Expr) => bin("^", e, num(2));
const numTex = (v: number) => rounded(tex(constant(v)));
const need = (v: number, name: string) => { if (!(v > 0) || !Number.isFinite(v)) throw new NoWay(`${name} צריך להיות חיובי`); };
const TAU = 2 * Math.PI;

/** ax + by + cz = d in the first octant: where it meets the axes, z as a function, and the triangle under it. */
export function readPlane(latex: string): { cuts: [number, number, number]; g: Expr; region: Region; latex: string } {
  const sides = latex.split("=");
  if (sides.length !== 2) throw new NoWay("כותבים את המישור כמשוואה, למשל x+y+z=1");
  const [L, R] = sides.map((s) => readIn(s, ["x", "y", "z"], "none").e);
  const f = bin("-", L, R);
  const at = (x: number, y: number, z: number) => evaluate(f, { x, y, z });
  const d = -at(0, 0, 0);
  const n = [at(1, 0, 0) + d, at(0, 1, 0) + d, at(0, 0, 1) + d];
  if (![[2, 3, 5], [-1, 4, 2.5]].every(([x, y, z]) => close(at(x, y, z), n[0] * x + n[1] * y + n[2] * z - d))) throw new NoWay("זאת לא משוואה של מישור");
  const cuts = n.map((k) => d / k) as [number, number, number];
  if (!cuts.every((c) => c > 0 && Number.isFinite(c))) throw new NoWay("המישור צריך לחתוך את שלושת הצירים בצד החיובי, כדי לסגור משולש בתומן הראשון");
  const [a, b, c] = cuts;
  return {
    cuts, latex: `${tex(L)}=${tex(R)}`,
    g: neat(sum([constant(c), scaled(-c / a, X), scaled(-c / b, Y)])),
    region: { outer: "x", a: 0, b: a, low: num(0), high: neat(sum([constant(b), scaled(-b / a, X)])) },
  };
}
export const onRegion = (R: Region): Base => ({ kind: "region", region: R });

// ---------- numbers only ----------

/** A piece of a surface over the square 0 ≤ u, v ≤ 1. `out` says which side is outside. */
interface Patch { at: Expr[]; out: (p: number[]) => number[] }
const [U, V] = ["u", "v"].map(variable);
const mixed = (a: Expr, b: Expr, t: Expr) => sum([a, times(t, bin("-", b, a))]);
const up = () => [0, 0, 1];
const down = () => [0, 0, -1];
const graphPatch = (g: Expr, base: Base, out: Patch["out"]): Patch => {
  const [x, y] = base.kind === "disc" ? (() => {
    const [rad, t] = [scaled(base.R, U), scaled(TAU, V)];
    return [times(rad, call("cos", t)), times(rad, call("sin", t))];
  })() : (() => {
    const { region: R } = base;
    if (typeof R.low === "number" || typeof R.high === "number") throw new NoWay("התחום צריך להיות חסום");
    const o = mixed(constant(R.a), constant(R.b), U);
    const i = mixed(put(R.low, [R.outer], [o]), put(R.high, [R.outer], [o]), V);
    return R.outer === "x" ? [o, i] : [i, o];
  })();
  return { at: [x, y, put(g, ["x", "y"], [x, y])], out };
};
const spherePatch = (R: number, half: boolean): Patch => {
  const [p, t] = [scaled(half ? Math.PI / 2 : Math.PI, U), scaled(TAU, V)];
  return { at: [scaled(R, times(call("sin", p), call("cos", t))), scaled(R, times(call("sin", p), call("sin", t))), scaled(R, call("cos", p))], out: (q) => q };
};
const wallPatch = (R: number, low: Expr, high: Expr): Patch => {
  const t = scaled(TAU, V);
  const [x, y] = [scaled(R, call("cos", t)), scaled(R, call("sin", t))];
  return { at: [x, y, mixed(put(low, ["x", "y"], [x, y]), put(high, ["x", "y"], [x, y]), U)], out: ([a, b]) => [a, b, 0] };
};
/** ∬ F·n dS, or ∬ f dS when f is one function. */
export function overPatch(F: Expr | readonly Expr[], { at, out }: Patch): number {
  const [du, dv] = ["u", "v"].map((v) => at.map((e) => derive(e, v)));
  const list = Array.isArray(F) ? (F as readonly Expr[]) : null;
  return rule((u) => rule((v) => {
    const env = { u, v };
    const [p, a, b] = [at, du, dv].map((l) => l.map((e) => evaluate(e, env)));
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const where: Env = { x: p[0], y: p[1], z: p[2] };
    if (!list) return evaluate(F as Expr, where) * Math.hypot(...n);
    const o = out(p);
    const sign = Math.sign(n[0] * o[0] + n[1] * o[1] + n[2] * o[2]) || 0;
    return sign * list.reduce((s, f, i) => s + evaluate(f, where) * n[i], 0);
  }, 0, 1, 2), 0, 1, 2);
}
const patchOf = (S: Surface): Patch => (S.kind === "graph" ? graphPatch(S.g, S.base, up) : S.kind === "sphere" ? spherePatch(S.R, S.half) : wallPatch(S.R, constant(S.from), constant(S.to)));

// ---------- surface integrals ----------

const baseTex = (b: Base) => (b.kind === "disc" ? `x^2+y^2\\le ${numTex(b.R ** 2)}` : regionTex(b.region));
export function surfaceText(S: Surface): string {
  if (S.kind === "graph") return r`$z=${tex(S.g)}$ מעל $${baseTex(S.base)}$`;
  if (S.kind === "sphere") return S.half ? r`חצי הספירה העליון $x^2+y^2+z^2=${numTex(S.R ** 2)},\ z\ge0$` : r`הספירה $x^2+y^2+z^2=${numTex(S.R ** 2)}$`;
  return r`מעטפת הגליל $x^2+y^2=${numTex(S.R ** 2)},\ ${numTex(S.from)}\le z\le ${numTex(S.to)}$`;
}
function check(S: Surface) {
  if (S.kind === "graph") {
    if (S.base.kind === "disc") need(S.base.R, "הרדיוס");
    const { base, g } = S;
    const inside = base.kind === "disc" ? [[0.3, 0.2], [-0.5, 0.6], [0.7, -0.6], [-0.4, -0.8]].map(([x, y]) => [x * base.R, y * base.R]) : [];
    if (inside.some(([x, y]) => !Number.isFinite(evaluate(g, { x, y })))) throw new NoWay("הפונקציה של המשטח לא מוגדרת בכל התחום");
  } else {
    need(S.R, "הרדיוס");
    if (S.kind === "cylinder" && !(S.from < S.to)) throw new NoWay("הגובה ההתחלתי צריך להיות קטן מהסופי");
  }
}
interface Total { value: number; verified: boolean; note?: string; form?: Expr | null }
const overBase = (h: Expr, base: Base, notes: Notes): Total => {
  if (same(h, num(0)) || isNothing(h)) {
    notes.say("הפונקציה היא אפס", r`\iint_D 0\,dA=0`);
    return { value: 0, verified: true };
  }
  if (base.kind === "disc") return overCircle(h, base.R, [0, 0], notes);
  const d: DoubleResult = overRegion(h, base.region);
  notes.steps.push(...d.steps);
  return d;
};
/** x = R sinφ cosθ, … or x = R cosθ, … */
const paramOf = (S: Exclude<Surface, { kind: "graph" }>) =>
  S.kind === "sphere"
    ? [scaled(S.R, times(call("sin", PH), call("cos", TH))), scaled(S.R, times(call("sin", PH), call("sin", TH))), scaled(S.R, call("cos", PH))]
    : [scaled(S.R, call("cos", TH)), scaled(S.R, call("sin", TH)), Z];
const levelsOf = (S: Exclude<Surface, { kind: "graph" }>): Level[] =>
  S.kind === "sphere" ? [level("φ", 0, S.half ? Math.PI / 2 : Math.PI), level("θ", 0, TAU)] : [level("z", S.from, S.to), level("θ", 0, TAU)];
const rangesTex = (list: readonly Level[]) => list.map((l) => `${rounded(tex(l.lo))}\\le ${tex(variable(l.v)).trim()}\\le ${rounded(tex(l.hi))}`).join(",\\quad ");
const namedParam = (at: readonly Expr[]) => ["x", "y", "z"].map((v, i) => `${v}=${tex(at[i])}`).filter((s) => s !== "z=z").join(",\\quad ");
const FLUX = r`\iint_S ${under("F")}\cdot\hat n\,dS`;

/** ∬ f dS, and the area when f = 1. */
export function scalarSurface(f: Expr, S: Surface): Answer {
  check(S);
  const notes = new Notes();
  const area = f.t === "num" && f.v === 1;
  const name = area ? "S" : r`\iint_S f\,dS`;
  let result: Total;
  if (S.kind === "graph") {
    const [gx, gy] = [partial(S.g, "x"), partial(S.g, "y")].map(neat);
    notes.say("הנגזרות החלקיות של המשטח", `z_x=${tex(gx)},\\quad z_y=${tex(gy)}`);
    const { square, root } = lengthOf([num(1), gx, gy], { x: 0.41, y: 0.37 });
    const plain = r`\sqrt{${tex(square)}}`;
    notes.say("אלמנט השטח של גרף", r`dS=\sqrt{1+z_x^2+z_y^2}\,dA=${tex(root) === plain ? "" : `${plain}\\,dA=`}${before(root)}dA`);
    const on = neat(put(f, ["z"], [S.g]));
    if (!area && !same(on, f)) notes.say("הפונקציה על המשטח, אחרי הצבת $z$", `f=${tex(on)}`);
    const h = neat(times(on, root));
    notes.say("עוברים לאינטגרל כפול על ההיטל $D$", `${name}=\\iint_D ${before(h)}dA`);
    result = overBase(h, S.base, notes);
  } else {
    const at = paramOf(S);
    const levels = levelsOf(S);
    notes.say("פרמטריזציה של המשטח", `${namedParam(at)},\\qquad ${rangesTex(levels)}`);
    const dS = S.kind === "sphere" ? scaled(S.R ** 2, call("sin", PH)) : constant(S.R);
    notes.say("אלמנט השטח", S.kind === "sphere" ? `dS=R^2\\sin\\varphi\\,d\\varphi\\,d\\theta=${before(dS)}d\\varphi\\,d\\theta` : `dS=R\\,d\\theta\\,dz=${before(dS)}d\\theta\\,dz`);
    const on = neat(put(f, ["x", "y", "z"], at));
    if (!area) notes.say("הפונקציה על המשטח", `f=${tex(on)}`);
    result = nested(neat(times(on, dS)), levels, notes);
  }
  notes.say("התשובה", `${name}${writes(result.value, result.form ?? null)}`);
  const real = overPatch(f, patchOf(S));
  return { question: area ? `חשבו את שטח הפנים של ${surfaceText(S)}.` : r`חשבו את $\iint_S ${before(f)}dS$, כאשר $S$ הוא ${surfaceText(S)}.`, steps: notes.steps, note: result.note, verified: result.note !== undefined || (result.verified && close(real, result.value, 1e-4)) };
}

/** F·(−z_x, −z_y, 1) on the graph, and the lines that lead to it. */
function graphFlux(F: readonly Expr[], g: Expr, turn: 1 | -1, notes: Notes, name: string): Expr {
  const [gx, gy] = [partial(g, "x"), partial(g, "y")].map(neat);
  const n = [scaled(-turn, gx), scaled(-turn, gy), num(turn)].map(neat);
  notes.say(`הנורמל של גרף, כלפי ${turn > 0 ? "מעלה" : "מטה"}`, r`\hat n\,dS=${turn > 0 ? "" : "-"}\left(-z_x,\ -z_y,\ 1\right)dA=${vector(n)}\,dA`);
  const on = F.map((f) => neat(put(f, ["z"], [g])));
  if (F.some((f, i) => !same(on[i], f))) notes.say("השדה על המשטח, אחרי הצבת $z$", r`${name}=${vector(on)}`);
  const h = neat(sum(on.map((f, i) => times(f, n[i]))));
  notes.say("המכפלה הסקלרית", r`${name}\cdot\left(${n.map(tex).join(",\\ ")}\right)=${tex(h)}`);
  return h;
}

/** ∬ F·n dS. turn = 1: up for a graph, out for a sphere and a cylinder. */
export function flux(F: Expr[], S: Surface, turn: 1 | -1): Answer {
  check(S);
  const notes = new Notes();
  const side = S.kind === "graph" ? (turn > 0 ? "כלפי מעלה" : "כלפי מטה") : turn > 0 ? "החוצה" : "פנימה";
  let result: Total;
  if (S.kind === "graph") {
    const h = graphFlux(F, S.g, turn, notes, under("F"));
    notes.say("השטף כאינטגרל כפול על ההיטל $D$", r`${FLUX}=\iint_D ${isNothing(h) ? "0\\," : before(h)}dA`);
    result = overBase(h, S.base, notes);
  } else {
    const at = paramOf(S);
    const levels = levelsOf(S);
    const sphere = S.kind === "sphere";
    notes.say("פרמטריזציה של המשטח", `${namedParam(at)},\\qquad ${rangesTex(levels)}`);
    const own = sphere ? [X, Y, Z] : [X, Y, num(0)];
    notes.say(`הנורמל ${side}, ואלמנט השטח`, r`\hat n=${turn < 0 ? "-" : ""}${S.R === 1 ? "" : r`\frac1{${numTex(S.R)}}`}${vector(own)},\qquad dS=${sphere ? `${before(scaled(S.R ** 2, call("sin", PH)))}d\\varphi\\,d\\theta` : `${before(constant(S.R))}d\\theta\\,dz`}`);
    const dot = neat(scaled(turn / S.R, sum(F.map((f, i) => times(f, own[i])))));
    const on = neat(put(dot, ["x", "y", "z"], at));
    notes.say("המכפלה הסקלרית על המשטח", r`${under("F")}\cdot\hat n=${tex(dot)}${tex(on) === tex(dot) ? "" : `=${tex(on)}`}`);
    const h = neat(times(on, sphere ? scaled(S.R ** 2, call("sin", PH)) : constant(S.R)));
    notes.say("השטף", r`${FLUX}=${`\\int_{${levels.map((l) => `${rounded(tex(l.lo))}}^{${rounded(tex(l.hi))}}`).join("\\int_{")}`} ${isNothing(h) ? "0\\," : before(h)}d\theta\,d${sphere ? "\\varphi" : "z"}`);
    result = nested(h, levels, notes);
  }
  notes.say("התשובה", `${FLUX}${writes(result.value, result.form ?? null)}`);
  const real = turn * overPatch(F, patchOf(S));
  return { question: r`חשבו את השטף של $${under("F")}=${vector(F)}$ דרך ${surfaceText(S)}, כשהנורמל ${side}.`, steps: notes.steps, note: result.note, verified: result.note !== undefined || (result.verified && close(real, result.value, 1e-4)) };
}

// ---------- Gauss ----------

const cone = (g: Expr) => neat(polarize(g));
function bodyText(B: Body): string {
  switch (B.kind) {
    case "ball": return B.half ? r`חצי הכדור $x^2+y^2+z^2\le ${numTex(B.R ** 2)},\ z\ge0$` : r`הכדור $x^2+y^2+z^2\le ${numTex(B.R ** 2)}$`;
    case "box": return r`התיבה $0\le x\le ${numTex(B.sides[0])},\ 0\le y\le ${numTex(B.sides[1])},\ 0\le z\le ${numTex(B.sides[2])}$`;
    case "tetra": return r`הפירמידה שחסומה במישורי הצירים ובמישור $${tex(sum(["x", "y", "z"].map((v, i) => scaled(1 / B.cuts[i], variable(v)))))}=1$`;
    default: return hasVariable(B.low) || hasVariable(B.high)
      ? r`הגוף $${tex(B.low)}\le z\le ${tex(B.high)}$ מעל $x^2+y^2\le ${numTex(B.R ** 2)}$`
      : r`הגליל $x^2+y^2\le ${numTex(B.R ** 2)},\ ${tex(B.low)}\le z\le ${tex(B.high)}$`;
  }
}
const planeUnder = (cuts: readonly [number, number, number]) => ({ g: neat(sum([constant(cuts[2]), scaled(-cuts[2] / cuts[0], X), scaled(-cuts[2] / cuts[1], Y)])), side: neat(sum([constant(cuts[1]), scaled(-cuts[1] / cuts[0], X)])) });
/** All the faces, with the normal to the outside. */
function patches(B: Body): Patch[] {
  if (B.kind === "ball") return B.half ? [spherePatch(B.R, true), graphPatch(num(0), { kind: "disc", R: B.R }, down)] : [spherePatch(B.R, false)];
  if (B.kind === "between") {
    const base: Base = { kind: "disc", R: B.R };
    return [graphPatch(B.high, base, up), graphPatch(B.low, base, down), wallPatch(B.R, B.low, B.high)];
  }
  const face = (at: Expr[], out: number[]): Patch => ({ at, out: () => out });
  if (B.kind === "box") {
    const [a, b, c] = B.sides;
    const [x, y, z] = [scaled(a, U), scaled(b, V), scaled(c, V)];
    const yu = scaled(b, U);
    return [face([constant(a), yu, z], [1, 0, 0]), face([num(0), yu, z], [-1, 0, 0]), face([x, constant(b), z], [0, 1, 0]), face([x, num(0), z], [0, -1, 0]), face([x, y, constant(c)], [0, 0, 1]), face([x, y, num(0)], [0, 0, -1])];
  }
  const { cuts: [a, b, c] } = B;
  const { g, side } = planeUnder(B.cuts);
  const base = onRegion({ outer: "x", a: 0, b: a, low: num(0), high: side });
  const rest = bin("-", num(1), U);
  return [graphPatch(g, base, up), graphPatch(num(0), base, down), face([scaled(a, U), num(0), scaled(c, times(V, rest))], [0, -1, 0]), face([num(0), scaled(b, U), scaled(c, times(V, rest))], [-1, 0, 0])];
}
/** The volume that is known by heart. */
function volumeOf(B: Body): { value: number; formula: string } | null {
  if (B.kind === "ball") return { value: (B.half ? 2 : 4) / 3 * Math.PI * B.R ** 3, formula: r`V=${B.half ? r`\frac{2\pi R^3}3` : r`\frac{4\pi R^3}3`}` };
  if (B.kind === "box") return { value: B.sides[0] * B.sides[1] * B.sides[2], formula: "V=abc" };
  if (B.kind === "tetra") return { value: (B.cuts[0] * B.cuts[1] * B.cuts[2]) / 6, formula: r`V=\frac{abc}6` };
  if (!hasVariable(B.low) && !hasVariable(B.high)) return { value: Math.PI * B.R ** 2 * (evaluate(B.high, {}) - evaluate(B.low, {})), formula: r`V=\pi R^2h` };
  return null;
}
/** The triple integral of a function over the body. */
function overBody(f: Expr, B: Body, notes: Notes) {
  const say = (where: string, latex: string) => notes.say(where, latex);
  const triple = (list: Level[], h: Expr) => {
    notes.say("הגבולות", rangesTex(list));
    return nested(h, list, notes);
  };
  if (B.kind === "ball") {
    say("עוברים לקואורדינטות כדוריות", r`x=\rho\sin\varphi\cos\theta,\ y=\rho\sin\varphi\sin\theta,\ z=\rho\cos\varphi,\quad dV=\rho^2\sin\varphi\,d\rho\,d\varphi\,d\theta`);
    const at = [times(RHO, call("sin", PH), call("cos", TH)), times(RHO, call("sin", PH), call("sin", TH)), times(RHO, call("cos", PH))];
    const on = neat(put(f, ["x", "y", "z"], at));
    if (tex(f) !== tex(on)) say("הפונקציה", `${tex(f)}=${tex(on)}`);
    return triple([level("θ", 0, TAU), level("φ", 0, B.half ? Math.PI / 2 : Math.PI), level("ρ", 0, B.R)], neat(times(on, sq(RHO), call("sin", PH))));
  }
  if (B.kind === "between") {
    say("עוברים לקואורדינטות גליליות", r`x=r\cos\theta,\ y=r\sin\theta,\quad dV=r\,dz\,dr\,d\theta`);
    const on = neat(polarize(f));
    if (tex(f) !== tex(on)) say("הפונקציה", `${tex(f)}=${tex(on)}`);
    return triple([level("θ", 0, TAU), level("r", 0, B.R), level("z", cone(B.low), cone(B.high))], neat(times(on, variable("r"))));
  }
  if (B.kind === "box") return triple([level("x", 0, B.sides[0]), level("y", 0, B.sides[1]), level("z", 0, B.sides[2])], f);
  const { g, side } = planeUnder(B.cuts);
  return triple([level("x", 0, B.cuts[0]), level("y", num(0), side), level("z", num(0), g)], f);
}
/** The flat face that is left out: its height and the radius of its circle. */
function faceOf(B: Body, lid: Lid): number | null {
  if (lid === "none") return null;
  if (B.kind === "ball" && B.half && lid === "bottom") return 0;
  const g = B.kind === "between" ? (lid === "top" ? B.high : B.low) : null;
  if (!g || hasVariable(g)) throw new NoWay(`לגוף הזה אין ${lid === "top" ? "מכסה עליון" : "בסיס תחתון"} שהוא עיגול שטוח`);
  return evaluate(g, {});
}

export function gauss(F: Expr[], B: Body, lid: Lid): Answer {
  if (B.kind === "ball" || B.kind === "between") need(B.R, "הרדיוס");
  else (B.kind === "box" ? B.sides : B.cuts).forEach((v) => need(v, "כל אורך"));
  if (B.kind === "between") {
    const { low, high, R } = B;
    if ([[0, 0.01], [0.5, 0.2], [-0.6, 0.4], [0.1, -0.9]].some(([x, y]) => !(evaluate(low, { x: x * R, y: y * R }) <= evaluate(high, { x: x * R, y: y * R })))) throw new NoWay("המשטח התחתון צריך להיות מתחת לעליון בכל העיגול");
  }
  const height = faceOf(B, lid);
  const notes = new Notes();
  const at0 = F.map((f) => evaluate(f, { x: 0, y: 0, z: 0 }));
  if (B.kind === "ball" && !B.half && at0.some((v) => !Number.isFinite(v))) {
    notes.tell("השדה לא מוגדר בראשית, שנמצאת **בתוך** הכדור. לכן אי אפשר להשתמש במשפט גאוס, ומחשבים את השטף ישירות.");
    const direct = flux(F, { kind: "sphere", R: B.R, half: false }, 1);
    return { ...direct, question: r`חשבו את השטף החוצה של $${under("F")}=${vector(F)}$ דרך השפה של ${bodyText(B)}.`, steps: [...notes.steps, ...direct.steps] };
  }
  if (height !== null) notes.tell(`המשטח לא סגור. **סוגרים אותו** בעיגול $S_1$ בגובה $z=${numTex(height)}$, משתמשים במשפט גאוס ומחסרים את השטף דרך העיגול.`);
  notes.say("משפט גאוס", r`\oiint_{\partial V}${under("F")}\cdot\hat n\,dS=\iiint_V\operatorname{div}${under("F")}\,dV`);
  const parts = F.map((f, i) => partial(f, ["x", "y", "z"][i]));
  const div = neat(sum(parts));
  notes.say("הדיברגנץ", r`\operatorname{div}${under("F")}=P_x+Q_y+R_z=${tex(div)}`);
  let result: Total;
  const known = volumeOf(B);
  if (isNothing(div)) {
    notes.tell("הדיברגנץ הוא אפס בכל הגוף, ולכן השטף דרך המשטח הסגור הוא $0$.");
    result = { value: 0, verified: true };
  } else if (!hasVariable(div) && known) {
    const c = evaluate(div, {});
    result = { value: c * known.value, verified: true };
    notes.say("הדיברגנץ קבוע, ולכן כופלים בנפח", r`\iiint_V ${before(div)}dV=${c === 1 ? "" : `${factor(div)}\\cdot `}V,\qquad ${known.formula}${writes(known.value, null)}`);
    notes.say("השטף דרך המשטח הסגור", r`\iiint_V ${before(div)}dV${writes(result.value, null)}`);
  } else result = overBody(div, B, notes);
  const closedForm = result.form ?? null;
  let [value, form2, note] = [result.value, closedForm, result.note];
  let real = patches(B).reduce((s, p) => s + overPatch(F, p), 0);
  if (height !== null) {
    const R = (B as { R: number }).R;
    const side = lid === "top" ? 1 : -1;
    const g = constant(height);
    const own = neat(scaled(side, put(F[2], ["z"], [g])));
    notes.say(`השטף דרך העיגול שהוספנו. הנורמל שלו $\\left(0,0,${side}\\right)$, ולכן נשאר רק הרכיב השלישי של השדה`, r`\iint_{S_1}${under("F")}\cdot\hat n\,dS=\iint_{x^2+y^2\le ${numTex(R * R)}}${isNothing(own) ? "0\\," : before(own)}dA`);
    const flat = overBase(own, { kind: "disc", R }, notes);
    note = note ?? flat.note;
    const closed = value;
    value = closed - flat.value;
    const [first, second] = [closedForm ?? constant(closed), flat.form ?? constant(flat.value)];
    form2 = exactly(bin("-", first, second));
    const show = (v: Expr) => rounded(tex(v));
    notes.say("מחסרים", r`\iint_S${under("F")}\cdot\hat n\,dS=${show(first)}-${rounded(factor(second))}${writes(Math.abs(value) < 1e-12 ? 0 : value, form2)}`);
    real -= overPatch(F, graphPatch(g, { kind: "disc", R }, lid === "top" ? up : down));
  } else notes.say("התשובה", r`\oiint_{\partial V}${under("F")}\cdot\hat n\,dS${writes(value, form2)}`);
  const what = height === null ? `השפה של ${bodyText(B)}` : `השפה של ${bodyText(B)}, **בלי** ה${lid === "top" ? "מכסה העליון" : "בסיס"} $z=${numTex(height)}$`;
  return { question: r`חשבו את השטף החוצה של $${under("F")}=${vector(F)}$ דרך ${what}.`, steps: notes.steps, note, verified: note !== undefined || (result.verified && close(real, value, 1e-4)) };
}

// ---------- Stokes ----------

/** ∮ F·dr on the boundary of the graph, with numbers only. */
function boundary(F: Expr[], g: Expr, base: Base): number {
  const T = variable("t");
  const go = (x: Expr, y: Expr, a: number, b: number) => (a === b ? 0 : workOf(F, { at: [x, y, put(g, ["x", "y"], [x, y])], from: constant(a), to: constant(b), text: "" } as Path));
  if (base.kind === "disc") return go(scaled(base.R, call("cos", T)), scaled(base.R, call("sin", T)), 0, TAU);
  const { outer, a, b, low, high } = base.region;
  if (typeof low === "number" || typeof high === "number") throw new NoWay("התחום צריך להיות חסום");
  const side = (s: Expr, from: number, to: number) => { const by = put(s, [outer], [T]); return outer === "x" ? go(T, by, from, to) : go(by, T, from, to); };
  const v = (s: Expr, u: number) => evaluate(s, { [outer]: u });
  const wall = (u: number, from: number, to: number) => (outer === "x" ? go(constant(u), T, from, to) : go(T, constant(u), from, to));
  const loop = side(low, a, b) + wall(b, v(low, b), v(high, b)) + side(high, b, a) + wall(a, v(high, a), v(low, a));
  return outer === "x" ? loop : -loop;
}
/** ∮ F·dr along the edge of z = g over a disc or a region. turn = 1: against the clock, seen from above. */
export function stokes(F: Expr[], g: Expr, base: Base, turn: 1 | -1, text?: string): Answer {
  check({ kind: "graph", g, base });
  const notes = new Notes();
  const name = r`\oint_C ${under("F")}\cdot d${under("r")}`;
  notes.say("משפט סטוקס", r`${name}=\iint_S\operatorname{rot}${under("F")}\cdot\hat n\,dS`);
  notes.tell(`בוחרים משטח פשוט שהעקומה היא השפה שלו: $S$ הוא החלק של $z=${tex(g)}$ מעל $${baseTex(base)}$. לפי כלל יד ימין הנורמל פונה כלפי **${turn > 0 ? "מעלה" : "מטה"}**.`);
  const rot = curlOf(F);
  notes.say("הרוטור", r`\operatorname{rot}${under("F")}=\left(R_y-Q_z,\ P_z-R_x,\ Q_x-P_y\right)=${vector(rot)}`);
  let result: Total;
  if (rot.every(isNothing)) {
    notes.tell("הרוטור הוא אפס, ולכן השדה משמר והאינטגרל על מסלול סגור הוא $0$.");
    result = { value: 0, verified: true };
  } else {
    const h = graphFlux(rot, g, turn, notes, r`\operatorname{rot}${under("F")}`);
    notes.say("אינטגרל כפול על ההיטל $D$", r`${name}=\iint_D ${isNothing(h) ? "0\\," : before(h)}dA`);
    result = overBase(h, base, notes);
  }
  notes.say("התשובה", `${name}${writes(result.value, result.form ?? null)}`);
  const real = turn * boundary(F, g, base);
  const curve = text ?? (base.kind === "disc" ? r`החיתוך של הגליל $x^2+y^2=${numTex(base.R ** 2)}$ עם $z=${tex(g)}$` : r`השפה של המשטח $z=${tex(g)}$ מעל $${baseTex(base)}$`);
  return { question: r`חשבו את $\oint_C ${form(F)}$, כאשר $C$ היא ${curve}, ${turn > 0 ? "נגד" : "עם"} כיוון השעון במבט מלמעלה.`, steps: notes.steps, note: result.note, verified: result.note !== undefined || (result.verified && close(real, result.value, 1e-5)) };
}
