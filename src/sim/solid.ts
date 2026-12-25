import { nice } from "../draw/nice";
import { quad } from "../analysis/quadrature";
import { compile, niceStep, rounded, type Fn } from "./plane";
import { formula, INK, line, poly, text, type P } from "./svg";
import type { Sim } from "./types";

type State = { latex: string; a: number; b: number; x: number; turn: number; disk: boolean };

/** The volume of the turned region, or null when it can't be found. */
export function volume(f: Fn, a: number, b: number): number | null {
  if (!Array.from({ length: 201 }, (_, i) => f(a + ((b - a) * i) / 200)).every(Number.isFinite)) return null;
  const v = Math.PI * quad((x) => f(x) ** 2, a, b);
  return Number.isFinite(v) ? v : null;
}

const LEFT = 90, RIGHT = 550, AXIS = 195, TALL = 140;
/** A circle around the axis is seen as a narrow ellipse. */
const FLAT = 0.26;
const exact = (v: number) => { const n = nice(v); return n.exact ? n.text : rounded(v); };

export const solid: Sim<State> = {
  id: "solid",
  title: "נפח גוף סיבוב",
  about: "השטח שמתחת לגרף מסתובב סביב ציר x ויוצר גוף",
  play: "מסובב את השטח סביב הציר",
  initial: { latex: "f(x)=\\sqrt{x}", a: 0, b: 4, x: 2, turn: 360, disk: true },
  draw(s) {
    const c = compile(s.latex);
    const V = volume(c.f, s.a, s.b);
    const name = formula(34, 16, c.latex, INK.line, 19);
    if (V === null) return { svg: name, handles: [], facts: [], note: "הפונקציה לא מוגדרת בכל הקטע, ולכן אי אפשר לסובב אותה." };
    const N = 80;
    // closer together near the ends, where a root rises steeply
    const xs = Array.from({ length: N + 1 }, (_, i) => s.a + ((s.b - s.a) * (1 - Math.cos((Math.PI * i) / N))) / 2);
    const top = Math.max(1e-9, ...xs.map((x) => Math.abs(c.f(x))));
    const X = (x: number) => LEFT + ((x - s.a) / (s.b - s.a)) * (RIGHT - LEFT);
    const R = (y: number) => (y / top) * TALL;
    /** The point (x, f(x)) after turning by t degrees. */
    const spot = (x: number, t: number, y = c.f(x)): P => [X(x) + FLAT * R(y) * Math.sin((t * Math.PI) / 180), AXIS - R(y) * Math.cos((t * Math.PI) / 180)];
    const ring = (x: number, from: number, to: number) => Array.from({ length: 41 }, (_, i) => spot(x, from + ((to - from) * i) / 40));
    const x = Math.min(s.b, Math.max(s.a, s.x));
    const r = Math.abs(c.f(x));
    const turned = Math.min(360, Math.max(0, s.turn));
    const slices = Math.ceil(turned / 15);
    const step = niceStep(s.b - s.a, 6);
    const ticks: number[] = [];
    for (let k = Math.ceil(s.a / step - 1e-9); k * step <= s.b + 1e-9; k++) ticks.push(Number((k * step).toPrecision(8)));
    return {
      svg: [
        // the far side first: each strip is the curve between two close angles
        ...Array.from({ length: slices }, (_, i) => [i * 15, Math.min(turned, (i + 1) * 15)] as const)
          .sort((p, q) => Math.sin((p[0] * Math.PI) / 180) - Math.sin((q[0] * Math.PI) / 180))
          .map(([from, to]) => poly([...xs.map((v) => spot(v, from)), ...[...xs].reverse().map((v) => spot(v, to))], { color: "none", fill: INK.blue, opacity: 0.11 }, true)),
        ...(turned > 0 ? [s.a, (s.a + s.b) / 2, s.b].map((v) => poly(ring(v, 0, turned), { color: INK.blue, width: 1.4 })) : []),
        poly([[X(s.a), AXIS], ...xs.map((v) => spot(v, 0)), [X(s.b), AXIS]], { color: "none", fill: INK.green, opacity: 0.25 }, true),
        turned > 0 && turned < 360 ? poly([[X(s.a), AXIS], ...xs.map((v) => spot(v, turned)), [X(s.b), AXIS]], { color: INK.blue, fill: INK.blue, opacity: 0.2, width: 1.5 }, true) : "",
        turned >= 180 ? poly(xs.map((v) => spot(v, 180)), { color: INK.blue, width: 1.8 }) : "",
        line([30, AXIS], [612, AXIS], { color: INK.soft, width: 1.5 }),
        ...ticks.flatMap((v) => [line([X(v), AXIS - 4], [X(v), AXIS + 4], { color: INK.soft, width: 1.5 }), text(X(v), AXIS + 17, String(v), { size: 13, color: INK.soft })]),
        poly(xs.map((v) => spot(v, 0)), { color: INK.line, width: 3 }),
        ...(s.disk ? [poly(ring(x, 0, 360), { color: INK.red, fill: INK.red, opacity: 0.22, width: 2.5 }, true), line([X(x), AXIS], spot(x, 0), { color: INK.red, width: 3 }), text(X(x) - 14, AXIS - R(c.f(x)) / 2, "r", { size: 18, bold: true, color: INK.red })] : []),
        text(622, AXIS, "x", { size: 17, color: INK.soft }),
        name,
      ].join(""),
      handles: s.disk ? [{ id: "x", label: "מקום הדיסקה", x: X(x), y: AXIS, color: INK.red }] : [],
      facts: [
        ...(s.disk ? [{ id: "r", label: `הרדיוס ב-x = ${rounded(x)}`, value: exact(r) }, { id: "disk", label: "שטח הדיסקה πr²", value: exact(Math.PI * r * r) }] : []),
        { id: "V", label: "הנפח π∫f²dx", value: exact(V) },
      ],
    };
  },
  controls: (s) => [
    { kind: "slider", label: "זווית הסיבוב", value: s.turn, text: `${Math.round(s.turn)}°`, min: 0, max: 360, step: 5, set: (turn) => ({ ...s, turn }) },
    { kind: "check", label: "הצג דיסקה", value: s.disk, set: (disk) => ({ ...s, disk }) },
  ],
  drag: (s, _, px) => ({ ...s, x: Number(Math.min(s.b, Math.max(s.a, s.a + ((px - LEFT) / (RIGHT - LEFT)) * (s.b - s.a))).toPrecision(3)) }),
  start: (s) => (s.turn >= 360 ? { ...s, turn: 0 } : s),
  step(s, dt) {
    const turn = s.turn + 75 * dt;
    return turn >= 360 ? { state: { ...s, turn: 360 }, done: true } : { state: { ...s, turn }, done: false };
  },
};
