import { tex } from "../multi/common";
import { colorOf, edgeOf } from "../region/picture";
import { readGoal, readRegion } from "../region/read";
import { polygons, regionOf, type Region } from "../region/shape";
import { extremes, type Answer } from "../region/solve";
import { pickExample, type Example } from "./examples";
import { axes, clipped, exactly, planeOf, snap, toY, type Box, type Plane } from "./plane";
import { dot, formula, INK, line, poly, type P } from "./svg";
import type { Sim } from "./types";

/** The line ax + by = k moves over a region: the last place that it touches is the greatest value. */
type State = { rows: string; goal: string; k: number };

const EXAMPLES: Example<State>[] = [
  { title: "מצולע, המקסימום בפינה", state: { rows: "x+2y≤8; 3x+y≤9; x≥0; y≥0", goal: "3x+4y", k: 8 } },
  { title: "ישר שמקביל לצלע", state: { rows: "x+y≤4; x≤3; y≤3; x≥0; y≥0", goal: "x+y", k: 2 } },
  { title: "חצי עיגול, השקה", state: { rows: "x^2+y^2≤9; y≥0", goal: "x+y", k: 1 } },
  { title: "בין פרבולה לישר", state: { rows: "y≥x^2; y≤x+2", goal: "y-2x", k: 1 } },
  { title: "תחום לא חסום, אין מקסימום", against: true, state: { rows: "x+y≥2; x≥0; y≥0", goal: "x+2y", k: 3 } },
];
const BOX: Box = { x: 10, y: 10, w: 620, h: 360 };

interface Scene { region: Region; goal: ReturnType<typeof readGoal>; answer: Answer; p: Plane; under: string; low: number; high: number }
const known = new Map<string, Scene>();
function scene({ rows, goal: text }: State): Scene {
  const key = `${rows}|${text}`;
  const old = known.get(key);
  if (old) return old;
  const first = regionOf(readRegion([rows]));
  const goal = readGoal(text);
  const answer = extremes(first, goal);
  // the same unit on both axes
  const b = first.box;
  const unit = Math.min(BOX.w / (b.right - b.left), BOX.h / (b.top - b.bottom));
  const [cx, cy] = [(b.left + b.right) / 2, (b.bottom + b.top) / 2];
  const p = planeOf(cx - BOX.w / unit / 2, cx + BOX.w / unit / 2, cy - BOX.h / unit / 2, cy + BOX.h / unit / 2, BOX);
  const region: Region = { ...first, box: { left: p.left, right: p.right, bottom: p.bottom, top: p.top } };
  const at = ([x, y]: readonly [number, number]): P => [p.X(x), p.Y(y)];
  const under = [
    ...polygons(region).map((ps) => poly(ps.map(at), { color: "none", fill: "#a5d8ff", opacity: 0.6 }, true)),
    ...region.list.flatMap((c, i) => (c.hidden ? [] : edgeOf(c, region.box).map((ps) => poly(ps.map(at), { color: colorOf(i), width: 2.2, dashed: c.strict })))),
  ].join("");
  const values = [...answer.points.map((n) => goal.a * n.p.x.value + goal.b * n.p.y.value + goal.c), ...polygons(region, 30).flat().map(([x, y]) => goal.a * x + goal.b * y + goal.c)];
  const [lo, hi] = [answer.min ?? Math.min(...values, 0), answer.max ?? Math.max(...values, 1)];
  const pad = (hi - lo) * 0.18 || 1;
  if (known.size > 30) known.clear();
  const made: Scene = { region, goal, answer, p, under, low: lo - pad, high: hi + pad };
  known.set(key, made);
  return made;
}
const hold = (k: number, s: Scene) => {
  // the first and the last touch are easy to stop at
  const near = [s.answer.min, s.answer.max].find((v) => v !== undefined && Math.abs(v - k) < (s.high - s.low) * 0.012);
  return near ?? Math.min(s.high, Math.max(s.low, k));
};

