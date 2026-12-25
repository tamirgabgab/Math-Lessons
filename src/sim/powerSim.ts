import { normalCdf } from "../stats/special";
import { Z } from "../stats/laws";
import { rounded } from "./plane";
import { INK, line, ltr, poly, text, type P } from "./svg";
import type { Sim } from "./types";

/** H₀: μ = 100 against H₁: μ > 100, σ = 15. `c` is the limit of the rejection region, in units of the sample mean. */
type State = { c: number; mu: number; n: number };

const [MU0, SIGMA] = [100, 15];
const [FROM, TO] = [88, 118];
const [L, R, FLOOR, TALL] = [30, 610, 300, 215];
const X = (v: number) => L + ((v - FROM) / (TO - FROM)) * (R - L);
const size = (s: State) => Math.min(100, Math.max(1, Math.round(s.n)));
const se = (s: State) => SIGMA / Math.sqrt(size(s));

export function errors(s: State): { alpha: number; beta: number } {
  return { alpha: normalCdf((MU0 - s.c) / se(s)), beta: normalCdf((s.c - s.mu) / se(s)) };
}
/** The limit that gives this α. */
export const limitFor = (s: State, alpha: number) => MU0 + Z.quantile(1 - alpha) * se(s);

export const powerSim: Sim<State> = {
  id: "power",
  title: "α, ‏β ועוצמה",
  about: "גוררים את גבול הדחייה: כשטעות אחת קטנה, השנייה גדלה",
  play: "מזיז את הגבול ימינה",
  initial: { c: 104.93, mu: 106, n: 25 },
  draw(s, shown) {
    const w = se(s);
    const y = (v: number, mean: number) => FLOOR - TALL * Math.exp(-(((v - mean) / w) ** 2) / 2);
    const curve = (mean: number, from = FROM, to = TO): P[] => Array.from({ length: 201 }, (_, i) => { const v = from + ((to - from) * i) / 200; return [X(v), y(v, mean)] as const; });
    const area = (mean: number, from: number, to: number, color: string) => (to > from ? poly([[X(from), FLOOR], ...curve(mean, from, to), [X(to), FLOOR]], { color: "none", fill: color, opacity: 0.38 }, true) : "");
    const { alpha, beta } = errors(s);
    const close = Math.abs(X(s.mu) - X(MU0)) < 90;
    return {
      svg: [
        area(s.mu, FROM, s.c, INK.blue),
        area(MU0, s.c, TO, INK.red),
        poly(curve(MU0), { color: INK.red, width: 2.5 }),
        poly(curve(s.mu), { color: INK.blue, width: 2.5 }),
        line([L - 8, FLOOR], [R + 8, FLOOR], { color: INK.soft, width: 1.5 }),
        line([X(s.c), FLOOR], [X(s.c), 46], { color: INK.line, width: 2.5, dashed: true }),
        text(X(MU0) - (close ? 26 : 0), FLOOR - TALL - 20, "H₀", { size: 19, bold: true, color: INK.red }),
        text(X(s.mu) + (close ? 26 : 0), FLOOR - TALL - 20, "H₁", { size: 19, bold: true, color: INK.blue }),
        text(X(s.c) - 12, 34, "לא דוחים", { size: 15, color: INK.soft, anchor: "end" }),
        text(X(s.c) + 12, 34, "דוחים", { size: 15, color: INK.soft, anchor: "start" }),
        ...[90, 95, 100, 105, 110, 115].flatMap((v) => [line([X(v), FLOOR - 4], [X(v), FLOOR + 4], { color: INK.soft, width: 1.5 }), text(X(v), FLOOR + 26, String(v), { size: 14, color: v === MU0 ? INK.red : INK.soft })]),
        text((L + R) / 2, 356, `הממוצע במדגם. ${ltr("H₀: μ = 100, H₁: μ > 100, σ = 15")}`, { size: 14, color: INK.soft }),
        shown("alpha") ? text(R, 70, `α = ${rounded(alpha, 3)}`, { size: 18, bold: true, color: INK.red, anchor: "end" }) : "",
        shown("beta") ? text(R, 96, `β = ${rounded(beta, 3)}`, { size: 18, bold: true, color: INK.blue, anchor: "end" }) : "",
      ].join(""),
      handles: [
        { id: "c", label: "גבול הדחייה", x: X(s.c), y: FLOOR, color: INK.line },
        { id: "mu", label: "התוחלת האמיתית", x: X(s.mu), y: FLOOR - TALL, color: INK.blue },
      ],
      facts: [
        { id: "alpha", label: "טעות מסוג ראשון α (השטח האדום)", value: rounded(alpha, 4) },
        { id: "beta", label: "טעות מסוג שני β (השטח הכחול)", value: rounded(beta, 4) },
        { id: "power", label: "העוצמה", value: `1 − β = ${rounded(1 - beta, 4)}` },
      ],
    };
  },
  controls: (s) => [
    { kind: "slider", label: "גבול הדחייה", value: s.c, text: rounded(s.c, 2), min: 95, max: 115, step: 0.05, set: (c) => ({ ...s, c }) },
    { kind: "slider", label: "התוחלת האמיתית μ", value: s.mu, text: rounded(s.mu, 1), min: 100.5, max: 114, step: 0.5, set: (mu) => ({ ...s, mu }) },
    // the level stays while n changes, as in a real test
    { kind: "slider", label: "גודל המדגם n (α נשארת)", value: s.n, text: String(size(s)), min: 9, max: 100, step: 1, set: (n) => { const { alpha } = errors(s); const next = { ...s, n }; return { ...next, c: alpha > 1e-6 && alpha < 0.95 ? Number(Math.min(115, limitFor(next, alpha)).toFixed(3)) : s.c }; } },
    ...[0.1, 0.05, 0.01].map((alpha) => ({ kind: "button" as const, label: `α = ${alpha}`, apply: () => ({ ...s, c: Number(limitFor(s, alpha).toFixed(3)) }) })),
  ],
  drag(s, handle, x) {
    const v = FROM + ((x - L) / (R - L)) * (TO - FROM);
    return handle === "mu" ? { ...s, mu: Math.min(114, Math.max(100.5, Math.round(v * 2) / 2)) } : { ...s, c: Math.min(115, Math.max(95, Math.round(v * 20) / 20)) };
  },
  start: (s) => (s.c >= 112 ? { ...s, c: 97 } : s),
  step(s, dt) {
    const c = Math.min(112, s.c + 2.2 * dt);
    return { state: { ...s, c }, done: c >= 112 };
  },
};
