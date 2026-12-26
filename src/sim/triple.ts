import { rounded as short } from "../steps/common";
import { tex } from "../fields/common";
import { evaluate, type Env } from "../investigate/expr";
import { BODIES, kindOf, SYSTEMS, type Space, type Sys } from "../triple/bodies";
import type { Level } from "../fields/nested";
import type { V3 } from "../spatial/common";
import { cross, dot, minus, norm } from "../spatial/common";
import { exactly, rounded } from "./plane";
import { FRONT, head, looks, turned, viewOf, type Cam, type View } from "./space/view";
import { dot as spot, formula, INK, line, ltr, poly, text } from "./svg";
import type { Control, Sim } from "./types";

/** A triple integral as slices: the outer variable moves a slice, inside it the middle one moves a segment, and on it a point. */
type State = { kind: string; sys: string; parts: string; az: number; el: number; u: number; v: number; w: number; whole: boolean };
interface Known { space: Space; sys: Sys; levels: Level[]; volume: number; points: V3[] }
const cache = new Map<string, Known | string>();
const place = (sys: Sys, [a, b, c]: V3): V3 => (sys === "cart" ? [a, b, c] : sys === "cyl" ? [b * Math.cos(a), b * Math.sin(a), c] : [c * Math.sin(b) * Math.cos(a), c * Math.sin(b) * Math.sin(a), c * Math.cos(b)]);
const density = (sys: Sys, [, b, c]: V3) => (sys === "cart" ? 1 : sys === "cyl" ? b : c * c * Math.sin(b));
/** The three variables at the shares u, v, w of their ranges. */
function values(levels: readonly Level[], shares: V3): V3 {
  const env: Env = {};
  levels.forEach((l, i) => { const [a, b] = [evaluate(l.lo, env), evaluate(l.hi, env)]; env[l.v] = a + shares[i] * (b - a); });
  return levels.map((l) => env[l.v]) as unknown as V3;
}
function known(s: State): Known | string {
  const key = [s.kind, s.sys, s.parts].join("|");
  let k = cache.get(key);
  if (k !== undefined) return k;
  try {
    const own = kindOf(s.kind);
    const space = own.build(partsOf(s));
    const sys = (s.sys in space.ways ? s.sys : space.best) as Sys;
    const levels = space.ways[sys]!.levels;
    const at = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
    const points = at.flatMap((u) => at.flatMap((v) => [0, 0.5, 1].map((w) => place(sys, values(levels, [u, v, w])))));
    k = { space, sys, levels, volume: upTo(sys, levels, 1), points };
  } catch (e) {
    k = (e as Error).message.replace(/\$/g, "");
  }
  if (cache.size > 16) cache.clear();
  cache.set(key, k);
  return k;
}
const partsOf = (s: State) => { const own = kindOf(s.kind); const list = s.parts.split("|"); return own.parts.map((p, i) => (s.parts && list[i] !== undefined ? list[i] : p.initial)); };
/** The points of Gauss's rule with six points, between 0 and 1. */
const GAUSS = [[0.2386191860831969, 0.467913934572691], [0.6612093864662645, 0.3607615730481386], [0.9324695142031521, 0.1713244923791704]].flatMap(([x, w]) => [[(1 + x) / 2, w / 2], [(1 - x) / 2, w / 2]]);
/** ∫ g over the share 0…t of a variable, in `pieces` parts. */
const add = (g: (x: number) => number, t: number, pieces: number) => { let s = 0; for (let i = 0; i < pieces; i++) for (const [x, w] of GAUSS) s += w * g((t * (i + x)) / pieces); return (s * t) / pieces; };
const span = (l: Level, env: Env) => evaluate(l.hi, env) - evaluate(l.lo, env);
/** The integral of the Jacobian over a slice, at the share u of the outer variable. */
function slice(sys: Sys, levels: readonly Level[], u: number): number {
  const [A, B, C] = levels;
  const a = evaluate(A.lo, {}) + u * span(A, {});
  const wide = span(B, { [A.v]: a });
  return wide * add((v) => {
    const b = evaluate(B.lo, { [A.v]: a }) + v * wide;
    const env = { [A.v]: a, [B.v]: b };
    const [low, long] = [evaluate(C.lo, env), span(C, env)];
    return long * add((w) => density(sys, [a, b, low + w * long]), 1, 1);
  }, 1, 6);
}
const upTo = (sys: Sys, levels: readonly Level[], t: number) => span(levels[0], {}) * (sys === "cart" ? add((u) => slice(sys, levels, u), t, 3) : t * slice(sys, levels, 0.3));

