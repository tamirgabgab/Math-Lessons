import { plus, ring, stretch, times, type Ring } from "../steps/ring";

/** How cos 2x is written: with both functions, only with sin, or only with cos. */
export type Double = "both" | "sin" | "cos";

/** sin(nα) and cos(nα) as polynomials in sin α and cos α, which are letters `s` and `c` of a ring with `size` letters. */
export function multiple(n: number, size: number, s: number, c: number, form: Double = "both"): { sin: Ring; cos: Ring } {
  const R = ring(size);
  const [S, C, one] = [R.letter(s), R.letter(c), R.constant(1)];
  const k = Math.abs(n);
  let out: { sin: Ring; cos: Ring };
  if (k === 0) out = { sin: R.constant(0), cos: one };
  else if (k === 1) out = { sin: S, cos: C };
  else if (k === 2) {
    const [ss, cc] = [times(S, S), times(C, C)];
    out = { sin: stretch(times(S, C), 2), cos: form === "sin" ? plus(one, ss, -2) : form === "cos" ? plus(stretch(cc, 2), one, -1) : plus(cc, ss, -1) };
  } else if (k === 3) {
    const cube = (x: Ring) => times(x, times(x, x));
    out = { sin: plus(stretch(S, 3), cube(S), -4), cos: plus(stretch(cube(C), 4), C, -3) };
  } else {
    const [a, b] = [multiple(k - 2, size, s, c, form), multiple(2, size, s, c, form)];
    out = { sin: plus(times(a.sin, b.cos), times(a.cos, b.sin)), cos: plus(times(a.cos, b.cos), times(a.sin, b.sin), -1) };
  }
  return n < 0 ? { sin: stretch(out.sin, -1), cos: out.cos } : out;
}
