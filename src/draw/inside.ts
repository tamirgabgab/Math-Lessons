import { nextLetter } from "../board/labels";
import { COLORS, dot as spot, type Skeleton } from "../probability/shapes";
import { cross, degrees, dot, minus, norm, plus, times, type V3 } from "../spatial/common";
import { freeLabel } from "../spatial/scene";
import { angleMark, centroid, polygon, rightAngle, seg, sideLabel, type P } from "./figures";
import { need, nice } from "./nice";
import type { SolidConfig } from "./solids";

/**
 * Lines and angles inside a body that is on the board. Pure.
 * A point is written by where it is: a vertex `0`, the middle of an edge `0-1`, the centre of a face `c2`, the foot of a height `4>0`
 * (from vertex 4 to face 0). A line is `0~6` and a face `#2`; an angle is two of them, `0~6|#0`.
 */
export interface Inside {
  lines: string[];
  drops: string[];
  angles: string[];
  names: Record<string, string>;
  /** Lines and angles whose value is written. */
  shown: string[];
  /** As they were typed. */
  sizes: string[];
  /** The last size of a pyramid is an edge that goes up, and not the height. */
  edge?: boolean;
}
export const NOTHING: Inside = { lines: [], drops: [], angles: [], names: {}, shown: [], sizes: [] };

/** A body with flat faces: where its vertices are in the picture, and in space. */
export interface Body {
  names: string[];
  ps: P[];
  real: V3[];
  /** Pairs of vertices. */
  edges: string[];
  hidden: string[];
  faces: string[];
  /** The height of a pyramid is drawn, from the last vertex to the base. */
  height: boolean;
}
const FACES: Record<string, string[]> = { box: ["0123", "4567", "0154", "1265", "2376", "3047"], prism: ["012", "345", "0143", "1254", "2035"], pyramid: ["0123", "014", "124", "234", "304"], tetrahedron: ["012", "013", "123", "203"] };
export const isFlat = (kind: string) => kind in FACES;
export const facesOf = (kind: string) => FACES[kind];

// ---------- the real sizes ----------

/** The sizes that decide a body, by its letters. */
export function sizeNames({ kind }: Pick<SolidConfig, "kind">, names: readonly string[], edge = false): string[] {
  const n = (s: string) => [...s].map((i) => names[Number(i)]).join("");
  if (kind === "box") return [n("01"), n("12"), n("04")];
  if (kind === "prism") return [n("01"), n("12"), n("20"), n("03")];
  const top = edge ? `${names[names.length - 1]}${names[0]}` : "גובה";
  return kind === "pyramid" ? [n("01"), n("12"), top] : [n("01"), n("12"), n("20"), top];
}
/** The numbers that were typed, or null while one is missing. */
export function sizesOf(config: SolidConfig, names: readonly string[]): number[] | null {
  const { sizes, edge } = config.inside ?? NOTHING;
  const fields = sizeNames(config, names, edge);
  if (!fields.every((_, i) => sizes[i]?.trim())) return null;
  return fields.map((name, i) => {
    const v = need(sizes[i], name);
    if (v <= 0) throw new Error(`המידה ${name} צריכה להיות חיובית`);
    return v;
  });
}
/** The vertices in space. The top of a pyramid is over the point that is equally far from the vertices of the base. */
export function verticesOf({ kind, size, inside }: SolidConfig, typed: readonly number[] | null): V3[] {
  const { w, d, h } = size;
  const four = kind === "box" || kind === "pyramid";
  const [a, b, c, last] = typed ? (four ? [typed[0], typed[1], 0, typed[2]] : typed) : four ? [w, d, 0, h] : [w, w, w, h];
  let base: V3[] = [[0, 0, 0], [a, 0, 0], [a, b, 0], [0, b, 0]];
  if (!four) {
    const x = (a * a + c * c - b * b) / (2 * a);
    const y = Math.sqrt(c * c - x * x);
    if (!(y > 1e-9 * a)) throw new Error("אין משולש עם שלוש הצלעות האלה של הבסיס");
    base = [[0, 0, 0], [a, 0, 0], [x, y, 0]];
  }
  if (kind === "box" || kind === "prism") return [...base, ...base.map((p): V3 => [p[0], p[1], last])];
  const [, , [x, y]] = base;
  const o: V3 = four ? [a / 2, b / 2, 0] : [a / 2, (x * x + y * y - a * x) / (2 * y), 0];
  const up = typed && inside?.edge ? Math.sqrt(last * last - dot(o, o)) : last;
  if (!(up > 1e-9 * a)) throw new Error("המקצוע קצר מדי בשביל הבסיס הזה");
  return [...base, [o[0], o[1], up]];
}

