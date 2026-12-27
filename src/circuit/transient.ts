import { cx } from "../electricity/complex";
import { numericRoots } from "../linalg/field";
import { latexName, plainName } from "../math/names";
import { amount, is, isPre, of, scaled, tidy, unit } from "../physics/core";
import type { P } from "../draw/figures";
import { Notes, type Solved } from "../steps/common";
import { changed, nodesOf, type Circuit, type Part } from "./circuit";
import { chainsOf, isAc, isClosed, network, NONE, numbersOf, readings, solveAll, type Edge } from "./solve";

/**
 * A circuit after a switch was moved at t = 0: how the voltages of the capacitors and the currents of the inductors change.
 * Pure. Every moment is a circuit of resistors, where a capacitor is a battery and an inductor is a source of current,
 * so x' = Ax + b is read from a few solutions of that circuit, and e^{At} goes from one moment to the next.
 */

export interface Course { /** null when the voltage can't be known. */ V: number[] | null; I: number[] }
export interface Transient {
  /** Until everything is almost still. The moments are at k·T/MOMENTS. */
  T: number;
  of: ReadonlyMap<number, Course>;
  /** What was there for a long time before. null when it isn't known: there was no source, or there is no such state. */
  before: ReadonlyMap<number, { V: number | null; I: number }> | null;
  /** The voltage that each capacitor starts with. */
  start: ReadonlyMap<number, number>;
  /** When only one capacitor or inductor changes. */
  one: One | null;
}
export interface One { part: Part; from: number; to: number; tau: number; /** The resistance that it sees. */ R: number }
export const MOMENTS = 500;

type State = ReadonlyMap<number, number>;
type Moment = Map<number, { V: number | null; I: number }>;
/** What an ideal wire hides: a capacitor in parallel to another one, and an inductor in line with another one. Far from the values of the circuit. */
interface Loss { r: number; g: number }

/** The whole circuit when the capacitors have these voltages and the inductors these currents. null without one answer. */
function momentOf(circuit: Circuit, value: (p: Part) => number, state: State, loss: Loss | null): Moment | null {
  const at = nodesOf(circuit.parts, isClosed);
  const live = circuit.parts.filter((p) => !"WSU".includes(p.kind));
  const edges = live.map((p): Edge => ({
    from: at(p.a), to: at(p.b),
    Z: cx("RB".includes(p.kind) ? value(p) : p.kind === "C" && loss ? loss.r : 0),
    E: cx(p.kind === "V" ? value(p) : p.kind === "C" ? state.get(p.id)! : 0),
    I: p.kind === "I" ? cx(value(p)) : p.kind === "L" ? cx(state.get(p.id)!) : null,
  }));
  const leaks = loss ? live.filter((p) => p.kind === "L").map((p): Edge => ({ from: at(p.a), to: at(p.b), Z: cx(loss.g), E: cx(0), I: null })) : [];
  const all = solveAll([...edges, ...leaks], "");
  if (!all) return null;
  const V = (p: Part) => { const [f, t] = [at(p.a), at(p.b)]; return f === t ? 0 : all.island.has(f) && all.island.get(f) === all.island.get(t) ? all.V.get(f)!.re - all.V.get(t)!.re : null; };
  const out: Moment = new Map(live.map((p, i) => [p.id, { V: p.kind === "C" ? state.get(p.id)! : V(p), I: p.kind === "L" ? state.get(p.id)! : all.I[i].re }]));
  for (const p of circuit.parts) if (p.kind === "U" || (p.kind === "S" && p.open)) out.set(p.id, { V: V(p), I: 0 });
  return out;
}

/** e^M: a short series for a small part of M, squared again and again. */
function exponential(M: readonly (readonly number[])[]): number[][] {
  const times = (P: readonly (readonly number[])[], Q: readonly (readonly number[])[]) => P.map((row) => Q[0].map((_, j) => row.reduce((s, x, k) => s + x * Q[k][j], 0)));
  const size = Math.max(...M.map((row) => row.reduce((s, x) => s + Math.abs(x), 0)));
  const half = Math.max(0, Math.ceil(Math.log2(size || 1)) + 2);
  const small = M.map((row) => row.map((x) => x / 2 ** half));
  let term = M.map((_, i) => M.map((_, j) => Number(i === j)));
  let sum = term;
  for (let k = 1; k <= 14; k++) {
    term = times(term, small).map((row) => row.map((x) => x / k));
    sum = sum.map((row, i) => row.map((x, j) => x + term[i][j]));
  }
  for (let k = 0; k < half; k++) sum = times(sum, sum);
  return sum;
}

