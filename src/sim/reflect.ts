import { at as valueAt, curveOf, curveTex, lineOf, lineTex, type Quad } from "../analytic/curve";
import { written } from "../steps/radical";
import { toPlain } from "../word/plain";
import { pickExample, type Example } from "./examples";
import { run, slider } from "./mechanics";
import { clipped, exactly } from "./plane";
import { angleOf, arc, dot, formula, INK, line, ltr, norm, poly, text, type P } from "./svg";
import { H, W, type Control, type Fact, type Sim } from "./types";

/**
 * Light that a conic sends back. It leaves one focus and comes to the other one (ellipse), leaves as a beam (parabola), or
 * looks as if it came from the other focus (hyperbola). Every ray goes the same length in the same time, so the ends of the
 * rays are always one front, and they meet at one moment when they meet at all.
 */
type State = {
  kind: string;
  a: number; b: number; p: number;
  /** The light comes to the parabola from far away, `tilt` degrees from the axis. */
  far: boolean; tilt: number;
  /** The point of the curve: an angle on the ellipse (x = a·cos u), and y on the other two. */
  u: number;
  /** How far the source is from the focus. */
  dx: number; dy: number;
  /** In the beam, beside the ray of the point itself. 1: only that one. */
  rays: number;
  t: number;
  /** Whether the hyperbola is among the examples: it isn't in the program of the school. */
  more: boolean;
};
type V = readonly [number, number];

const rad = (deg: number) => (deg * Math.PI) / 180;
const plus = (a: V, b: V, k = 1): V => [a[0] + k * b[0], a[1] + k * b[1]];
const dotted = (a: V, b: V) => a[0] * b[0] + a[1] * b[1];
const sized = (a: V): V => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n]; };
const away = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const half = (v: number) => Math.round(v * 2) / 2 || 0;
const held = (v: number, most: number) => Math.min(most, Math.max(-most, v));

const halfFocal = (s: State) => Math.sqrt(s.kind === "ellipse" ? s.a ** 2 - s.b ** 2 : s.a ** 2 + s.b ** 2);
/** The focus of the source, and the one that the light goes to or seems to come from. */
export const fociOf = (s: State): V[] => (s.kind === "parabola" ? [[s.p / 2, 0]] : s.kind === "ellipse" ? [[-halfFocal(s), 0], [halfFocal(s), 0]] : [[halfFocal(s), 0], [-halfFocal(s), 0]]);
const PARABOLA: { k: number; at: P; top: number } = { k: 31, at: [90, H / 2], top: 5.5 };
/** The picture: pixels in one unit, where the origin is, and how high the mirror goes. */
function frame(s: State): typeof PARABOLA {
  if (s.kind === "ellipse") return { k: Math.min(286 / s.a, 166 / s.b), at: [W / 2, H / 2], top: s.b };
  if (s.kind === "parabola") return PARABOLA;
  const c = halfFocal(s);
  const [k, left] = [W / (3.2 * c), W * 0.39];
  // a flat hyperbola goes out of the picture on the right, and not above
  return { k, at: [left, H / 2], top: Math.min(0.9 * c, s.b * Math.sqrt(((W - 20 - left) / (k * s.a)) ** 2 - 1)) };
}
/** The last round y on the mirror. */
const lastOf = (s: State) => Math.floor(frame(s).top * 2) / 2;
/** A light that is more tilted would come to the edge of the mirror from behind. */
const tiltOf = (s: State) => Math.min(20, Math.floor((Math.atan(s.p / frame(s).top) * 180) / Math.PI));
/** Zero on the curve, and negative inside the mirror, where the focus is. */
const quadOf = (s: State): Quad => (s.kind === "parabola" ? [0, 1, -2 * s.p, 0, 0] : s.kind === "ellipse" ? [1 / s.a ** 2, 1 / s.b ** 2, 0, 0, -1] : [-1 / s.a ** 2, 1 / s.b ** 2, 0, 0, 1]);
const level = (s: State, [x, y]: V) => valueAt(quadOf(s), { x, y });
const isInside = (s: State) => { const at = sourceOf(s); return level(s, at) < -0.02 && (s.kind !== "hyperbola" || at[0] > 0); };
const pointAt = (s: State, u: number): V => (s.kind === "parabola" ? [u ** 2 / (2 * s.p), u] : s.kind === "ellipse" ? [s.a * Math.cos(rad(u)), s.b * Math.sin(rad(u))] : [s.a * Math.sqrt(1 + (u / s.b) ** 2), u]);
/** Square to the mirror, toward its inner side. */
const normalAt = (s: State, [x, y]: V): V => { const [A, B, C] = quadOf(s); return sized([-2 * A * x - C, -2 * B * y]); };
const sourceOf = (s: State): V => plus(fociOf(s)[0], [s.dx, s.dy]);
const focused = (s: State) => (s.far ? !s.tilt : !s.dx && !s.dy);

