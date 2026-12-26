import { evaluate, parseExpr, type Env, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { NoWay, tex } from "../steps/common";
import { asNumber, degreeIn, nothing, plus, stretch, termsOfRing, type Ring } from "../steps/ring";
import { byPower, factorRing, LETTERS, ONE, same, slotsOf, type Frac, type World } from "./world";

/** What is known about the letters: a > 0, b ≠ 0, 0 < a < 1. */
export interface Condition { latex: string; holds: (env: Env) => boolean; letters: string[] }

const REL = /(<=|>=|≤|≥|≠|!=|\\leq?(?![a-z])|\\geq?(?![a-z])|\\neq?(?![a-z])|\\lt(?![a-z])|\\gt(?![a-z])|<|>|=)/;
const NAMES: Record<string, string> = { "<=": "\\le ", "≤": "\\le ", ">=": "\\ge ", "≥": "\\ge ", "!=": "\\ne ", "≠": "\\ne ", "\\leq": "\\le ", "\\le": "\\le ", "\\geq": "\\ge ", "\\ge": "\\ge ", "\\neq": "\\ne ", "\\ne": "\\ne ", "\\lt": "<", "\\gt": ">" };
const TESTS: Record<string, (d: number) => boolean> = { "<": (d) => d < -1e-9, ">": (d) => d > 1e-9, "\\le ": (d) => d < 1e-9, "\\ge ": (d) => d > -1e-9, "\\ne ": (d) => Math.abs(d) > 1e-9 };

/** Something typed by hand: 3a^2, sqrt(3), 2pi, 1/2. */
export function typed(raw: string, what: string): Expr {
  const s = raw.trim().replace(/−/g, "-").replace(/π/g, "\\pi ").replace(/√\s*(\d+|[a-z])/g, "\\sqrt{$1}").replace(/(?<![\\a-z])sqrt\s*\(([^()]*)\)/g, "\\sqrt{$1}").replace(/(?<![\\a-z])(pi|ln|sin|cos|tan)(?![a-z])/g, "\\$1 ").replace(/²/g, "^2").replace(/³/g, "^3");
  try {
    if (!s) throw new Error();
    return parseExpr(latexToGgb(s).ggb);
  } catch {
    throw new NoWay(`לא הצלחתי לקרוא את ${what}`);
  }
}
export function namesIn(e: Expr): string[] {
  const out = new Set<string>();
  const go = (x: Expr) => {
    if (x.t === "var") out.add(x.name);
    else if (x.t === "neg") go(x.a);
    else if (x.t === "bin") { go(x.a); go(x.b); } else if (x.t === "call") x.args.forEach(go);
  };
  go(e);
  return [...out];
}

export function readConditions(raw: string): Condition[] {
  return raw.split(/[,;]|\\ |\\quad/).map((s) => s.trim()).filter(Boolean).map((part) => {
    const pieces = part.split(REL);
    if (pieces.length < 3) throw new NoWay(`התנאי "${part}" צריך להיות כמו a>0 או b≠0`);
    const sides = pieces.filter((_, i) => i % 2 === 0).map((p) => typed(p, `התנאי ${part}`));
    const rels = pieces.filter((_, i) => i % 2 === 1).map((p) => NAMES[p] ?? p);
    if (rels.includes("=")) throw new NoWay("שוויון כותבים בתוך הפונקציה עצמה: מציבים את הערך במקום האות");
    return {
      latex: sides.map((s, i) => `${tex(s)}${rels[i] ?? ""}`).join(""),
      holds: (env) => rels.every((rel, i) => TESTS[rel](evaluate(sides[i], env) - evaluate(sides[i + 1], env))),
      letters: [...new Set(sides.flatMap(namesIn))],
    };
  });
}

const GRID = [
  [0.21, 0.47, 0.83, 1.29, 1.71, 2.13, 2.37, 3.13, 3.71, 4.31, 5.9, 7.3],
  [0.29, 0.68, 1.17, 1.93, 2.89, 3.7, 4.7, 6.3],
  [0.37, 0.93, 1.61, 2.71, 4.3, 5.9],
  [0.43, 1.37, 4.1],
];
const SHIFT = [1, 1.0713, 0.9341, 1.1527];
/** Values of the letters, from all over the allowed region. */
export function samplesOf(letters: readonly string[], holds: (env: Env) => boolean): Env[] {
  const grid = GRID[Math.max(0, letters.length - 1)] ?? [];
  let out: Env[] = [{}];
  letters.forEach((l, i) => {
    const xs = grid.map((x) => x * SHIFT[i]);
    out = out.flatMap((env) => [...xs, ...xs.map((x) => -x)].map((x) => ({ ...env, [l]: x })));
  });
  const good = out.filter(holds);
  if (good.length > 4) return good;
  // a narrow or a far region, such as 0 < a < 1/10
  for (const s of [0.02, 0.1, 0.3, 3, 10]) good.push(...out.map((env) => Object.fromEntries(Object.entries(env).map(([k, v]) => [k, v * s]))).filter(holds));
  return good;
}
/** Small whole values, for a drawing and for an example. */
export function niceSamples(letters: readonly string[]): Env[] {
  const xs = [1, 2, 3, 4, 5, 0.5, -1, -2, -3, -4, 6, 8, 10, -6, -10];
  let out: Env[] = [{}];
  const n = letters.length > 2 ? 9 : xs.length;
  for (const l of letters) out = out.flatMap((env) => xs.slice(0, n).map((x) => ({ ...env, [l]: x })));
  const cost = (env: Env) => Object.values(env).reduce((s, x) => s + Math.abs(x) + (x < 0 ? 0.4 : 0) + (Number.isInteger(x) ? 0 : 3), 0);
  return out.sort((a, b) => cost(a) - cost(b));
}

// ---------- describing a region ----------

/** The factors of r that can change their sign, without x. */
export function signFactors(W: World, r: Ring): Ring[] {
  return factorRing(r).factors.map((f) => f.base).filter((b) => asNumber(b) === null && !W.uses(b, 0) && !(b.size === 1 && W.atomAt(slotsOf(b)[0])));
}
/** r > 0 or r < 0, written with the negative terms on the other side: b² > 3ac. */
export function writeSign(W: World, r: Ring, sign: 1 | -1 | 0): string {
  const rel = sign === 0 ? "=" : sign > 0 ? ">" : "<";
  const slots = slotsOf(r);
  if (slots.length === 1 && degreeIn(r, slots[0]) === 1) {
    const [b, a] = byPower(r, slots[0]);
    const k = asNumber(a)!;
    return `${tex(W.nameOf(slots[0]))}${k > 0 || !sign ? rel : rel === ">" ? "<" : ">"}${W.tex(W.div({ n: stretch(b, -1), d: ONE }, { n: a, d: ONE }))}`;
  }
  const part = (s: 1 | -1): Ring => new Map(termsOfRing(r).filter((t) => t.c * s > 0).map((t) => [t.powers.join(","), Math.abs(t.c)]));
  const [plus_, minus_] = [part(1), part(-1)];
  const w = (x: Ring) => tex(W.writeRing(x, []));
  if (nothing(minus_)) return `${w(plus_)}${rel}0`;
  if (nothing(plus_)) return `${w(minus_)}${rel === ">" ? "<" : rel === "<" ? ">" : "="}0`;
  // the shorter side, or the one with a single letter, is written first
  const front = plus_.size === 1 || minus_.size > 1;
  return front ? `${w(plus_)}${rel}${w(minus_)}` : `${w(minus_)}${rel === ">" ? "<" : rel === "<" ? ">" : "="}${w(plus_)}`;
}

const weight = (r: Ring) => r.size * 10 + slotsOf(r).length * 4 + termsOfRing(r).reduce((s, t) => s + t.powers.reduce((p, x) => p + x, 0), 0) + (slotsOf(r).some((s) => s > LETTERS) ? 40 : 0);
export const uniqueRings = (list: readonly Ring[]): Ring[] => list.filter((r, i) => list.findIndex((q) => same(q, r)) === i).sort((a, b) => weight(a) - weight(b));

/**
 * Conditions on the letters that hold in `inside` and in none of `outside`.
 * Each item of the answer is a list that holds together; null when the known expressions can't tell them apart.
 */
export function describe(W: World, tests: readonly Ring[], inside: readonly Env[], outside: readonly Env[]): { signs: { test: Ring; sign: 1 | -1 }[] }[] | null {
  if (!outside.length) return [{ signs: [] }];
  const signs = (env: Env) => tests.map((t) => Math.sign(W.valueOf(t, env)));
  const [ins, outs] = [inside.map(signs), outside.map(signs)];
  // one list for everything, when the signs that are the same everywhere are enough
  const common = tests.map((_, i) => i).filter((i) => ins[0][i] && ins.every((row) => row[i] === ins[0][i]));
  const apart = (row: number[], list: readonly number[]) => list.some((i) => row[i] !== ins[0][i]);
  if (outs.every((row) => apart(row, common))) {
    let use = common;
    for (const i of [...common].reverse()) { const less = use.filter((j) => j !== i); if (outs.every((row) => apart(row, less))) use = less; }
    return [{ signs: use.map((i) => ({ test: tests[i], sign: ins[0][i] as 1 | -1 })) }];
  }
  const left = new Set(ins.keys());
  const out: { signs: { test: Ring; sign: 1 | -1 }[] }[] = [];
  while (left.size) {
    if (out.length >= 4) return null;
    const start = ins[[...left][0]];
    let use = tests.map((_, i) => i).filter((i) => start[i]);
    const fits = (row: number[], list: readonly number[]) => list.every((i) => row[i] === start[i]);
    if (outs.some((row) => fits(row, use))) return null;
    // the complicated ones are dropped first
    for (const i of [...use].reverse()) {
      const less = use.filter((j) => j !== i);
      if (!outs.some((row) => fits(row, less))) use = less;
    }
    for (const k of [...left]) if (fits(ins[k], use)) left.delete(k);
    out.push({ signs: use.map((i) => ({ test: tests[i], sign: start[i] as 1 | -1 })) });
  }
  return out;
}
export const writeRegion = (W: World, region: NonNullable<ReturnType<typeof describe>>): string =>
  region.map((r) => joinBounds(r.signs.map((s) => writeSign(W, s.test, s.sign))).join(",\\ ")).join("\\quad \\text{או}\\quad ");
/** a > 0 and a < 1 are written 0 < a < 1. */
function joinBounds(list: string[]): string[] {
  const out = [...list];
  for (let i = 0; i < out.length; i++) {
    const low = /^([a-z])>(.+)$/.exec(out[i]);
    const j = low ? out.findIndex((x) => x.startsWith(`${low[1]}<`)) : -1;
    if (!low || j < 0) continue;
    out[i] = `${low[2]}<${low[1]}<${out[j].slice(2)}`;
    out.splice(j, 1);
    i = -1;
  }
  return out;
}

/** The value of one letter for which r = 0, when r is of the first degree in it. */
export function solveLetter(W: World, r: Ring): { slot: number; value: Frac }[] {
  const out: { slot: number; value: Frac; cost: number }[] = [];
  for (const slot of slotsOf(r).filter((s) => s <= LETTERS)) {
    if (slotsOf(r).some((s) => s !== slot && W.depends(s, slot))) continue;
    const cs = byPower(r, slot);
    const frac = (n: Ring): Frac => ({ n, d: ONE });
    if (cs.length === 2) {
      const value = W.div(frac(stretch(cs[0], -1)), frac(cs[1]));
      out.push({ slot, value, cost: (asNumber(cs[1]) === null ? 20 : 0) + weight(value.n) + slot / 10 });
    } else if (cs.length === 3 && nothing(cs[1])) {
      const value = W.sqrt(W.div(frac(stretch(cs[0], -1)), frac(cs[2])), true);
      out.push({ slot, value, cost: 60 }, { slot, value: W.times(value, -1), cost: 60 });
    }
  }
  out.sort((a, b) => a.cost - b.cost);
  if (!out.length) return [];
  // both signs of a root, or the simplest single value
  return out[0].cost === 60 ? out.filter((x) => x.slot === out[0].slot) : [out[0]];
}
export const difference = (a: Frac, b: Frac, W: World): Ring => { const d = W.sub(a, b); return plus(d.n, new Map()); };