/** The eigenvalues, through the characteristic polynomial (Faddeev–LeVerrier). */
function eigenvalues(A: readonly (readonly number[])[]): [number, number][] {
  const n = A.length;
  const size = Math.max(...A.flat().map(Math.abs));
  if (!size) return A.map(() => [0, 0]);
  const p = Array.from({ length: n + 1 }, (_, i) => Number(i === n));
  let M = A.map((row) => row.map(() => 0));
  for (let k = 1; k <= n; k++) {
    M = A.map((row, i) => row.map((_, j) => row.reduce((s, x, m) => s + (x / size) * M[m][j], 0) + (i === j ? p[n - k + 1] : 0)));
    p[n - k] = -A.reduce((s, row, i) => s + row.reduce((t, x, m) => t + (x / size) * M[m][i], 0), 0) / k;
  }
  return numericRoots(p.map((c) => [c, 0])).map(([re, im]) => [re * size, im * size]);
}

/** Long enough to see the slowest change, and not so long that a swing becomes a stain. */
function lengthOf(A: readonly (readonly number[])[]): number {
  const modes = eigenvalues(A);
  const size = Math.max(...modes.map(([re, im]) => Math.hypot(re, im)));
  return Math.max(0, ...modes.filter(([re, im]) => Math.hypot(re, im) > 1e-9 * size).map(([re, im]) => Math.min(5 / Math.abs(re), (24 * Math.PI) / Math.abs(im))));
}

/** The circuit is as it is after t = 0, and the switch was the other way for a long time before. `given`: voltages of capacitors that the teacher typed. Throws a message for the teacher. */
export function transient(circuit: Circuit, switchId: number, given: State = new Map()): Transient {
  if (isAc(circuit)) throw new Error("השינוי בזמן מחושב רק בזרם ישר");
  const { value } = numbersOf(circuit, true);
  const stores = circuit.parts.filter((p) => p.kind === "C" || p.kind === "L");
  if (!stores.length) throw new Error("בלי קבל או סליל המעגל מתייצב מיד, ואין מה לראות בזמן");
  const mover = circuit.parts.find((p) => p.id === switchId)!;
  let before: Moment | null = null;
  try {
    before = new Map([...readings(changed(circuit, switchId, { open: !mover.open })).of].map(([id, r]) => [id, { V: r.V && r.V.re, I: r.I.re }]));
  } catch {
    // it starts from zero, or from what was typed
  }
  const known = before;
  const at = nodesOf(circuit.parts, isClosed);
  if (circuit.parts.some((p) => p.kind === "V" && value(p) && at(p.a) === at(p.b))) throw new Error(NONE);
  const x0 = stores.map((p) => (p.kind === "L" ? known?.get(p.id)?.I ?? 0 : given.get(p.id) ?? known?.get(p.id)?.V ?? 0));
  const resistors = circuit.parts.filter((p) => "RB".includes(p.kind)).map(value);
  const [least, most] = resistors.length ? [Math.min(...resistors), Math.max(...resistors)] : [1, 1];
  const state = (x: readonly number[]): State => new Map(stores.map((p, i) => [p.id, x[i]]));
  const zero = stores.map(() => 0);
  let loss: Loss | null = null;
  let still = momentOf(circuit, value, state(zero), loss);
  if (!still) still = momentOf(circuit, value, state(zero), (loss = { r: least * 1e-6, g: most * 1e6 }));
  if (!still) throw new Error(NONE);
  // a current that must stop at once, or a voltage that must jump, are infinite for a moment
  const first = momentOf(circuit, value, state(x0), loss)!;
  const volts = Math.max(1e-300, ...circuit.parts.filter((p) => p.kind === "V").map((p) => Math.abs(value(p))), ...x0.map((x, i) => (stores[i].kind === "C" ? Math.abs(x) : 0)));
  const amps = Math.max(1e-300, ...circuit.parts.filter((p) => p.kind === "I").map((p) => Math.abs(value(p))), ...x0.map((x, i) => (stores[i].kind === "L" ? Math.abs(x) : 0)));
  const natural = { C: volts / least + amps, L: volts + amps * most };
  stores.forEach((p, i) => {
    if (p.kind === "C" && (at(p.a) === at(p.b) ? Math.abs(x0[i]) > 1e-9 * volts : Math.abs(first.get(p.id)!.I) > 1e3 * natural.C)) throw new Error(`אין נגד בדרך אל ${p.name}, ולכן הזרם ברגע המעבר אינסופי. מוסיפים נגד`);
    if (p.kind === "L" && Math.abs(first.get(p.id)!.V!) > 1e3 * natural.L) throw new Error(`הזרם ב-${p.name} לא יכול להיפסק ברגע, והמתח עליו אינסופי (ניצוץ). צריך דרך סגורה לזרם, למשל נגד במקביל לסליל`);
  });
  const units = stores.map((_, j) => momentOf(circuit, value, state(zero.map((_, i) => Number(i === j))), loss)!);
  const speed = (m: Moment, p: Part) => (p.kind === "C" ? m.get(p.id)!.I : m.get(p.id)!.V!) / value(p);
  const b = stores.map((p) => speed(still, p));
  const A = stores.map((p, i) => units.map((u) => speed(u, p) - b[i]));
  // what is moved now, and what they move
  const moving = new Set(stores.flatMap((_, i) => { const terms = [b[i], ...A[i].map((a, j) => a * x0[j])]; return Math.abs(terms.reduce((s, x) => s + x)) > 1e-9 * terms.reduce((s, x) => s + Math.abs(x), 0) ? [i] : []; }));
  for (let size = -1; size !== moving.size; ) {
    size = moving.size;
    A.forEach((row, i) => { if ([...moving].some((j) => Math.abs(row[j]) > 1e-9 * Math.max(...row.map(Math.abs)))) moving.add(i); });
  }
  if (!moving.size) throw new Error("הקבל והסליל נשארים כמו שהיו, ולכן אין שינוי בזמן");
  const own = [...moving];
  const T = lengthOf(own.map((i) => own.map((j) => A[i][j])));
  if (!T) throw new Error("אין נגד במעגל, ולכן הזרם או המתח משתנים בלי גבול. מוסיפים נגד");
  const step = exponential([...A.map((row, i) => [...row, b[i]].map((x) => (moving.has(i) ? (x * T) / MOMENTS : 0))), [...zero, 0]]);
  const xs: number[][] = [x0];
  for (let k = 0; k < MOMENTS; k++) xs.push(stores.map((_, i) => step[i].reduce((s, m, j) => s + m * (xs[k][j] ?? 1), 0)));
  const course = (pick: (m: Moment) => number): number[] => { const y0 = pick(still); const slopes = units.map((u) => pick(u) - y0); return xs.map((x) => x.reduce((s, v, j) => s + v * slopes[j], y0)); };
  const [i] = own;
  const part = stores[i];
  const all = new Map([...still].map(([id, { V }]) => [id, { V: V === null ? null : course((m) => m.get(id)!.V!), I: course((m) => m.get(id)!.I) }]));
  // what is left of the rounding, and of the resistors of `loss`, is zero
  const clean = (list: number[], most: number) => list.map((x) => (Math.abs(x) < (loss ? 1e-5 : 1e-9) * most ? 0 : x));
  const greatest = (lists: (number[] | null)[]) => lists.reduce((m, list) => (list ?? []).reduce((n, x) => Math.max(n, Math.abs(x)), m), 0);
  const [mostV, mostI] = [greatest([...all.values()].map((c) => c.V)), greatest([...all.values()].map((c) => c.I))];
  return {
    T, start: new Map(stores.flatMap((p, k) => (p.kind === "C" ? [[p.id, x0[k]] as const] : []))),
    of: new Map([...all].map(([id, { V, I }]) => [id, { V: V && clean(V, mostV), I: clean(I, mostI) }])),
    before: stores.some((p) => given.has(p.id)) ? null : before,
    one: own.length > 1 ? null : { part, from: x0[i], to: -(b[i] + A[i].reduce((s, a, j) => (j === i ? s : s + a * x0[j]), 0)) / A[i][i], tau: -1 / A[i][i], R: part.kind === "C" ? -1 / (A[i][i] * value(part)) : -A[i][i] * value(part) },
  };
}

