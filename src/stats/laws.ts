import { betaI, gammaP, invert, lnGamma, normalCdf } from "./special";

/** The four laws that statistics looks up in tables: Z, t, χ² and F. */
export interface Law {
  id: "z" | "t" | "chi" | "f";
  df: number[];
  symmetric: boolean;
  pdf(x: number): number;
  cdf(x: number): number;
  quantile(p: number): number;
  /** The letter of the statistic. */
  letter: string;
  /** What the statistic is distributed like, in LaTeX. */
  name: string;
  /** The quantile as it is written in class: t_{15, 0.975} */
  at(p: string): string;
}

const short = (v: number) => String(Number(v.toFixed(1)));

export const Z: Law = {
  id: "z", df: [], symmetric: true, letter: "Z", name: "N(0,1)", at: (p) => `z_{${p}}`,
  pdf: (x) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI),
  cdf: normalCdf,
  quantile: (p) => invert(normalCdf, p, -Infinity, Infinity),
};

export function student(k: number): Law {
  const c = Math.exp(lnGamma((k + 1) / 2) - lnGamma(k / 2)) / Math.sqrt(k * Math.PI);
  const cdf = (x: number) => {
    const tail = betaI(k / (k + x * x), k / 2, 0.5) / 2;
    return x < 0 ? tail : 1 - tail;
  };
  return {
    id: "t", df: [k], symmetric: true, letter: "T", name: `t_{${short(k)}}`, at: (p) => `t_{${short(k)},\\,${p}}`,
    pdf: (x) => c * (1 + (x * x) / k) ** (-(k + 1) / 2),
    cdf,
    quantile: (p) => invert(cdf, p, -Infinity, Infinity),
  };
}

export function chiSquare(k: number): Law {
  const cdf = (x: number) => gammaP(k / 2, x / 2);
  return {
    id: "chi", df: [k], symmetric: false, letter: "\\chi^2", name: `\\chi^2_{${k}}`, at: (p) => `\\chi^2_{${k},\\,${p}}`,
    pdf: (x) => (x <= 0 ? 0 : Math.exp((k / 2 - 1) * Math.log(x / 2) - x / 2 - lnGamma(k / 2)) / 2),
    cdf,
    quantile: (p) => invert(cdf, p, 0, Infinity),
  };
}

export function fisher(a: number, b: number): Law {
  const cdf = (x: number) => (x <= 0 ? 0 : betaI((a * x) / (a * x + b), a / 2, b / 2));
  const c = lnGamma((a + b) / 2) - lnGamma(a / 2) - lnGamma(b / 2) + (a / 2) * Math.log(a / b);
  return {
    id: "f", df: [a, b], symmetric: false, letter: "F", name: `F_{${a},\\,${b}}`, at: (p) => `F_{${a},${b},\\,${p}}`,
    pdf: (x) => (x <= 0 ? 0 : Math.exp(c + (a / 2 - 1) * Math.log(x) - ((a + b) / 2) * Math.log(1 + (a * x) / b))),
    cdf,
    quantile: (p) => invert(cdf, p, 0, Infinity),
  };
}
