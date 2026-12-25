import type { Answer } from "../draw/answers";
import { decimal } from "../draw/nice";
import { COLORS, line, rect, text, type Skeleton } from "../probability/shapes";
import { path } from "./chart";
import { FAMILIES, show4, type Distribution, type EventKind, type FamilyId } from "./distributions";
import { invert, lnFactorial, normalCdf } from "./special";

/** The exact law of X₁ + … + Xₙ. */
export interface SumLaw {
  kind: Distribution["kind"];
  pdf(x: number): number;
  cdf(x: number): number;
  quantile(p: number): number;
  mean: number;
  variance: number;
  /** Its name, when the family is closed under sums. */
  name: string | null;
}

export function sumLaw(id: FamilyId, values: number[], n: number): SumLaw {
  if (!Number.isInteger(n) || n < 1 || n > 500) throw new Error("n צריך להיות מספר שלם בין 1 ל-500");
  const show = (v: number) => decimal(v).latex;
  const one = FAMILIES[id].make(values, show);
  const named = (family: FamilyId, next: number[]): SumLaw => {
    const d = FAMILIES[family].make(next, show);
    return { kind: d.kind, pdf: d.pdf, cdf: d.cdf, quantile: d.quantile, mean: d.mean, variance: d.variance, name: d.latex.name };
  };
  const [a, b] = values;
  if (one.variance === 0) throw new Error("המשתנה קבוע, ולכן אין מה לקרב");
  if (n === 1) return named(id, values);
  switch (id) {
    case "bernoulli": return named("binomial", [n, a]);
    case "binomial": return named("binomial", [n * a, b]);
    case "poisson": return named("poisson", [n * a]);
    case "geometric": return named("negative-binomial", [n, a]);
    case "negative-binomial": return named("negative-binomial", [n * a, b]);
    case "exponential": return named("gamma", [n, a]);
    case "gamma": return named("gamma", [n * a, b]);
    case "normal": return named("normal", [n * a, b * Math.sqrt(n)]);
    case "uniform": return uniformSum(a, b, n);
    default: return latticeSum(one, n);
  }
}

/** A finite number of whole values: the probabilities are convolved, by doubling. */
function latticeSum(d: Distribution, n: number): SumLaw {
  const [lo, hi] = d.support;
  if ((hi - lo) * n > 6000) throw new Error("יותר מדי ערכים אפשריים. הקטן את n או את הטווח");
  const convolve = (p: number[], q: number[]) => {
    const out = new Array<number>(p.length + q.length - 1).fill(0);
    p.forEach((x, i) => { if (x > 1e-18) q.forEach((y, j) => { out[i + j] += x * y; }); });
    return out;
  };
  let base = Array.from({ length: hi - lo + 1 }, (_, i) => d.pdf(lo + i));
  let sum: number[] | null = null;
  for (let k = n; k > 0; k = Math.floor(k / 2)) {
    if (k % 2) sum = sum ? convolve(sum, base) : base;
    if (k > 1) base = convolve(base, base);
  }
  const p = sum!;
  const total: number[] = [];
  p.reduce((s, x, i) => (total[i] = s + x), 0);
  const from = lo * n;
  return {
    kind: "discrete",
    pdf: (x) => (Number.isInteger(x) ? p[x - from] ?? 0 : 0),
    cdf: (x) => (x < from ? 0 : Math.min(1, total[Math.min(p.length - 1, Math.floor(x) - from)])),
    quantile: (q) => from + total.findIndex((t, i) => t >= q - 1e-12 || i === p.length - 1),
    mean: d.mean * n,
    variance: d.variance * n,
    name: null,
  };
}

