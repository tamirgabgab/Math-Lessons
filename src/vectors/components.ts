import type { LabelSpot } from "../board/labels";
import type { Point } from "../board/placement";

/** The components of an arrow that was drawn. Pure: scene coordinates, where y goes down, and angles in degrees that go up. */

/** What was typed for an arrow. All of it is text, because each one can be a letter. */
export interface VectorSpec {
  /** F, F_1, mg */
  name: string;
  /** 10, 10 N or nothing. */
  size: string;
  /** 30, α or nothing, which is α. It's the sharp angle between the arrow and the axis `from`. */
  angle: string;
  from: "x" | "y";
  /** How much the axes are turned, such as an inclined plane of 30. */
  tilt: string;
}
export interface Quantity { value: number; unit: string }

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const GREEK: Record<string, string> = { alpha: "α", beta: "β", gamma: "γ", theta: "θ", phi: "φ" };
const number = (s: string) => (/^[-−]?(?:\d+(?:[.,]\d+)?|[.,]\d+)\s*°?$/.test(s.trim()) ? Number(s.replace(/[°\s]/g, "").replace(",", ".").replace("−", "-")) : null);
/** F_1 as it's written on the board. */
export const shown = (name: string) => name.trim().replace(/\\?(alpha|beta|gamma|theta|phi)(?![a-z])/g, (_, g: string) => GREEK[g]).replace(/_\{?(\d+)\}?/g, (_, d: string) => [...d].map((c) => SUB[Number(c)]).join("")).replace(/_\{?(\w+)\}?/g, "$1");
/** Two digits after the point, and more for a small number. */
export const short = (n: number) => String(Number(n.toFixed(Math.abs(n) < 0.1 && n ? Math.min(20, 2 - Math.floor(Math.log10(Math.abs(n)))) : 2)));

/** "10 N" */
export function quantity(size: string): Quantity | null {
  // 1,000 is a thousand
  const m = /^\s*(\d+(?:[.,]\d+)?|[.,]\d+)\s*([a-zA-Zμ°/·^²\d]*)\s*$/.exec(size.replace(/^\s*[1-9]\d{0,2}(?:,\d{3})+(?![\d,])/, (n) => n.replaceAll(",", "")));
  return m && Number(m[1].replace(",", ".")) > 0 ? { value: Number(m[1].replace(",", ".")), unit: m[2] } : null;
}
const withUnit = ({ value, unit }: Quantity) => `${short(value)}${unit && ` ${unit}`}`;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const way = (degrees: number): Point => ({ x: Math.cos(rad(degrees)), y: -Math.sin(rad(degrees)) });
const go = (p: Point, u: Point, by: number): Point => ({ x: p.x + u.x * by, y: p.y + u.y * by });

/** An arrow against the axes that are turned by `tilt`: on which side of each of them it is, and the sharp angle that it has with the axis `from`. */
export function against(tail: Point, tip: Point, tilt: number, from: "x" | "y") {
  const at = (Math.atan2(tail.y - tip.y, tip.x - tail.x) * 180) / Math.PI - tilt;
  const [x, y] = [Math.cos(rad(at)), Math.sin(rad(at))];
  const angle = (Math.atan2(Math.abs(from === "x" ? y : x), Math.abs(from === "x" ? x : y)) * 180) / Math.PI;
  return { x: x < 0 ? -1 : 1, y: y < 0 ? -1 : 1, angle, length: Math.hypot(tip.x - tail.x, tip.y - tail.y) };
}

