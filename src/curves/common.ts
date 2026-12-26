import { constant, hasVariable, scaled } from "../analysis/poly";
import { quad } from "../analysis/quadrature";
import { drawFigure } from "../analytic/figure";
import { bin, call, derive, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { before, close, lengthOf, neat, r, squared, sum, tex as written, type Answer } from "../fields/common";
import { level, nested } from "../fields/nested";
import { exactly } from "../multi/common";
import { writes } from "../multi/double";
import type { Skeleton } from "../probability/shapes";
import { isLong, isZero, Notes, NoWay, rounded } from "../steps/common";

/** Curves in the plane that aren't graphs: x(t), y(t), and r(θ). */

export { neat, r, close, before };
export const tex = (e: Expr) => written(e).trim();
export type { Answer };
/** The letter of a curve: t, or θ in polar coordinates. */
export type Letter = "t" | "θ";
export interface Range { from: number; to: number }
export const T = variable("t");
export const TH = variable("θ");
export const times = (...list: Expr[]) => list.reduce((a, b) => bin("*", a, b));
export const square = (e: Expr) => bin("^", e, num(2));
export const numTex = (v: number) => rounded(tex(constant(v)));
export const nameOf = (v: Letter) => (v === "θ" ? r`\theta` : "t");
export const d = (e: Expr, v: Letter) => (hasVariable(e) ? neat(derive(e, v)) : num(0));
export const f = (e: Expr, v: Letter) => (x: number) => evaluate(e, { [v]: x });

/** The value of e at a point: exact when there is a short form. */
export interface Value { value: number; expr: Expr; tex: string; /** "= 1/2" or "≈ 0.514" */ equal: string }
export function valueAt(e: Expr, v: Letter, x: number): Value {
  const value = evaluate(e, { [v]: x });
  const clean = Math.abs(value) < 1e-10 ? 0 : value;
  const short = constant(clean);
  const exact = isLong(tex(short)) ? exactly(substitute(e, v, constant(x))) : null;
  const expr = exact && Math.abs(evaluate(exact, {}) - clean) < 1e-9 * (1 + Math.abs(clean)) && tex(exact).length < 40 ? exact : short;
  const t = tex(expr);
  return { value: clean, expr, tex: rounded(t), equal: `${isLong(t) ? "\\approx " : "="}${rounded(t)}` };
}
/** What is left outside of braces and brackets. */
function outside(t: string): string {
  let [before, now] = ["", t];
  while (before !== now) { before = now; now = now.replace(/\{[^{}]*\}/g, "").replace(/\\left\((?:(?!\\left\(|\\right\)).)*\\right\)/g, ""); }
  return now;
}
export const inBrackets = (t: string) => (/[+-]/.test(outside(t)) ? r`\left(${t}\right)` : t);
/** Before a power: a fraction needs brackets too. */
export const powerBase = (t: string) => (/\\frac|\\sqrt|\s|\\pi/.test(t) ? r`\left(${t}\right)` : inBrackets(t));
export const pointTex = (x: Value, y: Value) => r`\left(${x.tex},\ ${y.tex}\right)`;

export function checkRange({ from, to }: Range, list: readonly Expr[], v: Letter) {
  if (!(from < to)) throw new NoWay(`הטווח של ${v} צריך להיות מהקטן לגדול`);
  if (to - from > 100) throw new NoWay(`הטווח של ${v} גדול מדי לכלי`);
  for (let i = 0; i <= 80; i++) {
    const x = from + ((to - from) * Math.min(0.9999, Math.max(0.0001, i / 80)));
    if (list.some((e) => !Number.isFinite(evaluate(e, { [v]: x })))) throw new NoWay("העקומה לא מוגדרת בכל הטווח");
  }
}
/** Where g is zero between two numbers, also where it only touches zero. */
export function zeros(g: (x: number) => number, from: number, to: number, N = 1440): number[] {
  const out: number[] = [];
  const h = (to - from) / N;
  const add = (x: number) => { if (x > from - 1e-9 && x < to + 1e-9 && !out.some((y) => Math.abs(y - x) < 1e-5)) out.push(Math.abs(x) < 1e-9 ? 0 : x); };
  const ys = Array.from({ length: N + 1 }, (_, i) => g(from + i * h));
  const most = Math.max(...ys.filter(Number.isFinite).map(Math.abs), 1e-9);
  for (let i = 0; i <= N; i++) {
    const x = from + i * h;
    if (Math.abs(ys[i]) < 1e-11 * most) { add(x); continue; }
    if (i < N && ys[i] * ys[i + 1] < 0) {
      let [lo, hi] = [x, x + h];
      for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (g(m) * g(lo) > 0) lo = m; else hi = m; }
      if (Math.abs(g((lo + hi) / 2)) < 1e-6 * most) add((lo + hi) / 2);
    } else if (i && i < N && Math.abs(ys[i]) <= Math.abs(ys[i - 1]) && Math.abs(ys[i]) <= Math.abs(ys[i + 1])) {
      let [lo, hi] = [x - h, x + h];
      for (let k = 0; k < 90; k++) { const [p, q] = [lo + (hi - lo) / 3, hi - (hi - lo) / 3]; if (Math.abs(g(p)) < Math.abs(g(q))) hi = q; else lo = p; }
      if (Math.abs(g((lo + hi) / 2)) < 1e-9 * most) add(Number(((lo + hi) / 2).toFixed(7)));
    }
  }
  // a zero that is a known number is written as one
  return out.map((x) => { const c = constant(Number(x.toFixed(6)) === Math.round(x) ? Math.round(x) : x); return evaluate(c, {}); }).sort((a, b) => a - b);
}

