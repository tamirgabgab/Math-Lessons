import { FAMILIES, type FamilyId } from "../stats/distributions";
import { pickExample, type Example } from "./examples";
import { exactly, niceStep, rounded } from "./plane";
import { INK, line, poly, rect, text, type P } from "./svg";
import type { Sim } from "./types";

/** `a` is the number in P(X ≥ a) for Markov and in P(|X − μ| ≥ a) for Chebyshev. */
type State = { kind: string; of: string; a: number };

export interface Law {
  title: string;
  /** What the axis shows. */
  from: number;
  to: number;
  /** The smallest possible value. */
  least: number;
  mean: number;
  variance: number;
  /** Points with their probabilities, or a density. */
  points?: [number, number][];
  pdf?: (x: number) => number;
  /** P(X ≤ x) of a density. */
  cdf?: (x: number) => number;
}

function points(title: string, list: [number, number][], from: number, to: number): Law {
  const mean = list.reduce((s, [x, p]) => s + x * p, 0);
  return { title, points: list, from, to, least: Math.min(...list.map(([x]) => x)), mean, variance: list.reduce((s, [x, p]) => s + (x - mean) ** 2 * p, 0) };
}
function family(title: string, id: FamilyId, values: number[], from: number, to: number): Law {
  const d = FAMILIES[id].make(values, String);
  if (d.kind === "discrete") return points(title, Array.from({ length: d.support[1] - d.support[0] + 1 }, (_, i) => [d.support[0] + i, d.pdf(d.support[0] + i)]), from, to);
  return { title, from, to, least: d.support[0], mean: d.mean, variance: d.variance, pdf: d.pdf, cdf: d.cdf };
}
export const LAWS: Record<string, Law> = {
  exponential: family("מעריכית, קצב 1", "exponential", [1], 0, 7),
  binomial: family("בינומית, n = 20, p = 0.3", "binomial", [20, 0.3], 0, 20),
  die: family("קובייה", "discrete-uniform", [1, 6], 0, 10),
  uniform: family("אחידה בין 0 ל-10", "uniform", [0, 10], 0, 12),
  normal: family("נורמלית, μ = 0, σ = 1", "normal", [0, 1], -5, 5),
  edge: points("0 או 4, בהסתברויות ¾ ו-¼", [[0, 3 / 4], [4, 1 / 4]], 0, 7),
  three: points("‎−2, 0, 2 בהסתברויות ⅛, ¾, ⅛", [[-2, 1 / 8], [0, 3 / 4], [2, 1 / 8]], -5, 5),
  signs: points("10 או ‎−10, בהסתברות שווה", [[-10, 1 / 2], [10, 1 / 2]], -14, 14),
};
const lawOf = (s: State) => LAWS[s.of] ?? LAWS.exponential;

const EXAMPLES: Example<State>[] = [
  { title: "מרקוב: מעריכית", state: { kind: "markov", of: "exponential", a: 3 } },
  { title: "מרקוב: כאן החסם מדויק", state: { kind: "markov", of: "edge", a: 4 } },
  { title: "צ'בישב: נורמלית", state: { kind: "chebyshev", of: "normal", a: 2 } },
  { title: "צ'בישב: בינומית", state: { kind: "chebyshev", of: "binomial", a: 4 } },
  { title: "צ'בישב: כאן החסם מדויק", state: { kind: "chebyshev", of: "three", a: 2 } },
  { title: "מרקוב כש-X יכול להיות שלילי", against: true, state: { kind: "markov", of: "signs", a: 10 } },
];

/** The probability itself and what the theorem says about it. */
export function bound({ kind, of, a }: State): { exact: number; bound: number } {
  const law = lawOf({ kind, of, a });
  const markov = kind !== "chebyshev";
  const far = (x: number) => (markov ? x >= a - 1e-9 : Math.abs(x - law.mean) >= a - 1e-9);
  const exact = law.points
    ? law.points.reduce((s, [x, p]) => s + (far(x) ? p : 0), 0)
    : markov ? 1 - law.cdf!(a) : 1 - law.cdf!(law.mean + a) + law.cdf!(law.mean - a);
  return { exact, bound: markov ? law.mean / a : law.variance / (a * a) };
}

