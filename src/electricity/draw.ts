import { add, along, arc, arrow, len, mult, polyline, sub, unit as unitVector, type P } from "../draw/figures";
import { circle, COLORS, dot, line, text, type Skeleton } from "../probability/shapes";
import type { Branch, Item } from "./nodal";
import type { Net } from "./network";
import { scaled } from "../physics/core";

/** Circuits drawn as in a textbook: a resistor is a rectangle, a source has a long and a short plate. */
const INK = COLORS.ink;
const SOURCE = COLORS.sets[1];
/** What can be drawn: also a switch, a lamp (B) and the meters of current (A) and of voltage (U). */
export type Symbol = Item["kind"] | "S" | "B" | "A" | "U";
/** Half of the length of a component along its wire. */
const HALF: Record<Symbol, number> = { R: 25, Z: 25, L: 28, C: 6, V: 6, I: 16, S: 20, B: 16, A: 16, U: 16 };

const plain = (v: number) => String(Number(v.toPrecision(4)));
export const label = (v: number, u: string) => { const [m, name] = scaled(v, u); return `${plain(m)} ${name}`; };
const itemLabel = (i: Item) => {
  if (i.z) return `${i.z.re ? `${plain(i.z.re)}${i.z.im < 0 ? "−" : "+"}` : i.z.im < 0 ? "−" : ""}j${plain(Math.abs(i.z.im))} Ω`;
  const u = { R: "Ω", L: "H", C: "F", Z: "Ω", V: "V", I: "A" }[i.kind];
  return `${label(i.value, u)}${i.phase ? `∠${plain(i.phase)}°` : ""}`;
};

/** One component in the middle of a wire from a to b. A source has its plus at the side of a. */
export function component(kind: Symbol, a: P, b: P, name: string, { side = 1, ac = false, open = false, lit = false } = {}): Skeleton[] {
  const u = unitVector(sub(b, a));
  const v: P = [-u[1], u[0]];
  const m = along(a, b, 0.5);
  const at = (x: number, y: number): P => add(m, add(mult(u, x), mult(v, y)));
  const h = ac && kind === "V" ? 16 : HALF[kind];
  const wire = (p: P, q: P) => (len(sub(p, q)) > 0.5 ? [line(p[0], p[1], q[0], q[1], { color: INK })] : []);
  const out = [...wire(a, at(-h, 0)), ...wire(at(h, 0), b)];
  if (kind === "R" || kind === "Z") out.push(polyline([at(-h, -9), at(h, -9), at(h, 9), at(-h, 9), at(-h, -9)], { color: INK }));
  if (kind === "C") for (const x of [-h, h]) out.push(polyline([at(x, -17), at(x, 17)], { color: INK, width: 3 }));
  if (kind === "L") {
    const ps: P[] = [];
    for (let i = 0; i <= 48; i++) ps.push(at(-h + (2 * h * i) / 48, -13 * Math.abs(Math.sin((i * Math.PI * 4) / 48))));
    out.push(polyline(ps, { color: INK }));
  }
  if (kind === "V" && !ac) out.push(polyline([at(-h, -19), at(-h, 19)], { color: SOURCE }), polyline([at(h, -10), at(h, 10)], { color: SOURCE, width: 4 }));
  if (kind === "V" && ac) out.push(circle(m[0], m[1], 16, { stroke: SOURCE }), text(...at(-8, 0), "+", { size: 14, color: SOURCE }), text(...at(8, 0), "−", { size: 14, color: SOURCE }));
  if (kind === "I") out.push(circle(m[0], m[1], 16, { stroke: SOURCE }), arrow(at(-10, 0), at(11, 0), { color: SOURCE }));
  if (kind === "S") out.push(polyline([at(-h, 0), open ? at(h - 5, -20) : at(h, 0)], { color: INK, width: 3 }), ...[at(-h, 0), at(h, 0)].map((p) => dot(p[0], p[1], 3.5)));
  if (kind === "B") out.push({ ...circle(m[0], m[1], 16), ...(lit ? { backgroundColor: "#ffec99", fillStyle: "solid" } : {}) } as Skeleton, ...[1, -1].map((s) => polyline([at(-11.3, -11.3 * s), at(11.3, 11.3 * s)], { color: INK })));
  if (kind === "A" || kind === "U") out.push(circle(m[0], m[1], 16), text(m[0], m[1], kind === "A" ? "A" : "V", { size: 18 }));
  const vertical = Math.abs(u[1]) > Math.abs(u[0]);
  const color = kind === "V" || kind === "I" ? SOURCE : COLORS.prob;
  const p = vertical ? [m[0] + side * 26, m[1]] : [m[0], m[1] - side * 29];
  if (name) out.push(text(p[0], p[1], name, { size: 16, color, anchor: vertical ? (side > 0 ? "left" : "right") : "center" }));
  return out;
}

