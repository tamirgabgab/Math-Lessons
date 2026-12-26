import { cross, degrees, dot, minus, norm, parallel, plus, simplest, times, type Plane, type V3 } from "../../spatial/common";
import { readLine, readPlane, readPoint, type Line } from "../../spatial/space";
import { NoWay } from "../../steps/common";
import { pickExample, type Example } from "../examples";
import { exactly } from "../plane";
import { dot as spot, INK, line as flat, text } from "../svg";
import type { Fact, Sim, SimView } from "../types";
import { onLine } from "./bodies";
import { angleArc, fill, head, looks, nameAt, rightMark, stroke, turned, viewOf, wallOf, type Cam } from "./view";

/** Lines and planes that are typed: where they meet, the angle and the distance. */
type State = { what: string; line: string; line2: string; plane: string; plane2: string; point: string; az: number; el: number; left: number };
const WHATS = [["cut", "ישר ומישור"], ["planes", "שני מישורים"], ["skew", "שני ישרים"], ["point", "נקודה ומישור"], ["off", "נקודה וישר"]] as const;
const EXAMPLES: Example<State>[] = ([
  { title: "ישר חותך מישור", state: { what: "cut", line: "(1,0,4)+t(1,1,-2)", plane: "x+y+2z=5" } },
  { title: "ישר מקביל למישור", state: { what: "cut", line: "(0,0,3)+t(1,-1,0)", plane: "x+y+2z=2" } },
  { title: "שני מישורים נחתכים", state: { what: "planes", plane: "x+y+z=3", plane2: "x-y+2z=2" } },
  { title: "שני מישורים מקבילים", state: { what: "planes", plane: "x+2y+2z=2", plane2: "x+2y+2z=8" } },
  { title: "ישרים מצטלבים", state: { what: "skew", line: "(0,0,0)+t(1,1,0)", line2: "(0,0,3)+t(1,-1,0)" } },
  { title: "ישרים נחתכים", state: { what: "skew", line: "(1,1,1)+t(1,2,0)", line2: "(1,1,1)+t(1,-1,1)" } },
  { title: "ישרים מקבילים", state: { what: "skew", line: "(0,0,0)+t(1,2,1)", line2: "(2,0,1)+t(1,2,1)" } },
  { title: "מרחק נקודה ממישור", state: { what: "point", point: "3,2,4", plane: "x+2y+2z=6" } },
  { title: "מרחק נקודה מישר", state: { what: "off", point: "3,0,3", line: "(0,0,0)+t(1,1,0)" } },
] as Example<State>[]);
const START: Cam = { az: 28, el: 20 };
const num = (v: number) => exactly(Math.abs(v) < 1e-9 ? 0 : v, 2);
const tuple = (p: V3) => `(${p.map((x) => num(x)).join(", ")})`;
const angle = (c: number) => `${exactly(degrees(Math.min(1, Math.abs(c))), 2)}°`;
const foot = (p: V3, { n, d }: Plane) => plus(p, n, -(dot(n, p) + d) / dot(n, n));

/** A look at which no plane is seen from its side and no line from its end. x comes towards the viewer, as it's drawn by hand. */
export function camFor(s: State): Cam {
  let p: Parts;
  try { p = read(s); } catch { return START; }
  const flats = p.planes.map((x) => times(1 / norm(x.p.n), x.p.n));
  // the plane through two lines, or between parallel ones: from its side they'd look like one line
  p.lines.forEach((l, i) => p.lines.slice(i + 1).forEach((m) => {
    const n = cross(l.l.u, m.l.u);
    const apart = norm(n) > 1e-9 ? n : cross(l.l.u, minus(m.l.p, l.l.p));
    if (norm(apart) > 1e-9) flats.push(times(1 / norm(apart), apart));
  }));
  const ways = [...p.lines.map((l) => l.l.u), ...p.joins.map((j) => minus(j.b, j.a))].map((u) => times(1 / norm(u), u));
  let best = { cam: START, score: -1 };
  for (const el of [20, 32, 10]) for (const az of [28, 45, 12, 65, -20, -45, 95, 130]) {
    const { eye } = viewOf({ az, el }, [[0, 0, 0], [1, 1, 1]]);
    const score = Math.min(0.42, ...flats.map((n) => Math.abs(dot(n, eye))), ...ways.map((u) => norm(cross(u, eye)) * 0.6));
    if (score > best.score + 1e-6) best = { cam: { az, el }, score };
  }
  return best.cam;
}

