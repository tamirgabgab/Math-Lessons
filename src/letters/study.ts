import type { GraphSeed } from "../graph/seed";
import { evaluate, neg, num, substitute, toLatex, variable, type Env, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { findRoots, guessLimit } from "../investigate/numeric";
import { COLORS, type Skeleton } from "../probability/shapes";
import { close, Notes, NoWay, tex } from "../steps/common";
import { conditions, satisfied, type Condition } from "../steps/equation";
import { asNumber, nothing, plus, stretch, termsOfRing, type Ring } from "../steps/ring";
import { sortRoots, writeSet, type Root } from "../steps/sets";
import { pointTex } from "../study/base";
import { drawSketch, windowOf, type Sketch } from "../study/sketch";
import { middle, spansOf, spanTex, study, table, type Section, type Span } from "../study/study";
import { describe, niceSamples, readConditions, samplesOf, signFactors, solveLetter, uniqueRings, writeRegion, writeSign } from "./cases";
import { plainText } from "./plain";
import { exists, solveFor, type Zero } from "./solve";
import { waveCases } from "./wave";
import { byPower, LETTERS, ONE, slotRing, slotsOf, World, type Frac } from "./world";

/** The investigation of a function with letters: a list of cases, each with a solution of its own. */
export interface LetterCase {
  id: string;
  /** LaTeX of the condition. Empty when there is only one case. */
  latex: string;
  /** An equality between the letters, which changes the function itself. */
  special: boolean;
  /** Equalities that behave the same as this case. */
  also: string[];
  solve: () => LetterSolution;
}
export interface LetterSolution { sections: Section[]; sketch: Skeleton[]; seed: GraphSeed; example: string; question: string }
export interface LetterStudy { letters: string[]; given: string; cases: LetterCase[]; note?: string }

export const MOST = 14;
interface Spot { root: Root; value: Frac }

export function studyLetters(latex: string, assumptions: string, second = true): LetterStudy {
  const { expr, v, name, parameters, trig } = readFunction(latex);
  const assumed = readConditions(assumptions);
  const stranger = assumed.flatMap((c) => c.letters).find((l) => !parameters.includes(l));
  if (stranger) throw new NoWay(`בתנאי מופיעה האות ${stranger}, שלא נמצאת בפונקציה`);
  const holds = (env: Env) => assumed.every((c) => c.holds(env));
  const letters = [...parameters].sort();
  const { cases, note } = trig ? waveCases({ f: expr, v, name, letters }, holds, second) : new Model(expr, v, name, letters, holds, second).cases();
  const known = assumed.map((c) => c.latex).join(",\\ ");
  const many = letters.length > 1;
  const given = `נתונה הפונקציה $\\displaystyle ${name === "y" ? "y" : `${name}(${v})`}=${tex(expr)}$${known ? `, כאשר $${known}$` : ""}. ${many ? `$${letters.join(", ")}$ הם פרמטרים` : `$${letters[0]}$ הוא פרמטר`}.`;
  return { letters, given, cases, ...(note ? { note } : {}) };
}

/** What the simulation of the parameters needs: the function at given values of the letters, and to which case they belong. */
export interface Behaviour {
  letters: string[];
  v: string;
  head: string;
  formula: string;
  /** null: there is no such function, or it is constant. */
  signature: (env: Env) => string | null;
  value: (env: Env) => (x: number) => number;
  defined: (env: Env) => (x: number) => boolean;
  points: (env: Env) => { cuts: number[]; zeros: number[]; extremes: { x: number; y: number; max: boolean }[] };
}
export function behaviour(latex: string): Behaviour {
  const { expr, v, name, parameters, trig } = readFunction(latex);
  if (!parameters.length) throw new NoWay("צריך לכתוב פונקציה עם אות נוספת, למשל $a$");
  if (trig) throw new NoWay("ההדמיה הזאת לא עובדת עם פונקציה טריגונומטרית");
  const letters = [...parameters].sort();
  const model = new Model(expr, v, name, letters, () => true, false);
  return { letters, v, head: model.head, formula: tex(expr), ...model.numeric() };
}

class Model {
  W: World;
  F: Frac;
  D1: Frac;
  D2: Frac;
  head: string;
  private conds: Condition[];
  private cuts: Zero[] = [];
  private zeros: Zero[] | null = null;
  private crit: Zero[] = [];
  private bends: Zero[] | null = null;
  private slope: Expr;
  private bend: Expr;
  private samples: Env[];
  private parity: "even" | "odd" | null;

  constructor(private f: Expr, private v: string, private name: string, private letters: string[], private holds: (env: Env) => boolean, private second: boolean) {
    this.head = name === "y" ? "y" : `${name}(${v})`;
    const W = (this.W = new World(v, letters));
    const all = conditions(f);
    const inX = (e: Expr): boolean => (e.t === "var" ? e.name === v : e.t === "neg" ? inX(e.a) : e.t === "bin" ? inX(e.a) || inX(e.b) : e.t === "call" && e.args.some(inX));
    this.conds = all.filter((c) => inX(c.e));
    const about = all.filter((c) => !inX(c.e));
    this.samples = W.samples = samplesOf(letters, (env) => holds(env) && about.every((c) => satisfied(c, evaluate(c.e, env))));
    if (!this.samples.length) throw new NoWay("אין ערכים של הפרמטרים שמקיימים את התנאים");
    this.F = W.read(f);
    if (!W.usesF(this.F, 0)) throw new NoWay(`אחרי הצמצום לא נשאר $${v}$: זו פונקציה קבועה, $${this.head}=${W.tex(this.F)}$`);
    this.D1 = W.derive(this.F);
    this.D2 = W.derive(this.D1);
    this.slope = W.write(this.D1);
    this.bend = W.write(this.D2);
    for (const c of this.conds) {
      const e = W.read(c.e);
      for (const r of [e.n, e.d]) if (W.uses(r, 0)) this.join(this.cuts, solveFor(W, r, 0, new Notes()));
    }
    const quiet = (r: Ring): Zero[] | null => { try { return W.uses(r, 0) ? solveFor(W, r, 0, new Notes()) : []; } catch (e) { if (e instanceof NoWay) return null; throw e; } };
    const crit = quiet(this.D1.n);
    if (!crit) throw new NoWay(`המשוואה $f'(${v})=0$ לא נפתרת באותיות: $${W.tex({ n: this.D1.n, d: ONE })}=0$. אפשר להציב מספר באחת האותיות`);
    this.crit = crit;
    this.zeros = quiet(this.F.n);
    this.bends = second ? quiet(this.D2.n) : null;
    const mirrored = W.put(this.F, 0, W.times(W.x, -1));
    this.parity = W.equal(mirrored, this.F) ? "even" : W.equal(mirrored, W.times(this.F, -1)) ? "odd" : null;
  }
  private join(to: Zero[], more: readonly Zero[]) { for (const z of more) if (!to.some((q) => this.W.equal(q.value, z.value))) to.push(z); }

  private value = (env: Env) => (x: number) => evaluate(this.f, { ...env, [this.v]: x });
  private defined = (env: Env) => (x: number) => this.conds.every((c) => satisfied(c, evaluate(c.e, { ...env, [this.v]: x }))) && Number.isFinite(this.value(env)(x));
  /** In the domain, also where the value is too large for the computer: e^{3000}. */
  private allowed = (env: Env) => (x: number) => this.conds.every((c) => satisfied(c, evaluate(c.e, { ...env, [this.v]: x })));
  private there = (list: readonly Zero[], env: Env, e: Expr | null): { z: Zero; i: number; x: number }[] => {
    const defined = this.defined(env);
    return list.map((z, i) => ({ z, i, x: exists(this.W, z, env) ? this.W.at(z.value, env) : NaN })).filter(({ x }) => {
      if (!Number.isFinite(x)) return false;
      if (!e) return true;
      if (!defined(x)) return false;
      // a root that came from squaring may not fit
      const y = evaluate(e, { ...env, [this.v]: x });
      const around = Math.max(...[-1e-3, 1e-3].map((h) => Math.abs(evaluate(e, { ...env, [this.v]: x + h * (1 + Math.abs(x)) }))).filter(Number.isFinite), 0);
      return Number.isFinite(y) && Math.abs(y) <= 1e-6 * (around + 1e-9);
    });
  };
  /** Which way the function goes beside a cut, or far away. */
  private toward = (env: Env, x: number, side: 1 | -1): string => {
    const l = Number.isFinite(x) ? null : this.far(side, env);
    if (l) return l.value ? "n" : l.sign > 0 ? "+" : "-";
    const n = guessLimit(this.value(env), x, side);
    return n === null ? "?" : n === Infinity ? "+" : n === -Infinity ? "-" : "n";
  };

  /** Everything that the solution says, as one string: two values with the same string belong to one case. */
  private signature(env: Env): string {
    const defined = this.defined(env);
    const line = (list: { i: string; x: number }[], e: Expr) => {
      const all = [...list].sort((a, b) => a.x - b.x);
      const out: string[] = [];
      const spans = all.length ? [[-Infinity, all[0].x], ...all.slice(1).map((p, k) => [all[k].x, p.x]), [all[all.length - 1].x, Infinity]] : [[-Infinity, Infinity]];
      spans.forEach(([lo, hi], k) => {
        const m = Number.isFinite(lo) && Number.isFinite(hi) ? (lo + hi) / 2 : Number.isFinite(lo) ? lo + 1.37 : Number.isFinite(hi) ? hi - 1.37 : 0.137;
        const y = evaluate(e, { ...env, [this.v]: m });
        out.push(!defined(m) ? "x" : y > 0 ? "+" : y < 0 ? "-" : "0");
        if (k < all.length) out.push(k && Math.abs(all[k].x - all[k - 1].x) < 1e-6 * (1 + Math.abs(all[k].x)) ? "=" : "", all[k].i);
      });
      return out.join("");
    };
    const cuts = this.there(this.cuts, env, null).map(({ i, x }) => ({ i: `c${i}`, x }));
    const crit = this.there(this.crit, env, this.slope).map(({ i, x }) => ({ i: `k${i}`, x }));
    const parts = [line([...cuts, ...crit], this.slope)];
    for (const c of cuts) for (const s of [-1, 1] as const) if (defined(c.x + s * 1e-5 * (1 + Math.abs(c.x)))) parts.push(`${c.i}${this.toward(env, c.x, s)}`);
    for (const s of [-1, 1] as const) if ([30, 300, 3000].every((x) => this.allowed(env)(s * x))) parts.push(`${s}${this.toward(env, s * Infinity, s)}`);
    parts.push(defined(0) ? "y" : "");
    if (this.zeros) {
      // two zeros at one place are a case of their own
      const zs = this.there(this.zeros, env, this.f);
      parts.push(zs.map((z, k) => `${zs.slice(0, k).some((q) => Math.abs(q.x - z.x) < 1e-6 * (1 + Math.abs(z.x))) ? "=" : ""}${z.i}`).join(","));
    }
    if (this.bends) parts.push(line([...cuts, ...this.there(this.bends, env, this.bend).map(({ i, x }) => ({ i: `b${i}`, x }))], this.bend));
    return parts.join("|");
  }

  /** The same functions, for a drawing and not for a solution. */
  numeric(): Pick<Behaviour, "signature" | "value" | "defined" | "points"> {
    const flat = (env: Env) => { const f = this.value(env); const ys = [-2.3, 0.7, 1.9, 4.1].map(f).filter(Number.isFinite); return ys.length > 1 && ys.every((y) => close(y, ys[0])); };
    return {
      signature: (env) => (flat(env) ? null : this.safe(env)),
      value: this.value,
      defined: this.defined,
      points: (env) => {
        const f = this.value(env);
        const e = 1e-4;
        const cuts = this.there(this.cuts, env, null).map((p) => p.x);
        const crit = this.there(this.crit, env, this.slope).map((p) => p.x);
        const rises = (x: number) => Math.sign(evaluate(this.slope, { ...env, [this.v]: x }));
        return {
          cuts,
          zeros: this.zeros ? this.there(this.zeros, env, this.f).map((p) => p.x) : [],
          extremes: crit.flatMap((x) => { const [l, r] = [rises(x - e), rises(x + e)]; return l * r < 0 && !cuts.some((c) => Math.abs(c - x) < e) ? [{ x, y: f(x), max: l > 0 }] : []; }),
        };
      },
    };
  }

  /** The expressions in the letters whose sign can matter. */
  private tests(): Ring[] {
    const { W } = this;
    const all: Ring[] = this.letters.map((l) => slotRing(W.slot(l)));
    const from = (r: Ring) => all.push(...signFactors(W, r));
    const tryPut = (r: Ring, x: Frac) => { try { from(W.put({ n: r, d: ONE }, 0, x).n); } catch { /* not a test */ } };
    const roots = [...this.cuts, ...this.crit, ...(this.zeros ?? []), ...(this.bends ?? [])];
    const polys = [this.F.n, this.F.d, this.D1.n, this.D2.n, ...this.conds.map((c) => W.read(c.e).n)];
    for (const p of polys) if (slotsOf(p).every((s) => s === 0 || !W.depends(s, 0))) byPower(p, 0).forEach(from);
    for (const z of roots) {
      from(z.value.n);
      from(z.value.d);
      z.needs.forEach(from);
      for (const s of slotsOf(z.value.n)) { const inner = W.atomAt(s)?.inner; if (inner) { from(inner.n); from(inner.d); if (W.atomAt(s)!.kind === "ln") from(W.sub(inner, W.one).n); } }
      if (!slotsOf(z.value.n).some((s) => s > LETTERS)) polys.forEach((p) => tryPut(p, z.value));
    }
    for (let i = 0; i < roots.length; i++) for (let j = 0; j < i; j++) {
      const [a, b] = [roots[i].value, roots[j].value];
      from(W.sub(a, b).n);
      try { from(W.sub(W.mul(a, a), W.mul(b, b)).n); } catch { /* the sign of the difference is enough */ }
    }
    return uniqueRings(all).slice(0, 40);
  }

  cases(prefix = "", deep = true): { cases: LetterCase[]; note?: string } {
    const { W } = this;
    const groups = new Map<string, Env[]>();
    const signs = new Map<Env, string>();
    for (const env of this.samples) {
      const s = this.signature(env);
      signs.set(env, s);
      groups.get(s)?.push(env) ?? groups.set(s, [env]);
    }
    const tests = this.tests().filter((t) => this.samples.some((env) => W.valueOf(t, env) > 0) && this.samples.some((env) => W.valueOf(t, env) < 0));
    const list = [...groups].sort((a, b) => cost(this.nice(a[1], a[0])) - cost(this.nice(b[1], b[0])));
    if (list.length > MOST) throw new NoWay(`יש כאן ${list.length} מקרים שונים לפי הפרמטרים, וזה יותר מדי לתשובה אחת. צריך להוסיף תנאי, למשל $${this.letters.map((l) => `${l}>0`).join(",\\ ")}$`);
    const cases: (LetterCase & { signature: string })[] = list.map(([signature, inside]) => {
      const region = describe(W, tests, inside, this.samples.filter((s) => signs.get(s) !== signature));
      const example = this.nice(inside, signature);
      const own = region ? writeRegion(W, region) : `\\text{למשל}\\ ${writeEnv(example)}`;
      const latex = [prefix, own].filter(Boolean).join(",\\ ");
      return { id: `${prefix}|${signature}`, signature, latex, special: false, also: [], solve: () => this.solve(inside, example, latex) };
    });
    if (!deep) return { cases };

    // ---------- equalities: a = 0, a = b, b² = 3ac ----------
    const extra: LetterCase[] = [];
    let left = false;
    const seen = new Set<string>();
    for (const t of tests) for (const { slot, value } of solveLetter(W, t)) {
      const letter = this.letters[slot - 1];
      const on = this.samples.map((env) => ({ ...env, [letter]: W.at(value, env) })).filter((env) => Number.isFinite(env[letter]) && this.holds(env)).slice(0, 60);
      const beside = (env: Env, s: 1 | -1) => { const e = { ...env, [letter]: env[letter] + s * 1e-3 * (1 + Math.abs(env[letter])) }; return this.holds(e) ? this.safe(e) : null; };
      let special = false;
      for (const env of on) {
        const [own, a, b] = [this.safe(env), beside(env, 1), beside(env, -1)];
        if (own === null || (own === a && own === b)) continue;
        const like = own === a || own === b ? cases.find((c) => c.signature === own) : undefined;
        if (like && slotsOf(t).some((s) => s > LETTERS)) break;
        if (like) { const e = writeSign(W, t, 0); if (!like.also.includes(e)) like.also.push(e); } else { special = true; break; }
      }
      if (!special) continue;
      const label = `${letter}=${W.tex(value)}`;
      let g: Expr;
      try { g = W.write(W.put(this.F, slot, value)); } catch (e) { if (e instanceof NoWay) continue; throw e; }
      const key = tex(g);
      if (seen.has(key)) continue;
      seen.add(key);
      if (cases.length + extra.length >= MOST) { left = true; break; }
      const rest = this.letters.filter((l) => l !== letter);
      const by = W.write(value);
      const more = this.special(g, rest, (env) => this.holds({ ...env, [letter]: evaluate(by, env) }), label);
      extra.push(...more);
    }
    const all = [...cases, ...extra.slice(0, Math.max(0, MOST - cases.length))];
    if (all.length === 1) all[0].latex = all[0].special ? all[0].latex : "";
    const notes = [
      ...(extra.length > 1 && this.letters.length > 1 ? ["שני שוויונות שמתקיימים יחד לא נבדקו. כדי לחקור אותם מציבים אותם בפונקציה."] : []),
      ...(left || extra.length > all.length - cases.length ? ["יש עוד מקרי שוויון שלא מוצגים כאן."] : []),
    ];
    return { cases: all, ...(notes.length ? { note: notes.join(" ") } : {}) };
  }
  private safe(env: Env) { try { return this.signature(env); } catch { return null; } }

  /** The function after an equality between the letters. */
  private special(g: Expr, letters: string[], holds: (env: Env) => boolean, label: string): LetterCase[] {
    const plain = (solve: () => LetterSolution): LetterCase[] => [{ id: label, latex: label, special: true, also: [], solve }];
    const { v, name } = this;
    if (!namesOf(g).includes(v)) return plain(() => { throw new NoWay(`כאשר $${label}$ הפונקציה קבועה: $${this.head}=${tex(g)}$. אין מה לחקור.`); });
    const used = letters.filter((l) => namesOf(g).includes(l));
    if (!used.length) return plain(() => {
      const s = study(`${name === "y" ? "y" : `${name}(${v})`}=${toLatex(g)}`, null, this.second);
      const first: Section = { ...s.sections[0], steps: [{ why: `מציבים $${label}$`, latex: `${this.head}=${tex(g)}` }, ...s.sections[0].steps] };
      return { sections: [first, ...s.sections.slice(1).filter((x) => x.id !== "count")], sketch: s.sketch, seed: s.seed, example: "", question: s.question };
    });
    try {
      const m = new Model(g, v, name, used, (env) => holds({ ...Object.fromEntries(letters.map((l) => [l, 1.234])), ...env }), this.second);
      return m.cases(label, false).cases.map((c) => ({ ...c, special: true, solve: () => { const s = c.solve(); return { ...s, sections: [{ ...s.sections[0], steps: [{ why: `מציבים $${label}$`, latex: `${this.head}=${tex(g)}` }, ...s.sections[0].steps] }, ...s.sections.slice(1)] }; } }));
    } catch (e) {
      if (!(e instanceof NoWay)) throw e;
      return plain(() => { throw e; });
    }
  }

  /** Small whole values that belong to the case. */
  private nice(inside: readonly Env[], signature: string): Env {
    return niceSamples(this.letters).find((env) => this.holds(env) && this.safe(env) === signature) ?? inside[Math.floor(inside.length / 2)];
  }

  // ---------- the solution of one case ----------

  private solve(inside: Env[], env: Env, label: string): LetterSolution {
    const { W, v, head, name } = this;
    W.samples = inside;
    const y = name === "y";
    const prime = (n: number) => (y ? `y${"'".repeat(n)}` : `${name}${"'".repeat(n)}(${v})`);
    const defined = this.defined(env);
    const value = this.value(env);
    const spot = (f: Frac): Spot => ({ value: f, root: { expr: W.write(f), value: W.at(f, env) } });
    const zero = spot(W.zero);
    const fun = { v, range: null, defined };
    const sections: Section[] = [];
    const add = (id: Section["id"], title: string, question: string, notes: Notes, verified = true) => sections.push({ id, title, question, steps: notes.steps, verified });
    const spots = (list: readonly Zero[], e: Expr | null) => this.there(list, env, e).map(({ z }) => spot(z.value)).sort((a, b) => a.root.value - b.root.value);
    const cuts = spots(this.cuts, null);
    const has = (list: readonly Spot[], r: Root) => list.some((s) => close(s.root.value, r.value));
    /** Numbers find the same solutions, for three examples of the case. */
    const complete = (list: readonly Zero[], e: Expr) => [env, inside[0], inside[Math.floor(inside.length / 2)]].every((s) => {
      const known = this.there(list, s, e).map((t) => t.x);
      const f = (x: number) => (this.defined(s)(x) ? evaluate(e, { ...s, [v]: x }) : NaN);
      const h = 1e-6;
      const xs = Array.from({ length: 1600 }, (_, i) => Math.sinh(-5 + (10 * (i + 0.37)) / 1600));
      return findRoots(f, (x) => (f(x + h) - f(x - h)) / (2 * h), xs).every((x) => known.some((k) => Math.abs(k - x) < 1e-3 * (1 + Math.abs(x))));
    });
    const missing = (notes: Notes, list: readonly Zero[], good: readonly Spot[]) => {
      for (const z of list) {
        const x = W.at(z.value, env);
        if (has(good, { expr: num(0), value: x }) && exists(W, z, env)) continue;
        const why = !exists(W, z, env) || !Number.isFinite(x) ? "לא קיים במקרה הזה, כי הביטוי שמתחת לשורש או בתוך ה-$\\ln$ שלילי" : !defined(x) ? "לא בתחום ההגדרה, ולכן נפסל" : "לא מקיים את המשוואה המקורית, ולכן נפסל";
        notes.aside(why, `${v}=${W.tex(z.value)}\\ \\times`);
      }
    };
    const image = (p: Spot): Spot => spot(W.clean(W.put(this.F, 0, p.value)));

    // the domain
    {
      const notes = new Notes();
      if (label) notes.aside("המקרה", label);
      if (!this.conds.length) notes.tell(`אין כאן מכנה, שורש או לוגריתם עם $${v}$, ולכן הפונקציה מוגדרת **לכל $${v}$**.`);
      else {
        notes.aside("התנאים", this.conds.map((c) => `${tex(c.e)}${c.rel}0`).join(",\\quad "));
        for (const c of this.conds) { const e = W.read(c.e); if (W.uses(e.n, 0) && !(e.n.size === 1)) solveFor(W, e.n, 0, notes); }
        notes.aside("תחום ההגדרה", writeSet(sortRoots(cuts.map((c) => c.root)), (x) => this.conds.every((c) => satisfied(c, evaluate(c.e, { ...env, [v]: x }))), v));
      }
      add("domain", "תחום הגדרה", "מצא את תחום ההגדרה של הפונקציה", notes);
    }
    if (this.parity) {
      const notes = new Notes();
      const even = this.parity === "even";
      notes.say(`מציבים $-${v}$ במקום $${v}$`, `${y ? `y(-${v})` : `${name}(-${v})`}=${tex(substitute(this.f, v, neg(variable(v)))).replace(/\+-/g, "-")}=${even ? "" : "-"}${head}`);
      notes.tell(even ? "הפונקציה **זוגית**: הגרף סימטרי ביחס לציר $y$." : "הפונקציה **אי־זוגית**: הגרף סימטרי ביחס לראשית.");
      add("symmetry", "סימטריה", "בדוק אם הפונקציה זוגית או אי־זוגית", notes);
    }

    // the axes
    let crossings: Spot[] = [];
    {
      const notes = new Notes();
      if (defined(0)) {
        const y0 = image(zero);
        notes.aside(`חיתוך עם ציר $y$: מציבים $${v}=0$`, `${y ? "y(0)" : `${name}(0)`}=${tex(y0.root.expr)}\\ \\Rightarrow\\ ${pointTex(zero.root, y0.root)}`);
      } else notes.tell(`הפונקציה לא מוגדרת ב-$${v}=0$, ולכן אין חיתוך עם ציר $y$.`);
      notes.say("חיתוך עם ציר $x$: משווים את הפונקציה לאפס", `${tex(this.f)}=0`);
      let ok = true;
      if (!this.zeros) {
        notes.tell(`המשוואה הזו לא נפתרת באותיות בדרך אלגברית. לכן לא מוצאים כאן את החיתוך עם ציר $x$.`);
      } else {
        const all = solveFor(W, this.F.n, 0, notes);
        crossings = spots(this.zeros, this.f);
        missing(notes, all, crossings);
        if (crossings.length) notes.aside("הנקודות", crossings.map((r) => pointTex(r.root, zero.root)).join(",\\quad "));
        else notes.tell("במקרה הזה אין חיתוך עם ציר $x$.");
        ok = complete(this.zeros, this.f);
      }
      add("intercepts", "חיתוך עם הצירים", "מצא את נקודות החיתוך של הגרף עם הצירים", notes, ok);
    }

    // asymptotes
    const verticals: Spot[] = [];
    const levels: Spot[] = [];
    const holes: { x: Spot; y: Spot }[] = [];
    {
      const notes = new Notes();
      let ok = true;
      const polynomial = asNumber(this.F.d) !== null || !W.uses(this.F.d, 0) ? slotsOf(this.F.n).every((s) => s === 0 || !W.depends(s, 0)) : false;
      if (polynomial) notes.tell("זה פולינום: הוא מוגדר לכל מספר ושואף לאינסוף בשני הצדדים, ולכן **אין אסימפטוטות**.");
      for (const c of cuts) {
        const x = c.root.value;
        if (defined(x)) continue;
        const sides = ([-1, 1] as const).filter((s) => defined(x + s * 1e-5 * (1 + Math.abs(x))));
        const found = sides.map((s) => guessLimit(value, x, s));
        if (found.some((n) => n === null)) { ok = false; notes.tell(`ההתנהגות ליד $${v}=${tex(c.root.expr)}$ לא הוכרעה, צריך לבדוק ידנית.`); continue; }
        const lim = (n: string, s: 1 | -1) => `\\lim_{${v}\\to ${/^-?[a-z0-9]$/.test(tex(c.root.expr)) && !tex(c.root.expr).startsWith('-') ? tex(c.root.expr) : `\\left(${tex(c.root.expr)}\\right)`}^{${s > 0 ? "+" : "-"}}}${head}=${n}`;
        if (found.some((n) => !Number.isFinite(n))) {
          notes.aside(`בודקים מה קורה ליד $${v}=${tex(c.root.expr)}$`, found.map((n, i) => lim(n! > 0 ? "\\infty " : "-\\infty ", sides[i])).join(",\\qquad "));
          notes.aside("אסימפטוטה אנכית", `${v}=${tex(c.root.expr)}`);
          verticals.push(c);
        } else {
          try {
            const h = image(c);
            holes.push({ x: c, y: h });
            ok &&= found.every((n) => close(Number(n!.toFixed(4)), Number(h.root.value.toFixed(4))));
            notes.tell(`ב-$${v}=${tex(c.root.expr)}$ הגבול הוא מספר, ולכן **אין אסימפטוטה**. יש חור בנקודה $${pointTex(c.root, h.root)}$.`);
          } catch {
            if (found.every((n) => Math.abs(n!) < 1e-4)) { notes.tell(`כאשר $${v}\\to ${tex(c.root.expr)}$ הפונקציה שואפת ל-$0$, ולכן **אין שם אסימפטוטה**. החזקה חזקה יותר מהלוגריתם.`); holes.push({ x: c, y: zero }); continue; }
            ok = false; notes.tell(`ההתנהגות ליד $${v}=${tex(c.root.expr)}$ לא הוכרעה, צריך לבדוק ידנית.`); }
        }
      }
      if (!polynomial) {
        const far = ([1, -1] as const).filter((s) => [30, 300, 3000].every((x) => this.allowed(env)(s * x)));
        for (const s of far) {
          const l = this.far(s, env);
          const far = value(s * 1e6);
          // the number at x = 10⁶ agrees with the limit that was found from the letters
          const near = l?.value && Math.abs(W.at(l.value, env) - far) < 1e-2 * (1 + Math.abs(far));
          // e^{2x} − 2e^x is ∞ − ∞ for the computer when x is large, so the growth is checked where there are still numbers
          const seen = [5, 10, 20, 40, 80, 160, 320].map((x) => value(s * x)).filter(Number.isFinite).slice(-3);
          const grows = !!l && !l.value && !!l.sign && seen.length === 3 && seen.every((y, i) => y * l.sign > (i ? 2 * seen[i - 1] * l.sign : 0)) && Math.abs(seen[2]) > 1e6;
          const n = near ? W.at(l!.value!, env) : grows ? l!.sign * Infinity : guessLimit(value, s * Infinity, s);
          const to = `\\lim_{${v}\\to ${s > 0 ? "" : "-"}\\infty}${head}=`;
          if (n === null) { ok = false; notes.tell("הגבול באינסוף לא הוכרע, צריך לבדוק ידנית."); continue; }
          if (!Number.isFinite(n)) { notes.aside(`כאשר $${v}\\to ${s > 0 ? "" : "-"}\\infty$`, `${to}${n > 0 ? "\\infty " : "-\\infty "}`); continue; }
          if (!l?.value || Math.abs(W.at(l.value, env) - n) > 1e-3 * (1 + Math.abs(n))) { ok = false; notes.aside("הגבול נמצא רק במספרים", `${to}${Number(n.toFixed(3))}`); continue; }
          notes.aside(l.why, `${to}${W.tex(l.value)}`);
          const L = spot(l.value);
          if (!has(levels, L.root)) levels.push(L);
        }
        if (levels.length) notes.aside("אסימפטוטה אופקית", levels.map((l) => `y=${tex(l.root.expr)}`).join(",\\quad "));
        else if (far.length) notes.tell("הפונקציה לא שואפת למספר, ולכן **אין אסימפטוטה אופקית**.");
      }
      if (!notes.steps.length) notes.tell("אין נקודה שהפונקציה שואפת בה לאינסוף, והתחום לא ממשיך לאינסוף. לכן **אין אסימפטוטות**.");
      add("asymptotes", "אסימפטוטות", "מצא את האסימפטוטות של הפונקציה המקבילות לצירים", notes, ok);
    }

    // the derivative
    {
      const notes = new Notes();
      notes.say(this.letters.length > 1 ? `$${this.letters.join(", ")}$ הם מספרים קבועים, ולכן גוזרים לפי $${v}$ בלבד` : `$${this.letters[0]}$ הוא מספר קבוע, ולכן גוזרים לפי $${v}$ בלבד`, `${head}=${tex(this.f)}`);
      derivativeSteps(W, this.f, prime(1), notes);
      notes.say("מפשטים", `${prime(1)}=${tex(this.slope)}`);
      const ok = [env, ...inside.slice(0, 3)].every((s) => [-2.3, -0.7, 0.4, 1.9, 3.3].every((x) => {
        const f = this.value(s);
        const h = 1e-5;
        if (![x - h, x + h].every((t) => this.defined(s)(t))) return true;
        const d = (f(x + h) - f(x - h)) / (2 * h);
        return Math.abs(d - evaluate(this.slope, { ...s, [v]: x })) < 1e-3 * (1 + Math.abs(d));
      }));
      add("derivative", "הנגזרת", "גזור את הפונקציה", notes, ok);
    }

    // extrema
    const crit = spots(this.crit, this.slope);
    const points = sortRoots([...cuts, ...crit].map((s) => s.root));
    const spans = spansOf(fun, points);
    const at = (e: Expr) => (x: number) => evaluate(e, { ...env, [v]: x });
    const sign = (e: Expr, s: Span) => (!defined(middle(s)) ? 0 : Math.sign(at(e)(middle(s))));
    const turning: { p: Spot; y: Spot; kind: "max" | "min"; edge: boolean }[] = [];
    {
      const notes = new Notes();
      notes.say("משווים את הנגזרת לאפס", `${tex(this.slope)}=0`);
      if (!W.uses(this.D1.n, 0)) notes.tell(`המונה לא תלוי ב-$${v}$ ולא מתאפס במקרה הזה, ולכן הנגזרת **לא מתאפסת**.`);
      else missing(notes, solveFor(W, this.D1.n, 0, notes), crit);
      const all = [...cuts, ...crit];
      for (const r of points) {
        const p = all.find((s) => s.root === r)!;
        if (!defined(r.value)) continue;
        const [l, n] = [sign(this.slope, spans.find((s) => s.hi === r)!), sign(this.slope, spans.find((s) => s.lo === r)!)];
        const edge = !l || !n;
        const kind = edge ? (l ? (l > 0 ? "max" : "min") : n ? (n > 0 ? "min" : "max") : null) : l > 0 && n < 0 ? "max" : l < 0 && n > 0 ? "min" : null;
        if (kind) turning.push({ p, y: image(p), kind, edge });
        else if (has(crit, r)) notes.tell(`ב-$${v}=${tex(r.expr)}$ הנגזרת מתאפסת אבל לא מחליפה סימן, ולכן זו **לא נקודת קיצון**.`);
      }
      const mark = (s: Span, up: string, down: string) => (!defined(middle(s)) ? "\\times" : sign(this.slope, s) > 0 ? up : sign(this.slope, s) < 0 ? down : "0");
      const kindAt = (r: Root) => turning.find((t) => t.p.root === r)?.kind;
      if (points.length) notes.aside(`טבלה${label ? ` במקרה $${label}$` : ""}`, table(fun, points, [
        { head: prime(1), at: (p) => (!defined(p.value) ? "\\times" : has(crit, p) ? "0" : " "), on: (s) => mark(s, "+", "-") },
        { head, at: (p) => (!defined(p.value) ? "\\times" : kindAt(p) ? `\\${kindAt(p)}` : " "), on: (s) => mark(s, "\\nearrow", "\\searrow") },
      ]));
      for (const t of turning) notes.aside("מציבים בפונקציה כדי למצוא את $y$", `${y ? "y" : name}\\left(${tex(t.p.root.expr)}\\right)=${tex(t.y.root.expr)}`);
      notes.tell(turning.length ? `**נקודות הקיצון:** ${turning.map((t) => `$${pointTex(t.p.root, t.y.root)}$ ${t.kind === "max" ? "מקסימום" : "מינימום"}${t.edge ? " בקצה" : ""}`).join(", ")}.` : "**אין נקודות קיצון.**");
      const right = turning.every((t) => { const f = this.value(env)(t.p.root.value); return Math.abs(f - t.y.root.value) < 1e-6 * (1 + Math.abs(f)); });
      add("extrema", "נקודות קיצון", "מצא את נקודות הקיצון של הפונקציה וקבע את סוגן", notes, right && complete(this.crit, this.slope));
    }
    const joined = (e: Expr, ps: readonly Root[], want: number): string => {
      const out: Span[] = [];
      for (const s of spansOf(fun, ps)) {
        if (sign(e, s) !== want) continue;
        const last = out[out.length - 1];
        if (last?.hi && s.lo === last.hi && defined(s.lo.value)) last.hi = s.hi;
        else out.push({ ...s });
      }
      return out.length ? out.map((s) => spanTex(s, v)).join("\\ \\lor\\ ") : "\\varnothing";
    };
    {
      const notes = new Notes();
      notes.aside(`הפונקציה עולה כאשר $${prime(1)}>0$`, `\\nearrow:\\quad ${joined(this.slope, points, 1)}`);
      notes.aside(`הפונקציה יורדת כאשר $${prime(1)}<0$`, `\\searrow:\\quad ${joined(this.slope, points, -1)}`);
      add("monotonic", "תחומי עלייה וירידה", "מצא את תחומי העלייה והירידה של הפונקציה", notes);
    }

    // the second derivative
    const bends: { x: Spot; y: Spot }[] = [];
    if (this.second) {
      const notes = new Notes();
      notes.say("הנגזרת השנייה", `${prime(2)}=${tex(this.bend)}`);
      let ok = true;
      if (!this.bends) {
        notes.tell("המשוואה $f''=0$ לא נפתרת באותיות בדרך אלגברית.".replace("f''", y ? "y''" : `${name}''`));
      } else {
        let all: Zero[] = [];
        if (nothing(this.D2.n)) notes.tell("הנגזרת השנייה היא אפס: הגרף ישר, ואין לו קעירות.");
        else {
          notes.say("משווים לאפס", `${tex(this.bend)}=0`);
          if (!W.uses(this.D2.n, 0)) notes.tell("המונה לא מתאפס, ולכן אין נקודה חשודה.");
          else all = solveFor(W, this.D2.n, 0, notes);
        }
        const found = spots(this.bends, this.bend);
        missing(notes, all, found);
        const ps = sortRoots([...cuts, ...found].map((s) => s.root));
        const parts = spansOf(fun, ps);
        const mark = (s: Span, up: string, down: string) => (!defined(middle(s)) ? "\\times" : sign(this.bend, s) > 0 ? up : sign(this.bend, s) < 0 ? down : "0");
        if (ps.length) notes.aside("טבלה", table(fun, ps, [
          { head: prime(2), at: (p) => (!defined(p.value) ? "\\times" : has(found, p) ? "0" : " "), on: (s) => mark(s, "+", "-") },
          { head, at: (p) => (defined(p.value) ? " " : "\\times"), on: (s) => mark(s, "\\cup", "\\cap") },
        ]));
        for (const r of ps) {
          if (!defined(r.value)) continue;
          const [l, n] = [sign(this.bend, parts.find((s) => s.hi === r)!), sign(this.bend, parts.find((s) => s.lo === r)!)];
          if (l * n < 0) { const x = found.find((s) => s.root === r) ?? cuts.find((s) => s.root === r)!; bends.push({ x, y: image(x) }); }
        }
        notes.tell(bends.length ? `הסימן מתחלף, ולכן יש **נקודות פיתול**: ${bends.map((b) => `$${pointTex(b.x.root, b.y.root)}$`).join(", ")}.` : "**אין נקודות פיתול.**");
        notes.aside(`קעורה כלפי מעלה כאשר $${prime(2)}>0$`, `\\cup:\\quad ${joined(this.bend, ps, 1)}`);
        notes.aside(`קעורה כלפי מטה כאשר $${prime(2)}<0$`, `\\cap:\\quad ${joined(this.bend, ps, -1)}`);
        ok = nothing(this.D2.n) || complete(this.bends, this.bend);
      }
      add("second", "פיתול וקעירות", "מצא את נקודות הפיתול ואת תחומי הקעירות של הפונקציה", notes, ok);
    }

    // ---------- the drawing, for an example of the case ----------
    const name_ = (x: Spot, h: Spot) => `(${plainText(x.root.expr)}, ${plainText(h.root.expr)})`;
    const shape: Sketch = {
      bare: true,
      curves: [{ f: (x) => (defined(x) ? value(x) : NaN), color: COLORS.sets[0] }],
      points: [
        ...holes.map((h) => ({ x: h.x.root.value, y: h.y.root.value, open: true })),
        ...crossings.filter((r) => !turning.some((t) => close(t.p.root.value, r.root.value))).map((r) => ({ x: r.root.value, y: 0, label: plainText(r.root.expr), below: true })),
        ...turning.map((t) => ({ x: t.p.root.value, y: t.y.root.value, label: name_(t.p, t.y), below: t.kind === "min", color: COLORS.sets[1] })),
        ...bends.map((b) => ({ x: b.x.root.value, y: b.y.root.value, color: COLORS.sets[2] })),
      ],
      verticals: verticals.map((r) => r.root.value),
      levels: levels.map((r) => r.root.value),
      names: [...verticals.map((r) => ({ x: r.root.value, text: `x = ${plainText(r.root.expr)}` })), ...levels.map((r) => ({ y: r.root.value, text: `y = ${plainText(r.root.expr)}` }))],
    };
    shape.box = windowOf(shape, cuts.map((c) => c.root.value));
    W.samples = this.samples;
    const seed: GraphSeed = {
      expressions: [
        ...this.letters.map((l) => ({ latex: `${l}=${env[l]}`, slider: { min: Math.min(-5, env[l]), max: Math.max(5, env[l]), step: 0.1, caption: `הפרמטר ${l}` } })),
        { latex: `${/^[fgh]$/.test(name) ? `${name}\\left(x\\right)` : "y"}=${inX(this.f, v)}`, color: "#2d70b3" },
        ...verticals.map((r) => ({ latex: `x=${toLatex(r.root.expr)}`, color: "#888888", dashed: true })),
        ...levels.map((r) => ({ latex: `y=${toLatex(r.root.expr)}`, color: "#888888", dashed: true })),
        ...turning.map((t) => ({ latex: `\\left(${toLatex(t.p.root.expr)},${toLatex(t.y.root.expr)}\\right)`, color: "#c74440" })),
        ...bends.map((b) => ({ latex: `\\left(${toLatex(b.x.root.expr)},${toLatex(b.y.root.expr)}\\right)`, color: "#388c46" })),
      ],
      bounds: shape.box,
    };
    return {
      sections,
      sketch: drawSketch(shape),
      seed,
      example: writeEnv(env),
      question: `${sections.filter((s) => s.id !== "symmetry").map((s, i) => `${i + 1}. ${s.question}${this.letters.length && s.id !== "derivative" ? " (הבע באמצעות הפרמטרים במידת הצורך)" : ""}.`).join("\n")}`,
    };
  }

  /** The limit far away, written with the letters. */
  private seen = new Map<number, { value: Frac | null; c: Frac | null; why: string } | null>();
  private far(side: 1 | -1, env: Env): { value: Frac | null; sign: number; why: string } | null {
    // only the size of e^{ax} depends on the example
    const { W } = this;
    const waves = [...slotsOf(this.F.n), ...slotsOf(this.F.d)].some((s) => W.atomAt(s)?.kind === "exp");
    const known = waves ? undefined : this.seen.get(side);
    const x = known !== undefined ? known : this.farAway(side, env);
    if (!waves) this.seen.set(side, x);
    return x && { value: x.value, why: x.why, sign: x.c ? Math.sign(W.at(x.c, env)) : 0 };
  }
  private farAway(side: 1 | -1, env: Env): { value: Frac | null; c: Frac | null; why: string } | null {
    const { W } = this;
    type Size = { g: [number, number, number]; c: Frac };
    const by = (a: Size["g"], b: Size["g"]) => { for (let i = 0; i < 3; i++) if (Math.abs(a[i] - b[i]) > 1e-9) return a[i] - b[i]; return 0; };
    const of = (s: number): Size => {
      if (s === 0) return { g: [0, 1, 0], c: W.num(side) };
      const a = W.atomAt(s);
      if (!a?.inner || !W.usesF(a.inner, 0)) return { g: [0, 0, 0], c: { n: slotRing(s), d: ONE } };
      const w = ratio(a.inner);
      if (a.kind === "exp") {
        if (by(w.g, [0, 0, 0]) <= 0) return { g: [0, 0, 0], c: by(w.g, [0, 0, 0]) ? W.one : W.exp(w.c) };
        return { g: [W.at(w.c, env) * 10 ** (w.g[1] * 3), 0, 0], c: W.one };
      }
      if (a.kind === "sqrt") return { g: [w.g[0] / 2, w.g[1] / 2, w.g[2] / 2], c: W.sqrt(w.c) };
      if (a.kind === "ln") return by(w.g, [0, 0, 0]) ? { g: [0, 0, 1], c: W.num(by(w.g, [0, 0, 0]) > 0 ? 1 : -1) } : { g: [0, 0, 0], c: W.ln(w.c) };
      throw new NoWay("");
    };
    const top = (r: Ring): Size => {
      let best: Size | null = null;
      for (const { powers, c } of termsOfRing(r)) {
        let size: Size = { g: [0, 0, 0], c: W.num(c) };
        powers.forEach((p, s) => { if (p) { const x = of(s); size = { g: size.g.map((g, i) => g + p * x.g[i]) as Size["g"], c: W.mul(size.c, W.pow(x.c, p)) }; } });
        const d = best ? by(size.g, best.g) : 1;
        if (d > 0) best = size;
        else if (d === 0) best = { g: size.g, c: W.add(best!.c, size.c) };
      }
      if (!best || W.isZero(best.c)) throw new NoWay("");
      return best;
    };
    const ratio = (f: Frac): Size => { const [a, b] = [top(f.n), top(f.d)]; return { g: a.g.map((x, i) => x - b.g[i]) as Size["g"], c: W.div(a.c, b.c) }; };
    try {
      const all = ratio(this.F);
      const d = by(all.g, [0, 0, 0]);
      if (d > 0) return { value: null, c: all.c, why: "" };
      const rational = slotsOf(plus(this.F.n, stretch(this.F.d, 1))).every((s) => s === 0 || !W.depends(s, 0));
      if (d < 0) return { value: W.zero, c: null, why: rational ? "חזקת המכנה גדולה מחזקת המונה, ולכן השבר שואף לאפס" : "הגורם שקטן מהר יותר קובע, ולכן הפונקציה שואפת לאפס" };
      return { value: W.clean(all.c), c: null, why: rational ? "אותה חזקה במונה ובמכנה, ולכן הגבול הוא יחס המקדמים" : "נשארים רק הגורמים הגדולים ביותר" };
    } catch {
      return null;
    }
  }
}

/** The rule of the outermost operation, with the derivatives of its parts. */
export function derivativeSteps(W: World, f: Expr, prime: string, notes: Notes) {
  const inX = (e: Expr) => namesOf(e).includes(W.v);
  const d = (e: Expr) => W.tex(W.derive(W.read(e)));
  const box = (s: string) => (/^\\frac\{(?:[^{}]|\{[^{}]*\})*\}\{(?:[^{}]|\{[^{}]*\})*\}$/.test(s) || !/[+-]/.test(s.replace(/\{[^{}]*(\{[^{}]*\}[^{}]*)*\}/g, "")) ? s : `\\left(${s}\\right)`);
  const boxed = (e: Expr) => box(tex(e));
  const product = (a: string, b: string) => (a === "1" ? b : b === "1" ? a : `${box(a)}\\cdot ${box(b)}`);
  const write = (e: Expr): { latex: string; why: string } | null => {
    if (e.t === "neg") { const x = write(e.a); return x && { ...x, latex: `-\\left(${x.latex}\\right)` }; }
    if (e.t === "bin" && e.op === "/" && inX(e.b)) return { why: "כלל המנה: $\\left(\\frac{u}{w}\\right)'=\\frac{u'w-uw'}{w^2}$", latex: `\\frac{${inX(e.a) ? product(d(e.a), tex(e.b)) : ""}-${d(e.b) === "1" ? boxed(e.a) : product(tex(e.a), d(e.b))}}{${boxed(e.b)}^2}` };
    if (e.t === "bin" && e.op === "*" && inX(e.a) && inX(e.b)) return { why: "כלל המכפלה: $(u\\cdot w)'=u'w+uw'$", latex: `${product(d(e.a), tex(e.b))}+${product(tex(e.a), d(e.b))}` };
    if (e.t === "bin" && (e.op === "+" || e.op === "-")) {
      const [a, b] = [write(e.a), write(e.b)];
      if (!a && !b) return null;
      return { why: (a ?? b)!.why, latex: `${a ? a.latex : inX(e.a) ? d(e.a) : ""}${b ? `${e.op}${/^\\frac/.test(b.latex) || (e.op === "+" && !b.latex.startsWith("-")) ? b.latex : `\\left(${b.latex}\\right)`}` : inX(e.b) ? `${e.op}\\left(${d(e.b)}\\right)` : ""}` };
    }
    return null;
  };
  const step = write(f);
  if (step) notes.say(step.why, `${prime}=${step.latex}`);
}

const namesOf = (e: Expr): string[] => (e.t === "var" ? [e.name] : e.t === "neg" ? namesOf(e.a) : e.t === "bin" ? [...namesOf(e.a), ...namesOf(e.b)] : e.t === "call" ? e.args.flatMap(namesOf) : []);
/** The function for Desmos, whose variable is always x. */
export const inX = (e: Expr, v: string) => toLatex(e).replace(new RegExp(`(?<![\\\\a-zA-Z])${v}(?![a-zA-Z])`, "g"), "x");
export const writeEnv = (env: Env) => Object.entries(env).map(([k, x]) => `${k}=${Number(x.toFixed(2))}`).join(",\\ ");
const cost = (env: Env) => Object.values(env).reduce((s, x) => s + Math.abs(x) + (x < 0 ? 0.5 : 0), 0);