/** Where the front of a light that comes from far away begins, and the length of the way of every ray when the light is at its place. */
const RIGHT = (W - PARABOLA.at[0]) / PARABOLA.k;
const wayOf = (s: State) => (s.kind === "ellipse" ? 2 * s.a : s.kind === "parabola" ? RIGHT + s.p / 2 : 3.6 * halfFocal(s) - 2 * s.a);
export interface Ray { from: V; at: V; /** The direction after the mirror. */ out: V; normal: V; /** Until it meets the mirror again. */ room: number }
export function rayAt(s: State, u: number): Ray {
  const at = pointAt(s, u);
  const normal = normalAt(s, at);
  const far: V = [-Math.cos(rad(s.tilt)), -Math.sin(rad(s.tilt))];
  const from = s.far ? plus(at, far, -dotted(plus(at, [RIGHT, 0], -1), far)) : sourceOf(s);
  const d = s.far ? far : sized(plus(at, from, -1));
  const out = plus(d, normal, -2 * dotted(d, normal));
  // the mirror is a curve of the second degree, so along the ray it's a parabola that begins at 0
  const [one, two] = [level(s, plus(at, out)), level(s, plus(at, out, -1))];
  const [A, B] = [(one + two) / 2, (one - two) / 2];
  const again = Math.abs(A) < 1e-9 ? Infinity : -B / A;
  // the other branch of the hyperbola isn't a mirror
  return { from, at, out, normal, room: again > 1e-9 && (s.kind !== "hyperbola" || at[0] + again * out[0] > 0) ? again : Infinity };
}
/** Where the light of a ray is after this length. */
export function lightAt(r: Ray, length: number): V {
  const first = away(r.from, r.at);
  return length <= first ? plus(r.from, sized(plus(r.at, r.from, -1)), Math.max(0, length)) : plus(r.at, r.out, Math.min(length - first, r.room));
}
const beamOf = (s: State) => {
  if (s.rays < 2) return [s.u];
  const { top } = frame(s);
  return [s.u, ...Array.from({ length: s.rays }, (_, i) => (s.kind === "ellipse" ? (360 * (i + 0.5)) / s.rays : top * ((2 * i + 1) / s.rays - 1)))];
};

/** The line through the point in this direction. */
const through = ([x, y]: V, [dx, dy]: V): Quad => (Math.abs(dx) < 1e-9 ? [0, 0, 1, 0, -x] : lineOf(dy / dx, y - (dy / dx) * x));
const linesOf = (s: State): Quad[] => { const at = pointAt(s, s.u); const n = normalAt(s, at); return [through(at, [-n[1], n[0]]), through(at, n)]; };
/** The tangent and the normal at the point, for the board. */
export const linesTex = (state: unknown): string[] => linesOf(state as State).map((q) => (q.every((v) => written(v).exact) ? lineTex(q) : lineTex(q).replace("=", "\\approx ")));
let last = { key: "", lines: [""] };
/** The same two as text. Kept, because the picture is drawn on every frame. */
function linesText(s: State): string[] {
  const key = [s.kind, s.a, s.b, s.p, s.u].join();
  if (last.key !== key) last = { key, lines: linesTex(s).map((t) => ltr(toPlain(t))) };
  return last.lines;
}

