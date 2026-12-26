import { arc, arrow, polyline, type P } from "../draw/figures";
import { COLORS, line, text, type Skeleton } from "../probability/shapes";

export interface Part { a: number; b: number; far: (x: number) => number; near: ((x: number) => number) | null }
const [W, R] = [420, 130];

/** The body from its side: the outline, the circles at its ends, the hole with dashed lines, and one slice. */
export function drawBody(parts: readonly Part[]): Skeleton[] {
  const [a, b] = [parts[0].a, parts[parts.length - 1].b];
  const n = 70;
  const sample = (p: Part, f: (x: number) => number) => Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const t = i === 0 ? 1e-5 : i === n ? 1 - 1e-5 : i / n;
    return [p.a + (p.b - p.a) * (i / n), f(p.a + (p.b - p.a) * t)];
  });
  const far = parts.map((p) => sample(p, p.far));
  const heights = far.flat().map(([, y]) => y).filter(Number.isFinite).sort((p, q) => p - q);
  // a graph that runs away at one end is cut
  const tall = Math.min(heights[heights.length - 1], heights[Math.floor(heights.length * 0.9)] * 2) || 1;
  const X = (x: number) => ((x - a) / (b - a)) * W;
  const Y = (y: number) => (Math.min(y, tall) / tall) * R;
  const out: Skeleton[] = [];
  const fill = { backgroundColor: "#a5d8ff", fillStyle: "solid", opacity: 40 };

  for (const ps of far) {
    const top = ps.map(([x, y]): P => [X(x), -Y(y)]);
    const ring = [...top, ...[...top].reverse().map(([x, y]): P => [x, -y])];
    out.push({ ...polyline([...ring, ring[0]], { color: "transparent", width: 1 }), ...fill } as Skeleton);
  }
  const circle = (x: number, r: number, color: string, width = 2, dashedBack = true) => {
    if (r < 2) return;
    const wide = Math.max(3, r * 0.22);
    out.push(arc([x, 0], wide, r, 90, 270, { color, width }), arc([x, 0], wide, r, -90, 90, { color, width: dashedBack ? 1 : width, dashed: dashedBack }));
  };
  parts.forEach((p, i) => {
    const top = far[i].map(([x, y]): P => [X(x), -Y(y)]);
    out.push(polyline(top, { color: COLORS.sets[0] }), polyline(top.map(([x, y]): P => [x, -y]), { color: COLORS.sets[0] }));
    if (p.near) {
      const low = sample(p, p.near).map(([x, y]): P => [X(x), -Y(y)]);
      out.push(polyline(low, { color: COLORS.sets[1], width: 1, dashed: true }), polyline(low.map(([x, y]): P => [x, -y]), { color: COLORS.sets[1], width: 1, dashed: true }));
      circle(X(p.b), Y(p.near(p.b - (p.b - p.a) * 1e-5)), COLORS.sets[1], 1, false);
    }
    circle(X(p.a), Y(far[i][0][1]), COLORS.sets[0]);
    if (i === parts.length - 1) circle(X(p.b), Y(far[i][n][1]), COLORS.sets[0], 2, false);
  });

  // one slice, where the body is wide
  const main = parts.reduce((p, q) => (q.b - q.a > p.b - p.a ? q : p));
  const m = main.a + (main.b - main.a) * 0.6;
  circle(X(m), Y(main.far(m)), COLORS.result, 2);
  if (main.near) circle(X(m), Y(main.near(m)), COLORS.result, 1);
  const r = Y(main.far(m));
  if (r > 26) {
    out.push(line(X(m), 0, X(m), -r, { color: COLORS.result, width: 2 }), text(X(m) + 10, -r / 2, main.near ? "R" : "r", { size: 18, color: COLORS.result }));
    if (main.near && Y(main.near(m)) > 22) out.push(line(X(m), 0, X(m), Y(main.near(m)), { color: COLORS.sets[1], width: 2 }), text(X(m) + 10, Y(main.near(m)) / 2, "r", { size: 18, color: COLORS.sets[1] }));
  }

  // the axes: y only when it isn't far away
  out.push(arrow([-50, 0], [W + 66, 0], { color: COLORS.muted, width: 1 }), text(W + 78, 0, "x", { size: 18, color: COLORS.muted }));
  const oy = X(0);
  if (oy >= -50 && oy <= W + 40) out.push(arrow([oy, R + 24], [oy, -R - 34], { color: COLORS.muted, width: 1 }), text(oy, -R - 46, "y", { size: 18, color: COLORS.muted }));
  const label = (x: number) => String(Number(x.toFixed(2))).replace("-", "−");
  out.push(text(X(a), R + 20, label(a), { size: 15, color: COLORS.muted }), text(X(b), R + 20, label(b), { size: 15, color: COLORS.muted }));
  return out;
}