// ---------- points, lines and faces ----------

const near = (p: V3, q: V3, size: number) => norm(minus(p, q)) < 1e-6 * size;
const ends = (key: string) => key.split("~") as [string, string];
/** Where a height starts, and the face that it goes to. */
const partsOf = (drop: string) => { const cut = drop.lastIndexOf(">"); return [drop.slice(0, cut), Number(drop.slice(cut + 1))] as const; };
interface Plane { n: V3; p: V3 }
export interface Mark { id: string; p: V3 }
/** An angle at `v`, between the ways to `a` and to `b`. `right` says that the angle at `b` is right. */
export interface Angle { id: string; v: V3; a: V3; b: V3; right: boolean; value: number }

export class Space {
  private readonly size: number;
  /** The vertices, the middles and the centres, which are always there. */
  private readonly basic: Mark[];
  private all?: Mark[];
  private measured?: Angle[];
  readonly planes: Plane[];
  constructor(readonly body: Body, readonly inside: Inside) {
    this.size = Math.max(...body.real.map((p) => norm(minus(p, body.real[0]))));
    const middle = this.mean([...body.real.keys()].join(""));
    this.planes = body.faces.map((f) => {
      const [p, q, r] = [...f].map((i) => body.real[Number(i)]);
      const n = cross(minus(q, p), minus(r, p));
      return { n: times((dot(n, minus(p, middle)) < 0 ? -1 : 1) / norm(n), n), p };
    });
    this.basic = [...body.real.map((_, i) => String(i)), ...body.edges.map((e) => `${e[0]}-${e[1]}`), ...body.faces.map((_, i) => `c${i}`)].map((id) => ({ id, p: this.at(id) }));
  }
  private mean(vertices: string): V3 { return times(1 / vertices.length, [...vertices].map((i) => this.body.real[Number(i)]).reduce((p, q) => plus(p, q))); }
  private far = (p: V3, face: number) => dot(this.planes[face].n, minus(p, this.planes[face].p));
  private onto = (p: V3, face: number) => plus(p, this.planes[face].n, -this.far(p, face));
  isOn = (p: V3, face: number) => Math.abs(this.far(p, face)) < 1e-6 * this.size;
  /** Where a point is in space. */
  at(id: string): V3 {
    if (id.includes(">")) { const [from, face] = partsOf(id); return this.onto(this.at(from), face); }
    return this.mean(id.startsWith("c") ? this.body.faces[Number(id.slice(1))] : id.replace("-", ""));
  }
  feet = () => [
    ...this.heights(),
    ...this.inside.angles.flatMap((id) => { const [a, b] = id.split("|"); return a.includes("~") && b.startsWith("#") ? ends(a).map((p) => `${p}>${b.slice(1)}`) : []; }).filter((id) => this.angles().some(({ b }) => near(b, this.at(id), this.size))),
  ];
  /** Every point that has a place of its own. */
  points(): Mark[] {
    if (this.all) return this.all;
    const out = [...this.basic];
    for (const id of this.feet()) {
      const p = this.at(id);
      if (!this.spot(p, out)) out.push({ id, p });
    }
    return (this.all = out);
  }
  private spot = (p: V3, list: Mark[]) => list.find((x) => near(x.p, p, this.size))?.id;
  /** The height that is always drawn, and the ones that were added. */
  heights = () => [...(this.body.height ? [`${this.body.real.length - 1}>0`] : []), ...this.inside.drops];
  /** The first name of a place: the foot of a height may be the centre of the base. */
  known = (p: V3) => this.spot(p, this.points());
  key(a: string, b: string): string {
    const order = this.points().map((x) => x.id);
    const [p, q] = [a, b].map((id) => this.known(this.at(id)) ?? id);
    return order.indexOf(p) < order.indexOf(q) ? `${p}~${q}` : `${q}~${p}`;
  }
  drop = (id: string) => this.key(partsOf(id)[0], id);
  edges = () => this.body.edges.map((e) => [...e].sort().join("~"));
  /** What was added to the edges. */
  added(): string[] {
    const edges = new Set(this.edges());
    return [...new Set([...this.heights().map(this.drop), ...this.inside.lines.map((l) => this.key(...ends(l)))])].filter((l) => !edges.has(l));
  }
  line = (key: string): [V3, V3] => { const [a, b] = ends(key); return [this.at(a), this.at(b)]; };
  length = (key: string) => { const [a, b] = this.line(key); return norm(minus(a, b)); };
  private inBody = (p: V3) => this.planes.every((_, i) => this.far(p, i) < 1e-6 * this.size);
  /** A line can be seen when it's on a face in front. */
  isSeen = (a: V3, b: V3) => this.body.faces.some((f, i) => ![...f].some((x, k) => { const y = f[(k + 1) % f.length]; return this.body.hidden.includes(x + y) || this.body.hidden.includes(y + x); }) && this.isOn(a, i) && this.isOn(b, i));