/** The sum of the squares as A + B·cos(kt), when it's the identity of a difference of angles that makes it short. */
function oneWave(parts: readonly Expr[], v: Letter): Expr | null {
  const S = (x: number) => parts.reduce((s, e) => s + evaluate(e, { [v]: x }) ** 2, 0);
  const plain = lengthOf(parts, { [v]: 0.7 }).square;
  if (tex(plain).length < 30) return null;
  for (let k = 1; k <= 8; k++) {
    const [p, q] = [0.3, 1.1].map((x) => Math.cos(k * x));
    const B = (S(0.3) - S(1.1)) / (p - q);
    const A = S(0.3) - B * p;
    if ([0.55, 1.7, 2.9, 4.1, 5.3].every((x) => close(S(x), A + B * Math.cos(k * x), 1e-9))) return neat(bin("+", constant(A), scaled(B, call("cos", neat(scaled(k, variable(v)))))));
  }
  return null;
}
/** ∫ of the length of (a, b, …), divided where the root changes its sign. `name` is what is calculated. */
export function lengthSteps(notes: Notes, parts: readonly Expr[], v: Letter, { from, to }: Range, formula: string, why: string): Answer["form"] | undefined {
  const point = { [v]: from + 0.41 * (to - from) };
  const short = oneWave(parts, v);
  const { square: inside, root } = lengthOf(short ? [call("sqrt", short)] : parts, point);
  const under = parts.filter((e) => !isZero(e)).map(squared).join("+");
  notes.say(why, `${formula}=\\int_{${numTex(from)}}^{${numTex(to)}}\\sqrt{${under}}\\,d${nameOf(v)}`);
  if (short) notes.aside("מפשטים בעזרת הזהויות", r`\sin^2\alpha+\cos^2\alpha=1,\qquad \cos\alpha\cos\beta+\sin\alpha\sin\beta=\cos\left(\alpha-\beta\right)`);
  const plain = r`\sqrt{${tex(inside)}}`;
  const bare = (t: string) => t.replace(/\s/g, "");
  const speed = (x: number) => Math.hypot(...parts.map((e) => evaluate(e, { [v]: x })));
  const same = (a: Expr, x: number) => close(evaluate(a, { [v]: x }), speed(x), 1e-8);
  const samples = Array.from({ length: 60 }, (_, i) => from + ((to - from) * (i + 0.5)) / 60);
  const smooth = samples.every((x) => same(root, x));
  if (bare(tex(root)) === bare(plain)) notes.say("מפשטים את מה שבתוך השורש", `L=\\int_{${numTex(from)}}^{${numTex(to)}}${plain}\\,d${nameOf(v)}`);
  else notes.say("מפשטים ומוציאים שורש", `${plain}=${smooth ? tex(root) : r`\left|${tex(root).replace(/^-/, "")}\right|`}`);
  if (smooth) {
    const all = nested(root, [level(v, from, to)], notes, "L");
    return close(all.value, quad(speed, from, to), 1e-6) ? all.form : undefined;
  }
  const cuts = [from, ...zeros((x) => evaluate(root, { [v]: x }), from, to).filter((x) => x > from + 1e-6 && x < to - 1e-6), to];
  const pieces = cuts.slice(1).map((end, i) => {
    const [a, b] = [cuts[i], end];
    const sign = Math.sign(evaluate(root, { [v]: (a + b) / 2 }));
    return { a, b, e: sign < 0 ? neat(scaled(-1, root)) : root, value: quad(speed, a, b) };
  });
  notes.tell(`הביטוי שבתוך הערך המוחלט מחליף סימן ב-$${nameOf(v)}=${cuts.slice(1, -1).map(numTex).join(",\\ ")}$, ולכן מחלקים שם את הטווח.`);
  const total = pieces.reduce((s, p) => s + p.value, 0);
  if (pieces.every((p) => close(p.value, pieces[0].value, 1e-7))) {
    const one = nested(pieces[0].e, [level(v, pieces[0].a, pieces[0].b)], notes, "L_1");
    if (!one.form) return null;
    const form = neat(scaled(pieces.length, one.form));
    notes.say(`${pieces.length} החלקים שווים, לפי הסימטריה של העקומה`, `L=${pieces.length}\\cdot ${inBrackets(tex(one.form))}${writes(evaluate(form, {}), form)}`);
    return close(evaluate(form, {}), total, 1e-6) ? form : undefined;
  }
  const values = pieces.map((p, i) => nested(p.e, [level(v, p.a, p.b)], notes, `L_${i + 1}`));
  if (values.some((x) => !x.form)) return null;
  const form = neat(sum(values.map((x) => x.form!)));
  notes.say("מחברים", `L=${values.map((_, i) => `L_${i + 1}`).join("+")}${writes(evaluate(form, {}), form)}`);
  return close(evaluate(form, {}), total, 1e-6) ? form : undefined;
}

