import { all, d, near, root, roots, type Checks } from "./num";

type P = [number, number];
const len = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const line = (a: P, b: P) => (x: number) => a[1] + ((b[1] - a[1]) / (b[0] - a[0])) * (x - a[0]);
const area = (...p: P[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
const toLine = ([x, y]: P, A: number, B: number, C: number) => Math.abs(A * x + B * y + C) / Math.hypot(A, B);
/** Every point of a curve, given by an angle, has a property. */
const around = (at: (a: number) => P, ok: (p: P) => boolean) => all(1, 40, (n) => ok(at(n * 0.31)));

export default {
  "ana.line/line-two-points": () => { const f = line([1, 5], [4, -1]); return { "y=-2x+7": f, "(3.5,0)": near(f(3.5), 0) && near(f(0), 7) }; },
  "ana.line/perpendicular": () => ({ "y=-\\frac13x+3": (x) => 1 - (x - 6) / 3 }),
  "ana.line/bisector": () => ({ "y=-2x+9": all(-3, 5, (x) => near(len([x, 9 - 2 * x], [-2, 3]), len([x, 9 - 2 * x], [6, 7]))) }),
  "ana.line/altitude-area": () => ({ "y=\\frac12x+\\frac32": (x) => (x + 3) * ((5 - 1) / 8), "S=\\frac{8\\cdot8}{2}=32": area([1, 8], [-3, 0], [5, 0]) }),
  "ana.line/rhombus": () => { const v: P[] = [[1, 2], [15, 0], [5, 10], [-9, 12]]; return { "=120": area(...v), "$B(15,0)$, $D(-9,12)$": v.every((p, i) => near(len(p, v[(i + 1) % 4]), len(v[0], v[1]))) }; },
  "ana.line/area-parameter": () => { const m = root((k) => 0.5 * 6 * (-6 / k) - 27, -5, -0.01); return { "m=-\\frac23": m, "(3.6,3.6)": near(3.6 * m + 6, 3.6) }; },
  "ana.circle/centre-point": () => ({ "=25": len([2, -1], [5, 3]) ** 2 }),
  "ana.circle/general": () => ({ "מרכז $(3,-2)$ ורדיוס $5$": around((a) => [3 + 5 * Math.cos(a), -2 + 5 * Math.sin(a)], ([x, y]) => near(x * x + y * y - 6 * x + 4 * y, 12)) }),
  "ana.circle/tangent": () => ({ "y=-\\frac43x+\\frac{25}{3}": (x) => 3 + d((t) => Math.sqrt(25 - t * t), 4) * (x - 4), "=\\frac{625}{24}": area([0, 0], [25 / 4, 0], [0, 25 / 3]), "\\left(\\frac{25}4,0\\right)": near(toLine([0, 0], 4, 3, -25), 5) }),
  "ana.circle/chord": () => { const [a, b] = roots((x) => (x - 1) ** 2 + (x + 1 - 2) ** 2 - 8); return { "$(3,4)$, $(-1,0)$": near(a, -1) && near(b, 3), "\\sqrt{4^2+4^2}=4\\sqrt2": len([a, a + 1], [b, b + 1]) }; },
  "ana.circle/centre-on-line": () => { const c: P = [13 / 3, 13 / 3 - 5]; return { "t=\\frac{13}3": near(len(c, [1, 1]), len(c, [5, 3])) && near(c[1], -2 / 3), "=\\frac{125}9$.": near(len(c, [1, 1]) ** 2, 125 / 9) }; },
  "ana.circle/tangent-axes": () => ({ "$R=1$ או $R=5$": [1, 5].every((R) => near(len([R, R], [2, 1]), R)) && roots((R) => (2 - R) ** 2 + (1 - R) ** 2 - R * R).length === 2 }),
  "ana.parabola/focus": () => ({ "מוקד $(3,0)$ ומדריך $x=-3$": all(-9, 9, (y) => near(len([(y * y) / 12, y], [3, 0]), (y * y) / 12 + 3)) }),
  "ana.parabola/from-point": () => ({ "2+\\frac p2=2+2=4": len([2, 4], [2, 0]), "y^2=8x": 4 ** 2 === 8 * 2 }),
  "ana.parabola/tangent": () => ({ "y=\\frac13x+3": (x) => 6 + d((t) => Math.sqrt(4 * t), 9) * (x - 9) }),
  "ana.parabola/chord-focus": () => { const [a, b] = roots((x) => (x - 2) ** 2 - 8 * x); return { "12+4=16": len([a, a - 2], [b, b - 2]) }; },
  "ana.parabola/tangent-parallel": () => { const gap = (y: number) => toLine([(y * y) / 6, y], 1, -2, 20); return { "\\approx6.26": Math.min(...Array.from({ length: 4001 }, (_, i) => gap(i / 200))), "y=\\frac12x+3": near((6 * 6) / 6 / 2 + 3, 6) && near(gap(6), 14 / Math.sqrt(5)) }; },
  "ana.ellipse/foci": () => ({ "(\\pm4,0)": around((a) => [5 * Math.cos(a), 3 * Math.sin(a)], (p) => near(len(p, [4, 0]) + len(p, [-4, 0]), 10)) }),
  "ana.ellipse/from-definition": () => ({ "\\frac{x^2}{25}+\\frac{y^2}{16}=1": around((a) => [5 * Math.cos(a), 4 * Math.sin(a)], (p) => near(len(p, [3, 0]) + len(p, [-3, 0]), 10)) }),
  "ana.ellipse/through-points": () => ({ "\\frac{x^2}{16}+\\frac{y^2}{12}=1": near(4 / 16 + 9 / 12, 1), "(\\pm2,0)": around((a) => [4 * Math.cos(a), Math.sqrt(12) * Math.sin(a)], (p) => near(len(p, [2, 0]) + len(p, [-2, 0]), 8)) }),
  "ana.ellipse/tangent": () => ({ "y=-\\frac23x+4": (x) => 2 + d((t) => Math.sqrt(8 * (1 - (t * t) / 18)), 3) * (x - 3) }),
  "ana.ellipse/triangle": () => { const p: P = [3, 3.2]; return { "10+6=16": len(p, [3, 0]) + len(p, [-3, 0]) + 6, "P(3,3.2)": near(area(p, [3, 0], [-3, 0]), 9.6) && near(9 / 25 + 3.2 ** 2 / 16, 1) }; },
  "ana.locus/equal-distance": () => ({ "y=-2x+9": all(-3, 6, (x) => near(len([x, 9 - 2 * x], [1, 2]), len([x, 9 - 2 * x], [5, 4]))) }),
  "ana.locus/focus-directrix": () => ({ "הפרבולה $y^2=8x$": all(-9, 9, (y) => near(len([(y * y) / 8, y], [2, 0]), (y * y) / 8 + 2)) }),
  "ana.locus/ratio": () => ({ "מרכזו $(-2,0)$ ורדיוסו $4$": around((a) => [-2 + 4 * Math.cos(a), 4 * Math.sin(a)], (p) => near(len(p, [6, 0]), 2 * len(p, [0, 0]))) }),
  "ana.locus/midpoint": () => ({ "(x-3)^2+y^2=4": around((a) => [(4 * Math.cos(a) + 6) / 2, 2 * Math.sin(a)], (p) => near(len(p, [3, 0]), 2)) }),
  "ana.locus/squeezed": () => ({ "\\frac{x^2}{36}+\\frac{y^2}{4}=1": around((a) => [6 * Math.cos(a), 2 * Math.sin(a)], ([x, y]) => near((x * x) / 36 + (y * y) / 4, 1)), "(\\pm4\\sqrt2,0)": around((a) => [6 * Math.cos(a), 2 * Math.sin(a)], (p) => near(len(p, [4 * Math.SQRT2, 0]) + len(p, [-4 * Math.SQRT2, 0]), 12)) }),
  "ana.locus/sliding": () => ({ "\\frac{x^2}{36}+\\frac{y^2}{16}=1": around((a) => { const [A, B]: P[] = [[10 * Math.cos(a), 0], [0, 10 * Math.sin(a)]]; return [A[0] * 0.6, B[1] * 0.4]; }, ([x, y]) => near((x * x) / 36 + (y * y) / 16, 1)), "x^2+y^2=25": around((a) => [5 * Math.cos(a), 5 * Math.sin(a)], (p) => near(len(p, [0, 0]), 5)) }),
} satisfies Checks as Checks;
