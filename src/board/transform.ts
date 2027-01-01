import type { Point } from "./placement";

/** A reflection in a line, or a quarter of a turn around a point. Pure geometry. */

export type Turn = { kind: "reflect"; a: Point; b: Point } | { kind: "rotate"; at: Point; /** 1 is clockwise on the screen. */ way: 1 | -1 };

export function turned<P extends Point>(p: P, turn: Turn): P {
  if (turn.kind === "rotate") return { ...p, x: turn.at.x - turn.way * (p.y - turn.at.y), y: turn.at.y + turn.way * (p.x - turn.at.x) };
  const { a, b } = turn;
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { ...p, x: 2 * (a.x + t * dx) - p.x, y: 2 * (a.y + t * dy) - p.y };
}

/** The angle of a shape that has one of its own, in radians between 0 and 2π. */
export function turnedAngle(angle: number, turn: Turn): number {
  const next = turn.kind === "rotate" ? angle + (turn.way * Math.PI) / 2 : 2 * Math.atan2(turn.b.y - turn.a.y, turn.b.x - turn.a.x) - angle;
  const full = 2 * Math.PI;
  const small = ((next % full) + full) % full;
  return full - small < 1e-9 ? 0 : small;
}
