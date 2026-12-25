import { sumLaw, type SumLaw } from "../stats/clt";
import type { FamilyId } from "../stats/distributions";
import { normalCdf } from "../stats/special";
import { rounded } from "./plane";
import { INK, line, poly, rect, text, type P } from "./svg";
import type { Sim } from "./types";

type State = { of: string; n: number };

/** One variable of each kind; the shapes are what matters, so the parameters are fixed. */
const SOURCES: Record<string, { title: string; family: FamilyId; values: number[] }> = {
  die: { title: "קובייה", family: "discrete-uniform", values: [1, 6] },
  coin: { title: "הצלחה או כישלון, p = 0.2", family: "bernoulli", values: [0.2] },
  uniform: { title: "אחידה", family: "uniform", values: [0, 1] },
  exponential: { title: "מעריכית", family: "exponential", values: [1] },
};
export const MOST = 60;
const size = (s: State) => Math.min(MOST, Math.max(1, Math.floor(s.n + 1e-9)));
const source = (s: State) => SOURCES[s.of] ?? SOURCES.die;

let kept: { key: string; law: SumLaw } | null = null;
export function lawOf(s: State): SumLaw {
  const key = `${s.of}|${size(s)}`;
  if (kept?.key !== key) kept = { key, law: sumLaw(source(s).family, source(s).values, size(s)) };
  return kept.law;
}
const phi = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
/** P(|Z| ≤ 1) for the standardised sum. */
export function withinOne(law: SumLaw): number {
  const sd = Math.sqrt(law.variance);
  const [lo, hi] = [law.mean - sd, law.mean + sd];
  return law.kind === "discrete" ? law.cdf(Math.floor(hi + 1e-9)) - law.cdf(Math.ceil(lo - 1e-9) - 1) : law.cdf(hi) - law.cdf(lo);
}

const BOX = { x: 40, y: 50, w: 570, h: 285 };
const EDGE = 4, TOP = 0.75;
const X = (z: number) => BOX.x + ((z + EDGE) / (2 * EDGE)) * BOX.w;
const Y = (v: number) => BOX.y + BOX.h * (1 - Math.min(v, TOP * 1.02) / TOP);

export const cltSim: Sim<State> = {
  id: "clt",
  title: "משפט הגבול המרכזי",
  about: "הסכום המתוקנן של n משתנים מתקרב לעקומת הפעמון, בלי קשר להתפלגות שממנה התחלנו",
  play: "מגדיל את n",
  initial: { of: "die", n: 1 },
  draw(s) {
    const n = size(s);
    const law = lawOf(s);
    const sd = Math.sqrt(law.variance);
    const curveOf = (f: (z: number) => number): P[] => Array.from({ length: 321 }, (_, i) => { const z = -EDGE + (2 * EDGE * i) / 320; return [X(z), Y(f(z))] as const; });
    const bars: string[] = [];
    if (law.kind === "discrete") {
      // a bar as wide as the gap between two values, so the areas are the probabilities
      const width = (X(1) - X(0)) / sd;
      for (let k = Math.ceil(law.mean - EDGE * sd); k <= law.mean + EDGE * sd; k++) {
        const v = law.pdf(k) * sd;
        if (v > 1e-5) bars.push(rect(X((k - law.mean) / sd) - width / 2, Y(v), width, BOX.y + BOX.h - Y(v), { color: INK.blue, fill: INK.blue, opacity: 0.25, width: width < 5 ? 0.6 : 1.4 }));
      }
    } else bars.push(poly([[X(-EDGE), Y(0)], ...curveOf((z) => law.pdf(law.mean + z * sd) * sd), [X(EDGE), Y(0)]], { color: INK.blue, fill: INK.blue, opacity: 0.22, width: 2.5 }, true));
    return {
      svg: [
        `<svg x="${BOX.x}" y="${BOX.y}" width="${BOX.w}" height="${BOX.h}" viewBox="${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}">${bars.join("")}</svg>`,
        poly(curveOf(phi), { color: INK.red, width: 2.5, dashed: true }),
        line([BOX.x, Y(0)], [BOX.x + BOX.w, Y(0)], { color: INK.soft, width: 1.5 }),
        ...[-3, -2, -1, 0, 1, 2, 3].map((z) => text(X(z), Y(0) + 16, String(z), { size: 14, color: INK.soft })),
        text(BOX.x + BOX.w / 2, 370, "מספר סטיות התקן מהתוחלת", { size: 14, color: INK.soft }),
        text(BOX.x + 4, 24, `n = ${n}`, { size: 22, bold: true, anchor: "start" }),
        text(610, 20, "הסכום של n משתנים", { size: 15, color: INK.blue, anchor: "end" }),
        text(610, 42, "הנורמלית הסטנדרטית", { size: 15, color: INK.red, anchor: "end" }),
      ].join(""),
      handles: [],
      facts: [
        { id: "mean", label: "תוחלת הסכום", value: rounded(law.mean, 2) },
        { id: "sd", label: "סטיית התקן של הסכום", value: rounded(sd, 3) },
        { id: "exact", label: "ההסתברות להיות עד סטיית תקן אחת", value: rounded(withinOne(law), 4) },
        { id: "normal", label: "אותה הסתברות לפי הנורמלית", value: rounded(normalCdf(1) - normalCdf(-1), 4) },
      ],
    };
  },
  controls: (s) => [
    { kind: "choice", label: "ההתפלגות של משתנה אחד", value: s.of in SOURCES ? s.of : "die", options: Object.entries(SOURCES).map(([id, o]) => [id, o.title] as const), set: (of) => ({ ...s, of, n: 1 }) },
    { kind: "slider", label: "מספר המשתנים n", value: size(s), text: String(size(s)), min: 1, max: MOST, step: 1, set: (n) => ({ ...s, n }) },
  ],
  drag: (s) => s,
  start: (s) => (s.n >= MOST ? { ...s, n: 1 } : s),
  step(s, dt) {
    // slowly at first, where every step changes the shape
    const n = s.n + (0.8 + s.n * 0.25) * dt;
    return n >= MOST ? { state: { ...s, n: MOST }, done: true } : { state: { ...s, n }, done: false };
  },
};
