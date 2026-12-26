import { nice } from "../draw/nice";
import { pickExample, type Example } from "./examples";
import { arrow } from "./linear";
import { axes, clipped, rounded, type Plane } from "./plane";
import { angleOf, arc, at, circle, dot, formula, INK, line, norm, poly, text, type P } from "./svg";
import type { Sim } from "./types";

/** Complex numbers in the plane: a product turns and stretches, powers make a spiral, roots make a polygon. */
const O: P = [320, 187];
/** `half`: how much of the imaginary axis is seen above the origin. */
const grid = (half: number, unit = 173 / half): Plane => ({ box: { x: 24, y: 14, w: 592, h: 346 }, left: -296 / unit, right: 296 / unit, bottom: -half, top: half, X: (x) => O[0] + unit * x, Y: (y) => O[1] - unit * y, toX: (px) => (px - O[0]) / unit, step: half > 9 ? 5 : half > 4.5 ? 2 : half > 2 ? 1 : 0.5 });
const on = (g: Plane, z: P): P => [g.X(z[0]), g.Y(z[1])];
const size = (z: P) => Math.hypot(...z);
const arg = (z: P) => norm((Math.atan2(z[1], z[0]) * 180) / Math.PI);
export const cis = (r: number, deg: number): P => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];
export const mul = ([a, b]: P, [c, d]: P): P => [a * c - b * d, a * d + b * c];
export const pow = (z: P, n: number): P => { let w: P = [1, 0]; for (let i = 0; i < n; i++) w = mul(w, z); return w; };
const exact = (v: number) => { if (Math.abs(v) < 1e-9) return "0"; const n = nice(v); return n.exact ? n.text : rounded(v, 2); };
const degrees = (v: number) => { const r = Number(v.toFixed(1)); return `${Math.abs(r - v) < 1e-6 ? "" : "≈ "}${r}°`; };
/** "2 - 3i" */
export function cartesian([x, y]: P): string {
  const near = [x, y].some((v) => Math.abs(v) > 1e-9 && !nice(v).exact);
  const show = (v: number) => (near ? String(Number(v.toFixed(2))) : exact(v));
  const im = Math.abs(y) < 1e-9 ? "" : `${show(Math.abs(y)) === "1" ? "" : show(Math.abs(y))}i`;
  if (!im) return `${near ? "≈ " : ""}${show(x)}`;
  if (Math.abs(x) < 1e-9) return `${near ? "≈ " : ""}${y < 0 ? "-" : ""}${im}`;
  return `${near ? "≈ " : ""}${show(x)} ${y < 0 ? "-" : "+"} ${im}`;
}
const polar = (z: P) => { const t = `${exact(size(z))} · cis ${degrees(arg(z))}`; return t.includes("≈") ? `≈ ${t.replace(/≈ /g, "")}` : t; };
const both = (z: P) => { const p = polar(z); return `${cartesian(z)}  ${p.startsWith("≈") ? "" : "=  "}${p}`; };
const tag = (g: Plane, z: P, name: string, color: string) => { const q = on(g, z); const r = Math.hypot(q[0] - O[0], q[1] - O[1]) || 1; return text(Math.min(620, Math.max(20, q[0] + ((q[0] - O[0]) / r) * 18)), Math.min(364, Math.max(14, q[1] + ((q[1] - O[1]) / r) * 16)), name, { size: 18, bold: true, color }); };
const HALVES = [["2", "עד 2"], ["3.5", "עד 3.5"], ["5", "עד 5"], ["10", "עד 10"], ["20", "עד 20"]] as const;
const seen = (g: Plane, z: P) => z[0] > g.left && z[0] < g.right && z[1] > g.bottom && z[1] < g.top;
const quarter = (v: number, half: number) => { const k = half > 6 ? 2 : half > 3 ? 4 : 8; return Math.round(v * k) / k || 0; };