const BASE = { a: 5, b: 3, p: 4, far: false, tilt: 0, dx: 0, dy: 0, rays: 15, t: 1 };
const EXAMPLES: Example<State>[] = [
  { title: "אליפסה: ממוקד למוקד", state: { ...BASE, kind: "ellipse", u: 60 } },
  { title: "פרבולה: פנס", state: { ...BASE, kind: "parabola", u: 4 } },
  { title: "פרבולה: צלחת לוויין", state: { ...BASE, kind: "parabola", u: 4, far: true } },
  { title: "אליפסה: מקור שזז מהמוקד", state: { ...BASE, kind: "ellipse", u: 60, dx: 1.5, dy: 1 } },
];
const HYPERBOLA: Example<State> = { title: "היפרבולה: כאילו מהמוקד השני", state: { ...BASE, kind: "hyperbola", a: 3, b: 4, u: 3 } };

/** After the curve has changed the point and the source are still on it and inside it. */
function fitted(s: State): State {
  const out = { ...s, b: s.kind === "ellipse" ? Math.min(s.a, s.b) : s.b };
  const next = { ...out, u: s.kind === "ellipse" ? s.u : held(s.u, lastOf(out)), tilt: held(s.tilt, tiltOf(out)) };
  return isInside(next) ? next : { ...next, dx: 0, dy: 0 };
}

