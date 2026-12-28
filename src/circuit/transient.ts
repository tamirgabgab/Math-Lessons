import { abs, add, arg, clean, cx, div, mul, neg, phasor, polar, rect, type Cx } from "../electricity/complex";
import { numericRoots } from "../linalg/field";
import { latexName, plainName } from "../math/names";
import { amount, is, isExact, isPre, of, scaled, tidy, unit } from "../physics/core";
import type { P } from "../draw/figures";
import { Notes, type Solved } from "../steps/common";
import { changed, nodesOf, type Circuit, type Part } from "./circuit";
import { alternates, chainsOf, isAc, isClosed, network, NONE, numbersOf, readings, solveAll, type Edge } from "./solve";

/**
 * A circuit after a switch was moved at t = 0: how the voltages of the capacitors and the currents of the inductors change.
 * Pure. Every moment is a circuit of resistors, where a capacitor is a battery and an inductor is a source of current,
 * so x' = Ax + b is read from a few solutions of that circuit, and e^{At} goes from one moment to the next.
 * A source of alternating current is E·cos(ωt+φ), so then b goes round with cos ωt and sin ωt, which are two more unknowns.
 */

export interface Course { /** null when the voltage can't be known. */ V: number[] | null; I: number[] }
/** What stays the same and what goes round: dc + Re(ac·e^{jωt}). */
export interface Wave { dc: number; ac: Cx }
export type Steady = ReadonlyMap<number, { V: Wave | null; I: Wave }>;
export interface Transient {
  /** Until everything is almost still. The moments are at k·T/MOMENTS. */
  T: number;
  of: ReadonlyMap<number, Course>;
  /** What was there for a long time before. null when it isn't known: there was no source, or there is no such state. */
  before: Steady | null;
  /** What is left after a long time, when the circuit is alternating and the change fades. */
  after: Steady | null;
  /** The frequency, 0 in direct current. */
  w: number;
  /** T is too short to see the end, because the swings are very fast. */
  cut: boolean;
  /** The voltage that each capacitor starts with. */
  start: ReadonlyMap<number, number>;
  /** When only one capacitor or inductor changes. */
  one: One | null;
}
export interface One { part: Part; from: number; to: number; tau: number; /** The resistance that it sees. */ R: number; /** In alternating current: what drives it, as the part sees it, and what it leaves. `from` and `to` are at t = 0. */ swing?: { w: number; seen: Cx; ac: Cx; dc: number } }
export const MOMENTS = 500;

type State = ReadonlyMap<number, number>;
type Moment = Map<number, { V: number | null; I: number }>;
/** What an ideal wire hides: a capacitor in parallel to another one, and an inductor in line with another one. Far from the values of the circuit. */
interface Loss { r: number; g: number }

export const waveAt = ({ dc, ac }: Wave, turn: number) => dc + ac.re * Math.cos(turn) - ac.im * Math.sin(turn);
/** After a long time, with batteries and alternating sources together: each kind by itself, and then the sum. */
function steadyOf(circuit: Circuit): Steady {
  const [still, round] = isAc(circuit) ? [circuit.parts.some((p) => p.kind === "V") ? readings(circuit, "dc").of : null, readings(circuit, "ac").of] : [readings(circuit).of, null];
  const wave = (dc?: Cx, ac?: Cx): Wave => ({ dc: dc?.re ?? 0, ac: ac ?? cx(0) });
  return new Map([...(round ?? still)!.keys()].map((id) => {
    const [s, r] = [still?.get(id), round?.get(id)];
    return [id, { V: (s ?? r)!.V && (r ?? s)!.V && wave(s?.V ?? undefined, r?.V ?? undefined), I: wave(s?.I, r?.I) }];
  }));
}

