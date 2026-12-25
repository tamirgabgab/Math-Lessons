import { factorsOf } from "../analysis/factors";
import { hasVariable } from "../analysis/poly";
import { evaluate, type Expr } from "../investigate/expr";
import { isNothing, tex } from "../multi/common";
import type { SimState } from "../sim/types";
import type { First, Second } from "./read";

/** What the simulations open with, for an equation that was typed in the tool. */

const val = (e: Expr) => evaluate(e, {});

/** The direction field around the starting point. */
export function frameOf(e: First, particular?: Expr): SimState {
  const [condition] = e.conditions;
  let [x, y] = condition ? [val(condition.at), val(condition.value)] : [0, 1];
  // without a condition: any place where the equation has a meaning
  if (!condition) for (const p of [[0, 1], [1, 1], [1, 0.5], [2, 1]]) if (Number.isFinite(evaluate(e.f, { x: p[0], y: p[1] }))) { [x, y] = p; break; }
  const half = Math.max(4, Math.ceil(Math.abs(x) * 1.5));
  let tall = 2.5;
  if (particular) {
    const ys = Array.from({ length: 17 }, (_, i) => Math.abs(evaluate(particular, { x: x + ((i - 8) * half) / 24 }))).filter(Number.isFinite);
    if (ys.length) tall = Math.max(tall, Math.min(...[Math.max(...ys) * 1.2, Math.abs(y) * 3 + 2.5]));
  }
  tall = Number(Math.max(tall, Math.abs(y) * 1.5).toPrecision(2));
  return { f: tex(e.f), x, y, left: -half, right: half, low: -tall, high: tall, show: "solution", t: 1 };
}

/** y'' + b y' + k y = F cos(ωx) as a spring, or null when it isn't one. */
export function springOf(e: Second): SimState | null {
  if ([e.a, e.b, e.c].some(hasVariable)) return null;
  const a = val(e.a);
  const [b, k] = [val(e.b) / a, val(e.c) / a];
  if (!(b >= 0 && b <= 5 && k > 0 && k <= 6)) return null;
  let [F, w] = [0, 1];
  if (!isNothing(e.g)) {
    const { c, items } = factorsOf(e.g);
    const [i] = items;
    if (items.length !== 1 || i.power !== 1 || i.base.t !== "call" || i.base.fn !== "cos") return null;
    [F, w] = [c / a, evaluate(i.base.args[0], { x: 1 })];
    if (!(F > 0 && F <= 2 && w >= 0.25 && w <= 3) || Math.abs(evaluate(i.base.args[0], { x: 2 }) - 2 * w) > 1e-9) return null;
  }
  const start = (order: 0 | 1) => e.conditions.find((c) => c.order === order && val(c.at) === 0);
  const [y0, v0] = [start(0), start(1)].map((c) => (c ? val(c.value) : null));
  const place = y0 ?? (F ? 0 : 1.5);
  return Math.abs(place) <= 2 ? { b, k, F, w, y0: place, v0: v0 ?? 0 } : null;
}
