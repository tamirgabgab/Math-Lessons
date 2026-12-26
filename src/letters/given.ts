import { num, type Env } from "../investigate/expr";
import { Notes, NoWay, tex } from "../steps/common";
import { ALL, solveIt } from "../steps/equation";
import { asNumber, degreeIn, type Ring } from "../steps/ring";
import { exists, solveFor } from "./solve";
import { byPower, factorRing, LETTERS, ONE, slotsOf, type Frac, type World } from "./world";

const frac = (n: Ring, d: Ring = ONE): Frac => ({ n, d });
/** π before the letters, and a root after them. */
const first = (W: World, r: Ring) => (slotsOf(r).some((s) => W.atomAt(s)?.kind === "const") ? 1 : slotsOf(r).some((s) => W.atomAt(s)) ? -1 : 0);
/** 6(a − b)² rather than the open form, when there are factors. */
export function pretty(W: World, f: Frac): string {
  const { c, factors } = factorRing(f.n);
  if (asNumber(f.n) !== null || (factors.length < 2 && !factors.some((x) => x.power > 1))) return W.tex(f);
  const d = W.numberOf({ n: ONE, d: f.d });
  if (d === null) return W.tex(f);
  const top = [...factors].sort((a, b) => a.base.size - b.base.size || first(W, b.base) - first(W, a.base)).map(({ base, power }) => { const word = W.tex(frac(base)); const s = /\\[a-z]+$/.test(word) ? `${word} ` : word; const box = base.size > 1 ? `\\left(${s}\\right)` : s; return power > 1 ? `${box}^{${power}}` : box; }).join("");
  const k = c * d;
  const low = Math.round(1 / Math.abs(d));
  const front = Number.isInteger(k) ? (k === 1 ? "" : k === -1 ? "-" : String(k)) : "";
  return Number.isInteger(k) ? `${front}${top}` : `${c < 0 ? "-" : ""}\\frac{${Math.abs(c) === 1 ? "" : Math.abs(c)}${top}}{${low}}`;
}

