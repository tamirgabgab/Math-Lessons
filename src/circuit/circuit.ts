import { readSi } from "../physics/core";

/** A circuit on a grid: what is where, and how it's built with the mouse. Pure. A spot is counted in squares of the grid. */

export type Kind = "W" | "V" | "R" | "S" | "B" | "A" | "U" | "C" | "L" | "I" | "E";
export type Spot = readonly [number, number];
export interface Part {
  id: number;
  kind: Kind;
  /** The plus of a voltage source, and where the current of a current source comes from. */
  a: Spot;
  b: Spot;
  name: string;
  /** As it was typed, without the unit: 4, 2.2k. "" when it isn't known. */
  value: string;
  /** Of a source of alternating current, in degrees. */
  phase?: string;
  /** Only of a switch. */
  open?: boolean;
}
export interface Circuit {
  parts: readonly Part[];
  /** ω of the whole circuit, or a frequency such as 50Hz. */
  w: string;
  solved: boolean;
  /** The parts whose answers are uncovered. */
  seen: readonly number[];
  /** The nodes have letters, as in the solution in steps. */
  lettered?: boolean;
}
/** What a new one starts from. */
export const EMPTY: Circuit = { parts: [], w: "50Hz", solved: false, seen: [] };

export interface KindInfo { title: string; /** The letter of its name. */ letter: string; unit: string }
export const KINDS: Record<Kind, KindInfo> = {
  W: { title: "חוט", letter: "", unit: "" },
  V: { title: "סוללה", letter: "ε", unit: "V" },
  R: { title: "נגד", letter: "R", unit: "Ω" },
  S: { title: "מפסק", letter: "S", unit: "" },
  B: { title: "נורה", letter: "B", unit: "Ω" },
  A: { title: "מד־זרם", letter: "A", unit: "" },
  U: { title: "מד־מתח", letter: "V", unit: "" },
  C: { title: "קבל", letter: "C", unit: "F" },
  L: { title: "סליל", letter: "L", unit: "H" },
  I: { title: "מקור זרם", letter: "I", unit: "A" },
  E: { title: "מקור חילופין", letter: "ε", unit: "V" },
};
/** Shorter than this there is no room for the symbol. */
const SHORTEST = 2;
const USUAL = 3;

export const same = (p: Spot, q: Spot) => p[0] === q[0] && p[1] === q[1];
const flat = (p: { a: Spot; b: Spot }) => p.a[1] === p.b[1];
export const lengthOf = (p: { a: Spot; b: Spot }) => Math.abs(p.a[0] - p.b[0]) + Math.abs(p.a[1] - p.b[1]);
/** Its place along its line: which line, and from where to where. */
const span = (p: { a: Spot; b: Spot }) => { const i = flat(p) ? 0 : 1; return { line: p.a[1 - i], from: Math.min(p.a[i], p.b[i]), to: Math.max(p.a[i], p.b[i]) }; };
/** How much two parts lie on each other. */
function overlap(p: { a: Spot; b: Spot }, q: { a: Spot; b: Spot }): number {
  if (flat(p) !== flat(q)) return 0;
  const [s, t] = [span(p), span(q)];
  return s.line === t.line ? Math.max(0, Math.min(s.to, t.to) - Math.max(s.from, t.from)) : 0;
}
/** Is the spot on the part, between its ends? */
export const isWithin = (p: { a: Spot; b: Spot }, q: Spot) => { const i = flat(p) ? 0 : 1; const { line, from, to } = span(p); return q[1 - i] === line && q[i] > from && q[i] < to; };

const key = ([x, y]: Spot) => `${x},${y}`;
/** The name of the node at each spot. Wires join, and an end that is on a wire joins it. `joins`: what else has no voltage on it. */
export function nodesOf(parts: readonly Part[], joins: (p: Part) => boolean = () => false): (at: Spot) => string {
  const up = new Map<string, string>();
  const root = (k: string): string => { const p = up.get(k); return p === undefined || p === k ? k : root(p); };
  const join = (p: Spot, q: Spot) => void up.set(root(key(p)), root(key(q)));
  const ends = parts.flatMap((p) => [p.a, p.b]);
  for (const p of parts) {
    if (p.kind === "W") for (const end of ends) if (isWithin(p, end)) join(end, p.a);
    if (p.kind === "W" || joins(p)) join(p.a, p.b);
  }
  return (at) => root(key(at));
}

