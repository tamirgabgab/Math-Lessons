import { nice } from "../../draw/nice";
import { dot, type V3 } from "../../spatial/common";
import { pickExample, type Example } from "../examples";
import { axes, clipped, exactly, planeOf, rounded, type Box } from "../plane";
import { dot as spot, formula, INK, line, ltr, poly, rect, text, type P } from "../svg";
import type { Fact, Sim } from "../types";
import { fill, FRONT, looks, turned, viewOf, type View } from "./view";

/**
 * A plane cuts the double cone x² + y² = k²z², k = cot β. It turns around P = (kh, 0, h), a point of the cone, so P is always a vertex of the curve.
 * In the plane, with u from P along the axis of the curve and v across it, the curve is v² = 2pu − (1 − e²)u².
 */
type State = { tilt: number; beta: number; h: number; az: number; el: number };

const TOP = 4; // the cone is drawn between the heights −4 and 4
const LIMITS = { tilt: [0, 90], beta: [35, 70], h: [0, 3] } as const;
const held = (v: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, v));
const rad = (deg: number) => (deg * Math.PI) / 180;

export type Kind = "circle" | "ellipse" | "parabola" | "hyperbola";
export interface Conic { kind: Kind; k: number; /** Half the chord through a focus. */ p: number; e: number; /** 1 − e² */ A: number; a: number; b: number; c: number }
export function conicOf({ tilt, beta, h }: Pick<State, "tilt" | "beta" | "h">): Conic {
  const k = 1 / Math.tan(rad(beta));
  const [s, c] = [Math.sin(rad(tilt)), Math.cos(rad(tilt))];
  const e = s / Math.sin(rad(beta));
  const kind = Math.abs(tilt - beta) < 1e-9 ? "parabola" : tilt < 1e-9 ? "circle" : tilt < beta ? "ellipse" : "hyperbola";
  const p = k * h * (c + k * s);
  const A = 1 - e * e;
  const [a, b] = kind === "parabola" ? [Infinity, Infinity] : [p / Math.abs(A), p / Math.sqrt(Math.abs(A))];
  return { kind, k, p, e: kind === "parabola" ? 1 : e, A, a, b, c: a * e };
}
/** From the plane to space. */
export function inSpace(s: State, u: number, v: number): V3 {
  const { k } = conicOf(s);
  return [k * s.h - u * Math.cos(rad(s.tilt)), v, s.h + u * Math.sin(rad(s.tilt))];
}

const viewFor = (s: State) => {
  const r = TOP / Math.tan(rad(s.beta));
  return viewOf(s, [[-r, -r, -TOP], [r, r, TOP]], 172, [166, 190]);
};
const onCone = (k: number, phi: number, z: number): V3 => [k * z * Math.cos(phi), k * z * Math.sin(phi), z];
/** Is this side of the cone turned to the viewer? */
const facing = (k: number, v: View) => ([x, y, z]: V3) => dot([x, y, -k * k * z], v.eye) > 0;
const TURN = 2 * Math.PI;
const ring = (k: number, z: number, from = 0, to = TURN) => Array.from({ length: 73 }, (_, i) => onCone(k, from + ((to - from) * i) / 72, z));

/** A line of points in runs that look the same: what is behind the cone is dashed. */
function runs(v: View, ps: readonly { at: V3; seen: boolean }[], color: string, width: number): string {
  const out: string[] = [];
  for (let i = 0; i + 1 < ps.length;) {
    let j = i + 1;
    while (j + 1 < ps.length && ps[j].seen === ps[i].seen) j++;
    out.push(poly(ps.slice(i, j + 1).map((p) => v.to(p.at)), { color, width: ps[i].seen ? width : width * 0.7, dashed: !ps[i].seen }));
    i = j;
  }
  return out.join("");
}

function cone(v: View, k: number): string {
  const faces = facing(k, v);
  const steep = (k * v.eye[2]) / Math.hypot(v.eye[0], v.eye[1]);
  const at = Math.atan2(v.eye[1], v.eye[0]);
  const open = Math.abs(steep) < 1 ? Math.acos(steep) : null; // the two lines of the outline
  const arc = open === null ? [0, TURN] : v.eye[2] > 0 ? [at + open, at + TURN - open] : [at - open, at + open];
  return [TOP, -TOP].map((z) => {
    const cap = z * v.eye[2] > 0;
    return fill(v, [...ring(k, z, arc[0], arc[1]), ...(open === null ? [] : [[0, 0, 0] as V3])], INK.blue, 0.07) + runs(v, ring(k, z).map((p) => ({ at: p, seen: cap || faces(p) })), INK.line, 1.8);
  }).join("") + (open === null ? "" : [at + open, at - open].map((phi) => line(v.to(onCone(k, phi, TOP)), v.to(onCone(k, phi, -TOP)), { width: 1.8 })).join(""));
}

