import type { GraphSeed } from "../graph/seed";
import { total } from "../analysis/poly";
import { bin, call, evaluate, num, toLatex, type Env, type Expr } from "../investigate/expr";
import { COLORS } from "../probability/shapes";
import { fraction, Notes, NoWay, tex } from "../steps/common";
import { written } from "../steps/radical";
import { drawSketch, windowOf, type Sketch } from "../study/sketch";
import type { Section } from "../study/study";
import { describe, namesIn, niceSamples, samplesOf, signFactors, typed, uniqueRings, writeRegion, type Condition } from "./cases";
import { foundFrac, type Datum } from "./find";
import { plainText } from "./plain";
import { report, valuesTex, type FoundFunction, type GoodLetters } from "./report";
import { solveFor } from "./solve";
import { inX, writeEnv, type LetterCase, type LetterSolution } from "./study";
import { eliminate, type Found } from "./system";
import { ONE, slotRing, World, type Frac } from "./world";

/**
 * a·sin(bx + d) + c with letters, also inside the sine. A letter there has infinitely many values, one for each whole k,
 * so the general value is written, and then the ones that fit the condition, or the smallest positive one.
 */
interface Wave { fn: "sin" | "cos"; A: Frac; B: Frac; D: Frac; C: Frac }
interface Given { f: Expr; v: string; name: string; letters: string[] }

/** Is there a letter inside a trigonometric function? */
export function waveLetters(f: Expr, letters: readonly string[]): boolean {
  if (f.t === "call") return /^(sin|cos|tan|cot)$/.test(f.fn) ? namesIn(f).some((n) => letters.includes(n)) : f.args.some((a) => waveLetters(a, letters));
  return f.t === "neg" ? waveLetters(f.a, letters) : f.t === "bin" && (waveLetters(f.a, letters) || waveLetters(f.b, letters));
}

function waveOf(W: World, f: Expr): Wave {
  const no = () => new NoWay(`עם פרמטר בתוך הסינוס, או עם מחזור נתון, הכלי עובד עם פונקציה אחת כזו: $a\\sin(b${W.v}+d)+c$, או עם $\\cos$ במקום $\\sin$`);
  type Part = Omit<Wave, "fn"> & { fn: Wave["fn"] | null };
  const go = (e: Expr): Part => {
    if (!namesIn(e).includes(W.v)) return { fn: null, A: W.zero, B: W.zero, D: W.zero, C: W.read(e) };
    const by = (p: Part, k: (x: Frac) => Frac): Part => ({ ...p, A: k(p.A), C: k(p.C) });
    if (e.t === "neg") return by(go(e.a), (x) => W.times(x, -1));
    if (e.t === "call" && (e.fn === "sin" || e.fn === "cos")) {
      const inner = W.read(e.args[0]);
      const B = W.derive(inner);
      if (W.usesF(B, 0)) throw no();
      return { fn: e.fn, A: W.one, B, D: W.put(inner, 0, W.zero), C: W.zero };
    }
    if (e.t !== "bin" || e.op === "^") throw no();
    const [a, b] = [go(e.a), go(e.b)];
    if (e.op === "+" || e.op === "-") {
      if (a.fn && b.fn) throw no();
      const k = e.op === "+" ? 1 : -1;
      const wave = a.fn ? a : { ...b, A: W.times(b.A, k) };
      return { ...wave, C: W.add(a.C, b.C, k) };
    }
    if (b.fn && (a.fn || e.op === "/")) throw no();
    return a.fn ? by(a, (x) => (e.op === "/" ? W.div(x, b.C) : W.mul(x, b.C))) : by(b, (x) => W.mul(x, a.C));
  };
  const { fn, ...rest } = go(f);
  if (!fn || W.isZero(rest.A)) throw no();
  return { fn, ...rest };
}

/** bx + d, and not one fraction of both. */
const angleOf = (W: World, { B, D }: Pick<Wave, "B" | "D">, x = W.x): Expr => total([W.write(W.mul(B, x)), W.write(D)]);
/** The same function, with numbers in place of what was found. */
function write(W: World, w: Wave): Expr {
  const body = call(w.fn, angleOf(W, w));
  const scaled = (k: Expr): Expr => (k.t === "neg" ? { t: "neg", a: scaled(k.a) } : k.t !== "num" ? bin("*", k, body) : k.v < 0 ? { t: "neg", a: scaled(num(-k.v)) } : k.v === 1 ? body : bin("*", k, body));
  return total([scaled(W.write(w.A)), W.write(w.C)]);
}

const PI: Expr = { t: "const", name: "pi" };
const pi = (W: World, k: number): Frac => W.times(W.read(PI), k);
/** x₀ + step·k */
const family = (W: World, first: Frac, step: Frac) => {
  const s = W.tex(step);
  const k = s === "1" ? "k" : `${s} k`;
  return W.isZero(first) ? k : `${W.tex(first)}${s.startsWith("-") ? "" : "+"}${k}`;
};

// ---------- the letters from what is given ----------

interface State { found: Found; /** Which of ±1 the sine is at a given extremum. */ side: ReadonlyMap<Datum, 1 | -1>; todo: readonly Item[] }
/** One thing to do. null: not yet, there are too many letters in it. */
interface Item { rank: number; run: (s: State, notes: Notes) => State[] | null; /** An equation without a letter inside the sine. */ equation?: (s: State) => Frac | null }