type Quad = { ps: V3[]; color: string; opacity: number };
/** The sides of the body for the outer variable between two shares. Sides that are only a point or a line are left out. */
function shell(k: Known, from: number, to: number, color: string, opacity: number): Quad[] {
  const at = (u: number, v: number, w: number) => place(k.sys, values(k.levels, [u, v, w]));
  const U = Math.max(1, Math.round((k.sys === "cart" ? 7 : 24) * (to - from)));
  const uv = (i: number) => from + ((to - from) * i) / U;
  const [V, W] = [k.sys === "sph" ? 12 : k.sys === "cyl" ? 6 : 7, 5];
  const out: Quad[] = [];
  const push = (ps: V3[]) => { if (norm(cross(minus(ps[2], ps[0]), minus(ps[3], ps[1]))) > 1e-7) out.push({ ps, color, opacity }); };
  for (let i = 0; i < U; i++) {
    for (const w of [0, 1]) for (let j = 0; j < V; j++) push([at(uv(i), j / V, w), at(uv(i + 1), j / V, w), at(uv(i + 1), (j + 1) / V, w), at(uv(i), (j + 1) / V, w)]);
    for (const v of [0, 1]) for (let j = 0; j < W; j++) push([at(uv(i), v, j / W), at(uv(i + 1), v, j / W), at(uv(i + 1), v, (j + 1) / W), at(uv(i), v, (j + 1) / W)]);
  }
  // the two flat ends of a body in x
  if (k.sys === "cart") for (const u of from > 0 ? [to] : [from]) for (let i = 0; i < V; i++) push([at(u, i / V, 0), at(u, (i + 1) / V, 0), at(u, (i + 1) / V, 1), at(u, i / V, 1)]);
  return out;
}
const LIGHT: V3 = [0.36, -0.48, 0.8];
/** Quads from the far one to the near one. The shade says how a side is turned. */
function paint(v: View, quads: readonly Quad[]): string {
  const depth = (q: Quad) => q.ps.reduce((s, p) => s + dot(p, v.eye), 0) / q.ps.length;
  return [...quads].sort((a, b) => depth(a) - depth(b)).map((q) => {
    const n = cross(minus(q.ps[2], q.ps[0]), minus(q.ps[3], q.ps[1]));
    const shade = Math.abs(dot(n, LIGHT)) / (norm(n) || 1);
    return poly(q.ps.map(v.to), { color: q.color, width: 0.4, fill: q.color, opacity: q.opacity * (0.55 + 0.6 * (1 - shade)) }, true);
  }).join("");
}
const letter = (v: string) => ({ "θ": "θ", "φ": "φ", "ρ": "ρ" })[v] ?? v;
const WHAT: Record<Sys, [string, string, string]> = {
  cart: ["פרוסה ב-x קבוע", "קטע ב-x וב-y קבועים", "הנקודה"],
  cyl: ["פרוסה בזווית θ קבועה", "קטע ב-θ וב-r קבועים", "הנקודה"],
  sph: ["פרוסה בזווית θ קבועה", "קרן ב-θ וב-φ קבועים", "הנקודה"],
};
const start = (kind: string, sys = "auto", parts = ""): State => ({ kind, sys, parts, ...FRONT, az: -50, el: 24, u: 0.7, v: 0.6, w: 0.6, whole: true });
export const tripleState = (kind: string, sys: string, parts: readonly string[]) => start(kind, sys, parts.join("|"));

