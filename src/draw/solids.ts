import { COLORS, text, type Skeleton } from "../probability/shapes";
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
  /** Drawn over the solid, from the vertex A and the ends of u, v and w. */
  extra?: (o: P, ends: P[]) => Skeleton[];
}

/** Depth goes up and to the right, so the hidden vertex is the back-left one at the bottom. */
const project = (x: number, y: number, z: number): P => [x + 0.5 * y, -z - 0.38 * y];

export function buildSolid({ kind, letters: input, vectors, height, size, extra }: SolidConfig): Skeleton[] {
  const { w, d, h } = { w: size.w * 2.4, d: size.d * 1.8, h: size.h * 2 };
  const names = letters(input, SOLIDS.find((s) => s.kind === kind)!.letters);
  const out: Skeleton[] = [];
  const edges = (ps: P[], solid: string[], hidden: string[], moved: Record<number, P> = {}) => {
    const draw = (list: string[], dashed: boolean) => list.forEach((e) => out.push(seg(ps[parseInt(e[0], 36)], ps[parseInt(e[1], 36)], { dashed, width: dashed ? 1 : 2 })));
    draw(hidden, true);
    draw(solid, false);
    const c = centroid(ps);
    // a label that would sit on an edge is moved by hand
    ps.forEach((p, i) => out.push(moved[i] ? text(p[0] + moved[i][0], p[1] + moved[i][1], names[i], { size: 22 }) : vertexLabel(p, names[i], c)));
  };
  const uvw = (o: P, ends: P[]) => {
    if (extra) out.push(...extra(o, ends));
    if (!vectors) return;
    ends.forEach((e, i) => {
      out.push(arrow(o, e, { color: COLORS.sets[i] }));
      out.push(sideLabel(o, e, `${"uvw"[i]}\u0332`, centroid([o, ...ends]), COLORS.sets[i]));
    });
  };

  if (kind === "box") {
    const ps = [project(0, 0, 0), project(w, 0, 0), project(w, d, 0), project(0, d, 0), project(0, 0, h), project(w, 0, h), project(w, d, h), project(0, d, h)];
    edges(ps, ["01", "12", "04", "15", "26", "45", "56", "67", "74"], ["23", "30", "37"], { 3: [-14, -14], 5: [16, 14] });
    uvw(ps[0], [ps[1], ps[3], ps[4]]);
  } else if (kind === "prism") {
    const ps = [project(0, 0, 0), project(w, 0, 0), project(w * 0.45, d * 1.3, 0), project(0, 0, h), project(w, 0, h), project(w * 0.45, d * 1.3, h)];
    edges(ps, ["01", "03", "14", "34", "45", "53"], ["02", "12", "25"], { 2: [-14, -14] });
    uvw(ps[0], [ps[1], ps[2], ps[3]]);
  } else if (kind === "pyramid") {
    const base = [project(0, 0, 0), project(w, 0, 0), project(w, d, 0), project(0, d, 0)];
    const o = project(w / 2, d / 2, 0);
    const s = project(w / 2, d / 2, h * 1.25);
    edges([...base, s], ["01", "12", "04", "14", "24"], ["23", "30", "34"]);
    if (height) {
      out.push(seg(base[0], base[2], { dashed: true, width: 1 }), seg(base[1], base[3], { dashed: true, width: 1 }), seg(s, o, { dashed: true, width: 2, color: COLORS.sets[1] }));
      out.push(point(o), text(o[0] + 6, o[1] + 18, "O", { size: 20 }));
    }
    uvw(base[0], [base[1], base[3], s]);
  } else if (kind === "tetrahedron") {
    // the front vertex is B; the edge AC runs behind it
    const base: P[] = [[0, 0], [w * 0.42, d * 0.55], [w, -d * 0.08]];
    const o = centroid(base);
    const s = add(o, [0, -h * 1.25]);
    edges([...base, s], ["01", "12", "03", "13", "23"], ["02"]);
    if (height) out.push(seg(s, o, { dashed: true, color: COLORS.sets[1] }), point(o), text(o[0] + 16, o[1], "O", { size: 20 }));
    uvw(base[0], [base[1], base[2], s]);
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