/** Uniform variables: the piecewise polynomial for a small n, and the characteristic function for a large one. */
function uniformSum(a: number, b: number, n: number): SumLaw {
  const w = b - a;
  let pdf01: (x: number) => number;
  let cdf01: (x: number) => number;
  if (n <= 12) {
    const alternating = (x: number, power: number) => {
      let s = 0;
      for (let k = 0; k <= Math.floor(x); k++) s += (k % 2 ? -1 : 1) * Math.exp(lnFactorial(n) - lnFactorial(k) - lnFactorial(n - k) - lnFactorial(power)) * (x - k) ** power;
      return s;
    };
    // the lower half is the accurate one, and the law is symmetric
    pdf01 = (x) => alternating(Math.min(x, n - x), n - 1);
    cdf01 = (x) => (x <= n / 2 ? alternating(x, n) : 1 - alternating(n - x, n));
  } else {
    // the density has a bounded range, so a Fourier series of that length is exact
    const h = (2 * Math.PI) / (n + 1);
    const c: number[] = [];
    for (let k = 1; k * h < 80; k++) c.push((Math.sin((k * h) / 2) / ((k * h) / 2)) ** n);
    pdf01 = (x) => Math.max(0, (h / Math.PI) * (0.5 + c.reduce((s, v, k) => s + v * Math.cos((k + 1) * h * (x - n / 2)), 0)));
    cdf01 = (x) => 0.5 + (1 / Math.PI) * ((h * (x - n / 2)) / 2 + c.reduce((s, v, k) => s + (v * Math.sin((k + 1) * h * (x - n / 2))) / (k + 1), 0));
  }
  const unit = (x: number) => (x - n * a) / w;
  const cdf = (x: number) => (unit(x) <= 0 ? 0 : unit(x) >= n ? 1 : Math.min(1, Math.max(0, cdf01(unit(x)))));
  return {
    kind: "continuous",
    pdf: (x) => (unit(x) <= 0 || unit(x) >= n ? 0 : pdf01(unit(x)) / w),
    cdf,
    quantile: (p) => invert(cdf, p, n * a, n * b),
    mean: (n * (a + b)) / 2,
    variance: (n * w * w) / 12,
    name: null,
  };
}

export type Scale = "sum" | "mean";
const phi = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);

export interface CltInput {
  id: FamilyId;
  values: number[];
  n: number;
  scale: Scale;
  kind: Exclude<EventKind, "eq">;
  /** Values of the sum or of the mean, as `scale` says. */
  a: number;
  b: number;
}

export function clt({ id, values, n, scale, kind, a, b }: CltInput): { law: SumLaw; answers: Answer[]; exact: number; approx: number } {
  const law = sumLaw(id, values, n);
  const one = FAMILIES[id].make(values, (v) => decimal(v).latex);
  if (kind === "between" && !(a <= b)) throw new Error("בקטע, הערך הראשון צריך להיות הקטן");
  const k = scale === "mean" ? n : 1;
  const lattice = law.kind === "discrete";
  // rounding noise of a mean times n must not move a whole value
  const whole = (x: number) => (Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : x);
  const [A, B] = [whole(a * k), whole(b * k)];
  const sd = Math.sqrt(law.variance);
  const below = (x: number) => (lattice ? law.cdf(Math.ceil(x) - 1) : law.cdf(x));
  const exact = kind === "le" ? law.cdf(A) : kind === "ge" ? 1 - below(A) : law.cdf(B) - below(A);
  const [lo, hi] = [kind === "le" ? -Infinity : lattice ? Math.ceil(A) - 0.5 : A, kind === "ge" ? Infinity : lattice ? Math.floor(kind === "le" ? A : B) + 0.5 : kind === "le" ? A : B];
  const z = (x: number) => (x - law.mean) / sd;
  const approx = normalCdf(z(hi)) - normalCdf(z(lo));
  const d = (v: number) => decimal(v).latex;
  const S = "S_n";
  const name = scale === "sum" ? S : "\\overline{X}_n";
  const say = (N: string, x: number, y: number) => (kind === "le" ? `${N}\\le ${d(x)}` : kind === "ge" ? `${N}\\ge ${d(x)}` : `${d(x)}\\le ${N}\\le ${d(y)}`);
  const zText = (x: number) => `\\frac{${d(x)}-${law.mean < 0 ? `(${d(law.mean)})` : d(law.mean)}}{${d(sd)}}`;
  const Phi = (x: number) => `\\Phi(${show4(z(x))})`;
  const result = kind === "le" ? Phi(hi) : kind === "ge" ? `1-${Phi(lo)}` : `${Phi(hi)}-${Phi(lo)}`;
  const edges = [lo, hi].filter(Number.isFinite);
  return {
    law,
    exact,
    approx,
    answers: [
      { id: "one", title: "משתנה אחד", answer: `$X_i\\sim ${one.latex.name}$, $E(X_i)=${d(one.mean)}$, $V(X_i)=${d(one.variance)}$` },
      { id: "sum", title: "הסכום והממוצע", answer: `$E(S_n)=n\\mu=${d(law.mean)}$, $V(S_n)=n\\sigma^2=${d(law.variance)}$\n$E(\\overline{X}_n)=\\mu=${d(one.mean)}$, $V(\\overline{X}_n)=\\frac{\\sigma^2}{n}=${d(one.variance / n)}$` },
      { id: "law", title: "ההתפלגות", answer: `לפי משפט הגבול המרכזי, בקירוב: $S_n\\approx N(${d(law.mean)},\\ ${d(law.variance)})$, $\\overline{X}_n\\approx N(${d(one.mean)},\\ ${d(one.variance / n)})$${law.name ? `\nההתפלגות המדויקת של הסכום: $S_n\\sim ${law.name}$.` : ""}` },
      {
        id: "approx",
        title: "ההסתברות בקירוב נורמלי",
        question: `$X_1,\\dots,X_{${n}}$ בלתי תלויים, $X_i\\sim ${one.latex.name}$. חשב בקירוב את $P\\left(${say(name, a, b)}\\right)$.`,
        answer: `${scale === "mean" ? `עוברים לסכום: $P\\left(${say(name, a, b)}\\right)=P\\left(${say(S, A, B)}\\right)$\n` : ""}${lattice ? `הסכום מקבל ערכים שלמים, ולכן עושים **תיקון רציפות**: ${edges.map((x) => `$${d(x)}$`).join(" ו-")}.\n` : ""}${edges.map((x) => `$z=${zText(x)}=${show4(z(x))}$`).join(", ")}\n$P\\approx ${result}\\approx ${show4(approx)}$`,
      },
      { id: "exact", title: "הערך המדויק והשגיאה", answer: `הערך המדויק: $${show4(exact)}$\nשגיאת הקירוב: $${show4(Math.abs(exact - approx))}$` },
    ],
  };
}

