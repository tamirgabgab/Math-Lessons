import { ltr } from "../svg";
import { cross, dot, minus, norm, plus, times, type V3 } from "../../spatial/common";
import { FRONT, type Cam, type Mesh } from "./view";

/** The bodies of the Bagrut, with the triangles and the heights that the questions ask about. */
export type Kind = "box" | "prism" | "pyramid4" | "pyramid3" | "cone" | "cylinder";
export const KINDS: readonly (readonly [Kind, string])[] = [
  ["box", "תיבה"], ["prism", "מנסרה משולשת"], ["pyramid4", "פירמידה מרובעת"], ["pyramid3", "פירמידה משולשת"], ["cone", "חרוט"], ["cylinder", "גליל"],
];
export type Sizes = { a: number; b: number; deg: number; h: number };
/** Where a body is looked at from at first. A triangular base is turned, so that BC isn't seen from its end. */
export const frontOf = (kind: string): Cam => (kind === "prism" || kind === "pyramid3" || kind === "tetra" ? { az: -36, el: 22 } : FRONT);
/** The names of the sizes that each body has. */
export const SIZES: Record<Kind, Partial<Record<keyof Sizes, string>>> = {
  box: { a: "AB", b: "BC", h: "הגובה AA'" },
  prism: { a: "AB", b: "AC", deg: "הזווית A", h: "הגובה AA'" },
  pyramid4: { a: "AB", b: "BC", h: "הגובה SO" },
  pyramid3: { a: "צלע הבסיס", h: "הגובה SO" },
  cone: { a: "הרדיוס", h: "הגובה SO" },
  cylinder: { a: "הרדיוס", h: "הגובה OO'" },
};

/** An angle between a line or a plane and a plane. The right angle of its triangle is at `foot`. */
export interface Corner { id: string; title: string; at: string; to: string; foot: string; right: (readonly [string, string, string])[]; plane?: string[]; more?: (readonly [string, string])[] }
/** A perpendicular from a point to a plane. `line` is the other end of a line whose projection is asked. */
export interface Drop { id: string; title: string; from: string; foot: string; line?: string; right: (readonly [string, string, string])[]; plane?: string[]; more?: (readonly [string, string])[] }
export interface Body {
  kind: Kind;
  mesh: Mesh;
  /** The vertices that are named, and other points by name. */
  names: string[];
  points: Record<string, V3>;
  corners: Corner[];
  drops: Drop[];
  volume: number;
  base: number;
  lateral: number;
  surface: number;
}
const ROUND = 72;
const mid = (p: V3, q: V3): V3 => times(0.5, plus(p, q));
/** The nearest point to p on the line ab. */
export const onLine = (p: V3, a: V3, b: V3): V3 => { const u = minus(b, a); return plus(a, u, dot(minus(p, a), u) / dot(u, u)); };
const foot = (p: V3, a: V3, b: V3, c: V3): V3 => { const n = cross(minus(b, a), minus(c, a)); return plus(p, n, -dot(minus(p, a), n) / dot(n, n)); };
export const areaOf = (ps: readonly V3[]) => { let n: V3 = [0, 0, 0]; ps.forEach((p, i) => { n = plus(n, cross(p, ps[(i + 1) % ps.length])); }); return norm(n) / 2; };

