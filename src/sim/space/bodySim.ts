import { degrees, dot, minus, norm, type V3 } from "../../spatial/common";
import { pickExample, type Example } from "../examples";
import { exactly } from "../plane";
import { INK, ltr, poly } from "../svg";
import type { Control, Fact, Sim } from "../types";
import { bodyFor, frontOf, KINDS, netOf, SIZES, type Body, type Kind, type Sizes } from "./bodies";
import { angleArc, drawMesh, fill, FRONT, looks, nameAt, rightMark, sideName, stroke, turned, viewOf, type View, type Wall } from "./view";

/** A body of the Bagrut that turns with the mouse: the triangle of an angle, a height with its projection, and the net. */
export type BodyState = { kind: string; a: number; b: number; deg: number; h: number; show: string; pick: string; net: number; az: number; el: number; left: number };
const SHOWS = [["body", "הגוף"], ["angle", "זווית והמשולש שלה"], ["drop", "גובה והיטל"], ["net", "פריסה"]] as const;
const EXAMPLES: Example<BodyState>[] = ([
  { title: "האלכסון של תיבה והבסיס", state: { kind: "box", a: 4, b: 3, h: 5, show: "angle", pick: "base" } },
  { title: "מישור אלכסוני בתיבה והבסיס", state: { kind: "box", a: 4, b: 4, h: 3, show: "angle", pick: "plane" } },
  { title: "פאה ובסיס בפירמידה מרובעת", state: { kind: "pyramid4", a: 6, b: 6, h: 4, show: "angle", pick: "plane" } },
  { title: "מקצוע ובסיס בפירמידה משולשת", state: { kind: "pyramid3", a: 6, h: 5, show: "angle", pick: "base" } },
  { title: "מרכז הבסיס והפאה", state: { kind: "pyramid4", a: 6, b: 6, h: 4, show: "drop", pick: "plane" } },
  { title: "ההיטל של אלכסון על פאה", state: { kind: "box", a: 4, b: 3, h: 5, show: "drop", pick: "side" } },
  { title: "פריסה של חרוט", state: { kind: "cone", a: 3, h: 4, show: "net", net: 0 } },
  { title: "פריסה של פירמידה", state: { kind: "pyramid4", a: 6, b: 6, h: 4, show: "net", net: 0 } },
] as Example<BodyState>[]).map((e) => ({ ...e, state: { ...e.state, ...frontOf(e.state.kind!) } }));
const num = (v: number) => exactly(v, 2);
const deg = (v: number) => `${num(v)}°`;
const kindOf = (s: BodyState): Kind => (KINDS.some(([k]) => k === s.kind) ? (s.kind as Kind) : "box");
const sizes = (s: BodyState): Sizes => ({ a: s.a, b: s.b, deg: s.deg, h: s.h });
const at = (b: Body, n: string): V3 => b.points[n] ?? b.mesh.v[n];
const chosen = <T extends { id: string }>(list: readonly T[], id: string) => list.find((x) => x.id === id) ?? list[0];

