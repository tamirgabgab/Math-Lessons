import type { Fn } from "../investigate/numeric";

/** ∫ f over (a, b), where the ends may be infinite or singular (double exponential rule). NaN when it doesn't settle. */
export function quad(f: Fn, a: number, b: number): number {
  if (a === b) return 0;
  if (a > b) return -quad(f, b, a);
  if (a === -Infinity && b === Infinity) return quad(f, a, 0) + quad(f, 0, b);
  if (a === -Infinity) return quad((x) => f(-x), -b, Infinity);
  const half = Math.PI / 2;
  // x(t) and dx/dt; the distance from the ends is computed without cancellation
  const node = (t: number): [number, number] => {
    if (b === Infinity) {
      const x = Math.exp(half * Math.sinh(t));
      return [a + x, half * Math.cosh(t) * x];
    }
    const s = half * Math.sinh(t);
    const w = (b - a) / 2;
    const near = (2 * w) / (1 + Math.exp(2 * Math.abs(s)));
    return [t < 0 ? a + near : b - near, (w * half * Math.cosh(t)) / Math.cosh(s) ** 2];
  };
  let h = 0.5;
  let previous = NaN;
  for (let level = 0; level < 8; level++, h /= 2) {
    let sum = 0;
    for (let k = -Math.floor(6.5 / h); k <= 6.5 / h; k++) {
      const [x, w] = node(k * h);
      if (x <= a || x >= b || !(w > 1e-300) || !Number.isFinite(w)) continue;
      const y = f(x) * w;
      if (Number.isFinite(y)) sum += y;
    }
    sum *= h;
    if (Math.abs(sum - previous) < 1e-11 * (1 + Math.abs(sum))) return sum;
    if (level === 7 && Math.abs(sum - previous) < 1e-6 * (1 + Math.abs(sum))) return sum;
    previous = sum;
  }
  return NaN;
}

/** ∫ f over (a, b), where f may also have corners and jumps, which `quad` can't settle. NaN when it diverges. */
export function quadBent(f: Fn, a: number, b: number): number {
  const settled = (all: number) => (Number.isNaN(all) ? quad(f, a, b) : all);
  if (Number.isFinite(b - a)) return settled(halved(f, a, b, 8));
  if (a === -Infinity) return quadBent((x) => f(-x), b === Infinity ? 0 : -b, Infinity) + (b === Infinity ? quadBent(f, 0, b) : 0);
  const near = (t: number) => f(a + t / (1 - t)) / (1 - t) ** 2;
  const [all, tail] = [halved(near, 0, 1 - 1e-6, 32), halved(near, 1 - 1e-6, 1 - 1e-9, 1)];
  if (Math.abs(tail) < 1e-12) return settled(all);
  const exact = quad(f, a, b);
  // what is left out after a tail that is this small doesn't count
  return Number.isNaN(exact) && Math.abs(tail) < 1e-5 ? all + tail : exact;
}
/** Simpson's rule on N parts, each halved where it isn't exact enough yet. NaN when that never ends. */
function halved(f: Fn, a: number, b: number, N: number): number {
  let left = 5000;
  const part = (p: number, fp: number, m: number, fm: number, q: number, fq: number, depth: number): number => {
    const [l, r] = [(p + m) / 2, (m + q) / 2];
    const [fl, fr] = [f(l), f(r)];
    left -= 2;
    const whole = ((q - p) * (fp + 4 * fm + fq)) / 6;
    const two = ((q - p) * (fp + 4 * fl + 2 * fm + 4 * fr + fq)) / 12;
    if (Math.abs(two - whole) < 1e-11 * (1 + Math.abs(two))) return two + (two - whole) / 15;
    return left < 0 || !depth || Number.isNaN(two) ? NaN : part(p, fp, l, fl, m, fm, depth - 1) + part(m, fm, r, fr, q, fq, depth - 1);
  };
  let sum = 0;
  for (let i = 0; i < N && !Number.isNaN(sum); i++) {
    const [p, m, q] = [0, 0.5, 1].map((t) => a + ((b - a) * (i + t)) / N);
    sum += part(p, f(p), m, f(m), q, f(q), 45);
  }
  return sum;
}
