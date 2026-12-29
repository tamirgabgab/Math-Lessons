import { pickExample, type Example } from "./examples";
import { axes, clipped, curve, exactly, planeOf, rounded, type Box, type Fn, type Plane } from "./plane";
import { dot, INK, line, ltr, text } from "./svg";
import type { Fact, Sim } from "./types";

/** Two waves on one string: the sum at every place is y₁ + y₂. The speed of both is 1 m/s, so a wave of f Hz is 1/f metres long. */
type State = { f1: number; A1: number; p1: number; f2: number; A2: number; p2: number; back: boolean; axis: string; x: number; t: number; hull: boolean };

const COLORS = [INK.blue, INK.green, INK.red];
export const LONG = 4; // metres in the picture, and seconds
const SLOW = 4;
const box = (y: number, h: number): Box => ({ x: 44, y, w: 584, h });
/** One scale for all three, so that the sum is seen as a sum. */
const ROWS = [planeOf(0, LONG, -2, 2, box(6, 84)), planeOf(0, LONG, -2, 2, box(98, 84)), planeOf(0, LONG, -4.1, 4.1, box(196, 172))];

const alike = { f1: 1, A1: 1, p1: 0, f2: 1, A2: 1, back: false, axis: "x" };
const EXAMPLES: Example<State>[] = [
  { title: "התאבכות בונה: אותו מופע", state: { ...alike, p2: 0 } },
  { title: "התאבכות הורסת: הפרש מופע של 180°", state: { ...alike, p2: 180 } },
  { title: "התאבכות חלקית: הפרש מופע של 90°", state: { ...alike, p2: 90 } },
  { title: "משרעות שונות במופע הפוך", state: { ...alike, A2: 0.5, p2: 180 } },
  { title: "פעימות: תדירויות קרובות", state: { f1: 5, A1: 1, p1: 0, f2: 6, A2: 1, p2: 0, back: false, axis: "t" } },
  { title: "גל עומד: שני גלים מנוגדים", state: { ...alike, p2: 0, back: true } },
  { title: "כמעט גל עומד: משרעות שונות", state: { ...alike, A2: 0.5, p2: 0, back: true } },
];

const TAU = 2 * Math.PI;
const rad = (deg: number) => (deg * Math.PI) / 180;
export const first = (s: State, x: number, t: number) => s.A1 * Math.sin(TAU * s.f1 * (x - t) + rad(s.p1));
export const second = (s: State, x: number, t: number) => s.A2 * Math.sin(TAU * s.f2 * (x + (s.back ? t : -t)) + rad(s.p2));
/** How high the sum goes at a place, around a moment. null when it isn't one slow curve. */
export function hull(s: State, x: number, t: number): number | null {
  if (s.back && s.f1 !== s.f2) return null;
  // the angle between the two waves, as two arrows that turn
  const angle = s.back ? Math.PI - (2 * TAU * s.f1 * x + rad(s.p1 + s.p2)) : TAU * (s.f2 - s.f1) * (x - t) + rad(s.p2 - s.p1);
  return Math.sqrt(Math.max(0, s.A1 ** 2 + s.A2 ** 2 + 2 * s.A1 * s.A2 * Math.cos(angle)));
}
/** Where a standing wave never moves. */
export function nodes(s: State): number[] {
  if (!s.back || s.f1 !== s.f2 || s.A1 !== s.A2) return [];
  const from = -(s.p1 + s.p2) / 720 / s.f1;
  return Array.from({ length: 2 * s.f1 * LONG + 5 }, (_, m) => from + m / (2 * s.f1)).filter((x) => x > -1e-9 && x <= LONG + 1e-9);
}
/** "+ 45°" */
const shift = (deg: number) => { const d = ((deg % 360) + 360) % 360; return d ? ` + ${d}°` : ""; };

function factsOf(s: State): Fact[] {
  const same = s.A1 === s.A2;
  const two = exactly(2 * s.A1);
  const mean = shift((s.p1 + s.p2) / 2);
  if (s.f1 === s.f2 && !s.back) {
    const top = hull(s, 0, 0)!;
    const kind = Math.abs(top - s.A1 - s.A2) < 1e-9 ? "בונה: המשרעות מתחברות" : Math.abs(top - Math.abs(s.A1 - s.A2)) < 1e-9 ? (top < 1e-9 ? "הורסת: הגלים מבטלים זה את זה" : "הורסת: המשרעות נחסרות") : "חלקית";
    return [
      { id: "kind", label: "ההתאבכות", value: kind },
      { id: "top", label: "המשרעת של הסכום", value: exactly(top) },
      ...(same ? [{ id: "sum", label: "הסכום", value: ltr(`2A·cos(Δφ/2)·sin(kx − ωt + φ),  2A = ${two},  Δφ/2 = ${(s.p2 - s.p1) / 2}°`) }] : []),
    ];
  }
  if (!s.back) return [
    { id: "beats", label: "תדירות הפעימות", value: ltr(`|f₁ − f₂| = ${rounded(Math.abs(s.f1 - s.f2))} Hz`) },
    { id: "range", label: "המשרעת של הסכום", value: `משתנה בין ${exactly(Math.abs(s.A1 - s.A2))} ל־${exactly(s.A1 + s.A2)}` },
    ...(same ? [{ id: "sum", label: "התדירות של הגל שבתוך המעטפת", value: ltr(`(f₁ + f₂)/2 = ${rounded((s.f1 + s.f2) / 2)} Hz`) }] : []),
  ];
  if (s.f1 !== s.f2) return [{ id: "kind", label: "האם זה גל עומד?", value: "לא: התדירויות שונות, ולכן אין נקודות שנשארות במקום" }];
  return [
    { id: "kind", label: "האם זה גל עומד?", value: same ? "כן: כל נקודה עולה ויורדת במשרעת משלה, והגל לא מתקדם" : "לא לגמרי: המשרעות שונות, ולכן אין נקודה שלא זזה" },
    { id: "far", label: same ? "המרחק בין שני צמתים" : "המרחק בין שתי נקודות עם משרעת קטנה", value: ltr(`λ/2 = ${exactly(1 / (2 * s.f1))} m`) },
    { id: "here", label: `המשרעת בנקודה x = ${rounded(s.x, 2)}`, value: exactly(hull(s, s.x, 0)!) },
    ...(same ? [{ id: "sum", label: "הסכום", value: ltr(`${two}·sin(kx${mean})·cos(ωt${shift((s.p2 - s.p1) / 2)})`) }] : []),
  ];
}

