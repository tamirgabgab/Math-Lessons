import { all, near, roots, type Checks } from "./num";

type Z = [number, number];
const mul = ([a, b]: Z, [c, d]: Z): Z => [a * c - b * d, a * d + b * c];
const add = ([a, b]: Z, [c, d]: Z): Z => [a + c, b + d];
const abs = ([a, b]: Z) => Math.hypot(a, b);
const is = (a: Z, b: Z) => near(a[0], b[0]) && near(a[1], b[1]);
const pow = (z: Z, n: number): Z => (n ? mul(z, pow(z, n - 1)) : [1, 0]);
const s3 = Math.sqrt(3);
const polar = (r: number, a: number): Z => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)];
const around = (c: Z, r: number, ok: (z: Z) => boolean) => all(1, 40, (n) => ok(add(c, polar(r, n * 17))));

export default {
  "cx.algebra/operations": () => ({ "$11-10i$ ו-$2-i$": is(mul([3, 2], [1, -4]), [11, -10]) && is(mul([2, 1], [2, -1]), [5, 0]) }),
  "cx.algebra/quadratic": () => ({ "z=2\\pm3i": [3, -3].every((y) => { const z: Z = [2, y]; return is(add(add(mul(z, z), mul([-4, 0], z)), [13, 0]), [0, 0]); }) }),
  "cx.algebra/conjugate": () => ({ "z=3+4i": is(add([3, 4], [6, -8]), [9, -4]) }),
  "cx.algebra/square-root": () => ({ "$z=3+2i$ או $z=-3-2i$": is(pow([3, 2], 2), [5, 12]) && is(pow([-3, -2], 2), [5, 12]) }),
  "cx.algebra/modulus-equation": () => ({ "$z=-1+\\sqrt3+3i$ או $z=-1-\\sqrt3+3i$": [-1 + s3, -1 - s3].every((x) => is([x * x + 9 + 2 * x, 6], [11, 6])) && roots((x) => x * x + 2 * x - 2).length === 2 }),
  "cx.polar/to-polar": () => ({ "2(\\cos60^\\circ+i\\sin60^\\circ)": is(polar(2, 60), [1, s3]) }),
  "cx.polar/product": () => ({ "$6i$": is(mul(polar(3, 40), polar(2, 50)), [0, 6]) }),
  "cx.polar/power": () => ({ "$32i$": is(pow([1, 1], 10), [0, 32]) }),
  "cx.polar/roots": () => ({ "$z=1+\\sqrt3\\,i$, $z=-2$, $z=1-\\sqrt3\\,i$": ([[1, s3], [-2, 0], [1, -s3]] as Z[]).every((z) => is(pow(z, 3), [-8, 0])) }),
  "cx.polar/roots-polygon": () => ({ "z=\\pm2\\pm2i": ([[2, 2], [-2, 2], [-2, -2], [2, -2]] as Z[]).every((z) => is(pow(z, 4), [-64, 0])), "4^2=16": 16 }),
  "cx.locus/circle": () => ({ "מרכזו $(3,-2)$ ורדיוסו $5$": around([3, -2], 5, (z) => near(abs(add(z, [-3, 2])), 5)) }),
  "cx.locus/line": () => ({ "y=\\frac12x+\\frac32": all(-9, 9, (x) => near(abs([x - 2, x / 2 + 1.5]), abs([x, x / 2 + 1.5 - 4]))) }),
  "cx.locus/ratio": () => ({ "(x+2)^2+y^2=16": around([-2, 0], 4, (z) => near(abs(add(z, [-6, 0])), 2 * abs(z))) }),
  "cx.locus/real": () => ({ "(x-1)^2+y^2=1": around([1, 0], 1, ([x, y]) => near(mul([x, y], [x - 2, -y])[0], 0)) }),
  "cx.locus/greatest": () => ({ "הגדול ביותר $7$, הקטן ביותר $3$": around([3, 4], 2, (z) => abs(z) <= 7 + 1e-9 && abs(z) >= 3 - 1e-9), "z=\\frac{21}5+\\frac{28}5i": near(abs([4.2, 5.6]), 7) && near(abs([1.2, 1.6]), 2) }),
} satisfies Checks as Checks;