/** The curve on the cone, by the direction around the axis. It leaves the drawn part of the cone at z = ±TOP. */
function curveOnCone(s: State, v: View): string {
  const { k, kind } = conicOf(s);
  const [S, C] = [k * Math.sin(rad(s.tilt)), Math.cos(rad(s.tilt))];
  const faces = facing(k, v);
  const color = INK.purple;
  if (s.h < 1e-9) {
    if (kind === "circle" || kind === "ellipse") return "";
    const phi = Math.acos(held(-C / S, [-1, 1]));
    return [phi, -phi].map((f) => line(v.to(onCone(k, f, TOP)), v.to(onCone(k, f, -TOP)), { color, width: 3.5 })).join("");
  }
  const top = s.h * (S + C);
  const ends = S > 1e-9 ? [1, -1].map((sign) => ((sign * top) / TOP - C) / S).filter((x) => Math.abs(x) < 1).flatMap((x) => [Math.acos(x), TURN - Math.acos(x)]) : [];
  const phis = [...Array.from({ length: 361 }, (_, i) => (i * TURN) / 360), ...ends].sort((x, y) => x - y);
  const parts: { at: V3; seen: boolean }[][] = [[]];
  let side = 1;
  for (const phi of phis) {
    const z = top / (S * Math.cos(phi) + C);
    if (!(Math.abs(z) <= TOP * (1 + 1e-9))) { if (parts[parts.length - 1].length) parts.push([]); continue; }
    if (z * side < 0 && parts[parts.length - 1].length) parts.push([]);
    side = z;
    const at = onCone(k, phi, z);
    parts[parts.length - 1].push({ at, seen: faces(at) });
  }
  return parts.map((p) => runs(v, p, color, 3.5)).join("");
}

/** The part of the plane inside the box of the cone. */
function planeCorners(s: State): { corners: V3[]; far: V3 } {
  const { k } = conicOf(s);
  const r = k * TOP;
  const [dx, dz] = [-Math.cos(rad(s.tilt)), Math.sin(rad(s.tilt))];
  const spans = [[dx, k * s.h, r], [dz, s.h, TOP]].flatMap(([d, from, edge]) => (Math.abs(d) < 1e-9 ? [] : [[(-edge - from) / d, (edge - from) / d].sort((x, y) => x - y)]));
  const [low, high] = [Math.max(...spans.map((t) => t[0])), Math.min(...spans.map((t) => t[1]))];
  return { corners: [inSpace(s, low, -r), inSpace(s, high, -r), inSpace(s, high, r), inSpace(s, low, r)], far: inSpace(s, high, 0) };
}

// ---------- the curve in its own plane ----------

const FLAT: Box = { x: 344, y: 12, w: 288, h: 268 };
function flat(s: State, shown: (fact: string) => boolean): string {
  const { kind, k, p, A, a, b, c } = conicOf(s);
  const unit = FLAT.h / (6.9 * k); // the greatest circle fits
  const [wide, tall] = [FLAT.w / unit, FLAT.h / unit];
  const margin = Math.min(0.3 * wide, p / 2 + 0.06 * wide); // room for the directrix
  const point = s.h < 1e-9;
  // where P is, from the left. It moves smoothly while one kind of curve turns into another
  const from = point || kind === "parabola" ? (point ? wide / 2 : margin)
    : A > 0 ? Math.max(margin, wide / 2 - a)
    : margin + (Math.min(wide / 2 + a, wide - margin) - margin) * Math.min(1, -A / 0.4);
  const vertex = point || kind === "parabola" ? 0 : A > 0 ? -a : a;
  const plane = planeOf(vertex - from, vertex - from + wide, -tall / 2, tall / 2, FLAT);
  const at = (x: number, y: number): P => [plane.X(x), plane.Y(y)];
  const color = INK.purple;
  const draw = (f: (t: number) => readonly [number, number], to: number) => poly(Array.from({ length: 241 }, (_, i) => at(...f(to * (i / 120 - 1)))), { color, width: 3 });
  const reach = Math.acosh(1 + (2 * wide) / Math.max(a, 1e-9));
  const curve = point ? (A > 1e-9 ? spot(at(0, 0), color, 5) : [1, -1].map((sign) => line(at(-wide, -wide * sign * Math.sqrt(Math.max(0, -A))), at(wide, wide * sign * Math.sqrt(Math.max(0, -A))), { color, width: 3 })).join(""))
    : kind === "parabola" ? draw((y) => [(y * y) / (2 * p), y], tall)
    : A > 0 ? draw((t) => [a * Math.cos(t), b * Math.sin(t)], Math.PI)
    : draw((t) => [a * Math.cosh(t), b * Math.sinh(t)], reach) + draw((t) => [-a * Math.cosh(t), b * Math.sinh(t)], reach);
  const foci = point ? [] : kind === "parabola" ? [p / 2] : kind === "circle" ? [0] : [-c, c];
  const middle = plane.left < 0 && plane.right > 0;
  return clipped([
    middle ? axes(plane) : line(at(plane.left, 0), at(plane.right, 0), { color: INK.soft, width: 1.5 }),
    curve,
    shown("foci") ? foci.map((x) => spot(at(x, 0), INK.green, 5)).join("") + (kind === "parabola" && !point ? line(at(-p / 2, -tall), at(-p / 2, tall), { color: INK.green, width: 1.8, dashed: true }) : "") : "",
    point ? "" : spot(at(vertex, 0), INK.red, 5) + text(plane.X(vertex) + (A > 0 || kind === "parabola" ? 13 : -13), plane.Y(0) - 15, "P", { color: INK.red, bold: true }),
  ].join(""), FLAT) + rect(FLAT.x, FLAT.y, FLAT.w, FLAT.h, { color: INK.grid, width: 1.5 });
}

