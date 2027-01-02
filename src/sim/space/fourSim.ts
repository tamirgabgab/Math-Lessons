import { tidy } from "../../linalg/answers";
import { Q, sub, toNumber, type Rat } from "../../linalg/field";
import { dot, isZeroRow, kernelOf, matrixTex, multiply, rref, solve, transpose, type Matrix } from "../../linalg/matrix";
import { cross, plus, times, type V3 } from "../../spatial/common";
import { pickExample, type Example } from "../examples";
import { cached } from "../surfaces";
import { circle, dot as point, formula, INK, line, ltr, poly, raised, text, type P } from "../svg";
import type { Fact, Sim } from "../types";
import { plain, readRows, real } from "./gramSim";
import { arrow, axes, bestLook, fill, looks, moveTip, nameAt, rightMark, roomFor, tipHandles, turned, unit, viewOf, type Cam, type View } from "./view";

/** The four spaces of a matrix. x splits into the rows and the kernel, and A takes only the first part on. b is dragged too: is it in the image? */
type State = { A: string; x: string; b: string; t: number; size: number; out: number; az: number; el: number };
type Row = Rat[];

const O: V3 = [0, 0, 0];
const less = (a: readonly Rat[], b: readonly Rat[]): Row => a.map((c, i) => sub(Q, c, b[i]));
const apply = (A: Matrix<Rat>, x: readonly Rat[]): Row => A.map((r) => dot(Q, r, x));
const isZero = (v: readonly Rat[]) => isZeroRow(Q, v);
/** The part of x in the span of the rows of A: Aᵀy, where AAᵀy = Ax. There is always such a y. */
const rowPart = (A: Matrix<Rat>, x: readonly Rat[]): Row => apply(transpose(A), solve(Q, multiply(Q, A, transpose(A)), apply(A, x)).point!);

interface Spaces { A: Row[]; m: number; n: number; row: Row[]; kernel: Row[]; image: Row[]; left: Row[] }
const kept = cached<Spaces>();
/** The bases of the four spaces. The image has a basis of columns of A, as it's written by hand. */
export const spacesOf = (typed: string): Spaces => kept(typed, () => {
  const A = readRows(typed, "כותבים את שורות המטריצה, עם ; ביניהן");
  const [m, n] = [A.length, A[0].length];
  if (m > 3 || n > 3) throw new Error("בציור יש מקום למטריצה עד 3×3");
  const { R, pivots } = rref(Q, A);
  const nice = (vs: Row[]) => vs.map((v) => tidy(Q, v) as Row);
  return { A, m, n, row: nice(R.slice(0, pivots.length)), kernel: nice(kernelOf(Q, A)), image: pivots.map((c) => A.map((r) => r[c])), left: nice(kernelOf(Q, transpose(A))) };
});
const vector = (typed: string, dim: number, name: string): Row => {
  const v = readRows(typed, `הווקטור ${name}`);
  if (v.length !== 1 || v[0].length !== dim) throw new Error(`ב-${name} צריך ${dim === 1 ? "רכיב אחד" : `${dim} רכיבים`}, עם פסיקים ביניהם`);
  return v[0];
};
/** Everything that is asked about x and b, with exact fractions. */
export function workOf(s: Pick<State, "A" | "x" | "b">) {
  const all = spacesOf(s.A);
  const [x, b] = [vector(s.x, all.n, "x"), vector(s.b, all.m, "b")];
  const inRow = rowPart(all.A, x);
  const p = rowPart(transpose(all.A), b);
  return { ...all, x, b, inRow, inKernel: less(x, inRow), Ax: apply(all.A, x), p, rest: less(b, p), best: rowPart(all.A, solve(Q, all.A, p).point!) };
}

