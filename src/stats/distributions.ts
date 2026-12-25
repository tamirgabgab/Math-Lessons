import { nice } from "../draw/nice";
import { gammaP, invert, lnChoose, lnFactorial, lnGamma, normalCdf } from "./special";

/**
 * The distributions of the course. Everything is computed here, without tables and without the internet.
 * Conventions are the ones of the library: geometric counts trials from 1, exponential takes the rate.
 */
export type FamilyId =
  | "bernoulli" | "discrete-uniform" | "binomial" | "geometric" | "negative-binomial" | "hypergeometric" | "poisson"
  | "uniform" | "exponential" | "normal" | "gamma";

export interface Distribution {
  id: FamilyId;
  kind: "discrete" | "continuous";
  /** Smallest and largest possible value (may be infinite). */
  support: [number, number];
  /** P(X = x), or the density. */
  pdf(x: number): number;
  /** P(X ≤ x). */
  cdf(x: number): number;
  /** The smallest x with P(X ≤ x) ≥ p. */
  quantile(p: number): number;
  mean: number;
  variance: number;
  latex: {
    /** X ∼ B(10, 0.3) */
    name: string;
    /** The formula of P(X = k) or f(x), with the numbers in it. */
    law: string;
    /** The same at one value, for writing out a sum. Discrete only. */
    at?: (k: number) => string;
    /** P(X ≤ x) as a formula, when there is a simple one. */
    cdf?: (x: string) => string;
    mean: string;
    variance: string;
    mgf: string;
  };
}

export interface Param {
  id: string;
  label: string;
  initial: string;
}

export interface Family {
  title: string;
  kind: Distribution["kind"];
  when: string;
  params: Param[];
  /** `show` writes a parameter the way the teacher typed it. */
  make(values: number[], show: Show): Distribution;
}
export type Show = (v: number) => string;

const whole = (v: number, name: string, min: number, max = 1e4) => {
  if (!Number.isInteger(v) || v < min || v > max) throw new Error(`${name} צריך להיות מספר שלם בין ${min} ל-${max}`);
};
const chance = (p: number, open = false) => {
  if (!(open ? p > 0 && p <= 1 : p >= 0 && p <= 1)) throw new Error(`ההסתברות p צריכה להיות בין 0 ל-1${open ? ", וגדולה מ-0" : ""}`);
};
const positive = (v: number, name: string) => {
  if (!(v > 0)) throw new Error(`${name} צריך להיות חיובי`);
};

/** A factor inside a product or a power: fractions get parentheses. */
const base = (s: string) => (/^-|frac/.test(s) ? `\\left(${s}\\right)` : s);

function discrete(d: Omit<Distribution, "kind" | "cdf" | "quantile"> & { cdf?: Distribution["cdf"] }): Distribution {
  const [lo, hi] = d.support;
  const pdf = (x: number) => (Number.isInteger(x) && x >= lo && x <= hi ? d.pdf(x) : 0);
  const cdf = d.cdf ?? ((x: number) => {
    if (x >= hi) return 1;
    let sum = 0;
    for (let k = lo; k <= Math.floor(x); k++) sum += d.pdf(k);
    return Math.min(1, sum);
  });
  const quantile = (p: number) => {
    let sum = 0;
    for (let k = lo; ; k++) {
      sum += d.pdf(k);
      // a hair of tolerance, so that rounding doesn't move an exact jump
      if (sum >= p - 1e-12 || k >= hi) return k;
    }
  };
  return { ...d, kind: "discrete", pdf, cdf, quantile };
}

function continuous(d: Omit<Distribution, "kind" | "quantile">): Distribution {
  const [lo, hi] = d.support;
  return { ...d, kind: "continuous", quantile: (p) => invert(d.cdf, p, lo, hi) };
}

const p01 = (x: number) => (x === -Infinity ? 0 : Math.exp(x));

