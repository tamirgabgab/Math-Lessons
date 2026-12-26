import { bodyOf, FRAMES, type Frame } from "../../spatial/basis";
import { minus, plus, type V3 } from "../../spatial/common";
import { nice } from "../../draw/nice";
import { pickExample, type Example } from "../examples";
import { INK } from "../svg";
import type { Sim } from "../types";
import { frontOf } from "./bodies";
import { nearestOn, placeText, type Edge } from "./section";
import { drawMesh, edgesOf, FRONT, head, looks, nameAt, sideName, stroke, turned, viewOf } from "./view";

/** The vectors u, v, w in a body, two points on its edges, and the vector between them written by u, v, w. */
type State = { frame: string; e1: number; t1: number; e2: number; t2: number; way: boolean; az: number; el: number; left: number };
const AXES: Record<Frame, V3[]> = { box: [[3.4, 0, 0], [0, 2.8, 0], [0, 0, 3.2]], prism: [[3.4, 0, 0], [1.5, 2.9, 0], [0, 0, 3.4]], pyramid: [[3.4, 0, 0], [0.4, 3.2, 0], [1.9, 1.6, 3.6]], tetra: [[3.6, 0, 0], [1.6, 3.2, 0], [1.7, 1.1, 3.4]] };
const frameOf = (s: State): Frame => (FRAMES.some(([f]) => f === s.frame) ? (s.frame as Frame) : "box");
const PENS = [INK.red, INK.green, INK.purple];
const letters = ["u", "v", "w"];

export function parts(s: State) {
  const body = bodyOf(frameOf(s));
  const axes = AXES[body.frame];
  const coefs = Object.fromEntries(body.names.map((n) => [n, body.at[n].map((p) => p[0] ?? 0) as unknown as V3]));
  const place = (c: V3): V3 => c.reduce<V3>((sum, k, i) => plus(sum, axes[i], k), [0, 0, 0]);
  const v = Object.fromEntries(body.names.map((n) => [n, place(coefs[n])]));
  const mesh = { v, faces: body.faces };
  const edges: Edge[] = edgesOf(mesh);
  const on = ([1, 2] as const).map((i) => ({ edge: Math.min(edges.length - 1, Math.max(0, Math.round(s[`e${i}`]))), t: s[`t${i}`] }));
  const at = on.map(({ edge: e, t }) => plus(coefs[edges[e][0]], minus(coefs[edges[e][1]], coefs[edges[e][0]]), t));
  return { body, axes, place, mesh, edges, on, at, joined: minus(at[1], at[0]), view: viewOf(s, Object.values(v)) };
}
/** ½u + v − w */
export function sumOf(c: V3): string {
  const out = c.map((k, i) => {
    if (Math.abs(k) < 1e-9) return "";
    const size = nice(Math.abs(k), 2).text;
    return `${k < 0 ? "- " : "+ "}${size === "1" ? "" : size.includes("/") ? `(${size})` : size}${letters[i]}`;
  }).filter(Boolean).join(" ");
  return out ? out.replace(/^\+ /, "").replace(/^- /, "-") : "0";
}
function between(frame: Frame, one: readonly [string, string, number], two: readonly [string, string, number]): Partial<State> {
  const body = bodyOf(frame);
  const edges = edgesOf({ v: {}, faces: body.faces });
  const [a, b] = [one, two].map(([p, q, t]) => { const e = edges.findIndex((x) => x.includes(p) && x.includes(q)); return { e, t: edges[e][0] === p ? t : 1 - t }; });
  return { frame, ...frontOf(frame), e1: a.e, t1: a.t, e2: b.e, t2: b.t };
}
const EXAMPLES: Example<State>[] = [
  { title: "תיבה: אמצעי מקצועות", state: between("box", ["A", "B", 0.5], ["C", "C'", 0.5]) },
  { title: "תיבה: האלכסון BD'", state: between("box", ["B", "C", 0], ["D", "D'", 1]) },
  { title: "מנסרה: יחס 1:2", state: between("prism", ["B", "C", 1 / 3], ["A'", "C'", 0.5]) },
  { title: "פירמידה מרובעת", state: between("pyramid", ["A", "B", 0.5], ["S", "C", 1 / 3]) },
  { title: "פירמידה משולשת", state: between("tetra", ["B", "C", 0.5], ["A", "S", 2 / 3]) },
];

