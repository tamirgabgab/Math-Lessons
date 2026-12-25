import { limitOf } from "../analysis/asymptotic";
import { integrate } from "../analysis/integrate";
import { build, collect, expOf, factorsOf, isExp, type Item } from "../analysis/integrate";
import { constant, hasVariable, lnAbs, powerOf, scaled, termsOf, toPoly, total } from "../analysis/poly";
import { expand, inverses, simplify } from "../analysis/simplify";
import { bin, derive, evaluate, isConstant, num, substitute, toNotebook, variable, type Env, type Expr } from "../investigate/expr";

/** A side of a region: a formula, or ±Infinity. */
export type Side = Expr | number;
/** The points with outer between a and b, and the other variable between two curves. */
export interface Region {
  outer: "x" | "y";
  a: number;
  b: number;
  low: Side;
  high: Side;
}
/** For outer values between `from` and `to`, the inner variable runs over these intervals. */
export interface Zone {
  from: number;
  to: number;
  parts: { low: Side; high: Side }[];
}
export const innerOf = (outer: "x" | "y") => (outer === "x" ? "y" : "x");
export const sideAt = (s: Side, v: string, at: number) => (typeof s === "number" ? s : evaluate(s, { [v]: at }));
export const sideTex = (s: Side) => (typeof s === "number" ? (s < 0 ? "-\\infty" : "\\infty") : toNotebook(s));
/** A point at the part t of an interval that may be infinite. */
export const between = (lo: number, hi: number, t: number) => (Number.isFinite(lo) && Number.isFinite(hi) ? lo + t * (hi - lo) : Number.isFinite(lo) ? lo + t / (1 - t) : Number.isFinite(hi) ? hi - (1 - t) / t : Math.log(t / (1 - t)));
const near = (x: number, y: number) => x === y || Math.abs(x - y) < 1e-7 * (1 + Math.abs(x));

export function checkRegion(R: Region) {
  if (!(R.a < R.b)) throw new Error("הגבולות המספריים צריכים להיות מהקטן לגדול");
  for (let i = 1; i < 40; i++) {
    const u = between(R.a, R.b, i / 40);
    const [l, h] = [sideAt(R.low, R.outer, u), sideAt(R.high, R.outer, u)];
    if (Number.isNaN(l) || Number.isNaN(h)) throw new Error("אחד מגבולות התחום לא מוגדר בכל הקטע");
    if (!(l < h)) throw new Error(`הגבול התחתון של ${innerOf(R.outer)} גדול מהעליון בחלק מהתחום`);
  }
}

/** The same region with the order of the variables exchanged. null when a boundary can't be inverted. */
export function swap(R: Region): Zone[] | null {
  const { outer: u, a, b, low, high } = R;
  const w = innerOf(u);
  const values: number[] = [];
  for (const s of [low, high]) {
    if (typeof s === "number") {
      values.push(s);
      continue;
    }
    for (const [at, side] of [[a, 1], [b, -1]] as const) {
      const l = limitOf(s, u, { at, side });
      const v = typeof l === "number" ? l : evaluate(s, { [u]: at });
      if (!Number.isNaN(v)) values.push(v);
    }
    // inner extrema of a boundary, such as the top of a circle
    const d = derive(s, u);
    const slope = (t: number) => evaluate(d, { [u]: between(a, b, t) });
    for (let i = 1; i < 200; i++) {
      let [p, q] = [i / 201, (i + 1) / 201];
      if (!(slope(p) * slope(q) < 0)) continue;
      const sign = Math.sign(slope(p));
      for (let k = 0; k < 60; k++) {
        const m = (p + q) / 2;
        if (Math.sign(slope(m)) === sign) p = m;
        else q = m;
      }
      values.push(evaluate(s, { [u]: between(a, b, p) }));
    }
  }
  const ends = [...new Set(values)].sort((p, q) => p - q).filter((v, i, all) => i === 0 || !near(v, all[i - 1])).map((v) => (Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) + 0 : v));
  const inside = (t: number, v: number) => {
    const x = between(a, b, t);
    return sideAt(low, u, x) < v && v < sideAt(high, u, x);
  };
  const N = 1500;
  /** The intervals of the outer variable at one height. */
  const slice = (v: number): [number, number][] => {
    const out: [number, number][] = [];
    let start: number | null = null;
    const cut = (p: number, q: number) => {
      const was = inside(p, v);
      for (let k = 0; k < 60; k++) {
        const m = (p + q) / 2;
        if (inside(m, v) === was) p = m;
        else q = m;
      }
      return between(a, b, (p + q) / 2);
    };
    for (let i = 1; i < N; i++) {
      const now = inside(i / N, v);
      if (i === 1) {
        if (now) start = a;
      } else if (now && start === null) start = cut((i - 1) / N, i / N);
      else if (!now && start !== null) {
        out.push([start, cut((i - 1) / N, i / N)]);
        start = null;
      }
    }
    if (start !== null) out.push([start, b]);
    return out;
  };
  const candidates: Side[] = [a, b].map((v): Side => (Number.isFinite(v) ? constant(v) : v));
  for (const s of [low, high]) if (typeof s !== "number" && hasVariable(s)) candidates.push(...inverses(s, u, variable(w)));
  const zones: Zone[] = [];
  for (let i = 1; i < ends.length; i++) {
    const [from, to] = [ends[i - 1], ends[i]];
    const heights = [0.31, 0.5, 0.72].map((t) => between(from, to, t));
    const slices = heights.map(slice);
    if (slices.some((s) => s.length !== slices[0].length)) return null;
    if (!slices[0].length) continue;
    const parts = slices[0].map((_, k) => {
      const find = (end: 0 | 1) => candidates.find((c) => heights.every((v, j) => near(sideAt(c, w, v), slices[j][k][end])));
      return { low: find(0), high: find(1) };
    });
    if (parts.some((p) => p.low === undefined || p.high === undefined)) return null;
    const point = { [w]: heights[1] };
    const tidy = (s: Side) => (typeof s === "number" ? s : simplify(s, point));
    zones.push({ from, to, parts: parts.map((p) => ({ low: tidy(p.low!), high: tidy(p.high!) })) });
  }
  return zones.length ? zones : null;
}

