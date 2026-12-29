import { evaluate, substitute, variable, bin, type Expr } from "../investigate/expr";
import { need } from "../draw/nice";
import { flat, partial, readSurface, tex, tidy } from "../multi/common";
import { pickExample, type Example } from "./examples";
import { axes, clipped, planeOf, rounded, toY, typed, type Box } from "./plane";
import { cached } from "./surfaces";
import { formula, INK, line, ltr, path, poly, text, type P } from "./svg";
import type { Control, Fact, Sim } from "./types";

/** A change of variables as a grid that bends: a cell of the (u, v) plane beside its picture in the (x, y) plane. */
type State = { x: string; y: string; us: string; vs: string; u: number; v: number; du: number; dv: number };

const LEFT: Box = { x: 24, y: 62, w: 270, h: 262 };
const RIGHT: Box = { x: 346, y: 62, w: 270, h: 262 };
/** The lines of the grid in each direction. */
const LINES = 8;
/** The smallest cell, as a part of the range. */
const LEAST = 0.02;

const ex = (title: string, x: string, y: string, us: string, vs: string, u: number, v: number, du: number, dv: number): Example<State> => ({ title, state: { x, y, us, vs, u, v, du, dv } });
const EXAMPLES: Example<State>[] = [
  ex("קוטביות", "r\\cos θ", "r\\sin θ", "0, 3", "0, 2π", 1.5, 0.6, 0.75, 0.8),
  ex("לינארית", "2u+v", "u+2v", "0, 2", "0, 2", 0.5, 0.5, 0.5, 0.5),
  ex("סיבוב ב-45°", "\\frac{u-v}{\\sqrt{2}}", "\\frac{u+v}{\\sqrt{2}}", "0, 2", "0, 2", 0.5, 0.5, 0.5, 0.5),
  ex("אליפטיות", "3r\\cos θ", "2r\\sin θ", "0, 1", "0, 2π", 0.5, 0.6, 0.25, 0.8),
  ex("x = u²−v², y = 2uv", "u^2-v^2", "2uv", "0, 2", "0, 2", 1, 0.5, 0.5, 0.5),
  ex("xy = u, y/x = v", "\\sqrt{\\frac{u}{v}}", "\\sqrt{uv}", "1, 4", "1/2, 3", 2, 1, 0.75, 0.6),
  ex("x = u, y = uv", "u", "uv", "0, 2", "0, 2", 1, 0.5, 0.5, 0.5),
];