export function findWave({ f, v, name, letters }: Given, data: readonly Datum[], assumed: readonly Condition[]): FoundFunction {
  const W = new World(v, letters);
  W.samples = samplesOf(letters, (env) => assumed.every((c) => c.holds(env)));
  const w = waveOf(W, f);
  const mark = (x: string, k = 0) => (name === "y" ? `y${"'".repeat(k)}` : `${name}${"'".repeat(k)}\\left(${x}\\right)`);
  const now = (x: Frac, s: State) => foundFrac(W, x, s.found);
  const free = (x: Frac) => letters.filter((l) => W.usesF(x, W.slot(l)));
  const free2 = (a: Frac, b: Frac) => [...new Set([...free(a), ...free(b)])];
  const at = (x: Frac) => W.at(x, {});
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * (1 + Math.abs(a) + Math.abs(b));

  /** Nothing that is already known breaks a condition, or makes the function constant. */
  const fits = (s: State): boolean => {
    const env: Env = {};
    for (const l of letters) { const x = s.found.get(W.slot(l)); if (x && !free(x).length) env[l] = at(x); }
    return assumed.every((c) => !c.letters.every((l) => l in env) || c.holds(env)) && [w.A, w.B].every((x) => { const y = now(x, s); return free(y).length > 0 || Math.abs(at(y)) > 1e-12; });
  };
  const put = (s: State, letter: string, value: Frac): State => {
    const slot = W.slot(letter);
    return { ...s, found: new Map([...[...s.found].map(([k, x]) => [k, W.put(x, slot, value)] as const), [slot, value]]) };
  };
  /** value = 0, when at most one letter is left in it. */
  const solve = (s: State, value: Frac, notes: Notes): State[] | null => {
    const left = free(value);
    if (left.length > 1) return null;
    if (!left.length) return Math.abs(at(value)) < 1e-9 ? [s] : [];
    return solveFor(W, value.n, W.slot(left[0]), notes).map((z) => put(s, left[0], z.value)).filter(fits);
  };

  /** Infinitely many values, or ±: the ones that fit the condition and the rest of the data, or the smallest positive one. */
  const choose = (s: State, letter: string, list: readonly { value: number; exact: () => Frac }[], notes: Notes): State[] => {
    const known = assumed.filter((c) => c.letters.includes(letter));
    const order = [...list].sort((a, b) => Number(a.value < 0) - Number(b.value < 0) || Math.abs(a.value) - Math.abs(b.value)).filter((x, i, all) => !i || !near(x.value, all[i - 1].value));
    const good: State[] = [];
    let last: NoWay | null = null;
    // with a condition they may still be infinitely many, as in b > 0
    const most = known.length ? 7 : 1;
    for (const x of order) {
      const next = put(s, letter, x.exact());
      if (!fits(next)) continue;
      try { if (go(next, new Notes()).length) good.push(next); } catch (e) { if (!(e instanceof NoWay)) throw e; last = e; }
      if (good.length >= most) break;
    }
    if (!good.length && last) throw last;
    const values = (from: readonly State[]) => from.map((g) => `$${letter}=${W.tex(g.found.get(W.slot(letter))!)}$`).join(" או ");
    if (!good.length) { notes.tell(`אף ערך של $${letter}$ לא מתאים ${known.length ? "לתנאי ו" : ""}לשאר הנתונים.`); return []; }
    if (known.length && good.length < most) { notes.tell(`לפי התנאי $${known.map((c) => c.latex).join(",\\ ")}$${s.todo.length ? " ושאר הנתונים" : ""}: ${values(good)}.`); return good; }
    notes.tell(`${known.length ? "התנאי מתאים לאינסוף ערכים" : `אין תנאי על $${letter}$`}, ולכן בוחרים את הערך ${at(good[0].found.get(W.slot(letter))!) < 0 ? "הקרוב ביותר לאפס" : "החיובי הקטן ביותר"}${s.todo.length ? " שמתאים לשאר הנתונים" : ""}: ${values(good.slice(0, 1))}.`);
    return good.slice(0, 1);
  };

  const angle = (s: State, x0: Expr) => W.add(W.mul(now(w.B, s), W.read(x0)), now(w.D, s));
  /** The angle bx₀ + d is one of these, up to whole turns (or half turns). */
  const angles = (s: State, x0: Expr, bases: readonly number[], turn: number, why: string, notes: Notes): State[] | null => {
    const phi = angle(s, x0);
    const shown = tex(angleOf(W, { B: now(w.B, s), D: now(w.D, s) }, W.read(x0)));
    const left = free(phi);
    if (left.length > 1) return null;
    if (!left.length) return bases.some((t) => near(Math.cos((2 * Math.PI * (at(phi) - t * Math.PI)) / (turn * Math.PI)), 1)) ? [s] : [];
    const [slot, plain] = [W.slot(left[0]), { n: phi.n, d: phi.d }];
    const p = W.derive(plain, slot);
    if (W.usesF(p, slot)) throw new NoWay(`הזווית היא לא ממעלה ראשונה ב-$${left[0]}$: $${W.tex(phi)}$`);
    const q = W.put(plain, slot, W.zero);
    const step = W.div(pi(W, turn), p);
    const size = at(step) < 0 ? W.times(step, -1) : step;
    const firsts = bases.map((t) => W.div(W.sub(pi(W, t), q), p));
    const tail = turn === 1 ? "\\pi k" : "2\\pi k";
    notes.aside(why, bases.map((t) => `${shown}=${t ? `${W.tex(pi(W, t))}+` : ""}${tail}`).join("\\quad\\text{או}\\quad "));
    notes.aside(`מבודדים את $${left[0]}$, כאשר $k$ מספר שלם`, firsts.map((x) => `${left[0]}=${family(W, x, size)}`).join("\\quad\\text{או}\\quad "));
    const list = firsts.flatMap((x) => Array.from({ length: 121 }, (_, i) => ({ value: at(x) + (i - 60) * at(size), exact: () => W.add(x, W.times(size, i - 60)) })));
    return choose(s, left[0], list, notes);
  };

  /** sin or cos of a known angle. */
  const known = (fn: "sin" | "cos", phi: Frac): Frac => {
    const value = written(Math[fn](at(phi)));
    if (!value.exact) throw new NoWay(`$\\${fn}\\left(${W.tex(phi)}\\right)$ הוא לא ערך מוכר, ולכן הכלי לא מגיע לתשובה מדויקת`);
    return W.read(value.expr);
  };
  /** sin(angle) = s. The angles are in units of π. */
  const back = (fn: "sin" | "cos", s: number): { bases: number[]; turn: number } => {
    const t = fraction((fn === "sin" ? Math.asin(s) : Math.acos(s)) / Math.PI, 12);
    if (!t) throw new NoWay(`$\\${fn}$ של הזווית הוא $${tex(written(s).expr)}$, וזו לא זווית מוכרת`);
    const base = t[0] / t[1];
    if (near(s, 0)) return { bases: [base], turn: 1 };
    return { bases: near(Math.abs(s), 1) ? [base] : [base, fn === "sin" ? 1 - base : -base], turn: 2 };
  };

  const given: string[] = [];
  const points: { x: Expr; y: Expr }[] = [];
  const items: Item[] = [];
  const checks: ((g: (x: number) => number, env: Env) => string | null)[] = [];
  const own = (e: Expr) => { const other = namesIn(e).find((n) => !letters.includes(n)); if (other) throw new NoWay(`האות ${other} לא נמצאת בפונקציה`); return e; };
  const read = (raw: string, what: string) => own(typed(raw, what));
  const number = (raw: string, what: string) => { const e = read(raw, what); if (namesIn(e).length) throw new NoWay(`${what} צריך להיות מספר`); return e; };
  /** c + |a|, or c − |a|. */
  const end = (A: Frac, C: Frac, k: 1 | -1) => `${W.isZero(C) ? "" : W.tex(C)}${k < 0 ? "-" : W.isZero(C) ? "" : "+"}\\left|${W.tex(A)}\\right|`;
  const height = `כי $-1\\le\\${w.fn}\\le 1$`;

  /** The greatest value (k = 1) is c + |a|, and the least one is c − |a|. */
  const edge = (y: Expr, k: 1 | -1): Item => ({
    rank: 2,
    run: (s, notes) => {
      const [A, C] = [now(w.A, s), now(w.C, s)];
      if (free2(A, C).length > 1) return null;
      const rest = W.times(W.sub(W.read(y), C), k);
      if (free2(A, C).length) notes.aside(`הערך ה${k > 0 ? "גדול" : "קטן"} ביותר, ${height}`, `${end(A, C, k)}=${tex(y)}${free(C).length || W.isZero(C) ? "" : `\\ \\Rightarrow\\ \\left|${W.tex(A)}\\right|=${W.tex(rest)}`}`);
      const sides = free(A).length ? ([1, -1] as const) : [Math.sign(at(A)) as 1 | -1];
      return sides.flatMap((side) => (solve(s, W.sub(W.times(A, side), rest), new Notes()) ?? []).filter((n) => at(now(w.A, n)) * side > 0));
    },
  });
  /** ε is the value of the sine there. */
  const flat = (d: Datum, x0: Expr, y0: Expr | null, bend: boolean) => {
    if (y0) items.push({
      rank: 3,
      run: (s, notes) => {
        const [A, C, y] = [now(w.A, s), now(w.C, s), W.read(y0)];
        if (bend) { if (free(C).length > 1) return null; notes.aside(`בנקודת פיתול של הגל $\\${w.fn}=0$, ולכן הגובה שלה הוא האיבר החופשי`, `${W.tex(C)}=${tex(y0)}`); return solve(s, W.sub(C, y), notes); }
        if (free2(A, C).length > 1) return null;
        notes.aside(`בנקודת קיצון $\\${w.fn}=1$ או $\\${w.fn}=-1$`, `${W.isZero(C) ? "" : W.tex(C)}\\pm ${/^-|[+-]/.test(W.tex(A)) ? `\\left(${W.tex(A)}\\right)` : W.tex(A)}=${tex(y0)}`);
        return ([1, -1] as const).flatMap((side) => (solve(s, W.sub(W.add(C, A, side), y), new Notes()) ?? []).map((n) => ({ ...n, side: new Map([...n.side, [d, side] as const]) })));
      },
    });
    items.push({
      rank: 5,
      run: (s, notes) => {
        const side = s.side.get(d);
        if (y0 && !bend && !side) return null;
        const zero = w.fn === "sin" ? 0 : 0.5;
        if (bend) return angles(s, x0, [zero], 1, `בנקודת פיתול $${name === "y" ? "y''" : `${name}''(${v})`}=0$, כלומר $\\${w.fn}=0$`, notes);
        if (!side) return angles(s, x0, [0.5 - zero], 1, `בנקודת קיצון הנגזרת מתאפסת, כלומר $\\${w.fn === "sin" ? "cos" : "sin"}=0$`, notes);
        return angles(s, x0, [w.fn === "sin" ? side / 2 : side > 0 ? 0 : 1], 2, `בנקודה הזאת $\\${w.fn}=${side}$`, notes);
      },
    });
  };
  /** A·fn(bx₀ + d) + C = y₀. For a slope it's a·b·cos(bx₀ + d), with nothing beside it. */
  const through = (x0: Expr, y0: Expr, slope: boolean) => {
    const fn = slope ? (w.fn === "sin" ? "cos" : "sin") : w.fn;
    const parts = (s: State) => ({
      A: slope ? W.times(W.mul(now(w.A, s), now(w.B, s)), w.fn === "sin" ? 1 : -1) : now(w.A, s),
      C: slope ? W.zero : now(w.C, s),
      phi: angle(s, x0),
      y: W.read(y0),
    });
    const text = ({ A, C, phi, y }: ReturnType<typeof parts>) => `${mark(tex(x0), slope ? 1 : 0)}=${tex(write(W, { fn, A, B: W.zero, D: phi, C }))}=${W.tex(y)}`;
    const equation = (s: State) => { const p = parts(s); return free(p.phi).length ? null : W.sub(W.add(W.mul(p.A, known(fn, p.phi)), p.C), p.y); };
    items.push({
      rank: 4,
      equation,
      run: (s, notes) => {
        const p = parts(s);
        const value = equation(s);
        const why = slope ? "שיפוע המשיק הוא ערך הנגזרת" : "הנקודה על הגרף";
        if (value) {
          if (free(value).length > 1) return null;
          notes.aside(why, text(p));
          return solve(s, value, notes);
        }
        if (free(p.phi).length > 1 || free2(p.A, p.C).length || W.isZero(p.A)) return null;
        const target = W.clean(W.div(W.sub(p.y, p.C), p.A));
        notes.aside(why, `${text(p)}\\ \\Rightarrow\\ \\${fn}\\left(${W.tex(p.phi)}\\right)=${W.tex(target)}`);
        const size = at(target);
        if (Math.abs(size) > 1 + 1e-9) { notes.tell(`$\\${fn}$ לא יכול להיות ${size > 0 ? "גדול מ-$1$" : "קטן מ-$-1$"}, ולכן אין כאן פתרון.`); return []; }
        const { bases, turn } = back(fn, Math.max(-1, Math.min(1, size)));
        return angles(s, x0, bases, turn, "הזוויות שמתאימות", notes);
      },
    });
  };

  for (const d of data) {
    const x0 = ["point", "extremum", "inflection", "slope", "tangent"].includes(d.kind) ? read(d.x, "הערך של x") : null;
    const y0 = d.y.trim() ? read(d.y, d.kind === "slope" ? "השיפוע" : "הערך של y") : null;
    const step = 1e-4;
    const same = (a: number, b: number, size = 1) => Math.abs(a - b) < 1e-5 * (1 + size + Math.abs(b));
    const here = (e: Expr, env: Env) => evaluate(e, env);
    if (d.kind === "vertical" || d.kind === "horizontal") throw new NoWay("לסינוס ולקוסינוס אין אסימפטוטות");
    if (d.kind === "period" || d.kind === "greatest" || d.kind === "least") {
      const what = { period: "המחזור", greatest: "הערך הגדול ביותר", least: "הערך הקטן ביותר" }[d.kind];
      const e = number(d.y, what);
      given.push(`${what} של הפונקציה הוא $${tex(e)}$`);
      if (d.kind === "period") {
        if (!(evaluate(e, {}) > 0)) throw new NoWay("המחזור צריך להיות מספר חיובי");
        items.push({
          rank: 0,
          run: (s, notes) => {
            const B = now(w.B, s);
            const left = free(B);
            if (left.length > 1) return null;
            const size = W.div(pi(W, 2), W.read(e));
            notes.aside(`המחזור הוא $2\\pi$ חלקי הערך המוחלט של המקדם של $${v}$`, `\\frac{2\\pi}{\\left|${W.tex(B)}\\right|}=${tex(e)}\\ \\Rightarrow\\ \\left|${W.tex(B)}\\right|=${W.tex(size)}`);
            if (!left.length) return near(Math.abs(at(B)), at(size)) ? [s] : [];
            const list = ([1, -1] as const).flatMap((k) => solveFor(W, W.sub(B, W.times(size, k)).n, W.slot(left[0]), new Notes())).map((z) => ({ value: at(z.value), exact: () => z.value }));
            return choose(s, left[0], list, notes);
          },
        });
        checks.push((g, env) => { const T = here(e, env); return [0.13, 0.71, 1.9].every((x) => same(g(x + T), g(x))) && ![2, 3, 5].some((k) => [0.13, 0.71, 1.9].every((x) => same(g(x + T / k), g(x)))) ? null : "המחזור לא מתאים"; });
      } else {
        const top = d.kind === "greatest";
        items.push(edge(e, top ? 1 : -1));
        checks.push((g, env) => {
          const T = Math.abs((2 * Math.PI) / W.at(w.B, env));
          const ys = Array.from({ length: 4000 }, (_, i) => g((i * T) / 4000));
          return same(top ? Math.max(...ys) : Math.min(...ys), here(e, env), Math.abs(W.at(w.A, env))) ? null : `${what} לא מתאים`;
        });
      }
      continue;
    }
    if (d.kind === "relation") {
      const sides = d.line.split("=");
      if (sides.length !== 2) throw new NoWay("קשר בין הפרמטרים כותבים כשוויון, למשל a+b=5");
      const [l, r] = sides.map((s) => read(s, "הקשר בין הפרמטרים"));
      given.push(`$${tex(l)}=${tex(r)}$`);
      const value = W.sub(W.read(l), W.read(r));
      const equation = (s: State) => now(value, s);
      items.push({ rank: 1, equation, run: (s, notes) => { const x = equation(s); if (free(x).length > 1) return null; notes.aside("הקשר הנתון", `${W.tex(x)}=0`); return solve(s, x, notes); } });
      checks.push((_, env) => (same(here(l, env), here(r, env)) ? null : "הקשר בין הפרמטרים לא מתקיים"));
      continue;
    }
    const x = x0!;
    if (d.kind === "extremum" || d.kind === "inflection") {
      const bend = d.kind === "inflection";
      given.push(`לפונקציה יש נקודת ${bend ? "פיתול" : "קיצון"} ב-$${y0 ? `\\left(${tex(x)},\\ ${tex(y0)}\\right)` : `${v}=${tex(x)}`}$`);
      if (y0) points.push({ x, y: y0 });
      flat(d, x, y0, bend);
      checks.push((g, env) => {
        const [t, h] = [here(x, env), 0.01 / Math.abs(W.at(w.B, env))];
        const [l, m, r] = [g(t - h), g(t), g(t + h)];
        if (y0 && !same(m, here(y0, env))) return "הגובה של הנקודה לא מתאים";
        if (bend) return same(l - m, m - r) && !same(l, r, 0) ? null : `ב-$${v}=${tex(x)}$ אין נקודת פיתול`;
        return (l - m) * (r - m) > 0 && same(l, r, 0) ? null : `ב-$${v}=${tex(x)}$ אין נקודת קיצון`;
      });
      continue;
    }
    if (d.kind === "tangent") {
      const line = typed(d.line.replace(/^\s*y\s*=/, ""), "משוואת המשיק");
      const l = W.read(line);
      const m = W.derive(l);
      if (W.usesF(m, 0)) throw new NoWay("המשיק צריך להיות ישר, למשל y=3x-1");
      const y = W.write(W.put(l, 0, W.read(x)));
      given.push(`הישר $y=${tex(line)}$ משיק לגרף ב-$${v}=${tex(x)}$`);
      through(x, y, false);
      through(x, W.write(m), true);
      points.push({ x, y });
      checks.push((g, env) => { const t = here(x, env); return same(g(t), here(y, env)) && same((g(t + step) - g(t - step)) / (2 * step), W.at(m, env)) ? null : "הישר לא משיק"; });
      continue;
    }
    if (!y0) throw new NoWay(d.kind === "slope" ? "צריך לכתוב את השיפוע" : "בנקודה צריך לכתוב גם את $y$");
    through(x, y0, d.kind === "slope");
    if (d.kind === "point") points.push({ x, y: y0 });
    given.push(d.kind === "slope" ? `שיפוע המשיק לגרף ב-$${v}=${tex(x)}$ הוא $${tex(y0)}$` : `הגרף עובר בנקודה $\\left(${tex(x)},\\ ${tex(y0)}\\right)$`);
    checks.push((g, env) => { const t = here(x, env); return same(d.kind === "slope" ? (g(t + step) - g(t - step)) / (2 * step) : g(t), here(y0, env)) ? null : "הנקודה לא על הגרף"; });
  }
  if (!items.length) throw new NoWay("צריך להוסיף לפחות נתון אחד");
  // both ends are given: their middle is c
  const [high, low] = (["greatest", "least"] as const).map((kind) => data.find((d) => d.kind === kind));
  if (high && low) {
    const [M, m] = [high, low].map((d) => typed(d.y, "הערך"));
    if (!(evaluate(M, {}) > evaluate(m, {}))) throw new NoWay("הערך הגדול ביותר צריך להיות גדול מהערך הקטן ביותר");
    const middle = W.times(W.add(W.read(M), W.read(m)), 0.5);
    items.push({ rank: 1, run: (s, notes) => { const [A, C] = [now(w.A, s), now(w.C, s)]; if (free(C).length > 1) return null; if (free(C).length) notes.aside(`הערכים הם $${end(A, C, 1)}$ ו-$${end(A, C, -1)}$, ${height}. לכן $${W.tex(C)}$ הוא האמצע ביניהם`, `${W.tex(C)}=\\frac{${tex(M)}+${/^-/.test(tex(m)) ? `\\left(${tex(m)}\\right)` : tex(m)}}{2}=${W.tex(middle)}`); return solve(s, W.sub(C, middle), new Notes()); } });
  }
  items.sort((a, b) => a.rank - b.rank);

  /** Does whatever can be done now, one thing after the other. */
  function go(s: State, notes: Notes): State[] {
    if (!fits(s)) return [];
    if (!s.todo.length) return [s];
    for (const item of s.todo) {
      const kept = notes.steps.length;
      const next = item.run({ ...s, todo: s.todo.filter((x) => x !== item) }, notes);
      if (!next) { notes.steps.length = kept; continue; }
      return branch(s, next, notes);
    }
    // several equations with several letters outside the sine
    const open = s.todo.flatMap((item) => { const value = item.equation?.(s); return value ? [{ item, value }] : []; });
    const left = letters.filter((l) => open.some((e) => W.usesF(e.value, W.slot(l))));
    if (open.length < 2 || open.length < left.length) throw new NoWay("יש יותר מדי פרמטרים שלא ידועים יחד. מוסיפים נתון, למשל את המחזור או את הערך הגדול ביותר");
    open.forEach((e, i) => notes.aside(`הנתון נותן את משוואה (${i + 1})`, `${W.tex(e.value)}=0`));
    const found = eliminate(W, open.map((e, i) => ({ value: e.value, name: `משוואה (${i + 1})` })), left.map((l) => W.slot(l)), notes);
    const todo = s.todo.filter((item) => !open.some((e) => e.item === item));
    return branch(s, found.map((f) => ({ ...[...f].reduce((t, [slot, x]) => put(t, letters[slot - 1], x), s), todo })), notes);
  }
  function branch(from: State, next: readonly State[], notes: Notes): State[] {
    const fresh = (s: State) => valuesTex(W, letters.filter((l) => !from.found.has(W.slot(l))), s.found);
    if (!next.length) { notes.tell("זה לא מתאים לנתונים האלה, ולכן **אין כאן פתרון**."); return []; }
    // a number that isn't well known stops only its own branch
    let last: NoWay | null = null;
    const alive = next.length < 2 ? next : next.filter((s) => { try { if (go(s, new Notes()).length) return true; } catch (e) { if (!(e instanceof NoWay)) throw e; last = e; } if (fresh(s)) notes.tell(`$${fresh(s)}$ לא מתאים לשאר הנתונים.`); return false; });
    if (!alive.length && last) throw last;
    const all = [...new Map(alive.map((s) => [`${fresh(s)}${[...s.side.values()].join()}`, s])).values()];
    return all.flatMap((s) => {
      if (fresh(s) && all.length > 1 && s.todo.length) notes.tell(`**כאשר $${fresh(s)}$:**`);
      else if (fresh(s) && all.length < 2 && !notes.steps.at(-1)?.latex?.endsWith(fresh(s)) && !notes.steps.at(-1)?.text?.includes(fresh(s))) notes.aside("ולכן", fresh(s));
      const told = notes.steps.length;
      const end = go(s, notes);
      // a heading with nothing under it
      if (all.length > 1 && notes.steps.length === told && notes.steps.at(-1)?.text?.startsWith("**כאשר")) notes.steps.pop();
      return end;
    });
  }

  const notes = new Notes();
  const all = go({ found: new Map(), side: new Map(), todo: items }, notes);
  const solutions = [...new Map(all.map((s) => [valuesTex(W, letters, s.found), s])).values()];
  if (!solutions.length) throw new NoWay(`אין ערכים של הפרמטרים שמתאימים לכל הנתונים. ${notes.steps.find((s) => s.text?.includes("לא יכול להיות"))?.text ?? ""}`.trim());
  const value = (env: Env) => (x: number) => evaluate(f, { ...env, [v]: x });
  let verified = true;
  const good = solutions.map((s): GoodLetters => {
    const open = letters.filter((l) => !s.found.has(W.slot(l)));
    const all = niceSamples(open).map((start): Env => ({ ...start, ...Object.fromEntries(letters.filter((l) => s.found.has(W.slot(l))).map((l) => [l, W.at(s.found.get(W.slot(l))!, start)])) }));
    const env = all.find((e) => assumed.every((c) => c.holds(e)) && Math.abs(W.at(w.A, e) * W.at(w.B, e)) > 1e-12) ?? all[0];
    if (checks.some((c) => c(value(env), env) !== null)) verified = false;
    const kinds = data.flatMap((d) => {
      if (d.kind !== "extremum") return [];
      const x = typed(d.x, "x");
      const [t, h] = [evaluate(x, env), 0.01 / Math.abs(W.at(w.B, env))];
      return [`ב-$${v}=${tex(x)}$ יש ${value(env)(t) > value(env)(t + h) ? "מקסימום" : "מינימום"}`];
    });
    const by = (x: Frac) => foundFrac(W, x, s.found);
    return { found: s.found, env, g: write(W, { fn: w.fn, A: by(w.A), B: by(w.B), D: by(w.D), C: by(w.C) }), kinds };
  });
  const T = Math.abs((2 * Math.PI) / W.at(w.B, good[0].env));
  return report({ W, f, v, name, letters, assumed, given, good, points, value, verified, notes, ends: [0, T] });
}

