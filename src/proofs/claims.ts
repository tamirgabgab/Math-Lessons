/**
 * One line of a proof. A claim is built from the names in it, so its text, what it marks in the drawing and the
 * check with numbers always say the same thing.
 */
export type Pt = readonly [number, number];
export type Points = Record<string, Pt>;
/** What is marked: a side "AB", an angle "ABC" (B is the vertex), a right angle, a triangle. Equal parts share a group. */
export interface Mark { kind: "side" | "angle" | "right" | "shape"; name: string; group: number }
export interface Claim { text: string; marks: Mark[]; holds: (p: Points) => boolean }

const EPS = 1e-7;
const near = (a: number, b: number) => Math.abs(a - b) < EPS * (1 + Math.abs(a) + Math.abs(b));
export const minus = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
export const size = (a: Pt) => Math.hypot(a[0], a[1]);
/** The letters of a name: "AB", "ABC", and also O₁. */
export const lettersOf = (name: string) => name.match(/\p{L}[₀-₉]*/gu) ?? [];
const ends = (p: Points, name: string) => lettersOf(name).map((l) => p[l]);
export const length = (p: Points, name: string) => { const [a, b] = ends(p, name); return size(minus(b, a)); };
/** The angle in degrees, between 0 and 180. */
export function angle(p: Points, name: string): number {
  const [a, v, b] = ends(p, name);
  const [u, w] = [minus(a, v), minus(b, v)];
  return (Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1]) / size(u) / size(w)))) * 180) / Math.PI;
}
const sides = (list: readonly string[]): Mark[] => list.map((name, i) => ({ kind: "side", name, group: i }));
const pairs = (name: string) => { const [a, b, c] = lettersOf(name); return [a + b, b + c, a + c]; };