interface Parts { lines: { l: Line; name: string; color: string; marks: V3[] }[]; planes: { p: Plane; name: string; color: string; marks: V3[] }[]; points: { p: V3; name: string; color: string }[]; joins: { a: V3; b: V3; color: string }[]; right: (readonly [V3, V3, V3])[]; arcs: { at: V3; a: V3; b: V3 }[]; both?: Line; facts: Fact[] }
const none = (): Parts => ({ lines: [], planes: [], points: [], joins: [], right: [], arcs: [], facts: [] });

/** Where the two lines are closest: the parameter on each one. */
export function closest(a: Line, b: Line): [number, number] {
  const n = cross(a.u, b.u);
  const w = minus(b.p, a.p);
  return [dot(cross(w, b.u), n) / dot(n, n), dot(cross(w, a.u), n) / dot(n, n)];
}
export function read(s: State): Parts {
  const out = none();
  const line = (raw: string, name: string, color: string) => ({ l: readLine(raw, `הישר ${name}`), name, color, marks: [] as V3[] });
  const plane = (raw: string, name: string, color: string) => { const { n, d } = readPlane(raw, `המישור ${name}`); return { p: { n, d }, name, color, marks: [] as V3[] }; };
  if (s.what === "cut") {
    const [l, p] = [line(s.line, "ℓ", INK.blue), plane(s.plane, "π", INK.green)];
    out.lines.push(l); out.planes.push(p);
    const across = dot(p.p.n, l.l.u);
    if (Math.abs(across) < 1e-9 * norm(p.p.n) * norm(l.l.u)) {
      const d = Math.abs(dot(p.p.n, l.l.p) + p.p.d) / norm(p.p.n);
      const f = foot(l.l.p, p.p);
      l.marks.push(l.l.p, plus(l.l.p, l.l.u)); p.marks.push(f, plus(f, l.l.u));
      if (d < 1e-9) out.facts.push({ id: "how", label: "המצב ההדדי", value: "הישר מוכל במישור" });
      else { out.joins.push({ a: l.l.p, b: f, color: INK.red }); out.right.push([f, l.l.p, plus(f, l.l.u)]); out.facts.push({ id: "how", label: "המצב ההדדי", value: "הישר מקביל למישור" }, { id: "d", label: "המרחק", value: num(d) }); }
      return out;
    }
    const t = -(dot(p.p.n, l.l.p) + p.p.d) / across;
    const at = plus(l.l.p, l.l.u, t);
    const size = Math.max(2.5, norm(minus(l.l.p, at)));
    const up = plus(at, times(size / norm(l.l.u), l.l.u), dot(l.l.u, [0, 0, 1]) < 0 ? -1 : 1);
    const f = foot(up, p.p);
    l.marks.push(up, plus(at, minus(at, up), 0.6)); p.marks.push(at, f, plus(at, minus(at, f), 0.6));
    out.points.push({ p: at, name: "P", color: INK.red });
    if (norm(minus(f, at)) > 1e-6) { out.joins.push({ a: at, b: f, color: INK.orange }, { a: up, b: f, color: INK.soft }); out.right.push([f, up, at]); out.arcs.push({ at, a: up, b: f }); }
    out.facts.push({ id: "how", label: "נקודת החיתוך P", value: tuple(at) }, { id: "angle", label: "הזווית בין הישר למישור", value: `${exactly(90 - degrees(Math.min(1, Math.abs(across) / (norm(p.p.n) * norm(l.l.u)))), 2)}°` });
    return out;
  }
  if (s.what === "planes") {
    const [a, b] = [plane(s.plane, "π₁", INK.green), plane(s.plane2, "π₂", INK.blue)];
    out.planes.push(a, b);
    const u = cross(a.p.n, b.p.n);
    if (parallel(a.p.n, b.p.n)) {
      const f = foot([0, 0, 0], a.p);
      const g = foot(f, b.p);
      const d = norm(minus(f, g));
      a.marks.push(f); b.marks.push(g);
      out.facts.push({ id: "how", label: "המצב ההדדי", value: d < 1e-9 ? "אותו מישור" : "המישורים מקבילים" });
      if (d > 1e-9) { out.joins.push({ a: f, b: g, color: INK.red }); out.right.push([g, f, plus(g, Math.hypot(a.p.n[0], a.p.n[1]) < 1e-9 ? [1, 0, 0] : [-a.p.n[1], a.p.n[0], 0])]); out.facts.push({ id: "d", label: "המרחק", value: num(d) }); }
      return out;
    }
    // the point of the common line that is nearest to the origin
    const at = times(1 / dot(u, u), plus(times(-a.p.d, cross(b.p.n, u)), cross(u, a.p.n), -b.p.d));
    const dir = simplest(u);
    out.both = { p: at, u: dir };
    const step = 1.6 / norm(dir);
    a.marks.push(plus(at, dir, step), plus(at, dir, -step)); b.marks.push(...a.marks);
    out.facts.push(
      { id: "how", label: "הכיוון של ישר החיתוך", value: tuple(dir) },
      { id: "p", label: "נקודה על ישר החיתוך", value: tuple(at) },
      { id: "angle", label: "הזווית בין המישורים", value: angle(dot(a.p.n, b.p.n) / (norm(a.p.n) * norm(b.p.n))) },
    );
    return out;
  }
  if (s.what === "skew") {
    const [a, b] = [line(s.line, "ℓ₁", INK.blue), line(s.line2, "ℓ₂", INK.green)];
    out.lines.push(a, b);
    if (parallel(a.l.u, b.l.u)) {
      const f = onLine(b.l.p, a.l.p, plus(a.l.p, a.l.u));
      const d = norm(minus(f, b.l.p));
      a.marks.push(f, plus(f, a.l.u)); b.marks.push(b.l.p, plus(b.l.p, b.l.u));
      out.facts.push({ id: "how", label: "המצב ההדדי", value: d < 1e-9 ? "אותו ישר" : "הישרים מקבילים" });
      if (d > 1e-9) { out.joins.push({ a: f, b: b.l.p, color: INK.red }); out.right.push([f, b.l.p, plus(f, a.l.u)]); out.facts.push({ id: "d", label: "המרחק", value: num(d) }); }
      return out;
    }
    const [x, y] = closest(a.l, b.l);
    const [p, q] = [plus(a.l.p, a.l.u, x), plus(b.l.p, b.l.u, y)];
    const d = norm(minus(p, q));
    const reach = Math.max(2, d * 0.9);
    for (const [l, c] of [[a, p], [b, q]] as const) l.marks.push(plus(c, l.l.u, reach / norm(l.l.u)), plus(c, l.l.u, -reach / norm(l.l.u)));
    const cos = dot(a.l.u, b.l.u) / (norm(a.l.u) * norm(b.l.u));
    if (d < 1e-9) { out.points.push({ p, name: "P", color: INK.red }); out.facts.push({ id: "how", label: "הישרים נחתכים ב-P", value: tuple(p) }); }
    else {
      out.points.push({ p, name: "P", color: INK.red }, { p: q, name: "Q", color: INK.red });
      out.joins.push({ a: p, b: q, color: INK.red });
      out.right.push([p, q, plus(p, a.l.u)], [q, p, plus(q, b.l.u)]);
      out.facts.push({ id: "how", label: "המצב ההדדי", value: "הישרים מצטלבים" }, { id: "d", label: "המרחק PQ", value: num(d) }, { id: "ends", label: "הקצוות של האנך המשותף", value: `P${tuple(p)}, Q${tuple(q)}` });
    }
    out.facts.push({ id: "angle", label: "הזווית בין הישרים", value: angle(cos) });
    return out;
  }
  const a = readPoint(s.point, "הנקודה A");
  out.points.push({ p: a, name: "A", color: INK.blue });
  const byLine = s.what === "off";
  let f: V3;
  if (byLine) {
    const l = line(s.line, "ℓ", INK.blue);
    f = onLine(a, l.l.p, plus(l.l.p, l.l.u));
    const reach = Math.max(1.5, norm(minus(a, f)) * 0.7) / norm(l.l.u);
    l.marks.push(plus(f, l.l.u, reach), plus(f, l.l.u, -reach));
    out.lines.push(l);
    if (norm(minus(a, f)) > 1e-9) out.right.push([f, a, plus(f, l.l.u)]);
  } else {
    const p = plane(s.plane, "π", INK.green);
    f = foot(a, p.p);
    p.marks.push(f);
    out.planes.push(p);
    if (norm(minus(a, f)) > 1e-9) { const e: V3 = Math.hypot(p.p.n[0], p.p.n[1]) < 1e-9 ? [1, 0, 0] : [-p.p.n[1], p.p.n[0], 0]; out.right.push([f, a, plus(f, e)]); }
  }
  const d = norm(minus(a, f));
  if (d > 1e-9) { out.points.push({ p: f, name: "H", color: INK.red }); out.joins.push({ a, b: f, color: INK.red }); }
  out.facts.push(d > 1e-9 ? { id: "d", label: "המרחק AH", value: num(d) } : { id: "how", label: "המצב ההדדי", value: byLine ? "הנקודה על הישר" : "הנקודה על המישור" });
  if (d > 1e-9) out.facts.push({ id: "foot", label: "רגל האנך H", value: tuple(f) });
  return out;
}

