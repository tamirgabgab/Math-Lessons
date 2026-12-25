import { normalCdf } from "../stats/special";
import { rounded } from "./plane";
import { INK, line, poly, text, type P } from "./svg";
import type { Sim } from "./types";

/** The ends are kept in standard deviations, so changing μ or σ moves the axis under the same picture. */
type State = { mean: number; sd: number; z1: number; z2: number; kind: string };

const EDGE = 3.8;
const [L, R, FLOOR, TALL] = [30, 610, 300, 245];
const X = (z: number) => L + ((z + EDGE) / (2 * EDGE)) * (R - L);
const Y = (z: number) => FLOOR - TALL * Math.exp((-z * z) / 2);
const value = (s: State, z: number) => Number((s.mean + z * s.sd).toFixed(4));

export function normalArea(s: Pick<State, "z1" | "z2" | "kind">): number {
  if (s.kind === "below") return normalCdf(s.z1);
  if (s.kind === "above") return normalCdf(-s.z1);
  const inside = normalCdf(s.z2) - normalCdf(s.z1);
  return s.kind === "outside" ? 1 - inside : inside;
}

export const normalSim: Sim<State> = {
  id: "normal",
  title: "שטחים בהתפלגות נורמלית",
  about: "גוררים את הגבולות ורואים את השטח, את ציון התקן ואת ההסתברות",
  play: "מזיז את הגבול ימינה",
  initial: { mean: 100, sd: 15, z1: -1, z2: 1, kind: "between" },
  draw(s, shown) {
    const two = s.kind === "between" || s.kind === "outside";
    const areas: [number, number][] = s.kind === "below" ? [[-EDGE, s.z1]] : s.kind === "above" ? [[s.z1, EDGE]] : s.kind === "outside" ? [[-EDGE, s.z1], [s.z2, EDGE]] : [[s.z1, s.z2]];
    const strip = ([from, to]: [number, number]): P[] => [[X(from), FLOOR], ...Array.from({ length: 81 }, (_, i) => { const z = from + ((to - from) * i) / 80; return [X(z), Y(z)] as const; }), [X(to), FLOOR]];
    const p = normalArea(s);
    const [a, b] = [value(s, s.z1), value(s, s.z2)];
    const event = s.kind === "below" ? `P(X ≤ ${a})` : s.kind === "above" ? `P(X ≥ ${a})` : s.kind === "outside" ? `P(X ≤ ${a}) + P(X ≥ ${b})` : `P(${a} ≤ X ≤ ${b})`;
    const middle = s.kind === "between" ? (s.z1 + s.z2) / 2 : null;
    return {
      svg: [
        ...areas.map((area) => poly(strip(area), { color: "none", fill: INK.blue, opacity: 0.3 }, true)),
        poly(Array.from({ length: 241 }, (_, i) => { const z = -EDGE + (2 * EDGE * i) / 240; return [X(z), Y(z)] as const; }), { color: INK.line, width: 3 }),
        line([L - 8, FLOOR], [R + 8, FLOOR], { color: INK.soft, width: 1.5 }),
        line([X(0), FLOOR], [X(0), Y(0)], { color: INK.soft, dashed: true, width: 1.5 }),
        ...[-3, -2, -1, 0, 1, 2, 3].flatMap((z) => [line([X(z), FLOOR - 4], [X(z), FLOOR + 4], { color: INK.soft, width: 1.5 }), text(X(z), FLOOR + 22, String(value(s, z)), { size: 14 }), text(X(z), FLOOR + 44, z === 0 ? "z = 0" : String(z), { size: 13, color: INK.soft })]),
        ...[s.z1, ...(two ? [s.z2] : [])].map((z) => line([X(z), FLOOR], [X(z), Y(z)], { color: INK.red, width: 2.5 })),
        shown("p") && middle !== null && s.z2 - s.z1 > 0.7 ? text(X(middle), 235, rounded(p, 4), { size: 21, bold: true, color: INK.blue }) : "",
        text(L, 26, event, { size: 19, bold: true, anchor: "start" }),
      ].join(""),
      handles: [
        { id: "z1", label: two ? "הגבול השמאלי" : "הגבול", x: X(s.z1), y: FLOOR, color: INK.red },
        ...(two ? [{ id: "z2", label: "הגבול הימני", x: X(s.z2), y: FLOOR, color: INK.red }] : []),
      ],
      facts: [
        { id: "z", label: two ? "ציוני התקן" : "ציון התקן", value: two ? `${rounded(s.z1, 2)} , ${rounded(s.z2, 2)}` : rounded(s.z1, 2) },
        { id: "p", label: "ההסתברות", value: rounded(p, 4) },
        { id: "rest", label: "המשלים", value: rounded(1 - p, 4) },
      ],
    };
  },
  controls: (s) => [
    { kind: "choice", label: "השטח", value: s.kind, options: [["between", "בין שני ערכים"], ["below", "עד ערך"], ["above", "מערך ומעלה"], ["outside", "מחוץ לשני ערכים"]], set: (kind) => ({ ...s, kind }) },
    { kind: "slider", label: "הממוצע μ", value: s.mean, text: String(s.mean), min: -100, max: 200, step: 1, set: (mean) => ({ ...s, mean }) },
    { kind: "slider", label: "סטיית התקן σ", value: s.sd, text: String(s.sd), min: 0.5, max: 50, step: 0.5, set: (sd) => ({ ...s, sd }) },
    { kind: "button", label: "±1σ", apply: () => ({ ...s, kind: "between", z1: -1, z2: 1 }) },
    { kind: "button", label: "±2σ", apply: () => ({ ...s, kind: "between", z1: -2, z2: 2 }) },
  ],
  drag(s, handle, x) {
    const z = Math.min(3.6, Math.max(-3.6, Math.round((((x - L) / (R - L)) * 2 * EDGE - EDGE) * 20) / 20));
    if (handle === "z2") return { ...s, z2: Math.max(z, s.z1 + 0.05) };
    return { ...s, z1: s.kind === "between" || s.kind === "outside" ? Math.min(z, s.z2 - 0.05) : z };
  },
  start: (s) => (s.kind === "between" || s.kind === "outside" ? (s.z2 >= 3.59 ? { ...s, z2: s.z1 + 0.05 } : s) : s.z1 >= 3.59 ? { ...s, z1: -3.6 } : s),
  step(s, dt) {
    const key = s.kind === "between" || s.kind === "outside" ? "z2" : "z1";
    const z = s[key] + 0.7 * dt;
    return { state: { ...s, [key]: Math.min(3.6, z) }, done: z >= 3.6 };
  },
};
