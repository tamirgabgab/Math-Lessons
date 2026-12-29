import { need } from "../draw/nice";
import { student, Z, type Law } from "../stats/laws";
import { pickExample, type Example } from "./examples";
import { axes, clipped, curve, planeOf, rounded, type Box } from "./plane";
import { formula, INK, line, ltr, poly, text, type P } from "./svg";
import type { Control, Fact, Sim } from "./types";

/** What a p-value is: the result of a sample on the curve of the statistic when H₀ is true, and the area that is at least as far. The numbers are kept as they were typed. */
type State = { law: string; tail: string; mu: string; sd: string; n: number; mean: string; alpha: number; border: boolean };

const BOX: Box = { x: 24, y: 48, w: 592, h: 252 };
/** The picture is from −EDGE to EDGE, and a result that is farther stands at the end. */
const EDGE = 4.6;

const ex = (title: string, law: string, tail: string, mu: number, sd: number, n: number, mean: number): Example<State> => ({ title, state: { law, tail, mu: String(mu), sd: String(sd), n, mean: String(mean) } });
const EXAMPLES: Example<State>[] = [
  ex("Z, דו-צדדי", "z", "two", 100, 15, 36, 104),
  ex("Z, חד-צדדי ימני", "z", "right", 50, 8, 64, 51.8),
  ex("Z, חד-צדדי שמאלי", "z", "left", 500, 20, 25, 492),
  ex("t עם מדגם קטן, דו-צדדי", "t", "two", 10, 2, 9, 11.4),
  ex("t, חד-צדדי ימני", "t", "right", 72, 6, 16, 74),
];
const ALPHAS = [0.1, 0.05, 0.01];

const lawOf = (s: State): Law => (s.law === "t" ? student(s.n - 1) : Z);
const numbers = (s: State) => {
  const [mu, sd, mean] = [need(s.mu, "μ₀"), need(s.sd, "סטיית התקן"), need(s.mean, "ממוצע")];
  if (sd <= 0) throw new Error("סטיית התקן צריכה להיות חיובית");
  return { mu, sd, mean, spread: sd / Math.sqrt(s.n) };
};
export const statistic = (s: State) => { const { mu, mean, spread } = numbers(s); return (mean - mu) / spread; };
/** The area that is at least as far as the result, in the direction of H₁. */
export function pValue(s: State): number {
  const { cdf } = lawOf(s);
  const t = statistic(s);
  // the small tail is calculated on the left, where it keeps its digits
  return s.tail === "two" ? 2 * cdf(-Math.abs(t)) : s.tail === "right" ? cdf(-t) : cdf(t);
}
/** Without digits that are too small for this standard error. */
const tidy = (v: number, spread: number, digits = 3) => Number(v.toFixed(Math.min(20, Math.max(0, digits - Math.floor(Math.log10(spread))))));