export const FAMILIES: Record<FamilyId, Family> = {
  bernoulli: {
    title: "ברנולי",
    kind: "discrete",
    when: "ניסוי אחד שמצליח או נכשל",
    params: [{ id: "p", label: "ההסתברות להצלחה p", initial: "0.3" }],
    make([p], show) {
      chance(p);
      const [P, Q] = [show(p), show(1 - p)];
      return discrete({
        id: "bernoulli", support: [0, 1], pdf: (k) => (k === 1 ? p : 1 - p), mean: p, variance: p * (1 - p),
        latex: { name: `B(1,\\ ${P})`, law: `P(X=1)=${P}\\qquad P(X=0)=${Q}`, at: (k) => (k === 1 ? P : Q), mean: "p", variance: "p(1-p)", mgf: `${Q}+${P}e^{t}` },
      });
    },
  },
  "discrete-uniform": {
    title: "אחידה בדידה",
    kind: "discrete",
    when: "כל השלמים בין a ל-b שווי הסתברות, כמו בקובייה",
    params: [{ id: "a", label: "מ-a", initial: "1" }, { id: "b", label: "עד b", initial: "6" }],
    make([a, b]) {
      whole(a, "a", -1e4);
      whole(b, "b", -1e4);
      if (b < a) throw new Error("b צריך להיות גדול מ-a או שווה לו");
      const n = b - a + 1;
      return discrete({
        id: "discrete-uniform", support: [a, b], pdf: () => 1 / n, mean: (a + b) / 2, variance: (n * n - 1) / 12,
        latex: { name: `U[${a},\\ ${b}]`, law: `P(X=k)=\\frac{1}{${n}}\\qquad k=${a},\\dots,${b}`, at: () => `\\frac{1}{${n}}`, mean: "\\frac{a+b}{2}", variance: "\\frac{(b-a+1)^2-1}{12}", mgf: `\\frac{1}{${n}}\\sum_{k=${a}}^{${b}}e^{tk}` },
      });
    },
  },
  binomial: {
    title: "בינומית",
    kind: "discrete",
    when: "מספר ההצלחות ב-n ניסיונות בלתי תלויים עם אותה p",
    params: [{ id: "n", label: "מספר ניסיונות n", initial: "10" }, { id: "p", label: "ההסתברות להצלחה p", initial: "0.3" }],
    make([n, p], show) {
      whole(n, "n", 1, 1000);
      chance(p);
      const [P, Q] = [show(p), show(1 - p)];
      const at = (k: string, rest: string) => `\\binom{${n}}{${k}} \\cdot ${base(P)}^{${k}} \\cdot ${base(Q)}^{${rest}}`;
      return discrete({
        id: "binomial", support: [0, n], pdf: (k) => (p === 0 ? Number(k === 0) : p === 1 ? Number(k === n) : p01(lnChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p))),
        mean: n * p, variance: n * p * (1 - p),
        latex: { name: `B(${n},\\ ${P})`, law: `P(X=k)=${at("k", `${n}-k`)}\\qquad k=0,\\dots,${n}`, at: (k) => at(String(k), String(n - k)), mean: "np", variance: "np(1-p)", mgf: `\\left(${Q}+${P}e^{t}\\right)^{${n}}` },
      });
    },
  },
  geometric: {
    title: "גאומטרית",
    kind: "discrete",
    when: "מספר הניסיונות עד ההצלחה הראשונה, כולל אותה",
    params: [{ id: "p", label: "ההסתברות להצלחה p", initial: "0.2" }],
    make([p], show) {
      chance(p, true);
      const [P, Q] = [show(p), show(1 - p)];
      const at = (rest: string) => `${base(Q)}^{${rest}} \\cdot ${P}`;
      return discrete({
        id: "geometric", support: [1, p === 1 ? 1 : Infinity], pdf: (k) => (1 - p) ** (k - 1) * p, cdf: (x) => (x < 1 ? 0 : 1 - (1 - p) ** Math.floor(x)),
        mean: 1 / p, variance: (1 - p) / p ** 2,
        latex: { name: `G(${P})`, law: `P(X=k)=${at("k-1")}\\qquad k=1,2,\\dots`, at: (k) => at(String(k - 1)), cdf: (x) => `1-${base(Q)}^{${x}}`, mean: "\\frac{1}{p}", variance: "\\frac{1-p}{p^2}", mgf: `\\frac{${P}e^{t}}{1-${Q}e^{t}}` },
      });
    },
  },
  "negative-binomial": {
    title: "בינומית שלילית",
    kind: "discrete",
    when: "מספר הניסיונות עד ההצלחה ה-r, כולל אותה",
    params: [{ id: "r", label: "מספר ההצלחות r", initial: "3" }, { id: "p", label: "ההסתברות להצלחה p", initial: "0.4" }],
    make([r, p], show) {
      whole(r, "r", 1, 500);
      chance(p, true);
      const [P, Q] = [show(p), show(1 - p)];
      const at = (top: string, rest: string) => `\\binom{${top}}{${r - 1}} \\cdot ${base(P)}^{${r}} \\cdot ${base(Q)}^{${rest}}`;
      return discrete({
        id: "negative-binomial", support: [r, p === 1 ? r : Infinity], pdf: (k) => (p === 1 ? Number(k === r) : p01(lnChoose(k - 1, r - 1) + r * Math.log(p) + (k - r) * Math.log(1 - p))),
        mean: r / p, variance: (r * (1 - p)) / p ** 2,
        latex: { name: `NB(${r},\\ ${P})`, law: `P(X=k)=${at("k-1", `k-${r}`)}\\qquad k=${r},${r + 1},\\dots`, at: (k) => at(String(k - 1), String(k - r)), mean: "\\frac{r}{p}", variance: "\\frac{r(1-p)}{p^2}", mgf: `\\left(\\frac{${P}e^{t}}{1-${Q}e^{t}}\\right)^{${r}}` },
      });
    },
  },
  hypergeometric: {
    title: "היפרגאומטרית",
    kind: "discrete",
    when: "מספר המיוחדים במדגם בלי החזרה מתוך קבוצה סופית",
    params: [{ id: "N", label: "גודל הקבוצה N", initial: "20" }, { id: "D", label: "מתוכם מיוחדים D", initial: "5" }, { id: "n", label: "גודל המדגם n", initial: "4" }],
    make([N, D, n]) {
      whole(N, "N", 1);
      whole(D, "D", 0, N);
      whole(n, "n", 1, N);
      const at = (k: string, rest: string) => `\\frac{\\binom{${D}}{${k}}\\binom{${N - D}}{${rest}}}{\\binom{${N}}{${n}}}`;
      const q = D / N;
      return discrete({
        id: "hypergeometric", support: [Math.max(0, n - (N - D)), Math.min(n, D)], pdf: (k) => p01(lnChoose(D, k) + lnChoose(N - D, n - k) - lnChoose(N, n)),
        mean: n * q, variance: N === 1 ? 0 : (n * q * (1 - q) * (N - n)) / (N - 1),
        latex: { name: `H(${N},\\ ${D},\\ ${n})`, law: `P(X=k)=${at("k", `${n}-k`)}`, at: (k) => at(String(k), String(n - k)), mean: "n\\frac{D}{N}", variance: "n\\frac{D}{N}\\left(1-\\frac{D}{N}\\right)\\frac{N-n}{N-1}", mgf: "" },
      });
    },
  },
  poisson: {
    title: "פואסון",
    kind: "discrete",
    when: "מספר האירועים בפרק זמן או בשטח, לפי קצב ממוצע",
    params: [{ id: "λ", label: "הקצב λ לפרק הזמן שבשאלה", initial: "3" }],
    make([l], show) {
      positive(l, "λ");
      if (l > 1000) throw new Error("λ צריך להיות עד 1000");
      const L = show(l);
      const at = (k: string) => `e^{-${L}} \\cdot \\frac{${base(L)}^{${k}}}{${k}!}`;
      return discrete({
        id: "poisson", support: [0, Infinity], pdf: (k) => Math.exp(k * Math.log(l) - l - lnFactorial(k)), mean: l, variance: l,
        latex: { name: `Pois(${L})`, law: `P(X=k)=${at("k")}\\qquad k=0,1,2,\\dots`, at: (k) => at(String(k)), mean: "\\lambda", variance: "\\lambda", mgf: `e^{${L}\\left(e^{t}-1\\right)}` },
      });
    },
  },
  uniform: {
    title: "אחידה רציפה",
    kind: "continuous",
    when: "נקודה אקראית בקטע, בלי העדפה",
    params: [{ id: "a", label: "מ-a", initial: "0" }, { id: "b", label: "עד b", initial: "4" }],
    make([a, b], show) {
      if (!(b > a)) throw new Error("b צריך להיות גדול מ-a");
      const minusA = (x: string) => (a === 0 ? x : `${x}${a < 0 ? "+" : "-"}${show(Math.abs(a))}`);
      return continuous({
        id: "uniform", support: [a, b], pdf: (x) => (x >= a && x <= b ? 1 / (b - a) : 0), cdf: (x) => Math.min(1, Math.max(0, (x - a) / (b - a))),
        mean: (a + b) / 2, variance: (b - a) ** 2 / 12,
        latex: { name: `U(${show(a)},\\ ${show(b)})`, law: `f(x)=${nice(1 / (b - a)).latex}\\qquad ${show(a)}<x<${show(b)}`, cdf: (x) => `\\frac{${minusA(x)}}{${show(b - a)}}`, mean: "\\frac{a+b}{2}", variance: "\\frac{(b-a)^2}{12}", mgf: `\\frac{e^{${show(b)}t}-e^{${show(a)}t}}{${show(b - a)}t}` },
      });
    },
  },
  exponential: {
    title: "מעריכית",
    kind: "continuous",
    when: "זמן ההמתנה לאירוע הבא בקצב λ",
    params: [{ id: "λ", label: "הקצב λ (אחד חלקי התוחלת)", initial: "0.5" }],
    make([l], show) {
      positive(l, "λ");
      const L = show(l);
      const x1 = l === 1 ? "" : L;
      return continuous({
        id: "exponential", support: [0, Infinity], pdf: (x) => (x >= 0 ? l * Math.exp(-l * x) : 0), cdf: (x) => (x > 0 ? 1 - Math.exp(-l * x) : 0),
        mean: 1 / l, variance: 1 / l ** 2,
        latex: { name: `Exp(${L})`, law: `f(x)=${x1 && `${L} `}e^{-${x1}x}\\qquad x\\ge 0`, cdf: (x) => `1-e^{-${x1 && x !== "x" ? `${L} \\cdot ` : x1}${x}}`, mean: "\\frac{1}{\\lambda}", variance: "\\frac{1}{\\lambda^2}", mgf: `\\frac{${L}}{${L}-t}\\qquad t<${L}` },
      });
    },
  },
  normal: {
    title: "נורמלית",
    kind: "continuous",
    when: "גודל שנמדד, או סכום וממוצע של הרבה גורמים",
    params: [{ id: "μ", label: "התוחלת μ", initial: "100" }, { id: "σ", label: "סטיית התקן σ", initial: "15" }],
    make([m, s], show) {
      positive(s, "σ");
      const S = show(s);
      return continuous({
        id: "normal", support: [-Infinity, Infinity], pdf: (x) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI)), cdf: (x) => normalCdf((x - m) / s),
        mean: m, variance: s * s,
        latex: {
          name: `N(${show(m)},\\ ${show(s * s)})`,
          law: `f(x)=\\frac{1}{${s === 1 ? "" : S}\\sqrt{2\\pi}}e^{-\\frac{${m === 0 ? "x^2" : `(x${m < 0 ? "+" : "-"}${show(Math.abs(m))})^2`}}{${show(2 * s * s)}}}`,
          mean: "\\mu", variance: "\\sigma^2", mgf: `e^{${m === 0 ? "" : `${show(m)}t+`}${nice((s * s) / 2).latex}t^2}`,
        },
      });
    },
  },
  gamma: {
    title: "גמא (הרחבה)",
    kind: "continuous",
    when: "זמן ההמתנה לאירוע ה-α בקצב λ",
    params: [{ id: "α", label: "α (מספר האירועים)", initial: "3" }, { id: "λ", label: "הקצב λ", initial: "0.5" }],
    make([a, l], show) {
      positive(a, "α");
      positive(l, "λ");
      const L = show(l);
      const A = show(a);
      const top = Number.isInteger(a) ? `${a - 1}!` : `\\Gamma(${A})`;
      return continuous({
        id: "gamma", support: [0, Infinity], pdf: (x) => (x > 0 ? Math.exp(a * Math.log(l) + (a - 1) * Math.log(x) - l * x - lnGamma(a)) : x === 0 && a === 1 ? l : 0), cdf: (x) => gammaP(a, l * x),
        mean: a / l, variance: a / l ** 2,
        latex: { name: `\\Gamma(${A},\\ ${L})`, law: `f(x)=\\frac{${base(L)}^{${A}}}{${top}}x^{${show(a - 1)}}e^{-${l === 1 ? "" : L}x}\\qquad x>0`, mean: "\\frac{\\alpha}{\\lambda}", variance: "\\frac{\\alpha}{\\lambda^2}", mgf: `\\left(\\frac{${L}}{${L}-t}\\right)^{${A}}\\qquad t<${L}` },
      });
    },
  },
};