/** The items of a branch one after the other on a straight wire. */
function chain(items: readonly Item[], a: P, b: P, side: number, ac: boolean): Skeleton[] {
  return items.flatMap((i, k) => component(i.kind, along(a, b, k / items.length), along(a, b, (k + 1) / items.length), itemLabel(i), { side, ac }));
}

/** The nodes in a row, the ground below. A branch to the ground goes down, a branch between two nodes goes above. */
export function netPicture(branches: readonly Branch[], terminals?: readonly string[], { ground = "0" } = {}): Skeleton[] {
  const ac = branches.some((b) => b.items.some((i) => i.kind === "Z" || i.kind === "L" || i.kind === "C" || i.phase));
  const names = [...new Set(branches.flatMap((b) => [b.from, b.to]))].filter((x) => x !== "0").sort();
  const down = names.map((x) => branches.filter((b) => (b.from === x && b.to === "0") || (b.to === x && b.from === "0")));
  const over = branches.filter((b) => b.from !== "0" && b.to !== "0");
  const COL = 105;
  const deep = Math.max(130, ...down.flat().map((b) => b.items.length * 74));
  // where every column of a branch to the ground stands
  const X: Record<string, number[]> = {};
  let x = 0;
  names.forEach((name, i) => {
    const k = Math.max(1, down[i].length);
    X[name] = Array.from({ length: k }, (_, j) => x + j * COL);
    const next = over.filter((b) => (b.from === name && b.to === names[i + 1]) || (b.to === name && b.from === names[i + 1]));
    x += (k - 1) * COL + Math.max(110, ...next.map((b) => b.items.length * 92 + 24));
  });
  const last = Math.max(...Object.values(X).flat());
  const out: Skeleton[] = [];
  if (down.flat().length) {
    out.push(line(0, deep, last, deep, { color: INK }));
    const mid = last / 2;
    if (ground === "0") out.push(line(mid, deep, mid, deep + 12), ...[18, 11, 4].map((w, i) => line(mid - w, deep + 12 + i * 6, mid + w, deep + 12 + i * 6)));
    else out.push(dot(mid, deep), text(mid, deep + 18, ground, { size: 18, color: COLORS.result }));
  }
  names.forEach((name, i) => {
    const xs = X[name];
    if (xs.length > 1) out.push(line(xs[0], 0, xs[xs.length - 1], 0, { color: INK }));
    down[i].forEach((b, j) => {
      const [top, low]: [P, P] = [[xs[j], 0], [xs[j], deep]];
      out.push(...(b.from === name ? chain(b.items, top, low, 1, ac) : chain(b.items, low, top, 1, ac)));
    });
    for (const px of xs.length > 1 ? [xs[0], xs[xs.length - 1]] : xs) out.push(dot(px, 0));
    const mine = terminals?.includes(name);
    out.push(text(xs[0] - 15, 18, name, { size: 18, color: mine ? COLORS.result : INK }));
  });
  // neighbours are joined directly, the others by a wire that goes higher
  const level: Record<string, number> = {};
  let high = 0;
  for (const b of over) {
    const [p, q] = [names.indexOf(b.from), names.indexOf(b.to)];
    const [l, r] = p < q ? [p, q] : [q, p];
    const key = `${l}-${r}`;
    const [a, c] = [X[names[l]][X[names[l]].length - 1], X[names[r]][0]];
    let y = 0;
    if (r - l > 1 || key in level) y = -72 * ++high;
    level[key] = y;
    const [s, e]: [P, P] = [[a, y], [c, y]];
    if (y) out.push(line(a, 0, a, y, { color: INK }), line(c, 0, c, y, { color: INK }));
    out.push(...(p < q ? chain(b.items, s, e, 1, ac) : chain(b.items, e, s, -1, ac)));
  }
  if (terminals) for (const t of terminals) if (t !== "0") out.push(circle(X[t][0], 0, 8, { stroke: COLORS.result }));
  return out;
}

