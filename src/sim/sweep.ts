import { termsOf } from "../analysis/poly";
import { evaluate } from "../investigate/expr";
import { readSurface, tex } from "../multi/common";
import { bound } from "../draw/nice";
import { innerOf, readSide, sideAt, sideTex, swap, type Region, type Zone } from "../stats/region";
import { pickExample, type Example } from "./examples";
import { axes, clipped, exactly, planeOf, rounded, snap, toY, type Box, type Plane } from "./plane";
import { dot, formula, INK, line, poly, text, type P } from "./svg";
import type { Sim } from "./types";

/** A region swept by a line in both orders of integration. */
type State = { f: string; outer: string; a: string; b: string; low: string; high: string; order: string; t: number };
const EXAMPLES: Example<State>[] = [
  { title: "בין x² ל-x", state: { f: "1", outer: "x", a: "0", b: "1", low: "x^2", high: "x" } },
  { title: "משולש", state: { f: "1", outer: "x", a: "0", b: "2", low: "0", high: "2-x" } },
  { title: "רבע עיגול", state: { f: "1", outer: "x", a: "0", b: "2", low: "0", high: "√(4-x^2)" } },
  { title: "צריך לפצל", state: { f: "1", outer: "y", a: "0", b: "1", low: "y^2", high: "2-y" } },
  { title: "חצי גל של סינוס", state: { f: "1", outer: "x", a: "0", b: "π", low: "0", high: "sin x" } },
];

interface Job { R: Region; zones: Record<"x" | "y", Zone[] | null>; plane: Plane; edge: P[]; total: (order: "x" | "y", upTo: number) => number; f: string }
const jobs = new Map<string, Job>();
const KEYS = ["f", "outer", "a", "b", "low", "high"] as const;
const BOX: Box = { x: 14, y: 14, w: 380, h: 352 };

const GAUSS: P[] = [[-0.906179845938664, 0.236926885056189], [-0.538469310105683, 0.478628670499366], [0, 0.568888888888889], [0.538469310105683, 0.478628670499366], [0.906179845938664, 0.236926885056189]];
const gauss = (f: (x: number) => number, a: number, b: number) => GAUSS.reduce((s, [x, w]) => s + w * f((a + b) / 2 + (x * (b - a)) / 2), 0) * ((b - a) / 2);

function jobOf(s: State): Job {
  const key = KEYS.map((k) => s[k]).join("|");
  const old = jobs.get(key);
  if (old) return old;
  const outer = s.outer === "y" ? "y" : "x";
  const R: Region = { outer, a: bound(s.a, "a"), b: bound(s.b, "b"), low: readSide(s.low, "הגבול התחתון", outer), high: readSide(s.high, "הגבול העליון", outer) };
  if (![R.a, R.b].every(Number.isFinite) || typeof R.low === "number" || typeof R.high === "number") throw new Error("ההדמיה עובדת רק על תחום חסום");
  const w = innerOf(outer);
  const zones = { [outer]: [{ from: R.a, to: R.b, parts: [{ low: R.low, high: R.high }] }], [w]: swap(R) } as Job["zones"];
  const us = Array.from({ length: 121 }, (_, i) => R.a + ((R.b - R.a) * Math.min(0.99999, Math.max(0.00001, i / 120))));
  const put = (u: number, v: number): P => (outer === "x" ? [u, v] : [v, u]);
  const edge = [...us.map((u) => put(u, sideAt(R.low, outer, u))), ...[...us].reverse().map((u) => put(u, sideAt(R.high, outer, u)))];
  const [xs, ys] = [edge.map((q) => q[0]), edge.map((q) => q[1])];
  const span = (v: number[]) => { const [lo, hi] = [Math.min(0, ...v), Math.max(0, ...v)]; const pad = (hi - lo) * 0.1; return [lo - pad, hi + pad] as const; };
  const plane = planeOf(...span(xs), ...span(ys), BOX);
  const f = readSurface(s.f);
  const total = (order: "x" | "y", upTo: number) => {
    let sum = 0;
    for (const z of zones[order] ?? []) {
      const end = Math.min(z.to, upTo);
      if (end <= z.from) continue;
      const slice = (u: number) => z.parts.reduce((t, p) => t + gauss((v) => evaluate(f, order === "x" ? { x: u, y: v } : { x: v, y: u }), sideAt(p.low, order, u), sideAt(p.high, order, u)), 0);
      // u = from + (end − from)·sin²(k), which is smooth also where the edge is vertical
      const wide = end - z.from;
      for (let k = 0; k < 12; k++) sum += gauss((t) => slice(z.from + wide * Math.sin(t) ** 2) * wide * Math.sin(2 * t), (Math.PI * k) / 24, (Math.PI * (k + 1)) / 24);
    }
    return sum;
  };
  if (jobs.size > 30) jobs.clear();
  const job = { R, zones, plane, edge, total, f: termsOf(f).length > 1 ? `\\left(${tex(f)}\\right)` : tex(f) };
  jobs.set(key, job);
  return job;
}
const orderOf = (s: State): "x" | "y" => (s.order === "y" ? "y" : "x");

/** The integral in the order that is shown: one for each zone. */
export function integralTex(s: State): string {
  const { zones, f } = jobOf(s);
  const o = orderOf(s);
  const inside = f === "1" ? "" : f;
  return (zones[o] ?? []).flatMap((z) => z.parts.map((p) => `\\int_{${numberTex(z.from)}}^{${numberTex(z.to)}}\\!\\int_{${sideTex(p.low)}}^{${sideTex(p.high)}}${inside}\\,d${innerOf(o)}\\,d${o}`)).join("+");
}
const numberTex = (v: number) => exactly(v).replace("≈ ", "").replace(/π/g, "\\pi ").replace(/√\(?(\d+)\)?/g, "\\sqrt{$1}").replace(/^(-?)(\S+)\/(\S+)$/, "$1\\frac{$2}{$3}");