const room = (...vs: Row[]) => roomFor(vs.flat().map(toNumber));
/** The look for a matrix: no plane from its side and no line from its end. */
function lookOf(w: Spaces): Cam {
  const inSpace = [w.row, w.kernel, w.image, w.left].filter((basis) => basis[0]?.length === 3).map((basis) => basis.map(real));
  return bestLook(inSpace.filter((basis) => basis.length === 2).map(([p, q]) => cross(p, q)), inSpace.filter((basis) => basis.length === 1).flat());
}
/** The scale of both sides, after something was typed. */
function fitted(s: State): State {
  try { const w = workOf(s); return { ...s, t: 1, size: room(w.x), out: room(w.b, w.Ax) }; } catch { return s; }
}
const write = (c: Rat) => (c.d === 1n ? String(c.n) : `${c.n}/${c.d}`);
/** The state for a matrix: an x that has both parts, and a b that isn't in the image, when there are such. Throws when there is no room for it. */
export function stateOf(A: string): State {
  const all = spacesOf(A);
  const tries = [[1, 2, 2], [2, 1, 0], [0, 2, 1], [2, 0, 1], [1, 1, -1]];
  const pick = (M: Matrix<Rat>, dim: number) => {
    const list = tries.map((v) => v.slice(0, dim).map((c) => Q.int(BigInt(c))));
    return list.find((v) => { const p = rowPart(M, v); return !isZero(p) && !isZero(less(v, p)); }) ?? list[0];
  };
  const x = pick(all.A, all.n);
  // b is as long as the picture of Ax leaves room for
  const k = Q.int(BigInt(Math.floor(room(apply(all.A, x)) / 3)));
  const typed = (v: Row) => v.map(write).join(", ");
  return fitted({ A, x: typed(x), b: typed(pick(transpose(all.A), all.m).map((c) => Q.mul(k, c))), t: 1, size: 3, out: 3, ...lookOf(all) });
}
/** Another matrix in the field: x and b stay while they fit its size. */
function retyped(s: State, A: string): State {
  const next = { ...s, A };
  try { workOf(next); return fitted(next); } catch { /* another size, or not a matrix yet */ }
  try { return stateOf(A); } catch { return next; }
}
/** A matrix from the tool of linear maps, as it's typed here. */
export const typedMatrix = (A: Matrix<Rat>) => A.map((r) => r.map(write).join(", ")).join("; ");

const EXAMPLES: Example<State>[] = ([
  ["3×3 מדרגה 2", "1, 0, 1; 0, 1, 1; 1, 1, 2"],
  ["3×3 מדרגה 1", "1, 1, 1; 1, 1, 1; 2, 2, 2"],
  ["3×3 הפיכה", "1, 1, 0; 0, 1, 1; 1, 0, 1"],
  ["2×3: מהמרחב למישור", "1, 1, 0; 0, 1, -1"],
  ["3×2: מהמישור למרחב", "1, 0; 1, 1; 0, 1"],
  ["2×2 מדרגה 1", "1, 2; 2, 4"],
  ["1×3: שורה אחת", "1, 1, 1"],
] as const).map(([title, A]) => ({ title, state: stateOf(A) }));

const tuple = (v: readonly Rat[]) => `(${v.map(plain).join(", ")})`;
const SIDES = [{ at: [160, 192], title: "התחום" }, { at: [480, 192], title: "הטווח" }] as const;
const REACH = 128;
/** One side of the picture. A plane is seen from above, so that it's drawn like a plane. */
const camOf = (cam: Cam, dim: number): Cam => (dim === 3 ? cam : { az: -90, el: 90 });
const viewAt = (s: State, side: 0 | 1, dim: number) => { const k = (side ? s.out : s.size) * (dim === 3 ? 1.25 : 1.1); return viewOf(camOf(s, dim), [[k, 0, 0], [-k, 0, 0]], REACH, SIDES[side].at); };

/** A space through the origin: a point, a line, a plane or everything. */
function spaceOf(v: View, basis: readonly Row[], dim: number, far: number, color: string): string {
  if (!basis.length) return "";
  // the whole of space is a circle around the origin, whatever the look is
  if (basis.length === 3) return circle(v.to(O), far * v.k, { color: "none", fill: color, opacity: 0.09 });
  const e = unit(real(basis[0]));
  if (basis.length === 1) return line(v.to(times(-far, e)), v.to(times(far, e)), { color, width: 2.4 });
  const r = far * 0.85;
  // the whole plane stands straight, like its axes
  const [p, q] = dim === 2 ? [[r, 0, 0] as const, [0, r, 0] as const] : [times(r, e), times(r, unit(cross(cross(e, real(basis[1])), e)))];
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => plus(times(i, p), q, j));
  return fill(v, corners, color, 0.16) + poly(corners.map(v.to), { color, width: 1.2 }, true);
}
const SPACES = { row: ["מרחב השורות", INK.blue], kernel: ["הגרעין", INK.orange], image: ["מרחב העמודות (התמונה)", INK.green], left: ["הגרעין של Aᵀ", INK.purple] } as const;
const IDS = ["row", "kernel", "image", "left"] as const;

