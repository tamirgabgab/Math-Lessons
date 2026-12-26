import type { Env, Expr } from "../investigate/expr";
import { Notes, NoWay } from "../steps/common";
import { degreeIn, type Ring } from "../steps/ring";
import { solveFor } from "./solve";
import { factorRing, LETTERS, ONE, slotRing, slotsOf, type Frac, type World } from "./world";

/** An equation between the letters: the value is zero. */
export interface Equation { value: Frac; name: string }
/** One solution: the letters that were found, by their slots. The others stay free. */
export type Found = Map<number, Frac>;

const frac = (n: Ring): Frac => ({ n, d: ONE });

/** Finds letters one after the other, and writes the way. */
export function eliminate(W: World, equations: readonly Equation[], letters: readonly number[], notes: Notes): Found[] {
  const out: Found[] = [];
  const isExp = (r: Ring) => r.size === 1 && W.atomAt(slotsOf(r)[0])?.kind === "exp";
  const letterIn = (r: Ring) => letters.filter((s) => W.uses(r, s));
  const best = (b: Ring): { slot: number; cost: number } => {
    const all = letterIn(b).map((slot) => {
      const degree = degreeIn(b, slot);
      const inside = slotsOf(b).some((s) => s > LETTERS && W.depends(s, slot));
      const lead = degree === 1 && !inside ? [...b.keys()].filter((k) => k.split(",")[slot] !== "0") : [];
      const plain = lead.length === 1 && lead[0].split(",").every((p, i) => i === slot || p === "0");
      return { slot, cost: (inside ? 40 : degree === 1 ? (plain ? 0 : 15) : degree === 2 ? 25 : 60) + b.size };
    });
    return all.sort((x, y) => x.cost - y.cost || x.slot - y.slot)[0];
  };
  const go = (left: readonly Equation[], found: Found, depth: number): void => {
    if (depth > 12 || out.length > 12) throw new NoWay("המערכת של המשוואות מסובכת מדי");
    const live = left.filter((e) => !W.isZero(e.value));
    if (live.some((e) => !letterIn(e.value.n).length)) { notes.tell("קיבלנו שוויון לא נכון, ולכן **אין כאן פתרון**."); return; }
    if (!live.length) { out.push(found); return; }
    // the easiest equation, and the easiest letter in it
    const options = live.flatMap((e) => {
      const factors = factorRing(e.value.n).factors.map((f) => f.base).filter((b) => !isExp(b) && letterIn(b).length);
      return factors.length ? [{ e, factors, cost: Math.max(...factors.map((b) => best(b).cost)) + factors.length * 3 }] : [];
    }).sort((a, b) => a.cost - b.cost);
    if (!options.length) { notes.tell("השוויון לא מתקיים לאף ערך, ולכן **אין כאן פתרון**."); return; }
    let last: NoWay | null = null;
    for (const option of options) {
      const kept = notes.steps.length;
      const known = out.length;
      try { branch(live, option.e, option.factors, found, depth); return; } catch (err) {
        if (!(err instanceof NoWay)) throw err;
        last = err;
        notes.steps.splice(kept);
        out.splice(known);
      }
    }
    throw last!;
  };
  /** (b − 4)(b + 3), without a number in front of it: the product is compared with zero. */
  const product = (r: Ring) => factorRing(r).factors.map(({ base, power }) => {
    const s = W.tex(frac(base));
    const boxed = base.size > 1 ? `\\left(${s}\\right)` : s;
    return power > 1 ? `${boxed}^{${power}}` : boxed;
  }).sort((a, b) => Number(a.startsWith("\\left")) - Number(b.startsWith("\\left"))).join(" ");
  const branch = (live: readonly Equation[], e: Equation, factors: readonly Ring[], found: Found, depth: number) => {
    const rest = live.filter((x) => x !== e);
    if (factors.length > 1) notes.aside(`מפרקים לגורמים את ${e.name}. מכפלה מתאפסת כאשר אחד הגורמים מתאפס`, `${product(e.value.n)}=0`);
    for (const b of factors) {
      const { slot } = best(b);
      if (factors.length === 1 && b.size > 1) notes.aside(`פותרים את ${e.name}`, `${W.tex(frac(b))}=0`);
      const before = notes.steps.length;
      const zeros = solveFor(W, b, slot, notes);
      // "b = 4" and then "when b = 4" says it twice
      if (factors.length > 1 && zeros.length === 1 && notes.steps.length === before + 1) notes.steps.pop();
      for (const z of zeros) {
        if (zeros.length > 1 || factors.length > 1) notes.tell(`**כאשר $${W.tex(frac(slotRing(slot)))}=${W.tex(z.value)}$:**`);
        const put = (f: Frac) => W.put(f, slot, z.value);
        let next: Equation[];
        let more: Found;
        try {
          next = rest.map((x) => ({ ...x, value: put(x.value) }));
          more = new Map([...[...found].map(([s, f]) => [s, W.clean(put(f))] as const), [slot, z.value] as const]);
        } catch (err) {
          if (!(err instanceof NoWay)) throw err;
          notes.tell("הערך הזה לא מתאים: אחד הביטויים לא מוגדר.");
          continue;
        }
        next.forEach((x, i) => { if (!W.equal(x.value, rest[i].value)) notes.aside(`מציבים ב${x.name}`, W.isZero(x.value) ? "0=0\\ \\checkmark" : `${W.tex(x.value)}=0`); });
        for (const [s, f] of found) if (!W.equal(f, more.get(s)!)) notes.aside("ומכאן", `${W.tex(frac(slotRing(s)))}=${W.tex(more.get(s)!)}`);
        go(next, more, depth + 1);
      }
    }
  };
  go(equations, new Map(), 0);
  return out.filter((f, i) => out.findIndex((g) => g.size === f.size && [...g].every(([s, x]) => f.has(s) && W.equal(f.get(s)!, x))) === i);
}

/** The value of every letter, for a choice of the free ones. */
export function valuesOf(W: World, found: Found, letters: readonly string[], free: Env): Env {
  const env: Env = { ...free };
  for (const l of letters) { const f = found.get(W.slot(l)); if (f) env[l] = W.at(f, free); }
  return env;
}
/** The found letters in an expression. */
export function putAll(e: Expr, W: World, found: Found, letters: readonly string[]): Expr {
  const go = (x: Expr): Expr => {
    if (x.t === "var") { const f = letters.includes(x.name) ? found.get(W.slot(x.name)) : undefined; return f ? W.write(f) : x; }
    if (x.t === "neg") return { ...x, a: go(x.a) };
    if (x.t === "bin") return { ...x, a: go(x.a), b: go(x.b) };
    if (x.t === "call") return { ...x, args: x.args.map(go) };
    return x;
  };
  return go(e);
}