const PAIRS = [["u", "v"], ["r", "θ"], ["s", "t"]] as const;
interface Warp {
  names: readonly [string, string];
  /** The ends of the two ranges. */
  a: P;
  b: P;
  at: (u: number, v: number) => P;
  /** The rows of the matrix of derivatives: by u, and by v. */
  by: (u: number, v: number) => [P, P];
  J: (u: number, v: number) => number;
  formulas: string[];
  jacobian: string;
}
const ends = (raw: string, name: string): P => {
  const parts = raw.split(",");
  const [a, b] = [need(parts[0] ?? "", `הטווח של ${name}`), need(parts[1] ?? "", `הטווח של ${name}`)];
  if (parts.length > 2 || !(a < b)) throw new Error(`הטווח של ${name}: כתבו שני מספרים עם פסיק, הקטן קודם. למשל 0, 2`);
  return [a, b];
};
const warps = cached<Warp>();
export const warpOf = (s: Pick<State, "x" | "y" | "us" | "vs">): Warp => warps([s.x, s.y, s.us, s.vs].join("|"), () => {
  let found: { names: readonly [string, string]; X: Expr; Y: Expr } | null = null;
  for (const names of PAIRS) try { found = { names, X: readSurface(typed(s.x), names), Y: readSurface(typed(s.y), names) }; break; } catch { /* other letters */ }
  if (!found) throw new Error("כתבו את x ואת y לפי u ו-v. אפשר גם r ו-θ, או s ו-t");
  const { names, X, Y } = found;
  const [p, q] = names;
  const [us, vs] = [ends(s.us, p), ends(s.vs, q)];
  const [a, b]: P[] = [[us[0], vs[0]], [us[1], vs[1]]];
  // the letters that the calculation of derivatives checks its forms with
  const inside = (e: Expr) => substitute(substitute(e, p, variable("x")), q, variable("y"));
  const back = (e: Expr) => substitute(substitute(e, "y", variable(q)), "x", variable(p));
  const [xu, xv, yu, yv] = [[X, "x"], [X, "y"], [Y, "x"], [Y, "y"]].map(([e, v]) => partial(inside(e as Expr), v as string));
  /** The shortest way to write it: √(u/v)·√(uv) is u. */
  const short = (e: Expr) => [tidy(flat(e)), e].reduce((a, b) => (tex(b).length < tex(a).length ? b : a));
  const J = short(tidy(bin("-", bin("*", xu, yv), bin("*", xv, yu))));
  const run = (e: Expr) => (x: number, y: number) => evaluate(e, { x, y });
  const [fx, fy, fxu, fxv, fyu, fyv, fJ] = [inside(X), inside(Y), xu, xv, yu, yv, J].map(run);
  const w: Warp = {
    names, a, b,
    at: (u, v) => [fx(u, v), fy(u, v)],
    by: (u, v) => [[fxu(u, v), fyu(u, v)], [fxv(u, v), fyv(u, v)]],
    J: fJ,
    formulas: [`x=${tex(X)}`, `y=${tex(Y)}`],
    jacobian: tex(back(J)),
  };
  if (!sample(w).length) throw new Error("ההחלפה לא מוגדרת בטווחים האלה");
  return w;
});
const parts = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sample = (w: Warp) => parts(24).flatMap((s) => parts(24).map((t) => w.at(mix(w.a[0], w.b[0], s), mix(w.a[1], w.b[1], t)))).filter((p) => p.every(Number.isFinite));

const planes = cached<[ReturnType<typeof planeOf>, ReturnType<typeof planeOf>]>();
/** The two planes. On the right both axes have the same unit, or an area couldn't be seen. */
const planesOf = (s: State) => planes([s.x, s.y, s.us, s.vs].join("|"), () => {
  const w = warpOf(s);
  const pad = [0, 1].map((i) => (w.b[i] - w.a[i]) * 0.09);
  const left = planeOf(w.a[0] - pad[0], w.b[0] + pad[0], w.a[1] - pad[1], w.b[1] + pad[1], LEFT);
  const seen = sample(w);
  // a few points that run off to infinity don't make the rest a dot
  const range = (i: 0 | 1) => { const l = seen.map((p) => p[i]).sort((x, y) => x - y); const q = (t: number) => l[Math.round((l.length - 1) * t)]; return q(1) - q(0) > 8 * (q(0.97) - q(0.03)) ? [q(0.03), q(0.97)] : [q(0), q(1)]; };
  const [[x0, x1], [y0, y1]] = [range(0), range(1)];
  const half = Math.max((x1 - x0) / RIGHT.w, (y1 - y0) / RIGHT.h, 1e-6) * 0.57;
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  return [left, planeOf(cx - half * RIGHT.w, cx + half * RIGHT.w, cy - half * RIGHT.h, cy + half * RIGHT.h, RIGHT)];
});

/** The cell inside the ranges. */
export function cellOf(s: State): { u: number; v: number; du: number; dv: number } {
  const { a, b } = warpOf(s);
  const size = (d: number, i: 0 | 1) => Math.min((b[i] - a[i]) / 2, Math.max(LEAST * (b[i] - a[i]), d));
  const [du, dv] = [size(s.du, 0), size(s.dv, 1)];
  const start = (x: number, i: 0 | 1, d: number) => Math.min(b[i] - d, Math.max(a[i], x));
  return { u: start(s.u, 0, du), v: start(s.v, 1, dv), du, dv };
}
/** The area of the picture of the cell: ∬|J| over the cell. */
export function imageArea(s: State): number {
  const w = warpOf(s);
  const { u, v, du, dv } = cellOf(s);
  const [N, g] = [12, Math.sqrt(0.6)];
  const [hu, hv] = [du / N / 2, dv / N / 2];
  let sum = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const [p, wp] of [[-g, 5], [0, 8], [g, 5]]) for (const [q, wq] of [[-g, 5], [0, 8], [g, 5]]) sum += (wp * wq * Math.abs(w.J(u + hu * (2 * i + 1 + p), v + hv * (2 * j + 1 + q)))) / 81;
  return sum * hu * hv;
}

