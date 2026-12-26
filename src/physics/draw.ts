import { arrow, polyline, type P } from "../draw/figures";
import { COLORS, dot, line, text, type Skeleton } from "../probability/shapes";
import { niceStep } from "../sim/plane";
import { amount } from "./core";

/** A graph with its axes, for a drawing on the board. The two axes have scales of their own. */
export function axesBox(curves: P[][], names: { x: string; y: string }, { w = 400, h = 230, marks = true, colors = COLORS.sets as readonly string[] } = {}): Skeleton[] {
  const all = curves.flat();
  const [left, right] = [Math.min(0, ...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  let [low, high] = [Math.min(0, ...all.map((p) => p[1])), Math.max(0, ...all.map((p) => p[1]))];
  if (high - low < 1e-12) [low, high] = [low - 1, high + 1];
  const X = (x: number) => ((x - left) / (right - left || 1)) * w;
  const Y = (y: number) => h - ((y - low) / (high - low)) * h;
  const out: Skeleton[] = [];
  const ticks = (from: number, to: number, step: number) => { const list: number[] = []; for (let k = Math.ceil(from / step - 1e-9); k * step <= to + 1e-9; k++) if (k) list.push(Number((k * step).toPrecision(10))); return list; };
  const flat = (v: number) => amount(v).replace(/\\cdot /, "·").replace(/\^\{(.*)\}/, "^$1");
  for (const x of ticks(left, right, niceStep(right - left, 6))) out.push(line(X(x), 0, X(x), h, { color: "#dee2e6", width: 1 }), text(X(x), Y(0) + 14, flat(x), { size: 14, color: COLORS.muted }));
  for (const y of ticks(low, high, niceStep(high - low, 5))) out.push(line(0, Y(y), w, Y(y), { color: "#dee2e6", width: 1 }), text(X(0) - 8, Y(y), flat(y), { size: 14, color: COLORS.muted, anchor: "right" }));
  out.push(arrow([-10, Y(0)], [w + 26, Y(0)], { color: COLORS.ink }), arrow([X(0), h + 8], [X(0), -26], { color: COLORS.ink }));
  out.push(text(w + 34, Y(0), names.x, { size: 16, anchor: "left" }), text(X(0) + 10, -28, names.y, { size: 16, anchor: "left" }));
  curves.forEach((c, i) => {
    out.push(polyline(c.map((p): P => [X(p[0]), Y(p[1])]), { color: colors[i % colors.length], width: 3 }));
    if (marks) for (const p of c) out.push(dot(X(p[0]), Y(p[1]), 4, colors[i % colors.length]));
  });
  return out;
}
