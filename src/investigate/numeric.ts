/** Numerical checks: finding roots and one-sided limits without the CAS. */

export type Fn = (x: number) => number;

/** Points that cover (lo, hi): dense near 0, near the marked points and near the ends, sparse far away. */
export function samplePoints(lo: number, hi: number, marks: readonly number[] = []): number[] {
  const xs: number[] = [];
  const add = (x: number) => x > lo && x < hi && xs.push(x);
  if (Number.isFinite(lo) && Number.isFinite(hi)) {
    const n = 4000;
    for (let i = 1; i < n; i++) add(lo + ((hi - lo) * i) / n);
  } else {
    for (let x = -30; x <= 30; x += 0.0137) add(x);
    for (let k = 1.45; k < 6; k += 0.01) {
      add(10 ** k);
      add(-(10 ** k));
    }
  }
  for (const m of [...marks, lo, hi]) {
    if (!Number.isFinite(m)) continue;
    add(m);
    for (let k = 1; k < 8; k += 0.25) {
      add(m + 10 ** -k);
      add(m - 10 ** -k);
    }
  }
  return xs.sort((a, b) => a - b);
}

function bisect(f: Fn, a: number, b: number): number {
  let fa = f(a);
  for (let i = 0; i < 200; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (m === a || m === b || fm === 0) return m;
    if (Math.sign(fm) === Math.sign(fa)) {
      a = m;
      fa = fm;
    } else b = m;
  }
  return (a + b) / 2;
}

/** Is x really a zero of f, compared with the values around it? */
export function isRoot(f: Fn, x: number): boolean {
  const y = Math.abs(f(x));
  if (!Number.isFinite(y)) return false;
  const h = 1e-3 * (1 + Math.abs(x));
  const around = Math.max(...[f(x - h), f(x + h)].filter(Number.isFinite).map(Math.abs), 0);
  // when the neighbours are 0 too it is underflow (e^x far left), not an isolated zero
  if (!(around > 0 && y <= 1e-6 * around)) return false;
  // near a real zero f behaves like a power of the distance; e^(1/x) left of 0 fades much faster
  return [-h, h].every((d) => {
    const far = Math.abs(f(x + d));
    const near = Math.abs(f(x + d / 4));
    return !Number.isFinite(far) || !Number.isFinite(near) || far === 0 || far <= 1e6 * near;
  });
}

/** All zeros of f found in (lo, hi), including the ones where f only touches zero (needs f'). */
export function findRoots(f: Fn, df: Fn, xs: readonly number[]): number[] {
  const roots: number[] = [];
  const push = (r: number) => {
    if (isRoot(f, r) && !roots.some((q) => Math.abs(q - r) < 1e-7 * (1 + Math.abs(r)))) roots.push(r);
  };
  let px = NaN;
  let py = NaN;
  let pd = NaN;
  for (const x of xs) {
    const y = f(x);
    const d = df(x);
    if (Number.isFinite(y)) {
      // a run of exact zeros is underflow (e^x far left), not a root
      if (y === 0 && py !== 0) push(x);
      else if (Number.isFinite(py) && y * py < 0) push(bisect(f, px, x));
      else if (Number.isFinite(py) && Number.isFinite(d) && Number.isFinite(pd) && d * pd < 0) push(bisect(df, px, x));
    }
    px = x;
    py = y;
    pd = d;
  }
  return roots.sort((a, b) => a - b);
}

/** Values of f on the way to a limit: x → a from one side, or x → ±∞. */
function approach(f: Fn, to: number, side: 1 | -1): number[] {
  const xs = Number.isFinite(to)
    ? [2, 3, 4, 5, 6, 7, 8].map((k) => to + side * 10 ** -k * (1 + Math.abs(to)))
    : [10, 30, 100, 300, 1e3, 1e4, 1e5, 1e6].map((x) => Math.sign(to) * x);
  return xs.map(f).filter((y) => !Number.isNaN(y));
}