export interface Value { tex: string; at: (env: Env) => number }
/** A = B for one letter. The solutions may hold the other letters. */
export function solveGiven(W: World, A: Frac, B: Frac, letter: string, notes: Notes, what = "השטח נתון"): Value[] {
  const slot = W.slot(letter);
  const alone = !slotsOf(A.n).concat(slotsOf(A.d), slotsOf(B.n), slotsOf(B.d)).some((s) => s && s <= LETTERS && s !== slot) && ![A, B].some((f) => W.letters.some((l) => l !== letter && W.usesF(f, W.slot(l))));
  notes.aside(`${what}, ולכן מקבלים משוואה עם $${letter}$`, `${pretty(W, A)}=${W.tex(B)}`);
  // c·(base)^{p/2} = B
  const power = asPower(W, A, slot);
  if (power && (power.half % 2 === 1 || (degreeIn(power.base, slot) === 1 && power.half > 4))) {
    const right = W.div(B, power.c);
    const [n, p] = [W.numberOf(right), power.half];
    const box = W.tex(frac(power.base));
    const wide = power.base.size > 1 ? `\\left(${box}\\right)` : box;
    const root = rootOf(W, right, p);
    const linear = degreeIn(power.base, slot) === 1 ? byPower(power.base, slot) : null;
    if (root && (n !== null || linear)) {
      notes.aside("מבודדים את החזקה", `${wide}^{${p % 2 ? `\\frac{${p}}{2}` : p / 2}}=${W.tex(right)}`);
      const even = p % 4 === 0;
      if (n !== null && n < 0 && (p % 2 || even)) { notes.tell(p % 2 ? "הצד השמאלי לא יכול להיות שלילי, ולכן אין פתרון." : "חזקה זוגית לא יכולה להיות שלילית, ולכן אין פתרון."); return []; }
      notes.aside(p % 2 ? `מעלים בחזקת $\\frac{2}{${p}}$` : `מוציאים שורש מסדר ${p / 2}`, `${box}=${even ? "\\pm " : ""}${root.tex}`);
      const out: Value[] = [];
      for (const k of even ? [1, -1] : [1]) {
        if (linear) {
          // (root − b)/a
          const [b0, a0] = linear.map((c) => frac(c));
          const signed = k < 0 ? (root.tex.startsWith("-") ? root.tex.slice(1) : `-${root.tex}`) : root.tex;
          let t: string;
          if (root.exact) t = W.tex(W.div(W.sub(W.times(root.exact, k), b0), a0));
          else {
            const lead = W.numberOf(a0);
            const flip = lead !== null && lead < 0;
            const front = flip ? b0 : W.times(b0, -1);
            const back = flip ? (signed.startsWith("-") ? signed.slice(1) : `-${signed}`) : signed;
            const top = W.isZero(front) ? back : `${W.tex(front)}${back.startsWith("-") ? "" : "+"}${back}`;
            t = lead !== null && Math.abs(lead) === 1 ? top : `\\frac{${top}}{${W.tex(flip ? W.times(a0, -1) : a0)}}`;
          }
          const at = (env: Env) => (k * root.at(env) - W.at(b0, env)) / W.at(a0, env);
          const near = !root.exact && n !== null && W.numberOf(b0) !== null && W.numberOf(a0) !== null ? `\\approx ${Number(at({}).toFixed(4))}` : "";
          if (box !== tex(W.nameOf(slot)) || near) notes.aside("ומכאן", `${letter}=${t}${near}`);
          out.push({ tex: t, at });
        } else {
          const found = solveIt(W.write(frac(power.base)), num(k * root.at({})), letter, notes);
          if (found !== ALL) out.push(...found.map((r) => ({ tex: tex(r.expr), at: () => r.value })));
        }
      }
      return out;
    }
  }
  if (alone) {
    const before = notes.steps.length;
    const found = solveIt(W.write(A), W.write(B), letter, notes);
    if (found === ALL) throw new NoWay(`הגודל הנתון לא תלוי ב-$${letter}$`);
    // the equation is already written
    if (notes.steps[before]?.latex === notes.steps[before - 1]?.latex) notes.steps.splice(before, 1);
    return found.map((r) => ({ tex: tex(r.expr), at: () => r.value }));
  }
  return solveFor(W, W.sub(A, B).n, slot, notes).map((z) => ({ tex: W.tex(z.value), at: (env) => (exists(W, z, env) ? W.at(z.value, env) : NaN) }));
}
/** r^{2/half} for a number times whole powers: 2∛4, or 6b for 216b³. */
function rootOf(W: World, r: Frac, half: number): { tex: string; exact: Frac | null; at: (env: Env) => number } | null {
  const order = half % 2 ? half : half / 2;
  const square = half % 2 ? W.mul(r, r) : r;
  const [top, low] = [factorRing(square.n), factorRing(square.d)];
  const all = [...top.factors, ...low.factors.map((f) => ({ ...f, power: -f.power }))];
  if (all.some((f) => f.power % order) || (order % 2 === 0 && all.length)) return null;
  const letters = all.reduce((s, f) => W.mul(s, W.pow(frac(f.base), f.power / order)), W.one);
  // m/d under the root is ᵒ√(m·d^{o−1})/d
  const [m, d] = [Math.abs(top.c), Math.abs(low.c)];
  let under = m * d ** (order - 1);
  if (!Number.isSafeInteger(under)) return null;
  let out = 1;
  for (let q = 2; q ** order <= under; q++) while (under % q ** order === 0) { under /= q ** order; out *= q; }
  const sign = half % 2 === 0 && order % 2 && top.c * low.c < 0 ? -1 : 1;
  const front = W.mul(letters, W.div(W.num(sign * out), W.num(d)));
  const at = (env: Env) => W.at(front, env) * under ** (1 / order);
  if (under === 1) return { tex: W.tex(front), exact: front, at };
  const radical = `\\sqrt${order === 2 ? "" : `[${order}]`}{${under}}`;
  const [up, down] = [W.tex(frac(front.n)), W.tex(frac(front.d))];
  const line = `${up === "1" ? "" : up === "-1" ? "-" : `${up}`}${radical}`;
  return { tex: down === "1" ? line : `\\frac{${line}}{${down}}`, exact: null, at };
}
/** A = c·baseᵖ, where only the base holds the letter. `half` is 2p, so that a root counts too. */
function asPower(W: World, A: Frac, slot: number): { c: Frac; base: Ring; half: number } | null {
  if (W.uses(A.d, slot)) return null;
  const { c, factors } = factorRing(A.n);
  let base: Ring | null = null;
  let half = 0;
  let rest = W.div(W.num(c), frac(A.d));
  for (const f of factors) {
    if (!W.uses(f.base, slot)) { rest = W.mul(rest, W.pow(frac(f.base), f.power)); continue; }
    const s = slotsOf(f.base);
    const atom = f.base.size === 1 && s.length === 1 ? W.atomAt(s[0]) : null;
    if (atom && atom.kind !== "sqrt") return null;
    const own = atom ? atom.inner!.n : f.base;
    if (base && !W.equal(frac(base), frac(own))) return null;
    if (slotsOf(own).some((q) => q > LETTERS)) return null;
    base = own;
    half += atom ? f.power : 2 * f.power;
  }
  return base && half > 2 ? { c: rest, base, half } : null;
}