  // ---------- angles ----------

  angle(id: string): Angle {
    const [s, t] = id.split("|");
    const made = (v: V3, a: V3, b: V3, right: boolean): Angle => { const [p, q] = [minus(a, v), minus(b, v)]; return { id, v, a, b, right, value: degrees(dot(p, q) / (norm(p) * norm(q))) }; };
    if (s.startsWith("#")) return this.betweenFaces(Number(s.slice(1)), Number(t.slice(1)), made);
    return t.startsWith("#") ? this.withFace(this.line(s), Number(t.slice(1)), made) : this.betweenLines(this.line(s), this.line(t), made);
  }
  angles = () => (this.measured ??= this.inside.angles.map((id) => this.angle(id)));
  private vertices = (face: number) => [...this.body.faces[face]].map((i) => this.body.real[Number(i)]);
  private withFace([p, q]: [V3, V3], face: number, made: (v: V3, a: V3, b: V3, right: boolean) => Angle): Angle {
    const [d, e] = [this.far(p, face), this.far(q, face)];
    if (Math.abs(d - e) < 1e-6 * this.size) throw new Error(this.isOn(p, face) ? "הקו נמצא על הפאה הזאת" : "הקו מקביל לפאה, ולכן אין ביניהם זווית");
    // where they meet, or the end that is closer to the face when they meet outside
    const v = d * e < 0 ? plus(p, minus(q, p), d / (d - e)) : Math.abs(d) < Math.abs(e) ? p : q;
    const a = Math.abs(d) < Math.abs(e) ? q : p;
    const flat = (x: V3) => plus(v, plus(minus(x, v), this.planes[face].n, -dot(this.planes[face].n, minus(x, v))));
    const b = flat(a);
    return near(b, v, this.size) ? made(v, a, this.farthest(this.vertices(face).map(flat), v), false) : made(v, a, b, true);
  }
  private farthest = (list: V3[], from: V3) => list.reduce((best, x) => (norm(minus(x, from)) > norm(minus(best, from)) + 1e-6 * this.size ? x : best));
  private betweenLines(s: [V3, V3], t: [V3, V3], made: (v: V3, a: V3, b: V3, right: boolean) => Angle): Angle {
    const [u, w] = [minus(s[1], s[0]), minus(t[1], t[0])];
    const n = cross(u, w);
    if (norm(n) < 1e-6 * norm(u) * norm(w)) throw new Error("הקווים מקבילים, ולכן אין ביניהם זווית");
    const between = minus(t[0], s[0]);
    const [i, j] = [dot(cross(between, w), n) / dot(n, n), dot(cross(between, u), n) / dot(n, n)];
    const [p, q] = [plus(s[0], u, i), plus(t[0], w, j)];
    const inside = (k: number) => k > -1e-6 && k < 1 + 1e-6;
    if (near(p, q, this.size) && inside(i) && inside(j)) {
      const ways = s.flatMap((a) => t.map((b) => [a, b] as const)).filter(([a, b]) => !near(a, p, this.size) && !near(b, p, this.size)).map(([a, b]) => made(p, a, b, false));
      return ways.reduce((best, x) => (x.value < best.value - 1e-6 ? x : best));
    }
    // they don't meet: one of them is moved to an end of the other, best where it's an edge or at least inside the body
    const ways = ([[s, w], [t, u]] as const).flatMap(([[a, b], z]) => ([[a, b], [b, a]] as const).flatMap(([v, x]) => [1, -1].map((k) => made(v, x, plus(v, z, k), false))));
    const rank = ({ b }: Angle) => (this.spot(b, this.basic) ? 2 : 0) + (this.inBody(b) ? 1 : 0);
    return ways.filter((x) => x.value < 90 + 1e-6).reduce((best, x) => (rank(x) > rank(best) ? x : best));
  }
  private betweenFaces(first: number, second: number, made: (v: V3, a: V3, b: V3, right: boolean) => Angle): Angle {
    // the height goes down to the base when it's one of the two
    const [f, g] = second < first ? [second, first] : [first, second];
    const u = cross(this.planes[f].n, this.planes[g].n);
    if (norm(u) < 1e-6) throw new Error("הפאות מקבילות, ולכן אין ביניהן זווית");
    const top = this.vertices(g).reduce((best, x) => (Math.abs(this.far(x, f)) > Math.abs(this.far(best, f)) + 1e-6 * this.size ? x : best));
    // from `top` in its own face, straight to the line where the two faces meet
    const way = cross(u, this.planes[g].n);
    let v = plus(top, way, -this.far(top, f) / dot(this.planes[f].n, way));
    // the line that they share is an edge, or goes through one vertex. The angle is moved along it into the body
    const common = this.body.real.filter((p) => this.isOn(p, f) && this.isOn(p, g));
    const along = (p: V3) => dot(minus(p, v), u) / dot(u, u);
    const ks = common.map(along);
    const k = ks.length ? Math.min(Math.max(0, Math.min(...ks)), Math.max(...ks)) : 0;
    v = plus(v, u, k);
    const a = plus(top, u, k);
    const b = this.onto(a, f);
    if (!near(b, v, this.size)) return made(v, a, b, true);
    const across = this.vertices(f).map((p) => plus(p, u, -along(p)));
    return made(v, a, this.farthest(across.map((p) => plus(p, u, along(v))), v), false);
  }

