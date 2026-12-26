import { NoWay } from "../steps/common";
import { joined, type Term } from "./terms";

/** Sums of c·tᵏ·e^{at}·cos bt are closed under these operations, so nothing here is approximate in form. */

const wave = (t: Omit<Term, "w">, w: "cos" | "sin"): Term[] => (Math.abs(t.b) < 1e-12 ? (w === "cos" ? [{ ...t, b: 0, w: "" }] : []) : [{ ...t, b: Math.abs(t.b), c: w === "sin" && t.b < 0 ? -t.c : t.c, w }]);
export const times = (f: readonly Term[], g: readonly Term[]): Term[] => joined(f.flatMap((p) => g.flatMap((q) => {
  const all = { c: p.c * q.c, k: p.k + q.k, a: Math.abs(p.a + q.a) < 1e-12 ? 0 : p.a + q.a };
  if (!p.w || !q.w) return [{ ...all, b: p.w ? p.b : q.b, w: p.w || q.w } as Term];
  const half = { ...all, c: all.c / 2 };
  const [sum, gap] = [p.b + q.b, p.b - q.b];
  if (p.w === "cos" && q.w === "cos") return [...wave({ ...half, b: gap }, "cos"), ...wave({ ...half, b: sum }, "cos")];
  if (p.w === "sin" && q.w === "sin") return [...wave({ ...half, b: gap }, "cos"), ...wave({ ...half, b: sum, c: -half.c }, "cos")];
  return [...wave({ ...half, b: sum }, "sin"), ...wave({ ...half, b: p.w === "sin" ? gap : -gap }, "sin")];
})));
export const plusAll = (...lists: readonly (readonly Term[])[]): Term[] => joined(lists.flat());
export const by = (c: number, f: readonly Term[]): Term[] => (c ? f.map((t) => ({ ...t, c: c * t.c })) : []);
export const exponent = (a: number, c = 1): Term[] => (c ? [{ c, k: 0, a, b: 0, w: "" }] : []);
export const differentiate = (f: readonly Term[]): Term[] => joined(f.flatMap((t): Term[] => [
  ...(t.k ? [{ ...t, c: t.c * t.k, k: t.k - 1 }] : []),
  ...(t.a ? [{ ...t, c: t.c * t.a }] : []),
  ...(t.w === "cos" ? [{ ...t, c: -t.c * t.b, w: "sin" as const }] : t.w === "sin" ? [{ ...t, c: t.c * t.b, w: "cos" as const }] : []),
]));
/** An antiderivative of every term, by parts: z = a + ib. */
export const antiderivative = (f: readonly Term[]): Term[] => joined(f.flatMap((t): Term[] => {
  if (!t.a && !t.b) return [{ ...t, c: t.c / (t.k + 1), k: t.k + 1 }];
  const size = t.a * t.a + t.b * t.b;
  const over = ([p, q]: [number, number]): [number, number] => [(p * t.a + q * t.b) / size, (q * t.a - p * t.b) / size];
  const out: Term[] = [];
  let c = over([t.c, 0]);
  for (let k = t.k; k >= 0; k--) {
    const [p, q] = c;
    const at = { ...t, k };
    if (!t.w) out.push({ ...at, c: p });
    else if (t.w === "cos") out.push({ ...at, c: p }, { ...at, c: -q, w: "sin" });
    else out.push({ ...at, c: p }, { ...at, c: q, w: "cos" });
    if (k) c = over([-k * p, -k * q]);
  }
  return out;
}));
/** A single term, or a message: a Wronskian is one exponential. */
export function single(f: readonly Term[]): Term {
  if (f.length !== 1) throw new NoWay("הכלי לא מצליח להפוך את המטריצה היסודית");
  return f[0];
}
