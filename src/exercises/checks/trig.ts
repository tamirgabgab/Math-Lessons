import { acos, all, asin, atan, cos, near, roots, sin, tan, type Checks } from "./num";

const only = (f: (x: number) => number, a: number, b: number, want: number[]) => { const got = roots(f, a - 0.0123, b + 0.0157, 80000); return got.length === want.length && got.every((x, i) => near(x, want[i], 1e-5)); };
const identity = (f: (x: number) => number, g: (x: number) => number) => all(1, 40, (n) => near(f(n * 4.37), g(n * 4.37)));

export default {
  "trig.identities/from-sin": () => ({ "\\cos\\alpha=\\frac45": cos(asin(0.6)), "\\tan\\alpha=\\frac34": tan(asin(0.6)) }),
  "trig.identities/values": () => ({ "=1+1-1": 2 * sin(30) + tan(45) - 4 * cos(60) ** 2 }),
  "trig.identities/complement": () => ({ "**תשובה:** $1$": identity((a) => (sin(90 - a) / sin(180 - a)) * tan(a), () => 1) }),
  "trig.identities/obtuse": () => ({ "\\cos\\alpha=-\\frac{12}{13}": cos(180 - asin(5 / 13)) }),
  "trig.identities/tan-expression": () => { const a = atan(2); return { "\\frac{3\\cdot2+1}{2-1}": (3 * sin(a) + cos(a)) / (sin(a) - cos(a)), "**תשובה:** $7$": near((3 * sin(a) + cos(a)) / (sin(a) - cos(a)), 7) }; },
  "trig.identities/prove-one": () => ({ "1+\\sin2x": identity((x) => (sin(x) + cos(x)) ** 2, (x) => 1 + sin(2 * x)) }),
  "trig.identities/prove-half": () => ({ "=\\tan x": identity((x) => (1 - cos(2 * x)) / sin(2 * x), tan) }),
  "trig.identities/sum": () => ({ "\\cos75^\\circ=\\frac{\\sqrt6-\\sqrt2}{4}": cos(75) }),
  "trig.equations/basic": () => ({ "$x=30^\\circ$ או $x=150^\\circ$": only((x) => 2 * sin(x) - 1, 0, 360, [30, 150]) }),
  "trig.equations/double": () => ({ "$x=30^\\circ$ או $x=150^\\circ$": only((x) => cos(2 * x) - 0.5, 0, 180, [30, 150]) }),
  // at x = 0 the curve only touches the axis, so it's checked by itself
  "trig.equations/quadratic": () => ({ "x=0^\\circ,\\ 60^\\circ,\\ 300^\\circ": near(2 * cos(0) ** 2 - 3 * cos(0) + 1, 0) && only((x) => 2 * cos(x) ** 2 - 3 * cos(x) + 1, 5, 355, [60, 300]) }),
  "trig.equations/factor": () => ({ "x=30^\\circ,\\ 90^\\circ,\\ 150^\\circ": only((x) => sin(2 * x) - cos(x), 0, 180, [30, 90, 150]) }),
  "trig.equations/to-tan": () => ({ "$x=60^\\circ$ או $x=-120^\\circ$": only((x) => sin(x) - Math.sqrt(3) * cos(x), -180, 180, [-120, 60]) }),
  "trig.equations/identity-first": () => ({ "x=0^\\circ,\\ 60^\\circ,\\ 300^\\circ": near(3 * cos(0), 3) && only((x) => 2 * sin(x) ** 2 + 3 * cos(x) - 3, 5, 355, [60, 300]) }),
  "trig.plane/right": () => ({ "\\approx6.88": 12 * sin(35), "\\approx9.83": 12 * cos(35) }),
  "trig.plane/elevation": () => ({ "\\approx24.99": 40 * tan(32), "\\approx26.59": 40 * tan(32) + 1.6 }),
  "trig.plane/sine-law": () => ({ "\\approx11.31": (10 * sin(60)) / sin(50), "\\approx6.53": 5 / sin(50) }),
  "trig.plane/area": () => ({ "$\\gamma=30^\\circ$ או $\\gamma=150^\\circ$": only((g) => (8 * 15 * sin(g)) / 2 - 30, 1, 179, [30, 150]) }),
  "trig.plane/two-triangles": () => { const ad = (6 * sin(40)) / sin(30); return { "\\approx7.71": ad, "AD=DC": near((ad * sin(180 - 70 - 55)) / sin(55), ad) }; },
  "trig.plane/general": () => ({ "=25\\sqrt3": 0.5 * 10 * 10 * sin(120), "\\approx43.3": 50 * sin(120), "S=b^2\\sin\\alpha\\cos\\alpha": identity((a) => 0.5 * 49 * sin(180 - 2 * a), (a) => 49 * sin(a) * cos(a)) }),
  "trig.plane/cosine-law": () => { const c = Math.sqrt(49 + 64 - 56); return { "\\approx7.55": c, "\\approx53.41^\\circ": acos((64 + c * c - 49) / (2 * 8 * c)), "\\approx0.803": (7 * sin(60)) / c }; },
  "trig.plane/median-length": () => ({ "\\sphericalangle A=120^\\circ": near(acos((36 + 100 - 196) / 120), 120), "\\approx4.36": Math.sqrt((2 * 36 + 2 * 100 - 196) / 4), "AM=\\sqrt{19}": Math.sqrt((2 * 36 + 2 * 100 - 196) / 4), "=\\frac{11}{14}": (36 + 196 - 100) / 168 }),
} satisfies Checks as Checks;

