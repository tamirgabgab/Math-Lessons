import type { Exercise } from "../types";
import algebra from "./algebra";
import analytic from "./analytic";
import calculus from "./calculus";
import complex from "./complex";
import geometry from "./geometry";
import { dice, type Made, type Makers } from "./make";
import powers from "./powers";
import probability from "./probability";
import sequences from "./sequences";
import space from "./space";
import statistics from "./statistics";
import trig from "./trig";
import vectors from "./vectors";

/** The exercises that can be asked again with other numbers, by their id. */
export const MAKERS: Makers = { ...algebra, ...sequences, ...probability, ...geometry, ...trig, ...calculus, ...powers, ...analytic, ...space, ...vectors, ...complex, ...statistics };

export const hasSimilar = (id: string) => id in MAKERS;

/** An exercise like this one: other numbers, and the solution calculated for them. Null when it has no such version. */
export function similar(e: Exercise, not: readonly string[] = [], random: () => number = Math.random): (Exercise & Pick<Made, "check">) | null {
  const make = MAKERS[e.id];
  if (!make) return null;
  const d = dice(random);
  let last: Made | null = null;
  for (let i = 0; i < 4000; i++) {
    const made = make(d);
    if (!made || made.question === e.question) continue;
    last = made;
    // a question that was already shown comes back only when there is no other
    if (!not.includes(made.question)) break;
  }
  return last && { ...e, ...last };
}