// ---------- the investigation with letters ----------

export function waveCases({ f, v, name, letters }: Given, holds: (env: Env) => boolean, second: boolean): { cases: LetterCase[]; note?: string } {
  const W = new World(v, letters);
  const samples = (W.samples = samplesOf(letters, holds));
  if (!samples.length) throw new NoWay("אין ערכים של הפרמטרים שמקיימים את התנאים");
  const w = waveOf(W, f);
  const key = (env: Env) => [w.A, w.B].map((x) => Math.sign(W.at(x, env))).join();
  const groups = new Map<string, Env[]>();
  for (const env of samples) if (!/0|NaN/.test(key(env))) groups.set(key(env), [...(groups.get(key(env)) ?? []), env]);
  const tests = uniqueRings([...letters.map((l) => slotRing(W.slot(l))), ...[w.A, w.B].flatMap((x) => [...signFactors(W, x.n), ...signFactors(W, x.d)])]);
  const cases = ["1,1", "-1,1", "1,-1", "-1,-1"].flatMap((k): LetterCase[] => {
    const inside = groups.get(k);
    if (!inside) return [];
    const region = describe(W, tests, inside, samples.filter((s) => key(s) !== k));
    const example = niceSamples(letters).find((env) => holds(env) && key(env) === k) ?? inside[0];
    const latex = groups.size < 2 ? "" : region ? writeRegion(W, region) : `\\text{למשל}\\ ${writeEnv(example)}`;
    return [{ id: k, latex, special: false, also: [], solve: () => solveCase(W, w, { f, v, name, letters }, inside, example, latex, second) }];
  });
  // a coefficient that can be zero: with a letter that is zero, or where one of its factors changes its sign
  const canVanish = (x: Frac) => letters.some((l) => W.usesF(x, W.slot(l)) && samples.some((env) => { const at = { ...env, [l]: 0 }; return holds(at) && W.at(x, at) === 0; }))
    || signFactors(W, x.n).some((n) => new Set(samples.map((env) => Math.sign(W.at({ n, d: ONE }, env)))).size > 1);
  const flat = [w.A, w.B].filter(canVanish).map((x) => `$${W.tex(x)}=0$`);
  return { cases, ...(flat.length ? { note: `כאשר ${[...new Set(flat)].join(" או ")} הפונקציה קבועה, ואין מה לחקור.` } : {}) };
}

