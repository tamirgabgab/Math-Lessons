import type { V3 } from "../../spatial/common";
import { dot as product } from "../../spatial/common";
import { pickExample, type Example } from "../examples";
import { arrow } from "../linear";
import { axes, clipped, curve, exactly, planeOf, snap, toY, type Box } from "../plane";
import { cached, gradientArrow, mapOf, noGradient, pair, SHADES, slopesAt, slopeText, square, surface } from "../surfaces";
import { dot, formula, INK, line, ltr, poly, rect, text, type P } from "../svg";
import type { Fact, Sim } from "../types";
import { fill, looks, turned, viewOf, type View } from "./view";

/** The slope of a surface in a direction: a plane that stands on the direction cuts the surface, and the slope is of the curve that comes out. */
type State = { f: string; size: number; x: number; y: number; deg: number; az: number; el: number };

const MAP: Box = { x: 404, y: 8, w: 228, h: 186 };
const CUT: Box = { x: 404, y: 212, w: 228, h: 160 };
const WAVE: Box = { x: 34, y: 268, w: 344, h: 98 };
const RAY = 44;
/** Units of height for the whole surface, where half of its side is 1. */
const TALL = 1.25;
const CELLS = 22;

const EXAMPLES: Example<State>[] = [
  { title: "x² + y²", state: { f: "x^2+y^2", size: 2, x: 1, y: 0.5 } },
  { title: "4 − x² − y²", state: { f: "4-x^2-y^2", size: 2, x: 0.5, y: 0.8 } },
  { title: "x² − y², אוכף", state: { f: "x^2-y^2", size: 2, x: 1, y: 0.5 } },
  { title: "sin x · cos y, גלים", state: { f: "\\sin x\\cos y", size: 3, x: 0.6, y: 0.8 } },
  { title: "x + 2y, מישור", state: { f: "x+2y", size: 2, x: 0, y: 0 } },
  { title: "חרוט: בקודקוד אין גרדיאנט", against: true, state: { f: "\\sqrt{x^2+y^2}", size: 2, x: 0, y: 0 } },
];

interface Cells { quads: { ps: V3[]; at: V3; color: string }[]; low: number; high: number }
const shapes = cached<Cells>();
/** The surface in a box: x and y from −1 to 1, and the heights from −TALL/2 to TALL/2. */
const shapeOf = (s: State) => shapes(`${s.f}|${s.size}`, () => {
  const { f } = surface(s.f);
  const at = (i: number) => (2 * i) / CELLS - 1;
  const z = Array.from({ length: CELLS + 1 }, (_, i) => Array.from({ length: CELLS + 1 }, (_, j) => f(at(i) * s.size, at(j) * s.size)));
  const all = z.flat().filter(Number.isFinite).sort((a, b) => a - b);
  if (!all.length) throw new Error("הפונקציה לא מוגדרת בתחום הזה");
  let [low, high] = [all[0], all[all.length - 1]];
  // one that runs off to infinity doesn't flatten the rest
  const [a, b] = [all[Math.floor(all.length * 0.05)], all[Math.floor(all.length * 0.95)]];
  if (high - low > 8 * (b - a) && b > a) [low, high] = [Math.max(low, a - (b - a) / 2), Math.min(high, b + (b - a) / 2)];
  const point = (i: number, j: number): V3 => [at(i), at(j), up(z[i][j], low, high)];
  const quads = Array.from({ length: CELLS ** 2 }, (_, k) => [Math.floor(k / CELLS), k % CELLS]).filter(([i, j]) => [z[i][j], z[i + 1][j], z[i][j + 1], z[i + 1][j + 1]].every((h) => h >= low && h <= high)).map(([i, j]) => {
    const ps = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
    const middle = [0, 1, 2].map((c) => ps.reduce((sum, p) => sum + p[c], 0) / 4) as unknown as V3;
    return { ps, at: middle, color: SHADES[Math.min(SHADES.length - 1, Math.floor(((middle[2] + TALL / 2) / TALL) * SHADES.length))] };
  });
  return { quads, low, high };
});
const up = (z: number, low: number, high: number) => ((z - low) / (high - low || 1) - 0.5) * TALL;
const BOX = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z): V3 => [x, y, (z * TALL) / 2])));
const viewFor = (s: State): View => viewOf(s, BOX, 158, [198, 140]);
const pictures = cached<string>();
/** Drawn from the back to the front, so that the near side covers the far one. It's kept while only the direction changes. */
const surfacePicture = (s: State, v: View) => pictures(`${s.f}|${s.size}|${s.az}|${s.el}`, () =>
  [...shapeOf(s).quads].sort((a, b) => product(a.at, v.eye) - product(b.at, v.eye)).map((q) => poly(q.ps.map(v.to), { color: "#ffffff", width: 0.6, fill: q.color, opacity: 0.82 }, true)).join(""));

