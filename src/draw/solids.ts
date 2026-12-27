import { COLORS, text, type Skeleton } from "../probability/shapes";
import { drawInside, facesOf, isFlat, NOTHING, refreshed, sizesOf, verticesOf, type Body, type Inside } from "./inside";
import { add, arc, arrow, centroid, letters, point, polyline, seg, sideLabel, vertexLabel, type P } from "./figures";

export type SolidKind = "box" | "prism" | "pyramid" | "tetrahedron" | "cylinder" | "cone" | "sphere";

export const SOLIDS: { kind: SolidKind; title: string; letters: string; tag?: string }[] = [
  { kind: "box", title: "תיבה", letters: "A B C D A' B' C' D'" },
  { kind: "prism", title: "מנסרה משולשת", letters: "A B C A' B' C'" },
  { kind: "pyramid", title: "פירמידה מרובעת", letters: "A B C D S" },
  { kind: "tetrahedron", title: "פירמידה משולשת", letters: "A B C S" },
  { kind: "cylinder", title: "גליל", letters: "O O'", tag: "הרחבה" },
  { kind: "cone", title: "חרוט", letters: "O S", tag: "הרחבה" },
  { kind: "sphere", title: "כדור", letters: "O", tag: "הרחבה" },
];

export interface SolidConfig {
  kind: SolidKind;
  letters: string;
  /** Arrows u, v, w along three edges from one vertex. */
  vectors: boolean;
  /** Height of a pyramid / radius and height of round solids. */
  height: boolean;
  /** Width, depth, height in drawing units (100 = medium). */
  size: { w: number; d: number; h: number };
  /** Lines and angles that were added on the board. Only in a body with flat faces. */
  inside?: Inside;
}

/** Depth goes up and to the right, so the hidden vertex is the back-left one at the bottom. */
const project = (x: number, y: number, z: number): P => [x + 0.5 * y, -z - 0.38 * y];

const EDGES: Partial<Record<SolidKind, { solid: string[]; hidden: string[] }>> = {
  box: { solid: ["01", "12", "04", "15", "26", "45", "56", "67", "74"], hidden: ["23", "30", "37"] },
  prism: { solid: ["01", "03", "14", "34", "45", "53"], hidden: ["02", "12", "25"] },
  pyramid: { solid: ["01", "12", "04", "14", "24"], hidden: ["23", "30", "34"] },
  tetrahedron: { solid: ["01", "12", "03", "13", "23"], hidden: ["02"] },
};
export const lettersOf = ({ kind, letters: typed }: Pick<SolidConfig, "kind" | "letters">) => letters(typed, SOLIDS.find((s) => s.kind === kind)!.letters);
const scaled = ({ size }: SolidConfig) => ({ w: size.w * 2.4, d: size.d * 1.8, h: size.h * 2 });