/** ∫ f dw between two sides, with the other variable as a letter. `point` decides signs. null when no formula was found. */
export function partialIntegral(f: Expr, w: string, low: Side, high: Side, point: Env): Expr | null {
  const out: Expr[] = [];
  for (const term of expand(f)) {
    const { c, items } = factorsOf(term);
    const outside: Item[] = [];
    const inside: Item[] = [];
    const mixed: Item[] = [];
    const exponent: Expr[] = [];
    for (const i of items) {
      const E = isExp(i.base);
      if (E) {
        for (const t of expand(E).map((x) => scaled(i.power, x))) (isConstant(t, w) ? outside : exponent).push(...(isConstant(t, w) ? [{ base: expOf(t), power: 1 }] : [t]) as never[]);
      } else if (isConstant(i.base, w)) outside.push(i);
      else (onlyIn(i.base, w) ? inside : mixed).push(i);
    }
    const body = build(1, inside);
    let F: Expr | null = null;
    /** The value of F at ±∞, when it isn't a plain substitution. */
    let far: (at: number) => number | null = () => null;
    const E = exponent.length ? simplify(total(exponent), point) : null;
    if (!mixed.length && (!E || onlyIn(E, w))) {
      const whole = E ? build(1, [...inside, { base: expOf(E), power: 1 }]) : body;
      F = hasVariable(whole) ? integrate(whole, w)?.F ?? null : variable(w);
      const G = F;
      far = (at) => {
        const l = G && limitOf(G, w, { at });
        return typeof l === "number" ? l : null;
      };
    } else if (!mixed.length && E) {
      // p(w) e^(kw), where k has the other letter: by parts until p is used up
      const k = simplify(derive(E, w), point);
      const p = toPoly(body, w);
      if (isConstant(k, w) && p) {
        const parts: Expr[] = [];
        let d: Expr = body;
        for (let j = 0; j < p.length; j++) {
          parts.push(scaled((-1) ** j, bin("/", d, powerOf(k, j + 1))));
          d = simplify(derive(d, w), point);
        }
        F = bin("*", total(parts), expOf(E));
        far = (at) => (evaluate(k, point) * at < 0 ? 0 : null);
      }
    } else if (mixed.length === 1 && !inside.length && !E) {
      // (αw + β)^p
      const { base, power } = mixed[0];
      const k = simplify(derive(base, w), point);
      if (isConstant(k, w)) {
        F = power === -1 ? bin("/", lnAbs(base), k) : bin("/", build(1 / (power + 1), [{ base, power: power + 1 }]), k);
        far = () => (power < -1 ? 0 : null);
      }
    }
    if (!F) return null;
    const value = (s: Side): Expr | null => {
      if (typeof s === "number") {
        const l = far(s);
        return l === null ? null : constant(l);
      }
      const v = substitute(F!, w, s);
      if (Number.isFinite(evaluate(v, point))) return v;
      const l = hasVariable(s) ? null : limitOf(F!, w, { at: evaluate(s, {}), side: s === low ? 1 : -1 });
      return typeof l === "number" && Number.isFinite(l) ? constant(l) : null;
    };
    const [hi, lo] = [value(high), value(low)];
    if (!hi || !lo) return null;
    const rest = build(c, outside);
    for (const t of [...termsOf(hi), ...termsOf(lo).map((x) => scaled(-1, x))]) for (const x of expand(t)) out.push(simplify(bin("*", rest, x), point));
  }
  return simplify(collect(total(out.length ? out : [num(0)]), true), point);
}
/** w is the only letter. */
const onlyIn = (e: Expr, w: string): boolean => !hasVariable(substitute(e, w, num(1)));
