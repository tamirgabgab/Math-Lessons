import { drawFigure } from "../analytic/figure";
import type { Pt } from "../analytic/curve";
import type { Skeleton } from "../probability/shapes";
import { evaluate } from "../investigate/expr";
import type { Path } from "./line";

const BLUE = "#1971c2";
const N = 120;
const points = (p: Path): Pt[] => {
  const [a, b] = [evaluate(p.from, {}), evaluate(p.to, {})];
  return Array.from({ length: N + 1 }, (_, i) => {
    const t = a + ((b - a) * i) / N;
    return { x: evaluate(p.at[0], { t }), y: evaluate(p.at[1], { t }) };
  });
};
/** A plane curve with its direction. `closing` is a dashed way back to the start. */
export function pathPicture(p: Path, closing = false): Skeleton[] | undefined {
  if (p.at.length !== 2) return undefined;
  const ps = points(p);
  if (ps.some((q) => !Number.isFinite(q.x + q.y))) return undefined;
  const [A, B] = [ps[0], ps[N]];
  const loop = Math.hypot(A.x - B.x, A.y - B.y) < 1e-6;
  return drawFigure({
    curves: [],
    points: loop ? [{ p: A, name: "" }] : [{ p: A, name: "A" }, { p: B, name: "B" }],
    traces: [{ ps, color: BLUE, arrow: true }, ...(closing ? [{ ps: [B, A], color: "#868e96", dashed: true, arrow: true }] : [])],
  });
}
