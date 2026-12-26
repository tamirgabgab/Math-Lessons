import type { Env } from "../investigate/expr";
import { Notes, NoWay, tex } from "../steps/common";
import { asNumber, degreeIn, evenIn, nothing, plus, stretch, times, type Ring } from "../steps/ring";
import { byPower, factorRing, ONE, slotsOf, type Frac, type World } from "./world";

/** A solution written with letters. It exists only for some of their values. */
export interface Zero {
  value: Frac;
  /** What must not be negative for it to exist, for example the discriminant. */
  needs: Ring[];
}
const frac = (n: Ring): Frac => ({ n, d: ONE });

/** All the solutions of r = 0 for one letter (slot 0 is x). The way is written in `notes`. */
export function solveFor(W: World, r0: Ring, slot: number, notes: Notes): Zero[] {
  const name = tex(W.nameOf(slot));
  const out: Zero[] = [];
  const add = (value: Frac, needs: Ring[] = []) => { if (!out.some((z) => W.equal(z.value, value))) out.push({ value, needs }); };
  const write = (r: Ring) => tex(W.writeRing(r, [slot]));
  const { factors } = factorRing(r0);
  const live = factors.filter((f) => W.uses(f.base, slot));
  // e^x is never zero, and a letter that multiplies everything doesn't matter
  const isExp = (r: Ring) => r.size === 1 && W.atomAt(slotsOf(r)[0])?.kind === "exp";
  const real = live.filter((f) => !isExp(f.base));
  if (live.length > real.length) notes.tell(`$${live.filter((f) => isExp(f.base)).map((f) => write(f.base)).join(",\\ ")}$ חיובי תמיד ולא מתאפס.`);
  // a pair of roots ±a is written together
  const pair = real.length === 2 && real.every((f) => f.power === 1 && degreeIn(f.base, slot) === 1 && f.base.size === 2) ? times(real[0].base, real[1].base) : null;
  if (pair && evenIn(pair, slot) && slotsOf(pair).filter((s) => W.depends(s, slot)).length === 1) {
    one(pair);
    return out;
  }
  if (real.length > 1) notes.say("מפרקים לגורמים, וכל גורם יכול להתאפס", `${real.map((f) => (f.base.size > 1 ? `\\left(${write(f.base)}\\right)` : write(f.base)) + (f.power > 1 ? `^{${f.power}}` : "")).join(" ")}=0`);
  for (const f of real) one(f.base);
  return out;

  function one(b: Ring): void {
    const on = slotsOf(b).filter((s) => W.depends(s, slot));
    if (on.length === 1 && on[0] === slot) return polynomial(b);
    if (on.length === 1) {
      const a = W.atomAt(on[0])!;
      const u = tex(a.expr);
      if (a.kind === "sqrt" && b.size === 1) {
        notes.say("השורש מתאפס כאשר מה שבתוכו מתאפס", `${W.tex(a.inner!)}=0`);
        return deeper(a.inner!, []);
      }
      for (const z of quadratic(b, on[0], u)) {
        const inner = a.inner!;
        if (a.kind === "exp") {
          const n = W.numberOf(z.value);
          if (n !== null && n <= 0) { notes.tell(`$${u}$ חיובי תמיד, ולכן $${u}=${W.tex(z.value)}$ לא נותן פתרון.`); continue; }
          const ln = W.ln(z.value);
          notes.say("לוקחים $\\ln$ משני הצדדים", `${W.tex(inner)}=${W.tex(ln)}`);
          deeper(W.sub(inner, ln), [...z.needs, ...signs(z.value)]);
        } else if (a.kind === "ln") {
          const e = W.exp(z.value);
          notes.say("לפי הגדרת הלוגריתם", `${W.tex(inner)}=${W.tex(e)}`);
          deeper(W.sub(inner, e), z.needs);
        } else if (a.kind === "sqrt") {
          const square = W.mul(z.value, z.value);
          notes.say("מעלים בריבוע", `${W.tex(inner)}=${W.tex(square)}`);
          deeper(W.sub(inner, square), [...z.needs, ...signs(z.value)]);
        } else throw new NoWay("משוואה עם ערך מוחלט ואותיות לא נפתרת כאן");
      }
      return;
    }
    const root = on.find((s) => W.atomAt(s)?.kind === "sqrt");
    if (on.length === 2 && root !== undefined && on.includes(slot) && degreeIn(b, root) === 1) {
      const [p, q] = byPower(b, root);
      const inner = W.atomAt(root)!.inner!.n;
      notes.say("מבודדים את השורש", `${asNumber(q) === 1 ? "" : `\\left(${write(q)}\\right)`}${tex(W.nameOf(root))}=${write(stretch(p, -1))}`);
      const left = times(times(q, q), inner);
      notes.say("מעלים בריבוע. בסוף צריך לבדוק את הפתרונות", `${write(left)}=${write(times(p, p))}`);
      for (const z of solveFor(W, plus(times(p, p), left, -1), slot, notes)) add(z.value, z.needs);
      return;
    }
    throw new NoWay(`המשוואה $${write(b)}=0$ לא נפתרת בדרך אלגברית`);
  }
  function deeper(f: Frac, needs: Ring[]) {
    for (const z of solveFor(W, f.n, slot, notes)) add(z.value, [...z.needs, ...needs]);
  }
  /** Below zero for every value of the letters in this case. */
  function negative(f: Frac): boolean {
    const [a, b] = [W.sign(f.n), W.sign(f.d)];
    return !!a && !!b && a * b < 0;
  }
  function signs(f: Frac): Ring[] {
    const r = times(f.n, f.d);
    return asNumber(r) === null ? [r] : [];
  }
  function polynomial(b: Ring) {
    if (degreeIn(b, slot) > 2) {
      // a quadratic in x²
      const cs = byPower(b, slot);
      if (cs.length !== 5 || !evenIn(b, slot)) throw new NoWay(`המשוואה $${write(b)}=0$ לא נפתרת בדרך אלגברית`);
      const [C, , B, , A] = cs;
      const D = plus(times(B, B), times(A, C), -4);
      notes.say(`משוואה ריבועית ב-$${name}^2$`, `${name}^2=${formula(A, B, D)}`);
      const s = W.sqrt(frac(D), true);
      for (const k of [1, -1] as const) {
        const t = W.clean(W.div(W.add(frac(stretch(B, -1)), s, k), frac(stretch(A, 2))));
        const x = W.sqrt(t, true);
        notes.aside("אם הריבוע חיובי, יש שני פתרונות", `${name}=\\pm ${W.tex(x)}`);
        add(x, [D, ...signs(t)]);
        add(W.times(x, -1), [D, ...signs(t)]);
      }
      return;
    }
    for (const z of quadratic(b, slot, name)) add(z.value, z.needs);
  }
  /** Of the first or the second degree in the slot; `shown` is how the unknown is written. */
  function quadratic(b: Ring, s: number, shown: string): Zero[] {
    const cs = byPower(b, s);
    if (cs.length === 2) {
      const value = W.clean(W.div(frac(stretch(cs[0], -1)), frac(cs[1])));
      notes.say("מבודדים את הנעלם", `${shown}=${W.tex(value)}`);
      return [{ value, needs: [] }];
    }
    if (cs.length !== 3) throw new NoWay(`המשוואה $${write(b)}=0$ לא נפתרת בדרך אלגברית`);
    const [C, B, A] = cs;
    if (nothing(B)) {
      const q = W.div(frac(stretch(C, -1)), frac(A));
      notes.say("מבודדים את הריבוע", `${shown}^{2}=${W.tex(q)}`);
      const n = W.numberOf(q);
      if ((n !== null && n < 0) || negative(q)) { notes.tell("ריבוע לא יכול להיות שלילי, ולכן אין כאן פתרון."); return []; }
      const root = W.clean(W.sqrt(q, true));
      const sum = root.n.size > 1 && asNumber(root.d) !== null;
      notes.say("שני פתרונות", `${shown}=\\pm ${sum ? `\\left(${W.tex(root)}\\right)` : W.tex(root)}`);
      return [{ value: root, needs: signs(q) }, { value: W.times(root, -1), needs: signs(q) }];
    }
    const D = plus(times(B, B), times(A, C), -4);
    const n = asNumber(D);
    notes.say("נוסחת השורשים", `${shown}=${formula(A, B, D)}`);
    if ((n !== null && n < 0) || negative(frac(D))) { notes.tell(`הדיסקרימיננטה שלילית: $${W.tex(frac(D))}<0$. לכן אין כאן פתרון.`); return []; }
    const root = W.sqrt(frac(D), true);
    const two = ([1, -1] as const).map((k) => W.clean(W.div(W.add(frac(stretch(B, -1)), root, k), frac(stretch(A, 2)))));
    notes.say("הפתרונות", two.map((v) => `${shown}=${W.tex(v)}`).join("\\ ,\\quad "));
    return two.map((value) => ({ value, needs: n === null ? [D] : [] }));
  }
  function formula(A: Ring, B: Ring, D: Ring) {
    const minusB = nothing(B) ? "" : W.tex(frac(stretch(B, -1)));
    return `\\frac{${minusB}\\pm\\sqrt{${W.tex(frac(D))}}}{${W.tex(frac(stretch(A, 2)))}}`;
  }
}

/** Is the solution there for these values of the letters? */
export const exists = (W: World, z: Zero, env: Env): boolean => Number.isFinite(W.at(z.value, env)) && z.needs.every((n) => W.valueOf(n, env) >= -1e-9);