  // ---------- the picture ----------

  /** Every point of space is a sum of three edges, and the picture is the same sum. */
  flat(p: V3): P {
    const { real, ps } = this.body;
    const last = real.length - 1;
    const [a, b, c] = [1, 2, last].map((i) => minus(real[i], real[0]));
    const [d, det] = [minus(p, real[0]), dot(a, cross(b, c))];
    const ks = [dot(d, cross(b, c)) / det, dot(a, cross(d, c)) / det, dot(a, cross(b, d)) / det];
    return [0, 1].map((i) => [1, 2, last].reduce((sum, n, j) => sum + ks[j] * (ps[n][i] - ps[0][i]), ps[0][i])) as unknown as P;
  }
}

// ---------- changes ----------

const FEET = [..."OHKFG"];
const MIDDLES = [..."MNKLPQRT"];
/** The points that something is drawn at. */
function used(space: Space): Set<string> {
  return new Set([...space.added().flatMap(ends), ...[...space.heights().map((id) => space.at(id)), ...space.angles().flatMap(({ v, a, b }) => [v, a, b])].flatMap((p) => space.known(p) ?? [])]);
}
/** Every point that is used has a letter, and only they have. */
function named(body: Body, next: Inside): Inside {
  const space = new Space(body, next);
  const names: Record<string, string> = {};
  const ids = [...used(space)].filter((id) => !/^\d$/.test(id));
  // the letters of the body may have been changed to one that was given here
  for (const id of ids) if (next.names[id] && ![...body.names, ...Object.values(names)].includes(next.names[id])) names[id] = next.names[id];
  for (const id of ids) {
    if (names[id]) continue;
    const taken = [...body.names, ...Object.values(names)];
    names[id] = (id.includes("-") ? MIDDLES : FEET).find((x) => !taken.includes(x)) ?? nextLetter(taken);
  }
  const lines = new Set([...space.edges(), ...space.added()]);
  return { ...next, names, shown: next.shown.filter((id) => lines.has(id) || next.angles.includes(id)) };
}
/** A line comes before a face, and otherwise by the order of the letters. */
const angleOf = (...sides: string[]) => sides.sort((a, b) => Number(a.startsWith("#")) - Number(b.startsWith("#")) || (a < b ? -1 : 1)).join("|");
/**
 * With letters for all that is drawn, and without what stood on something that isn't there any more.
 * `was` is how it was before the change: a height that ends at another point now keeps its angles, its value and its letter.
 */
