/** Curves of y' = f(x, y) by numbers, for the direction field. */

export type Fn2 = (x: number, y: number) => number;
export type P = readonly [number, number];
export interface Frame { left: number; right: number; bottom: number; top: number }

/**
 * The solution through a point, to one side of it. The steps are equal along the curve and not along x,
 * so a curve that climbs to infinity stays smooth. It ends at the frame, or where the tangent is vertical.
 */
export function flow(f: Fn2, from: P, side: 1 | -1, r: Frame): P[] {
  const [w, h] = [r.right - r.left, r.top - r.bottom];
  // both axes are measured by the frame
  const way = (x: number, y: number): P | null => {
    const m = f(x, y) * (w / h);
    if (!Number.isFinite(m) || Math.abs(m) > 400) return null;
    const n = Math.hypot(1, m);
    return [(side * w) / n, (side * m * h) / n];
  };
  const out: P[] = [from];
  const ds = 1 / 500;
  let [x, y] = from;
  for (let i = 0; i < 4000; i++) {
    const a = way(x, y);
    const b = a && way(x + (a[0] * ds) / 2, y + (a[1] * ds) / 2);
    const c = b && way(x + (b[0] * ds) / 2, y + (b[1] * ds) / 2);
    const d = c && way(x + c[0] * ds, y + c[1] * ds);
    if (!d) break;
    x += (ds * (a![0] + 2 * b![0] + 2 * c![0] + d[0])) / 6;
    y += (ds * (a![1] + 2 * b![1] + 2 * c![1] + d[1])) / 6;
    out.push([x, y]);
    if (x < r.left || x > r.right || y < r.bottom - h / 4 || y > r.top + h / 4) break;
  }
  return out;
}

/** y on the curve at x, or null when the curve doesn't get there. */
export function along(curve: readonly P[], x: number): number | null {
  for (let i = 1; i < curve.length; i++) {
    const [[a, p], [b, q]] = [curve[i - 1], curve[i]];
    if ((a - x) * (b - x) <= 0 && a !== b) return p + ((x - a) / (b - a)) * (q - p);
  }
  return null;
}

/** Euler's method: every step goes along the slope at its beginning. */
export function euler(f: Fn2, from: P, h: number, r: Frame): P[] {
  const out: P[] = [from];
  let [x, y] = from;
  while (out.length < 400) {
    const m = f(x, y);
    if (!Number.isFinite(m)) break;
    [x, y] = [Number((x + h).toPrecision(12)), y + h * m];
    if (x > r.right + 1e-9 || Math.abs(y) > 1e6) break;
    out.push([x, y]);
  }
  return out;
}

/** Is there more than one solution through the point? It is found by leaving from points very near it. */
export function branches(f: Fn2, [x, y]: P, r: Frame): P[][] {
  const tiny = 1e-11 * (r.top - r.bottom);
  const middle = along(flow(f, [x, y], 1, r), x + (r.right - x) / 4);
  if (!Number.isFinite(f(x, y)) || x >= r.right) return [];
  return [tiny, -tiny].flatMap((d) => {
    const curve = flow(f, [x, y + d], 1, r);
    const there = along(curve, x + (r.right - x) / 4);
    // continuous dependence would keep the two curves together
    return (there === null) !== (middle === null) || (there !== null && middle !== null && Math.abs(there - middle) > 1e-3 * (r.top - r.bottom)) ? [curve] : [];
  });
}