const [L, R, TOP, FLOOR] = [34, 606, 62, 232];
const [ZERO, ONE] = [34, 400];
const most = (s: State) => { const law = lawOf(s); return s.kind === "chebyshev" ? Math.max(law.to - law.mean, law.mean - law.from) : law.to; };
const least = (s: State) => (most(s) * 2) / 100;
const at = (s: State) => Math.min(most(s), Math.max(least(s), s.a));

export const bounds: Sim<State> = {
  id: "bounds",
  title: "מרקוב וצ'בישב",
  about: "החסם משתמש רק בתוחלת או בשונות. משווים אותו להסתברות האמיתית ורואים מתי הוא גס",
  play: "מרחיק את הגבול a",
  initial: { kind: "markov", of: "exponential", a: 3 },
  draw(s) {
    const law = lawOf(s);
    const a = at(s);
    const markov = s.kind !== "chebyshev";
    const { exact, bound: b } = bound({ ...s, a });
    const X = (x: number) => L + ((x - law.from) / (law.to - law.from)) * (R - L);
    const cuts = markov ? [a] : [law.mean - a, law.mean + a];
    const far = (x: number) => (markov ? x >= a - 1e-9 : Math.abs(x - law.mean) >= a - 1e-9);
    const drawing: string[] = [];
    if (law.points) {
      const top = Math.max(...law.points.map(([, p]) => p));
      const w = Math.min(26, ((R - L) / (law.to - law.from)) * 0.8);
      for (const [x, p] of law.points) if (p > 1e-5) drawing.push(rect(X(x) - w / 2, FLOOR - (p / top) * (FLOOR - TOP), w, (p / top) * (FLOOR - TOP), { color: far(x) ? INK.red : INK.blue, fill: far(x) ? INK.red : INK.blue, opacity: far(x) ? 0.45 : 0.2, width: 1.6 }));
    } else {
      const top = Math.max(...Array.from({ length: 200 }, (_, i) => law.pdf!(law.from + ((law.to - law.from) * (i + 0.5)) / 200)));
      const Y = (x: number) => FLOOR - (law.pdf!(x) / top) * (FLOOR - TOP);
      const strip = (from: number, to: number): P[] => [[X(from), FLOOR], ...Array.from({ length: 161 }, (_, i) => { const x = from + ((to - from) * (i + 0.5)) / 161; return [X(x), Y(x)] as const; }), [X(to), FLOOR]];
      const parts: [number, number][] = markov ? [[a, law.to]] : [[law.from, law.mean - a], [law.mean + a, law.to]];
      for (const [from, to] of parts) if (to > from) drawing.push(poly(strip(from, to), { color: "none", fill: INK.red, opacity: 0.45 }, true));
      drawing.push(poly(strip(law.from, law.to), { color: INK.line, width: 2.5 }));
    }
    const step = niceStep(law.to - law.from, 10);
    const marks = Array.from({ length: Math.floor((law.to - law.from) / step + 1e-9) + 1 }, (_, i) => Math.ceil(law.from / step) * step + i * step).filter((x) => x <= law.to + 1e-9);
    const long = (v: number) => (ONE - ZERO) * Math.min(1.06, Math.max(0, v));
    const shown = Number(a.toFixed(2));
    return {
      svg: [
        ...drawing,
        line([L - 6, FLOOR], [R + 6, FLOOR], { color: INK.soft, width: 1.5 }),
        ...marks.map((x) => text(X(x), FLOOR + 34, String(Number(x.toFixed(4))), { size: 13, color: INK.soft })),
        ...cuts.filter((x) => x >= law.from - 1e-9 && x <= law.to + 1e-9).map((x) => line([X(x), FLOOR + 8], [X(x), TOP - 10], { color: INK.orange, dashed: true, width: 2.2 })),
        line([X(law.mean), FLOOR + 8], [X(law.mean), FLOOR - 8], { color: INK.purple, width: 3.5 }),
        text(X(law.mean), FLOOR + 17, "μ", { size: 16, bold: true, color: INK.purple }),
        text(L, 26, markov ? `P(X ≥ ${shown}) ≤ E(X) / ${shown}` : `P(|X − μ| ≥ ${shown}) ≤ σ² / ${shown}²`, { size: 20, bold: true, anchor: "start" }),
        rect(ZERO, 288, long(exact), 20, { color: INK.red, fill: INK.red, opacity: 0.45, width: 1.5 }),
        rect(ZERO, 318, long(b), 20, { color: INK.orange, fill: INK.orange, opacity: 0.3, width: 1.5 }),
        text(604, 298, "ההסתברות האמיתית", { size: 15, color: INK.red, anchor: "end" }),
        text(604, 328, b > 1 ? "החסם (יותר מ-1, לא מועיל)" : "החסם", { size: 15, color: INK.orange, anchor: "end" }),
        ...[0, 0.5, 1].flatMap((v) => [line([ZERO + (ONE - ZERO) * v, 282], [ZERO + (ONE - ZERO) * v, 344], { color: INK.soft, width: 1, dashed: v > 0 }), text(ZERO + (ONE - ZERO) * v, 357, String(v), { size: 13, color: INK.soft })]),
      ].join(""),
      handles: [{ id: "a", label: "הגבול a", x: Math.min(R, X(markov ? a : law.mean + a)), y: FLOOR, color: INK.orange }],
      facts: [
        { id: "mean", label: "התוחלת", value: exactly(law.mean) },
        ...(markov ? [] : [{ id: "variance", label: "השונות", value: exactly(law.variance) }]),
        { id: "exact", label: "ההסתברות האמיתית", value: rounded(exact, 4) },
        { id: "bound", label: "החסם", value: rounded(b, 4) },
      ],
      ...(markov && law.least < 0
        ? { note: exact > b + 1e-12 ? "X יכול להיות שלילי, ולכן מרקוב לא חל. כאן ההסתברות באמת גדולה מ-E(X)/a." : "X יכול להיות שלילי, ולכן מרקוב לא חל, גם אם במקרה הזה המספרים מסתדרים." }
        : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["kind", "of"], "בחירה שלי"),
    { kind: "choice", label: "המשפט", value: s.kind === "chebyshev" ? "chebyshev" : "markov", options: [["markov", "מרקוב"], ["chebyshev", "צ'בישב"]], set: (kind) => { const next = { ...s, kind }; return { ...next, a: Number(Math.min(most(next), kind === "markov" ? Math.max(1, lawOf(s).mean * 2) : 2 * Math.sqrt(lawOf(s).variance)).toFixed(2)) }; } },
    { kind: "choice", label: "ההתפלגות", value: s.of in LAWS ? s.of : "exponential", options: Object.entries(LAWS).map(([id, law]) => [id, law.title] as const), set: (of) => { const next = { ...s, of }; const law = LAWS[of]; return { ...next, a: Number(Math.min(most(next), s.kind === "markov" ? Math.max(1, law.mean * 2) : 2 * Math.sqrt(law.variance)).toFixed(2)) }; } },
  ],
  drag(s, _handle, px) {
    const law = lawOf(s);
    const x = law.from + ((px - L) / (R - L)) * (law.to - law.from);
    const unit = law.to - law.from > 15 ? 0.5 : 0.1;
    return { ...s, a: Math.min(most(s), Math.max(least(s), Number((Math.round((s.kind === "chebyshev" ? x - law.mean : x) / unit) * unit).toFixed(2)))) };
  },
  start: (s) => (at(s) >= most(s) - 1e-9 ? { ...s, a: least(s) } : s),
  step(s, dt) {
    const a = at(s) + (most(s) / 9) * dt;
    return a >= most(s) ? { state: { ...s, a: most(s) }, done: true } : { state: { ...s, a }, done: false };
  },
};
