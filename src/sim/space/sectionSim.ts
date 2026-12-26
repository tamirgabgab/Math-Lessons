import { cross, degrees, minus, norm, plus } from "../../spatial/common";
import { pickExample, type Example } from "../examples";
import { exactly } from "../plane";
import { dot as spot, INK, ltr } from "../svg";
import type { Control, Sim } from "../types";
import { areaOf, bodyFor, frontOf, KINDS, SIZES, type Kind, type Sizes } from "./bodies";
import { cutBy, nearestOn, placeText, shapeName, type Edge } from "./section";
import { drawMesh, edgesOf, fill, FRONT, looks, nameAt, stroke, turned, viewOf } from "./view";

/** A plane through three points on the edges cuts a body. */
type State = { kind: string; a: number; b: number; deg: number; h: number; e1: number; t1: number; e2: number; t2: number; e3: number; t3: number; az: number; el: number; left: number };
const FLAT = KINDS.filter(([k]) => k !== "cone" && k !== "cylinder");
const kindOf = (s: State): Kind => (FLAT.some(([k]) => k === s.kind) ? (s.kind as Kind) : "box");
const sizes = (s: State): Sizes => ({ a: s.a, b: s.b, deg: s.deg, h: s.h });
const NAMES = ["P", "Q", "R"] as const;
const PENS = [INK.red, INK.green, INK.orange];

function parts(s: State) {
  const body = bodyFor(kindOf(s), sizes(s));
  const v = body.mesh.v;
  const edges: Edge[] = edgesOf(body.mesh);
  const on = ([1, 2, 3] as const).map((i) => ({ edge: Math.min(edges.length - 1, Math.max(0, Math.round(s[`e${i}`]))), t: s[`t${i}`] }));
  const points = on.map(({ edge, t }) => plus(v[edges[edge][0]], minus(v[edges[edge][1]], v[edges[edge][0]]), t));
  return { body, v, edges, on, points, view: viewOf(s, Object.values(v)) };
}
/** The state with the points on the edges that are named, such as "AB". */
function through(kind: Kind, size: Partial<Sizes>, where: readonly (readonly [string, string, number])[]): Partial<State> {
  const edges = edgesOf(bodyFor(kind, { a: 4, b: 4, deg: 60, h: 4 }).mesh);
  const at = where.map(([a, b, t]) => { const i = edges.findIndex((e) => e.includes(a) && e.includes(b)); return { e: i, t: edges[i][0] === a ? t : 1 - t }; });
  return { kind, ...size, ...frontOf(kind), e1: at[0].e, t1: at[0].t, e2: at[1].e, t2: at[1].t, e3: at[2].e, t3: at[2].t };
}
const CUBE = { a: 4, b: 4, h: 4 };
const EXAMPLES: Example<State>[] = [
  { title: "קובייה: משולש שווה צלעות", state: through("box", CUBE, [["A", "B", 0], ["C", "B", 0], ["B'", "B", 0]]) },
  { title: "קובייה: משושה משוכלל", state: through("box", CUBE, [["A", "B", 0.5], ["B", "C", 0.5], ["C", "C'", 0.5]]) },
  { title: "קובייה: מעוין דרך A ו-C'", state: through("box", CUBE, [["A", "B", 0], ["B", "B'", 0.5], ["C'", "D'", 0]]) },
  { title: "תיבה: מחומש", state: through("box", { a: 4, b: 3, h: 5 }, [["A", "B", 0.5], ["B", "C", 0.5], ["D", "D'", 0.75]]) },
  { title: "פירמידה: מקביל לבסיס", state: through("pyramid4", { a: 6, b: 6, h: 5 }, [["S", "A", 0.5], ["S", "B", 0.5], ["S", "C", 0.5]]) },
  { title: "פירמידה: דרך AB ואמצע SC", state: through("pyramid4", { a: 6, b: 6, h: 5 }, [["A", "B", 0], ["B", "C", 0], ["S", "C", 0.5]]) },
  { title: "מנסרה: דרך A ושני מקצועות", state: through("prism", { a: 4, b: 4, deg: 60, h: 5 }, [["A", "B", 0], ["B", "B'", 0.5], ["C", "C'", 0.75]]) },
];