export const objective: Sim<State> = {
  id: "objective",
  title: "ישר מטרה על תחום",
  about: "מזיזים את הישר ax+by=k מעל תחום, ורואים איפה הוא נוגע בו בפעם האחרונה",
  play: "מזיז את הישר מהערך הקטן לגדול",
  initial: { rows: "x+2y≤8; 3x+y≤9; x≥0; y≥0", goal: "3x+4y", k: 8 },
  draw(s) {
    const w = scene(s);
    const { goal: g, p, region: r, answer } = w;
    const d = g.a ** 2 + g.b ** 2;
    const k = hold(s.k, w);
    // the point of the line that is nearest to the middle of the region
    const [mx, my] = r.inner ?? [(p.left + p.right) / 2, (p.bottom + p.top) / 2];
    const t = (k - g.c - g.a * mx - g.b * my) / d;
    const [x, y] = [mx + g.a * t, my + g.b * t];
    const far = (2 * (p.right - p.left)) / Math.sqrt(d);
    const eps = 1e-6 * (1 + Math.abs(k));
    const spots = answer.points.filter((n) => Math.abs(g.a * n.p.x.value + g.b * n.p.y.value + g.c - k) < eps);
    const on = (v: number | undefined) => v !== undefined && Math.abs(v - k) < eps;
    const meets = spots.length > 0 || Array.from({ length: 1201 }, (_, i) => ((i - 600) / 600) * far).some((u) => r.list.every((c) => c.value(x - g.b * u, y + g.a * u) > 0));
    const last = on(answer.max) || on(answer.min);
    const color = last ? INK.red : meets ? INK.orange : INK.soft;
    const clampX = Math.min(BOX.x + BOX.w - 8, Math.max(BOX.x + 8, p.X(x)));
    const clampY = Math.min(BOX.y + BOX.h - 8, Math.max(BOX.y + 8, p.Y(y)));
    return {
      svg: [
        clipped(w.under, BOX),
        axes(p),
        clipped(line([p.X(x - g.b * far), p.Y(y + g.a * far)], [p.X(x + g.b * far), p.Y(y - g.a * far)], { color, width: 3.5 }), BOX),
        spots.length > 1 ? line([p.X(spots[0].p.x.value), p.Y(spots[0].p.y.value)], [p.X(spots[1].p.x.value), p.Y(spots[1].p.y.value)], last && r.list.some((c) => c.curve?.kind === "line" && spots.every((n) => Math.abs(c.value(n.p.x.value, n.p.y.value)) < 1e-6)) ? { color: INK.red, width: 7 } : { color: "none" }) : "",
        ...answer.points.map((n) => dot([p.X(n.p.x.value), p.Y(n.p.y.value)], spots.includes(n) ? INK.red : INK.line, spots.includes(n) ? 7 : 4)),
        formula(BOX.x + 8, BOX.y + 6, `${tex(g.e)}=k`, color, 19),
      ].join(""),
      handles: [{ id: "k", label: "הישר ax+by=k", x: clampX, y: clampY, color }],
      facts: [
        { id: "k", label: "k", value: exactly(k) },
        { id: "meets", label: "הישר", value: on(answer.max) ? "נוגע בפעם האחרונה" : on(answer.min) ? "נוגע בפעם הראשונה" : meets ? "חותך את התחום" : "לא נוגע בתחום" },
        { id: "max", label: "מקסימום", value: answer.max === undefined ? "אין" : exactly(answer.max) },
        { id: "min", label: "מינימום", value: answer.min === undefined ? "אין" : exactly(answer.min) },
      ],
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["rows", "goal"], "תחום שלי"),
    { kind: "text", label: "התחום", value: s.rows, wide: true, set: (rows) => ({ ...s, rows }) },
    { kind: "text", label: "הביטוי ax+by", value: s.goal, set: (goal) => ({ ...s, goal }) },
  ],
  drag(s, _handle, px, py) {
    const w = scene(s);
    const g = w.goal;
    return { ...s, k: hold(snap(g.a * w.p.toX(px) + g.b * toY(w.p, py) + g.c, w.p), w) };
  },
  start(s) { const w = scene(s); return { ...s, k: s.k >= w.high - 1e-9 || s.k < w.low ? w.low : s.k }; },
  step(s, dt) {
    const w = scene(s);
    const k = s.k + ((w.high - w.low) / 9) * dt;
    return k >= w.high ? { state: { ...s, k: w.high }, done: true } : { state: { ...s, k }, done: false };
  },
};