/** What is left of a wire outside another part. */
function cut<T extends { a: Spot; b: Spot }>(wire: T, by: { a: Spot; b: Spot }): T[] {
  if (!overlap(wire, by)) return [wire];
  const across = flat(wire);
  const at = (x: number): Spot => (across ? [x, wire.a[1]] : [wire.a[0], x]);
  const [w, c] = [span(wire), span(by)];
  return ([[w.from, c.from], [c.to, w.to]] as const).filter(([x, y]) => y > x).map(([x, y]) => ({ ...wire, a: at(x), b: at(y) }));
}

const nextId = (parts: readonly Part[]) => Math.max(0, ...parts.map((p) => p.id)) + 1;
function nameFor(kind: Kind, parts: readonly Part[]): string {
  const { letter } = KINDS[kind];
  if (!letter) return "";
  for (let n = 1; ; n++) if (!parts.some((p) => p.name === `${letter}${n}`)) return `${letter}${n}`;
}

/** The way of a wire between two spots: straight, or with one corner, on the side that covers less of what is there. */
export function route(circuit: Circuit, a: Spot, b: Spot): { a: Spot; b: Spot }[] {
  if (same(a, b)) return [];
  if (a[0] === b[0] || a[1] === b[1]) return [{ a, b }];
  const ways = ([[b[0], a[1]], [a[0], b[1]]] as Spot[]).map((corner) => [{ a, b: corner }, { a: corner, b }]);
  const covers = ways.map((w) => w.reduce((s, x) => s + circuit.parts.reduce((t, p) => t + overlap(x, p), 0), 0));
  return ways[covers[1] < covers[0] ? 1 : 0];
}
/** A wire that isn't drawn over what is already there. */
function addWire(circuit: Circuit, a: Spot, b: Spot): Circuit {
  const parts = [...circuit.parts];
  for (const piece of route(circuit, a, b)) {
    let left = [piece];
    for (const p of circuit.parts) left = left.flatMap((x) => cut(x, p));
    for (const x of left) parts.push({ id: nextId(parts), kind: "W", ...x, name: "", value: "" });
  }
  return { ...circuit, parts };
}

/** Puts a part in its place, instead of the wire that was there. Throws a message for the teacher. */
function put(circuit: Circuit, part: Part): Circuit {
  const others = circuit.parts.filter((p) => p.id !== part.id);
  if (others.some((p) => p.kind !== "W" && overlap(p, part))) throw new Error("יש כבר רכיב במקום הזה");
  // a junction that is covered looks connected, and isn't
  if (others.some((p) => (!overlap(p, part) && [p.a, p.b].some((end) => isWithin(part, end))) || (p.kind !== "W" && [part.a, part.b].some((end) => isWithin(p, end))))) throw new Error("אין כאן מקום לרכיב: חוט או רכיב אחר מחובר באמצע");
  let id = nextId([...circuit.parts, part]);
  return { ...circuit, parts: [...others.flatMap((p) => cut(p, part).map((x, i) => (i ? { ...x, id: id++ } : x))), part] };
}

/** Draws from one spot to another: a wire, or a part and a wire that goes on from it to the end. Returns the id of the new part. */
export function drawn(circuit: Circuit, kind: Kind, a: Spot, b: Spot): { circuit: Circuit; id: number | null } {
  if (kind === "W" && circuit.parts.some((p) => p.kind !== "W" && (isWithin(p, a) || isWithin(p, b)))) throw new Error("מחברים חוט לקצה של הרכיב, ולא לאמצע שלו");
  if (kind === "W") return { circuit: addWire(circuit, a, b), id: null };
  const across = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
  const length = across ? b[0] - a[0] : b[1] - a[1];
  if (Math.abs(length) < SHORTEST) throw new Error("אין מקום לרכיב. גוררים לפחות שתי משבצות, או לוחצים במקום ריק");
  const end: Spot = across ? [b[0], a[1]] : [a[0], b[1]];
  const id = nextId(circuit.parts);
  const next = put(circuit, { id, kind, a, b: end, name: nameFor(kind, circuit.parts), value: "" });
  return { circuit: same(end, b) ? next : addWire(next, end, b), id };
}

/** Where a click is, in squares and not only at a spot. */
export type Place = readonly [number, number];
const NEAR = 0.45;
/** The part that is clicked, and a wire only when there is nothing else. */
export function partAt(circuit: Circuit, at: Place): Part | null {
  const off = (p: Part) => {
    const i = flat(p) ? 0 : 1;
    const { line, from, to } = span(p);
    return Math.hypot(at[1 - i] - line, at[i] - Math.max(from, Math.min(to, at[i])));
  };
  const near = circuit.parts.filter((p) => off(p) <= NEAR).sort((p, q) => Number(p.kind === "W") - Number(q.kind === "W") || off(p) - off(q));
  return near[0] ?? null;
}

