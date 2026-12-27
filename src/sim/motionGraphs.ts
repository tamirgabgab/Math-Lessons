import { readPoints as pointsIn } from "../mechanics/points";
import { pickExample, type Example } from "./examples";
import { clock, run, short, signed } from "./mechanics";
import { axes, clipped, curve, niceStep, planeOf, rounded, throughPoint, toY, type Box, type Plane } from "./plane";
import { dot, formula, INK, line, poly, rect, text, type P } from "./svg";
import type { Handle, Sim } from "./types";

/**
 * x(t), v(t) and a(t) on one axis of time. What is kept is one graph of straight segments: of v when the acceleration is
 * constant in each segment, of x when the velocity is. Whatever is dragged changes its points, so the three graphs always fit.
 */
type State = {
  kind: string;
  /** "0,0; 2,4": time and value. What was typed stays as it was typed. */
  points: string;
  /** What is being typed and can't be read yet. */
  typed: string;
  x0: number;
  /** The ends of the axes, from the moment that something is dragged: "x,x;v,v;a,a;t". Empty: by the graphs. */
  view: string;
  seeX: boolean; seeV: boolean; seeA: boolean;
  help: boolean;
  t: number;
};
type Name = "X" | "V" | "A";
export interface Node { t: number; y: number }
type Ends = Record<Name, [number, number]> & { /** The end of the time. */ T: number };

const NAMES: readonly Name[] = ["X", "V", "A"];
const TITLES: Record<Name, { latex: string; of: string; color: string }> = {
  X: { latex: String.raw`x\,(\mathrm{m})`, of: "המקום", color: INK.blue },
  V: { latex: String.raw`v\,(\mathrm{m/s})`, of: "המהירות", color: INK.red },
  A: { latex: String.raw`a\,(\mathrm{m/s^2})`, of: "התאוצה", color: INK.green },
};
const boxOf = (n: Name): Box => ({ x: 44, y: 10 + NAMES.indexOf(n) * 124, w: 572, h: 106 });
const MOST = 8;
/** The shortest segment, in seconds. */
const GAP = 0.5;
const half = (v: number) => Math.round(v * 2) / 2 || 0;
const held = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** The points that were typed, or null. The times go up from 0. */
export function readPoints(raw: string): Node[] | null {
  try {
    const out = pointsIn(raw).map(([t, y]) => ({ t, y }));
    return out.length >= 2 && out.length <= MOST && out[0].t === 0 && out.every((p, i) => Math.abs(p.y) <= 1e4 && p.t <= 1e3 && (!i || p.t > out[i - 1].t)) ? out : null;
  } catch {
    return null;
  }
}
const write = (nodes: readonly Node[]) => nodes.map((p) => `${short(p.t)},${short(p.y)}`).join("; ");

/** The three functions, the slope of the kept graph in each segment, and the place at each point. */
export function motionOf(s: Pick<State, "kind" | "points" | "x0">) {
  const nodes = readPoints(s.points) ?? [{ t: 0, y: 0 }, { t: 1, y: 0 }];
  const slopes = nodes.slice(1).map((p, i) => (p.y - nodes[i].y) / (p.t - nodes[i].t));
  /** The segment of this time. */
  const at = (t: number) => { const i = nodes.findIndex((p) => p.t > t + 1e-9) - 1; return i < 0 ? slopes.length - 1 : i; };
  const kept = (t: number) => { const i = at(t); return nodes[i].y + slopes[i] * (t - nodes[i].t); };
  const step = (t: number) => slopes[at(t)];
  const end = nodes[nodes.length - 1].t;
  if (s.kind === "steady") return { nodes, slopes, end, x: kept, v: step, a: () => 0, places: nodes.map((p) => p.y) };
  const places = nodes.reduce<number[]>((out, p, i) => (i ? [...out, out[i - 1] + ((p.y + nodes[i - 1].y) / 2) * (p.t - nodes[i - 1].t)] : [s.x0]), []);
  const x = (t: number) => { const i = at(t); const d = t - nodes[i].t; return places[i] + nodes[i].y * d + (slopes[i] * d * d) / 2; };
  return { nodes, slopes, end, x, v: kept, a: step, places };
}
type Motion = ReturnType<typeof motionOf>;

