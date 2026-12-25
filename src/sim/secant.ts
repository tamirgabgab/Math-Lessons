import { axes, clipped, compile, curve, plane, rounded, slopeAt, snap, throughPoint, type Plane } from "./plane";
import { dot, formula, INK, line, text, type P } from "./svg";
import type { Sim } from "./types";

type State = { latex: string; x0: number; h: number; left: number; right: number; tangent: boolean };

/** Close enough that the picture can't be told from the tangent. */
const TINY = 0.001;
const view = (s: State): Plane => plane(compile(s.latex).f, s.left, s.right);

export const secant: Sim<State> = {
  id: "secant",
  title: "מחותך למשיק",
  about: "הנקודה Q מתקרבת אל P, והשיפוע של החותך הופך לנגזרת",
  play: "מקרב את Q אל P",
  initial: { latex: "f(x)=x^2", x0: 1, h: 1.5, left: -2, right: 4, tangent: false },
  draw(s) {
    const c = compile(s.latex);
    const p = view(s);
    const [x1, x2] = [s.x0, s.x0 + s.h];
    const [y1, y2] = [c.f(x1), c.f(x2)];
    const [a, b]: P[] = [[p.X(x1), p.Y(y1)], [p.X(x2), p.Y(y2)]];
    const slope = (y2 - y1) / s.h;
    const derivative = slopeAt(c, x1);
    const ok = Number.isFinite(y1) && Number.isFinite(y2);
    const near = Math.abs(b[0] - a[0]) < 14;
    const labels = ok
      ? [
          text(a[0] - 14, a[1] - 16, "P", { size: 20, bold: true }),
          ...(near ? [] : [
            text(b[0] + 14, b[1] - 16, "Q", { size: 20, bold: true, color: INK.red }),
            line(a, [b[0], a[1]], { color: INK.soft, dashed: true, width: 1.5 }), line([b[0], a[1]], b, { color: INK.soft, dashed: true, width: 1.5 }),
            text((a[0] + b[0]) / 2, a[1] + (y2 >= y1 ? 14 : -14), "h", { size: 16, color: INK.soft }),
          ]),
        ]
      : [];
    return {
      svg: [
        axes(p),
        clipped([
          curve(c.f, p),
          s.tangent && derivative !== null ? throughPoint([x1, y1], derivative, p, INK.green, true) : "",
          ok ? throughPoint([x1, y1], slope, p, INK.red) : "",
        ].join("")),
        ...labels,
        ok ? dot(a, INK.line) : "",
        formula(34, 20, c.latex, INK.blue, 19),
      ].join(""),
      handles: [
        // Q is on top, because it is the one that gets close to P
        { id: "p", label: "הנקודה P", x: a[0], y: ok ? a[1] : p.Y(0), color: INK.line },
        { id: "q", label: "הנקודה Q", x: b[0], y: ok ? b[1] : p.Y(0), color: INK.red },
      ],
      facts: [
        { id: "h", label: "המרחק h", value: rounded(s.h) },
        { id: "slope", label: "שיפוע החותך PQ", value: ok ? rounded(slope) : "לא מוגדר" },
        { id: "derivative", label: "הנגזרת בנקודה P", value: derivative === null ? "לא קיימת" : rounded(derivative) },
      ],
      ...(ok ? {} : { note: "הפונקציה לא מוגדרת באחת הנקודות. אפשר לגרור אותן למקום אחר." }),
    };

  },
  controls: (s) => [
    { kind: "choice", label: "Q מתקרבת", value: s.h > 0 ? "right" : "left", options: [["right", "מימין"], ["left", "משמאל"]], set: (v) => ({ ...s, h: (v === "right" ? 1 : -1) * Math.max(Math.abs(s.h), (s.right - s.left) / 4) }) },
    { kind: "check", label: "הצג את המשיק", value: s.tangent, set: (tangent) => ({ ...s, tangent }) },
  ],
  drag(s, handle, px) {
    const p = view(s);
    const x = Math.min(s.right, Math.max(s.left, snap(p.toX(px), p)));
    if (handle === "p") return { ...s, x0: x, h: Math.abs(s.h) < p.step / 10 ? Math.sign(s.h) * (p.step / 10) : s.h };
    const h = Number((x - s.x0).toPrecision(10));
    return { ...s, h: Math.abs(h) < p.step / 20 ? (Math.sign(s.h) || 1) * TINY : h };
  },
  start: (s) => (Math.abs(s.h) <= TINY * 1.01 ? { ...s, h: Math.sign(s.h) * ((s.right - s.left) / 4) } : s),
  step(s, dt) {
    const h = s.h * Math.exp(-1.1 * dt);
    const done = Math.abs(h) <= TINY;
    return { state: { ...s, h: done ? Math.sign(s.h) * TINY : h }, done };
  },
};