// ---------- the way, when only one of them changes ----------

const fading = (tau: number) => { const t = amount(tau); return `e^{-t/${t.includes("^") ? `(${t})` : t}}`; };
const sum = (to: number, from: number, tau: number) => {
  const e = fading(tau);
  const gap = tidy(from - to, Math.abs(from) + Math.abs(to));
  if (!tidy(to, Math.abs(from))) return `${amount(from)}\\,${e}`;
  if (!from) return `${amount(to)}\\left(1-${e}\\right)`;
  return `${amount(to)}${gap < 0 ? "-" : "+"}${amount(Math.abs(gap))}\\,${e}`;
};
const symbols = ({ part }: One) => { const name = latexName(part.name) || part.kind; return part.kind === "C" ? { x: `V_{${name}}`, y: `I_{${name}}`, u: "V", w: "A", name } : { x: `I_{${name}}`, y: `V_{${name}}`, u: "A", w: "V", name }; };
/** What is revealed in the window: the time constant and the formula. */
export function lawOf(one: One): { tau: string; formula: string } {
  const { x, u, name } = symbols(one);
  return { tau: `\\tau=${one.part.kind === "C" ? `R\\,${name}` : `\\frac{${name}}{R}`}${isPre(one.tau, "s")}`, formula: `${x}(t)=${sum(one.to, one.from, one.tau)}${unit(u)}` };
}
/** The resistors as the capacitor or the inductor sees them: 4+(6\parallel 3). "" when they aren't in series and in parallel. */
function seen(circuit: Circuit, { part }: One): string {
  const parts = circuit.parts.flatMap((p): Part[] => (p.id === part.id ? [{ ...p, kind: "V", value: "1" }] : p.kind === "V" || p.kind === "L" ? [{ ...p, kind: "W" }] : p.kind === "I" || p.kind === "C" ? [] : [p]));
  const alone = { ...circuit, parts };
  const net = network(chainsOf(alone, false).chains, numbersOf(alone).value, ["R", "B"]);
  return net && /[+|]/.test(net.expr) ? net.expr.replace(/([kMmunp])/g, "\\,\\mathrm{$1}").replace(/\|\|/g, "\\parallel ") : "";
}
export function wayOf(circuit: Circuit, switchId: number, { one, before }: Transient): Solved["steps"] {
  if (!one) return [];
  const { part, from, to, tau, R } = one;
  const { x, y, u, w, name } = symbols(one);
  const cap = part.kind === "C";
  const mover = circuit.parts.find((p) => p.id === switchId)!;
  const n = new Notes();
  n.say(before ? `לפני $t=0$: המפסק היה ${mover.open ? "סגור" : "פתוח"} זמן רב, ו${cap ? "אין זרם בקבל" : "הסליל הוא חוט"}` : cap ? "המתח ההתחלתי של הקבל" : "הזרם ההתחלתי בסליל", `${x}(0^-)=${of(from, u)}`);
  n.say(cap ? "המתח על קבל לא יכול לקפוץ" : "הזרם בסליל לא יכול לקפוץ", `${x}(0^+)=${x}(0^-)=${of(from, u)}`);
  n.say(cap ? "אחרי זמן רב הקבל מלא, ולא עובר בו זרם" : "אחרי זמן רב המתח על הסליל הוא אפס, והוא מתנהג כמו חוט", `${x}(\\infty)=${of(tidy(to, Math.abs(from)), u)}`);
  const net = seen(circuit, one);
  n.say(`ההתנגדות ש${cap ? "הקבל" : "הסליל"} ״רואה״: במקום כל סוללה חוט, ובמקום מקור זרם נתק`, `R=${net}${net ? isPre(R, "Ω") : isPre(R, "Ω").replace(/^(=|\\approx )/, "")}`);
  n.say("קבוע הזמן", `\\tau=${cap ? `R\\,${name}` : `\\frac{${name}}{R}`}${isPre(tau, "s")}`);
  n.say("הנוסחה לכל מעגל עם קבל אחד או סליל אחד", `${x}(t)=${x}(\\infty)+\\left(${x}(0)-${x}(\\infty)\\right)e^{-t/\\tau}`);
  n.say("מציבים", `${x}(t)=${sum(to, from, tau)}${unit(u)}`);
  const first = cap ? (to - from) / R : (to - from) * R;
  n.say(cap ? "הזרם בקבל" : "המתח על הסליל", `${y}(t)=${name}\\frac{d${x}}{dt}${is(first)}\\,${fading(tau)}${unit(w)}`);
  return n.steps;
}
/** The moment in words: 3 ms. */
export const timeText = (t: number, T: number) => { const [k, name] = scaled(T, "s"); return `${Number(((t * k) / T).toPrecision(3))} ${name}`; };