/** The displacement ∫v, the distance ∫|v|, and when the body begins to move the other way, maybe after it stood for a while. */
export function ways(m: Motion): { displacement: number; distance: number; turns: number[] } {
  const crossed = m.nodes.slice(1).flatMap((p, i) => { const [v0, v1] = [m.v(m.nodes[i].t), m.v(p.t - 1e-9)]; return v0 * v1 < 0 ? [m.nodes[i].t + (v0 / (v0 - v1)) * (p.t - m.nodes[i].t)] : []; });
  const stops = [...m.nodes.map((p) => p.t), ...crossed].sort((a, b) => a - b);
  // it goes one way only between two stops
  const parts = stops.slice(1).map((t, i) => ({ from: stops[i], by: m.x(t) - m.x(stops[i]) })).filter(({ by }) => Math.abs(by) > 1e-9);
  return {
    displacement: m.x(m.end) - m.x(0),
    distance: parts.reduce((sum, { by }) => sum + Math.abs(by), 0),
    turns: parts.slice(1).flatMap(({ from, by }, i) => (by * parts[i].by < 0 ? [from] : [])),
  };
}

/** 7.3 → 8: the ends stay round. */
const above = (v: number) => { const step = niceStep(v, 5); return Math.ceil(v / step - 1e-9) * step; };
function rangesOf(m: Motion): Ends {
  const inside = Array.from({ length: 121 }, (_, i) => (m.end * i) / 120);
  const range = (values: readonly number[]): [number, number] => {
    const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
    const size = Math.max(high, -low, 2) * 1.12;
    return [-above(Math.max(-low * 1.12, size * 0.4)), above(Math.max(high * 1.12, size * 0.4))];
  };
  return { X: range([...inside.map(m.x), ...m.places]), V: range(inside.map(m.v)), A: range(inside.map(m.a)), T: Math.max(10, Math.ceil(m.end)) };
}
/** The axes that are on the picture now. What is dragged can't change its own axis under the hand; another graph makes its own larger when it has to. */
function viewOf(s: State, m: Motion): Ends {
  const fresh = rangesOf(m);
  const kept = s.view.split(";").map((p) => p.split(",").map(Number));
  if (kept.length !== 4 || kept.flat().length !== 7 || !kept.flat().every(Number.isFinite)) return fresh;
  const values = (f: (t: number) => number) => Array.from({ length: 121 }, (_, i) => f((m.end * i) / 120));
  const seen = { X: values(m.x), V: values(m.v), A: values(m.a) };
  return Object.fromEntries([["T", Math.max(kept[3][0], Math.ceil(m.end))], ...NAMES.map((n, i) => {
    const [low, high] = kept[i];
    return [n, Math.min(...seen[n]) < low - 1e-9 || Math.max(...seen[n]) > high + 1e-9 ? [Math.min(low, fresh[n][0]), Math.max(high, fresh[n][1])] : [low, high]];
  })]) as Ends;
}
const planesOf = (s: State, m: Motion) => {
  const ends = viewOf(s, m);
  return { ends, planes: Object.fromEntries(NAMES.map((n) => [n, planeOf(0, ends.T, ...ends[n], boxOf(n))])) as Record<Name, Plane> };
};

const START = { x0: 0, typed: "", view: "", t: 0 };
const EXAMPLES: Example<State>[] = [
  { title: "מאיץ, קבוע ובולם", state: { kind: "smooth", points: "0,0; 2,4; 6,4; 8,0", seeX: false, seeV: true, seeA: false } },
  { title: "ממקום למהירות: הלוך ושוב", state: { kind: "steady", points: "0,0; 3,6; 5,6; 9,-2", seeX: true, seeV: false, seeA: false } },
  { title: "עוצר וחוזר אחורה", state: { kind: "smooth", points: "0,6; 6,-6; 9,-6", seeX: false, seeV: true, seeA: false } },
  { title: "מתאוצה למהירות ולמקום", state: { kind: "smooth", points: "0,0; 3,6; 5,2; 9,2", seeX: false, seeV: false, seeA: true } },
  { title: "שתי מהירויות קבועות", state: { kind: "steady", points: "0,2; 4,4; 8,10", seeX: true, seeV: false, seeA: false } },
].map((e) => ({ ...e, state: { ...START, ...e.state } }));
/** Whether a graph is a level line in each segment. */
const isStepped = (n: Name, steady: boolean) => n === "A" || (n === "V" && steady);
const see = (n: Name) => `see${n}` as const;

