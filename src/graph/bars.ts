import { evaluate } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { number } from "../study/base";
import type { GraphArea } from "./area";
import type { DesmosItem } from "./list";
import { desmosNumber, type GraphSeed } from "./seed";

/** Rectangles inside an area of a graph. Desmos itself draws and adds them, so the slider of n moves by itself. Pure. */

const r = String.raw;
export const BAR_KINDS = { left: "קצה שמאלי", right: "קצה ימני", mid: "אמצע", lower: "סכום תחתון", upper: "סכום עליון", trapezoid: "טרפזים" } as const;
export type BarKind = keyof typeof BAR_KINDS;
const kinds = Object.keys(BAR_KINDS) as BarKind[];
/** The kind is in the id of the heights, so the graph itself knows it. `public/desmos.html` finds the slider and the sum by the other ids. */
const id = (n: number, part: string) => `bars:${n}:${part}`;
const PARTS = ["n", "w", "l", ...kinds, "v", "s", "sum", "i"];

export const barsOf = (items: readonly DesmosItem[], n: number): BarKind | null => kinds.find((kind) => items.some((e) => e.id === id(n, kind))) ?? null;
export const withoutBars = (n: number) => PARTS.map((part) => id(n, part));

const read = (latex: string) => { const { expr } = readFunction(latex); return (x: number) => evaluate(expr, { x }); };
const endsOf = (area: GraphArea) => [number(area.from, "").value, number(area.to, "").value];
/** Whether there is a height at each end: a value, a hole with a limit such as x·ln x at 0, or no height at all, such as ln x at 0. */
function heights(area: GraphArea): ("value" | "hole" | "none")[] {
  const [a, b] = endsOf(area);
  const both = [area.f, ...(area.g === null ? [] : [area.g])].map(read);
  return [[a, b - a], [b, a - b]].map(([x, way]) => (both.every((f) => Number.isFinite(f(x))) ? "value" : both.every((f) => Math.abs(f(x + way * 1e-6) - f(x + way * 1e-9)) < 0.01) ? "hole" : "none"));
}

/** The least and the greatest value between two graphs aren't a lower and an upper sum of one function, and where the function isn't bounded only the middle has a height. */
export const kindsFor = (area: GraphArea): BarKind[] =>
  heights(area).includes("none") ? ["mid"] : kinds.filter((kind) => area.g === null || (kind !== "lower" && kind !== "upper"));

/** Where the function turns between a and b: only there, or at the ends, a part can have its least or greatest value. */
export function turns(f: (x: number) => number, a: number, b: number): number[] {
  const N = 1000;
  const xs = Array.from({ length: N + 1 }, (_, i) => a + ((b - a) * i) / N);
  const ys = xs.map(f);
  return xs.slice(1, -1).flatMap((_, k) => {
    const i = k + 1;
    const way = ys[i] > ys[i - 1] && ys[i] >= ys[i + 1] ? 1 : ys[i] < ys[i - 1] && ys[i] <= ys[i + 1] ? -1 : 0;
    if (!way) return [];
    let [lo, hi] = [xs[i - 1], xs[i + 1]];
    for (let s = 0; s < 60; s++) { const [p, q] = [lo + (hi - lo) / 3, hi - (hi - lo) / 3]; if (way * f(p) > way * f(q)) hi = q; else lo = p; }
    return [(lo + hi) / 2];
  });
}

