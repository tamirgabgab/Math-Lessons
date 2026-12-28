import { evaluate, toLatex } from "../investigate/expr";
import { revolve, type RevolveAsk } from "../revolve/revolve";
import type { Root } from "../steps/sets";
import { number } from "../study/base";
import { solveArea } from "../tangent/area";
import { withoutBars } from "./bars";
import { desmosNumber, type GraphSeed } from "./seed";
import type { DesmosItem } from "./list";
import { functionsOf, meetings, type GraphFunction } from "./points";
import type { Seen } from "./tangent";

/** An area that was put on a graph by a click. The graph keeps the functions and the ends, so the panel reads everything from it. Pure. */

export interface GraphArea {
  n: number;
  /** x² */
  f: string;
  /** null: the area is between the graph and the x-axis. */
  g: string | null;
  from: string;
  to: string;
}
const COLOURS = ["#2d70b3", "#c74440", "#388c46", "#6042a6"];
const id = (n: number, part: "f" | "g" | "s") => `area:${n}:${part}`;
const r = String.raw;

/** Every area that is on the graph. */
export const areasOn = (items: readonly DesmosItem[]): GraphArea[] =>
  items.flatMap((e) => {
    const n = Number(/^area:(\d+):s$/.exec(e.id ?? "")?.[1]);
    const ends = /\\left\\\{(.*?)\\le x\\le (.*)\\right\\\}$/.exec(e.latex ?? "");
    const rule = (part: "f" | "g") => items.find((x) => x.id === id(n, part))?.latex?.replace(/^.*?=/, "") ?? null;
    const f = n && ends ? rule("f") : null;
    return f ? [{ n, f, g: rule("g"), from: ends![1], to: ends![2] }] : [];
  });