export const motionGraphs: Sim<State> = {
  id: "motion-graphs",
  title: "ממקום למהירות ולתאוצה",
  about: "שלושה גרפים זה מתחת לזה: גוררים נקודה באחד והאחרים משתנים. גרף מכוסה נפתח בלחיצה",
  play: "מריץ את הזמן לאורך שלושת הגרפים",
  initial: { ...(EXAMPLES[0].state as State), help: false },
  draw(s) {
    const m = motionOf(s);
    const steady = s.kind === "steady";
    const { planes, ends } = planesOf(s, m);
    const T = held(s.t, 0, 1) * m.end;
    const f = { X: m.x, V: m.v, A: m.a };
    const handles: Handle[] = [];
    const parts = NAMES.map((n) => {
      const [box, p, { latex, of, color }] = [boxOf(n), planes[n], TITLES[n]];
      const name = formula(box.x + 6, box.y + 1, latex, color, 15);
      if (!s[see(n)]) return rect(box.x, box.y, box.w, box.h, { color: INK.soft, fill: "#f1f3f5", width: 1.5, dashed: true }) + text(box.x + box.w / 2, box.y + box.h / 2, `לחיצה מציגה את גרף ${of}`, { size: 16, color: INK.soft }) + name;
      const stepped = isStepped(n, steady);
      const steps = n === "A" && steady ? m.slopes.map(() => 0) : m.slopes;
      const place = (t: number, y: number): P => [p.X(t), held(p.Y(y), box.y, box.y + box.h)];
      const graph = stepped
        ? steps.map((y, i) => line(place(m.nodes[i].t, y), place(m.nodes[i + 1].t, y), { color, width: 3 }) + (i && y !== steps[i - 1] ? line(place(m.nodes[i].t, steps[i - 1]), place(m.nodes[i].t, y), { color, dashed: true, width: 1.3 }) : "")).join("")
        : curve(f[n], p, color, 0, m.end);
      if (stepped && !(n === "A" && steady)) steps.forEach((y, i) => { const [x, h] = place((m.nodes[i].t + m.nodes[i + 1].t) / 2, y); handles.push({ id: `${n}${i}`, label: `${of} בקטע ${i + 1}`, x, y: h, color }); });
      else if (!stepped) m.nodes.forEach((q, i) => { const [x, h] = place(q.t, n === "X" ? m.places[i] : q.y); handles.push({ id: `${n}${i}`, label: `נקודה ${i + 1} בגרף ${of}`, x, y: h, color }); });
      const slices = Array.from({ length: 81 }, (_, i) => (T * i) / 80);
      const shade = s.help && n === "V" && T > 0
        ? [1, -1].map((sign) => poly([[p.X(0), p.Y(0)], ...slices.map((t): P => [p.X(t), p.Y(sign * Math.max(0, sign * m.v(t)))]), [p.X(T), p.Y(0)]], { color: "none", fill: sign > 0 ? INK.green : INK.red, opacity: 0.22 }, true)).join("")
        : "";
      const tangent = s.help && n === "X" ? throughPoint([T, m.x(T)], m.v(T), p, INK.orange, true) : "";
      return clipped(axes(p, 4), { x: 0, y: box.y - 6, w: 640, h: box.h + 14 }) + clipped(shade + m.nodes.map((q) => line([p.X(q.t), box.y], [p.X(q.t), box.y + box.h], { color: INK.soft, dashed: true, width: 1 })).join("") + tangent, box) + graph
        + line([p.X(T), box.y], [p.X(T), box.y + box.h], { color: INK.orange, width: 1.5 }) + dot(place(T, f[n](T)), INK.orange, 4.5) + name;
    });
    const { displacement, distance, turns } = ways(m);
    const time = `t = ${short(T)}`;
    return {
      svg: parts.join(""),
      handles,
      facts: [
        { id: "x", label: `המקום ב-\u2066${time}\u2069`, value: signed(m.x(T), "m") },
        { id: "v", label: "המהירות באותו רגע", value: signed(m.v(T), "m/s") },
        { id: "a", label: "התאוצה באותו רגע", value: signed(m.a(T), "m/s²") },
        { id: "displacement", label: "ההעתק: השטח מתחת ל-v, עם סימן", value: signed(displacement, "m") },
        { id: "distance", label: "הדרך: כל השטחים בחיוב", value: signed(distance, "m") },
        { id: "turns", label: "מתי הגוף חוזר אחורה", value: turns.map((t) => `t = ${rounded(t, 2)}`).join(" , ") || "הוא לא משנה כיוון" },
      ],
      ...(s.typed ? { note: `כותבים זמן וערך, ונקודה-פסיק בין נקודות: 0,0; 2,4; 6,4. הזמנים מתחילים ב-0 ועולים, ואפשר עד ${MOST} נקודות.` } : ends.X[1] > 1e4 ? { note: "המקום יוצא גדול מאוד. כדאי לכתוב מספרים קטנים יותר." } : {}),
    };
  },
  controls: (s) => {
    const m = motionOf(s);
    return [
      pickExample(s, EXAMPLES, ["kind", "points", "x0"], "תנועה שלי"),
      {
        kind: "choice", label: "בכל קטע", value: s.kind, options: [["smooth", "תאוצה קבועה"], ["steady", "מהירות קבועה"]],
        set: (kind) => (kind === s.kind ? s : { ...s, ...EXAMPLES[kind === "steady" ? 1 : 0].state }),
      },
      { kind: "text", label: s.kind === "steady" ? "נקודות של x" : "נקודות של v", wide: true, value: s.typed || s.points, set: (raw) => (readPoints(raw) ? { ...s, points: raw, typed: "", view: "" } : { ...s, typed: raw || " " }) },
      ...NAMES.map((n) => ({ kind: "check" as const, label: `גרף ${TITLES[n].of}`, value: s[see(n)], set: (on: boolean) => ({ ...s, [see(n)]: on }) })),
      { kind: "check", label: "שיפוע ושטח", value: s.help, set: (help) => ({ ...s, help }) },
      clock(s, m.end),
    ];
  },
  press(s, x, y) {
    const n = NAMES.find((k) => { const b = boxOf(k); return !s[see(k)] && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; });
    return n ? { ...s, [see(n)]: true } : null;
  },
  drag(s, id, px, py) {
    const m = motionOf(s);
    const [n, i] = [id[0] as Name, Number(id.slice(1))];
    const { planes, ends } = planesOf(s, m);
    const p = planes[n];
    const y = held(half(toY(p, py)), p.bottom, p.top);
    const next = (nodes: readonly Node[], x0 = s.x0): State => ({ ...s, points: write(nodes), x0: Number(x0.toFixed(4)), typed: "", view: [...NAMES.map((k) => ends[k].join()), ends.T].join(";") });
    const steady = s.kind === "steady";
    if (isStepped(n, steady)) {
      // the segment gets another slope, and all that comes after it moves with its end
      const by = (y - m.slopes[i]) * (m.nodes[i + 1].t - m.nodes[i].t);
      return next(m.nodes.map((q, j) => (j > i ? { ...q, y: q.y + by } : q)));
    }
    // between two points that are close there is no room, and the time stays
    const [low, high] = [i ? m.nodes[i - 1].t + GAP : 0, i ? (m.nodes[i + 1]?.t ?? p.right + GAP) - GAP : 0];
    const t = low > high ? m.nodes[i].t : held(half(p.toX(px)), low, high);
    if (n === "V" || steady) return next(m.nodes.map((q, j) => (j === i ? { t, y } : q)));
    if (!i) return next(m.nodes, y);
    // the velocity at the end of the segment is the one that brings the body to this place
    const before = m.nodes[i - 1];
    return next(m.nodes.map((q, j) => (j === i ? { t, y: (2 * (y - m.places[i - 1])) / (t - before.t) - before.y } : q)));
  },
  ...run<State>((s) => Math.min(12, Math.max(4, motionOf(s).end))),
};
