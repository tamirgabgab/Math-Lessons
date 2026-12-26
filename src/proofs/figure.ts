import { angleMark, polygon, rightAngle, seg, ticks, unit, sub, len, type P } from "../draw/figures";
import { circle, COLORS, text, type Skeleton } from "../probability/shapes";
import { lettersOf, minus, size, type Mark, type Points, type Pt } from "./claims";

/** The drawing of a proof or of a calculation: points by their names, and what is drawn between them. */
export interface Scene {
  points: Points;
  /** "AB BC CA" */
  lines: string;
  /** Lines that were added for the proof. They are dashed. */
  extra?: string;
  /** The centre, and a point on the circle. The centre may be hidden with "-O". */
  circles?: [string, string][];
  /** Points that are only there to build the figure. */
  hidden?: string;
}
const HUE = [COLORS.sets[1], COLORS.sets[0], COLORS.sets[2]];
const SIZE = 340;

/** A label stands where there is most room: in the middle of the widest gap between the lines that leave the point. */
function labelAt(at: P, from: P[], others: P[]): P {
  const angles = from.filter((q) => len(sub(q, at)) > 1).map((q) => Math.atan2(q[1] - at[1], q[0] - at[0])).sort((a, b) => a - b);
  let best = -Math.PI / 2;
  if (angles.length) {
    let widest = -1;
    angles.forEach((a, i) => {
      const gap = (i + 1 < angles.length ? angles[i + 1] : angles[0] + 2 * Math.PI) - a;
      if (gap > widest + 1e-6) { widest = gap; best = a + gap / 2; }
    });
  }
  const spot = (r: number): P => [at[0] + r * Math.cos(best), at[1] + r * Math.sin(best)];
  return others.some((o) => len(sub(o, spot(20))) < 16) ? spot(30) : spot(20);
}

export function drawScene(scene: Scene, marks: readonly Mark[] = [], labels: Record<string, string> = {}): Skeleton[] {
  const all = Object.values(scene.points);
  const round = (scene.circles ?? []).map(([c, on]) => ({ c: scene.points[c], r: size(minus(scene.points[on], scene.points[c])) }));
  const box = [...all, ...round.flatMap(({ c, r }): Pt[] => [[c[0] - r, c[1] - r], [c[0] + r, c[1] + r]])];
  const [left, right] = [Math.min(...box.map((p) => p[0])), Math.max(...box.map((p) => p[0]))];
  const [low, high] = [Math.min(...box.map((p) => p[1])), Math.max(...box.map((p) => p[1]))];
  const k = SIZE / Math.max(right - left, high - low);
  const to = (p: Pt): P => [(p[0] - left) * k, (high - p[1]) * k];
  const at = (l: string) => to(scene.points[l]);
  const pair = (name: string) => lettersOf(name).map(at) as [P, P];
  const names = Object.keys(scene.points).filter((l) => !(scene.hidden ?? "").split(" ").includes(l));
  const lines = scene.lines.split(" ").filter(Boolean);
  const extra = (scene.extra ?? "").split(" ").filter(Boolean);
  const out: Skeleton[] = [];

  // the triangles are under everything
  const shapes = marks.filter((m) => m.kind === "shape");
  for (const m of shapes) {
    const ps = lettersOf(m.name).map(at);
    out.push({ ...polygon(ps, { color: HUE[m.group % 3], width: 1 }), backgroundColor: HUE[m.group % 3], fillStyle: "solid", opacity: 25 } as Skeleton);
  }
  for (const { c, r } of round) out.push(circle(to(c)[0], to(c)[1], r * k));
  for (const l of lines) out.push(seg(...pair(l)));
  for (const l of extra) out.push(seg(...pair(l), { dashed: true, color: COLORS.muted }));
  for (const m of shapes) out.push(polygon(lettersOf(m.name).map(at), { color: HUE[m.group % 3], width: 4 }));
  for (const m of marks) {
    const color = HUE[m.group % 3];
    if (m.kind === "side") {
      const [a, b] = pair(m.name);
      out.push(seg(a, b, { color, width: 4 }));
      if (len(sub(a, b)) > 30) out.push(...ticks(a, b, m.group + 1).map((t) => ({ ...t, strokeColor: color }) as Skeleton));
    }
    if (m.kind === "angle" || m.kind === "right") {
      const [a, v, b] = lettersOf(m.name).map(at);
      if (m.kind === "right") out.push({ ...rightAngle(v, a, b, 16), strokeColor: color, strokeWidth: 2 } as Skeleton);
      else for (let i = 0; i <= m.group % 3; i++) out.push(...angleMark(v, a, b, { r: 26 + 5 * i, color }).map((s) => ({ ...s, strokeWidth: 3 }) as Skeleton));
    }
  }
  // a point on a line has the two parts of the line beside it
  const every = [...lines, ...extra].map(pair);
  const beside = (p: P): P[] => [
    ...every.flatMap(([a, b]): P[] => {
      const [u, w] = [sub(p, a), sub(b, a)];
      if (len(u) < 1) return [b];
      if (len(sub(p, b)) < 1) return [a];
      const off = Math.abs(u[0] * w[1] - u[1] * w[0]) / len(w);
      const t = (u[0] * w[0] + u[1] * w[1]) / (w[0] ** 2 + w[1] ** 2);
      return off < 1 && t > 0 && t < 1 ? [a, b] : [];
    }),
    // on a circle the label stands outside
    ...round.filter(({ c, r }) => Math.abs(len(sub(p, to(c))) - r * k) < 1).flatMap(({ c }): P[] => { const u = unit(sub(to(c), p)); return [[p[0] + 40 * u[0], p[1] + 40 * u[1]], [p[0] - 40 * u[1] + 12 * u[0], p[1] + 40 * u[0] + 12 * u[1]], [p[0] + 40 * u[1] + 12 * u[0], p[1] - 40 * u[0] + 12 * u[1]]]; }),
  ];
  const spots = names.map(at);
  for (const l of names) {
    const p = at(l);
    out.push({ type: "ellipse", x: p[0] - 3, y: p[1] - 3, width: 6, height: 6, strokeColor: COLORS.ink, backgroundColor: COLORS.ink, fillStyle: "solid", strokeWidth: 1, roughness: 0 });
    const spot = labelAt(p, beside(p), spots.filter((q) => q !== p && len(sub(q, p)) > 1));
    out.push(text(spot[0], spot[1], l, { size: 22 }));
  }
  // lengths, beside the middle of each part
  const middle: P = [((right - left) * k) / 2, ((high - low) * k) / 2];
  for (const [name, value] of Object.entries(labels)) {
    const [a, b] = pair(name);
    const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const u = unit(sub(b, a));
    const side = -u[1] * (m[0] - middle[0]) + u[0] * (m[1] - middle[1]) >= 0 ? 1 : -1;
    const n: P = [-u[1] * side, u[0] * side];
    const away = 14 + value.length * 4.5 * Math.abs(n[0]);
    out.push(text(m[0] + n[0] * away, m[1] + n[1] * away, value, { size: 18, color: COLORS.prob }));
  }
  return out;
}
