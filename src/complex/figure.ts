import { drawFigure } from "../analytic/figure";
import { buildGauss, cx, type Complex } from "../draw/complex";
import type { Skeleton } from "../probability/shapes";
import type { ComplexAnswer } from "./solve";

/** The answer in the Gauss plane, or null when there is nothing to draw. */
export function drawAnswer(a: ComplexAnswer): Skeleton[] | null {
  if (a.figure) return drawFigure(a.figure);
  const points: Complex[] = a.points;
  if (!points.length || points.every((p) => Math.hypot(p.re, p.im) < 1e-9)) return null;
  const many = a.polygon && points.length > 2;
  return buildGauss({
    points: points.map((z, i) => ({ z, label: points.length > 1 ? `z${"₁₂₃₄₅₆₇₈₉"[i] ?? `(${i + 1})`}` : "z" })),
    vectors: !many, conjugates: false, polygon: many,
    circles: many ? [{ centre: cx(0), r: Math.hypot(points[0].re, points[0].im) }] : [],
  });
}