// ---------- in words ----------

const NAMES: Record<Kind, [curve: string, why: string, through: string]> = {
  circle: ["מעגל", "המישור מקביל לבסיס", "נקודה"],
  ellipse: ["אליפסה", "המישור פחות תלול מהקו היוצר", "נקודה"],
  parabola: ["פרבולה", "המישור מקביל לקו יוצר", "ישר אחד"],
  hyperbola: ["היפרבולה", "המישור תלול מהקו היוצר", "שני ישרים"],
};
/** How many decimals show two digits that aren't zero. */
const small = (v: number) => (v < 0.1 && v > 0 ? 1 - Math.floor(Math.log10(v)) : 2);
/** The equation around the middle of the curve (the vertex of a parabola), as text and as LaTeX. */
export function equationOf(c: Conic): { text: string; latex: string } {
  const [x, y] = c.kind === "parabola" ? [2 * c.p, 0] : [c.a ** 2, c.b ** 2];
  const [m, n] = [nice(x, small(x)), nice(y, small(y))];
  const sign = m.exact && n.exact ? ["=", "="] : ["≈", "\\approx "];
  if (c.kind === "parabola") return { text: `y² ${sign[0]} ${m.text}x`, latex: `y^2${sign[1]}${m.latex}x` };
  if (c.kind === "circle") return { text: `x² + y² ${sign[0]} ${m.text}`, latex: `x^2+y^2${sign[1]}${m.latex}` };
  const under = (t: string) => (t.includes("/") ? `(${t})` : t);
  const op = c.kind === "ellipse" ? "+" : "-";
  return { text: `x²/${under(m.text)} ${op === "-" ? "−" : op} y²/${under(n.text)} ${sign[0]} 1`, latex: `\\frac{x^2}{${m.text.includes("√") ? m.latex : m.text}}${op}\\frac{y^2}{${n.text.includes("√") ? n.latex : n.text}}${sign[1]}1` };
}
function facts(s: State): Fact[] {
  const c = conicOf(s);
  const [name, why, through] = NAMES[c.kind];
  if (s.h < 1e-9) return [{ id: "kind", label: "החתך", value: `${through}: המישור עובר דרך קודקוד החרוט` }];
  return [
    { id: "kind", label: "החתך", value: `${name}: ${why}` },
    { id: "e", label: "האקסצנטריות", value: `${exactly(c.e)}, היחס בין sin של זווית המישור ל-sin של הקו היוצר` },
    { id: "equation", label: "המשוואה", value: ltr(equationOf(c).text) },
    { id: "foci", label: c.kind === "parabola" ? "המוקד והמדריך" : "המוקדים", value: c.kind === "parabola" ? ltr(`(${exactly(c.p / 2, small(c.p))}, 0),  x = ${exactly(-c.p / 2, small(c.p))}`) : c.kind === "circle" ? "שניהם במרכז" : ltr(`(±${exactly(c.c, small(c.c))}, 0)`) },
  ];
}

const slope = (t: number) => (Math.atan(t) * 180) / Math.PI;
const EXAMPLES: Example<State>[] = [
  { title: "מעגל", state: { beta: 45, tilt: 0, h: 2 } },
  { title: "אליפסה", state: { beta: 45, tilt: slope(1 / 2), h: 1 } },
  { title: "פרבולה", state: { beta: 45, tilt: 45, h: 2 } },
  { title: "היפרבולה", state: { beta: 45, tilt: slope(2), h: 1 } },
  { title: "היפרבולה: מישור אנכי", state: { beta: 60, tilt: 90, h: 2 } },
  { title: "דרך הקודקוד: שני ישרים", state: { beta: 45, tilt: 75, h: 0 } },
];