export function bodyFor(kind: Kind, { a, b, deg, h }: Sizes): Body {
  const box = kind === "box";
  if (box || kind === "prism") {
    const t = (deg * Math.PI) / 180;
    const low: Record<string, V3> = box ? { A: [0, 0, 0], B: [a, 0, 0], C: [a, b, 0], D: [0, b, 0] } : { A: [0, 0, 0], B: [a, 0, 0], C: [b * Math.cos(t), b * Math.sin(t), 0] };
    const own = Object.keys(low);
    const v = { ...low, ...Object.fromEntries(own.map((n) => [`${n}'`, plus(low[n], [0, 0, h])])) } as Record<string, V3>;
    const faces = [own, own.map((n) => `${n}'`), ...own.map((n, i) => { const m = own[(i + 1) % own.length]; return [n, m, `${m}'`, `${n}'`]; })];
    const base = areaOf(own.map((n) => low[n]));
    const lateral = own.reduce((s, n, i) => s + norm(minus(low[own[(i + 1) % own.length]], low[n])) * h, 0);
    const common = { kind, mesh: { v, faces }, names: Object.keys(v), base, lateral, volume: base * h, surface: 2 * base + lateral };
    if (box) {
      const F = onLine(v.C, v.B, v.D);
      const K = onLine(v.C, F, v["C'"]);
      return {
        ...common, points: { F, K },
        corners: [
          { id: "base", title: `${ltr("AC'")} והבסיס`, at: "A", to: "C'", foot: "C", right: [["C", "A", "C'"]] },
          { id: "side", title: `${ltr("AC'")} והפאה ${ltr("ABB'A'")}`, at: "A", to: "C'", foot: "B'", right: [["B'", "A", "C'"]] },
          { id: "plane", title: `המישור ${ltr("C'")}BD והבסיס`, at: "F", to: "C'", foot: "C", right: [["C", "F", "C'"], ["F", "D", "C"]], plane: ["C'", "B", "D"] },
        ],
        drops: [
          { id: "base", title: `מ-${ltr("C'")} לבסיס, וההיטל של ${ltr("AC'")}`, from: "C'", foot: "C", line: "A", right: [["C", "A", "C'"], ["C", "B", "C'"]] },
          { id: "side", title: `מ-${ltr("C'")} לפאה ${ltr("ABB'A'")}, וההיטל של ${ltr("AC'")}`, from: "C'", foot: "B'", line: "A", right: [["B'", "A", "C'"], ["B'", "A'", "C'"]] },
          { id: "plane", title: `מ-C למישור ${ltr("C'")}BD`, from: "C", foot: "K", right: [["K", "C'", "C"]], plane: ["C'", "B", "D"], more: [["F", "C'"], ["C", "F"]] },
        ],
      };
    }
    const F = onLine(v.A, v.B, v.C);
    const G = onLine(v["C'"], v["A'"], v["B'"]);
    const K = onLine(v.A, F, v["A'"]);
    return {
      ...common, points: { F, G, K },
      corners: [
        { id: "base", title: `${ltr("BC'")} והבסיס`, at: "B", to: "C'", foot: "C", right: [["C", "B", "C'"]] },
        { id: "side", title: `${ltr("BC'")} והפאה ${ltr("ABB'A'")}`, at: "B", to: "C'", foot: "G", right: [["G", "B", "C'"]], more: [["G", "A'"]] },
        { id: "plane", title: `המישור ${ltr("A'")}BC והבסיס`, at: "F", to: "A'", foot: "A", right: [["A", "F", "A'"], ["F", "C", "A"]], plane: ["A'", "B", "C"] },
      ],
      drops: [
        { id: "base", title: `מ-${ltr("C'")} לבסיס, וההיטל של ${ltr("BC'")}`, from: "C'", foot: "C", line: "B", right: [["C", "B", "C'"], ["C", "A", "C'"]] },
        { id: "side", title: `מ-${ltr("C'")} לפאה ${ltr("ABB'A'")}, וההיטל של ${ltr("BC'")}`, from: "C'", foot: "G", line: "B", right: [["G", "B", "C'"]], more: [["G", "A'"]] },
        { id: "plane", title: `מ-A למישור ${ltr("A'")}BC`, from: "A", foot: "K", right: [["K", "A'", "A"]], plane: ["A'", "B", "C"], more: [["F", "A'"], ["A", "F"]] },
      ],
    };
  }
  if (kind === "pyramid4" || kind === "pyramid3") {
    const four = kind === "pyramid4";
    const tall = (a * Math.sqrt(3)) / 2;
    const low: Record<string, V3> = four ? { A: [-a / 2, -b / 2, 0], B: [a / 2, -b / 2, 0], C: [a / 2, b / 2, 0], D: [-a / 2, b / 2, 0] } : { A: [-a / 2, -tall / 3, 0], B: [a / 2, -tall / 3, 0], C: [0, (2 * tall) / 3, 0] };
    const own = Object.keys(low);
    const S: V3 = [0, 0, h];
    const O: V3 = [0, 0, 0];
    const v = { ...low, S };
    const sides = own.map((n, i) => [n, own[(i + 1) % own.length], "S"]);
    const base = areaOf(own.map((n) => low[n]));
    const lateral = sides.reduce((s, f) => s + areaOf(f.map((n) => v[n as "S"])), 0);
    const M = mid(low.B, low.C);
    const points: Record<string, V3> = { O, M, K: foot(O, low.B, low.C, S), ...(four ? { N: mid(low.C, low.D) } : {}) };
    return {
      kind, mesh: { v, faces: [own, ...sides] }, names: Object.keys(v), points, base, lateral, volume: (base * h) / 3, surface: base + lateral,
      corners: [
        { id: "base", title: "המקצוע SB והבסיס", at: "B", to: "S", foot: "O", right: [["O", "B", "S"]] },
        { id: "plane", title: "הפאה SBC והבסיס", at: "M", to: "S", foot: "O", right: [["O", "M", "S"], ["M", "B", "O"], ["M", "B", "S"]] },
        ...(four ? [{ id: "side", title: "הפאה SCD והבסיס", at: "N", to: "S", foot: "O", right: [["O", "N", "S"], ["N", "C", "O"], ["N", "C", "S"]] as (readonly [string, string, string])[] }] : []),
      ],
      drops: [
        { id: "base", title: "מ-S לבסיס, וההיטל של SB", from: "S", foot: "O", line: "B", right: [["O", "B", "S"], ["O", "C", "S"]] },
        { id: "side", title: "הגובה של הפאה SBC", from: "S", foot: "M", right: [["M", "B", "S"]], plane: ["S", "B", "C"] },
        { id: "plane", title: "מ-O לפאה SBC", from: "O", foot: "K", right: [["K", "S", "O"]], plane: ["S", "B", "C"], more: [["S", "M"], ["O", "M"]] },
      ],
    };
  }
  const cone = kind === "cone";
  const ring = (z: number, mark: string) => Object.fromEntries(Array.from({ length: ROUND }, (_, i) => [`${mark}${i}`, [a * Math.cos((2 * Math.PI * i) / ROUND), a * Math.sin((2 * Math.PI * i) / ROUND), z] as V3]));
  const low = ring(0, "p");
  const own = Object.keys(low);
  const [O, A, B]: V3[] = [[0, 0, 0], [a, 0, 0], [-a, 0, 0]];
  const base = Math.PI * a * a;
  if (cone) {
    const S: V3 = [0, 0, h];
    const slant = Math.hypot(a, h);
    return {
      kind, mesh: { v: { ...low, S }, faces: [own, ...own.map((n, i) => [n, own[(i + 1) % ROUND], "S"])], rings: [own] }, names: ["S"], points: { O, A, K: onLine(O, S, A) },
      base, lateral: Math.PI * a * slant, volume: (base * h) / 3, surface: base + Math.PI * a * slant,
      corners: [{ id: "base", title: "הקו היוצר SA והבסיס", at: "A", to: "S", foot: "O", right: [["O", "A", "S"]] }],
      drops: [
        { id: "base", title: "מ-S לבסיס, וההיטל של SA", from: "S", foot: "O", line: "A", right: [["O", "A", "S"]] },
        { id: "plane", title: "מ-O לקו היוצר SA", from: "O", foot: "K", right: [["K", "S", "O"]], more: [["S", "A"], ["O", "A"]] },
      ],
    };
  }
  const high = ring(h, "q");
  const top = Object.keys(high);
  return {
    kind, mesh: { v: { ...low, ...high }, faces: [own, top, ...own.map((n, i) => [n, own[(i + 1) % ROUND], top[(i + 1) % ROUND], top[i]])], rings: [own, top] }, names: [],
    points: { O, "O'": [0, 0, h], A, B, "A'": [a, 0, h], "B'": [-a, 0, h] },
    base, lateral: 2 * Math.PI * a * h, volume: base * h, surface: 2 * base + 2 * Math.PI * a * h,
    corners: [{ id: "base", title: `האלכסון ${ltr("BA'")} של החתך הצירי והבסיס`, at: "B", to: "A'", foot: "A", right: [["A", "B", "A'"]] }],
    drops: [{ id: "base", title: `מ-${ltr("A'")} לבסיס, וההיטל של ${ltr("BA'")}`, from: "A'", foot: "A", line: "B", right: [["A", "B", "A'"]] }],
  };
}