function picture(s: State, p: Parts): SimView {
  const marks = [...p.points.map((x) => x.p), ...p.joins.flatMap((j) => [j.a, j.b]), ...p.lines.flatMap((l) => l.marks), ...p.planes.flatMap((x) => x.marks)];
  const size = Math.max(2, ...marks.map((m) => norm(minus(m, marks[0]))));
  const lines = p.lines.map((l) => {
    const ts = l.marks.map((m) => dot(minus(m, l.l.p), l.l.u) / dot(l.l.u, l.l.u));
    const more = (0.3 * size) / norm(l.l.u);
    return { ...l, a: plus(l.l.p, l.l.u, Math.min(...ts) - more), b: plus(l.l.p, l.l.u, Math.max(...ts) + more) };
  });
  const quads = p.planes.map((x) => {
    const own = x.marks.map((m) => foot(m, x.p));
    const c = times(1 / own.length, own.reduce((a, b) => plus(a, b)));
    const n = x.p.n;
    const main: V3 = p.both ? p.both.u : Math.hypot(n[0], n[1]) < 1e-9 ? [1, 0, 0] : [n[1], -n[0], 0];
    const e1 = times(1 / norm(main), main);
    const up = cross(n, e1);
    const e2 = times(1 / norm(up), up);
    const reach = (e: V3) => Math.max(...own.map((m) => Math.abs(dot(minus(m, c), e))), 0.55 * size) * 1.3;
    const [r1, r2] = [reach(e1), reach(e2)];
    return { ...x, ps: ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => plus(plus(c, e1, i * r1), e2, j * r2)) };
  });
  const all = [...marks, ...lines.flatMap((l) => [l.a, l.b]), ...quads.flatMap((q) => q.ps), [0, 0, 0] as V3];
  const v = viewOf(s, all, 168);
  const walls = quads.map((q) => wallOf(v, q.ps));
  const O: V3 = [0, 0, 0];
  const axes = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as V3[]).map((e, i) => {
    const end = times(Math.max(1.2, Math.min(0.9 * v.size, Math.max(...all.map((q) => q[i])) * 1.05)), e);
    const [a, b] = [v.to(O), v.to(end)];
    return Math.hypot(a[0] - b[0], a[1] - b[1]) < 5 ? "" : flat(a, b, { color: INK.soft, width: 1.3 }) + head(v, O, end, INK.soft, 8) + nameAt(v, end, "xyz"[i], O, INK.soft);
  });
  return {
    svg: [
      ...axes,
      ...quads.map((q) => fill(v, q.ps, q.color, 0.17)),
      ...quads.map((q, i) => q.ps.map((c, j) => stroke(v, c, q.ps[(j + 1) % 4], walls.filter((_, k) => k !== i), { color: q.color, width: 1.6 })).join("")),
      ...(p.both ? [(() => { const r = quads.map((q) => q.ps.map((c) => dot(minus(c, p.both!.p), p.both!.u) / dot(p.both!.u, p.both!.u))); const [lo, hi] = [Math.max(...r.map((x) => Math.min(...x))), Math.min(...r.map((x) => Math.max(...x)))]; return stroke(v, plus(p.both.p, p.both.u, lo), plus(p.both.p, p.both.u, hi), [], { color: INK.red, width: 3.5 }); })()] : []),
      ...lines.map((l) => stroke(v, l.a, l.b, walls, { color: l.color, width: 3 }) + nameAt(v, l.b, l.name, l.a, l.color)),
      ...p.joins.map((j) => stroke(v, j.a, j.b, walls, { color: j.color, width: 3 })),
      ...p.right.map(([x, a, b]) => rightMark(v, x, a, b)),
      ...p.arcs.map((x) => angleArc(v, x.at, x.a, x.b, "α", INK.orange)),
      ...quads.map((q) => { const c = v.to(plus(q.ps[2], minus(q.ps[0], q.ps[2]), 0.1)); return text(c[0], c[1], q.name, { color: q.color, size: 19 }); }),
      ...p.points.map((x) => spot(v.to(x.p), x.color, 5) + nameAt(v, x.p, x.name, v.middle, x.color)),
    ].join(""),
    handles: [], facts: p.facts, hint: "גוררים את התמונה כדי לסובב",
  };
}