type Product = { zx: number; zy: number; wx: number; wy: number; way: string; half: string; t: number };
const PRODUCTS: Example<Product>[] = [
  { title: "(1+i)·(2+i)", state: { zx: 1, zy: 1, wx: 2, wy: 1, way: "times", half: "3.5" } },
  { title: "כפל ב-i", state: { zx: 0, zy: 1, wx: 3, wy: 1, way: "times", half: "3.5" } },
  { title: "כפל ב-1-", state: { zx: -1, zy: 0, wx: 3, wy: 2, way: "times", half: "3.5" } },
  { title: "חילוק", state: { zx: 1, zy: 1, wx: 1, wy: 3, way: "over", half: "3.5" } },
];
export const complexProduct: Sim<Product> = {
  id: "complex-product",
  title: "כפל מספרים מרוכבים",
  about: "כפל ב-z מסובב את w בזווית של z ומותח אותו פי |z|. בחילוק מסובבים אחורה ומקטינים",
  play: "מסובב את w בזווית של z, ואז מותח",
  initial: { zx: 1, zy: 1, wx: 2, wy: 1, way: "times", half: "3.5", t: 1 },
  draw(s) {
    const g = grid(Number(s.half) || 5);
    const [z, w]: P[] = [[s.zx, s.zy], [s.wx, s.wy]];
    const times = s.way !== "over";
    const [r, turn] = [times ? size(z) : 1 / size(z), times ? arg(z) : -arg(z)];
    const result = times ? mul(w, z) : mul(w, cis(r, turn));
    // first the turn, then the stretch
    const [a, b] = [Math.min(1, s.t * 2), Math.max(0, s.t * 2 - 1)];
    const moving = cis(size(w) * (1 + (r - 1) * b), arg(w) + turn * a);
    const [from, sweep] = turn >= 0 ? [arg(w), turn * a] : [arg(w) + turn * a, -turn * a];
    const rw = Math.min(58, Math.max(30, size(w) * 14));
    const name = times ? "z·w" : "w/z";
    const triangle = (p: P, q: P, color: string) => poly([O, on(g, p), on(g, q)], { color, fill: color, opacity: 0.13, width: 1.2 }, true);
    return {
      svg: [
        clipped([
          axes(g),
          circle(O, g.X(1) - O[0], { color: INK.soft, dashed: true, width: 1.4 }),
          // the triangle 0, 1, z and the triangle 0, w, zw have the same angles
          s.t >= 1 ? (times ? triangle([1, 0], z, INK.blue) + triangle(w, result, INK.red) : triangle([1, 0], z, INK.blue) + triangle(result, w, INK.red)) : "",
          arc(O, 24, 0, arg(z), { color: INK.blue, width: 2.5 }),
          sweep > 0.5 ? arc(O, rw, from, sweep, { color: INK.blue, width: 2.5 }) : "",
          arrow(O, on(g, z), INK.blue), arrow(O, on(g, w), INK.green), arrow(O, on(g, moving), INK.red, 4),
        ].join("")),
        tag(g, z, "z", INK.blue), tag(g, w, "w", INK.green), s.t >= 1 && seen(g, result) ? tag(g, result, name, INK.red) : "",
      ].join(""),
      handles: [["z", z, INK.blue], ["w", w, INK.green]].filter(([, p]) => seen(g, p as P)).map(([id, p, color]) => ({ id: id as string, label: `המספר ${id}`, x: on(g, p as P)[0], y: on(g, p as P)[1], color: color as string })),
      facts: [
        { id: "z", label: "z", value: both(z) },
        { id: "w", label: "w", value: both(w) },
        { id: "r", label: name, value: cartesian(result) },
        { id: "size", label: times ? "האורך: מכפלת האורכים" : "האורך: מנת האורכים", value: exact(size(result)) },
        { id: "angle", label: times ? "הזווית: סכום הזוויות" : "הזווית: הפרש הזוויות", value: degrees(arg(result)) },
      ],
      ...(seen(g, result) ? {} : { hint: "התוצאה מחוץ לציור. אפשר להגדיל את התחום של הצירים" }),
    };
  },
  controls: (s) => [
    pickExample(s, PRODUCTS, ["zx", "zy", "wx", "wy", "way"], "מספרים שלי"),
    { kind: "choice", label: "הפעולה", value: s.way, options: [["times", "כפל: z·w"], ["over", "חילוק: w/z"]], set: (way) => ({ ...s, way }) },
    { kind: "choice", label: "הצירים", value: s.half, options: HALVES, set: (half) => ({ ...s, half }) },
  ],
  drag(s, id, x, y) {
    const half = Number(s.half) || 5;
    const g = grid(half);
    const [p, q] = [quarter(Math.min(g.right * 0.96, Math.max(g.left * 0.96, g.toX(x))), half), quarter(Math.min(half * 0.96, Math.max(-half * 0.96, ((O[1] - y) * half) / 173)), half)];
    if (p === 0 && q === 0) return s;
    return id === "z" ? { ...s, zx: p, zy: q } : { ...s, wx: p, wy: q };
  },
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step: (s, dt) => (s.t + dt / 3 >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t: s.t + dt / 3 }, done: false }),
};