/** The curve on axes, with the points that matter. */
export function curvePicture(list: readonly { x: (t: number) => number; y: (t: number) => number; from: number; to: number; color?: string; arrow?: boolean }[], points: readonly { x: number; y: number; name: string }[] = [], tangents: readonly { x: number; y: number; dx: number; dy: number }[] = []): Skeleton[] | undefined {
  const N = 240;
  const traces = list.map((c) => ({ ps: Array.from({ length: N + 1 }, (_, i) => { const t = c.from + ((c.to - c.from) * i) / N; return { x: c.x(t), y: c.y(t) }; }), color: c.color ?? "#1971c2", arrow: c.arrow }));
  if (traces.some((c) => c.ps.some((p) => !Number.isFinite(p.x + p.y)))) return undefined;
  const all = traces.flatMap((c) => c.ps);
  const size = Math.max(...all.map((p) => p.x), 0) - Math.min(...all.map((p) => p.x), 0) + Math.max(...all.map((p) => p.y), 0) - Math.min(...all.map((p) => p.y), 0);
  const lines = tangents.map(({ x, y, dx, dy }) => { const k = (0.2 * size) / (Math.hypot(dx, dy) || 1); return { ps: [{ x: x - k * dx, y: y - k * dy }, { x: x + k * dx, y: y + k * dy }], color: "#e03131" }; });
  return drawFigure({ curves: [], points: points.map(({ x, y, name }) => ({ p: { x, y }, name })), traces: [...traces, ...lines] });
}
/** y = 2x − 1, or x = 3. */
export function lineTex(x0: Value, y0: Value, slope: Value | null): string {
  if (!slope) return `x=${x0.tex}`;
  const raw = bin("-", y0.expr, times(slope.expr, x0.expr));
  const b = evaluate(raw, {});
  const front = Math.abs(slope.value) < 1e-12 ? "" : Math.abs(slope.value - 1) < 1e-12 ? "x" : Math.abs(slope.value + 1) < 1e-12 ? "-x" : `${slope.tex} x`;
  if (Math.abs(b) < 1e-10) return `y=${front || "0"}`;
  const free = valueAt(raw, "t", 0).tex;
  return `y=${front}${front && !free.startsWith("-") ? "+" : ""}${free}`;
}
/** y + 2 = 3(x − 1) */
export function throughTex(x0: Value, y0: Value, slope: Value): string {
  const minus = (v: string, a: Value) => (Math.abs(a.value) < 1e-12 ? v : a.tex.startsWith("-") && !/[+-]/.test(a.tex.slice(1)) ? `${v}+${a.tex.slice(1)}` : `${v}-${inBrackets(a.tex)}`);
  const [side, m] = [minus("x", x0), Math.abs(slope.value + 1) < 1e-12 ? "-" : /^-[^+-]*$/.test(slope.tex) ? slope.tex : inBrackets(slope.tex)];
  if (Math.abs(slope.value) < 1e-12) return `${minus("y", y0)}=0`;
  const right = Math.abs(slope.value - 1) < 1e-12 ? side : `${m}${side === "x" ? (m === "-" ? "x" : " x") : `\\left(${side}\\right)`}`;
  return `${minus("y", y0)}=${right}`;
}