export const reflect: Sim<State> = {
  id: "reflect",
  title: "תכונת ההחזרה",
  about: "קרניים שיוצאות ממוקד וחוזרות מאליפסה או מפרבולה. גוררים את נקודת הפגיעה ואת מקור האור",
  play: "שולח את כל הקרניים יחד",
  initial: { ...(EXAMPLES[0].state as State), more: false },
  draw(s) {
    const { k, at: O, top } = frame(s);
    const at = ([x, y]: V): P => [O[0] + k * x, O[1] - k * y];
    const foci = fociOf(s);
    const source = sourceOf(s);
    const length = s.t * wayOf(s);
    const mirror = Array.from({ length: 121 }, (_, i) => at(pointAt(s, s.kind === "ellipse" ? 3 * i : top * (i / 60 - 1))));
    const rays = beamOf(s).map((u) => rayAt(s, u));
    const [main] = rays;
    const shown = rays.map((r, i) => {
      const color = i ? INK.orange : INK.red;
      const now = lightAt(r, length);
      const turned = length > away(r.from, r.at);
      const back = s.kind === "hyperbola" && turned ? line(at(r.at), at(plus(r.at, r.out, -away(r.at, foci[1]))), { color: INK.soft, width: i ? 1 : 1.8, dashed: true }) : "";
      return back + poly([r.from, ...(turned ? [r.at] : []), now].map(at), { color, width: i ? 1.5 : 3 }) + dot(at(now), color, i ? 3 : 4.5);
    }).reverse().join("");
    const P = at(main.at);
    const long = 900 / k;
    const tangent: V = [-main.normal[1], main.normal[0]];
    const N = angleOf([0, 0], [main.normal[0], -main.normal[1]]);
    // the two angles are equal, one on each side of the normal
    const turn = norm(angleOf([0, 0], [main.out[0], -main.out[1]]) - N);
    const size = Math.min(turn, 360 - turn);
    const angles = size > 1 ? arc(P, 30, N, size, { color: INK.purple, width: 2.5 }) + arc(P, 30, N - size, size, { color: INK.purple, width: 2.5 }) : "";
    const named = (v: V, name: string) => dot(at(v), INK.blue, 5) + text(at(v)[0], at(v)[1] + 20, name, { color: INK.blue, size: 16 });
    const [tangentText, normalText] = linesText(s);
    const facts: Fact[] = [
      { id: "tangent", label: "משוואת המשיק", value: tangentText },
      { id: "normal", label: "משוואת הנורמל", value: normalText },
      { id: "angle", label: "הזווית בין כל קרן לנורמל", value: ltr(`${exactly(size, 1)}°`) },
      { id: "focus", label: foci.length > 1 ? "המוקדים" : "המוקד", value: ltr(foci.map(([x]) => `(${exactly(x)}, 0)`).sort().join(" , ")) },
      ...(s.kind === "ellipse" ? [{ id: "sum", label: ltr("PF₁ + PF₂"), value: ltr(`2a = ${exactly(2 * s.a)}`) }] : []),
    ];
    return {
      svg: clipped([
        line([0, O[1]], [W, O[1]], { color: INK.grid, width: 1.5 }), line([O[0], 0], [O[0], H], { color: INK.grid, width: 1.5 }),
        line(at(plus(main.at, tangent, -long)), at(plus(main.at, tangent, long)), { color: INK.green, width: 2 }),
        line(P, at(plus(main.at, main.normal, 90 / k)), { color: INK.purple, width: 1.6, dashed: true }),
        shown, angles, poly(mirror, { color: INK.blue, width: 4 }),
        ...(foci.length > 1 ? [...foci].sort((a, b) => a[0] - b[0]).map((f, i) => named(f, i ? "F₂" : "F₁")) : [named(foci[0], "F")]),
        formula(10, 8, curveTex(curveOf(quadOf(s))), INK.blue, 18),
      ].join(""), { x: 0, y: 0, w: W, h: H }),
      handles: [
        { id: "point", label: "נקודת הפגיעה", x: P[0], y: P[1], color: INK.green },
        ...(s.far ? [] : [{ id: "source", label: "מקור האור", x: at(source)[0], y: at(source)[1], color: INK.orange }]),
      ],
      facts,
      ...(focused(s) ? {} : { note: s.far ? "הקרניים לא מקבילות לציר, ולכן הן לא נפגשות במוקד." : "מקור האור לא במוקד, ולכן הקרניים לא נפגשות בנקודה אחת." }),
    };
  },
  controls(s) {
    const shape = (key: "a" | "b" | "p", min: number, max: number): Control<State> => ({ ...slider(s, key, key, min, max, 0.5), set: (v: number) => fitted({ ...s, [key]: v }) } as Control<State>);
    return [
      pickExample(s, s.more || s.kind === "hyperbola" ? [...EXAMPLES, HYPERBOLA] : EXAMPLES, ["kind", "a", "b", "p", "far", "tilt", "dx", "dy"], "עקומה שלי"),
      ...(s.kind === "parabola"
        ? [{ kind: "choice" as const, label: "האור", value: String(s.far), options: [["false", "יוצא מהמוקד"], ["true", "מגיע במקביל לציר"]] as const, set: (v: string) => ({ ...s, far: v === "true", tilt: 0, dx: 0, dy: 0 }) }, shape("p", 1, 8)]
        : [shape("a", s.kind === "ellipse" ? 2 : 1, 8), shape("b", 1, s.kind === "ellipse" ? s.a : 8)]),
      ...(s.far ? [slider(s, "tilt", "הנטייה מהציר", -tiltOf(s), tiltOf(s), 1, "°")] : []),
      slider(s, "rays", "קרניים באלומה", 1, 31, 1),
      { ...slider(s, "t", "האור בדרך", 0, 1, 0.005), text: `${Math.round(s.t * 100)}%` } as Control<State>,
      ...(!s.far && !focused(s) ? [{ kind: "button" as const, label: "החזר את המקור למוקד", apply: () => ({ ...s, dx: 0, dy: 0 }) }] : []),
    ];
  },
  drag(s, id, px, py) {
    const { k, at: O } = frame(s);
    const [x, y] = [(px - O[0]) / k, (O[1] - py) / k];
    if (id === "source") {
      const [f] = fociOf(s);
      // the focus itself is easy to hit
      const [dx, dy] = Math.hypot(x - f[0], y) * k < 10 ? [0, 0] : [Number((x - f[0]).toFixed(2)), Number(y.toFixed(2))];
      const next = { ...s, dx, dy };
      return isInside(next) ? next : s;
    }
    if (s.kind !== "ellipse") return { ...s, u: held(half(y), lastOf(s)) };
    // a round x, or a round y near the ends, where x hardly changes
    const turn = Math.atan2(y / s.b, x / s.a);
    const [c, v] = [Math.cos(turn), Math.sin(turn)];
    const near = (w: number, whole: number) => held(half(w * whole) / whole, 1);
    const u = Math.abs(c) < 0.9 ? Math.acos(near(c, s.a)) * (v < 0 ? -1 : 1) : c > 0 ? Math.asin(near(v, s.b)) : Math.PI - Math.asin(near(v, s.b));
    return { ...s, u: (u * 180) / Math.PI };
  },
  ...run<State>(() => 4),
};