export interface Read { tilt: number; /** The angle as a number, when it's known. */ angle: number | null; letter: string; size: Quantity | null }
/** Throws a message for the teacher. An arrow that is drawn on an axis has a known angle. */
export function readSpec(spec: VectorSpec, tail: Point, tip: Point): Read {
  const tilt = spec.tilt.trim() ? number(spec.tilt) : 0;
  if (tilt === null || Math.abs(tilt) >= 90) throw new Error("הטיית הצירים היא מספר מעלות, למשל 30. מינוס הוא מדרון שיורד ימינה.");
  if (!spec.name.trim()) throw new Error("צריך שם לחץ, למשל F.");
  const size = spec.size.trim() ? quantity(spec.size) : null;
  if (spec.size.trim() && !size) throw new Error("הגודל הוא מספר חיובי, ואחריו אפשר יחידה: 10 או 10 N.");
  const drawn = against(tail, tip, tilt, spec.from).angle;
  const typed = number(spec.angle);
  if (typed !== null && (typed < 0 || typed > 90)) throw new Error("כותבים את הזווית החדה עם הציר, בין 0 ל-90.");
  const angle = typed ?? (spec.angle.trim() ? null : drawn < 1 ? 0 : drawn > 89 ? 90 : null);
  return { tilt, angle, letter: angle === null ? shown(spec.angle) || "α" : `${short(angle)}°`, size };
}

export interface Parts {
  /** Where the arrow ends, after a typed angle turned it. */
  tip: Point;
  arrows: [Point, Point][];
  /** From the end of the arrow to the ends of its components. */
  guides: [Point, Point][];
  arc: Point[] | null;
  texts: (Pick<LabelSpot, "from" | "way" | "off"> & { text: string })[];
}

/** Everything that is drawn for an arrow. `bare`: its name, size and angle, without components. */
export function partsOf(spec: VectorSpec, tail: Point, end: Point, bare = false): Parts {
  const { tilt, angle, letter, size } = readSpec(spec, tail, end);
  const seen = against(tail, end, tilt, spec.from);
  const sharp = angle ?? seen.angle;
  const [u, v] = [way(tilt), way(tilt + 90)].map((d, i) => { const s = i ? seen.y : seen.x; return { x: d.x * s, y: d.y * s }; });
  const [main, other] = spec.from === "x" ? [u, v] : [v, u];
  const [along, across] = [seen.length * Math.cos(rad(sharp)), seen.length * Math.sin(rad(sharp))];
  const [a, b] = [go(tail, main, along), go(tail, other, across)];
  const tip = go(a, other, across);
  const name = shown(spec.name);
  const f = { x: (tip.x - tail.x) / seen.length, y: (tip.y - tail.y) / seen.length };
  const texts: Parts["texts"] = [{ text: size ? `${name} = ${withUnit(size)}` : name, from: tip, way: f, off: 6 }];
  const flat = sharp < 1e-6 || sharp > 90 - 1e-6;
  if (flat) return { tip, arrows: [], guides: [], arc: null, texts };

  // the angle of a sum is further out than those of its arrows, which begin at the same point
  const r = bare ? Math.min(75, seen.length * 0.55) : Math.min(36, seen.length * 0.3);
  const [start, stop] = [Math.atan2(main.y, main.x), Math.atan2(f.y, f.x)];
  const sweep = Math.atan2(Math.sin(stop - start), Math.cos(stop - start));
  const arc = Array.from({ length: 13 }, (_, i) => start + (sweep * i) / 12).map((t) => ({ x: tail.x + r * Math.cos(t), y: tail.y + r * Math.sin(t) }));
  const half = start + sweep / 2;
  texts.push({ text: letter, from: tail, way: { x: Math.cos(half), y: Math.sin(half) }, off: Math.max(r + 3, Math.min(seen.length * 0.5, 16 / Math.sin(Math.abs(sweep) / 2) - 8)) });
  if (bare) return { tip, arrows: [], guides: [], arc, texts };

  const label = (fn: "cos" | "sin", value: number) => `${name} ${fn} ${letter}${size && angle !== null ? ` = ${withUnit({ ...size, value: size.value * value })}` : ""}`;
  // each one on the side where the arrow isn't
  const side = (to: Point, off: Point, text: string) => texts.push({ text, from: { x: (tail.x + to.x) / 2, y: (tail.y + to.y) / 2 }, way: { x: -off.x, y: -off.y }, off: 6 });
  side(a, other, label("cos", Math.cos(rad(sharp))));
  side(b, main, label("sin", Math.sin(rad(sharp))));
  return { tip, arrows: [[tail, a], [tail, b]], guides: [[tip, a], [tip, b]], arc, texts };
}