export const sectionSim: Sim<State> = {
  id: "section",
  title: "חתך של גוף במישור",
  about: "שלוש נקודות על המקצועות קובעות מישור. גוררים אותן ורואים איזה מצולע נוצר בגוף",
  play: "מסובב את הגוף סיבוב שלם",
  initial: { kind: "box", ...CUBE, deg: 60, ...(through("box", CUBE, [["A", "B", 0], ["C", "B", 0], ["B'", "B", 0]]) as Pick<State, "e1" | "t1" | "e2" | "t2" | "e3" | "t3">), ...FRONT, left: 0 },
  draw(s) {
    const { body, v, edges, on, points, view } = parts(s);
    const n = cross(minus(points[1], points[0]), minus(points[2], points[0]));
    const line = norm(n) < 1e-9 * view.size ** 2;
    const cut = line ? [] : cutBy(v, edges, points[0], n);
    const mesh = drawMesh(view, body.mesh);
    const real = cut.length >= 3;
    const others = cut.filter((p) => !points.some((q) => norm(minus(p, q)) < 1e-6 * view.size));
    return {
      svg: [
        mesh.svg,
        real ? fill(view, cut, INK.purple, 0.3) : "",
        ...(real ? cut.map((p, i) => stroke(view, p, cut[(i + 1) % cut.length], mesh.walls, { color: INK.purple, width: 3.2 })) : []),
        ...others.map((p) => spot(view.to(p), INK.purple, 4)),
        ...body.names.map((name) => nameAt(view, v[name], name)),
        ...points.map((p, i) => nameAt(view, p, NAMES[i], view.middle, PENS[i], on[i].t <= 0 || on[i].t >= 1 ? 36 : 17)),
      ].join(""),
      handles: points.map((p, i) => { const [x, y] = view.to(p); return { id: NAMES[i], label: `הנקודה ${NAMES[i]}, נעה על המקצועות`, x, y, color: PENS[i] }; }),
      facts: real
        ? [
            { id: "shape", label: "החתך", value: shapeName(cut) },
            { id: "area", label: "שטח החתך", value: exactly(areaOf(cut), 2) },
            { id: "angle", label: "הזווית עם הבסיס", value: `${exactly(degrees(Math.abs(n[2]) / norm(n)), 2)}°` },
            { id: "places", label: "הנקודות", value: on.map((o, i) => ltr(placeText(edges[o.edge], o.t, NAMES[i]))).join(", ") },
          ]
        : [],
      ...(line ? { note: "שלוש הנקודות על ישר אחד, ולכן הן לא קובעות מישור. מזיזים אחת מהן" } : real ? {} : { note: "המישור רק נוגע בגוף ולא חותך אותו" }),
      hint: "גוררים את P, Q, R על המקצועות, ואת התמונה עצמה כדי לסובב",
    };
  },
  controls(s) {
    const kind = kindOf(s);
    const slider = (key: keyof Sizes): Control<State>[] => (SIZES[kind][key] ? [{ kind: "slider", label: SIZES[kind][key]!, value: s[key], text: `${exactly(s[key])}${key === "deg" ? "°" : ""}`, min: key === "deg" ? 30 : 1, max: key === "deg" ? 150 : 10, step: key === "deg" ? 5 : 0.5, set: (x) => ({ ...s, [key]: x }) }] : []);
    const first: Record<string, Partial<State>> = { box: EXAMPLES[0].state, pyramid4: EXAMPLES[4].state, prism: EXAMPLES[6].state, pyramid3: through("pyramid3", {}, [["S", "A", 0.5], ["A", "B", 0.5], ["B", "C", 0.5]]) };
    return [
      pickExample(s, EXAMPLES, ["kind", "a", "e1", "t1", "e2", "t2", "e3", "t3"], "חתך שלי"),
      { kind: "choice", label: "הגוף", value: kind, options: FLAT, set: (k) => ({ ...s, ...first[k], kind: k, ...frontOf(k) }) },
      ...(["a", "b", "deg", "h"] as const).flatMap(slider),
      looks(s, frontOf(kind)),
    ];
  },
  drag(s, id, x, y) {
    const { v, edges, on, view } = parts(s);
    const i = NAMES.indexOf(id as "P");
    if (i < 0) return s;
    const { edge, t } = nearestOn(view, v, edges, on[i].edge, x, y);
    return { ...s, [`e${i + 1}`]: edge, [`t${i + 1}`]: t };
  },
  turn: turned,
  start: (s) => ({ ...s, left: s.left > 0 ? s.left : 360 }),
  step(s, dt) {
    const by = Math.min(s.left, 45 * dt);
    return { state: { ...s, az: (s.az + by) % 360, left: s.left - by }, done: s.left - by <= 1e-9 };
  },
};