const round = (x: number, range: number) => { const step = 10 ** Math.floor(Math.log10(range)) / 50; return Number((Math.round(x / step) * step).toPrecision(10)); };

export const warp: Sim<State> = {
  id: "warp",
  title: "החלפת משתנים מעוותת רשת",
  about: "תא מלבני במישור (u, v) והצורה שהוא הופך אליה במישור (x, y). ככל שהתא קטן, היחס בין השטחים מתקרב ליעקוביאן",
  play: "מקטין את התא",
  initial: EXAMPLES[0].state as State,
  draw(s, shown) {
    const w = warpOf(s);
    const [left, right] = planesOf(s);
    const { u, v, du, dv } = cellOf(s);
    const [p, q] = w.names;
    const from = ([x, y]: P): P => [left.X(x), left.Y(y)];
    const to = ([x, y]: P): P => [Math.min(3000, Math.max(-3000, right.X(x))), Math.min(3000, Math.max(-3000, right.Y(y)))];
    /** The picture of a straight line, broken where the change isn't defined. */
    const bent = (a: P, b: P, color: string, width: number) => {
      let [d, pen] = ["", false];
      for (const t of parts(60)) {
        const point = w.at(mix(a[0], b[0], t), mix(a[1], b[1], t));
        if (!point.every(Number.isFinite)) { pen = false; continue; }
        const [x, y] = to(point);
        d += `${pen ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
        pen = true;
      }
      return d ? path(d, { color, width }) : "";
    };
    const grid = parts(LINES).flatMap((t): [P, P, string][] => {
      const [x, y] = [mix(w.a[0], w.b[0], t), mix(w.a[1], w.b[1], t)];
      return [[[x, w.a[1]], [x, w.b[1]], "#74c0fc"], [[w.a[0], y], [w.b[0], y], "#ffc078"]];
    });
    const corners: P[] = [[u, v], [u + du, v], [u + du, v + dv], [u, v + dv]];
    const edges = corners.map((c, i): [P, P, string] => [c, corners[(i + 1) % 4], i % 2 ? INK.blue : INK.orange]);
    const around = corners.flatMap((c, i) => parts(20).slice(0, 20).map((t) => { const d = corners[(i + 1) % 4]; return w.at(mix(c[0], d[0], t), mix(c[1], d[1], t)); }));
    const drawn = around.every((c) => c.every(Number.isFinite));
    const P0 = w.at(u, v);
    const [A, B] = w.by(u, v);
    const flat: P[] = [P0, [P0[0] + A[0] * du, P0[1] + A[1] * du], [P0[0] + A[0] * du + B[0] * dv, P0[1] + A[1] * du + B[1] * dv], [P0[0] + B[0] * dv, P0[1] + B[1] * dv]];
    const [area, J] = [imageArea(s), Math.abs(w.J(u, v))];
    const facts: Fact[] = [
      { id: "ratio", label: "שטח הצורה חלקי שטח התא", value: Number.isFinite(area) ? rounded(area / (du * dv), 4) : "לא מוגדר" },
      { id: "J", label: `|J| בפינה ${ltr(`(${Number(u.toPrecision(3))}, ${Number(v.toPrecision(3))})`)}`, value: Number.isFinite(J) ? rounded(J, 4) : "לא מוגדר" },
    ];
    return {
      svg: [
        formula(24, 8, w.formulas[0], INK.line, 17), formula(190, 8, w.formulas[1], INK.line, 17),
        shown("J") ? formula(346, 8, `J=${w.jacobian}`, INK.purple, 17) : "",
        axes(left), axes(right),
        clipped(grid.map(([a, b, color]) => line(from(a), from(b), { color, width: 1.5 })).join("") + poly(corners.map(from), { color: "none", fill: INK.green, opacity: 0.35 }, true) + edges.map(([a, b, color]) => line(from(a), from(b), { color, width: 3.5 })).join(""), LEFT),
        clipped([
          ...grid.map(([a, b, color]) => bent(a, b, color, 1.5)),
          drawn ? poly(around.map(to), { color: "none", fill: INK.green, opacity: 0.35 }, true) : "",
          ...edges.map(([a, b, color]) => bent(a, b, color, 3.5)),
          flat.every((c) => c.every(Number.isFinite)) ? poly(flat.map(to), { color: INK.purple, width: 2, dashed: true }, true) : "",
        ].join(""), RIGHT),
        text(LEFT.x + LEFT.w - 6, left.Y(w.a[1]) + 16 > 330 ? 340 : 344, p, { size: 18, bold: true, color: INK.orange }), text(LEFT.x + 10, LEFT.y - 10, q, { size: 18, bold: true, color: INK.blue }),
        text(RIGHT.x + RIGHT.w - 6, 344, "x", { size: 18, bold: true }), text(RIGHT.x + 10, RIGHT.y - 10, "y", { size: 18, bold: true }),
        text(LEFT.x + LEFT.w / 2, 364, `התא: ${ltr(`${rounded(du, 3)} × ${rounded(dv, 3)}`)}`, { size: 15 }),
        text(RIGHT.x + RIGHT.w / 2, 364, "מקווקו: המקבילית של הנגזרות", { size: 15, color: INK.purple }),
      ].join(""),
      handles: [
        { id: "q", label: "הפינה שמשנה את גודל התא", x: left.X(u + du), y: left.Y(v + dv), color: INK.green },
        { id: "p", label: "הפינה שמזיזה את התא", x: left.X(u), y: left.Y(v), color: INK.purple },
      ],
      facts,
      ...(J < 1e-9 ? { hint: "כאן היעקוביאן הוא 0: התא נמעך, וההחלפה לא הפיכה בנקודה הזאת." } : {}),
    };
  },
  controls: (s): Control<State>[] => [
    pickExample(s, EXAMPLES, ["x", "y", "us", "vs"], "החלפה שלי"),
    { kind: "text", label: "x =", value: s.x, wide: true, set: (x) => ({ ...s, x }) },
    { kind: "text", label: "y =", value: s.y, wide: true, set: (y) => ({ ...s, y }) },
    { kind: "text", label: "הטווח של המשתנה הראשון", value: s.us, set: (us) => ({ ...s, us }) },
    { kind: "text", label: "הטווח של השני", value: s.vs, set: (vs) => ({ ...s, vs }) },
  ],
  drag(s, id, px, py) {
    const [left] = planesOf(s);
    const { a, b } = warpOf(s);
    const c = cellOf(s);
    const [u, v] = [round(left.toX(px), b[0] - a[0]), round(toY(left, py), b[1] - a[1])];
    const next = id === "p" ? { ...s, ...c, u, v } : { ...s, ...c, du: Math.min(b[0], u) - c.u, dv: Math.min(b[1], v) - c.v };
    return { ...next, ...cellOf(next) };
  },
  start(s) {
    const { a, b } = warpOf(s);
    const c = cellOf(s);
    return c.du <= LEAST * (b[0] - a[0]) * 1.01 && c.dv <= LEAST * (b[1] - a[1]) * 1.01 ? { ...s, ...c, du: (b[0] - a[0]) / 4, dv: (b[1] - a[1]) / 4 } : { ...s, ...c };
  },
  step(s, dt) {
    const { a, b } = warpOf(s);
    const k = 0.5 ** dt;
    const least = [0, 1].map((i) => LEAST * (b[i] - a[i]));
    const [du, dv] = [Math.max(least[0], s.du * k), Math.max(least[1], s.dv * k)];
    return { state: { ...s, du, dv }, done: du <= least[0] && dv <= least[1] };
  },
};