/** A sine has no jumps, and looking for them takes most of the time of a frame. */
const wave = (f: Fn, p: Plane, color: string) => curve(f, p, color, p.left, p.right, true);
const number = (label: string, value: number, unit: string, min: number, max: number, step: number, set: (v: number) => State) => ({ kind: "slider" as const, label, value, text: `${value}${unit}`, min, max, step, set });

export const waves: Sim<State> = {
  id: "waves",
  title: "חיבור של שני גלים",
  about: "בכל נקודה ובכל רגע הגובה של הסכום הוא y₁ + y₂. כך נוצרים התאבכות, פעימות וגל עומד",
  play: "הזמן מתקדם, לאט פי 4 מהמציאות",
  initial: { ...alike, p2: 90, x: 0.6, t: 0, hull: true },
  draw(s) {
    const inTime = s.axis === "t";
    const at = (f: (s: State, x: number, t: number) => number): Fn => (u) => (inTime ? f(s, s.x, u) : f(s, u, s.t));
    const [one, two] = [at(first), at(second)];
    const sum: Fn = (u) => one(u) + two(u);
    const [p, q, r] = ROWS;
    const now = inTime ? s.t : s.x;
    const X = p.X(now);
    const top = hull(s, 0, 0) === null || !s.hull ? null : at((a, x, t) => hull(a, x, t)!);
    const dots = [one, two, sum].map((f, i) => dot([X, ROWS[i].Y(f(now))], COLORS[i]));
    return {
      svg: [
        ...ROWS.map((row, i) => axes(row, i < 2 ? 2 : 4)),
        line([X, p.box.y], [X, r.box.y + r.box.h], { color: INK.soft, width: 1.5, dashed: true }),
        clipped(wave(one, p, INK.blue), p.box), clipped(wave(two, q, INK.green), q.box),
        top ? clipped([1, -1].map((k) => wave((u) => k * top(u), r, INK.orange).replace('stroke-width="3"', 'stroke-width="2" stroke-dasharray="6 6"')).join(""), r.box) : "",
        clipped(wave(sum, r, INK.red), r.box),
        ...(inTime ? [] : nodes(s).map((x) => dot([r.X(x), r.Y(0)], INK.line, 4))),
        ...dots,
        ...["y₁", "y₂", "y₁+y₂"].map((name, i) => text(20, ROWS[i].box.y + 14, name, { size: i < 2 ? 18 : 14, bold: true, color: COLORS[i] })),
        text(622, 372, inTime ? "t (s)" : "x (m)", { size: 14, color: INK.soft, anchor: "end" }),
        text(622, 190, inTime ? ltr(`x = ${rounded(s.x, 2)} m`) : ltr(`t = ${s.t.toFixed(2)} s`), { size: 14, color: INK.soft, anchor: "end" }),
      ].join(""),
      handles: [{ id: "p", label: inTime ? "הרגע t" : "הנקודה x", x: X, y: r.box.y + r.box.h - 6, color: INK.line }],
      facts: factsOf(s),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["f1", "A1", "p1", "f2", "A2", "p2", "back"], "גלים שלי"),
    { kind: "tools", label: "הציר", value: s.axis, options: [["x", "כל המיתר ברגע אחד"], ["t", "נקודה אחת לאורך הזמן"]], set: (axis) => ({ ...s, axis }) },
    number("תדירות f₁", s.f1, " Hz", 0.5, 8, 0.25, (f1) => ({ ...s, f1 })),
    number("משרעת A₁", s.A1, "", 0.25, 2, 0.25, (A1) => ({ ...s, A1 })),
    number("מופע φ₁", s.p1, "°", 0, 360, 15, (p1) => ({ ...s, p1 })),
    number("תדירות f₂", s.f2, " Hz", 0.5, 8, 0.25, (f2) => ({ ...s, f2 })),
    number("משרעת A₂", s.A2, "", 0.25, 2, 0.25, (A2) => ({ ...s, A2 })),
    number("מופע φ₂", s.p2, "°", 0, 360, 15, (p2) => ({ ...s, p2 })),
    { kind: "check", label: "הגל השני הולך שמאלה", value: s.back, set: (back) => ({ ...s, back }) },
    { kind: "check", label: "המעטפת של הסכום", value: s.hull, set: (hull) => ({ ...s, hull }) },
  ],
  drag(s, _, x) {
    const u = Math.min(LONG, Math.max(0, Math.round(ROWS[2].toX(x) * 40) / 40));
    return s.axis === "t" ? { ...s, t: u } : { ...s, x: u };
  },
  start: (s) => (s.t >= LONG ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = s.t + dt / SLOW;
    return t >= LONG ? { state: { ...s, t: LONG }, done: true } : { state: { ...s, t }, done: false };
  },
};
