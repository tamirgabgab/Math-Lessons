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