/** The area around the clicked place. What is typed for an end comes before the point where the graphs meet. */
export function areaAt(items: readonly DesmosItem[], view: Seen, at: { x: number; y: number }, between: "axis" | "graphs", typed: { from: string; to: string }): GraphSeed {
  const height = (view.ymax ?? 0) - (view.ymin ?? 0) || view.xmax - view.xmin;
  const drawn = (f: GraphFunction, x: number) => !f.limited || (x >= f.within!.ends[0] - 1e-9 && x <= f.within!.ends[1] + 1e-9);
  const here = functionsOf(items, view).read
    .map((f) => ({ f, y: drawn(f, at.x) ? evaluate(f.f, { x: at.x }) : NaN }))
    .filter(({ y }) => Number.isFinite(y))
    .sort((a, b) => Math.abs(a.y - at.y) - Math.abs(b.y - at.y));
  let [f, g]: (GraphFunction | null)[] = [null, null];
  if (between === "axis") {
    // a hand isn't exact
    f = here.find(({ y }) => at.y > Math.min(0, y) - 0.03 * height && at.y < Math.max(0, y) + 0.03 * height)?.f ?? null;
    if (!f) throw new Error("לוחצים באזור שבין הגרף של הפונקציה לציר x.");
  } else {
    const [above, below] = [here.find(({ y }) => y >= at.y), here.find(({ y }) => y < at.y)];
    if (!above || !below) throw new Error("לוחצים באזור שבין שני גרפים, אחד מעל המקום ואחד מתחתיו.");
    // in the order of the list
    [f, g] = here.filter((x) => x === above || x === below).map((x) => x.f).sort((a, b) => items.findIndex((e) => e.id === a.id) - items.findIndex((e) => e.id === b.id));
  }
  const [from, to] = [typed.from.trim() ? number(typed.from, 'הערך של "מ-"') : null, typed.to.trim() ? number(typed.to, 'הערך של "עד"') : null];
  let roots: Root[] = [];
  if (!from || !to) {
    try {
      roots = meetings(f, g)?.roots ?? [];
    } catch {
      throw new Error('לא הצלחתי למצוא איפה האזור נסגר. כותבים את הגבולות ב"מ-" וב"עד".');
    }
  }
  const inBoth = ({ value: x }: Root) => [f, g].every((h) => !h || drawn(h, x));
  const near = (way: 1 | -1) => roots.filter((x) => (x.value - at.x) * way > 1e-9 && inBoth(x)).sort((a, b) => (a.value - b.value) * way)[0];
  const [a, b] = [from ?? near(-1), to ?? near(1)];
  if (!a || !b) {
    const [side, missing] = a ? ["מימין", 'את הגבול הימני ב"עד"'] : b ? ["משמאל", 'את הגבול השמאלי ב"מ-"'] : ["משני הצדדים", 'גבולות ב"מ-" וב"עד"'];
    throw new Error(`האזור הזה פתוח ${side}. כותבים ${missing}, ולוחצים שוב.`);
  }
  if (a.value >= b.value) throw new Error('הערך של "מ-" צריך להיות קטן מהערך של "עד".');
  if (![a, b].every(inBoth)) throw new Error("הגבולות יוצאים מהתחום שבו הפונקציה מצוירת.");
  // an end that is only known as a number keeps its digits
  const end = (x: Root) => (x.approx ? desmosNumber(x.value) : toLatex(x.expr));
  // also what is left of an area whose shading was deleted in the graph itself
  const n = Math.max(0, ...items.map((e) => Number(/^area:(\d+):/.exec(e.id ?? "")?.[1] ?? 0))) + 1;
  const area: GraphArea = { n, f: toLatex(f.f), g: g && toLatex(g.f), from: end(a), to: end(b) };
  solved(area); // says why there is no area here
  const [F, G] = [r`F_{s${n}}\left(x\right)`, g ? r`G_{s${n}}\left(x\right)` : "0"];
  return {
    expressions: [
      { id: id(n, "f"), latex: `${F}=${area.f}`, hidden: true },
      ...(g ? [{ id: id(n, "g"), latex: `${G}=${area.g}`, hidden: true }] : []),
      { id: id(n, "s"), latex: r`\min\left(${F},${G}\right)\le y\le \max\left(${F},${G}\right)\left\{${area.from}\le x\le ${area.to}\right\}`, color: COLOURS[(n - 1) % COLOURS.length] },
    ],
  };
}
export const withoutArea = (n: number): GraphSeed => ({ expressions: [], removed: [...withoutBars(n), ...(["s", "g", "f"] as const).map((part) => id(n, part))] });

export interface SolvedArea { /** S = ∫, in one line. */ integral: string; /** The integral, the antiderivative with the limits, and the value. */ way: string[]; answer: string; verified: boolean }
export function solved({ f, g, from, to }: GraphArea): SolvedArea {
  const { steps, answer, verified } = solveArea({ kind: g === null ? "axis" : "graphs", f: `y=${f}`, g: g === null ? "" : `y=${g}`, from, to, x0: "" });
  const way = steps.flatMap((s) => (s.latex?.startsWith("S") ? [s.latex] : []));
  const integrals = way.filter((l) => /^S(?:_\d+)?=\\int/.test(l));
  return { integral: integrals.length === 1 ? integrals[0] : `S=${integrals.map((l) => l.slice(l.lastIndexOf("=\\int") + 1)).join("+")}`, way, answer, verified };
}

/** The body that the area makes around the x-axis. `ask` is what the tool of these bodies opens with. */
export function volumeOf({ f, g, from, to }: GraphArea) {
  const ask: RevolveAsk = { kind: g === null ? "axis" : "graphs", f: `f(x)=${f}`, g: g === null ? "" : `g(x)=${g}`, from, to };
  const { steps, verified, body, integrals } = revolve(ask);
  const way = steps.flatMap((s) => (s.latex?.startsWith("V") ? [s.latex] : []));
  return { ask, integral: `V=${integrals.join("+")}`, way, verified, body };
}
