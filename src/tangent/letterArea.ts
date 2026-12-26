import type { GraphSeed } from "../graph/seed";
import { evaluate, num, substitute, toLatex, variable, type Env, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { quad } from "../analysis/quadrature";
import { describe, namesIn, niceSamples, readConditions, samplesOf, typed, uniqueRings, writeRegion, signFactors } from "../letters/cases";
import { pretty, solveGiven, type Value } from "../letters/given";
import { exists, solveFor, type Zero } from "../letters/solve";
import { byPower, LETTERS, ONE, slotRing, slotsOf, World, type Frac } from "../letters/world";
import type { Skeleton } from "../probability/shapes";
import { close, Notes, NoWay, tex, type Solved } from "../steps/common";
import { conditions, satisfied } from "../steps/equation";
import { asNumber, degreeIn, nothing, stretch, termsOfRing, type Ring } from "../steps/ring";
import { rootAt } from "../study/base";
import { findOptimum, type Goal } from "../optimum/solve";
import { bestIn } from "../letters/best";
import { solveArea } from "./area";
import type { Drawn } from "./common";
import { drawSplit } from "./splitSketch";

/** Areas of regions whose functions or bounds hold letters: finding a letter, splitting a region, the smallest area. */
export type LetterAreaKind = "areaFind" | "areaSplit" | "areaBest";
export interface LetterAreaAsk {
  kind: LetterAreaKind;
  f: string;
  /** Empty: the x-axis. */
  g: string;
  from: string;
  to: string;
  /** The given area. May hold letters. */
  area: string;
  /** What is known about the letters. */
  known: string;
  /** The letter that is looked for. Empty: the first one. */
  letter: string;
  /** x = k, y = k or y = kx, for a region that is split. */
  line: string;
  /** "1:2" */
  ratio: string;
  goal: Goal;
}

const frac = (n: Ring, d: Ring = ONE): Frac => ({ n, d });
/** The antiderivative by x, term by term: powers, √x, e^{ax}, and a quotient with a denominator of the first degree. */
export function primitive(W: World, f: Frac, env: Env): Frac[] {
  const no = () => new NoWay("אין כאן פונקציה קדומה שהכלי יודע לכתוב באותיות. אפשר להציב מספרים בחלק מהאותיות");
  const dx = degreeIn(f.d, 0);
  const deep = (r: Ring) => slotsOf(r).filter((s) => s && W.depends(s, 0));
  if (deep(f.d).length) throw no();
  // x^k under everything, or a linear denominator
  const lows = byPower(f.d, 0);
  const plain = dx === 0 ? 0 : lows.slice(0, -1).every(nothing) ? dx : null;
  if (plain === null) {
    if (dx !== 1 || deep(f.n).length) throw no();
    // (αx + β) in the denominator: divide, and the remainder gives a logarithm
    const [b, a] = lows;
    const out: Frac[] = [];
    let rest = byPower(f.n, 0).map((c) => frac(c));
    while (rest.length > 1) {
      const k = rest.length - 2;
      const q = W.div(rest[rest.length - 1], frac(a));
      out.push(W.div(W.mul(q, W.pow(W.x, k + 1)), W.num(k + 1)));
      const next = rest.slice(0, -1);
      next[k] = W.sub(next[k], W.mul(q, frac(b)));
      rest = next;
    }
    if (rest[0] && !W.isZero(rest[0])) {
      const up = W.at(frac(f.d), env) > 0;
      out.push(W.mul(W.div(rest[0], frac(a)), W.ln(frac(up ? f.d : stretch(f.d, -1)))));
    }
    return out.filter((t) => !W.isZero(t));
  }
  const low = frac(lows[plain]);
  const groups = new Map<string, Ring>();
  for (const { powers, c } of termsOfRing(f.n)) {
    const key = powers.map((p, i) => (p && (i === 0 || (i > LETTERS && W.depends(i, 0))) ? p : 0)).join(",");
    const own = powers.map((p, i) => (key.split(",")[i] === "0" ? p : 0)).join(",");
    groups.set(key, new Map([...(groups.get(key) ?? new Map()), [own, c]]));
  }
  return [...groups].map(([key, c]) => {
    const powers = key.split(",").map(Number);
    const factor = W.div(frac(c), low);
    const atoms = powers.flatMap((p, i) => (i && p ? [i] : []));
    const k = powers[0] - plain;
    if (!atoms.length) {
      if (k === -1) return W.mul(factor, W.ln(env[W.v] < 0 ? W.times(W.x, -1) : W.x));
      return W.div(W.mul(factor, W.pow(W.x, k + 1)), W.num(k + 1));
    }
    if (atoms.length > 1) throw no();
    const a = W.atomAt(atoms[0])!;
    const own = W.pow(frac(slotRing(atoms[0])), powers[atoms[0]]);
    const slope = a.inner && W.derive(a.inner);
    if (!slope || W.usesF(slope, 0)) throw no();
    if (a.kind === "exp" && k === 0) return W.div(W.mul(factor, own), W.times(slope, powers[atoms[0]]));
    if (a.kind === "sqrt" && powers[atoms[0]] === 1) {
      // x^k·√x, or √(αx + β) alone
      const root = frac(slotRing(atoms[0]));
      if (W.equal(a.inner!, W.x)) return W.div(W.mul(factor, W.mul(W.pow(W.x, k + 1), root)), W.num(k + 1.5));
      if (k === 0) return W.div(W.mul(W.mul(factor, a.inner!), root), W.times(slope, 1.5));
    }
    throw no();
  });
}
const sumTex = (W: World, list: readonly Frac[]) => list.map((t) => W.tex(t)).sort((a, b) => Number(a.startsWith("-")) - Number(b.startsWith("-"))).join("+").replace(/\+-/g, "-") || "0";

interface End { value: Frac; id: string }
export interface AreaCase {
  label: string;
  inside: Env[];
  env: Env;
  signature: string;
  ends: Frac[];
  pieces: { a: Frac; b: Frac; up: boolean; area: Frac; F: Frac[]; line: string }[];
  /** The whole area. */
  S: Frac;
}
export class Region {
  W: World;
  D: Frac;
  private all: End[] = [];
  private envs: Env[];
  constructor(public f: Expr, public g: Expr, v: string, public letters: string[], private from: Expr | null, private to: Expr | null, holds: (env: Env) => boolean, notes: Notes) {
    const W = (this.W = new World(v, letters));
    this.envs = W.samples = letters.length ? samplesOf(letters, holds) : [{}];
    if (!this.envs.length) throw new NoWay("אין ערכים של הפרמטרים שמקיימים את התנאים");
    const conds = [...conditions(f), ...conditions(g)];
    this.defined = (env, x) => conds.every((c) => satisfied(c, evaluate(c.e, { ...env, [v]: x }))) && Number.isFinite(this.height(env, x));
    this.D = W.sub(W.read(f), W.read(g));
    if (W.isZero(this.D)) throw new NoWay("שתי הפונקציות זהות, ולכן אין ביניהן שטח");
    const add = (z: Frac, id: string) => { if (!this.all.some((e) => W.equal(e.value, z))) this.all.push({ value: z, id }); };
    if (from) add(W.read(from), "L");
    if (to) add(W.read(to), "R");
    let zeros: Zero[] = [];
    if (W.usesF(this.D, 0)) {
      notes.say(tex(g) === "0" ? "החיתוך עם ציר $x$: משווים לאפס" : "נקודות החיתוך: משווים בין הפונקציות", `${tex(f)}=${tex(g)}`);
      try { zeros = solveFor(W, this.D.n, 0, notes); } catch (e) {
        // with two bounds the meeting points are needed only to know that there are none
        if (!(e instanceof NoWay) || !from || !to) throw e;
        this.blind = true;
      }
    }
    zeros.forEach((z, i) => { add(z.value, `z${i}`); this.needs.set(`z${i}`, z); });
  }
  private needs = new Map<string, Zero>();
  blind = false;
  defined: (env: Env, x: number) => boolean;
  height = (env: Env, x: number) => evaluate(this.f, { ...env, [this.W.v]: x }) - evaluate(this.g, { ...env, [this.W.v]: x });
  /** The ends of the region for these values, from left to right, with the sign of f − g between them. */
  shape(env: Env): { signature: string; ends: (End & { x: number })[]; ups: boolean[] } | null {
    const { W } = this;
    const [L, R] = [this.from, this.to].map((e) => (e ? evaluate(e, env) : null));
    if ((L !== null && !Number.isFinite(L)) || (R !== null && !Number.isFinite(R))) return null;
    const [lo, hi] = L !== null && R !== null ? [Math.min(L, R), Math.max(L, R)] : [L ?? -Infinity, R ?? Infinity];
    const list: (End & { x: number })[] = [];
    for (const e of this.all) {
      const z = this.needs.get(e.id);
      if (z && !exists(W, z, env)) continue;
      const x = W.at(e.value, env);
      if (!Number.isFinite(x) || x < lo - 1e-9 || x > hi + 1e-9 || list.some((o) => Math.abs(o.x - x) < 1e-9)) continue;
      if (z && (!this.defined(env, x) || Math.abs(this.height(env, x)) > 1e-6 * (1 + Math.abs(x)) ** 3)) continue;
      list.push({ ...e, x });
    }
    list.sort((a, b) => a.x - b.x);
    if (list.length < 2) return null;
    const ups: boolean[] = [];
    for (let i = 1; i < list.length; i++) {
      const xs = Array.from({ length: 24 }, (_, k) => list[i - 1].x + ((list[i].x - list[i - 1].x) * (k + 0.5)) / 24);
      if (xs.some((x) => !this.defined(env, x))) return null;
      const ys = xs.map((x) => this.height(env, x));
      if (ys.some((y) => y > 0 !== ys[0] > 0)) return null;
      ups.push(ys[0] > 0);
    }
    return { signature: `${list.map((e) => e.id).join(",")}|${ups.map((u) => (u ? "+" : "-")).join("")}`, ends: list, ups };
  }
  /** The area by numbers only, straight from the functions. */
  measure(env: Env): number {
    const s = this.shape(env);
    return s ? s.ends.slice(1).reduce((t, e, i) => t + quad((x) => Math.abs(this.height(env, x)), s.ends[i].x, e.x), 0) : NaN;
  }
  cases(): AreaCase[] {
    const { W } = this;
    const groups = new Map<string, Env[]>();
    const out: Env[] = [];
    for (const env of this.envs) { const s = this.shape(env); if (s) groups.set(s.signature, [...(groups.get(s.signature) ?? []), env]); else out.push(env); }
    if (!groups.size) throw new NoWay("אין כאן שטח סגור: צריך שתי נקודות חיתוך, או למלא גבולות");
    if (groups.size > 6) throw new NoWay(`יש כאן ${groups.size} מקרים שונים. צריך להוסיף תנאי על האותיות, למשל $${this.letters[0]}>0$`);
    const values = this.all.map((e) => e.value);
    const tests = uniqueRings([
      ...this.letters.map((l) => slotRing(W.slot(l))),
      ...values.flatMap((z, i) => values.slice(0, i).flatMap((y) => signFactors(W, W.sub(z, y).n))),
      ...values.flatMap((z) => [...signFactors(W, z.n), ...signFactors(W, z.d)]),
      ...[...this.needs.values()].flatMap((z) => z.needs.flatMap((r) => signFactors(W, r))),
      ...signFactors(W, frac(byPower(this.D.n, 0).at(-1)!).n), ...signFactors(W, this.D.d),
    ]).slice(0, 30);
    const all = this.envs;
    return [...groups].map(([signature, inside]) => {
      const others = all.filter((e) => !inside.includes(e));
      const region = this.letters.length ? describe(W, tests, inside, others) : null;
      const env = niceSamples(this.letters).find((e) => inside.length && this.ok(e) && this.shape(e)?.signature === signature) ?? inside[Math.floor(inside.length / 2)];
      W.samples = inside;
      const { ends, ups } = this.shape(env)!;
      const pieces = ends.slice(1).map((e, i) => {
        const [a, b] = [ends[i].value, e.value];
        const up = ups[i];
        const D = up ? this.D : W.times(this.D, -1);
        const F = primitive(W, D, { ...env, [W.v]: (ends[i].x + e.x) / 2 });
        const whole = F.reduce((s, t) => W.add(s, t), W.zero);
        const area = W.clean(W.sub(W.put(whole, 0, b), W.put(whole, 0, a)));
        const inner = tex(W.write(D));
        return { a, b, up, area, F, line: `\\int_{${W.tex(a)}}^{${W.tex(b)}}${D.n.size > 1 && asNumber(D.d) !== null ? `\\left(${inner}\\right)` : inner}\\,d${W.v}=\\left[${sumTex(W, F)}\\right]_{${W.tex(a)}}^{${W.tex(b)}}` };
      });
      const S = W.clean(pieces.reduce((s, p) => W.add(s, p.area), W.zero));
      for (const e of [env, inside[0]]) if (!close(W.at(S, e), this.measure(e)) && Math.abs(W.at(S, e) - this.measure(e)) > 1e-5 * (1 + this.measure(e))) throw new NoWay("הבדיקה המספרית של השטח באותיות לא התאימה. אפשר להציב מספרים בחלק מהאותיות");
      return { label: region?.some((r) => r.signs.length) ? writeRegion(W, region) : "", inside, env, signature, ends: ends.map((e) => e.value), pieces, S };
    }).sort((a, b) => cost(a.env) - cost(b.env));
  }
  ok = (env: Env) => { const h = this.holds; return !h || h(env); };
  holds: ((env: Env) => boolean) | null = null;
}
const cost = (env: Env) => Object.values(env).reduce((s, x) => s + Math.abs(x) + (x < 0 ? 0.5 : 0), 0);

/** Writes how the area of one case is found. */
export function writeCase(W: World, c: AreaCase, names: [string, string], notes: Notes, S = "S") {
  if (c.label) notes.tell(`**כאשר $${c.label}$:**`);
  notes.aside("גבולות השטח, משמאל לימין", c.ends.map((e) => `${W.v}=${W.tex(e)}`).join(",\\quad "));
  c.pieces.forEach((p, i) => {
    const name = c.pieces.length > 1 ? `${S}_{${i + 1}}` : S;
    const [top, low] = p.up ? names : [names[1], names[0]];
    notes.aside(low === "0" ? "הגרף מעל ציר $x$" : top === "0" ? "הגרף מתחת לציר $x$, ולכן מחליפים סימן" : `$${top}$ מעל $${low}$, ולכן מחסרים בסדר הזה`, `${name}=${p.line}=${pretty(W, p.area)}`);
  });
  if (c.pieces.length > 1) notes.aside("השטח כולו", `${S}=${c.pieces.map((_, i) => `${S}_{${i + 1}}`).join("+")}=${pretty(W, c.S)}`);
}

const NAME = (name: string, v: string) => (name === "y" ? "y" : `${name}(${v})`);
const swap = (e: Expr, v: string, to: string) => (v === to ? e : substitute(e, v, variable(to)));

export interface LetterArea extends Solved { question: string; sketch: Skeleton[]; seed: GraphSeed | null }

export function solveLetterArea(ask: LetterAreaAsk): LetterArea {
  const F = readFunction(ask.f);
  const { v } = F;
  if (F.trig) throw new NoWay("כאן אי אפשר להשתמש בפונקציה טריגונומטרית עם פרמטר");
  const G = ask.g.trim() ? readFunction(ask.g) : null;
  const g = G ? swap(G.expr, G.v, v) : num(0);
  const [from, to] = [ask.from.trim() ? typed(ask.from, "הגבול השמאלי") : null, ask.to.trim() ? typed(ask.to, "הגבול הימני") : null];
  const S0 = ask.kind === "areaFind" ? typed(ask.area, "השטח הנתון") : null;
  const line = ask.kind === "areaSplit" ? readLine(ask.line, v) : null;
  const known = readConditions(ask.known);
  const names = new Set<string>();
  for (const e of [F.expr, g, from, to, S0, line?.e]) if (e) namesIn(e).forEach((n) => { if (n !== v) names.add(n); });
  const letters = [...names].sort();
  if (!letters.length) throw new NoWay("אין כאן אות שמחפשים. צריך לכתוב למשל a בפונקציה, בגבול או בישר");
  const stranger = known.flatMap((c) => c.letters).find((l) => !letters.includes(l));
  if (stranger) throw new NoWay(`בתנאי מופיעה האות ${stranger}, שלא נמצאת בשאלה`);
  const own = letters.filter((l) => !line || !line.e || line.unknown === l || !namesIn(line.e).includes(l));
  const letter = line ? line.unknown : ask.letter.trim() || own[0];
  if (!letters.includes(letter)) throw new NoWay(`האות ${letter} לא נמצאת בשאלה`);
  const S0letters = S0 ? namesIn(S0) : [];
  const holds = (env: Env) => known.every((c) => c.holds(env)) && (!S0 || !S0letters.length || evaluate(S0, env) > 0);
  const second = G ? (G.name === F.name || G.name === "y" ? "g" : G.name) : "";
  const gName = G ? NAME(second, v) : "0";
  const fName = NAME(F.name, v);
  const others = letters.filter((l) => l !== letter);
  const conds = known.map((c) => c.latex).join(",\\ ");
  const bounds = [from, to].filter((e): e is Expr => !!e).map((e) => `$${v}=${tex(e)}$`);
  const intro = `${G ? `נתונות הפונקציות $\\displaystyle ${fName}=${tex(F.expr)}$ ו-$\\displaystyle ${gName}=${tex(g)}$` : `נתונה הפונקציה $\\displaystyle ${fName}=${tex(F.expr)}$`}${conds ? `, כאשר $${conds}$` : ""}.`;
  const where = `בין ${G ? "הגרפים של הפונקציות" : bounds.length ? "גרף הפונקציה, ציר $x$" : "גרף הפונקציה וציר $x$"}${bounds.length ? ` ו${bounds.length > 1 ? "הישרים" : "הישר"} ${bounds.join(" ו-")}` : ""}`;
  const notes = new Notes();
  let verified = true;

  const region = (gg: Expr, ls: string[], n: Notes) => { const r = new Region(F.expr, gg, v, ls, from, to, holds, n); r.holds = holds; return r; };
  /** The picture, and the same area once more by the tool without letters. */
  const draw = (env: Env, gg: Expr, value: number | null): Drawn | null => {
    const put = (e: Expr) => Object.entries(env).reduce((x, [l, y]) => substitute(x, l, num(y)), e);
    const text = (e: Expr | null) => (e ? String(Number(evaluate(e, env).toFixed(9))) : "");
    let d: Drawn;
    let [a, b] = [text(from), text(to)];
    if (a && b && Number(a) > Number(b)) [a, b] = [b, a];
    try { d = solveArea({ kind: tex(gg) === "0" ? "axis" : "graphs", f: `f(x)=${toLatex(swap(put(F.expr), v, "x"))}`, g: `g(x)=${toLatex(swap(put(gg), v, "x"))}`, from: a, to: b, x0: "" }); } catch { return null; }
    if (value !== null && !d.verified) return d;
    return d;
  };

  if (ask.kind === "areaFind") {
    const question = `${intro}\nהשטח הכלוא ${where} הוא $${tex(S0!)}$. מצא את $${letter}$${others.length ? ` (הבע באמצעות $${others.join(",\\ ")}$)` : ""}.`;
    const R = region(g, letters, notes);
    const { W } = R;
    const cases = R.cases();
    const target = W.read(S0!);
    const found: { value: Value; label: string; env: Env }[] = [];
    for (const c of cases) {
      W.samples = c.inside;
      writeCase(W, c, [fName, gName], notes);
      if (!W.usesF(c.S, W.slot(letter))) { notes.tell(`במקרה הזה השטח לא תלוי ב-$${letter}$.`); continue; }
      for (const value of solveGiven(W, c.S, target, letter, notes)) {
        // the solution has to belong to the case that it came from
        const env = [c.env, ...niceSamples(letters).slice(0, 400), ...c.inside].map((e) => ({ ...e, [letter]: value.at(e) })).find((e) => Number.isFinite(e[letter]) && holds(e) && R.shape(e)?.signature === c.signature);
        if (!env) { notes.aside(c.label ? `לא מתאים למקרה $${c.label}$, ולכן נפסל` : "לא מתאים לנתונים, ולכן נפסל", `${letter}=${value.tex}\\ \\times`); continue; }
        verified &&= Math.abs(R.measure(env) - evaluate(S0!, env)) < 1e-6 * (1 + Math.abs(evaluate(S0!, env)));
        if (!found.some((x) => x.value.tex === value.tex)) found.push({ value, label: c.label, env });
      }
    }
    if (!found.length) notes.tell("**אין ערך מתאים.**");
    const answer = found.map((x) => `${letter}=${x.value.tex}`).join("\\ \\lor\\ ") || "אין ערך מתאים";
    if (found.length) notes.aside("התשובה", answer);
    const d = found.length ? draw(found[0].env, g, evaluate(S0!, found[0].env)) : null;
    return { question, steps: notes.steps, answer, verified, note: others.length ? "הציור הוא לדוגמה אחת של האותיות האחרות." : undefined, sketch: d?.sketch ?? [], seed: d?.seed ?? null };
  }

  if (ask.kind === "areaBest") {
    const word = ask.goal === "min" ? "הקטן" : "הגדול";
    const question = `${intro}\nמצא את $${letter}$ שעבורו השטח הכלוא ${where} הוא ${word} ביותר, ואת השטח הזה.`;
    const R = region(g, letters, notes);
    const { W } = R;
    const found: { x: string; value: string; env: Env }[] = [];
    let why: NoWay | null = null;
    for (const c of R.cases()) {
      W.samples = c.inside;
      writeCase(W, c, [fName, gName], notes);
      if (!W.usesF(c.S, W.slot(letter))) { notes.tell(`במקרה הזה השטח לא תלוי ב-$${letter}$.`); continue; }
      const mark = notes.steps.length;
      notes.tell(`השטח הוא פונקציה של $${letter}$. מחפשים את הערך ${word} ביותר שלה.`);
      try {
        if (letters.length === 1) {
          const [lo, hi] = rangeOf(R, letter, c);
          const o = findOptimum(W.write(c.S), letter, "S", lo, hi, ask.goal);
          notes.steps.push(...o.steps);
          verified &&= o.verified && Math.abs(R.measure({ [letter]: o.x }) - o.value) < 1e-6 * (1 + o.value);
          found.push({ x: tex(rootAt(o.x).expr), value: tex(rootAt(o.value).expr), env: { [letter]: o.x } });
          const last = found[found.length - 1];
          notes.aside("השטח שם", `S\\left(${last.x}\\right)${rootAt(o.value).approx ? "\\approx " : "="}${last.value}`);
        } else {
          for (const b of bestIn(W, c.S, W.slot(letter), c.inside, ask.goal, notes, { name: "S", holds: (env) => R.shape(env)?.signature === c.signature })) {
            const env = { ...b.env, [letter]: W.at(b.value, b.env) };
            verified &&= Math.abs(R.measure(env) - W.at(b.best, b.env)) < 1e-6 * (1 + Math.abs(W.at(b.best, b.env)));
            found.push({ x: W.tex(b.value), value: W.tex(b.best), env });
          }
        }
      } catch (e) {
        if (!(e instanceof NoWay)) throw e;
        why = e;
        notes.steps.splice(mark + 1);
        notes.tell(e.message);
      }
    }
    if (!found.length) throw why ?? new NoWay(`אין ל-$${letter}$ ערך שבו השטח ${word} ביותר`);
    const numbers = found.map((x) => W.letters.length === 1 ? evaluateArea(R, x.env) : null);
    // a smaller area in another case wins
    const best = letters.length === 1 ? found.filter((_, i) => numbers.every((y) => (ask.goal === "min" ? numbers[i]! <= y! + 1e-9 : numbers[i]! >= y! - 1e-9))) : found;
    const answer = best.map((x) => `${letter}=${x.x},\\quad S=${x.value}`).join("\\ \\lor\\ ");
    const d = draw(best[0].env, g, null);
    return { question, steps: notes.steps, answer, verified, sketch: d?.sketch ?? [], seed: d?.seed ?? null };
  }

  // ---------- a line that splits the region ----------
  const [r1, r2] = ratioOf(ask.ratio);
  const equal = r1 === r2;
  const L = line!;
  const rest = letters.filter((l) => l !== letter);
  if (from && namesIn(from).includes(letter) || to && namesIn(to).includes(letter) || namesIn(F.expr).includes(letter) || namesIn(g).includes(letter)) throw new NoWay(`האות ${letter} של הישר מופיעה גם בפונקציה. צריך לבחור לישר אות אחרת`);
  const question = `${intro}\nהישר $${L.latex}$ מחלק את השטח הכלוא ${where} ${equal ? "לשני חלקים שווים בשטחם" : L.vertical ? `לשני חלקים, כך שהיחס בין החלק השמאלי לחלק הימני הוא $${r1}:${r2}$` : `לשני חלקים, כך שהיחס בין החלק שליד הגרף של $${fName}$ לחלק האחר הוא $${r1}:${r2}$`}. מצא את $${letter}$.`;
  notes.tell("**שלב א: השטח כולו**");
  const whole = region(g, L.vertical ? letters : letters, notes);
  const { W } = whole;
  const cases = whole.cases();
  const part = r1 / (r1 + r2);
  const found: { value: Value; env: Env; total: number }[] = [];
  for (const c of cases) {
    W.samples = c.inside;
    writeCase(W, c, [fName, gName], notes);
    const share = W.times(c.S, 1);
    const goal = W.mul(share, W.div(W.num(r1), W.num(r1 + r2)));
    if (L.vertical) {
      notes.tell(`**שלב ב: הישר $${L.latex}$**`);
      // which piece the line is in
      const areas = c.pieces.map((p) => W.at(p.area, c.env));
      const want = W.at(goal, c.env);
      let i = 0;
      let before = 0;
      while (i < areas.length - 1 && before + areas[i] < want - 1e-9) before += areas[i++];
      const p = c.pieces[i];
      const passed = c.pieces.slice(0, i).reduce((s, q) => W.add(s, q.area), W.zero);
      const need = W.sub(goal, passed);
      notes.aside(equal ? "מחצית מהשטח" : "השטח של החלק השמאלי", `${equal ? "\\frac{S}{2}" : `\\frac{${r1}}{${r1 + r2}}S`}=${pretty(W, goal)}`);
      if (i) notes.aside("בחלקים שמשמאל כבר יש", `${pretty(W, passed)},\\quad \\text{חסר}\\ ${pretty(W, need)}`);
      const K = W.letter(letter);
      const all = p.F.reduce((s, t) => W.add(s, t), W.zero);
      const A = W.clean(W.sub(W.put(all, 0, K), W.put(all, 0, p.a)));
      notes.aside(`השטח מ-$${v}=${W.tex(p.a)}$ עד $${v}=${letter}$`, `\\left[${sumTex(W, p.F)}\\right]_{${W.tex(p.a)}}^{${letter}}=${W.tex(A)}`);
      for (const value of solveGiven(W, A, need, letter, notes)) {
        const env = [c.env, ...c.inside].find((e) => { const k = value.at(e); return k > W.at(p.a, e) - 1e-9 && k < W.at(p.b, e) + 1e-9; });
        if (!env) { notes.aside("הישר לא עובר בתוך השטח, ולכן נפסל", `${letter}=${value.tex}\\ \\times`); continue; }
        const k = value.at(env);
        const s = whole.shape(env)!;
        const left = s.ends.slice(1).reduce((t, e, j) => t + (s.ends[j].x >= k ? 0 : quad((x) => Math.abs(whole.height(env, x)), s.ends[j].x, Math.min(e.x, k))), 0);
        verified &&= Math.abs(left / whole.measure(env) - part) < 1e-6;
        found.push({ value, env: { ...env, [letter]: k }, total: whole.measure(env) });
      }
    } else {
      notes.tell(`**שלב ב: החלק שבין $${fName}$ לישר $${L.latex}$**`);
      const inner = new Region(F.expr, L.e, v, letters, from, to, (env) => holds(env) && whole.shape(env)?.signature === c.signature && inBetween(whole, F.expr, L.e, g, env, v), notes);
      const W2 = inner.W;
      const again = W2.read(W.write(goal));
      for (const d of inner.cases()) {
        W2.samples = d.inside;
        writeCase(W2, d, [fName, L.latex], notes, "S^{*}");
        notes.aside(equal ? "החלק הזה הוא מחצית מהשטח" : `החלק הזה הוא $\\frac{${r1}}{${r1 + r2}}$ מהשטח`, `S^{*}=${pretty(W2, again)}`);
        for (const value of solveGiven(W2, d.S, again, letter, notes)) {
          const env = [d.env, ...d.inside].map((e) => ({ ...e, [letter]: value.at(e) })).find((e) => Number.isFinite(e[letter]) && inner.shape(e)?.signature === d.signature && inBetween(whole, F.expr, L.e, g, e, v));
          if (!env) { notes.aside("הישר לא עובר בתוך השטח, ולכן נפסל", `${letter}=${value.tex}\\ \\times`); continue; }
          verified &&= Math.abs(inner.measure(env) / whole.measure(env) - part) < 1e-6;
          if (!found.some((x) => x.value.tex === value.tex)) found.push({ value, env, total: whole.measure(env) });
        }
      }
    }
  }
  if (!found.length) notes.tell("**אין ישר כזה.**");
  const answer = found.map((x) => `${letter}=${x.value.tex}`).join("\\ \\lor\\ ") || "אין ישר כזה";
  if (found.length) notes.aside("התשובה", answer);
  const d = found.length ? draw(found[0].env, g, null) : null;
  if (d) {
    const k = found[0].env[letter];
    const text = L.vertical ? `x=${Number(k.toFixed(6))}` : `y=${toLatex(swap(Object.entries(found[0].env).reduce((x, [l, y]) => substitute(x, l, num(Number(y.toFixed(6)))), L.e), v, "x"))}`;
    d.seed = { ...d.seed, expressions: [...d.seed.expressions, { latex: text, color: "#fa7e19" }] };
  }
  const sketch = found.length ? splitSketch(found[0].env) ?? d?.sketch ?? [] : [];
  return { question, steps: notes.steps, answer, verified, note: rest.length ? "הציור הוא לדוגמה אחת של האותיות האחרות." : undefined, sketch, seed: d?.seed ?? null };

  function splitSketch(env: Env): Skeleton[] | null {
    const s = whole.shape(env);
    if (!s) return null;
    const h = (e: Expr) => (x: number) => evaluate(e, { ...env, [v]: x });
    const [f1, g1, l1] = [h(F.expr), h(g), h(L.e)];
    const k = env[letter];
    const [lo, hi] = [s.ends[0].x, s.ends[s.ends.length - 1].x];
    return drawSplit({ f: f1, g: g1, line: L.vertical ? null : l1, k: L.vertical ? k : null, lo, hi, axis: tex(g) === "0", inner: L.vertical ? null : new Region(F.expr, L.e, v, letters, from, to, () => true, new Notes()).shape(env)?.ends.map((e) => e.x) ?? null });
  }
}
const evaluateArea = (R: Region, env: Env) => R.measure(env);
/** The line goes through the region: it's between the two graphs somewhere. */
function inBetween(R: Region, f: Expr, l: Expr, g: Expr, env: Env, v: string): boolean {
  const s = R.shape(env);
  if (!s) return false;
  const [lo, hi] = [s.ends[0].x, s.ends[s.ends.length - 1].x];
  for (let i = 0; i < 80; i++) {
    const at = (e: Expr) => evaluate(e, { ...env, [v]: lo + ((hi - lo) * (i + 0.5)) / 80 });
    const [a, b, c] = [at(f), at(l), at(g)];
    if ((b - a) * (b - c) < -1e-12) return true;
  }
  return false;
}
function readLine(raw: string, v: string): { vertical: boolean; e: Expr; unknown: string; latex: string } {
  const m = /^\s*([a-z])\s*=(.+)$/.exec(raw.trim());
  const vertical = !!m && m[1] === v;
  const e = typed(m ? m[2] : raw, "הישר");
  const names = namesIn(e).filter((n) => n !== v);
  if (names.length !== 1) throw new NoWay("בישר צריכה להיות אות אחת שמחפשים, למשל x = k, y = k או y = kx");
  if (vertical && namesIn(e).includes(v)) throw new NoWay(`בישר אנכי כותבים ${v} = k`);
  return { vertical, e, unknown: names[0], latex: `${vertical ? v : "y"}=${tex(e)}` };
}
function ratioOf(raw: string): [number, number] {
  const m = raw.trim() ? /^(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)$/.exec(raw.trim()) : ["", "1", "1"];
  if (!m || !Number(m[1]) || !Number(m[2])) throw new NoWay("את היחס כותבים בצורה 1:2");
  return [Number(m[1]), Number(m[2])];
}
/** The interval of the letter in which the case holds, around its example. */
function rangeOf(R: Region, letter: string, c: AreaCase): [number, number] {
  const ok = (x: number) => R.ok({ [letter]: x }) && R.shape({ [letter]: x })?.signature === c.signature;
  const x0 = c.env[letter];
  const edge = (way: 1 | -1) => {
    let good = x0;
    let step = 0.25;
    for (; step < 200; step *= 1.6) { if (!ok(x0 + way * step)) break; good = x0 + way * step; }
    if (step >= 200) return way * Infinity;
    let bad = x0 + way * step;
    for (let i = 0; i < 60; i++) { const m = (good + bad) / 2; if (ok(m)) good = m; else bad = m; }
    const near = Math.round(bad * 1e5) / 1e5;
    return Math.abs(near - bad) < 1e-6 ? near + 0 : bad;
  };
  return [edge(-1), edge(1)];
}