export function refreshed(body: Body, next: Inside, was = new Space(body, next)): Inside {
  const can = (id: string) => { try { return Boolean(new Space(body, next).angle(id)); } catch { return false; } };
  const now = new Space(body, { ...next, angles: next.angles.filter(can) });
  const heights = new Map(now.heights().map((d) => [was.drop(d), now.drop(d)]));
  const line = (id: string) => (id.startsWith("#") ? id : heights.get(id) ?? now.key(...ends(id)));
  const moved = (id: string) => (id.includes("|") ? angleOf(...id.split("|").map(line)) : line(id));
  const names = { ...next.names };
  for (const id of now.feet()) {
    const [from, to] = [was.known(was.at(id)), now.known(now.at(id))];
    if (from && to && from !== to && next.names[from]) names[to] ??= next.names[from];
  }
  let out: Inside = { ...next, names, lines: [...new Set(next.lines.map(line))], angles: now.inside.angles.map(moved), shown: next.shown.map(moved) };
  for (let size = -1; size !== out.lines.length + out.drops.length + out.angles.length; ) {
    size = out.lines.length + out.drops.length + out.angles.length;
    const space = new Space(body, out);
    const there = (id: string) => space.known(space.at(id)) !== undefined;
    const lines = new Set([...space.edges(), ...space.added()]);
    out = { ...out, lines: out.lines.filter((l) => ends(l).every(there)), drops: out.drops.filter((d) => there(partsOf(d)[0])), angles: out.angles.filter((id) => id.split("|").every((t) => t.startsWith("#") || lines.has(t))) };
  }
  return named(body, out);
}
const flip = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** A line between two points, or without it when it's there. */
export function toggleLine(body: Body, inside: Inside, a: string, b: string): Inside {
  const space = new Space(body, inside);
  const key = space.key(a, b);
  if (space.edges().includes(key)) throw new Error("כאן כבר עובר מקצוע של הגוף");
  if (body.height && key === space.drop(`${body.real.length - 1}>0`)) throw new Error("זה הגובה של הפירמידה, והוא כבר מסומן");
  const drops = inside.drops.filter((d) => space.drop(d) !== key);
  return refreshed(body, drops.length < inside.drops.length ? { ...inside, drops } : { ...inside, lines: flip(inside.lines, key) }, space);
}
/** The faces that a height from a point can go to. */
export const facesFrom = (body: Body, inside: Inside, id: string) => { const space = new Space(body, inside); const p = space.at(id); return body.faces.flatMap((_, i) => (space.isOn(p, i) ? [] : [i])); };
export const toggleDrop = (body: Body, inside: Inside, id: string, face: number) => refreshed(body, { ...inside, drops: flip(inside.drops, `${id}>${face}`) }, new Space(body, inside));
export function toggleAngle(body: Body, inside: Inside, s: string, t: string): Inside {
  const id = angleOf(s, t);
  new Space(body, inside).angle(id);
  return named(body, { ...inside, angles: flip(inside.angles, id), shown: inside.shown.filter((x) => x !== id) });
}
export const toggleValue = (inside: Inside, id: string): Inside => ({ ...inside, shown: flip(inside.shown, id) });
export function rename(body: Body, inside: Inside, id: string, name: string): Inside {
  const now = name.trim();
  if (!now) return inside;
  if ([...body.names, ...Object.entries(inside.names).flatMap(([k, n]) => (k === id ? [] : [n]))].includes(now)) throw new Error(`האות ${now} כבר מסומנת בגוף`);
  return { ...inside, names: { ...inside.names, [id]: now } };
}

