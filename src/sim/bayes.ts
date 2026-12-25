import { rounded } from "./plane";
import { INK, line, rect, text } from "./svg";
import type { Sim } from "./types";

type State = { a: number; b1: number; b0: number; up: boolean };

const Q = { x: 60, y: 40, size: 300 };
const clean = (v: number, digits = 4) => rounded(v, digits);
const limit = (v: number, lo = 0.01, hi = 0.99) => Math.min(hi, Math.max(lo, Number(v.toFixed(2))));

export function bayes({ a, b1, b0 }: Pick<State, "a" | "b1" | "b0">) {
  const both = a * b1;
  const other = (1 - a) * b0;
  return { both, other, b: both + other, posterior: both + other > 0 ? both / (both + other) : null };
}

export const bayesSim: Sim<State> = {
  id: "bayes",
  title: "בייס כשטח",
  about: "ההסתברויות הן שטחים בריבוע, והמותנית היא החלק של A מתוך השטח הצבוע",
  play: "משנה את P(A)",
  initial: { a: 0.3, b1: 0.8, b0: 0.25, up: true },
  draw(s, shown) {
    const r = bayes(s);
    const cut = Q.x + Q.size * s.a;
    const bottom = Q.y + Q.size;
    const [h1, h0] = [Q.size * s.b1, Q.size * s.b0];
    const X0 = 410, wide = 190;
    // what is left when only B is kept, stretched over one bar
    const part = r.posterior === null ? 0 : r.posterior * wide;
    return {
      svg: [
        rect(Q.x, bottom - h1, cut - Q.x, h1, { color: "none", fill: INK.red, opacity: 0.4 }),
        rect(cut, bottom - h0, Q.x + Q.size - cut, h0, { color: "none", fill: INK.blue, opacity: 0.35 }),
        rect(Q.x, Q.y, Q.size, Q.size, { color: INK.line, width: 2 }),
        line([cut, Q.y], [cut, bottom], { color: INK.line, width: 2 }),
        line([Q.x, bottom - h1], [cut, bottom - h1], { color: INK.red, width: 2.5 }), line([cut, bottom - h0], [Q.x + Q.size, bottom - h0], { color: INK.blue, width: 2.5 }),
        text((Q.x + cut) / 2, Q.y - 16, "A", { size: 20, bold: true }), text((cut + Q.x + Q.size) / 2, Q.y - 16, "Ā", { size: 20, bold: true }),
        s.a > 0.12 && s.b1 > 0.1 ? text((Q.x + cut) / 2, bottom - h1 / 2, "A∩B", { size: 16 }) : "",
        s.a < 0.88 && s.b0 > 0.1 ? text((cut + Q.x + Q.size) / 2, bottom - h0 / 2, "Ā∩B", { size: 16 }) : "",
        text(X0 + wide / 2, 118, "רק מה שבתוך B:", { size: 17 }),
        rect(X0, 140, part, 46, { color: "none", fill: INK.red, opacity: 0.4 }), rect(X0 + part, 140, wide - part, 46, { color: "none", fill: INK.blue, opacity: 0.35 }),
        rect(X0, 140, wide, 46, { color: INK.line, width: 2 }), line([X0 + part, 140], [X0 + part, 186], { width: 2 }),
        text(X0 + part / 2, 204, "A", { size: 17, color: INK.red }), part < wide - 14 ? text(X0 + part + (wide - part) / 2, 204, "Ā", { size: 17, color: INK.blue }) : "",
        shown("posterior") && r.posterior !== null ? text(X0 + wide / 2, 240, `P(A|B) ${clean(r.posterior, 3).replace(/^(?!≈)/, "= ")}`, { size: 19, bold: true }) : "",
      ].join(""),
      handles: [
        { id: "a", label: "ההסתברות של A", x: cut, y: Q.y, color: INK.line },
        { id: "b1", label: "ההסתברות של B בהינתן A", x: Q.x, y: bottom - h1, color: INK.red },
        { id: "b0", label: "ההסתברות של B בהינתן שלא A", x: Q.x + Q.size, y: bottom - h0, color: INK.blue },
      ],
      facts: [
        { id: "both", label: "P(A∩B)", value: clean(r.both) },
        { id: "b", label: "P(B)", value: clean(r.b) },
        { id: "posterior", label: "P(A|B)", value: r.posterior === null ? "לא מוגדר" : clean(r.posterior) },
      ],
    };
  },
  controls: (s) => [
    { kind: "slider", label: "P(A)", value: s.a, text: String(limit(s.a, 0, 1)), min: 0.01, max: 0.99, step: 0.01, set: (a) => ({ ...s, a: limit(a) }) },
    { kind: "slider", label: "P(B|A)", value: s.b1, text: String(s.b1), min: 0, max: 1, step: 0.01, set: (b1) => ({ ...s, b1: limit(b1, 0, 1) }) },
    { kind: "slider", label: "P(B|Ā)", value: s.b0, text: String(s.b0), min: 0, max: 1, step: 0.01, set: (b0) => ({ ...s, b0: limit(b0, 0, 1) }) },
    { kind: "button", label: "דוגמה: בדיקה למחלה נדירה", apply: () => ({ ...s, a: 0.01, b1: 0.95, b0: 0.05 }) },
    { kind: "button", label: "דוגמה: מאורעות בלתי תלויים", apply: () => ({ ...s, a: 0.4, b1: 0.6, b0: 0.6 }) },
  ],
  drag(s, handle, x, y) {
    if (handle === "a") return { ...s, a: limit((x - Q.x) / Q.size) };
    const v = limit((Q.y + Q.size - y) / Q.size, 0, 1);
    return handle === "b1" ? { ...s, b1: v } : handle === "b0" ? { ...s, b0: v } : s;
  },
  step(s, dt) {
    const a = s.a + (s.up ? 0.15 : -0.15) * dt;
    return { state: a >= 0.99 || a <= 0.01 ? { ...s, a: Math.min(0.99, Math.max(0.01, a)), up: !s.up } : { ...s, a }, done: false };
  },
};
