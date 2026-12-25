import { angleOf, arc, at, circle, dot, INK, line, norm, text, type P } from "./svg";
import type { Sim } from "./types";

type State = { a: number; b: number; p: number; dir: number; radius: boolean };

const O: P = [320, 194];
const R = 150;
/** Points don't come closer than this, in degrees. */
const GAP = 10;
const apart = (x: number, y: number) => Math.min(norm(x - y), norm(y - x));

/** The arc that the angle at P rests on: where it starts, and its size (= the central angle). */
export function restingArc({ a, b, p }: Pick<State, "a" | "b" | "p">): { from: number; sweep: number } {
  const ab = norm(b - a);
  return norm(p - a) < ab ? { from: b, sweep: 360 - ab } : { from: a, sweep: ab };
}

const degrees = (v: number) => `${Number(v.toFixed(1))}°`;

export const inscribed: Sim<State> = {
  id: "inscribed",
  title: "זווית היקפית ומרכזית",
  about: "גוררים את הנקודות על המעגל ורואים שההיקפית היא תמיד חצי מהמרכזית",
  play: "מזיז את P על המעגל",
  initial: { a: 215, b: 325, p: 105, dir: 1, radius: false },
  draw(s, shown) {
    const [A, B, C] = [at(O, R, s.a), at(O, R, s.b), at(O, R, s.p)];
    const { from, sweep } = restingArc(s);
    const start = at(O, R, from);
    // seen from P, the arc covers half of its size
    const seen = angleOf(C, start);
    const name = (p: P, value: string) => {
      const d = angleOf(O, p);
      const q = at(O, R + 24, d);
      return text(q[0], q[1], value, { size: 21, bold: true });
    };
    const mark = (c: P, r: number, dir: number, value: string, color: string) => {
      const q = at(c, r, dir);
      return text(q[0], q[1], value, { size: 18, color });
    };
    const helper = s.radius ? [line(C, at(O, R, s.p + 180), { color: INK.purple, dashed: true, width: 1.8 })] : [];
    return {
      svg: [
        circle(O, R),
        arc(O, R, from, sweep, { color: INK.green, width: 6 }),
        ...helper,
        arc(O, 30, from, sweep, { color: INK.blue, fill: INK.blue, opacity: 0.18, width: 2 }, true),
        arc(C, 38, seen, sweep / 2, { color: INK.red, fill: INK.red, opacity: 0.18, width: 2 }, true),
        line(O, A, { color: INK.blue, width: 2.5 }), line(O, B, { color: INK.blue, width: 2.5 }),
        line(C, A, { color: INK.red, width: 2.5 }), line(C, B, { color: INK.red, width: 2.5 }),
        dot(O), name(A, "A"), name(B, "B"), name(C, "P"),
        text(O[0], O[1] + (norm(from + sweep / 2) < 180 ? 18 : -18), "O", { size: 18 }),
        mark(O, 54, from + sweep / 2, shown("central") ? degrees(sweep) : "β", INK.blue),
        mark(C, 62, seen + sweep / 4, shown("inscribed") ? degrees(sweep / 2) : "α", INK.red),
      ].join(""),
      handles: [
        { id: "a", label: "הנקודה A", x: A[0], y: A[1], color: INK.green },
        { id: "b", label: "הנקודה B", x: B[0], y: B[1], color: INK.green },
        { id: "p", label: "הנקודה P", x: C[0], y: C[1], color: INK.red },
      ],
      facts: [
        { id: "central", label: "הזווית המרכזית β", value: degrees(sweep) },
        { id: "inscribed", label: "הזווית ההיקפית α", value: degrees(sweep / 2) },
        { id: "relation", label: "הקשר ביניהן", value: "β = 2α" },
      ],
    };
  },
  controls: (s) => [
    { kind: "button", label: "AB קוטר", apply: () => { const b = norm(s.a + 180); return { ...s, b, p: Math.min(apart(s.p, s.a), apart(s.p, b)) < GAP ? norm(s.a + 250) : s.p }; } },
    { kind: "button", label: "P לקשת השנייה", apply: () => ({ ...s, p: norm(s.a + (norm(s.p - s.a) < norm(s.b - s.a) ? (norm(s.b - s.a) + 360) / 2 : norm(s.b - s.a) / 2)) }) },
    { kind: "check", label: "קוטר עזר להוכחה", value: s.radius, set: (radius) => ({ ...s, radius }) },
  ],
  drag(s, handle, x, y) {
    const deg = norm(Math.round(angleOf(O, [x, y])));
    const others = { a: [s.b, s.p], b: [s.a, s.p], p: [s.a, s.b] }[handle];
    return !others || others.some((o) => apart(o, deg) < GAP) ? s : { ...s, [handle]: deg };
  },
  step(s, dt) {
    const p = norm(s.p + s.dir * 40 * dt);
    const next = s.dir > 0 ? [s.a, s.b].some((o) => norm(o - p) < GAP || norm(p - o) < 1) : [s.a, s.b].some((o) => norm(p - o) < GAP || norm(o - p) < 1);
    return { state: next ? { ...s, dir: -s.dir } : { ...s, p }, done: false };
  },
};
