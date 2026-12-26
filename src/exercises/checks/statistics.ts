import { near, phi, root, type Checks } from "./num";

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
const sd = (v: number[]) => Math.sqrt(mean(v.map((x) => (x - mean(v)) ** 2)));
const middle = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
const spread = (t: [number, number][]) => t.flatMap(([x, n]) => Array<number>(n).fill(x));
const about = (a: number, b: number, eps = 2e-4) => Math.abs(a - b) < eps;

export default {
  "s4.data/mean-median": () => { const v = [6, 9, 7, 5, 8]; return { "}{5}=7": mean(v), "S\\approx1.41": sd(v), "חציון $7$": middle(v) === 7 }; },
  "s4.data/table": () => { const v = spread([[60, 4], [70, 6], [80, 8], [90, 2]]); return { "}{20}=74": mean(v), "חציון $75$": middle(v) === 75 }; },
  "s4.data/missing-value": () => ({ "104-84=20": root((x) => (7 * 12 + x) / 8 - 13, 0, 99) }),
  "s4.data/change": () => { const v = [9000 - 1200, 9000 + 1200]; const w = v.map((x) => x * 1.05 + 200); return { "9000\\cdot1.05+200=9650": mean(w), "1200\\cdot1.05=1260": sd(w) }; },
  "s4.data/find-frequency": () => { const v = spread([[6, 3], [7, 6], [8, 5], [10, 2]]); return { "$x=6$, $S": near(mean(v), 7.5), "S\\approx1.17": sd(v) }; },
  "s4.data/two-groups": () => ({ "\\frac{2460}{30}=82": root((x) => (20 * 72 + 30 * x) / 50 - 78, 0, 100) }),
  "s4.normal/score": () => ({ "=1.25": (84 - 74) / 8, "=1.6": (76 - 68) / 5 }),
  "s4.normal/above": () => ({ "1-0.9192=0.0808": 1 - 0.9192, "z=\\frac{4000-3300}{500}=1.4": 700 / 500, "$0.9192$": about(phi(1.4), 0.9192) }),
  "s4.normal/between": () => ({ "=0.7745": about(phi(1.5) - phi(-1), 0.7745), "0.9332-0.1587": 0.7745 }),
  "s4.normal/top": () => ({ "560+1.28\\cdot80=662.4": 560 + 1.28 * 80, "z=1.28": about(phi(1.28), 0.9, 3e-3) }),
  "s4.normal/find-sd": () => ({ "S=0.4": about(1 - phi(0.4 / 0.4), 0.1587), "=0.8185": about(phi(2) - phi(-1), 0.8185) }),
  "s4.normal/two-unknown": () => ({ "$S=10$, $\\overline x=64$": about(phi((44 - 64) / 10), 0.0228) && about(phi((74 - 64) / 10), 0.8413) }),
  "s4.regression/meaning": () => ({ "r=-0.95": Math.max(...[0.92, -0.95, 0.1, -0.4].map(Math.abs)) === 0.95 }),
  "s4.regression/predict": () => ({ "=79": 4 * 6 + 55 }),
  "s4.regression/from-measures": () => ({ "=3$": near((0.75 * 8) / 2, 3), "y=3x+20": (x) => 50 + 3 * (x - 10), "3\\cdot12+20=56": 50 + 3 * 2 }),
  "s4.regression/full": () => {
    const [x, y] = [[1, 2, 3, 6], [3, 5, 4, 8]];
    const r = mean(x.map((v, i) => (v - mean(x)) * (y[i] - mean(y)))) / sd(x) / sd(y);
    const m = (r * sd(y)) / sd(x);
    return { "\\frac{13}{14}\\approx0.93": r, "=\\frac{13}{14}": r, "y=0.93x+2.21": Math.abs(m - 0.93) < 0.005 && Math.abs(mean(y) - m * mean(x) - 2.21) < 0.005 };
  },
  "s4.regression/back": () => ({ "=16": 1.5 * 8 + 4, "=0.8": (1.5 * 4) / 7.5, "m=3": (0.8 * 15) / 4 }),
  "s4.testing/write": () => ({ "H_1:\\mu<250": true }),
  "s4.testing/z-of-mean": () => ({ "=1.5": (13.5 - 12) / (4 / Math.sqrt(16)) }),
  "s4.testing/one-sided": () => ({ "=\\frac42=2": (74 - 70) / (10 / 5), "z>1.645": about(phi(1.645), 0.95), "דוחים את השערת האפס": 2 > 1.645 }),
  "s4.testing/two-sided": () => ({ "=1.8": 0.09 / (0.3 / 6), "|z|>1.96": about(phi(1.96), 0.975), "לא דוחים": 1.8 < 1.96 }),
  "s4.testing/sample-size": () => ({ "n=44": Array.from({ length: 200 }, (_, i) => i + 1).find((n) => 10 / (40 / Math.sqrt(n)) > 1.645)! }),
  "s4.testing/critical-mean": () => ({ "750-2.33\\cdot4=740.68": 750 - 2.33 * (20 / 5), "z<-2.33": about(phi(-2.33), 0.01), "לא דוחים": 742 > 740.68 }),
} satisfies Checks as Checks;