/** The whole circuit when the capacitors have these voltages and the inductors these currents. null without one answer. */
function momentOf(circuit: Circuit, value: (p: Part) => number, source: (p: Part) => number, state: State, loss: Loss | null): Moment | null {
  const at = nodesOf(circuit.parts, isClosed);
  const live = circuit.parts.filter((p) => !"WSU".includes(p.kind));
  const edges = live.map((p): Edge => ({
    from: at(p.a), to: at(p.b),
    Z: cx("RB".includes(p.kind) ? value(p) : p.kind === "C" && loss ? loss.r : 0),
    E: cx(p.kind === "V" || p.kind === "E" ? source(p) : p.kind === "C" ? state.get(p.id)! : 0),
    I: p.kind === "I" ? cx(source(p)) : p.kind === "L" ? cx(state.get(p.id)!) : null,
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

const bare = (p: Part) => `אין נגד בדרך אל ${p.name}, ולכן הזרם ברגע המעבר אינסופי. מוסיפים נגד`;
const spark = (p: Part) => `הזרם ב-${p.name} לא יכול להיפסק ברגע, והמתח עליו אינסופי (ניצוץ). צריך דרך סגורה לזרם, למשל נגד במקביל לסליל`;

/** The circuit is as it is after t = 0, and the switch was the other way for a long time before. `given`: voltages of capacitors that the teacher typed. Throws a message for the teacher. */
export function transient(circuit: Circuit, switchId: number, given: State = new Map()): Transient {
  const { value, w, phase } = numbersOf(circuit, true, true);
  const stores = circuit.parts.filter((p) => p.kind === "C" || p.kind === "L");
  if (!stores.length) throw new Error("בלי קבל או סליל המעגל מתייצב מיד, ואין מה לראות בזמן");
  const mover = circuit.parts.find((p) => p.id === switchId)!;
  const steady = (c: Circuit) => { try { return steadyOf(c); } catch { return null; } };
  // without it everything starts from zero, or from what was typed
  const before = steady(changed(circuit, switchId, { open: !mover.open }));
  const known = (p: Part, of: "V" | "I") => { const wave = before?.get(p.id)?.[of]; return wave ? waveAt(wave, 0) : 0; };
  const at = nodesOf(circuit.parts, isClosed);
  if (circuit.parts.some((p) => (p.kind === "V" || p.kind === "E") && value(p) && at(p.a) === at(p.b))) throw new Error(NONE);
  const x0 = stores.map((p) => (p.kind === "L" ? known(p, "I") : given.get(p.id) ?? known(p, "V")));
  const resistors = circuit.parts.filter((p) => "RB".includes(p.kind)).map(value);
  const [least, most] = resistors.length ? [Math.min(...resistors), Math.max(...resistors)] : [1, 1];
  const state = (x: readonly number[]): State => new Map(stores.map((p, i) => [p.id, x[i]]));
  const zero = stores.map(() => 0);
  let loss: Loss | null = null;
  // the sources that stay, and the two halves of those that go round: E·cos(ωt+φ) = E·cosφ·cos ωt − E·sinφ·sin ωt
  const turning = (p: Part) => (alternates(circuit, p) ? polar(value(p), phase(p)) : cx(0));
  const batteries = (p: Part) => (alternates(circuit, p) ? 0 : value(p));
  let still = momentOf(circuit, value, batteries, state(zero), loss);
  if (!still) still = momentOf(circuit, value, batteries, state(zero), (loss = { r: least * 1e-6, g: most * 1e6 }));
  if (!still) throw new Error(NONE);
  // a current that must stop at once, or a voltage that must jump, are infinite for a moment
  const first = momentOf(circuit, value, (p) => batteries(p) + turning(p).re, state(x0), loss)!;
  const volts = Math.max(1e-300, ...circuit.parts.filter((p) => p.kind === "V" || p.kind === "E").map((p) => Math.abs(value(p))), ...x0.map((x, i) => (stores[i].kind === "C" ? Math.abs(x) : 0)));
  const amps = Math.max(1e-300, ...circuit.parts.filter((p) => p.kind === "I").map((p) => Math.abs(value(p))), ...x0.map((x, i) => (stores[i].kind === "L" ? Math.abs(x) : 0)));
  const natural = { C: volts / least + amps, L: volts + amps * most };
  stores.forEach((p, i) => {
    if (p.kind === "C" && (at(p.a) === at(p.b) ? Math.abs(x0[i]) > 1e-9 * volts : Math.abs(first.get(p.id)!.I) > 1e3 * natural.C)) throw new Error(bare(p));
    if (p.kind === "L" && Math.abs(first.get(p.id)!.V!) > 1e3 * natural.L) throw new Error(spark(p));
  });
  const units = stores.map((_, j) => momentOf(circuit, value, () => 0, state(zero.map((_, i) => Number(i === j))), loss)!);
  const halves = w ? [momentOf(circuit, value, (p) => turning(p).re, state(zero), loss)!, momentOf(circuit, value, (p) => -turning(p).im, state(zero), loss)!] : [];
  const speed = (m: Moment, p: Part) => (p.kind === "C" ? m.get(p.id)!.I : m.get(p.id)!.V!) / value(p);
  const b = stores.map((p) => speed(still, p));
  const A = stores.map((p) => units.map((u) => speed(u, p)));
  const drive = stores.map((p) => halves.map((h) => speed(h, p)));
  // what is moved now, and what they move
  const moving = new Set(stores.flatMap((_, i) => { const terms = [b[i], ...A[i].map((a, j) => a * x0[j])]; const size = terms.reduce((s, x) => s + Math.abs(x), 0); const swing = Math.max(0, ...drive[i].map(Math.abs)); return Math.abs(terms.reduce((s, x) => s + x)) > 1e-9 * (size + swing) || swing > 1e-9 * size ? [i] : []; }));
  for (let size = -1; size !== moving.size; ) {
    size = moving.size;
    A.forEach((row, i) => { if ([...moving].some((j) => Math.abs(row[j]) > 1e-9 * Math.max(...row.map(Math.abs)))) moving.add(i); });
  }
  if (!moving.size) throw new Error("הקבל והסליל נשארים כמו שהיו, ולכן אין שינוי בזמן");
  const own = [...moving];
  const mine = own.map((i) => own.map((j) => A[i][j]));
  const fades = lengthOf(mine);
  if (!fades) throw new Error(w ? "אין נגד במעגל, ולכן השינוי לא דועך. מוסיפים נגד" : "אין נגד במעגל, ולכן הזרם או המתח משתנים בלי גבול. מוסיפים נגד");
  // the end of the change and then two periods, but never so many that they become a stain. What only fades has no periods
  const swings = own.some((i) => drive[i].some((x) => Math.abs(x) > 1e-9 * (Math.abs(b[i]) + A[i].reduce((s, a, j) => s + Math.abs(a * x0[j]), 0))));
  const period = swings ? (2 * Math.PI) / w : 0;
  const cut = swings && fades > 20 * period;
  const T = cut ? 20 * period : fades + 2 * period;
  const dt = T / MOMENTS;
  const step = exponential([
    ...A.map((row, i) => [...row, b[i], ...drive[i]].map((x) => (moving.has(i) ? x * dt : 0))),
    [...zero, 0, ...halves.map(() => 0)],
    ...(w ? [[...zero, 0, 0, -w * dt], [...zero, 0, w * dt, 0]] : []),
  ]);
  const rest = (k: number) => (w ? [1, Math.cos(w * dt * k), Math.sin(w * dt * k)] : [1]);
  const xs: number[][] = [x0];
  for (let k = 0; k < MOMENTS; k++) { const all = [...xs[k], ...rest(k)]; xs.push(stores.map((_, i) => step[i].reduce((s, m, j) => s + m * all[j], 0))); }
  const course = (pick: (m: Moment) => number): number[] => { const parts = [...units, still, ...halves].map(pick); return xs.map((x, k) => [...x, ...rest(k)].reduce((s, v, j) => s + v * parts[j], 0)); };
  const [i] = own;
  const part = stores[i];
  const all = new Map([...still].map(([id, { V }]) => [id, { V: V === null ? null : course((m) => m.get(id)!.V!), I: course((m) => m.get(id)!.I) }]));
  // what is left of the rounding, and of the resistors of `loss`, is zero
  const clean = (list: number[], most: number) => list.map((x) => (Math.abs(x) < (loss ? 1e-5 : 1e-9) * most ? 0 : x));
  const greatest = (lists: (number[] | null)[]) => lists.reduce((m, list) => (list ?? []).reduce((n, x) => Math.max(n, Math.abs(x)), m), 0);
  const [mostV, mostI] = [greatest([...all.values()].map((c) => c.V)), greatest([...all.values()].map((c) => c.I))];
  const tau = -1 / A[i][i];
  const R = part.kind === "C" ? -1 / (A[i][i] * value(part)) : -A[i][i] * value(part);
  // the resistance is only the one of `loss`
  if (loss && own.length === 1 && (part.kind === "C" ? R < 1e3 * loss.r : R > 1e-3 * loss.g)) throw new Error(part.kind === "C" ? bare(part) : spark(part));
  const dc = -(b[i] + A[i].reduce((s, a, j) => (j === i ? s : s + a * x0[j]), 0)) / A[i][i];
  /** The source as the part sees it: its voltage when the capacitor is taken out, or when the inductor is. */
  const seen = w ? mul(cx(drive[i][0], -drive[i][1]), cx(part.kind === "C" ? tau : value(part))) : cx(0);
  const ac = div(seen, part.kind === "C" ? cx(1, w * tau) : cx(R, w * value(part)));
  return {
    T, w, cut, after: w && eigenvalues(mine).every(([re, im]) => re < -1e-9 * Math.hypot(re, im)) ? steady(circuit) : null, start: new Map(stores.flatMap((p, k) => (p.kind === "C" ? [[p.id, x0[k]] as const] : []))),
    of: new Map([...all].map(([id, { V, I }]) => [id, { V: V && clean(V, mostV), I: clean(I, mostI) }])),
    before: stores.some((p) => given.has(p.id)) ? null : before,
    one: own.length > 1 ? null : { part, from: x0[i], to: dc + ac.re, tau, R, ...(tidy(abs(seen), volts) ? { swing: { w, seen, ac, dc } } : {}) },
  };
}

// ---------- the way, when only one of them changes ----------

const fading = (tau: number) => { const t = amount(tau); if (t === "1") return "e^{-t}"; if (!isExact(tau) && isExact(1 / tau)) return `e^{-${amount(1 / tau)}t}`; return `e^{-t/${t.includes("^") ? `(${t})` : t}}`; };
const sum = (to: number, from: number, tau: number) => {
  const e = fading(tau);
  const gap = tidy(from - to, Math.abs(from) + Math.abs(to));
  if (!tidy(to, Math.abs(from))) return `${amount(from)}\\,${e}`;
  if (!from) return `${amount(to)}\\left(1-${e}\\right)`;
  return `${amount(to)}${gap < 0 ? "-" : "+"}${amount(Math.abs(gap))}\\,${e}`;
};
/** 4\cos(314t+30°), or with a minus instead of an angle over 90. */
function cosine(z: Cx, w: number): string {
  const back = clean(z).re < 0 || (!clean(z).re && clean(z).im < 0);
  const c = clean(back ? neg(z) : z);
  const [m, turn] = [abs(c), arg(c)];
  const a = Math.abs(turn) < 1e-3 ? 0 : turn;
  const some = (v: number) => (amount(v) === "1" ? "" : amount(v));
  return `${back ? "-" : ""}${some(m)}\\cos\\left(${some(w)}t${a ? `${a < 0 ? "-" : "+"}${amount(Math.abs(a))}^{\\circ}` : ""}\\right)`;
}
/** Parts of a sum, where the first ones may be zero. */
const joined = (parts: readonly string[]) => parts.filter(Boolean).reduce((s, p) => (!s ? p : `${s}${p.startsWith("-") ? "" : "+"}${p}`), "") || "0";
/** The steady swing, and with what fades until only it is left. */
function swinging({ from, to, tau, swing }: One): { steady: string; all: string } {
  const { w, ac, dc } = swing!;
  const size = Math.abs(dc) + abs(ac) + Math.abs(from);
  const gap = tidy(from - to, size);
  const steady = [tidy(dc, size) ? amount(dc) : "", tidy(abs(ac), size) ? cosine(ac, w) : ""];
  return { steady: joined(steady), all: joined([...steady, gap ? `${amount(gap)}\\,${fading(tau)}` : ""]) };
}
/** A sum in brackets, with its unit. */
const whole = (s: string, u: string) => `${/[+-]/.test(s.replace(/[{(].*?[})]/g, "").slice(1)) ? `\\left(${s}\\right)` : s}${unit(u)}`;
const symbols = ({ part }: One) => { const name = latexName(part.name) || part.kind; return part.kind === "C" ? { x: `V_{${name}}`, y: `I_{${name}}`, u: "V", w: "A", name } : { x: `I_{${name}}`, y: `V_{${name}}`, u: "A", w: "V", name }; };
/** What is revealed in the window: the time constant and the formula. */
export function lawOf(one: One): { tau: string; formula: string } {
  const { x, u, name } = symbols(one);
  return { tau: `\\tau=${one.part.kind === "C" ? `R\\,${name}` : `\\frac{${name}}{R}`}${isPre(one.tau, "s")}`, formula: `${x}(t)=${one.swing ? whole(swinging(one).all, u) : `${sum(one.to, one.from, one.tau)}${unit(u)}`}` };
}
/** The resistors as the capacitor or the inductor sees them: 4+(6\parallel 3). "" when they aren't in series and in parallel. */
function seen(circuit: Circuit, { part }: One): string {
  const parts = circuit.parts.flatMap((p): Part[] => (p.id === part.id ? [{ ...p, kind: "V", value: "1" }] : p.kind === "V" || p.kind === "E" || p.kind === "L" ? [{ ...p, kind: "W" }] : p.kind === "I" || p.kind === "C" ? [] : [p]));
  const alone = { ...circuit, parts };
  const net = network(chainsOf(alone, false).chains, numbersOf(alone).value, ["R", "B"]);
  return net && /[+|]/.test(net.expr) ? net.expr.replace(/([kMmunp])/g, "\\,\\mathrm{$1}").replace(/\|\|/g, "\\parallel ") : "";
}
export function wayOf(circuit: Circuit, switchId: number, { one, before, w: omega }: Transient): Solved["steps"] {
  if (!one) return [];
  const { part, from, to, tau, R, swing } = one;
  const { x, y, u, w, name } = symbols(one);
  const cap = part.kind === "C";
  const mover = circuit.parts.find((p) => p.id === switchId)!;
  const n = new Notes();
  const own = before?.get(part.id)?.[cap ? "V" : "I"];
  const steadyBefore = own && abs(own.ac) > 0;
  if (swing || steadyBefore) n.tell("המקור הוא $E\\cos(\\omega t+\\varphi)$, והמפסק זז ברגע $t=0$.");
  if (steadyBefore) n.say(`לפני $t=0$: המפסק היה ${mover.open ? "סגור" : "פתוח"} זמן רב, והמעגל היה במצב יציב. מוצאים אותו בפאזורים ומציבים $t=0$`, `${x}(t)=${whole(joined([tidy(own.dc, abs(own.ac)) ? amount(own.dc) : "", cosine(own.ac, omega)]), u)}\\ \\Rightarrow\\ ${x}(0^-)=${of(from, u)}`);
  else n.say(before ? `לפני $t=0$: המפסק היה ${mover.open ? "סגור" : "פתוח"} זמן רב, ו${cap ? "אין זרם בקבל" : swing ? "אין זרם בסליל" : "הסליל הוא חוט"}` : cap ? "המתח ההתחלתי של הקבל" : "הזרם ההתחלתי בסליל", `${x}(0^-)=${of(from, u)}`);
  n.say(cap ? "המתח על קבל לא יכול לקפוץ" : "הזרם בסליל לא יכול לקפוץ", `${x}(0^+)=${x}(0^-)=${of(from, u)}`);
  const resistance = () => { const net = seen(circuit, one); n.say(`ההתנגדות ש${cap ? "הקבל" : "הסליל"} ״רואה״: במקום כל מקור מתח חוט, ובמקום מקור זרם נתק`, `R=${net}${net ? isPre(R, "Ω") : isPre(R, "Ω").replace(/^(=|\\approx )/, "")}`); };
  const constant = () => n.say("קבוע הזמן", `\\tau=${cap ? `R\\,${name}` : `\\frac{${name}}{R}`}${isPre(tau, "s")}`);
  if (swing) {
    const { seen: drive, ac, dc } = swing;
    const Z = cx(0, cap ? -R / (omega * tau) : omega * tau * R);
    resistance();
    constant();
    n.say(`המתח שה${cap ? "קבל" : "סליל"} ״רואה״ (תוונין), כפאזור`, `\\dot V_T=${phasor(drive, "V")}`);
    n.say("העכבה שלו", cap ? `Z=\\frac{1}{j\\omega ${name}}=${rect(Z)}${unit("Ω")}` : `Z=j\\omega ${name}=${rect(Z)}${unit("Ω")}`);
    const total = add(cx(R), Z);
    n.say(cap ? "אחרי זמן רב: מחלק מתח" : "אחרי זמן רב: חוק אוהם", cap ? `\\dot ${x}=\\dot V_T\\frac{Z}{R+Z}=${phasor(drive)}\\cdot\\frac{${rect(Z)}}{${rect(total)}}=${phasor(ac, u)}` : `\\dot ${x}=\\frac{\\dot V_T}{R+Z}=\\frac{${phasor(drive)}}{${rect(total)}}=${phasor(ac, u)}`);
    const { steady, all } = swinging(one);
    const s = `${x.slice(0, -1)},s}`;
    if (tidy(dc, abs(ac))) n.say(`הסוללה לבדה, אחרי זמן רב (${cap ? "אין זרם בקבל" : "הסליל הוא חוט"})`, `${x}=${of(dc, u)}`);
    n.say("המצב היציב", `${s}(t)=${whole(steady, u)}\\ \\Rightarrow\\ ${s}(0)=${of(to, u)}`);
    n.say("הפתרון הוא המצב היציב ועוד מה שדועך", `${x}(t)=${s}(t)+\\left(${x}(0)-${s}(0)\\right)e^{-t/\\tau}`);
    n.say("מציבים", `${x}(t)=${whole(all, u)}`);
    return n.steps;
  }
  n.say(cap ? "אחרי זמן רב הקבל מלא, ולא עובר בו זרם" : "אחרי זמן רב המתח על הסליל הוא אפס, והוא מתנהג כמו חוט", `${x}(\\infty)=${of(tidy(to, Math.abs(from)), u)}`);
  resistance();
  constant();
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
export interface Graph { before: P[]; after: P[]; /** The steady swing that it comes to. */ steady: P[]; x: string; y: string; }
/** It swings many times while something else fades slowly, so its curve would be a stain. */
export const isStain = (r: Transient, part: Part, shown: Shown) => { const end = r.after?.get(part.id)?.[shown]; return !!end && abs(end.ac) > 0 && r.T * r.w > 45 * Math.PI && !r.cut; };
/** The curve of one part, in units that make the numbers on the axes short. Before t = 0 it's what was there for a long time. */
export function graphOf(r: Transient, part: Part, shown: Shown): Graph | null {
  const values = r.of.get(part.id)?.[shown];
  if (!values) return null;
  const old = r.before?.get(part.id)?.[shown] ?? null;
  const end = r.after?.get(part.id)?.[shown] ?? null;
  const scale = (v: number, u: string) => { const [m, name] = scaled(v, u); return { k: v ? m / v : 1, name }; };
  const t = scale(r.T, "s");
  const y = scale(Math.max(...values.map(Math.abs), ...[old, end].map((w) => (w ? Math.abs(w.dc) + abs(w.ac) : 0))), shown === "V" ? "V" : "A");
  const at = (k: number, v: number): P => [(k * r.T * t.k) / MOMENTS, v * y.k];
  const along = (wave: Wave | null, ks: readonly number[]) => (wave ? ks.map((k) => at(k, waveAt(wave, (r.w * k * r.T) / MOMENTS))) : []);
  // two periods, or less when they are long
  const past = r.w ? Array.from({ length: 64 }, (_, i) => (i - 63) * Math.min(1, ((4 * Math.PI) / r.w / r.T) * (MOMENTS / 63))) : [-MOMENTS / 8, 0];
  return { before: along(old, past), steady: along(end, values.map((_, k) => k)), after: values.map((v, k) => at(k, v)), x: `t (${t.name})`, y: `${shown}(${plainName(part.name)}) (${y.name})` };
}