export const FAMILY_IDS = Object.keys(FAMILIES) as FamilyId[];

// ---------- events ----------

export type EventKind = "eq" | "le" | "ge" | "between";
export interface Event {
  kind: EventKind;
  a: number;
  /** Only for "between". */
  b?: number;
}

/** The smallest and largest value of the event. */
export const eventRange = ({ kind, a, b }: Event): [number, number] => (kind === "eq" ? [a, a] : kind === "le" ? [-Infinity, a] : kind === "ge" ? [a, Infinity] : [a, b!]);

export function probabilityOf(d: Distribution, from: number, to: number): number {
  if (to < from) return 0;
  const below = d.kind === "discrete" ? d.cdf(Math.ceil(from) - 1) : d.cdf(from);
  // short sums are added directly: 1 − 0.9999… would lose digits
  if (d.kind === "discrete" && Number.isFinite(from) && Number.isFinite(to) && to - from < 2000) {
    let sum = 0;
    for (let k = Math.max(Math.ceil(from), d.support[0]); k <= Math.min(to, d.support[1]); k++) sum += d.pdf(k);
    return Math.min(1, sum);
  }
  return Math.max(0, d.cdf(to) - (from === -Infinity ? 0 : below));
}

export const eventProbability = (d: Distribution, e: Event) => probabilityOf(d, ...eventRange(e));

/** P(a | b). null when P(b) = 0. */
export function conditionalProbability(d: Distribution, a: Event, b: Event): { value: number; both: number; given: number } | null {
  const [a1, a2] = eventRange(a);
  const [b1, b2] = eventRange(b);
  const given = probabilityOf(d, b1, b2);
  const both = probabilityOf(d, Math.max(a1, b1), Math.min(a2, b2));
  return given > 0 ? { value: both / given, both, given } : null;
}

/** 0.0284, and 3.2·10⁻⁷ for tiny values. */
export function show4(v: number): string {
  if (v !== 0 && Math.abs(v) < 5e-4) {
    const e = Math.floor(Math.log10(Math.abs(v)));
    return `${Number((v / 10 ** e).toFixed(2))} \\cdot 10^{${e}}`;
  }
  return String(Number(v.toFixed(4)));
}