export const linesSim: Sim<State> = {
  id: "lines",
  title: "ישרים ומישורים במרחב",
  about: "מקלידים ישר, מישור או נקודה, ורואים מכל צד את החיתוך, הזווית והמרחק",
  play: "מסובב את התמונה סיבוב שלם",
  initial: { what: "cut", line: "(1,0,4)+t(1,1,-2)", line2: "(0,0,3)+t(1,-1,0)", plane: "x+y+2z=5", plane2: "x-y+2z=2", point: "3,2,4", ...START, left: 0 },
  draw(s) {
    // while something is being typed the fields have to stay, so a mistake is only a note
    try {
      return picture(s, read(s));
    } catch (e) {
      return { svg: "", handles: [], facts: [], note: e instanceof NoWay ? e.message : "לא הצלחתי לקרוא את הנתונים" };
    }
  },
  controls(s) {
    const field = (key: "line" | "line2" | "plane" | "plane2" | "point", label: string) => ({ kind: "text" as const, wide: true, label, value: s[key], set: (x: string) => ({ ...s, [key]: x }) });
    const own = { cut: [field("line", "הישר"), field("plane", "המישור")], planes: [field("plane", "מישור ראשון"), field("plane2", "מישור שני")], skew: [field("line", "ישר ראשון"), field("line2", "ישר שני")], point: [field("point", "הנקודה"), field("plane", "המישור")], off: [field("point", "הנקודה"), field("line", "הישר")] }[s.what] ?? [];
    const list = EXAMPLES.map((e) => ({ ...e, state: { ...e.state, ...camFor({ ...s, ...e.state }) } }));
    return [pickExample(s, list, ["what", "line", "line2", "plane", "plane2", "point"], "נתונים שלי"), { kind: "choice", label: "מה בודקים", value: s.what, options: WHATS, set: (what) => ({ ...s, what, ...camFor({ ...s, what }) }) }, ...own, looks(s, camFor(s))];
  },
  drag: (s) => s,
  turn: turned,
  start: (s) => ({ ...s, left: s.left > 0 ? s.left : 360 }),
  step(s, dt) {
    const by = Math.min(s.left, 45 * dt);
    return { state: { ...s, az: (s.az + by) % 360, left: s.left - by }, done: s.left - by <= 1e-9 };
  },
};