type Power = { mode: string; r: number; deg: number; n: number; half: string; k: number };
const POWERS: Example<Power>[] = [
  { title: "חזקות שמתרחקות", state: { mode: "powers", r: 1.15, deg: 30, n: 10, half: "5" } },
  { title: "חזקות שמתכנסות ל-0", state: { mode: "powers", r: 0.85, deg: 40, n: 12, half: "2" } },
  { title: "על מעגל היחידה", state: { mode: "powers", r: 1, deg: 45, n: 8, half: "2" } },
  { title: "שורשים מסדר 3 של 8", state: { mode: "roots", r: 8, deg: 0, n: 3 } },
  { title: "שורשים מסדר 4 של 16i", state: { mode: "roots", r: 16, deg: 90, n: 4 } },
  { title: "שורשי היחידה מסדר 6", state: { mode: "roots", r: 1, deg: 0, n: 6 } },
];
/** The circle of the roots always has the same size on the picture. */
const RING = 118;
export const complexPower: Sim<Power> = {
  id: "complex-power",
  title: "חזקות ושורשים של מספר מרוכב",
  about: "משפט דה־מואבר: כל חזקה מוסיפה את אותה זווית, והשורשים מסדר n הם קדקודים של מצולע משוכלל",
  play: "בונה את החזקות או את השורשים אחד אחרי השני",
  initial: { mode: "powers", r: 1.15, deg: 30, n: 10, half: "5", k: 99 },
  draw(s) {
    const n = Math.min(12, Math.max(2, Math.round(s.n)));
    const many = Math.min(n, Math.max(1, Math.floor(s.k)));
    if (s.mode === "roots") {
      const radius = s.r ** (1 / n);
      const g = grid((173 / RING) * radius);
      const zs = Array.from({ length: n }, (_, k) => cis(radius, s.deg / n + (360 * k) / n));
      const w = at(O, 160, s.deg);
      return {
        svg: [
          clipped([
            line([24, O[1]], [616, O[1]], { color: INK.soft, width: 1.5 }), line([O[0], 14], [O[0], 360], { color: INK.soft, width: 1.5 }),
            circle(O, RING, { color: INK.soft, dashed: true, width: 1.5 }),
            many === n ? poly(zs.map((z) => on(g, z)), { color: INK.purple, fill: INK.purple, opacity: 0.12, width: 2 }, true) : "",
            line(O, at(O, 172, s.deg), { color: INK.green, dashed: true }),
            many > 1 ? arc(O, 40, s.deg / n, 360 / n, { color: INK.orange, width: 2.5 }) : "",
            arc(O, 24, 0, s.deg / n, { color: INK.blue, width: 2.5 }),
            ...zs.slice(0, many).map((z, k) => arrow(O, on(g, z), k ? INK.purple : INK.blue, 2.5)),
          ].join("")),
          ...zs.slice(0, many).map((z, k) => { const q = at(O, RING + 21, arg(z)); return text(q[0], q[1], `z${"₀₁₂₃₄₅₆₇₈₉"[k] ?? "₁" + "₀₁₂"[k - 10]}`, { size: 18, bold: true, color: k ? INK.purple : INK.blue }); }),
          formula(30, 18, `z^{${n}}=${Number(s.r.toFixed(2)) === 1 ? "" : Number(s.r.toFixed(2))}\\operatorname{cis}${Number(s.deg.toFixed(1))}^{\\circ}`, INK.line, 19),
          text(608, O[1] - 12, "Re", { size: 14, color: INK.soft, anchor: "end" }), text(O[0] + 16, 22, "Im", { size: 14, color: INK.soft }),
        ].join(""),
        handles: [
          { id: "w", label: "הכיוון של המספר שמוציאים לו שורש", x: w[0], y: w[1], color: INK.green },
          { id: "root", label: "השורש הראשון", x: on(g, zs[0])[0], y: on(g, zs[0])[1], color: INK.blue },
        ],
        facts: [
          { id: "w", label: "המספר, בכיוון הקו הירוק", value: cartesian(cis(s.r, s.deg)) },
          { id: "radius", label: `אורך כל שורש: שורש ${n} של ${Number(s.r.toFixed(2))}`, value: exact(radius) },
          { id: "first", label: "הזווית של z₀", value: degrees(s.deg / n) },
          { id: "between", label: "הזווית בין שני שורשים סמוכים", value: degrees(360 / n) },
          { id: "roots", label: "השורשים", value: n <= 6 ? zs.map(cartesian).join("\u2003") : `${cartesian(zs[0])}, ועוד ${n - 1}` },
          { id: "sum", label: "סכום השורשים", value: "0" },
        ],
      };
    }
    const g = grid(Number(s.half) || 5);
    const zs = Array.from({ length: n + 1 }, (_, k) => cis(s.r ** k, s.deg * k));
    const z = zs[1];
    return {
      svg: [
        clipped([
          axes(g),
          circle(O, g.X(1) - O[0], { color: INK.soft, dashed: true, width: 1.5 }),
          ...zs.slice(1, many + 1).map((p, k) => poly([O, on(g, zs[k]), on(g, p)], { color: INK.purple, fill: k % 2 ? INK.purple : INK.blue, opacity: 0.13, width: 1.2 }, true)),
          ...zs.slice(1, many + 1).map((p, k) => (k ? dot(on(g, p), INK.purple) : arrow(O, on(g, p), INK.blue))),
          arc(O, 26, 0, s.deg, { color: INK.orange, width: 2.5 }),
        ].join("")),
        ...zs.slice(1, many + 1).filter((p) => seen(g, p)).map((p, k) => (k < 9 && Math.hypot(...p) * (g.X(1) - O[0]) > 34 && !zs.slice(1, k + 1).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) * (g.X(1) - O[0]) < 26) ? tag(g, p, k ? `z${"²³⁴⁵⁶⁷⁸⁹"[k - 1]}` : "z", k ? INK.purple : INK.blue) : "")),
      ].join(""),
      handles: seen(g, z) ? [{ id: "z", label: "המספר z", x: on(g, z)[0], y: on(g, z)[1], color: INK.blue }] : [],
      facts: [
        { id: "z", label: "z", value: `${exact(s.r)} · cis ${degrees(s.deg)}` },
        { id: "size", label: `האורך של החזקה ה-${n}`, value: `${rounded(s.r ** n, 2)}` },
        { id: "angle", label: `הזווית של החזקה ה-${n}`, value: `${degrees(norm(s.deg * n))}${s.deg * n >= 360 ? `  (${n} · ${Number(s.deg.toFixed(1))}° = ${Number((s.deg * n).toFixed(1))}°)` : ""}` },
        { id: "power", label: `החזקה ה-${n}`, value: cartesian(zs[n]) },
        { id: "kind", label: "מה קורה לחזקות", value: Math.abs(s.r - 1) < 1e-9 ? "נשארות על מעגל היחידה" : s.r > 1 ? "מתרחקות מהראשית" : "מתקרבות לראשית" },
      ],
      ...(zs.slice(1, many + 1).every((p) => seen(g, p)) ? {} : { hint: "חלק מהחזקות מחוץ לציור. אפשר להגדיל את התחום של הצירים" }),
    };
  },
  controls: (s) => [
    pickExample(s, POWERS, ["mode", "r", "deg", "n"], "מספר שלי"),
    { kind: "choice", label: "מה מציגים", value: s.mode, options: [["powers", "חזקות של z"], ["roots", "שורשים מסדר n"]], set: (mode) => ({ ...s, ...(mode === "roots" ? { mode, r: 8, deg: 0, n: 3 } : { mode: "powers", r: 1.15, deg: 30, n: 10, half: "5" }), k: 99 }) },
    { kind: "slider", label: s.mode === "roots" ? "האורך של המספר" : "האורך של z", value: s.r, text: exact(s.r), min: s.mode === "roots" ? 1 : 0.5, max: s.mode === "roots" ? 81 : 2, step: s.mode === "roots" ? 1 : 0.05, set: (r) => ({ ...s, r: Number(r.toFixed(2)) }) },
    { kind: "slider", label: "הזווית", value: s.deg, text: degrees(s.deg), min: 0, max: 355, step: 5, set: (deg) => ({ ...s, deg }) },
    { kind: "slider", label: s.mode === "roots" ? "הסדר n" : "עד איזו חזקה", value: s.n, text: String(s.n), min: 2, max: 12, step: 1, set: (n) => ({ ...s, n, k: 99 }) },
    ...(s.mode === "roots" ? [] : [{ kind: "choice" as const, label: "הצירים", value: s.half, options: HALVES, set: (half: string) => ({ ...s, half }) }]),
  ],
  drag(s, id, x, y) {
    const deg = angleOf(O, [x, y]);
    if (id === "w") return { ...s, deg: (Math.round(deg / 5) * 5) % 360 };
    if (id === "root") { const last = 360 / s.n; return { ...s, deg: Math.min(355, Math.round((Math.min(deg, deg > last + (360 - last) / 2 ? 0 : last) * s.n) / 5) * 5) }; }
    const g = grid(Number(s.half) || 5);
    const r = Math.hypot(x - O[0], y - O[1]) / (g.X(1) - O[0]);
    return { ...s, r: Math.min(2, Math.max(0.5, Math.round(r * 20) / 20)), deg: (Math.round(deg / 5) * 5) % 360 };
  },
  start: (s) => ({ ...s, k: 1 }),
  step: (s, dt) => (s.k + dt * 1.6 >= s.n ? { state: { ...s, k: 99 }, done: true } : { state: { ...s, k: s.k + dt * 1.6 }, done: false }),
};
