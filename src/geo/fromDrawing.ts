import { addedIn, cornersOf, nextLetter, type Labels } from "../board/labels";
import type { Point } from "../board/placement";
import { H, W } from "../sim/types";
import { along, degrees, dist, place, type Obj, type V } from "./model";

/** What was drawn on the board, as a construction of the dynamic geometry: ends that almost meet are one point, and a height stays a height. Pure. */

export type Drawn =
  /** The corners in order. In a closed shape the first one comes again at the end. */
  | { kind: "line"; points: readonly Point[]; labels: Labels }
  | { kind: "circle"; center: Point; r: number };
type Bare<T> = T extends unknown ? Omit<T, "id"> : never;
type Line = Extract<Drawn, { kind: "line" }>;

const size = ({ points }: Line) => points.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0);
const MARGIN = 45;

/** One segment alone, or one circle, has nothing to show when it moves. */
export const isWorth = (shapes: readonly Drawn[]) => shapes.length > 1 || shapes.some((s) => s.kind === "line" && s.points.length > 2);

export function fromDrawing(shapes: readonly Drawn[]): Obj[] {
  const lines = shapes.filter((s) => s.kind === "line").sort((a, b) => size(b) - size(a));
  const circles = shapes.filter((s) => s.kind === "circle");
  // to the size of the picture
  const all = [...lines.flatMap((l) => l.points), ...circles.flatMap(({ center: c, r }) => [{ x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y + r }])];
  const [xs, ys] = [all.map((p) => p.x), all.map((p) => p.y)];
  const [left, top, wide, high] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  const k = Math.min((W - 2 * MARGIN) / (wide || 1), (H - 2 * MARGIN) / (high || 1));
  const to = (p: Point): V => [Math.round((W / 2 + (p.x - left - wide / 2) * k) * 10) / 10, Math.round((H / 2 + (p.y - top - high / 2) * k) * 10) / 10];
  /** Closer than this was meant to touch: about 15 points on the board, and less in a small drawing. */
  const near = Math.min(15 * k, 16);

  const doc: Obj[] = [];
  const add = (o: Bare<Obj>): string => { const id = `o${doc.length + 1}`; doc.push({ id, ...o } as Obj); return id; };
  const points: { id: string; at: V }[] = [];
  const sides: { id: string; a: V; b: V; ends: string[] }[] = [];
  const rounds: { id: string; o: V; r: number }[] = [];
  const used = lines.flatMap((l) => [...l.labels].flatMap(([key, text]) => (key.includes("v") ? [text] : [])));
  /** The name that was written there, or the next letter. */
  const letter = (written = "") => { const n = written || nextLetter(used); used.push(n); return n; };
  const closest = <T,>(list: readonly T[], far: (x: T) => number, within = near): T | undefined => list.map((x) => ({ x, d: far(x) })).filter(({ d }) => d <= within).sort((p, q) => p.d - q.d)[0]?.x;
  const offSide = (p: V, { a, b }: { a: V; b: V }) => {
    const l = { p: a, d: [b[0] - a[0], b[1] - a[1]] as V };
    const t = Math.min(1, Math.max(0, along(l, p)));
    return dist(p, [a[0] + t * l.d[0], a[1] + t * l.d[1]]);
  };
  const onSide = ({ id: on, a, b }: (typeof sides)[number], at: V, written?: string): string => {
    const id = add({ k: "on", on, t: Number(along({ p: a, d: [b[0] - a[0], b[1] - a[1]] }, at).toFixed(3)), n: letter(written) });
    points.push({ id, at });
    return id;
  };
  /** The point that is there, on a line or on a circle that is there, or a new free one. */
  const pointAt = (at: V, written?: string): string => {
    // a corner comes before a side, also when it is a little further
    const known = closest(points, (p) => dist(p.at, at), 1.6 * near);
    if (known) {
      const o = doc.find((x) => x.id === known.id)!;
      if (written || !o.n) o.n = letter(written);
      return known.id;
    }
    const round = closest(rounds, (c) => Math.abs(dist(c.o, at) - c.r));
    const side = closest(sides, (s) => offSide(at, s));
    if (!round && side) return onSide(side, at, written);
    const n = letter(written);
    const id = round ? add({ k: "on", on: round.id, t: Math.round(degrees(round.o, at)), n })
      : add({ k: "free", x: at[0], y: at[1], n });
    points.push({ id, at });
    return id;
  };

  for (const c of circles) {
    const [o, r] = [to(c.center), c.r * k];
    const middle = closest(points, (p) => dist(p.at, o))?.id ?? add({ k: "free", x: o[0], y: o[1] });
    // a corner of a shape on the circle sets its size, and otherwise a point without a name
    const ends = lines.flatMap((l) => l.points.map((p, i) => ({ at: to(p), name: l.labels.get(`v${i}`) })));
    const corner = closest(ends, (e) => Math.abs(dist(e.at, o) - r));
    const edge: V = corner?.at ?? [o[0] + r * Math.cos(0.6), o[1] - r * Math.sin(0.6)];
    const a = corner ? pointAt(edge, corner.name) : add({ k: "free", x: edge[0], y: edge[1] });
    if (!points.some((p) => p.id === middle)) points.push({ id: middle, at: o });
    if (!points.some((p) => p.id === a)) points.push({ id: a, at: edge });
    rounds.push({ id: add({ k: "circle", o: middle, a }), o, r: dist(o, edge) });
  }

  // a line that ends on another one is built after it
  const placed = lines.map((l) => ({ l, ps: l.points.map(to) }));
  const leans = (x: (typeof placed)[number], y: (typeof placed)[number]) => x !== y && x.ps.some((p) => y.ps.slice(1).some((b, i) => { const a = y.ps[i]; return dist(p, a) > near && dist(p, b) > near && offSide(p, { a, b }) <= near; }));
  while (placed.length) {
    const next = placed.findIndex((x) => !placed.some((y) => leans(x, y)));
    const [{ l, ps }] = placed.splice(Math.max(0, next), 1);
    const closed = ps.length > 3 && dist(ps[0], ps[ps.length - 1]) <= near;
    const own = (closed ? ps.slice(0, -1) : ps).map((p, i) => pointAt(p, l.labels.get(`v${i}`)));
    const at = (i: number) => own[i % own.length];
    const sideOf = (i: number) => {
      const ends = [at(i), at(i + 1)];
      const known = sides.find((s) => s.ends.every((e) => ends.includes(e)));
      if (known || ends[0] === ends[1]) return known?.id ?? "";
      const id = add({ k: "seg", a: ends[0], b: ends[1] });
      const [a, b] = ends.map((e) => points.find((p) => p.id === e)!.at);
      sides.push({ id, a, b, ends });
      return id;
    };
    for (let i = 0; i < own.length - (closed ? 0 : 1); i++) sideOf(i);
    for (const key of l.labels.keys()) {
      const added = addedIn(cornersOf(l.points), key);
      if (!added) continue;
      const { kind, from: n, to: i } = added;
      if (kind === "p") {
        const id = sideOf(i);
        const side = sides.find((s) => s.id === id);
        // near a corner it's still a point of its own
        if (side) onSide(side, to(added.end), l.labels.get(`${key}v`));
        continue;
      }
      const from = at(n);
      if (kind === "d") { add({ k: "seg", a: from, b: at(i) }); continue; }
      const [side, a, b] = [sideOf(i), at(i), at(i + 1)];
      const name = l.labels.get(`${key}v`);
      const made = name ? { n: name } : {};
      const end = kind === "h" ? add({ k: "foot", p: from, l: side, ...made }) : kind === "m" ? add({ k: "mid", a, b, ...made })
        : add({ k: "meet", l: add({ k: "bis", a: at(n + own.length - 1), b: from, c: at(n + 1), hide: true }), m: side, i: 0, ...made });
      add({ k: "seg", a: from, b: end });
      const foot = place(doc).get(end);
      if (foot?.t === "p") points.push({ id: end, at: foot.p });
      if (kind === "h") add({ k: "right", a: from, b: end, c: a });
      if (kind === "m") for (const [p, q] of [[a, end], [end, b]]) add({ k: "eq", a: p, b: q, i: 1 });
    }
  }
  return doc;
}