function names(v: View, b: Body, used: readonly string[]): string {
  const extra = used.filter((n) => !b.names.includes(n));
  return [...b.names, ...new Set(extra)].map((n) => nameAt(v, at(b, n), n)).join("");
}
const spots = (v: View, b: Body, used: readonly string[]) => [...new Set(used)].filter((n) => !b.names.includes(n)).map((n) => { const p = v.to(at(b, n)); return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="${INK.line}"/>`; }).join("");

function drawAngle(b: Body, v: View, walls: Wall[], pick: string): { svg: string; facts: Fact[] } {
  const c = chosen(b.corners, pick);
  const [p, q, f] = [at(b, c.at), at(b, c.to), at(b, c.foot)];
  const angle = degrees(dot(minus(q, p), minus(f, p)) / (norm(minus(q, p)) * norm(minus(f, p))));
  const used = [c.at, c.to, c.foot, ...(c.plane ?? [])];
  return {
    svg: [
      c.plane ? fill(v, c.plane.map((n) => at(b, n)), INK.purple, 0.12) + c.plane.map((n, i) => stroke(v, at(b, n), at(b, c.plane![(i + 1) % c.plane!.length]), walls, { color: INK.purple, width: 1.8 })).join("") : "",
      fill(v, [p, q, f], INK.orange, 0.32),
      ...(c.more ?? []).map(([x, y]) => stroke(v, at(b, x), at(b, y), walls, { color: INK.soft, width: 1.6 })),
      stroke(v, p, f, walls, { color: INK.green, width: 3.5 }),
      stroke(v, f, q, walls, { color: INK.red, width: 3.5 }),
      stroke(v, p, q, walls, { color: INK.blue, width: 3.5 }),
      ...c.right.map(([x, y, z]) => rightMark(v, at(b, x), at(b, y), at(b, z))),
      angleArc(v, p, q, f, "α", INK.orange),
      spots(v, b, used), names(v, b, used),
    ].join(""),
    facts: [
      { id: "alpha", label: `הזווית ${ltr(`α = ∠${c.to}${c.at}${c.foot}`)}`, value: deg(angle) },
      { id: "near", label: `${ltr(`${c.at}${c.foot}`)}, הניצב שליד הזווית`, value: num(norm(minus(p, f))) },
      { id: "far", label: `${ltr(`${c.to}${c.foot}`)}, הניצב שמול הזווית`, value: num(norm(minus(q, f))) },
      { id: "long", label: `${ltr(`${c.at}${c.to}`)}, היתר`, value: num(norm(minus(p, q))) },
    ],
  };
}
function drawDrop(b: Body, v: View, walls: Wall[], pick: string): { svg: string; facts: Fact[] } {
  const d = chosen(b.drops, pick);
  const [p, f] = [at(b, d.from), at(b, d.foot)];
  const q = d.line ? at(b, d.line) : null;
  const used = [d.from, d.foot, ...(d.line ? [d.line] : []), ...(d.plane ?? []), ...(d.more ?? []).flat()];
  return {
    svg: [
      d.plane ? fill(v, d.plane.map((n) => at(b, n)), INK.purple, 0.14) + d.plane.map((n, i) => stroke(v, at(b, n), at(b, d.plane![(i + 1) % d.plane!.length]), walls, { color: INK.purple, width: 1.8 })).join("") : "",
      ...(d.more ?? []).map(([x, y]) => stroke(v, at(b, x), at(b, y), walls, { color: INK.soft, width: 1.8 })),
      q ? stroke(v, q, f, walls, { color: INK.green, width: 4 }) + stroke(v, q, p, walls, { color: INK.blue, width: 3 }) : "",
      stroke(v, p, f, walls, { color: INK.red, width: 3.5 }),
      ...d.right.map(([x, y, z]) => rightMark(v, at(b, x), at(b, y), at(b, z), INK.red)),
      q ? sideName(v, q, f, "היטל", INK.green) : "",
      spots(v, b, used), names(v, b, used),
    ].join(""),
    facts: [
      { id: "drop", label: `${ltr(`${d.from}${d.foot}`)}, האנך`, value: num(norm(minus(p, f))) },
      ...(q ? [{ id: "shade", label: `${ltr(`${d.line}${d.foot}`)}, ההיטל`, value: num(norm(minus(q, f))) }, { id: "line", label: `הקטע ${ltr(`${d.line}${d.from}`)}`, value: num(norm(minus(q, p))) }] : []),
    ],
  };
}
/** The faces of the net, the far ones first. */
function drawNet(s: BodyState, b: Body): { svg: string; view: View } {
  const sheets = netOf(b, sizes(s), Math.min(1, s.net));
  const v = viewOf(s, sheets.flatMap((x) => [...x.ps, ...(x.outline ?? [])]), 165);
  const depth = (ps: readonly V3[]) => (ps.length ? ps.reduce((t, p) => t + dot(p, v.eye), 0) / ps.length : Infinity);
  const svg = [...sheets].sort((x, y) => depth(x.ps) - depth(y.ps)).map((x) => {
    const color = x.base ? INK.orange : INK.blue;
    const line = x.outline ?? x.ps;
    return (x.ps.length ? fill(v, x.ps, "#ffffff", 0.55) + fill(v, x.ps, color, 0.22) : "") + (line.length ? poly(line.map(v.to), { color: INK.line, width: 2 }, !x.outline) : "");
  });
  const seen: V3[] = [];
  const labels = sheets.flatMap((x) => (x.names ?? []).map((n, i) => [n, x.ps[i]] as const)).filter(([, p]) => (seen.some((q) => norm(minus(p, q)) < 0.05 * v.size) ? false : !!seen.push(p)));
  return { svg: svg.join("") + labels.map(([n, p]) => nameAt(v, p, n)).join(""), view: v };
}
const areas = (b: Body): Fact[] => [
  { id: "base", label: "שטח הבסיס", value: num(b.base) },
  { id: "lateral", label: "שטח המעטפת", value: num(b.lateral) },
  { id: "surface", label: "שטח הפנים", value: num(b.surface) },
];

export const bodySim: Sim<BodyState> = {
  id: "body",
  title: "גוף במרחב שמסובבים",
  about: "גוררים את הגוף בעכבר ורואים אותו מכל צד: הזווית והמשולש שלה, גובה והיטל עם זוויות ישרות, והפריסה למישור",
  play: "מסובב את הגוף סיבוב שלם, ובפריסה פותח אותו למישור",
  initial: { kind: "box", a: 4, b: 3, deg: 60, h: 5, show: "angle", pick: "base", net: 0, ...FRONT, left: 0 },
  draw(s) {
    const kind = kindOf(s);
    const b = bodyFor(kind, sizes(s));
    if (s.show === "net") return { svg: drawNet(s, b).svg, handles: [], facts: areas(b), hint: s.net >= 1 ? "כל הפאות במישור אחד: סכום השטחים שלהן הוא שטח הפנים" : "גוררים כדי לסובב. ״הפעל״ פותח את הגוף" };
    const v = viewOf(s, Object.values(b.mesh.v));
    const body = drawMesh(v, b.mesh);
    const extra = s.show === "angle" ? drawAngle(b, v, body.walls, s.pick) : s.show === "drop" ? drawDrop(b, v, body.walls, s.pick) : null;
    const facts = extra?.facts ?? [{ id: "volume", label: "הנפח", value: num(b.volume) }, ...areas(b)];
    return { svg: body.svg + (extra?.svg ?? names(v, b, kind === "cone" || kind === "cylinder" ? ["O"] : [])), handles: [], facts, hint: "גוררים את התמונה כדי לסובב את הגוף" };
  },
  controls(s) {
    const kind = kindOf(s);
    const b = bodyFor(kind, sizes(s));
    const list: readonly { id: string; title: string }[] = s.show === "angle" ? b.corners : s.show === "drop" ? b.drops : [];
    const slider = (key: keyof Sizes): Control<BodyState>[] => {
      const label = SIZES[kind][key];
      if (!label) return [];
      const angle = key === "deg";
      return [{ kind: "slider", label, value: s[key], text: `${num(s[key])}${angle ? "°" : ""}`, min: angle ? 30 : 1, max: angle ? 150 : 10, step: angle ? 5 : 0.5, set: (x) => ({ ...s, [key]: x }) }];
    };
    return [
      pickExample(s, EXAMPLES, ["kind", "show", "pick"], "גוף שלי"),
      { kind: "choice", label: "הגוף", value: kind, options: KINDS, set: (k) => ({ ...s, kind: k, ...frontOf(k) }) },
      { kind: "choice", label: "מה רואים", value: s.show, options: SHOWS, set: (show) => ({ ...s, show, ...(show === "net" ? { net: 0 } : {}) }) },
      ...(list.length > 1 ? [{ kind: "choice" as const, label: s.show === "angle" ? "הזווית בין" : "האנך", value: chosen(list, s.pick).id, options: list.map((x) => [x.id, x.title] as const), set: (pick: string) => ({ ...s, pick }) }] : []),
      ...(["a", "b", "deg", "h"] as const).flatMap(slider),
      ...(s.show === "net" ? [{ kind: "slider" as const, label: "כמה הגוף פתוח", value: s.net, text: `${Math.round(s.net * 100)}%`, min: 0, max: 1, step: 0.01, set: (net: number) => ({ ...s, net }) }] : []),
      looks(s, frontOf(kind)),
    ];
  },
  drag: (s) => s,
  turn: turned,
  start: (s) => (s.show === "net" ? (s.net >= 1 ? { ...s, net: 0, ...frontOf(s.kind) } : s) : { ...s, left: s.left > 0 ? s.left : 360 }),
  step(s, dt) {
    if (s.show === "net") {
      const net = Math.min(1, s.net + dt / 3.5);
      // the camera rises to look at the net from above
      const part = net >= 1 ? 1 : (net - s.net) / (1 - s.net);
      return { state: { ...s, net, el: s.el + (78 - s.el) * part }, done: net >= 1 };
    }
    const by = Math.min(s.left, 45 * dt);
    return { state: { ...s, az: (s.az + by) % 360, left: s.left - by }, done: s.left - by <= 1e-9 };
  },
};