export const tripleSim: Sim<State> = {
  id: "triple",
  title: "אינטגרל משולש: פרוסה, קטע ונקודה",
  about: "גוף שמסובבים עם העכבר, והגבולות של כל אחד משלושת האינטגרלים על הציור",
  play: "מעבירה את הפרוסה על כל הגוף וסוכמת את הנפח",
  initial: start("cone", "cyl"),
  draw(s) {
    const k = known(s);
    if (typeof k === "string") return { svg: "", handles: [], facts: [], note: k };
    const { sys, levels } = k;
    const names = levels.map((l) => l.v);
    const v = viewOf(s, k.points, 140, [250, 200]);
    const vals = values(levels, [s.u, s.v, s.w]);
    const p = place(sys, vals);
    const at = (w: number) => place(sys, values(levels, [s.u, s.v, w]));
    const [a, b] = [at(0), at(1)];
    const far = [0, 1, 2].map((i) => Math.max(...k.points.map((q) => q[i])) + 0.13 * v.size);
    const axis = (i: number, name: string, color: string) => {
      const [from, to]: [V3, V3] = [[0, 0, i === 2 ? Math.min(0, k.space.low) : 0], [i === 0 ? far[0] : 0, i === 1 ? far[1] : 0, i === 2 ? Math.max(far[2], 0.3 * v.size) : 0]];
      const q = v.to(to);
      return line(v.to(from), q, { color, width: 1.8 }) + head(v, from, to, color, 9) + text(q[0] + (q[0] < 250 ? -11 : 11), q[1] - 6, name, { size: 16, color });
    };
    const V = 12;
    const edge: V3[] = [...Array.from({ length: V + 1 }, (_, i) => place(sys, values(levels, [s.u, i / V, 0]))), ...Array.from({ length: V + 1 }, (_, i) => place(sys, values(levels, [s.u, 1 - i / V, 1])))];
    const env: Env = {};
    const bounds = levels.map((l) => { const e = [evaluate(l.lo, env), evaluate(l.hi, env)]; env[l.v] = vals[levels.indexOf(l)]; return e; });
    const done = upTo(sys, levels, s.u);
    const rows = levels.map((l, i) => formula(456, 60 + 34 * i, short(`${tex(l.lo).trim()}\\le ${tex({ t: "var", name: l.v }).trim()}\\le ${tex(l.hi).trim()}`), [INK.orange, INK.red, INK.purple][i], 16));
    const shadow = sys === "cyl" ? line(v.to([0, 0, 0]), v.to([p[0], p[1], 0]), { color: INK.red, width: 2, dashed: true }) + line(v.to([p[0], p[1], 0]), v.to(a), { color: INK.soft, width: 1.5, dashed: true }) : "";
    return {
      svg: [
        axis(0, "x", INK.soft), axis(1, "y", INK.soft), axis(2, "z", INK.soft),
        paint(v, [...(s.whole && s.u < 0.996 ? shell(k, s.u, 1, "#adb5bd", 0.1) : []), ...(s.u > 0.004 ? shell(k, 0, s.u, INK.blue, 0.2) : [])]),
        poly(edge.map(v.to), { color: INK.orange, width: 2.5, fill: "#ffa94d", opacity: 0.55 }, true),
        shadow,
        line(v.to(a), v.to(b), { color: INK.purple, width: 5 }),
        spot(v.to(p), INK.purple, 6),
        formula(456, 22, SYSTEMS[sys].volume, INK.line, 16), ...rows,
        text(626, 176, WHAT[sys][0], { size: 15, color: INK.orange, anchor: "end" }),
        text(626, 198, WHAT[sys][1], { size: 15, color: INK.purple, anchor: "end" }),
      ].join(""),
      handles: [],
      facts: [
        { id: "at", label: "הנקודה", value: ltr(names.map((n, i) => `${letter(n)} = ${rounded(vals[i], 2).replace("≈ ", "")}`).join(",  ")) },
        { id: "middle", label: `הטווח של ${letter(names[1])} בפרוסה הזאת`, value: ltr(bounds[1].map((x) => rounded(x, 3).replace("≈ ", "")).join(" … ")) },
        { id: "inner", label: `הטווח של ${letter(names[2])} על הקטע הזה`, value: ltr(bounds[2].map((x) => rounded(x, 3).replace("≈ ", "")).join(" … ")) },
        { id: "sum", label: "הנפח שנצבר עד הפרוסה", value: ltr(exactly(done)) },
        { id: "volume", label: "הנפח כולו", value: ltr(exactly(k.volume)) },
      ],
      hint: "גוררים את הציור כדי לסובב. המחוונים מזיזים את הפרוסה, את הקטע ואת הנקודה",
    };
  },
  controls(s) {
    const own = kindOf(s.kind);
    const k = known(s);
    const list = partsOf(s);
    const ok = typeof k !== "string";
    const names = ok ? k.levels.map((l) => letter(l.v)) : ["1", "2", "3"];
    const now = ok ? values(k.levels, [s.u, s.v, s.w]).map((x) => rounded(x, 2).replace("≈ ", "")) : ["", "", ""];
    return [
      { kind: "choice", label: "הגוף", value: own.id, options: BODIES.map((b) => [b.id, b.title] as const), set: (kind) => ({ ...start(kind), az: s.az, el: s.el }) },
      ...(ok && Object.keys(k.space.ways).length > 1 ? [{ kind: "choice" as const, label: "קואורדינטות", value: k.sys, options: Object.keys(k.space.ways).map((x) => [x, SYSTEMS[x as Sys].title] as const), set: (sys: string) => ({ ...s, sys }) }] : []),
      ...own.parts.map((p, i) => ({ kind: "text" as const, label: p.label, value: list[i], wide: p.formula, set: (x: string) => ({ ...s, parts: list.map((o, j) => (j === i ? x.replace(/\|/g, "") : o)).join("|") }) })),
      ...(["u", "v", "w"] as const).map((key, i) => ({ kind: "slider" as const, label: `${names[i]} ${["(הפרוסה)", "(הקטע)", "(הנקודה)"][i]}`, value: s[key], text: ltr(now[i]), min: 0, max: 1, step: 0.01, set: (x: number) => ({ ...s, [key]: x }) })),
      { kind: "check", label: "הגוף השלם", value: s.whole, set: (whole) => ({ ...s, whole }) },
      looks(s, { az: -50, el: 24 } as Cam),
    ] as Control<State>[];
  },
  drag: (s) => s,
  turn: turned,
  start: (s) => (s.u >= 1 ? { ...s, u: 0 } : s),
  step(s, dt) {
    const u = Math.min(1, s.u + dt / 7);
    return { state: { ...s, u }, done: u >= 1 };
  },
};