/** The rectangles of one area, in place of the ones that it has. The number of them stays. */
export function barsIn(items: readonly DesmosItem[], area: GraphArea, kind: BarKind): GraphSeed {
  const { n, g, from, to } = area;
  const s = `s${n}`;
  const [N, W, L, U, V] = ["N", "W", "L", "U", "V"].map((name) => `${name}_{${s}}`);
  const at = (name: string, x: string) => r`${name}\left(${x}\right)`;
  const [a, b] = endsOf(area);
  /** The ends themselves, or a little inside where the function has a hole there. */
  const [least, most] = heights(area).map((h, i) => (h !== "hole" ? [from, to][i] : desmosNumber(i ? b - (b - a) * 1e-6 : a + (b - a) * 1e-6)));
  // a sum of parts can pass the end by 1e-16, where √(1−x²) has no value any more
  const inside = (x: string) => r`\min\left(\max\left(${x},${least}\right),${most}\right)`;
  const F = (x: string) => at(`F_{${s}}`, inside(x));
  const G = (x: string) => (g === null ? "0" : at(`G_{${s}}`, inside(x)));
  /** The left end of the part that x is in, and its right end. */
  const [l, right] = [at(L, "x"), r`${at(L, "x")}+${W}`];
  const mid = r`${at(L, "x")}+\frac{${W}}{2}`;
  let [top, bottom] = ["", ""];
  if (kind === "trapezoid") {
    const line = (H: (x: string) => string) => r`${H(l)}+\left(${H(right)}-${H(l)}\right)\frac{x-${l}}{${W}}`;
    [top, bottom] = [line(F), g === null ? "0" : line(G)];
  } else if (kind === "lower" || kind === "upper") {
    const turning = turns(read(area.f), a, b).map((x) => r`\min\left(\max\left(${desmosNumber(x, 7)},${l}\right),${right}\right)`);
    const [low, high] = ["min", "max"].map((name) => `\\${name}\\left(${at(`F_{${s}}`, `\\left[${[l, right, ...turning].map(inside).join(",")}\\right]`)}\\right)`);
    // under the axis the area is what is between the axis and the graph
    [top, bottom] = [kind === "lower" ? r`\max\left(0,${low}\right)+\min\left(0,${high}\right)` : r`\left\{${high}\ge -${low}:${high},${low}\right\}`, "0"];
  } else {
    const x = { left: l, right, mid }[kind];
    [top, bottom] = [F(x), G(x)];
  }
  /** The corners of the k-th one. A little inside it the height is surely its own, and not of the one beside it. */
  const x = (shift: string) => r`\left(${from}\right)+${W}\left(k${shift}\right)`;
  const corner = (end: string, within: string, H: string) => r`\left(${x(end)},${at(H, x(within))}\right)`;
  const shape = [corner("", "+0.001", V), corner("", "+0.001", U), corner("+1", "+0.999", U), corner("+1", "+0.999", V)].join(",");
  /** One trapezoid that crosses the axis is two triangles, one on each side of it. */
  const [p, q] = ["", "+1"].map((shift) => `\\left(${F(x(shift))}-${G(x(shift))}\\right)`);
  const size = kind === "trapezoid" ? r`\left\{${p}${q}\ge 0:\frac{\left|${p}+${q}\right|}{2},\frac{${p}^{2}+${q}^{2}}{2\left|${p}-${q}\right|}\right\}` : r`\left|${at(U, x("+0.5"))}-${at(V, x("+0.5"))}\right|`;
  const known = items.find((e) => e.id === id(n, "n"))?.latex;
  return {
    removed: withoutBars(n).filter((x) => x !== id(n, "n")),
    expressions: [
      { id: id(n, "n"), latex: known ?? `${N}=6`, slider: { min: 1, max: 100, step: 1 } },
      { id: id(n, "w"), latex: r`${W}=\frac{\left(${to}\right)-\left(${from}\right)}{${N}}` },
      { id: id(n, "l"), latex: r`${at(L, "x")}=\left(${from}\right)+${W}\operatorname{floor}\left(\frac{x-\left(${from}\right)}{${W}}\right)`, hidden: true },
      { id: id(n, kind), latex: `${at(U, "x")}=${top}`, hidden: true },
      { id: id(n, "v"), latex: `${at(V, "x")}=${bottom}`, hidden: true },
      { id: id(n, "s"), latex: r`\left[\operatorname{polygon}\left(${shape}\right)\operatorname{for}k=\left[0...${N}-1\right]\right]`, color: "#e8590c" },
      { id: id(n, "sum"), latex: r`S_{${s}}=${W}\sum_{k=0}^{${N}-1}${size}` },
      // a function, so that the list of the graph doesn't show its value: under the graph it waits for a click
      { id: id(n, "i"), latex: r`I_{${s}}\left(x\right)=\int_{${from}}^{${to}}\left|${at(`F_{${s}}`, "t")}-${g === null ? "0" : at(`G_{${s}}`, "t")}\right|dt`, hidden: true },
    ],
  };
}