// ---------- the graph ----------

export type Shown = "V" | "I";
/** What can be shown of a part. A meter has only what it measures, and a source what isn't known about it. */
export const shownOf = ({ kind, open }: Part): Shown[] => (kind === "U" || kind === "I" || (kind === "S" && open) ? ["V"] : kind === "A" || kind === "V" ? ["I"] : ["V", "I"]);
export interface Graph { before: P[]; after: P[]; x: string; y: string; }
/** The curve of one part, in units that make the numbers on the axes short. Before t = 0 it's what was there for a long time. */
export function graphOf(r: Transient, part: Part, shown: Shown): Graph | null {
  const values = r.of.get(part.id)?.[shown];
  if (!values) return null;
  const old = r.before?.get(part.id)?.[shown] ?? null;
  const scale = (v: number, u: string) => { const [m, name] = scaled(v, u); return { k: v ? m / v : 1, name }; };
  const t = scale(r.T, "s");
  const y = scale(Math.max(...values.map(Math.abs), Math.abs(old ?? 0)), shown === "V" ? "V" : "A");
  const at = (k: number, v: number): P => [(k * r.T * t.k) / MOMENTS, v * y.k];
  return { before: old === null ? [] : [at(-MOMENTS / 8, old), at(0, old)], after: values.map((v, k) => at(k, v)), x: `t (${t.name})`, y: `${shown}(${plainName(part.name)}) (${y.name})` };
}