function solveCase(W: World, w: Wave, { f, v, name, letters }: Given, inside: Env[], env: Env, label: string, second: boolean): LetterSolution {
  W.samples = inside;
  const y = name === "y";
  const head = y ? "y" : `${name}(${v})`;
  const prime = (k: number) => (y ? `y${"'".repeat(k)}` : `${name}${"'".repeat(k)}(${v})`);
  const [a, b] = [w.A, w.B].map((x) => Math.sign(W.at(x, env)) as 1 | -1);
  const [size, speed] = [W.times(w.A, a), W.times(w.B, b)];
  const T = W.clean(W.div(pi(W, 2), speed));
  const [top, bottom] = [W.add(w.C, size), W.sub(w.C, size)];
  const phi = tex(angleOf(W, w));
  const other = w.fn === "sin" ? "cos" : "sin";
  const slope = write(W, { fn: other, A: W.times(W.mul(w.A, w.B), w.fn === "sin" ? 1 : -1), B: w.B, D: w.D, C: W.zero });
  const bend = write(W, { fn: w.fn, A: W.times(W.mul(w.A, W.mul(w.B, w.B)), -1), B: w.B, D: w.D, C: W.zero });
  /** x changes by this when the angle makes a whole turn. */
  const step = W.div(pi(W, 2), w.B);
  /** x where the angle is t·π. */
  const place = (t: number) => W.clean(W.div(W.sub(pi(W, t), w.D), w.B));
  // where a·sin is greatest, in units of π
  const max = w.fn === "sin" ? a / 2 : a > 0 ? 0 : 1;
  const min = max > 0 ? max - 1 : max + 1;
  const sections: Section[] = [];
  const add = (id: Section["id"], title: string, question: string, notes: Notes, verified = true) => sections.push({ id, title, question, steps: notes.steps, verified });
  const tests = [env, inside[0], inside[Math.floor(inside.length / 2)]];
  const g = (e: Env) => (x: number) => evaluate(f, { ...e, [v]: x });
  const close = (p: number, q: number) => Math.abs(p - q) < 1e-6 * (1 + Math.abs(p) + Math.abs(q));
  /** f has this height at the place, on two turns, and it's higher (or lower) than what is beside. */
  const turns = (t: number, value: Frac, k: 1 | -1) => tests.every((e) => [0, 3].every((n) => { const x = W.at(place(t), e) + n * W.at(T, e); const h = 0.05 / Math.abs(W.at(w.B, e)); return close(g(e)(x), W.at(value, e)) && [-h, h].every((d) => k * (g(e)(x) - g(e)(x + d)) > 0); }));
  /** The angle goes from one place to the next, and x with it or against it. */
  const between = (from: number, to: number) => {
    const [lo, hi] = b > 0 ? [from, to] : [to, from];
    const turn = (t: number) => `${t ? `${W.tex(pi(W, t))}+` : ""}2\\pi k`;
    return { angle: `${turn(from)}<${phi}<${turn(to)}`, x: `${family(W, place(lo), step)}<${v}<${family(W, place(hi), step)}`, middle: (e: Env) => (W.at(place(lo), e) + W.at(place(hi), e)) / 2 };
  };
  const direction = (e: Expr, s: ReturnType<typeof between>, k: 1 | -1) => tests.every((t) => k * evaluate(e, { ...t, [v]: s.middle(t) }) > 0);

  {
    const notes = new Notes();
    if (label) notes.aside("המקרה", label);
    notes.tell(`$\\${w.fn}$ מוגדר לכל זווית, ולכן הפונקציה מוגדרת **לכל $${v}$**.`);
    add("domain", "תחום הגדרה", "מצא את תחום ההגדרה של הפונקציה", notes);
  }
  {
    const notes = new Notes();
    notes.aside(`$\\${w.fn}$ חוזר על עצמו כל $2\\pi$. לכן מחלקים את $2\\pi$ בערך המוחלט של המקדם של $${v}$`, `T=\\frac{2\\pi}{\\left|${W.tex(w.B)}\\right|}=${W.tex(T)}`);
    add("period", "המחזור", "מצא את המחזור של הפונקציה", notes, tests.every((e) => [0.3, 1.7].every((x) => close(g(e)(x), g(e)(x + W.at(T, e))))));
  }
  {
    const notes = new Notes();
    notes.aside(`הערכים של $\\${w.fn}$`, `-1\\le\\${w.fn}\\left(${phi}\\right)\\le 1`);
    if (tex(W.write(size)) !== "1") notes.aside(`כופלים ב-$${W.tex(w.A)}$${a < 0 ? ", שהוא שלילי, ולכן הסימנים מתהפכים" : ""}`, `${W.tex(W.times(size, -1))}\\le ${tex(write(W, { ...w, C: W.zero }))}\\le ${W.tex(size)}`);
    if (!W.isZero(w.C)) notes.aside(`מוסיפים $${W.tex(w.C)}$`, `${W.tex(bottom)}\\le ${head}\\le ${W.tex(top)}`);
    notes.tell(`הערך הגדול ביותר הוא $${W.tex(top)}$, והקטן ביותר $${W.tex(bottom)}$.`);
    add("range", "טווח הערכים", "מצא את הערך הגדול ביותר ואת הערך הקטן ביותר של הפונקציה", notes, turns(max, top, 1) && turns(min, bottom, -1));
  }
  {
    const notes = new Notes();
    notes.say(`${letters.length > 1 ? `$${letters.join(", ")}$ הם מספרים קבועים` : `$${letters[0]}$ הוא מספר קבוע`}, וגוזרים לפי $${v}$. כופלים בנגזרת הפנימית, $${W.tex(w.B)}$`, `${prime(1)}=${tex(slope)}`);
    const h = 1e-5;
    add("derivative", "הנגזרת", "גזור את הפונקציה", notes, tests.every((e) => [-1.3, 0.4, 2.1].every((x) => Math.abs((g(e)(x + h) - g(e)(x - h)) / (2 * h) - evaluate(slope, { ...e, [v]: x })) < 1e-3 * (1 + Math.abs(W.at(w.A, e)) * W.at(speed, e) ** 3))));
  }
  const point = (t: number, value: Frac) => `\\left(${family(W, place(t), step)},\\ ${W.tex(value)}\\right)`;
  {
    const notes = new Notes();
    notes.say("משווים את הנגזרת לאפס", `\\${other}\\left(${phi}\\right)=0`);
    const zero = w.fn === "sin" ? 0.5 : 0;
    notes.say("הזוויות שמתאימות, כאשר $k$ מספר שלם", `${phi}=${zero ? "\\frac{\\pi}{2}+" : ""}\\pi k`);
    notes.say(`מבודדים את $${v}$`, `${v}=${family(W, place(zero), W.times(step, 0.5))}`);
    for (const [t, k] of [[max, a], [min, -a]] as const) notes.aside(`כאשר $\\${w.fn}=${k}$, הפונקציה ${t === max ? "הכי גדולה: מקסימום" : "הכי קטנה: מינימום"}`, `${v}=${family(W, place(t), step)},\\quad ${head}=${W.tex(t === max ? top : bottom)}`);
    notes.tell(`**נקודות הקיצון:** $${point(max, top)}$ מקסימום, $${point(min, bottom)}$ מינימום.`);
    add("extrema", "נקודות קיצון", "מצא את נקודות הקיצון של הפונקציה וקבע את סוגן", notes, turns(max, top, 1) && turns(min, bottom, -1));
  }
  {
    const notes = new Notes();
    // from the least to the greatest: the angle goes that way when b > 0, and back when b < 0
    const up = b > 0 ? between(max - 1, max) : between(max, max + 1);
    const down = b > 0 ? between(max, max + 1) : between(max - 1, max);
    notes.aside(`הפונקציה עולה ממינימום עד המקסימום שאחריו. שם $${prime(1)}>0$`, up.angle);
    notes.aside(b < 0 ? "מחלקים במספר שלילי, ולכן הסימנים מתהפכים" : `מבודדים את $${v}$`, `\\nearrow:\\quad ${up.x}`);
    notes.aside(`הפונקציה יורדת ממקסימום עד המינימום שאחריו. שם $${prime(1)}<0$`, down.angle);
    notes.aside(`מבודדים את $${v}$`, `\\searrow:\\quad ${down.x}`);
    add("monotonic", "תחומי עלייה וירידה", "מצא את תחומי העלייה והירידה של הפונקציה", notes, direction(slope, up, 1) && direction(slope, down, -1));
  }
  if (second) {
    const notes = new Notes();
    notes.say("הנגזרת השנייה", `${prime(2)}=${tex(bend)}`);
    const zero = w.fn === "sin" ? 0 : 0.5;
    notes.say(`היא מתאפסת ומחליפה סימן כאשר $\\${w.fn}=0$`, `${phi}=${zero ? "\\frac{\\pi}{2}+" : ""}\\pi k`);
    notes.aside("נקודות הפיתול", `\\left(${family(W, place(zero), W.times(step, 0.5))},\\ ${W.tex(w.C)}\\right)`);
    const [cup, cap] = [between(min - 0.5, min + 0.5), between(max - 0.5, max + 0.5)];
    notes.aside(`קעורה כלפי מעלה סביב המינימום, שם $${prime(2)}>0$`, `\\cup:\\quad ${cup.x}`);
    notes.aside(`קעורה כלפי מטה סביב המקסימום, שם $${prime(2)}<0$`, `\\cap:\\quad ${cap.x}`);
    add("second", "פיתול וקעירות", "מצא את נקודות הפיתול ואת תחומי הקעירות של הפונקציה", notes, direction(bend, cup, 1) && direction(bend, cap, -1));
  }

  // the first turn after zero
  const period = W.at(T, env);
  const shown = ([[max, top, false], [min, bottom, true]] as const).flatMap(([t, value, below]) => { const x0 = W.at(place(t), env); const n = Math.ceil(-x0 / period - 1e-9); return [n, n + 1].map((k) => ({ x: x0 + k * period, y: W.at(value, env), below, at: W.write(W.add(place(t), W.times(T, k))), value: W.write(value) })); }).filter((p) => p.x <= period * 1.3 + 1e-9);
  const shape: Sketch = {
    bare: true,
    curves: [{ f: g(env), color: COLORS.sets[0] }],
    points: shown.map((p) => ({ x: p.x, y: p.y, label: `(${plainText(p.at)}, ${plainText(p.value)})`, below: p.below, color: COLORS.sets[1] })),
  };
  shape.box = windowOf(shape, [0, period]);
  const seed: GraphSeed = {
    expressions: [
      ...letters.map((l) => ({ latex: `${l}=${env[l]}`, slider: { min: Math.min(-5, env[l]), max: Math.max(5, env[l]), step: 0.1, caption: `הפרמטר ${l}` } })),
      { latex: `${/^[fgh]$/.test(name) ? `${name}\\left(x\\right)` : "y"}=${inX(f, v)}`, color: "#2d70b3" },
      ...shown.map((p) => ({ latex: `\\left(${toLatex(p.at)},${toLatex(p.value)}\\right)`, color: "#c74440" })),
    ],
    bounds: shape.box,
  };
  return { sections, sketch: drawSketch(shape), seed, example: writeEnv(env), question: sections.map((s, i) => `${i + 1}. ${s.question} (הבע באמצעות הפרמטרים במידת הצורך).`).join("\n") };
}