// ---------- the net ----------

export interface Sheet { ps: V3[]; base: boolean; names?: string[]; /** Only the outline of a round sheet is drawn. */ outline?: V3[] }
const spin = (p: V3, at: V3, u: V3, t: number): V3 => {
  const d = minus(p, at);
  return plus(at, plus(plus(times(Math.cos(t), d), cross(u, d), Math.sin(t)), u, dot(u, d) * (1 - Math.cos(t))));
};

/** The faces of the body, opened by a part t of the way to one plane. t = 1 is the net. */
export function netOf(body: Body, size: Sizes, t: number): Sheet[] {
  const { kind, mesh } = body;
  if (kind === "cone" || kind === "cylinder") return roundNet(kind, size.a, size.h, t);
  const own = mesh.faces[0];
  const tree: { face: string[]; hinge: [string, string]; on: number }[] = [];
  const upper = mesh.faces.length > own.length + 1 ? 1 : 0;
  own.forEach((n, i) => tree.push({ face: mesh.faces[1 + upper + i], hinge: [n, own[(i + 1) % own.length]], on: -1 }));
  // the upper base stays on the side that stands on BC
  if (upper) tree.push({ face: mesh.faces[1], hinge: ["B'", "C'"], on: 1 });
  const inward = (face: readonly string[], [p, q]: readonly [string, string]) => {
    const c = times(1 / face.length, face.map((n) => mesh.v[n]).reduce((x, y) => plus(x, y)));
    const d = minus(c, onLine(c, mesh.v[p], mesh.v[q]));
    return times(1 / norm(d), d);
  };
  const moves: ((p: V3) => V3)[] = tree.map(() => (p) => p);
  tree.forEach(({ face, hinge, on }, i) => {
    const parent = on < 0 ? own : tree[on].face;
    const [p, q] = hinge;
    const w = minus(mesh.v[q], mesh.v[p]);
    const u = times(1 / norm(w), w);
    const [c, g] = [inward(face, hinge), times(-1, inward(parent, hinge))];
    const angle = Math.atan2(dot(u, cross(c, g)), dot(c, g));
    const before = on < 0 ? (x: V3) => x : moves[on];
    moves[i] = (x) => before(spin(x, mesh.v[p], u, angle * t));
  });
  return [{ ps: own.map((n) => mesh.v[n]), base: true, names: own }, ...tree.map(({ face }, i) => ({ ps: face.map((n) => moves[i](mesh.v[n])), base: upper === 1 && i === tree.length - 1, names: face }))];
}