export const uvwSim: Sim<State> = {
  id: "uvw",
  title: "וקטורים u, v, w בגוף",
  about: "גוררים את M ו-N על המקצועות ורואים איך הווקטור MN נבנה מ-u, v ו-w",
  play: "מסובב את הגוף סיבוב שלם",
  initial: { ...(between("box", ["A", "B", 0.5], ["C", "C'", 0.5]) as Pick<State, "frame" | "e1" | "t1" | "e2" | "t2">), way: true, ...FRONT, left: 0 },
  draw(s) {
    const { body, axes, place, mesh, edges, on, at, joined, view } = parts(s);
    const drawn = drawMesh(view, mesh);
    const [m, n] = at.map(place);
    const O = mesh.v[body.O];
    const arrow = (a: V3, b: V3, color: string, width: number) => stroke(view, a, b, drawn.walls, { color, width }) + head(view, a, b, color);
    // from M to N along u, then v, then w
    let from = m;
    const steps = s.way ? joined.map((k, i) => {
      if (Math.abs(k) < 1e-9) return "";
      const to = plus(from, axes[i], k);
      const out = arrow(from, to, PENS[i], 2.6) + sideName(view, from, to, sumOf([0, 1, 2].map((j) => (j === i ? k : 0)) as unknown as V3), PENS[i]);
      from = to;
      return out;
    }) : [];
    return {
      svg: [
        drawn.svg,
        ...axes.map((a, i) => arrow(O, plus(O, a), PENS[i], 3.2) + sideName(view, O, plus(O, a), letters[i], PENS[i])),
        ...steps,
        arrow(m, n, INK.blue, 4),
        ...body.names.map((x) => nameAt(view, mesh.v[x], x)),
        ...[m, n].map((p, i) => nameAt(view, p, "MN"[i], view.middle, INK.blue, on[i].t <= 0 || on[i].t >= 1 ? 36 : 17)),
      ].join(""),
      handles: [m, n].map((p, i) => { const [x, y] = view.to(p); return { id: "MN"[i], label: `הנקודה ${"MN"[i]}, נעה על המקצועות`, x, y, color: INK.blue }; }),
      facts: [
        { id: "m", label: "המקום של M", value: placeText(edges[on[0].edge], on[0].t, "M") },
        { id: "n", label: "המקום של N", value: placeText(edges[on[1].edge], on[1].t, "N") },
        { id: "am", label: `הווקטור ${body.O}M`, value: sumOf(at[0]) },
        { id: "an", label: `הווקטור ${body.O}N`, value: sumOf(at[1]) },
        { id: "mn", label: "הווקטור MN", value: sumOf(joined) },
      ],
      hint: "גוררים את M ואת N על המקצועות, ואת התמונה עצמה כדי לסובב",
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["frame", "e1", "t1", "e2", "t2"], "נקודות שלי"),
    { kind: "choice", label: "הגוף", value: frameOf(s), options: FRAMES, set: (frame) => ({ ...s, ...(EXAMPLES.find((e) => e.state.frame === frame)?.state ?? {}) }) },
    { kind: "check", label: "הדרך מ-M ל-N לפי u, v, w", value: s.way, set: (way) => ({ ...s, way }) },
    looks(s, frontOf(s.frame)),
  ],
  drag(s, id, x, y) {
    const { mesh, edges, on, view } = parts(s);
    const i = "MN".indexOf(id);
    if (i < 0) return s;
    const { edge, t } = nearestOn(view, mesh.v, edges, on[i].edge, x, y);
    return { ...s, [`e${i + 1}`]: edge, [`t${i + 1}`]: t };
  },
  turn: turned,
  start: (s) => ({ ...s, left: s.left > 0 ? s.left : 360 }),
  step(s, dt) {
    const by = Math.min(s.left, 45 * dt);
    return { state: { ...s, az: (s.az + by) % 360, left: s.left - by }, done: s.left - by <= 1e-9 };
  },
};