// ---------- what is drawn and what can be clicked ----------

const GREEK = [..."αβγδεθ"];
const FILLS = ["#ffc9c9", "#a5d8ff", "#b2f2bb", "#ffec99", "#eebefa"];
const PENS = ["#e03131", "#1971c2", "#2f9e44", "#e8590c", "#9c36b5"];
const degreesText = (v: number) => `${Number(v.toFixed(2))}°`;

export function drawInside(body: Body, inside: Inside, known: boolean): Skeleton[] {
  const space = new Space(body, inside);
  const to = (p: V3) => space.flat(p);
  const out: Skeleton[] = [];
  const middle = centroid(body.ps);
  const lines = [...space.edges(), ...space.added()];
  const drawn = lines.map((l) => space.line(l).map(to) as [P, P]);
  const angles = space.angles();
  angles.forEach(({ v, a, b }, i) => out.push({ ...polygon([v, a, b].map(to), { color: "transparent", width: 1 }), backgroundColor: FILLS[i % FILLS.length], fillStyle: "solid", opacity: 45 } as Skeleton));
  const heights = new Set(space.heights().map(space.drop));
  for (const l of space.added()) {
    const [a, b] = space.line(l);
    out.push(seg(to(a), to(b), { color: COLORS.sets[heights.has(l) ? 1 : 0], dashed: !space.isSeen(a, b) }));
  }
  const square = (at: V3, a: V3, b: V3) => out.push(rightAngle(to(at), to(a), to(b), 12));
  for (const d of space.heights()) {
    const [from, face] = partsOf(d);
    const [p, foot] = [space.at(from), space.at(d)];
    // beside the side of the face that is seen best next to the height
    const flat = (q: V3) => { const [x, y] = [to(p), to(q)].map((e) => [e[0] - to(foot)[0], e[1] - to(foot)[1]]); return Math.abs(x[0] * y[1] - x[1] * y[0]) / (Math.hypot(...x) * Math.hypot(...y) || 1); };
    const beside = [...body.faces[face]].map((i) => body.real[Number(i)]).filter((q) => norm(minus(q, foot)) > 1e-6 * norm(minus(p, foot)));
    square(foot, p, beside.reduce((best, q) => (flat(q) > flat(best) + 1e-6 ? q : best)));
  }
  angles.forEach(({ id, v, a, b, right, value }, i) => {
    const color = PENS[i % PENS.length];
    const shown = known && inside.shown.includes(id);
    // the sides of the triangle that aren't lines of the body
    for (const [p, q] of [[v, a], [v, b], ...(right ? [[a, b]] : [])]) {
      const [x, y] = [space.known(p), space.known(q)];
      if (!x || !y || !lines.includes(space.key(x, y))) out.push(seg(to(p), to(q), { color, dashed: !space.isSeen(p, q) }));
    }
    if (right) square(b, v, a);
    // the little square gives a right angle away, so it waits for the value
    if (shown && Math.abs(value - 90) < 1e-6) square(v, a, b);
    else out.push(...angleMark(to(v), to(a), to(b), { color, label: shown ? degreesText(value) : GREEK[i % GREEK.length] }));
  });
  for (const id of used(space)) {
    if (/^\d$/.test(id)) continue;
    const p = to(space.at(id));
    out.push(spot(p[0], p[1], 3.5), freeLabel(p, inside.names[id] ?? "", middle, drawn));
  }
  if (known) for (const l of lines) if (inside.shown.includes(l)) out.push(sideLabel(...(space.line(l).map(to) as [P, P]), nice(space.length(l)).text, middle));
  return out.filter((s) => s.type !== "text" || s.text);
}