/** AB = CD */
export const eq = (...list: string[]): Claim => ({ text: list.join(" = "), marks: list.map((name) => ({ kind: "side", name, group: 0 })), holds: (p) => list.every((n) => near(length(p, n), length(p, list[0]))) });
/** A side that belongs to both triangles: AD = AD */
export const common = (name: string): Claim => ({ text: `${name} = ${name}`, marks: [{ kind: "side", name, group: 0 }], holds: () => true });
/** ∠ABC = ∠DEF */
export const ang = (...list: string[]): Claim => ({ text: list.map((n) => `∠${n}`).join(" = "), marks: list.map((name) => ({ kind: "angle", name, group: 0 })), holds: (p) => list.every((n) => near(angle(p, n), angle(p, list[0]))) });
export const commonAngle = (name: string, same: string): Claim => ({ ...ang(name, same), marks: [{ kind: "angle", name, group: 0 }] });
/** ∠ABC = 90° */
export const right = (...list: string[]): Claim => ({ text: `${list.map((n) => `∠${n}`).join(" = ")} = 90°`, marks: list.map((name) => ({ kind: "right", name, group: 0 })), holds: (p) => list.every((n) => near(angle(p, n), 90)) });
/** ∠A + ∠B = 180° */
export const angleSum = (list: string[], total: number): Claim => ({ text: `${list.map((n) => `∠${n}`).join(" + ")} = ${total}°`, marks: list.map((name, group) => ({ kind: "angle", name, group })), holds: (p) => near(list.reduce((s, n) => s + angle(p, n), 0), total) });
/** ∠A = ∠B + ∠C, or ∠A = 90° − ∠B */
export const angleIs = (name: string, parts: string[]): Claim => ({ text: `∠${name} = ${parts.map((n) => `∠${n}`).join(" + ")}`, marks: [{ kind: "angle", name, group: 0 }, ...parts.map((n): Mark => ({ kind: "angle", name: n, group: 1 }))], holds: (p) => near(angle(p, name), parts.reduce((s, n) => s + angle(p, n), 0)) });
export const angleLess = (name: string, from: number, less: string): Claim => ({ text: `∠${name} = ${from}° − ∠${less}`, marks: [{ kind: "angle", name, group: 0 }, { kind: "angle", name: less, group: 1 }], holds: (p) => near(angle(p, name), from - angle(p, less)) });
/** ∠A = 2∠B */
export const twice = (big: string, half: string): Claim => ({ text: `∠${big} = 2∠${half}`, marks: [{ kind: "angle", name: big, group: 0 }, { kind: "angle", name: half, group: 1 }], holds: (p) => near(angle(p, big), 2 * angle(p, half)) });
export const cong = (a: string, b: string): Claim => ({ text: `△${a} ≅ △${b}`, marks: [{ kind: "shape", name: a, group: 0 }, { kind: "shape", name: b, group: 1 }], holds: (p) => pairs(a).every((s, i) => near(length(p, s), length(p, pairs(b)[i]))) });
export const sim = (a: string, b: string): Claim => ({
  text: `△${a} ∼ △${b}`, marks: [{ kind: "shape", name: a, group: 0 }, { kind: "shape", name: b, group: 1 }],
  holds: (p) => { const k = pairs(a).map((s, i) => length(p, s) / length(p, pairs(b)[i])); return k.every((x) => near(x, k[0])); },
});
/** AB ∥ CD */
export const par = (a: string, b: string): Claim => ({
  text: `${a} ∥ ${b}`, marks: sides([a, b]).map((m) => ({ ...m, group: 0 })),
  holds: (p) => { const [[u, v], [w, z]] = [ends(p, a), ends(p, b)]; const [d, e] = [minus(v, u), minus(z, w)]; return Math.abs(d[0] * e[1] - d[1] * e[0]) < EPS * size(d) * size(e); },
});
/** AB ⊥ CD */
export const perp = (a: string, b: string, corner?: string): Claim => ({
  text: `${a} ⊥ ${b}`, marks: corner ? [{ kind: "right", name: corner, group: 0 }] : sides([a, b]).map((m) => ({ ...m, group: 0 })),
  holds: (p) => { const [[u, v], [w, z]] = [ends(p, a), ends(p, b)]; const [d, e] = [minus(v, u), minus(z, w)]; return Math.abs(d[0] * e[0] + d[1] * e[1]) < EPS * size(d) * size(e); },
});
/** AB/CD = EF/GH */
export const ratio = (...list: string[]): Claim => ({
  text: list.join(" = "), marks: list.flatMap((r, i) => r.split("/").map((name): Mark => ({ kind: "side", name, group: i % 3 }))).filter((m) => /^\p{L}/u.test(m.name)),
  holds: (p) => { const v = list.map((r) => { const [a, b] = r.split("/").map((n) => (/^\d/.test(n) ? Number(n) : length(p, n))); return a / b; }); return v.every((x) => near(x, v[0])); },
});
const productOf = (p: Points, s: string) => s.split("·").reduce((k, n) => k * (n.endsWith("²") ? length(p, n.slice(0, -1)) ** 2 : length(p, n)), 1);
/** AB·CD = EF·GH, CD² = AD·DB */
export const prod = (...list: string[]): Claim => ({
  text: list.join(" = "), marks: list.flatMap((r, i) => r.split("·").map((n): Mark => ({ kind: "side", name: n.replace("²", ""), group: i }))),
  holds: (p) => list.every((s) => near(productOf(p, s), productOf(p, list[0]))),
});
/** AB = ½CD */
export const half = (a: string, b: string): Claim => ({ text: `${a} = ½${b}`, marks: sides([a, b]), holds: (p) => near(2 * length(p, a), length(p, b)) });
/** AB = CD + EF */
export const plus = (a: string, ...parts: string[]): Claim => ({ text: `${a} = ${parts.join(" + ")}`, marks: sides([a, ...parts]), holds: (p) => near(length(p, a), parts.reduce((s, n) => s + length(p, n), 0)) });
/** Words, with the parts that they are about: "ACBD הוא מלבן". */
export const say = (text: string, marks: Mark[] = [], holds: (p: Points) => boolean = () => true): Claim => ({ text, marks, holds });
export const shape = (name: string, group = 0): Mark => ({ kind: "shape", name, group });
export const both = (a: Claim, b: Claim, text = `${a.text}, ${b.text}`): Claim => ({ text, marks: [...a.marks, ...b.marks.map((m) => ({ ...m, group: m.group + (a.text === b.text ? 0 : 1) }))], holds: (p) => a.holds(p) && b.holds(p) });