const [W, H] = [420, 190];

/** The exact law of the sum against the normal curve with the same mean and variance. */
export function cltPicture(law: SumLaw, n: number, scale: Scale): Skeleton[] {
  const sd = Math.sqrt(law.variance);
  const [left, right] = [law.mean - 3.6 * sd, law.mean + 3.6 * sd];
  const X = (x: number) => ((x - left) / (right - left)) * W;
  const normal = (x: number) => phi((x - law.mean) / sd) / sd;
  const out: Skeleton[] = [];
  const xs = Array.from({ length: 121 }, (_, i) => left + ((right - left) * i) / 120);
  const ks: number[] = [];
  if (law.kind === "discrete") for (let k = Math.ceil(left); k <= right; k++) ks.push(k);
  const heights = law.kind === "discrete" ? ks.map(law.pdf) : xs.map(law.pdf);
  const top = Math.min(Math.max(...heights.filter(Number.isFinite), normal(law.mean)), 4 * normal(law.mean));
  const Y = (y: number) => H - (Math.min(y, top) / top) * H;
  if (law.kind === "discrete") {
    const w = W / (right - left);
    if (ks.length <= 45) ks.forEach((k, i) => { if (heights[i] > top * 1e-3) out.push(rect(X(k) - w / 2, Y(heights[i]), w, H - Y(heights[i]), { stroke: "#1971c2", fill: "#a5d8ff", strokeWidth: 1 })); });
    else out.push(path([[X(ks[0]), H], ...ks.flatMap((k, i): [number, number][] => [[X(k) - w / 2, Y(heights[i])], [X(k) + w / 2, Y(heights[i])]]), [X(ks[ks.length - 1]), H], [X(ks[0]), H]], { color: "#1971c2", fill: "#a5d8ff", width: 1 }));
  } else out.push(path([[X(left), H], ...xs.map((x, i): [number, number] => [X(x), Y(heights[i])]), [X(right), H], [X(left), H]], { color: "#1971c2", fill: "#a5d8ff", width: 1 }));
  out.push(path(xs.map((x) => [X(x), Y(normal(x))]), { color: COLORS.sets[1], width: 3 }), line(-8, H, W + 8, H, { width: 1 }));
  for (const t of [-2, 0, 2]) {
    const x = law.mean + t * sd;
    out.push(line(X(x), H, X(x), H + 6, { width: 1 }), text(X(x), H + 20, String(Number((scale === "mean" ? x / n : x).toPrecision(4))), { size: 16 }));
  }
  out.push(text(W / 2, -22, `n = ${n}`, { size: 18 }));
  return out;
}

/** The same law for growing n, two in a row. */
export function cltGrowth(id: FamilyId, values: number[], scale: Scale, ns: readonly number[] = [1, 2, 5, 30]): Skeleton[] {
  return ns.flatMap((n, i) => cltPicture(sumLaw(id, values, n), n, scale).map((s) => ({ ...s, x: (s.x ?? 0) + (i % 2) * (W + 60), y: (s.y ?? 0) + Math.floor(i / 2) * (H + 100) })) as Skeleton[]);
}