const W = 96;
const H = 66;
/** How many cells a part of the network takes. */
const size = (n: Net): [number, number] => {
  if (n.t === "el") return [1, 1];
  const parts = n.list.map(size);
  return n.t === "ser" ? [parts.reduce((s, p) => s + p[0], 0), Math.max(...parts.map((p) => p[1]))] : [Math.max(...parts.map((p) => p[0])) + 0.5, parts.reduce((s, p) => s + p[1], 0)];
};
/** Draws the part between x and x + its width, with its wire at the height y. */
function part(n: Net, x: number, y: number, w: number): Skeleton[] {
  if (n.t === "el") return component(n.kind, [x, y], [x + w, y], n.label);
  if (n.t === "ser") {
    const all = size(n)[0];
    let at = x;
    return n.list.flatMap((c) => { const cw = (w * size(c)[0]) / all; const out = part(c, at, y, cw); at += cw; return out; });
  }
  const [l, r] = [x + 0.2 * W, x + w - 0.2 * W];
  const out: Skeleton[] = [line(x, y, l, y), line(r, y, x + w, y), dot(l, y, 3), dot(r, y, 3)];
  let down = 0;
  let last = y;
  for (const c of n.list) {
    out.push(...part(c, l, y + down * H, r - l));
    last = y + down * H;
    down += size(c)[1];
  }
  out.push(line(l, y, l, last), line(r, y, r, last));
  return out;
}
/** The network with its source below it. */
export function treePicture(net: Net, src?: { name: string; r?: string; ac?: boolean }): Skeleton[] {
  const [w, h] = size(net);
  const width = Math.max(w * W, src?.r ? 230 : 160);
  const out = part(net, 0, 0, width);
  if (!src) return [...out, dot(0, 0), dot(width, 0)];
  const y = (h - 1) * H + 84;
  out.push(line(-20, 0, 0, 0), line(width, 0, width + 20, 0), line(-20, 0, -20, y), line(width + 20, 0, width + 20, y));
  if (src.r) out.push(...component("V", [-20, y], [width / 2, y], src.name, { side: -1, ac: src.ac }), ...component("R", [width / 2, y], [width + 20, y], src.r, { side: -1 }));
  else out.push(...component("V", [-20, y], [width + 20, y], src.name, { side: -1, ac: src.ac }));
  return out;
}

/** The sum of the voltages in a series circuit, one after the other: V_R along the current, V_L up, V_C down. */
export function phasorPicture(VR: number, VL: number, VC: number): Skeleton[] {
  const V = Math.hypot(VR, VL - VC);
  const k = 240 / Math.max(VR, VL, VC, V);
  const [r, l, c] = [VR * k, VL * k, VC * k];
  const top: P = [r, -(l - c)];
  const angle = (Math.atan2(l - c, r) * 180) / Math.PI;
  const out: Skeleton[] = [line(-16, 0, Math.max(r, 120) + 60, 0, { color: "#ced4da", dashed: true }), text(Math.max(r, 120) + 74, 0, "I", { size: 18, color: COLORS.muted })];
  const name = (p: P, s: string, color: string, anchor: "left" | "right" | "center" = "left") => out.push(text(p[0], p[1], s, { size: 18, color, anchor }));
  if (r > 2) { out.push(arrow([0, 0], [r, 0], { color: COLORS.sets[2], width: 3 })); name([r / 2, 18], "VR", COLORS.sets[2], "center"); }
  if (l > 2) { out.push(arrow([r, 0], [r, -l], { color: COLORS.sets[1], width: 3 })); name([r + 12, -l * 0.7], "VL", COLORS.sets[1]); }
  if (c > 2) { const x = l > 2 ? r + 9 : r; out.push(arrow([x, -l], [x, -l + c], { color: "#6741d9", width: 3 })); name([x + 12, -l + c * (l > 2 ? 0.45 : 0.6)], "VC", "#6741d9"); }
  if (V * k > 2) { out.push(arrow([0, 0], top, { color: COLORS.sets[0], width: 3 })); name([top[0] / 2 - 14, top[1] / 2 + (top[1] < 0 ? -12 : 14)], "V", COLORS.sets[0], "right"); }
  if (Math.abs(angle) > 6) { out.push(arc([0, 0], 44, 44, 0, angle, { color: COLORS.muted })); name([54, -22 * Math.sign(angle)], "φ", COLORS.muted); }
  return out;
}