/** A cone or a cylinder. The curved side opens along one line and stays in touch with the base at the point (r, 0, 0). */
function roundNet(kind: "cone" | "cylinder", r: number, h: number, t: number): Sheet[] {
  const N = 64;
  const disc = (at: V3, u: V3, w: V3): V3[] => Array.from({ length: N }, (_, i) => plus(plus(at, u, r * Math.cos((2 * Math.PI * i) / N)), w, r * Math.sin((2 * Math.PI * i) / N)));
  const y: V3 = [0, 1, 0];
  const cone = kind === "cone";
  const slant = cone ? Math.hypot(r, h) : h;
  const lean = cone ? Math.acos(r / slant) : Math.PI / 2;
  // the angle between the base and the line that stays in touch with it
  const psi = lean + t * (Math.PI - lean);
  const dir: V3 = [-Math.cos(psi), 0, Math.sin(psi)];
  const n: V3 = [-Math.sin(psi), 0, -Math.cos(psi)];
  const A: V3 = [r, 0, 0];
  const base: Sheet = { ps: disc([0, 0, 0], [1, 0, 0], y), base: true };
  if (cone) {
    const S = plus(A, dir, slant);
    // the half angle at the top grows up to 90°, and the length around stays the same
    const half0 = Math.asin(r / slant);
    const half = half0 + t * (Math.PI / 2 - half0);
    const axis = plus(times(-Math.cos(half), dir), n, Math.sin(half));
    const q = plus(times(-Math.sin(half), dir), n, -Math.cos(half));
    const at = (u: number) => { const f = (2 * Math.PI * r * u) / (slant * Math.sin(half)); return plus(plus(S, axis, slant * Math.cos(half)), plus(times(Math.cos(f), q), y, Math.sin(f)), slant * Math.sin(half)); };
    const rim = Array.from({ length: N + 1 }, (_, i) => at(i / N - 0.5));
    return [base, ...rim.slice(1).map((p, i) => ({ ps: [S, rim[i], p], base: false, outline: [] })), { ps: [], base: false, outline: [S, ...rim, S] }];
  }
  const bend = (1 - t) / r;
  const at = (s: number, z: number): V3 => plus(plus(plus(A, dir, z), y, bend < 1e-9 ? s : Math.sin(bend * s) / bend), n, bend < 1e-9 ? 0 : (1 - Math.cos(bend * s)) / bend);
  const s = (i: number) => (i / N - 0.5) * 2 * Math.PI * r;
  const w = (t * Math.PI) / 2;
  const across = plus(times(Math.cos(w), n), dir, Math.sin(w));
  const strips = Array.from({ length: N }, (_, i) => [at(s(i), 0), at(s(i + 1), 0), at(s(i + 1), h), at(s(i), h)] as V3[]);
  const [low, high] = [0, h].map((z) => Array.from({ length: N + 1 }, (_, i) => at(s(i), z)));
  return [base, ...strips.map((ps) => ({ ps, base: false, outline: [] })), { ps: disc(plus(plus(A, dir, h), across, r), across, y), base: true }, { ps: [], base: false, outline: [...low, ...[...high].reverse(), low[0]] }];
}