/** A body with flat faces, in the picture and in space. Sizes that can't be are ignored: `problemOf` says what is wrong with them. */
export function bodyOf(config: SolidConfig): Body {
  const { kind, height } = config;
  const { w, d, h } = scaled(config);
  const names = lettersOf(config);
  const real = (() => { try { return verticesOf(config, sizesOf(config, names)); } catch { return verticesOf(config, null); } })();
  let ps: P[];
  if (kind === "tetrahedron") {
    // the front vertex is B; the edge AC runs behind it
    const base: P[] = [[0, 0], [w * 0.42, d * 0.55], [w, -d * 0.08]];
    // the top is over the foot of the height, where it is in the real base. A foot outside the base would take the top far away, so it stops at the side
    const [, [a], [x, y], [ox, oy]] = real;
    const t = oy / y;
    const s = (ox - t * x) / a;
    const parts = [1 - s - t, s, t].map((k) => Math.max(0, k));
    const all = parts.reduce((m, k) => m + k);
    ps = [...base, add([0, 1].map((i) => base.reduce((m, p, k) => m + (p[i] * parts[k]) / all, 0)) as unknown as P, [0, -h * 1.25])];
  } else if (kind === "prism") ps = [0, h].flatMap((z) => [project(0, 0, z), project(w, 0, z), project(w * 0.45, d * 1.3, z)]);
  else {
    const at = (z: number) => [project(0, 0, z), project(w, 0, z), project(w, d, z), project(0, d, z)];
    ps = [...at(0), ...(kind === "box" ? at(h) : [project(w / 2, d / 2, h * 1.25)])];
  }
  const { solid, hidden } = EDGES[kind]!;
  return { names, ps, real, edges: [...solid, ...hidden], hidden, faces: facesOf(kind), height: height && kind !== "box" && kind !== "prism" };
}
/** What keeps the sizes from being used, or that some are missing. null when the values can be shown. */
export function problemOf(config: SolidConfig): string | null {
  try {
    const typed = sizesOf(config, lettersOf(config));
    if (!typed) return "כותבים את כל המידות, ואז לחיצה על קו או על זווית מגלה כמה היא";
    verticesOf(config, typed);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

export function buildSolid(config: SolidConfig): Skeleton[] {
  const { kind, vectors, height, inside = NOTHING } = config;
  const { w, h } = scaled(config);
  const names = lettersOf(config);
  const out: Skeleton[] = [];
  const edges = (ps: P[], moved: Record<number, P> = {}) => {
    const { solid, hidden } = EDGES[kind]!;
    const draw = (list: string[], dashed: boolean) => list.forEach((e) => out.push(seg(ps[Number(e[0])], ps[Number(e[1])], { dashed, width: dashed ? 1 : 2 })));
    draw(hidden, true);
    draw(solid, false);
    const c = centroid(ps);
    // a label that would sit on an edge is moved by hand
    ps.forEach((p, i) => out.push(moved[i] ? text(p[0] + moved[i][0], p[1] + moved[i][1], names[i], { size: 22 }) : vertexLabel(p, names[i], c)));
  };
  const uvw = (o: P, ends: P[]) => {
    if (!vectors) return;
    ends.forEach((e, i) => {
      out.push(arrow(o, e, { color: COLORS.sets[i] }));
      out.push(sideLabel(o, e, `${"uvw"[i]}\u0332`, centroid([o, ...ends]), COLORS.sets[i]));
    });
  };

  if (isFlat(kind)) {
    const body = bodyOf(config);
    const { ps } = body;
    const last = ps.length - 1;
    edges(ps, kind === "box" ? { 3: [-14, -14], 5: [16, 14] } : kind === "prism" ? { 2: [-14, -14] } : {});
    uvw(ps[0], (kind === "box" ? [1, 3, 4] : kind === "prism" ? [1, 2, 3] : kind === "pyramid" ? [1, 3, last] : [1, 2, last]).map((i) => ps[i]));
    // the height itself is one of the lines inside
    if (body.height && kind === "pyramid") out.push(seg(ps[0], ps[2], { dashed: true, width: 1 }), seg(ps[1], ps[3], { dashed: true, width: 1 }));
    out.push(...drawInside(body, refreshed(body, inside), problemOf(config) === null));
  } else {
    const r = w / 2;
    const ry = r * 0.3;
    const o: P = [0, 0];
    if (kind === "sphere") {
      out.push(arc(o, r, r, 0, 360), arc(o, r, ry, 180, 360), arc(o, r, ry, 0, 180, { dashed: true, width: 1 }));
      out.push(point(o), text(-14, 14, names[0], { size: 22 }));
      if (height) out.push(seg(o, [r, 0], { dashed: true, color: COLORS.sets[1] }), text(r / 2, -14, "R", { size: 20, color: COLORS.sets[1] }));
      return out;
    }
    const top: P = [0, -h * 1.2];
    out.push(arc(o, r, ry, 180, 360), arc(o, r, ry, 0, 180, { dashed: true, width: 1 }), point(o));
    if (kind === "cylinder") {
      out.push(arc(top, r, ry, 0, 360), seg([-r, 0], [-r, top[1]]), seg([r, 0], [r, top[1]]), point(top));
      out.push(text(-14, 14, names[0], { size: 22 }), text(-18, top[1], names[1], { size: 22 }));
    } else {
      out.push(polyline([[-r, 0], top, [r, 0]]));
      out.push(text(-14, 14, names[0], { size: 22 }), text(0, top[1] - 18, names[1], { size: 22 }));
    }
    if (height) {
      out.push(seg(o, top, { dashed: true, color: COLORS.sets[1] }), seg(o, [r, 0], { dashed: true, color: COLORS.sets[1] }));
      out.push(text(12, top[1] / 2, "h", { size: 20, color: COLORS.sets[1] }), text(r / 2, 14, "r", { size: 20, color: COLORS.sets[1] }));
    }
  }
  return out;
}

