import { bin, neg, num, variable } from "../investigate/expr";
import { tex } from "../steps/common";
import { type Line, lineOf, readPlain, slopeOf, tangentAt } from "../tangent/common";
import { rootAt, valueAt, type Fun } from "../study/base";
import type { DesmosItem } from "./list";
import { functionsOf, isOpen, type View } from "./points";
import type { GraphSeed } from "./seed";
import { boardRows } from "./toBoard";

/** A tangent or a normal that was put on a graph by a click. Desmos moves the point along the function, and the line goes with it. Pure. */

export interface GraphTangent {
  n: number;
  normal: boolean;
  /** y=ax²: the function that it's on, as it was when the point was put. */
  of: string;
}
/** What is seen of the graph, and in it the place that was clicked. */
export type Seen = View & { ymin?: number; ymax?: number };

const r = String.raw;
const COLOURS = ["#c74440", "#6042a6", "#fa7e19", "#000000"];
const id = (n: number, part: "f" | "x" | "p" | "line") => `tangent:${n}:${part}`;
const own = (items: readonly DesmosItem[], n: number, part: "f" | "x" | "line") => items.find((e) => e.id === id(n, part))?.latex;

function lineRow(n: number, normal: boolean): GraphSeed["expressions"][number] {
  const [x, f, d] = [`x_{t${n}}`, r`F_{t${n}}\left(x_{t${n}}\right)`, r`F_{t${n}}'\left(x_{t${n}}\right)`];
  return { id: id(n, "line"), color: COLOURS[(n - 1) % COLOURS.length], latex: normal ? r`\left(x-${x}\right)+${d}\left(y-${f}\right)=0` : r`y=${d}\left(x-${x}\right)+${f}` };
}

/** Every tangent that is on the graph. */
export const tangentsOf = (items: readonly DesmosItem[]): GraphTangent[] =>
  items.flatMap((e) => {
    const n = Number(/^tangent:(\d+):f$/.exec(e.id ?? "")?.[1]);
    const line = n && own(items, n, "line");
    return line ? [{ n, normal: line.endsWith("=0"), of: boardRows([{ id: "f", latex: e.latex!.replace(/^.*?=/, "y=") }])[0]?.letters ?? "" }] : [];
  });

/** Round steps for the point: about a hundredth of half the picture. */
const stepOf = ({ xmin, xmax }: View) => 10 ** Math.round(Math.log10((xmax - xmin) / 200));

/** The point and the line for a click at this place, on the function that is nearest to it. */
export function tangentOn(items: readonly DesmosItem[], view: Seen, at: { x: number; y: number }, normal: boolean): GraphSeed {
  const [w, h] = [view.xmax - view.xmin, (view.ymax ?? 0) - (view.ymin ?? 0) || view.xmax - view.xmin];
  const step = stepOf(view);
  const near = functionsOf(items, view).read.filter((x) => !x.constant).flatMap(({ id, f, within, limited }) => {
    let fun: Fun;
    try {
      fun = readPlain(`y=${tex(f)}`);
    } catch {
      return []; // g(x)=f(x)+1
    }
    const drawn = (x: number) => (!limited || (x >= within!.ends[0] && x <= within!.ends[1] && !isOpen(x, within))) && fun.defined(x);
    return Array.from({ length: 81 }, (_, i) => at.x + ((i - 40) / 40) * 0.06 * w)
      .filter(drawn)
      .map((x) => ({ id, fun, drawn, x, far: Math.hypot((x - at.x) / w, (fun.value(x) - at.y) / h) }));
  });
  const best = near.reduce<(typeof near)[number] | null>((a, b) => (a && a.far <= b.far ? a : b), null);
  if (!best || best.far > 0.06) throw new Error("אין כאן פונקציה שאפשר לקרוא. לוחצים על הקו של הפונקציה עצמו");
  const by = (s: number) => Number((Math.round(best.x / s) * s).toFixed(9));
  // a hand isn't exact: 1.06 was meant to be 1
  const round = Math.abs(by(5 * step) - best.x) < 1.5 * step ? by(5 * step) : by(step);
  const x0 = best.drawn(round) ? round : Number(best.x.toFixed(6));
  if (!Number.isFinite(valueAt(slopeOf(best.fun), "x", rootAt(x0)).value)) throw new Error("בנקודה הזאת אין נגזרת, ולכן אין משיק");
  const n = Math.max(0, ...tangentsOf(items).map((t) => t.n)) + 1;
  const source = items.find((e) => e.id === best.id)!.latex!;
  const head = /^\s*(?:y|[a-zA-Z](?:_(?:\{\w+\}|\w))?\s*(?:\\left)?\(\s*([a-z])\s*(?:\\right)?\))\s*=/.exec(source);
  const line = lineRow(n, normal);
  return {
    expressions: [
      { id: id(n, "f"), latex: `F_{t${n}}(${head?.[1] ?? "x"})=${source.slice(head?.[0].length ?? 0)}`, hidden: true },
      { id: id(n, "x"), latex: `x_{t${n}}=${x0}`, slider: { min: -1000, max: 1000, step } },
      { id: id(n, "p"), latex: r`\left(x_{t${n}},F_{t${n}}\left(x_{t${n}}\right)\right)`, color: line.color },
      line,
    ],
  };
}

export const otherLine = ({ n, normal }: GraphTangent): GraphSeed => ({ expressions: [lineRow(n, !normal)] });
export const withoutTangent = ({ n }: GraphTangent): GraphSeed => ({ expressions: [], removed: (["line", "p", "x", "f"] as const).map((part) => id(n, part)) });

/** The equation of the line for the board, where the point is now and with what the sliders have now. */
export function boardLine(items: readonly DesmosItem[], { n, normal }: GraphTangent): string {
  const x0 = rootAt(Number(own(items, n, "x")!.split("=")[1]));
  const { read } = functionsOf([...items, { id: "f", latex: own(items, n, "f")!.replace(/^F_\{t\d+\}/, "f") }], { xmin: x0.value - 1, xmax: x0.value + 1 });
  const found = read.find((x) => x.id === "f");
  if (!found) throw new Error("את הפונקציה של הישר הזה אי אפשר לקרוא");
  const g = readPlain(`y=${tex(found.f)}`);
  const { y0, line } = tangentAt(g, slopeOf(g), x0);
  const say = ({ m, b, expr }: Line) => `y${m.approx || b.approx ? "\\approx " : "="}${tex(expr)}`;
  if (!normal) return say(line);
  if (Math.abs(line.m.value) < 1e-10) return `x=${tex(x0.expr)}`;
  const m = valueAt(neg(bin("/", num(1), line.m.expr)), "x", x0);
  return say(lineOf(m, valueAt(bin("-", y0.expr, bin("*", m.expr, variable("x"))), "x", x0), "x"));
}