export const pValueSim: Sim<State> = {
  id: "p-value",
  title: "מה זה p-value",
  about: "גוררים את ממוצע המדגם על ההתפלגות שמתקבלת כשהשערת האפס נכונה. השטח שרחוק לפחות כמו התוצאה הוא ה-p-value",
  play: "מרחיק את תוצאת המדגם מהשערת האפס",
  initial: { law: "z", tail: "two", mu: "100", sd: "15", n: 36, mean: "104", alpha: 0.05, border: false },
  draw(s, shown) {
    const law = lawOf(s);
    const { mu, sd, mean, spread } = numbers(s);
    const t = statistic(s);
    const p = planeOf(-EDGE, EDGE, -0.03, law.pdf(0) * 1.12, BOX);
    const at = Math.max(-EDGE, Math.min(EDGE, t));
    const area = (from: number, to: number, color: string, opacity: number) => (to - from < 1e-6 ? "" : poly([[p.X(from), p.Y(0)], ...Array.from({ length: 121 }, (_, i): P => { const x = from + ((to - from) * i) / 120; return [p.X(x), p.Y(law.pdf(x))]; }), [p.X(to), p.Y(0)]], { color: "none", fill: color, opacity }, true));
    const tails = (x: number, color: string, opacity: number) => (s.tail === "two" ? area(-EDGE, -Math.abs(x), color, opacity) + area(Math.abs(x), EDGE, color, opacity) : s.tail === "right" ? area(x, EDGE, color, opacity) : area(-EDGE, x, color, opacity));
    const value = pValue(s);
    const reject = value <= s.alpha;
    const c = law.quantile(1 - s.alpha / (s.tail === "two" ? 2 : 1));
    const borders = s.tail === "two" ? [-c, c] : [s.tail === "right" ? c : -c];
    const edge = (x: number) => line([p.X(x), BOX.y + 30], [p.X(x), p.Y(0)], { color: INK.orange, width: 2.5, dashed: true });
    const sigma = s.law === "z" ? "\\sigma" : "S";
    const letter = law.letter;
    const sign = s.tail === "two" ? "\\ne" : s.tail === "right" ? ">" : "<";
    const facts: Fact[] = [
      { id: "t", label: `הסטטיסטי ${ltr(letter)}`, value: rounded(t) },
      { id: "p", label: "p-value", value: value < 5e-5 ? "קטן מ-0.0001" : rounded(value, 4) },
      { id: "answer", label: `ההחלטה ברמה ${ltr(`α = ${s.alpha}`)}`, value: reject ? "דוחים את H₀" : "לא דוחים את H₀" },
    ];
    // the values of the mean under the statistic
    const under = [-4, -2, 0, 2, 4].map((k) => text(p.X(k), 334, String(tidy(mu + k * spread, spread, 2)), { size: 13, color: INK.purple }));
    return {
      svg: [
        axes(p, 3),
        clipped([
          tails(t, INK.red, 0.45),
          s.border ? borders.map((x) => (Math.abs(x) < EDGE ? edge(x) : "")).join("") : "",
          curve(law.pdf, p, INK.line),
          line([p.X(at), p.Y(0)], [p.X(at), p.Y(law.pdf(at))], { color: INK.red, width: 3 }),
          s.tail === "two" && Math.abs(t) > 1e-9 ? line([p.X(-at), p.Y(0)], [p.X(-at), p.Y(law.pdf(at))], { color: INK.red, width: 2, dashed: true }) : "",
        ].join(""), BOX),
        formula(24, 8, `H_0:\\mu=${mu}\\qquad H_1:\\mu${sign}${mu}\\qquad ${letter}=\\frac{\\bar{X}-\\mu_0}{${sigma}/\\sqrt{n}}\\sim ${law.name}`, INK.line, 16),
        shown("t") ? formula(24, 62, `${letter}=\\frac{${mean}-${mu < 0 ? `(${mu})` : mu}}{${sd}/\\sqrt{${s.n}}}${rounded(t).startsWith("≈") ? `\\approx ${rounded(t).slice(2)}` : `=${rounded(t)}`}`, INK.red, 16) : "",
        s.border ? text(612, 62, ltr(`α = ${s.alpha}`), { size: 16, bold: true, anchor: "end", color: INK.orange }) : "",
        text(612, 334, ltr("x̄"), { size: 17, bold: true, anchor: "end", color: INK.purple }), text(612, p.Y(0) - 12, letter, { size: 17, bold: true, anchor: "end" }),
        ...under,
        text(320, 362, `ממוצע המדגם: ${ltr(String(mean))}${Math.abs(t) > EDGE ? ". הוא רחוק יותר ממה שרואים" : ""}`, { size: 16, bold: true, color: INK.red }),
      ].join(""),
      handles: [{ id: "x", label: "ממוצע המדגם", x: p.X(at), y: p.Y(0), color: INK.red }],
      facts,
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["law", "tail", "mu", "sd", "n"], "נתונים שלי"),
    { kind: "choice", label: "המבחן", value: s.law, options: [["z", "Z, σ ידועה"], ["t", "t, לפי S של המדגם"]], set: (law) => ({ ...s, law }) },
    { kind: "tools", label: "השערה H₁", value: s.tail, options: [["left", "קטן מ-"], ["two", "שונה מ-"], ["right", "גדול מ-"]], set: (tail) => ({ ...s, tail }) },
    ...([["μ₀", "mu"], ["ממוצע", "mean"], [s.law === "z" ? "σ" : "S", "sd"]] as const).map(([label, key]): Control<State> => ({ kind: "text", label, value: s[key], set: (v) => ({ ...s, [key]: v }) })),
    { kind: "slider", label: "גודל המדגם n", value: s.n, text: String(s.n), min: 2, max: 200, step: 1, set: (n) => ({ ...s, n }) },
    { kind: "choice", label: "α", value: String(s.alpha), options: ALPHAS.map((a) => [String(a), String(a)] as const), set: (a) => ({ ...s, alpha: Number(a) }) },
    { kind: "check", label: "הצג את הגבול של α", value: s.border, set: (border) => ({ ...s, border }) },
  ],
  drag(s, _, px) {
    const p = planeOf(-EDGE, EDGE, 0, 1, BOX);
    const { mu, spread } = numbers(s);
    const step = 10 ** Math.floor(Math.log10(spread / 10));
    const t = Math.max(-EDGE, Math.min(EDGE, p.toX(px)));
    return { ...s, mean: String(tidy(Math.round((mu + t * spread) / step) * step, spread)) };
  },
  start: (s) => (Math.abs(statistic(s)) >= 4 - 1e-6 || (s.tail === "right" && statistic(s) < 0) || (s.tail === "left" && statistic(s) > 0) ? { ...s, mean: s.mu } : s),
  step(s, dt) {
    const { mu, mean, spread } = numbers(s);
    const way = s.tail === "left" || (s.tail === "two" && mean < mu) ? -1 : 1;
    const t = Math.min(4, Math.abs(statistic(s)) + 0.5 * dt);
    return { state: { ...s, mean: String(tidy(mu + way * t * spread, spread, 4)) }, done: t >= 4 };
  },
};
