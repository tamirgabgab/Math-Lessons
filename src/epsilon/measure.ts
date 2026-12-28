import { evaluate } from "../investigate/expr";
import { isFar, sidesOf, type Question } from "./question";

/** The best δ, N or M for every ε, found with numbers: the drawing compares the one of the proof with it. Pure. */

/** How far the function is from what is asked: it fits t when this is less than t. For an infinite limit t is −K. */
export const gapOf = ({ f, v, L }: Question) => {
  const s = Math.sign(L);
  return Number.isFinite(L) ? (x: number) => Math.abs(evaluate(f, { [v]: x }) - L) : (x: number) => -s * evaluate(f, { [v]: x });
};
export const levelOf = (q: Question, t: number) => (Number.isFinite(q.L) ? t : -t);

export interface Best {
  /** The greatest δ for t, or the smallest N. null: there is none. */
  at: (t: number) => number | null;
}

const NEAR = 1e-7;
/** `most`: how far from the point it's checked. Far away it's checked up to 10⁷. */
export function bestOf(q: Question, most = 2): Best {
  const gap = gapOf(q);
  const steps: number[] = [];
  if (isFar(q)) {
    const LIST = 5000;
    for (let x = q.whole ? 1 : 1e-3; x < 1e7; x = q.whole ? (x < LIST ? x + 1 : Math.ceil(x * 1.01)) : x * 1.004) steps.push(x);
  } else for (let h = most * NEAR; h < most * 1.004; h *= 1.004) steps.push(Math.min(h, most));
  const sides = sidesOf(q);
  // a place where the function isn't defined doesn't count, as in the definition, but a whole missing sequence does
  const seen = (x: number) => { const all = (isFar(q) ? [Math.sign(q.a) * x] : sides.map((s) => q.a + s * x)).map(gap).filter((g) => !Number.isNaN(g)); return all.length ? Math.max(...all) : -Infinity; };
  const list = Float64Array.from(steps, seen);
  // what is the worst between here and the point (or from here on)
  if (isFar(q)) for (let i = list.length - 2; i >= 0; i--) list[i] = Math.max(list[i], list[i + 1]);
  else for (let i = 1; i < list.length; i++) list[i] = Math.max(list[i], list[i - 1]);
  const less = (g: number, level: number) => g < level - Math.abs(level) * 1e-9;
  return {
    at(t) {
      const level = levelOf(q, t);
      const cut = (good: number, bad: number) => { for (let k = 0; k < 50; k++) { const m = (good + bad) / 2; if (less(seen(m), level)) good = m; else bad = m; } return good; };
      if (isFar(q)) {
        const i = list.findIndex((g) => less(g, level));
        if (i < 0 || i === list.length - 1) return null;
        if (!i) return q.whole ? 0 : steps[0];
        if (!q.whole) return cut(steps[i], steps[i - 1]);
        let n = steps[i] - 1;
        while (n > steps[i - 1] && less(seen(n), level)) n--;
        return n;
      }
      const i = list.findIndex((g) => !less(g, level));
      if (i < 0) return most;
      return i < 2 ? null : cut(steps[i - 1], steps[i]);
    },
  };
}