/** P stays inside the picture. */
const held = (v: number, size: number) => Math.min(0.95 * size, Math.max(-0.95 * size, v));
const directionOf = (deg: number): P => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
/** How far the direction goes to both sides before it leaves the square. */
function reach({ x, y, size }: State, [a, b]: P): [number, number] {
  const spans = [[a, x], [b, y]].flatMap(([d, from]) => (Math.abs(d) < 1e-9 ? [] : [[(-size - from) / d, (size - from) / d].sort((p, q) => p - q)]));
  return [Math.max(...spans.map((t) => t[0])), Math.min(...spans.map((t) => t[1]))];
}

export const directional: Sim<State> = {
  id: "directional",
  title: "נגזרת כיוונית על משטח",
  about: "מישור חותך את המשטח בכיוון שבוחרים, והנגזרת הכיוונית היא השיפוע של החתך. הוא הכי גדול בכיוון הגרדיאנט",
  play: "מסובב את הכיוון סיבוב שלם",
  initial: { f: "x^2+y^2", size: 2, x: 1, y: 0.5, deg: 80, az: -62, el: 28 },
  draw(s, shown) {
    const F = surface(s.f);
    const { low, high } = shapeOf(s);
    const v = viewFor(s);
    const u = directionOf(s.deg);
    const z = F.f(s.x, s.y);
    const map = square(MAP, s.size * (MAP.w / MAP.h));
    const { map: levels, steep } = mapOf(s.f, map, s.size);
    const at: P = [map.X(s.x), map.Y(s.y)];
    const tip: P = [at[0] + u[0] * RAY, at[1] - u[1] * RAY];
    const handles = [
      { id: "p", label: "הנקודה P במפה", x: at[0], y: at[1], color: INK.blue },
      { id: "u", label: "הכיוון u במפה", x: Math.min(632, Math.max(8, tip[0])), y: Math.min(372, Math.max(8, tip[1])), color: INK.purple },
    ];
    const name = formula(10, 8, `f(x,y)=${F.latex}`, INK.line, 17);
    const frame = rect(MAP.x, MAP.y, MAP.w, MAP.h, { color: INK.grid, width: 1.5 });
    if (!Number.isFinite(z)) return { svg: [surfacePicture(s, v), clipped(axes(map) + levels, MAP), frame, name].join(""), handles, facts: [], note: "הפונקציה לא מוגדרת בנקודה P. גוררים אותה במפה למקום אחר." };
    const { partials, g, along } = slopesAt(F, s.x, s.y);
    const slope = along(u);
    const size = g ? Math.hypot(...g) : NaN;
    const flat = g !== null && size < 1e-6;
    const [from, to] = reach(s, u);
    const cut = (r: number) => F.f(s.x + r * u[0], s.y + r * u[1]);
    const inSpace = (r: number, height: number): V3 => [(s.x + r * u[0]) / s.size, (s.y + r * u[1]) / s.size, height];
    const on = (r: number, height: number) => v.to(inSpace(r, up(height, low, high)));
    // the tangent stays inside the box
    const long = Math.min(0.55 * s.size, (0.45 * (high - low || 1)) / Math.max(1e-9, Math.abs(slope)));
    const chains: P[][] = [[]];
    for (let i = 0; i <= 160; i++) {
      const r = from + ((to - from) * i) / 160;
      const h = cut(r);
      if (h >= low - 1e-9 && h <= high + 1e-9) chains[chains.length - 1].push(on(r, h)); else if (chains[chains.length - 1].length) chains.push([]);
    }
    const wall = [inSpace(from, -TALL / 2), inSpace(to, -TALL / 2), inSpace(to, TALL / 2), inSpace(from, TALL / 2)];
    const P0 = on(0, z);

    const pad = (high - low || 1) * 0.2;
    const flatPlane = planeOf(from, to, low - pad, high + pad, CUT);
    const most = g ? size : Math.max(...Array.from({ length: 72 }, (_, i) => Math.abs(along(directionOf(i * 5)))).filter(Number.isFinite), 0);
    const wave = { ...planeOf(0, 360, -1.25 * (most || 1), 1.25 * (most || 1), WAVE), step: 90 };
    const toward = g && !flat ? ((Math.atan2(g[1], g[0]) * 180) / Math.PI + 360) % 360 : null;
    const facts: Fact[] = [
      { id: "slope", label: "הנגזרת בכיוון u, השיפוע של החתך", value: slopeText(slope) },
      { id: "grad", label: "הגרדיאנט ב-P", value: partials ? pair(partials) : "לא קיים" },
      ...(g ? [{ id: "most", label: "הנגזרת הגדולה ביותר, בכיוון הגרדיאנט", value: exactly(size) }] : []),
      { id: "wave", label: "הנגזרת לפי הזווית של u", value: g ? (flat ? "0 בכל כיוון" : `${ltr(`${exactly(size)}·cos φ`)}, כאשר φ היא הזווית מהגרדיאנט`) : "לא קוסינוס של זווית" },
    ];
    return {
      svg: [
        surfacePicture(s, v),
        fill(v, wall, INK.purple, 0.13), poly(wall.map(v.to), { color: INK.purple, width: 1.2 }, true),
        ...chains.filter((c) => c.length > 1).map((c) => poly(c, { color: INK.purple, width: 3.5 })),
        g ? line(on(-long, z - slope * long), on(long, z + slope * long), { color: INK.red, width: 3 }) : "",
        dot(P0, INK.blue), text(P0[0] - 14, P0[1] - 14, "P", { size: 18, bold: true, color: INK.blue }),

        clipped([axes(map), levels, g ? gradientArrow(map, [s.x, s.y], g, INK.red, 40 / steep, 74) : "", arrow(at, tip, INK.purple)].join(""), MAP),
        frame,
        text(tip[0] + u[0] * 15, tip[1] - u[1] * 15, "u", { bold: true, color: INK.purple }),

        clipped([axes(flatPlane, 3), curve(cut, flatPlane, INK.purple), g ? line([flatPlane.X(-long), flatPlane.Y(z - slope * long)], [flatPlane.X(long), flatPlane.Y(z + slope * long)], { color: INK.red, width: 3 }) : "", dot([flatPlane.X(0), flatPlane.Y(z)], INK.blue)].join(""), CUT),
        rect(CUT.x, CUT.y, CUT.w, CUT.h, { color: INK.grid, width: 1.5 }),
        text(CUT.x + CUT.w / 2, CUT.y - 9, "החתך בכיוון u", { size: 14, color: INK.purple }),

        shown("wave") ? clipped([
          axes(wave, 2),
          toward === null ? "" : line([wave.X(toward), WAVE.y], [wave.X(toward), WAVE.y + WAVE.h], { color: INK.red, width: 1.6, dashed: true }),
          curve((deg) => along(directionOf(deg)), wave, INK.green),
          ...(Number.isFinite(slope) ? [line([wave.X(s.deg), wave.Y(0)], [wave.X(s.deg), wave.Y(slope)], { color: INK.purple, width: 2.5 }), dot([wave.X(s.deg), wave.Y(slope)], INK.purple)] : []),
        ].join(""), { ...WAVE, x: 0, w: 400, h: 112 }) : rect(WAVE.x, WAVE.y, WAVE.w, WAVE.h, { color: INK.soft, width: 1.5, dashed: true }) + text(WAVE.x + WAVE.w / 2, WAVE.y + WAVE.h / 2, "?", { size: 30, color: INK.soft }),
        name,
      ].join(""),
      handles,
      facts,
      ...(!g ? { note: `${noGradient(partials)} הנגזרת הכיוונית היא מצד אחד בלבד.` } : flat ? { hint: "הגרדיאנט מתאפס: זו נקודה קריטית. הנגזרת בכל כיוון היא 0." } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["f", "size"], "משטח שלי"),
    looks(s, { az: -62, el: 28 }),
    { kind: "text", label: "הפונקציה f(x, y)", value: s.f, wide: true, set: (f) => ({ ...s, f }) },
    { kind: "slider", label: "הטווח של x ו-y", value: s.size, text: `±${s.size}`, min: 1, max: 6, step: 0.5, set: (size) => ({ ...s, size, x: held(s.x, size), y: held(s.y, size) }) },
  ],
  drag(s, id, px, py) {
    const map = square(MAP, s.size * (MAP.w / MAP.h));
    if (id === "p") {
      const [x, y] = [held(snap(map.toX(px), map), s.size), held(snap(toY(map, py), map), s.size)];
      return Number.isFinite(surface(s.f).f(x, y)) ? { ...s, x, y } : s;
    }
    const deg = (Math.atan2(map.Y(s.y) - py, px - map.X(s.x)) * 180) / Math.PI;
    return { ...s, deg: (Math.round(deg) + 360) % 360 };
  },
  turn: turned,
  start: (s) => (s.deg >= 359.5 ? { ...s, deg: 0 } : s),
  step(s, dt) {
    const deg = s.deg + 45 * dt;
    return deg >= 360 ? { state: { ...s, deg: 360 }, done: true } : { state: { ...s, deg }, done: false };
  },
};
