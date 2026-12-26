import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, curve, exactly, plane, planeOf, snap, type Box, type Compiled, type Plane } from "./plane";
import { dot, formula, INK, line, path, text } from "./svg";
import type { Sim } from "./types";

/** f(g(x)): the height on the graph of g is the place on the axis of f. */
type State = { f: string; g: string; x: number; left: number; right: number };

const EXAMPLES: Example<State>[] = [
  { title: "√x אחרי 4 − x²", state: { f: "f(x)=\\sqrt{x}", g: "g(x)=4-x^2", x: 1, left: -3, right: 3 } },
  { title: "x² אחרי x − 1", state: { f: "f(x)=x^2", g: "g(x)=x-1", x: 2.5, left: -2, right: 4 } },
  { title: "x − 1 אחרי x²", state: { f: "f(x)=x-1", g: "g(x)=x^2", x: 1.5, left: -2, right: 4 } },
  { title: "ln x אחרי e^x", state: { f: "f(x)=\\ln x", g: "g(x)=e^x", x: 1, left: -2, right: 2 } },
  { title: "sin x אחרי x²", state: { f: "f(x)=\\sin x", g: "g(x)=x^2", x: 1.2, left: -3, right: 3 } },
];
const LEFT: Box = { x: 22, y: 44, w: 278, h: 308 };
const RIGHT: Box = { x: 346, y: 44, w: 278, h: 308 };

function planes(s: State, f: Compiled, g: Compiled): [Plane, Plane] {
  const p = plane(g.f, s.left, s.right, LEFT);
  // what comes out of g is what goes into f
  const q = plane(f.f, p.bottom, p.top, RIGHT);
  return [p, q.top - q.bottom > 1e-9 ? q : planeOf(p.bottom, p.top, -1, 1, RIGHT)];
}
const nameOf = (c: Compiled) => c.latex.slice(0, 1);
const arrow = (a: readonly [number, number], b: readonly [number, number], color: string) => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (long < 9) return "";
  const [u, v] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  return line(a, b, { color, width: 2.5 }) + path(`M${b[0] - 9 * u - 5 * v} ${b[1] - 9 * v + 5 * u}L${b[0]} ${b[1]}L${b[0] - 9 * u + 5 * v} ${b[1] - 9 * v - 5 * u}`, { color, width: 2.5 });
};

export const composeSim: Sim<State> = {
  id: "compose",
  title: "הרכבת פונקציות",
  about: "מה שיוצא מ-g נכנס ל-f: עוקבים אחרי x דרך שני הגרפים",
  play: "מזיז את x לאורך הציר",
  initial: { f: "f(x)=\\sqrt{x}", g: "g(x)=4-x^2", x: 1, left: -3, right: 3 },
  draw(s) {
    const [f, g] = [compile(s.f), compile(s.g)];
    const [p, q] = planes(s, f, g);
    const x = Math.min(s.right, Math.max(s.left, s.x));
    const u = g.f(x);
    const y = Number.isFinite(u) ? f.f(u) : NaN;
    const [inside, whole] = [Number.isFinite(u), Number.isFinite(y)];
    const [G, F] = [nameOf(g) === nameOf(f) ? "g" : nameOf(g), nameOf(f) === nameOf(g) ? "f" : nameOf(f)];
    const cap = (n: number, b: Box) => Math.min(b.y + b.h, Math.max(b.y, n));
    const [gx, gy] = [p.X(x), cap(p.Y(u), LEFT)];
    const [fx, fy] = [q.X(u), cap(q.Y(y), RIGHT)];
    return {
      svg: [
        axes(p), axes(q),
        clipped(curve(g.f, p, INK.blue), LEFT),
        clipped(curve(f.f, q, INK.red), RIGHT),
        inside ? arrow([gx, cap(p.Y(0), LEFT)], [gx, gy], INK.orange) + arrow([gx, gy], [Math.min(LEFT.x + LEFT.w, Math.max(LEFT.x, p.X(0))), gy], INK.green) + dot([gx, gy], INK.blue, 6) : "",
        inside ? dot([fx, cap(q.Y(0), RIGHT)], INK.green, 6) : "",
        whole ? arrow([fx, cap(q.Y(0), RIGHT)], [fx, fy], INK.green) + arrow([fx, fy], [Math.min(RIGHT.x + RIGHT.w, Math.max(RIGHT.x, q.X(0))), fy], INK.purple) + dot([fx, fy], INK.red, 6) : "",
        inside && !whole ? line([fx, RIGHT.y], [fx, RIGHT.y + RIGHT.h], { color: INK.green, dashed: true, width: 1.5 }) : "",
        formula(LEFT.x + 4, 20, g.latex, INK.blue, 18),
        formula(RIGHT.x + 4, 20, f.latex, INK.red, 18),
        text(323, 200, "→", { size: 26, color: INK.green, bold: true }),
      ].join(""),
      handles: [{ id: "x", label: "x על הציר של הפונקציה הפנימית", x: gx, y: cap(p.Y(0), LEFT), color: INK.orange }],
      facts: [
        { id: "x", label: "x", value: exactly(x) },
        { id: "inner", label: `${G}(x)`, value: inside ? exactly(u) : "לא מוגדר" },
        { id: "outer", label: `${F}(${G}(x))`, value: whole ? exactly(y) : "לא מוגדר" },
      ],
      ...(!inside ? { note: `x לא בתחום של ${G}, ולכן אין מה להכניס ל-${F}.` } : !whole ? { note: `${G}(x) יצא מספר שלא בתחום של ${F}, ולכן ההרכבה לא מוגדרת כאן.` } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["f", "g"], "פונקציות שלי"),
    { kind: "text", label: "החיצונית f", value: s.f, wide: true, set: (f) => ({ ...s, f }) },
    { kind: "text", label: "הפנימית g", value: s.g, wide: true, set: (g) => ({ ...s, g }) },
    { kind: "button", label: "להחליף את הסדר", apply: () => ({ ...s, f: s.g, g: s.f }) },
  ],
  drag(s, _handle, px) {
    const [p] = planes(s, compile(s.f), compile(s.g));
    return { ...s, x: Math.min(s.right, Math.max(s.left, snap(p.toX(px), p))) };
  },
  start: (s) => (s.x >= s.right - (s.right - s.left) / 200 ? { ...s, x: s.left } : s),
  step(s, dt) {
    const x = s.x + ((s.right - s.left) / 9) * dt;
    return x >= s.right ? { state: { ...s, x: s.right }, done: true } : { state: { ...s, x }, done: false };
  },
};
