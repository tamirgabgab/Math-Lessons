import { derive, evaluate, isConstant, type Expr } from "../investigate/expr";
import { findRoots, samplePoints } from "../investigate/numeric";
import { limitOf } from "./asymptotic";
import { exact } from "./exact";

/** Every subexpression whose zero may break the function: denominators, arguments of ln, |·| and tan. */
function sensitive(e: Expr, v: string): Expr[] {
  if (isConstant(e, v)) return [];
  const inside = e.t === "neg" ? sensitive(e.a, v) : e.t === "bin" ? [...sensitive(e.a, v), ...sensitive(e.b, v)] : e.t === "call" ? e.args.flatMap((a) => sensitive(a, v)) : [];
  if (e.t === "bin" && e.op === "/") inside.push(e.b);
  if (e.t === "bin" && e.op === "^" && !(isConstant(e.b, v) && Number.isInteger(evaluate(e.b, {})) && evaluate(e.b, {}) > 0)) inside.push(e.a);
  if (e.t === "call") {
    if (/^(ln|lg|log|abs|sgn|sqrt|nroot|cbrt)$/.test(e.fn)) inside.push(...e.args);
    if (e.fn === "tan") inside.push({ t: "call", fn: "cos", args: e.args });
    if (e.fn === "cot") inside.push({ t: "call", fn: "sin", args: e.args });
  }
  return inside.filter((x) => !isConstant(x, v));
}

/** Points in [lo, hi] where the function may be undefined, jump or blow up. */
export function suspects(e: Expr, v: string, lo: number, hi: number): number[] {
  const xs = samplePoints(lo, hi);
  const found = sensitive(e, v).flatMap((s) => {
    const f = (x: number) => evaluate(s, { [v]: x });
    const d = derive(s, v);
    const ends = [lo, hi].filter((x) => Number.isFinite(x) && Math.abs(f(x)) < 1e-12);
    return [...ends, ...findRoots(f, (x) => evaluate(d, { [v]: x }), xs)];
  });
  const out: number[] = [];
  for (const x of found.sort((a, b) => a - b)) {
    // a root that is a whole number up to rounding is that number
    const r = Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : x;
    if (!out.some((y) => Math.abs(y - r) < 1e-7 * (1 + Math.abs(r)))) out.push(r === 0 ? 0 : r);
  }
  return out;
}

/** Is the function defined right next to the point, on this side? (e^(1/x) overflows there, but it is defined.) */
export const definedNear = (e: Expr, v: string, at: number, side: 1 | -1) => [1e-2, 1e-3, 1e-4, 1e-5].filter((h) => !Number.isNaN(evaluate(e, { [v]: at + side * h * (1 + Math.abs(at)) }))).length >= 2;

export type Limit = number | "none" | null;
export interface Discontinuity {
  at: number;
  kind: "removable" | "jump" | "essential" | "unknown";
  left: Limit;
  right: Limit;
  /** f at the point, null when it isn't defined there. */
  value: number | null;
}

const show = (l: Limit) => (l === "none" ? "\\text{לא קיים}" : l === null ? "?" : exact(l).latex);

/** The points of discontinuity in a window, each with its one-sided limits and its kind. */
export function discontinuities(e: Expr, v: string, lo: number, hi: number): Discontinuity[] {
  const out: Discontinuity[] = [];
  for (const at of suspects(e, v, lo, hi)) {
    // the end of the domain is not a discontinuity, there is only one side
    if (!definedNear(e, v, at, 1) || !definedNear(e, v, at, -1)) continue;
    const [left, right] = ([-1, 1] as const).map((side) => limitOf(e, v, { at, side }));
    const y = evaluate(e, { [v]: at });
    const value = Number.isFinite(y) ? y : null;
    const finite = (l: Limit): l is number => typeof l === "number" && Number.isFinite(l);
    const same = finite(left) && finite(right) && Math.abs(left - right) < 1e-9 * (1 + Math.abs(left));
    if (same && value !== null && Math.abs(value - left) < 1e-9 * (1 + Math.abs(left))) continue;
    const essential = left === "none" || right === "none" || Math.abs(Number(left)) === Infinity || Math.abs(Number(right)) === Infinity;
    out.push({ at, left, right, value, kind: essential ? "essential" : left === null || right === null ? "unknown" : same ? "removable" : "jump" });
  }
  return out;
}

export const KIND_NAMES: Record<Discontinuity["kind"], string> = { removable: "סליקה", jump: "קפיצה (מין ראשון)", essential: "עיקרית (מין שני)", unknown: "לא הוכרע, בדוק ידנית" };

/** Paragraph lines for one point. */
export function describe(d: Discontinuity): string {
  const x = exact(d.at).latex;
  const limits = `$\\lim_{x\\to ${x}^-}f(x)=${show(d.left)}$, $\\lim_{x\\to ${x}^+}f(x)=${show(d.right)}$`.replace(/\$\\lim_\{([^}]*\}?[^}]*)\}f\(x\)=\\text\{לא קיים\}\$/g, (_, at: string) => `$\\lim_{${at}}f(x)$ לא קיים`);
  const fix = d.kind === "removable" ? `\nאם מגדירים $f\\left(${x}\\right)=${show(d.left)}$ הפונקציה רציפה שם.` : "";
  return `**$x=${x}$: ${KIND_NAMES[d.kind]}**\n${limits}${fix}`;
}
