import { nice, readNumber } from "../draw/nice";
import { situation, SITUATIONS, START_CURVE, type RateId, type Scene, type Sizes } from "../implicit/rates";
import { readImplicit } from "../implicit/implicit";
import { evaluate } from "../investigate/expr";
import { field, level } from "./contour";
import { axes, clipped, curve, plane, planeOf, rounded, type Box } from "./plane";
import { arc, circle, dot, formula, INK, line, ltr, path, poly, rect, text, type P } from "./svg";
import type { Control, Sim } from "./types";

/** Related rates: the picture moves in time, and beside it the graph of one size whose slope is the rate. */
type State = { kind: string; p1: number; p2: number; p3: number; p4: number; curve: string; t: number; shown: number; tangent: boolean };
const PIC = { x: 20, y: 34, w: 296, h: 320 };
const GRAPH: Box = { x: 356, y: 48, w: 266, h: 300 };
const params = (s: State) => [s.p1, s.p2, s.p3, s.p4].slice(0, situation(s.kind).fields.length);
let last: { key: string; scene: Scene | null; note: string } | null = null;
function read(s: State) {
  const own = situation(s.kind);
  const key = [s.kind, ...params(s), s.kind === "curve" ? s.curve : ""].join("|");
  if (last?.key !== key) {
    try {
      own.fields.forEach((f, i) => { if (f.min > 0 && !(params(s)[i] > 0)) throw new Error(`הערך של "${f.label}" צריך להיות חיובי`); });
      last = { key, scene: own.build(params(s), s.curve || START_CURVE), note: "" };
    } catch (e) {
      last = { key, scene: null, note: (e as Error).message.replace(/\$/g, "").replace(/\\left|\\right|\\ /g, "") };
    }
  }
  return { own, scene: last.scene, note: last.note };
}
const water = "#a5d8ff";
/** A label of a side: the letter and its value. */
const tag = (x: number, y: number, t: string, color: string = INK.line) => text(x, y, ltr(t), { size: 15, color });
const n = (v: number) => String(Number(v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2)));
function picture(id: RateId, z: Sizes, relation: string): { svg: string; handle: P } {
  const bottom = PIC.y + PIC.h - 26;
  const floor = line([PIC.x, bottom], [PIC.x + PIC.w, bottom], { color: INK.soft, width: 3 });
  const mid = PIC.x + PIC.w / 2;
  switch (id) {
    case "ladder": {
      const k = 250 / z.L;
      const [ox, top, foot] = [PIC.x + 24, [PIC.x + 24, bottom - k * z.y] as P, [PIC.x + 24 + k * z.x, bottom] as P];
      return { handle: foot, svg: line([ox, bottom], [ox, PIC.y], { color: INK.soft, width: 3 }) + floor + arc(foot, 30, 180 - z.deg, z.deg, { color: INK.purple, width: 2 }) + line(top, foot, { color: INK.orange, width: 6 }) + line([ox, bottom], top, { color: INK.red, width: 3 }) + line([ox, bottom], foot, { color: INK.blue, width: 3 }) + tag((ox + foot[0]) / 2, bottom + 16, `x = ${n(z.x)}`, INK.blue) + tag(ox + 34, (bottom + top[1]) / 2, `y = ${n(z.y)}`, INK.red) };
    }
    case "cone": {
      const k = Math.min(250 / z.H, 125 / z.R);
      const [tip, y] = [[mid, bottom] as P, (h: number) => bottom - k * h];
      const [R, r, top, w] = [k * z.R, k * z.r, y(z.H), y(z.h)];
      const oval = (cx: number, cy: number, a: number, s: Parameters<typeof path>[1]) => path(`M${cx - a} ${cy}A${a} ${a * 0.2} 0 1 0 ${cx + a} ${cy}A${a} ${a * 0.2} 0 1 0 ${cx - a} ${cy}Z`, s);
      return { handle: [mid, w], svg: line([mid, PIC.y - 10], [mid, w], { color: water, width: 5 }) + poly([[mid - r, w], tip, [mid + r, w]], { fill: water, color: "transparent", width: 0 }, true) + oval(mid, w, r, { fill: "#74c0fc", color: INK.blue, width: 2 }) + line([mid - R, top], tip, { width: 3 }) + line([mid + R, top], tip, { width: 3 }) + oval(mid, top, R, { width: 3 }) + line([mid, w], tip, { color: INK.red, width: 2, dashed: true }) + line([mid, w], [mid + r, w], { color: INK.green, width: 3 }) + tag(mid - r - 40 < PIC.x + 20 ? PIC.x + 34 : mid - r - 40, (w + bottom) / 2, `h = ${n(z.h)}`, INK.red) + tag(mid + r + 40, w + 12, `ρ = ${n(z.r)}`, INK.green) };
    }
    case "cylinder": {
      const k = Math.min(240 / z.H, 100 / z.R);
      const [R, w, top] = [k * z.R, bottom - 14 - k * z.h, bottom - 14 - k * z.H];
      const base = bottom - 14;
      const low = `A${R} ${R * 0.2} 0 0 0 ${mid + R} `;
      const oval = (cy: number, s: Parameters<typeof path>[1]) => path(`M${mid - R} ${cy}A${R} ${R * 0.2} 0 1 0 ${mid + R} ${cy}A${R} ${R * 0.2} 0 1 0 ${mid - R} ${cy}Z`, s);
      return { handle: [mid, w], svg: path(`M${mid - R} ${w}L${mid - R} ${base}${low}${base}L${mid + R} ${w}Z`, { fill: water, color: "transparent", width: 0 }) + oval(w, { fill: "#74c0fc", color: INK.blue, width: 2 }) + path(`M${mid - R} ${top}L${mid - R} ${base}${low}${base}L${mid + R} ${top}`, { width: 3 }) + oval(top, { width: 3 }) + line([mid, w], [mid, base], { color: INK.red, width: 2, dashed: true }) + line([mid + R, base + 2], [mid + R + 34, base + 2], { color: water, width: 5 }) + tag(mid + 40, (w + base) / 2, `h = ${n(z.h)}`, INK.red) };
    }
    case "balloon": case "ripple": {
      const k = 138 / z.most;
      const c: P = [mid, PIC.y + 150];
      const R = k * z.r;
      const rings = id === "ripple" ? [0.75, 0.5, 0.25].map((q) => circle(c, R * q, { color: water, width: 2 })).join("") : path(`M${c[0] - R} ${c[1]}A${R} ${R * 0.25} 0 0 0 ${c[0] + R} ${c[1]}`, { color: INK.soft, width: 1.5 }) + path(`M${c[0]} ${c[1] + R}l-6 10h12z`, { color: INK.red, fill: "#ffc9c9" }) + line([c[0], c[1] + R + 10], [c[0], c[1] + R + 26], { color: INK.soft });
      return { handle: [c[0] + R, c[1]], svg: circle(c, R, { color: id === "ripple" ? INK.blue : INK.red, width: 3, fill: id === "ripple" ? "#e7f5ff" : "#ffe3e3" }) + rings + line(c, [c[0] + R, c[1]], { color: INK.green, width: 3 }) + dot(c) + tag(c[0] + R / 2, c[1] - 14, `r = ${n(z.r)}`, INK.green) };
    }
    case "cars": {
      const k = 194 / z.far;
      const o: P = [PIC.x + 74, bottom - 16];
      const [a, b]: [P, P] = [[o[0] + k * z.x, o[1]], [o[0], o[1] - k * z.y]];
      return { handle: a, svg: line([PIC.x, o[1]], [PIC.x + PIC.w, o[1]], { color: "#ced4da", width: 16 }) + line([o[0], PIC.y - 4], [o[0], bottom + 14], { color: "#ced4da", width: 16 }) + line(a, b, { color: INK.purple, width: 3 }) + rect(a[0] - 12, a[1] - 7, 24, 14, { fill: "#74c0fc", color: INK.blue }) + rect(b[0] - 7, b[1] - 12, 14, 24, { fill: "#ffa8a8", color: INK.red }) + tag((o[0] + a[0]) / 2, o[1] + 22, `x = ${n(z.x)}`, INK.blue) + tag(o[0] - 44, (o[1] + b[1]) / 2, `y = ${n(z.y)}`, INK.red) + tag((a[0] + b[0]) / 2 + 40, (a[1] + b[1]) / 2 - 10, `z = ${n(z.z)}`, INK.purple) };
    }
    case "shadow": {
      const k = Math.min(270 / z.far, 250 / z.H);
      const ox = PIC.x + 14;
      const X = (v: number) => ox + k * v;
      const [head, tip]: [P, P] = [[X(z.x), bottom - k * z.h], [X(z.tip), bottom]];
      const r = Math.min(9, 0.16 * k * z.h);
      return { handle: [X(z.x), bottom], svg: floor + line([ox, bottom], [ox, bottom - k * z.H], { width: 4 }) + circle([ox, bottom - k * z.H], 8, { fill: "#ffe066", color: INK.orange }) + line([ox, bottom - k * z.H], tip, { color: INK.orange, dashed: true, width: 2 }) + line([X(z.x), bottom], tip, { color: "#495057", width: 7 }) + line([X(z.x), bottom], [head[0], head[1] + 2 * r], { color: INK.blue, width: 4 }) + circle([head[0], head[1] + r], r, { color: INK.blue, width: 3 }) + tag(X(z.x / 2), bottom + 16, `x = ${n(z.x)}`, INK.blue) + tag(X((z.x + z.tip) / 2), bottom + 34, `s = ${n(z.s)}`, INK.red) };
    }
    case "camera": {
      const k = Math.min(230 / z.D, 270 / z.far);
      const c: P = [Math.max(PIC.x + 20, mid - (k * z.D) / 2), bottom];
      const p: P = [c[0] + k * z.D, bottom - k * z.y];
      return { handle: p, svg: floor + line(c, p, { color: INK.purple, width: 2.5 }) + line([p[0], bottom], p, { color: INK.red, width: 2, dashed: true }) + arc(c, 40, 0, z.deg, { color: INK.green, width: 2.5 }) + poly([[p[0], p[1] - 16], [p[0] + 7, p[1] + 2], [p[0] + 7, p[1] + 12], [p[0] - 7, p[1] + 12], [p[0] - 7, p[1] + 2]], { fill: "#ffc9c9", color: INK.red }, true) + rect(c[0] - 12, c[1] - 8, 20, 14, { fill: "#dee2e6" }) + tag(c[0] + 66, c[1] - 16, `${n(z.deg)}°`, INK.green) + tag(p[0] + (p[0] > 250 ? -48 : 48), (bottom + p[1]) / 2 + 6, `y = ${n(z.y)}`, INK.red) + tag((c[0] + p[0]) / 2, bottom + 16, n(z.D)) };
    }
    case "rectangle": {
      const k = Math.min(230 / z.wide, 240 / z.high);
      const [x, y, w, h] = [PIC.x + 42, bottom - 10 - k * z.b, k * z.a, k * z.b];
      return { handle: [x + w, y], svg: rect(x, y, w, h, { fill: "#d3f9d8", color: INK.green, width: 3 }) + line([x, y + h], [x + w, y], { color: INK.purple, width: 2, dashed: true }) + tag(x + w / 2, y + h + 16, `a = ${n(z.a)}`, INK.blue) + tag(x - 4, y - 14, `b = ${n(z.b)}`, INK.red) + tag(x + w / 2, y + h / 2, `S = ${n(z.S)}`, INK.green) };
    }
    default: {
      const F = readImplicit(relation).F;
      const reach = z.far * 1.6;
      // the same scale on both axes
      const box: Box = { x: PIC.x, y: PIC.y, w: PIC.w, h: PIC.w };
      const p = planeOf(-reach, reach, -reach, reach, box);
      const chains = traced(relation, reach, F);
      const at: P = [p.X(z.x), p.Y(z.y)];
      return { handle: at, svg: axes(p) + clipped(chains.map((c) => poly(c.map(([x, y]) => [p.X(x), p.Y(y)] as P), { color: INK.blue, width: 3 })).join("") + line([p.X(0), p.Y(0)], at, { color: INK.purple, width: 2, dashed: true }), box) + tag(at[0], at[1] - 16, `(${n(z.x)}, ${n(z.y)})`, INK.red) };
    }
  }
}
let kept: { key: string; chains: ReturnType<typeof level> } | null = null;
function traced(relation: string, s: number, F: ReturnType<typeof readImplicit>["F"]) {
  // the box grows in steps, so that the curve isn't calculated again on every frame
  const key = `${relation}|${s.toFixed(3)}`;
  if (kept?.key !== key) kept = { key, chains: level(field((x, y) => evaluate(F, { x, y }), { left: -s, right: s, bottom: -s, top: s, nx: 56, ny: 56 }), 0) };
  return kept.chains;
}
const fresh = (kind: string, values?: readonly number[], relation = START_CURVE): State => {
  const own = situation(kind);
  const [p1 = 0, p2 = 0, p3 = 0, p4 = 0] = values ?? own.fields.map((f) => f.initial);
  return { kind: own.id, p1, p2, p3, p4, curve: relation, t: 0, shown: 0, tangent: true };
};
export const ratesState = (kind: string, values: readonly number[], relation?: string) => fresh(kind, values, relation);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ends = (z: Scene) => { const pad = (z.to - z.from) * 0.004; return [z.from + (z.from < 0 ? pad : 0), z.to - pad] as const; };
const time = (v: number) => rounded(v, Math.abs(v) < 0.2 ? 3 : 2).replace("≈ ", "");

