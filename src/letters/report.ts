import type { GraphSeed } from "../graph/seed";
import { evaluate, toLatex, type Env, type Expr } from "../investigate/expr";
import { COLORS, type Skeleton } from "../probability/shapes";
import { tex, type Notes, type Solved } from "../steps/common";
import { drawSketch, windowOf, type Sketch } from "../study/sketch";
import type { Condition } from "./cases";
import { plainText } from "./plain";
import { inX, writeEnv } from "./study";
import type { Found } from "./system";
import type { World } from "./world";

export interface FoundFunction extends Solved {
  question: string;
  /** The function after the letters were found, one for every solution. */
  functions: { latex: string; values: string }[];
  sketch: Skeleton[];
  seed: GraphSeed;
}
/** One solution: the letters, an example of them, the function and what was seen when it was checked. */
export interface GoodLetters { found: Found; env: Env; g: Expr; kinds: readonly string[] }

/** The end of finding letters: the functions, a drawing with the given points, and a graph. */
export function report(o: {
  W: World; f: Expr; v: string; name: string; letters: readonly string[]; assumed: readonly Condition[];
  given: readonly string[]; good: readonly GoodLetters[]; points: readonly { x: Expr; y: Expr }[];
  value: (env: Env) => (x: number) => number; verified: boolean; notes: Notes; /** Places that the drawing has to show. */ ends?: readonly number[];
}): FoundFunction {
  const { W, f, v, name, letters, good, points, notes } = o;
  const head = name === "y" ? "y" : `${name}(${v})`;
  const functions = good.map((s) => ({ values: valuesTex(W, letters, s.found), latex: `${head}=${tex(s.g)}` }));
  good.forEach((s, i) => {
    notes.aside(good.length > 1 ? `פתרון ${i + 1}` : "הפרמטרים", functions[i].values);
    notes.aside("הפונקציה", functions[i].latex);
    if (s.kinds.length) notes.tell(`בדיקה: ${s.kinds.join(", ")}.`);
  });
  const free = letters.filter((l) => good.every((s) => !s.found.has(W.slot(l))));
  if (free.length) notes.tell(`${free.length > 1 ? "הפרמטרים" : "הפרמטר"} $${free.join(", ")}$ ${free.length > 1 ? "נשארו חופשיים" : "נשאר חופשי"}: הנתונים לא קובעים ${free.length > 1 ? "אותם" : "אותו"}.`);
  const { env, g } = good[0];
  const shape: Sketch = {
    curves: [{ f: o.value(env), color: COLORS.sets[0] }],
    points: points.map((p) => ({ x: evaluate(p.x, env), y: evaluate(p.y, env), label: `(${plainText(p.x)}, ${plainText(p.y)})`, color: COLORS.sets[1] })),
  };
  shape.box = windowOf(shape, o.ends);
  const known = o.assumed.map((c) => c.latex).join(",\\ ");
  return {
    question: `נתונה הפונקציה $\\displaystyle ${head}=${tex(f)}$${known ? `, כאשר $${known}$` : ""}.\n${o.given.map((t) => `- ${t}.`).join("\n")}\nמצא את ${letters.length > 1 ? "הפרמטרים" : "הפרמטר"} $${letters.join(", ")}$.`,
    steps: notes.steps,
    answer: functions.map((s) => s.values).join("\\ \\lor\\ "),
    verified: o.verified,
    ...(free.length ? { note: `בציור: $${writeEnv(Object.fromEntries(free.map((l) => [l, env[l]])))}$.` } : {}),
    functions,
    sketch: drawSketch(shape),
    seed: {
      expressions: [
        ...free.map((l) => ({ latex: `${l}=${env[l]}`, slider: { min: -5, max: 5, step: 0.1, caption: `הפרמטר ${l}` } })),
        { latex: `${/^[fgh]$/.test(name) ? `${name}\\left(x\\right)` : "y"}=${inX(g, v)}`, color: "#2d70b3" },
        ...points.map((p) => ({ latex: `\\left(${toLatex(p.x)},${toLatex(p.y)}\\right)`, color: "#c74440" })),
      ],
      bounds: shape.box,
    },
  };
}
/** a=2, b=-1 */
export const valuesTex = (W: World, letters: readonly string[], found: Found) => letters.filter((l) => found.has(W.slot(l))).map((l) => `${l}=${W.tex(found.get(W.slot(l))!)}`).join(",\\ ");
