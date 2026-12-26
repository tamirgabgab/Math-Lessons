import { constant } from "../analysis/poly";
import { evaluate, type Expr } from "../investigate/expr";
import { close, fraction, gcd, isSum, tex } from "./common";

/** An angle in radians: a multiple of π, and maybe a part such as arcsin(1/3) that has no nicer form. */
export interface Angle {
  pi: number;
  part?: { k: number; e: Expr };
}
export const angleValue = (a: Angle) => a.pi * Math.PI + (a.part ? a.part.k * evaluate(a.part.e, {}) : 0);

/** 5π/6 for 5/6. `after` is written beside π: πk, 2πk/3. */
export function piTex(m: number, after = ""): string {
  const f = fraction(m, 720);
  if (!f) return `${tex(constant(m))}\\pi${after ? ` ${after}` : ""}`;
  const [n, d] = [Math.abs(f[0]), f[1]];
  if (!n) return "0";
  const top = `${n === 1 ? "" : n}\\pi${after ? ` ${after}` : ""}`;
  return `${f[0] < 0 ? "-" : ""}${d === 1 ? top : `\\frac{${top}}{${d}}`}`;
}
export function angleTex(a: Angle): string {
  if (!a.part) return piTex(a.pi);
  const size = Math.abs(a.part.k);
  const f = fraction(size, 60);
  const inside = isSum(a.part.e) && a.part.k !== 1 && (a.part.k < 0 || size !== 1) ? `\\left(${tex(a.part.e)}\\right)` : tex(a.part.e);
  const part = !f ? `${tex(constant(size))}${inside}` : f[1] === 1 ? `${f[0] === 1 ? "" : f[0]}${inside}` : `\\frac{${f[0] === 1 ? "" : f[0]}${inside}}{${f[1]}}`;
  if (!a.pi) return (a.part.k < 0 ? "-" : "") + part;
  return `${piTex(a.pi)}${a.part.k < 0 ? "-" : "+"}${part}`;
}

/** x = base + period·π·k. A period of 0 is one solution alone. */
export interface Family {
  base: Angle;
  period: number;
}
const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
export const familyTex = (f: Family) => {
  if (!f.period) return angleTex(f.base);
  const turn = piTex(f.period, "k");
  return !f.base.pi && !f.base.part ? turn : `${angleTex(f.base)}+${turn}`;
};
/** The value for each whole k between the two ends. */
export function valuesIn(f: Family, lo: number, hi: number): Angle[] {
  const value = angleValue(f.base);
  if (!f.period) return value >= lo - 1e-9 && value <= hi + 1e-9 ? [f.base] : [];
  const step = f.period * Math.PI;
  const out: Angle[] = [];
  for (let k = Math.ceil((lo - value) / step - 1e-9); value + k * step <= hi + 1e-9; k++) out.push({ ...f.base, pi: f.base.pi + k * f.period });
  return out;
}
export const holdsValue = (f: Family, x: number) => {
  const d = x - angleValue(f.base);
  return f.period ? Math.abs(d / (f.period * Math.PI) - Math.round(d / (f.period * Math.PI))) < 1e-7 : close(d, 0);
};

/** The representative that is written: between −π and π, and π/6 rather than 13π/6. */
export function reduced(f: Family): Family {
  if (!f.period) return f;
  let pi = f.base.pi;
  const half = f.period / 2;
  while (angleValue({ ...f.base, pi }) > half * Math.PI + 1e-9) pi -= f.period;
  while (angleValue({ ...f.base, pi }) <= -half * Math.PI + 1e-9) pi += f.period;
  // 5π/6 + 2πk and not −7π/6 + 2πk, and 2πk/3 as it is
  return { ...f, base: { ...f.base, pi: Math.abs(pi) < 1e-12 ? 0 : pi } };
}

const samePart = (a: Angle, b: Angle) => (!a.part && !b.part) || (!!a.part && !!b.part && close(a.part.k, b.part.k) && JSON.stringify(a.part.e) === JSON.stringify(b.part.e));

/** Drops a family that another one already holds, and joins π/2 + 2πk with −π/2 + 2πk into π/2 + πk. */
export function joined(all: readonly Family[]): Family[] {
  let list = all.map(reduced);
  for (let again = true; again; ) {
    again = false;
    list = list.filter((f, i) => !list.some((g, j) => i !== j && holds(g, f) && (!holds(f, g) || j < i)));
    for (const n of [2, 3]) {
      for (const f of list) {
        if (!f.period) continue;
        const others = Array.from({ length: n - 1 }, (_, i) => list.find((g) => g !== f && g.period === f.period && samePart(g.base, f.base) && whole((g.base.pi - f.base.pi - ((i + 1) * f.period) / n) / f.period)));
        if (others.some((g) => !g)) continue;
        list = [...list.filter((g) => g !== f && !others.includes(g)), reduced({ base: f.base, period: f.period / n })];
        again = true;
        break;
      }
      if (again) break;
    }
  }
  return list.sort((a, b) => order(a) - order(b));
  function holds(g: Family, f: Family) {
    if (!holdsValue(g, angleValue(f.base))) return false;
    return !f.period || (!!g.period && whole(f.period / g.period));
  }
}
const order = (f: Family) => { const v = angleValue(f.base); return v < -1e-9 ? 100 + v : v; };

/** The same solutions with a longer period, so that some of them can be thrown away. */
export function stretched(f: Family, period: number): Family[] {
  if (!f.period) return [f];
  const n = Math.round(period / f.period);
  return Array.from({ length: n }, (_, i) => ({ base: { ...f.base, pi: f.base.pi + i * f.period }, period }));
}
/** The shortest period that is a whole number of times each of the given ones. */
export function commonPeriod(periods: readonly number[]): number {
  return periods.filter(Boolean).reduce((m, p) => {
    const [[a, b], [c, d]] = [fraction(m)!, fraction(p)!];
    return (a * c) / gcd(a * d, c * b);
  }, periods.find(Boolean) ?? 2);
}