export const ratesSim: Sim<State> = {
  id: "rates",
  title: "קצבים קשורים",
  about: "סולם מחליק, מיכל מתמלא, בלון מתנפח: שני גדלים שמשתנים יחד, והקצב הוא שיפוע הגרף",
  play: "מעביר את הזמן, מההתחלה ועד הסוף",
  initial: fresh("ladder"),
  draw(s) {
    const { own, scene, note } = read(s);
    if (!scene) return { svg: "", handles: [], facts: [], note };
    const [lo, hi] = ends(scene);
    const t = clamp(s.t, lo, hi);
    const z = scene.at(t);
    const { svg, handle } = picture(own.id, z, s.curve || START_CURVE);
    const shown = scene.results[s.shown] ?? scene.results[0];
    const f = (u: number) => shown.of(scene.at(u));
    const e = (hi - lo) * 1e-4;
    // the rounding hides the error of the difference
    const rate = (g: (u: number) => number) => Number(((g(t + e) - g(t - e)) / (2 * e)).toPrecision(6));
    const p = plane(f, lo, hi, GRAPH);
    const [m, y] = [rate(f), f(t)];
    const spot: P = [p.X(t), p.Y(y)];
    const [a, b] = [lo - (hi - lo) * 0.05, hi + (hi - lo) * 0.05];
    const size = shown.symbol.replace(/^d|\/dt$/g, "").replace(/[()]/g, "");
    return {
      svg: [
        svg,
        line([334, 24], [334, 366], { color: INK.grid, width: 1.5 }),
        clipped(axes(p), { x: GRAPH.x - 20, y: GRAPH.y - 8, w: GRAPH.w + 30, h: GRAPH.h + 30 }),
        clipped(curve(f, p, "#ced4da", lo, hi) + curve(f, p, INK.blue, lo, t) + (s.tangent ? line([p.X(a), p.Y(y + m * (a - t))], [p.X(b), p.Y(y + m * (b - t))], { color: INK.red, width: 2.5 }) : ""), GRAPH),
        formula(GRAPH.x, 16, `${size.replace("θ", "\\theta").replace("ρ", "\\rho")}(t)`, INK.blue, 17),
        text(GRAPH.x + GRAPH.w - 4, clamp(p.Y(0), GRAPH.y, GRAPH.y + GRAPH.h) - 12, "t", { size: 15, color: INK.soft }),
        text(168, 14, own.title, { size: 16, bold: true }),
      ].join(""),
      handles: [
        { id: "pic", label: "הגודל שזז בציור", x: clamp(handle[0], 0, 640), y: clamp(handle[1], 0, 380), color: INK.red },
        { id: "graph", label: "הזמן על הגרף", x: clamp(spot[0], 0, 640), y: clamp(spot[1], 0, 380), color: INK.blue },
      ],
      facts: [
        { id: "t", label: "הזמן (0 הוא הרגע שבשאלה)", value: ltr(`t = ${time(t)}`) },
        ...scene.sizes.map((q) => ({ id: q.id, label: q.label, value: `${ltr(rounded(z[q.id], 3))} ${q.unit}` })),
        ...scene.results.map((q, i) => ({ id: `rate${i}`, label: `${q.what} (${ltr(q.symbol)})`, value: `${ltr(rounded(rate((u) => q.of(scene.at(u))), 3))} ${q.unit}` })),
      ],
      hint: "גוררים את הזמן על הגרף. השיפוע של המשיק הוא הקצב באותו רגע",
    };
  },
  controls(s) {
    const { own, scene } = read(s);
    const [lo, hi] = scene ? ends(scene) : [0, 1];
    const values = params(s);
    return [
      { kind: "choice", label: "מצב", value: own.id, options: SITUATIONS.map((o) => [o.id, o.title] as const), set: (id) => fresh(id) },
      ...(own.id === "curve" ? [{ kind: "text" as const, label: "העקומה", value: s.curve, wide: true, set: (c: string) => ({ ...s, curve: c, t: 0 }) }] : []),
      ...own.fields.map((f, i) => ({ kind: "text" as const, label: f.label, value: nice(values[i]).text, set: (raw: string) => { const v = readNumber(raw); return v === null || !Number.isFinite(v) ? s : { ...s, [`p${i + 1}`]: v, t: 0 } as State; } })),
      ...(scene && scene.results.length > 1 ? [{ kind: "choice" as const, label: "הגרף", value: String(clamp(s.shown, 0, scene.results.length - 1)), options: scene.results.map((q, i) => [String(i), q.what.replace(/^קצב (השינוי|הגידול|העלייה|ההתארכות) של |^המהירות של /, "")] as const), set: (i: string) => ({ ...s, shown: Number(i) }) }] : []),
      { kind: "slider", label: "הזמן", value: clamp(s.t, lo, hi), text: time(clamp(s.t, lo, hi)), min: lo, max: hi, step: (hi - lo) / 400, set: (t) => ({ ...s, t }) },
      { kind: "check", label: "משיק", value: s.tangent, set: (tangent) => ({ ...s, tangent }) },
    ] as Control<State>[];
  },
  drag(s, id, x, y) {
    const { own, scene } = read(s);
    if (!scene) return s;
    const [lo, hi] = ends(scene);
    if (id === "graph") {
      const p = plane((u) => scene.results[0].of(scene.at(u)), lo, hi, GRAPH);
      return { ...s, t: clamp(p.toX(x), lo, hi) };
    }
    // the moment in which the point of the picture is closest to the mouse
    let best = { t: s.t, d: Infinity };
    for (let i = 0; i <= 160; i++) {
      const t = lo + ((hi - lo) * i) / 160;
      const [a, b] = own.id === "curve" ? spotOnCurve(scene.at(t)) : picture(own.id, scene.at(t), s.curve || START_CURVE).handle;
      const d = Math.hypot(a - x, b - y);
      if (d < best.d) best = { t, d };
    }
    return { ...s, t: best.t };
  },
  start(s) {
    const { scene } = read(s);
    return scene ? { ...s, t: ends(scene)[0] } : s;
  },
  step(s, dt) {
    const { scene } = read(s);
    if (!scene) return { state: s, done: true };
    const [lo, hi] = ends(scene);
    const t = Math.min(hi, s.t + ((hi - lo) / 7) * dt);
    return { state: { ...s, t }, done: t >= hi };
  },
};
function spotOnCurve(z: Sizes): P {
  const reach = z.far * 1.6;
  const p = planeOf(-reach, reach, -reach, reach, { x: PIC.x, y: PIC.y, w: PIC.w, h: PIC.w });
  return [p.X(z.x), p.Y(z.y)];
}
