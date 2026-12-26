import { drawFigure } from "../analytic/figure";
import { desmosNumber, type GraphSeed } from "../graph/seed";
import { bin, toLatex } from "../investigate/expr";
import { COLORS, type Skeleton } from "../probability/shapes";
import { field, level } from "../sim/contour";
import { INK } from "../sim/svg";
import { tex } from "../multi/common";
import type { Constraint } from "./read";
import { polygons, type Region } from "./shape";
import type { Answer } from "./solve";

/** The drawing of a region: its edges, the part that is shared, and the special points. */
const PALETTE = [COLORS.sets[0], COLORS.sets[1], COLORS.sets[2], "#e8590c", "#9c36b5", "#0c8599", "#5f3dc4", "#2b8a3e"];
export const colorOf = (i: number) => PALETTE[i % PALETTE.length];

/** The edge inside the window, as chains of points. */
export function edgeOf(c: Constraint, { left, right, bottom, top }: Region["box"], n = 90): (readonly [number, number])[][] {
  return level(field((x, y) => c.value(x, y), { left, right, bottom, top, nx: n, ny: n }), 0);
}
/** The equation as it is written in a drawing, when it needs no fractions or roots. */
const plain = (c: Constraint) => { const s = c.edge.replace(/\^\{2\}/g, "²").replace(/\^\{3\}/g, "³").replace(/\s/g, "").replace(/-/g, "−"); return /\\|\{/.test(s) || s.length > 14 ? undefined : s; };

export function drawRegion(r: Region, answer: Pick<Answer, "points">, goal?: { a: number; b: number; c: number; levels: number[] }, more: { ps: { x: number; y: number }[]; color?: string; dashed?: boolean }[] = []): Skeleton[] {
  const pt = ([x, y]: readonly [number, number]) => ({ x, y });
  const b = r.box;
  const cross = (k: number) => {
    // the part of ax + by = k that is seen
    const g = goal!;
    const d = g.a ** 2 + g.b ** 2;
    const o = [(g.a * (k - g.c)) / d, (g.b * (k - g.c)) / d];
    const ps = Array.from({ length: 801 }, (_, i) => ((i - 400) / 200) * (b.right - b.left + b.top - b.bottom) / Math.sqrt(d)).map((t) => [o[0] - g.b * t, o[1] + g.a * t] as const).filter(([x, y]) => x >= b.left && x <= b.right && y >= b.bottom && y <= b.top);
    return ps.length > 1 ? [{ a: pt(ps[0]), b: pt(ps[ps.length - 1]), color: "#e03131", dashed: true }] : [];
  };
  return drawFigure({
    curves: [],
    box: b,
    areas: polygons(r).map((ps) => ({ ps: ps.map(pt) })),
    traces: [...more, ...r.list.flatMap((c, i) => (c.hidden ? [] : edgeOf(c, b).map((ps, k) => ({ ps: ps.map(pt), color: colorOf(i), dashed: c.strict, name: k ? undefined : plain(c) }))))],
    segments: goal ? goal.levels.flatMap(cross) : [],
    points: answer.points.map((n) => ({ p: { x: n.p.x.value, y: n.p.y.value }, name: n.name, color: n.color ? "#e8590c" : undefined })),
  });
}

export function seedOf(r: Region, goal?: { a: number; b: number; c: number; e: Parameters<typeof toLatex>[0]; max?: number; min?: number }): GraphSeed {
  const side = (c: Constraint) => { const less = c.rel === "<" || c.rel === "\\le "; return toLatex(less ? bin("-", c.R, c.L) : bin("-", c.L, c.R)); };
  const any = r.list.some((c) => c.strict);
  const n = (v: number) => desmosNumber(v, 8);
  const range = goal && [goal.min, goal.max].map((v, i) => v ?? [Math.min, Math.max][i](...r.corners.map((p) => goal.a * p.x.value + goal.b * p.y.value + goal.c), 0, i ? 10 : -10));
  const out = range ? (range[1] - range[0]) * 0.15 || 1 : 0;
  return {
    expressions: [
      { latex: r.list.length > 1 ? `\\min\\left(${r.list.map(side).join(",")}\\right)${any ? ">" : "\\ge "}0` : `${side(r.list[0])}${any ? ">" : "\\ge "}0`, color: INK.blue },
      ...r.list.filter((c) => !c.hidden).map((c) => ({ latex: `${toLatex(c.L)}=${toLatex(c.R)}`, color: INK.line, dashed: c.strict })),
      ...r.corners.map((p) => ({ latex: `\\left(${n(p.x.value)},${n(p.y.value)}\\right)`, color: INK.red })),
      ...(goal && range ? [
        { latex: `${toLatex(goal.e)}=k`, color: INK.red },
        { latex: `k=${n(range[0])}`, slider: { min: Number(n(range[0] - out)), max: Number(n(range[1] + out)), caption: `הערך של ${tex(goal.e).replace(/\\cdot|\s/g, "")}` } },
      ] : []),
    ],
    bounds: r.box,
  };
}