/** A click with a part in the hand: into the wire that is there, or a new one that lies on the grid. */
export function dropped(circuit: Circuit, kind: Kind, at: Place): { circuit: Circuit; id: number | null } {
  const wire = partAt(circuit, at);
  if (wire?.kind === "W") {
    const i = flat(wire) ? 0 : 1;
    const { line, from, to } = span(wire);
    if (to - from < SHORTEST) throw new Error("החוט קצר מדי בשביל רכיב. צריך לפחות שתי משבצות");
    const spot = (x: number): Spot => (i ? [line, x] : [x, line]);
    // the nearest place on the wire that doesn't cover a junction
    const starts = Array.from({ length: to - from - SHORTEST + 1 }, (_, k) => from + k).sort((x, y) => Math.abs(x + SHORTEST / 2 - at[i]) - Math.abs(y + SHORTEST / 2 - at[i]));
    const start = starts.find((x) => !circuit.parts.some((p) => !overlap(p, wire) && [p.a, p.b].some((end) => isWithin({ a: spot(x), b: spot(x + SHORTEST) }, end)))) ?? starts[0];
    return drawn(circuit, kind, spot(start), spot(start + SHORTEST));
  }
  const y = Math.round(at[1]);
  const x = Math.round(at[0] - USUAL / 2);
  return drawn(circuit, kind, [x, y], [x + USUAL, y]);
}

export const changed = (circuit: Circuit, id: number, change: Partial<Part>): Circuit => ({ ...circuit, parts: circuit.parts.map((p) => (p.id === id ? { ...p, ...change } : p)) });
export const without = (circuit: Circuit, id: number): Circuit => ({ ...circuit, parts: circuit.parts.filter((p) => p.id !== id), seen: circuit.seen.filter((x) => x !== id) });
export const flipped = (circuit: Circuit, { id, a, b }: Part) => changed(circuit, id, { a: b, b: a });

/** Moves a part by whole squares. What was connected to its ends is stretched after it, so the circuit stays closed. */
export function moved(circuit: Circuit, part: Part, dx: number, dy: number): Circuit {
  if (!dx && !dy) return circuit;
  const go = ([x, y]: Spot): Spot => [x + dx, y + dy];
  const others = without(circuit, part.id);
  const touched = (parts: readonly Part[], end: Spot) => parts.some((p) => p.id !== part.id && (same(p.a, end) || same(p.b, end) || (p.kind === "W" && isWithin(p, end))));
  const joined = [part.a, part.b].filter((end) => touched(others.parts, end));
  const place = { a: go(part.a), b: go(part.b) };
  let next = put(circuit, { ...part, ...place });
  // along its own line it covers its old end, and the wire there was cut. Whatever is still there would be left behind
  const covered = joined.filter((end) => isWithin(place, end) || same(end, end === part.a ? place.b : place.a));
  if (covered.some((end) => touched(next.parts, end))) throw new Error("אי אפשר להזיז לכאן: חוט אחר מחובר באמצע");
  const stretched = joined.filter((end) => !covered.includes(end));
  for (const end of stretched) next = addWire(next, end, go(end));
  const at = nodesOf(next.parts);
  if (stretched.some((end) => at(end) !== at(go(end)))) throw new Error("אי אפשר להזיז לכאן: רכיב אחר נמצא בדרך של החוט");
  return { ...next, seen: circuit.seen };
}

/** The value as a number. null when it isn't one, and then the circuit is only a drawing. */
export function valueOf({ kind, value }: Pick<Part, "kind" | "value"> & Partial<Part>): number | null {
  const s = value.replace(/\s/g, "").replace(/,/g, ".").replace(kind === "V" || kind === "E" ? /V$/i : kind === "I" ? /A$/ : kind === "C" ? /F$/ : kind === "L" ? /H$/ : /(Ω|Ω|ohm|אוהם)$/i, "");
  return readSi(s);
}
/** ω in radians for a second, from 314 or 50Hz. */
export function omegaOf(w: string): number | null {
  const m = /^(.*?)(hz|הרץ)?$/i.exec(w.trim())!;
  const v = readSi(m[1]);
  return v !== null && v > 0 ? v * (m[2] ? 2 * Math.PI : 1) : null;
}