export const fourSim: Sim<State> = {
  id: "four-spaces",
  title: "ארבעת המרחבים של מטריצה",
  about: "x מתפרק לחלק במרחב השורות ולחלק בגרעין, ורק הראשון עובר לתמונה. גוררים גם את b ורואים אם יש פתרון ל-Ax=b",
  play: "מפרק את x ומראה לאן A שולחת כל חלק",
  initial: stateOf("1, 0, 1; 0, 1, 1; 1, 1, 2"),
  draw(s) {
    const w = workOf(s);
    const [L, R] = [viewAt(s, 0, w.n), viewAt(s, 1, w.m)];
    const axesOf = (v: View, dim: number, size: number) => axes(v, ([[size, 0, 0], [0, size, 0], [0, 0, size]] as V3[]).slice(0, dim), { width: 1.3, gap: 9, both: dim < 3 });
    // the planes are behind the lines
    const spaces = (v: View, dim: number, size: number, ids: (typeof IDS)[number][]) => ids.sort((p, q) => w[q].length - w[p].length).map((id) => spaceOf(v, w[id], dim, 1.2 * size, SPACES[id][1])).join("");
    const [x, xr, xn, Ax, b, p] = [w.x, w.inRow, w.inKernel, w.Ax, w.b, w.p].map(real);
    const both = !isZero(w.inRow) && !isZero(w.inKernel);
    const inside = isZero(w.rest);

    const [open, gone] = [Math.min(1, s.t / 0.35), Math.max(0, (s.t - 0.35) / 0.65)];
    const moving = s.t > 0.35 && s.t < 1;
    const between = (from: P, to: P): P => [from[0] + (to[0] - from[0]) * gone, from[1] + (to[1] - from[1]) * gone];
    /** A part of x on its way to the other side. The one of the kernel gets there as a point. */
    const flying = (part: V3, to: V3, color: string) => {
      const [tail, tip] = [between(L.to(O), R.to(O)), between(L.to(part), R.to(to))];
      return Math.hypot(tip[0] - tail[0], tip[1] - tail[1]) < 3 ? point(tip, color, 4) : line(tail, tip, { color, width: 4 }) + point(tip, color, 4.5);
    };
    const road = (from: V3, to: V3, color: string) => { const [p, q] = [L.to(from), R.to(to)]; return poly(Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 34 * Math.sin(Math.PI * t)] as P; }), { color, width: 1.2, dashed: true }); };

    const svg = [
      axesOf(L, w.n, s.size), axesOf(R, w.m, s.out),
      spaces(L, w.n, s.size, ["row", "kernel"]), spaces(R, w.m, s.out, ["image", "left"]),
      // x and its two parts
      both && open > 0 ? line(L.to(x), L.to(xr), { color: INK.soft, width: 1.4, dashed: true }) + line(L.to(x), L.to(xn), { color: INK.soft, width: 1.4, dashed: true }) : "",
      arrow(L, times(open, xr), INK.blue), arrow(L, times(open, xn), INK.orange),
      both && open === 1 ? rightMark(L, O, xr, xn, INK.soft) : "",
      arrow(L, x, INK.line, 4), nameAt(L, x, "x", O, INK.line, 18),
      // b, and how far it is from the image
      inside ? "" : arrow(R, p, INK.green, 3) + line(R.to(p), R.to(b), { color: INK.purple, width: 2.2, dashed: true }) + (isZero(w.p) ? "" : rightMark(R, p, O, b, INK.purple) + nameAt(R, p, "p", O, INK.green, 14)),
      arrow(R, b, "#c2255c", 3.6), nameAt(R, b, "b", O, "#c2255c", 18),
      s.t === 1 ? (isZero(w.inRow) ? "" : road(xr, Ax, INK.blue)) + (isZero(w.inKernel) ? "" : road(xn, O, INK.orange)) + arrow(R, Ax, INK.blue) + (isZero(w.Ax) ? "" : nameAt(R, Ax, "Ax", O, INK.blue, 20)) : "",
      moving ? flying(xr, Ax, INK.blue) + (isZero(w.inKernel) ? "" : flying(xn, O, INK.orange)) : "",
      point(L.to(O), INK.line, 4), point(R.to(O), INK.line, 4),
      ...SIDES.map(({ at, title }, i) => text(at[0], 14, `${title} ${ltr(`ℝ${raised(i ? w.m : w.n)}`)}`, { size: 17, bold: true })),
      ...IDS.map((id, i) => {
        const [name, color] = SPACES[id];
        const many = w[id].length;
        return text(SIDES[i < 2 ? 0 : 1].at[0], i % 2 ? 367 : 347, `${name}${!many ? ": רק 0" : many === (i < 2 ? w.n : w.m) ? ": הכול" : ""}`, { size: 15, color });
      }),
      formula(Math.round(320 - 11 * w.n - 24), 6, `A=${matrixTex(Q, w.A)}`, INK.line, 13),
    ];

    const basis = (id: (typeof IDS)[number]) => (w[id].length ? `ממד ${w[id].length}, בסיס ${ltr(w[id].map(tuple).join(", "))}` : "ממד 0, רק וקטור האפס");
    const more = w.kernel.length ? ", ועוד כל וקטור בגרעין" : ", והוא היחיד";
    const facts: Fact[] = [
      ...IDS.map((id) => ({ id, label: SPACES[id][0], value: basis(id) })),
      { id: "theorem", label: "משפט הממדים", value: `${ltr(`${w.n} = ${w.kernel.length} + ${w.image.length}`)}: ממד התחום = ממד הגרעין + ממד התמונה` },
      { id: "split", label: "הפירוק של x", value: ltr(`${tuple(w.x)} = ${tuple(w.inRow)} + ${tuple(w.inKernel)}`) },
      { id: "Ax", label: "Ax", value: ltr(tuple(w.Ax)) },
      { id: "solve", label: "האם יש פתרון ל-Ax=b", value: inside ? "כן, כי b בתמונה" : "לא, כי b לא בתמונה" },
      ...(inside ? [] : [{ id: "p", label: "ההיטל p של b על התמונה", value: ltr(tuple(w.p)) }]),
      { id: "best", label: inside ? "פתרון" : "הכי קרוב לפתרון", value: `${ltr(tuple(w.best))}${more}` },
    ];
    return {
      svg: svg.join(""),
      handles: [
        ...tipHandles(L, "x", "x", x, INK.line),
        ...tipHandles(R, "b", "b", b, "#c2255c"),
      ],
      facts,
    };
  },
  controls(s) {
    const typed = (key: "x" | "b") => ({ kind: "text" as const, label: key, value: s[key], set: (v: string) => fitted({ ...s, [key]: v }) });
    const turns = (() => { try { const w = spacesOf(s.A); return Math.max(w.m, w.n) === 3 ? [looks(s, lookOf(w))] : []; } catch { return []; } })();
    return [
      pickExample(s, EXAMPLES, ["A"], "מטריצה שלי"),
      { kind: "text", label: "המטריצה, שורות עם ; ביניהן", value: s.A, wide: true, set: (A) => retyped(s, A) },
      typed("x"), typed("b"),
      ...turns,
    ];
  },
  drag(s, handle, x, y) {
    const w = workOf(s);
    const left = handle[0] === "x";
    const dim = left ? w.n : w.m;
    const to = moveTip(viewAt(s, left ? 0 : 1, dim), real(left ? w.x : w.b), handle.endsWith("-up"), x, y, left ? s.size : s.out).slice(0, dim).join(", ");
    if (!left) return { ...s, t: 1, b: to };
    const next = { ...s, t: 1, x: to };
    // the other side only grows while x is dragged
    return { ...next, out: Math.max(s.out, room(workOf(next).Ax)) };
  },
  turn: turned,
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step: (s, dt) => (s.t + dt / 4 >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t: s.t + dt / 4 }, done: false }),
};