export const sweep: Sim<State> = {
  id: "sweep",
  title: "סדר האינטגרציה",
  about: "קו סורק את התחום, פעם אנכי ופעם אופקי. השטח יוצא אותו דבר",
  play: "סורק את התחום מהתחלה ועד הסוף",
  initial: { f: "1", outer: "x", a: "0", b: "1", low: "x^2", high: "x", order: "x", t: 0.4 },
  draw(s) {
    const { zones, plane: p, edge, total } = jobOf(s);
    const o = orderOf(s);
    const list = zones[o];
    if (!list) return { svg: axes(p) + clipped(poly(edge.map(([x, y]) => [p.X(x), p.Y(y)] as P), { color: INK.blue, fill: INK.blue, opacity: 0.15 }, true), BOX), handles: [], facts: [], note: "אי אפשר לבודד את המשתנה השני מהשפה של התחום הזה." };
    const [from, to] = [list[0].from, list[list.length - 1].to];
    const u = from + (to - from) * s.t;
    const color = o === "x" ? INK.red : INK.green;
    const place = (a: number, b: number): P => (o === "x" ? [p.X(a), p.Y(b)] : [p.X(b), p.Y(a)]);
    const inner = innerOf(o);
    const zone = list.find((z) => u <= z.to) ?? list[list.length - 1];
    const swept = list.flatMap((z) => z.parts.map((part) => {
      const end = Math.min(z.to, u);
      if (end <= z.from) return "";
      const us = Array.from({ length: 61 }, (_, i) => z.from + ((end - z.from) * Math.min(0.99999, Math.max(0.00001, i / 60))));
      return poly([...us.map((v) => place(v, sideAt(part.low, o, v))), ...[...us].reverse().map((v) => place(v, sideAt(part.high, o, v)))], { color: "none", fill: color, opacity: 0.3 }, true);
    }));
    // at the very end of a zone the edge may already not be defined
    const safe = Math.min(zone.to - 1e-9, Math.max(zone.from + 1e-9, u));
    const strips = zone.parts.map((part) => [sideAt(part.low, o, safe), sideAt(part.high, o, safe)] as const);
    const whole = total(o, to);
    const rail = place(u, o === "x" ? p.bottom : p.left);
    const start = place(u, 0);
    return {
      svg: [
        axes(p),
        clipped([
          poly(edge.map(([x, y]) => [p.X(x), p.Y(y)] as P), { color: INK.line, fill: INK.blue, opacity: 0.12, width: 2.5 }, true),
          ...swept,
          line(place(u, o === "x" ? p.bottom : p.left), place(u, o === "x" ? p.top : p.right), { color: INK.soft, width: 1.5, dashed: true }),
          ...strips.map(([l, h]) => line(place(u, l), place(u, h), { color, width: 5 })),
        ].join(""), BOX),
        ...strips.flatMap(([l, h]) => [dot(place(u, l), color), dot(place(u, h), color)]),
        text(514, 34, o === "x" ? "קו אנכי: x קבוע" : "קו אופקי: y קבוע", { size: 18, bold: true, color }),
        ...split(integralTex(s)).map((latex, i) => formula(412, 62 + i * 62, latex, INK.line, 17)),
      ].join(""),
      handles: [{ id: "u", label: `המקום של הקו, ${o}`, x: Math.min(626, Math.max(8, o === "x" ? start[0] : rail[0])), y: Math.min(372, Math.max(8, start[1])), color: INK.blue }],
      facts: [
        { id: "u", label: `${o} עכשיו`, value: rounded(u, 2) },
        { id: "inner", label: `${inner} על הקו`, value: strips.map(([l, h]) => `${rounded(l, 2).replace("≈ ", "")} … ${rounded(h, 2).replace("≈ ", "")}`).join(", ") },
        { id: "swept", label: s.f === "1" ? "השטח שנסרק" : "האינטגרל שנצבר", value: exactly(total(o, u)) },
        { id: "all", label: s.f === "1" ? "כל השטח" : "האינטגרל כולו", value: exactly(whole) },
      ],
      ...(list.length > 1 ? { hint: "בסדר הזה הגבול מתחלף באמצע, ולכן צריך לפצל לשני אינטגרלים" } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["f", "outer", "a", "b", "low", "high"], "תחום שלי"),
    { kind: "choice", label: "הסדר", value: orderOf(s), options: [["x", "קודם dy, אחר כך dx"], ["y", "קודם dx, אחר כך dy"]], set: (order) => ({ ...s, order }) },
  ],
  drag(s, _, px, py) {
    const { zones, plane: p } = jobOf(s);
    const o = orderOf(s);
    const list = zones[o];
    if (!list) return s;
    const [from, to] = [list[0].from, list[list.length - 1].to];
    const v = o === "x" ? snap(p.toX(px), p) : snap(toY(p, py), p);
    return { ...s, t: Math.min(1, Math.max(0, (v - from) / (to - from))) };
  },
  start: (s) => (s.t >= 0.999 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = s.t + dt / 6;
    return t >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t }, done: false };
  },
};
/** A sum is written one integral on a line. */
const split = (latex: string) => latex.split(/\+(?=\\int)/).map((x, i) => (i ? `+${x}` : x));
