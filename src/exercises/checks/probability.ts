import { choose, near, phi, root, roots, type Checks } from "./num";

const binom = (n: number, p: number, k: number) => choose(n, k) * p ** k * (1 - p) ** (n - k);
/** Two balls out of a bag, counted one by one: how many ordered pairs have the property. */
const pairs = (bag: string, ok: (a: string, b: string) => boolean) => {
  let [yes, n] = [0, 0];
  for (let i = 0; i < bag.length; i++) for (let j = 0; j < bag.length; j++) if (i !== j) { n++; if (ok(bag[i], bag[j])) yes++; }
  return yes / n;
};

export default {
  "prob.basics/two-dice": () => { let n = 0; for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) if (a + b === 8) n++; return { "\\frac{5}{36}": n / 36 }; },
  "prob.basics/union": () => ({ "0.6+0.45-0.25=0.8": 0.35 + 0.25 + 0.2 }),
  "prob.basics/no-return": () => ({ "\\frac{26}{56}=\\frac{13}{28}": pairs("RRRRRBBB", (a, b) => a === b) }),
  "prob.basics/at-least-one": () => ({ "1-0.027=0.973": 0.7 + 0.3 * 0.7 + 0.09 * 0.7 }),
  "prob.basics/unknown-balls": () => ({ "x=7": [6, 7, 8, 9].find((x) => near(pairs("W".repeat(x) + "B".repeat(10 - x), (a, b) => a !== b), 7 / 15))! }),
  "prob.basics/first-to-win": () => ({ "\\frac{2821}{7776}": (1 / 6) * (1 + (5 / 6) ** 2 + (5 / 6) ** 4), "\\approx0.3628": 2821 / 7776 }),
  "prob.conditional/card-table": () => ({ "\\frac{18}{26}=\\frac{9}{13}": 18 / (18 + 8) }),
  "prob.conditional/definition": () => ({ "=0.75": 0.3 / 0.4, "=0.6$": near(0.3 / 0.5, 0.6) }),
  "prob.conditional/two-machines": () => { const p = (0.3 * 0.05) / (0.3 * 0.05 + 0.7 * 0.02); return { "=\\frac{15}{29}": p, "\\approx0.517": p }; },
  "prob.conditional/fill-table": () => ({ "\\frac{12}{55}": (0.4 * 0.3) / 0.55, "\\approx0.218": 0.12 / 0.55 }),
  "prob.conditional/with-x": () => { const x = root((t) => 0.6 * t + 0.4 * 2 * t - 0.35, 0, 0.5); return { "x=0.25": x, "P(A/B)=\\frac37": near((0.6 * x) / 0.35, 3 / 7) }; },
  "prob.conditional/second-known": () => ({ "=\\frac15": pairs("RRRRGGGGGG", (a, b) => a + b === "RR") / pairs("RRRRGGGGGG", (a, b) => (a + b).includes("R")) }),
  "prob.binomial/exactly": () => ({ "\\frac{15}{64}": binom(6, 0.5, 4) }),
  "prob.binomial/committee": () => ({ "=1140": choose(20, 3) }),
  "prob.binomial/at-least": () => ({ "\\frac{16}{1024}=\\frac1{64}": binom(5, 0.25, 4) + binom(5, 0.25, 5) }),
  "prob.binomial/find-p": () => { const p = root((x) => 1 - (1 - x) ** 2 - 0.64, 0, 1); return { "p=0.4": p, "6\\cdot0.16\\cdot0.36=0.3456": binom(4, p, 2) }; },
  "prob.binomial/ratio": () => { const [p] = roots((x) => binom(5, x, 3) - 2 * binom(5, x, 2), 0.01, 0.99); return { "p=\\frac23": p, "=\\frac{32}{243}": p ** 5 }; },
  "prob.binomial/two-stages": () => { const p = binom(3, 0.8, 2) + binom(3, 0.8, 3); return { "=0.896": p, "\\approx0.299": binom(4, p, 3) }; },
  "prob.normal/score": () => ({ "=1.5": (82 - 70) / 8 }),
  "prob.normal/below": () => ({ "\\approx0.8413": phi(1) }),
  "prob.normal/between": () => ({ "\\approx0.8186": Math.abs(phi(2) - phi(-1) - 0.8186) < 2e-4, "0.9772-0.1587": 0.9772 - 0.1587, "\\Phi(-1)=1-\\Phi(1)=0.1587": Math.abs(phi(-1) - 0.1587) < 1e-4 }),
  "prob.normal/find-sigma": () => ({ "=8": 10 / 1.25, "\\Phi(1.25)\\approx0.8944": phi(1.25) }),
  "prob.normal/with-binomial": () => ({ "\\approx0.064": binom(3, 1 - phi(1), 2) }),
} satisfies Checks as Checks;
