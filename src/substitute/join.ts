import { lettersIn } from "../calc/read";
import { readParts, withoutColors, write } from "../math/parts";
import { pieces } from "../units/formula";
import { equationOf, opening, readFormula, substituted, type Read, type Value } from "./substitute";

/** One equation dropped on another: y=2x+1 on x²+y²=10 is x²+(2x+1)²=10. Pure. */

/** What an equation says about letters that the other one has: y=2x+1, 2x+1=y, or x=2, y=3. null: it isn't only that. */
function given(latex: string, letters: readonly string[]): Map<string, Value> | null {
  const out = new Map<string, Value>();
  for (const row of pieces(readParts(withoutColors(latex)))) {
    const sides = equationOf(write(row))?.sides;
    const at = sides?.findIndex(({ e }, i) => e.t === "var" && letters.includes(e.name) && !lettersIn(sides[1 - i].e).includes(e.name)) ?? -1;
    if (at < 0) return null;
    const name = lettersIn(sides![at].e)[0];
    // x=2, x=3 is two answers, and not one
    if (out.has(name)) return null;
    out.set(name, sides![1 - at]);
  }
  return out.size ? out : null;
}

const flat = (tex: string) => tex.replace(/\\left|\\right|[\s{}]/g, "");

/** The lines that go under the equation that something was dropped on, or null when neither of them can be put in the other. `open`: also the line where it's multiplied out. */
export function joined(dropped: string, on: string, open = false): string[] | null {
  if (flat(dropped) === flat(on)) return null;
  for (const [from, to] of [[dropped, on], [on, dropped]]) {
    try {
      const latex = withoutColors(to);
      const read: Read = equationOf(latex) ?? readFormula(latex);
      const values = given(from, read.letters);
      if (!values) continue;
      const line = substituted(read, values).line;
      const next = open ? opening(read, values) : null;
      return next && flat(next) !== flat(line) ? [line, next] : [line];
    } catch {
      // the other way around may still work
    }
  }
  return null;
}
