import type { Pt } from "../analytic/curve";
import { drawFigure } from "../analytic/figure";
import { grid } from "../draw/grid";
import type { Skeleton } from "../probability/shapes";
import { curvesOf, isFar, tableOf, VIEW, type LimitGraph } from "./graph";

/** The graph alone, on squares of one unit. */
export function drawGraph(g: LimitGraph): Skeleton[] {
  const N = 90;
  const traces = curvesOf(g).map(({ from, to, f }) => {
    // closer points near the ends, where a graph runs to an asymptote
    const all = Array.from({ length: N + 1 }, (_, i) => from + ((to - from) * (1 - Math.cos((Math.PI * i) / N))) / 2).map((x) => ({ x, y: f(x) }));
    const inside = all.filter((p) => Math.abs(p.y) <= VIEW.y);
    /** Where the graph leaves the picture, between the last point inside and the one after it. */
    const exit = (p: Pt, q: Pt | undefined): Pt[] => (q ? [{ x: Number.isFinite(q.y) ? p.x + ((q.x - p.x) * (VIEW.y - Math.abs(p.y))) / (Math.abs(q.y) - Math.abs(p.y)) : p.x, y: Math.sign(q.y) * VIEW.y }] : []);
    const [first, last] = [inside[0], inside[inside.length - 1]];
    return { ps: [...exit(first, all[all.indexOf(first) - 1]), ...inside, ...exit(last, all[all.indexOf(last) + 1])] };
  });
  const guides = [
    ...g.places.filter((p) => isFar(p.left) || isFar(p.right)).map(({ x }) => ({ a: { x, y: -VIEW.y }, b: { x, y: VIEW.y } })),
    ...g.ends.flatMap((y, i) => { const side = i ? 1 : -1; const from = g.places[i ? g.places.length - 1 : 0].x; return isFar(y) ? [] : [{ a: { x: from + side, y }, b: { x: side * VIEW.x, y } }]; }),
  ];
  const open = (x: number, y: number) => ({ p: { x, y }, name: "", open: true });
  const points = g.places.flatMap(({ x, left, right, value }) => [
    ...[...new Set([left, right])].filter((y) => !isFar(y) && y !== value).map((y) => open(x, y)),
    // a dot in the middle of a continuous graph would only say where to look
    ...(value === null || (left === value && right === value) ? [] : [{ p: { x, y: value }, name: "" }]),
  ]);
  return drawFigure({ curves: [], points, traces, segments: guides.map((s) => ({ ...s, dashed: true, color: "#868e96" })), grid: true, box: { left: -VIEW.x, right: VIEW.x, bottom: -VIEW.y, top: VIEW.y } });
}

const GAP = 50;
/** The graph, and at its left the table. A covered value is a "?" that is uncovered by a click. */
export function limitFigure(g: LimitGraph, hidden: boolean): Skeleton[] {
  const { head, rows, titles } = tableOf(g);
  // Hebrew: the titles are the first column, at the right
  const cells = [["", ...[...head].reverse()], ...rows.map((row, i) => [titles[i], ...[...row].reverse().map((v) => (v ?? "").replace(" (", "\n("))])];
  const table = grid(cells, { rtl: true, headerColumn: true, maxWidth: 150 });
  const total = Math.max(...table.map((s) => s.x! + (s.type === "rectangle" ? s.width ?? 0 : 0)));
  /** For each text of the table: is it an answer? */
  const answers = cells.flatMap((row, r) => row.flatMap((v, c) => (v ? [r > 0 && c > 0] : [])));
  return [...drawGraph(g), ...table.map((s): Skeleton => {
    const moved = { ...s, x: s.x! - total - GAP } as Skeleton;
    return moved.type === "text" && answers.shift() && hidden ? { ...moved, text: "?", customData: { ...moved.customData, cover: moved.text } } : moved;
  })];
}