/** Does f agree with the claimed limit? */
export function checkLimit(f: Fn, to: number, side: 1 | -1, limit: number): boolean {
  const ys = approach(f, to, side);
  if (ys.length < 3) return false;
  const last = ys.slice(-3);
  if (!Number.isFinite(limit)) {
    return last.every((y) => Math.sign(y) === Math.sign(limit)) && (Math.abs(last[2]) > 1e12 || (Math.abs(last[2]) > Math.abs(last[0]) && Math.abs(last[2]) > 1.5 * Math.abs(ys[0]) - 1e-9));
  }
  const err = ys.map((y) => Math.abs(y - limit));
  // slow limits (1 / ln x) are accepted when the error keeps shrinking
  return Math.min(...err.slice(-4)) < 1e-4 * (1 + Math.abs(limit)) || (err[err.length - 1] < err[err.length - 2] && err[err.length - 2] < err[err.length - 3]);
}

/** Estimates a limit when the CAS has no answer. null = can't tell. */
export function guessLimit(f: Fn, to: number, side: 1 | -1): number | null {
  const ys = approach(f, to, side);
  if (ys.length < 4) return null;
  const last = ys[ys.length - 1];
  if (!Number.isFinite(last)) return last;
  // a slow decay such as 1/(x ln x): already tiny and still shrinking fast
  const [a, b, c] = ys.slice(-3).map(Math.abs);
  if (c < 1e-5 && c < b / 3 && b < a / 3) return 0;
  const steps = ys.slice(1).map((y, i) => Math.abs(y - ys[i]));
  const tail = steps.slice(-3);
  if (Math.min(...tail) < 1e-6 * (1 + Math.abs(last))) {
    // rounding noise can grow at the very end, so take the value where the steps are smallest
    const best = steps.lastIndexOf(Math.min(...tail));
    return ys[best + 1];
  }
  const growing = tail[2] >= tail[1] * 0.99 && tail[1] >= tail[0] * 0.99;
  return growing && Math.abs(last) > Math.abs(ys[0]) ? Math.sign(last) * Infinity : null;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** 0.6666… → 2/3, 2.0943… → 2π/3. Returns GeoGebra syntax, or null when nothing simple fits. */
export function recognize(v: number): string | null {
  for (const [unit, name] of [[1, ""], [Math.PI, "π"]] as const) {
    for (let q = 1; q <= (name ? 24 : 100); q++) {
      const p = Math.round((v / unit) * q);
      if (Math.abs((v / unit) * q - p) > 1e-8 * q || Math.abs(p) > 1e6 || gcd(Math.abs(p), q) !== 1) continue;
      if (name && p === 0) continue;
      const top = name ? (Math.abs(p) === 1 ? (p < 0 ? "-π" : "π") : `${p} π`) : String(p);
      return q === 1 ? top : `${top} / ${q}`;
    }
  }
  return null;
}

/** v², to find a root. The square of a small number isn't 0. */
export const recognizeSquare = (v: number) => { const s = recognize(v * v); return s === "0" ? null : s; };

/** Like recognize, and also √, e^ and ln of simple numbers. Only simple forms, so a coincidence is unlikely. */
export function closedForm(v: number): string | null {
  const simple = recognize(v);
  if (simple) return simple;
  const small = (x: number, s = recognize(x)) => {
    return s && !s.includes("π") && Math.abs(x) < 200 && !/\/ (\d{3}|[3-9]\d|2[1-9])$/.test(s) ? s : null;
  };
  const root = small(v * v, recognizeSquare(v));
  if (root) return `${v < 0 ? "-" : ""}sqrt(${root})`;
  const log = v > 0 ? small(Math.log(v)) : null;
  if (log) return log === "1" ? "ℯ" : `ℯ^(${log})`;
  const exp = Math.abs(v) < 6 ? small(Math.exp(v)) : null;
  return exp ? `ln(${exp})` : null;
}