export type Mode = "lines" | "drops" | "angles" | "values" | "names";
/** A place to click. `way` is what is marked on the body while the mouse is over it. */
export interface Place { id: string; name: string; p: P; kind: "corner" | "point" | "line" | "face" | "angle"; way: P[] }

/** `from` is what was chosen first: a point, or a line or a face of an angle. */
export function placesOf(body: Body, inside: Inside, mode: Mode, from: string | null): Place[] {
  const space = new Space(body, inside);
  const to = (p: V3) => space.flat(p);
  const letter = (id: string) => (/^\d$/.test(id) ? body.names[Number(id)] : inside.names[id]);
  const title = (id: string): string => letter(id) ?? (id.includes("-") ? `אמצע ${id.split("-").map(letter).join("")}` : id.startsWith("c") ? `מרכז ${[...body.faces[Number(id.slice(1))]].map(letter).join("")}` : "נקודה");
  const points = (): Place[] => space.points().map(({ id, p }) => ({ id, name: title(id), p: to(p), kind: /^\d$/.test(id) ? "corner" : "point", way: [] }));
  const out: Place[] = [];
  /** On a line or a face there are several places, and the best one is far from what is already there. */
  const add = (place: Omit<Place, "p">, options: P[]) => {
    const room = (p: P) => Math.min(40, ...out.map((x) => Math.hypot(x.p[0] - p[0], x.p[1] - p[1])));
    out.push({ ...place, p: options.reduce((best, p) => (room(p) > room(best) + 1 ? p : best)) });
  };
  const lines = () => [...space.edges(), ...space.added()].forEach((id) => {
    const [a, b] = space.line(id);
    add({ id, name: `הקו ${ends(id).map(title).join("")}`, kind: "line", way: [to(a), to(b)] }, [0.5, 0.36, 0.64, 0.25, 0.75].map((t) => to(plus(a, minus(b, a), t))));
  });
  const faces = (list: readonly number[]) => list.forEach((i) => {
    const corners = [...body.faces[i]].map((v) => body.real[Number(v)]);
    const c = space.at(`c${i}`);
    add({ id: `#${i}`, name: `הפאה ${[...body.faces[i]].map(letter).join("")}`, kind: "face", way: corners.map(to) }, [c, ...corners.map((p) => plus(c, minus(p, c), 0.3))].map(to));
  });
  if (mode === "lines") return points().filter((x) => x.id !== from);
  if (mode === "drops" && !from) return points();
  if (mode === "drops") { faces(facesFrom(body, inside, from!)); return out; }
  if (mode === "names") return points().filter((x) => x.id in inside.names);
  lines();
  if (mode === "angles") { faces([...body.faces.keys()]); return out.filter((x) => x.id !== from); }
  space.angles().forEach(({ id, v, a, b }, i) => { const [x, y, z] = [v, a, b].map(to); out.push({ id, name: `הזווית ${GREEK[i % GREEK.length]}`, kind: "angle", p: [x[0] * 0.5 + (y[0] + z[0]) * 0.25, x[1] * 0.5 + (y[1] + z[1]) * 0.25], way: [x, y, z] }); });
  return out;
}
