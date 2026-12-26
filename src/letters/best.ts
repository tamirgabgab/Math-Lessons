import type { Env } from "../investigate/expr";
import { Notes, NoWay, tex } from "../steps/common";
import { exists, solveFor } from "./solve";
import { niceSamples } from "./cases";
import { ONE, type Frac, type World } from "./world";

export interface Best { value: Frac; best: Frac; env: Env; inside: Env[] }

/** (S²)' and not S²' */
const mark = (name: string) => (name.includes("^") ? `\\left(${name}\\right)` : name);
/**
 * The largest or the smallest value of an expression with letters, for one of them (slot 0 is x).
 * `holds` says which values of that letter belong to the question. Which of the suspects wins is decided on samples
 * of the other letters, and the reason is written with the second derivative, or with its sign on both sides.
 */
export function bestIn(W: World, A: Frac, slot: number, samples: readonly Env[], goal: "max" | "min", notes: Notes, { name, holds }: { name: string; holds: (env: Env) => boolean }): Best[] {
  const x = tex(W.nameOf(slot));
  const D = W.derive(A, slot);
  notes.say(`גוזרים לפי $${x}$. שאר האותיות הן מספרים קבועים`, `${mark(name)}'=${W.tex(D)}`);
  if (W.isZero(D)) throw new NoWay("הביטוי קבוע, ולכן אין לו מקסימום או מינימום");
  notes.say("משווים לאפס", `${W.tex({ n: D.n, d: ONE })}=0`);
  const suspects = solveFor(W, D.n, slot, notes);
  const others = W.letters.filter((_, i) => i + 1 !== slot);
  const envs = [...niceSamples(others).slice(0, 40), ...samples.filter((_, i) => i % Math.ceil(samples.length / 20) === 0)];
  const [from, to] = [-40, 40];
  const value = (env: Env, t: number) => W.at(A, { ...env, [x]: t });
  const winners = new Map<number, Env[]>();
  const bad = new Set<number>();
  for (const env of envs) {
    const free = Object.fromEntries(others.map((l) => [l, env[l]]));
    const scale = Math.max(1, ...Object.values(free).map(Math.abs));
    const grid = Array.from({ length: 160 }, (_, i) => from * scale / 20 + ((to - from) * scale * (i + 0.5)) / 20 / 160).filter((t) => holds({ ...free, [x]: t }) && Number.isFinite(value(free, t)));
    if (grid.length < 8) continue;
    const top = grid.reduce((a, b) => ((goal === "max" ? value(free, b) > value(free, a) : value(free, b) < value(free, a)) ? b : a));
    suspects.forEach((z, i) => {
      const t = exists(W, z, free) ? W.at(z.value, free) : NaN;
      if (!Number.isFinite(t) || !holds({ ...free, [x]: t })) return;
      const y = value(free, t);
      const wins = goal === "max" ? y >= value(free, top) - 1e-9 * (1 + Math.abs(y)) : y <= value(free, top) + 1e-9 * (1 + Math.abs(y));
      if (wins) winners.set(i, [...(winners.get(i) ?? []), free]); else bad.add(i);
    });
  }
  if (!winners.size) throw new NoWay(`אין ל-$${x}$ ערך כזה: ${bad.size ? "בנקודה החשודה זה לא הערך הקיצוני בכל התחום" : "אף פתרון לא נמצא בתחום"}`);
  const kept = W.samples;
  return suspects.flatMap((z, i) => {
    const inside = winners.get(i);
    if (!inside) { notes.aside(bad.has(i) ? "לא זה הערך שמחפשים" : "לא בתחום של השאלה, ולכן נפסל", `${x}=${W.tex(z.value)}\\ \\times`); return []; }
    W.samples = inside;
    const best = W.clean(W.put(A, slot, z.value));
    let why = false;
    try {
      const second = W.put(W.derive(D, slot), slot, z.value);
      const s = [W.sign(second.n), W.sign(second.d)];
      if (s[0] && s[1] && s[0] * s[1] === (goal === "max" ? -1 : 1)) {
        notes.aside(`בודקים עם הנגזרת השנייה: ${goal === "max" ? "שלילית, ולכן מקסימום" : "חיובית, ולכן מינימום"}`, `${mark(name)}''\\left(${W.tex(z.value)}\\right)=${W.tex(W.clean(second))}${goal === "max" ? "<" : ">"}0`);
        why = true;
      }
    } catch (e) { if (!(e instanceof NoWay)) throw e; }
    if (!why) notes.tell(goal === "max" ? `לפני $${x}=${W.tex(z.value)}$ הנגזרת חיובית ואחריו שלילית, ולכן זה **מקסימום**.` : `לפני $${x}=${W.tex(z.value)}$ הנגזרת שלילית ואחריו חיובית, ולכן זה **מינימום**.`);
    notes.aside("מציבים ומקבלים", `${mark(name)}\\left(${W.tex(z.value)}\\right)=${W.tex(best)}`);
    W.samples = kept;
    return [{ value: z.value, best, env: inside[0], inside }];
  });
}
