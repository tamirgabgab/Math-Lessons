import type { Triangle } from "../analysis/factors";
import type { Skeleton } from "../probability/shapes";
import { angleMark, polygon, rightAngle, sideLabel, type P } from "./figures";

/** The right triangle of a trigonometric substitution: the angle on the left, the right angle below on the right. */
export function buildTriangle({ angle, opposite, adjacent, hypotenuse }: Triangle): Skeleton[] {
  const [a, b, c]: P[] = [[0, 180], [270, 180], [270, 0]];
  const inside: P = [190, 115];
  return [
    polygon([a, b, c]),
    rightAngle(b, a, c),
    ...angleMark(a, b, c, { r: 46, label: angle }),
    sideLabel(a, b, adjacent, inside),
    sideLabel(b, c, opposite, inside),
    sideLabel(a, c, hypotenuse, inside),
  ];
}