/** From the picture to the plane y = 0, where both handles are. null when that plane is seen from its side. */
function middleOf(v: View): ((x: number, y: number) => [number, number]) | null {
  const [o, i, j] = ([[0, 0, 0], [1, 0, 0], [0, 0, 1]] as V3[]).map(v.to);
  const [ax, ay, bx, by] = [i[0] - o[0], i[1] - o[1], j[0] - o[0], j[1] - o[1]];
  const d = ax * by - ay * bx;
  if (Math.abs(d) < 0.12 * v.k ** 2) return null;
  return (x, y) => [((x - o[0]) * by - (y - o[1]) * bx) / d, (ax * (y - o[1]) - ay * (x - o[0])) / d];
}

export const coneSim: Sim<State> = {
  id: "cone-cut",
  title: "חתכי חרוט",
  about: "מטים מישור שחותך חרוט, והחתך הופך ממעגל לאליפסה, לפרבולה ולהיפרבולה. מימין העקומה כמו שהיא במישור",
  play: "מטה את המישור מאופקי ועד אנכי",
  initial: { ...(EXAMPLES[1].state as State), ...FRONT },
  draw(s, shown) {
    const v = viewFor(s);
    const { corners, far } = planeCorners(s);
    const P = inSpace(s, 0, 0);
    const [tip, foot] = [v.to(far), v.to(P)];
    const grab = middleOf(v) !== null;
    return {
      svg: [
        cone(v, conicOf(s).k),
        line(v.to([0, 0, TOP * 1.08]), v.to([0, 0, -TOP * 1.08]), { color: INK.soft, width: 1.3, dashed: true }),
        fill(v, corners, INK.orange, 0.16), poly(corners.map(v.to), { color: INK.orange, width: 1.5 }, true),
        curveOnCone(s, v),
        line(foot, tip, { color: INK.orange, width: 1.3, dashed: true }),
        spot(foot, INK.red, 5), text(foot[0] + 14, foot[1] + 12, "P", { color: INK.red, bold: true }),
        flat(s, shown),
        shown("equation") && s.h > 1e-9 ? formula(FLAT.x + 8, 300, equationOf(conicOf(s)).latex, INK.purple, 22) : "",
      ].join(""),
      handles: !grab ? [] : [
        { id: "P", label: "הנקודה P, מזיזה את המישור לאורך הקו היוצר", x: foot[0], y: foot[1], color: INK.red },
        { id: "tilt", label: "הקצה של המישור, מטה אותו", x: tip[0], y: tip[1], color: INK.orange },
      ],
      facts: facts(s),
      hint: grab ? "גוררים את הנקודה הכתומה כדי להטות את המישור, ואת התמונה עצמה כדי לסובב" : "מהכיוון הזה מטים את המישור במחוון. גוררים את התמונה כדי לסובב",
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["tilt", "beta", "h"], "מישור שלי"),
    { kind: "slider", label: "זווית המישור", value: s.tilt, text: `${rounded(s.tilt, 1)}°`, min: 0, max: 90, step: 1, set: (tilt) => ({ ...s, tilt }) },
    { kind: "slider", label: "זווית הקו היוצר", value: s.beta, text: `${s.beta}°`, min: LIMITS.beta[0], max: LIMITS.beta[1], step: 1, set: (beta) => ({ ...s, beta }) },
    { kind: "slider", label: "הגובה של P", value: s.h, text: rounded(s.h, 1), min: 0, max: LIMITS.h[1], step: 0.1, set: (h) => ({ ...s, h }) },
    looks(s),
  ],
  drag(s, id, x, y) {
    const to = middleOf(viewFor(s))?.(x, y);
    if (!to) return s;
    const k = 1 / Math.tan(rad(s.beta));
    // the nearest point of the line x = kz
    if (id === "P") return { ...s, h: held(Math.round(((k * to[0] + to[1]) / (k * k + 1)) * 10) / 10, LIMITS.h) };
    const turn = Math.round((Math.atan2(to[1] - s.h, k * s.h - to[0]) * 180) / Math.PI);
    const tilt = held(turn < -90 ? 90 : turn, LIMITS.tilt);
    return { ...s, tilt: Math.abs(tilt - s.beta) <= 1 ? s.beta : tilt }; // the parabola is a single angle, so it pulls
  },
  turn: turned,
  start: (s) => (s.tilt >= 90 ? { ...s, tilt: 0 } : s),
  step: (s, dt) => ({ state: { ...s, tilt: Math.min(90, s.tilt + 9 * dt) }, done: s.tilt + 9 * dt >= 90 }),
};
