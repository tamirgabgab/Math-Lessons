import { d, extreme, integral, near, root, roots, same, type Checks } from "./num";

const E = Math.E;
const min = (f: (x: number) => number, x: number, y: number) => near(f(x), y) && Math.abs(d(f, x)) < 1e-4 && extreme(f, x) === -1;
const are = (got: number[], want: number[]) => got.length === want.length && got.every((x, i) => near(x, want[i]));

export default {
  "exp.powers/simplify": () => ({ "2^2=4": (2 ** 5 * 4 ** 3) / 8 ** 3 }),
  "exp.powers/equation": () => ({ "x=2": root((x) => 3 ** (2 * x - 1) - 27, 0, 9) }),
  "exp.powers/substitution": () => ({ "$x=1$ או $x=2$": are(roots((x) => 4 ** x - 6 * 2 ** x + 8, -5.01, 6.02), [1, 2]) }),
  "exp.powers/inequality": () => ({ "x\\le5": same((x) => 0.5 ** (x - 3) >= 0.25, (x) => x <= 5) }),
  "exp.powers/common-factor": () => ({ "x=2": root((x) => 3 ** (x + 2) + 3 ** x - 3 ** (x - 1) - 87, -3, 9) }),
  "exp.powers/two-equations": () => ({ "$x=3$, $y=1$": 2 ** 3 * 4 === 32 && 3 ** 3 / 3 === 9 }),
  "exp.logs/values": () => ({ "\\log_28=3": Math.log2(8), "\\log_93=\\frac12": Math.log(3) / Math.log(9), "\\ln e^4=4": Math.log(E ** 4) }),
  "exp.logs/equation": () => ({ "**תשובה:** $x=4$": near(Math.log(2 * 4 + 1) / Math.log(3), 2) }),
  "exp.logs/sum": () => ({ "**תשובה:** $x=4$": are(roots((x) => Math.log2(x) + Math.log2(x - 2) - 3), [4]) }),
  "exp.logs/exponential": () => { const x = root((t) => 5 * E ** (2 * t) - 40, 0, 5); return { "x=\\frac{\\ln8}{2}": x, "\\approx1.04": x }; },
  "exp.logs/log-squared": () => ({ "$x=e$ או $x=e^2$": are(roots((x) => Math.log(x) ** 2 - 3 * Math.log(x) + 2, 0.1, 19.9), [E, E * E]) }),
  "exp.logs/inequality": () => ({ "1<x<2": same((x) => x > 1 && Math.log(x - 1) + Math.log(x + 2) < Math.log(4) - 1e-12, (x) => 1 < x && x < 2) }),
  "exp.growth/savings": () => ({ "\\approx12653.19": 10000 * 1.04 ** 6 }),
  "exp.growth/decay": () => ({ "M=73695": 120000 * 0.85 ** 3 }),
  "exp.growth/half-life": () => ({ "\\approx18.58": root((t) => 0.5 ** (t / 8) - 0.2, 0, 99) }),
  "exp.growth/find-rate": () => ({ "\\approx1.0456": root((q) => 80000 * q ** 5 - 100000, 1, 2) }),
  "exp.growth/two-quantities": () => ({ "t=18": root((t) => 500 * 2 ** (t / 3) - 4000 * 2 ** (t / 6), 1, 90), "500\\cdot2^6=32000": 4000 * 2 ** 3 }),
  "exp.growth/percent-of-change": () => ({ "\\approx6.03": Math.log(3) / Math.log(1.2), "\\approx2.99": 1.2 ** 6, "כעבור $7$ חודשים": 1.2 ** 6 < 3 && 1.2 ** 7 > 3 && near(1.2 ** 2, 1.44) }),
  "explog.derivative/derive": () => { const f = (x: number) => E ** (3 * x) + 2 * Math.log(x); return { "f'(x)=3e^{3x}+\\frac2x": (x) => d(f, x, 1e-6), "f'(1)=3e^3+2": near(d(f, 1), 3 * E ** 3 + 2) }; },
  "explog.derivative/tangent": () => ({ "y=x+1": (x) => 1 + d(Math.exp, 0) * x }),
  "explog.derivative/exp-extremum": () => ({ "(1,-e)": min((x) => (x - 2) * E ** x, 1, -E), "(0,-2)": (0 - 2) * 1 === -2 }),
  "explog.derivative/ln-extremum": () => ({ "\\left(\\frac1e,-\\frac1e\\right)": min((x) => x * Math.log(x), 1 / E, -1 / E) }),
  "explog.derivative/ln-quotient": () => { const f = (x: number) => Math.log(x) / x; const n = (k: number) => roots((x) => f(x) - k, 0.01, 60).length; return { "0<k<\\frac1e": n(0.36) === 2 && n(0.08) === 2 && n(0.37) === 0 && n(-0.1) === 1, "\\frac{1-\\ln x}{x^2}": (x) => d(f, x), "\\left(e,\\frac1e\\right)": extreme(f, E) === 1 }; },
  "explog.derivative/exp-parameter": () => ({ "$a=6$, מינימום $(\\ln3,-9)$": min((x) => E ** (2 * x) - 6 * E ** x, Math.log(3), -9) }),
  "explog.integral/exp": () => ({ "\\approx2.718": integral((x) => E ** x + 2 * x, 0, 1) }),
  "explog.integral/one-over-x": () => ({ "**תשובה:** $6$": near(integral((x) => 3 / x, 1, E * E), 6) }),
  "explog.integral/linear-inside": () => { const v = integral((x) => E ** (2 * x) + 4 / (2 * x + 1), 0, 2); return { "\\approx30.02": v, "\\frac{e^4-1}{2}+2\\ln5": near(v, (E ** 4 - 1) / 2 + 2 * Math.log(5)) }; },
  "explog.integral/find-function": () => ({ "f(x)=2\\ln x-x+4": (x) => 3 + integral((t) => 2 / t - 1, 1, x) }),
  "explog.integral/area-exp": () => ({ "S=\\frac43": integral((x) => E ** x - E ** -x, 0, Math.log(3)) }),
  "explog.integral/area-hyperbola": () => ({ "a=e^2": near(integral((x) => 6 / x, 1, E * E), 12), "b=e": near(integral((x) => 6 / x, 1, E), 6) }),
  "explog.integral/verify": () => ({ "S=1": integral(Math.log, 1, E) }),
} satisfies Checks as Checks;
