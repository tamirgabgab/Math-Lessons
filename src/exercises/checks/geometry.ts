import { cos, near, root, sin, type Checks } from "./num";

type P = [number, number];
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const len = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const along = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const angle = (a: P, v: P, b: P) => { const [p, q] = [sub(a, v), sub(b, v)]; return (Math.acos((p[0] * q[0] + p[1] * q[1]) / Math.hypot(...p) / Math.hypot(...q)) * 180) / Math.PI; };
const area = (...p: P[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
const cross = (a: P, b: P, c: P, d: P): P => { const [u, v, w] = [sub(b, a), sub(d, c), sub(c, a)]; const t = (w[0] * v[1] - w[1] * v[0]) / (u[0] * v[1] - u[1] * v[0]); return along(a, b, t); };
/** The third corner, from the distances to two corners on the x axis. */
const third = (b: P, c: P, ab: number, ac: number): P => { const x = (ab * ab - ac * ac + (c[0] - b[0]) ** 2) / (2 * (c[0] - b[0])); return [b[0] + x, Math.sqrt(ab * ab - x * x)]; };
const on = (r: number, a: number): P => [r * cos(a), r * sin(a)];

export default {
  "geo.triangles/isosceles-angles": () => {
    const [A, B, C]: P[] = [[0, 0], [1, 0], on(1, 40)];
    const D = along(A, C, len(A, B) / (len(A, B) + len(B, C)));
    return { "\\sphericalangle BDC=75^\\circ": near(angle(B, D, C), 75), "=70^\\circ": near(angle(A, B, C), 70) };
  },
  "geo.triangles/pythagoras": () => { const A = third([0, 0], [10, 0], 13, 13); return { "h=\\sqrt{13^2-5^2}=12": A[1], "=60": area(A, [0, 0], [10, 0]) }; },
  "geo.triangles/congruent": () => { const [A, B, C]: P[] = [[0, 0], [5, 0], on(5, 52)]; return { "BE=CD": near(len(B, along(A, C, 0.3)), len(C, along(A, B, 0.3))) }; },
  "geo.triangles/median-right": () => { const [C, A, B]: P[] = [[0, 0], [5, 0], [0, 12]]; const M = along(A, B, 0.5); return { "BC=\\sqrt{13^2-5^2}=12": len(B, C), "שטח $AMC$ הוא $15$": near(area(A, M, C), 15) && near(len(C, M), 6.5) }; },
  "geo.triangles/bisector": () => {
    const [B, C]: P[] = [[0, 0], [15, 0]];
    const A = third(B, C, 12, 8);
    const x = root((t) => angle(B, A, [t, 0]) - angle([t, 0], A, C), 1, 14);
    return { "$BD=9$, $DC=6$": near(x, 9), "=\\frac32": area(A, B, [x, 0]) / area(A, C, [x, 0]) };
  },
  "geo.triangles/double-angle": () => {
    const [B, C]: P[] = [[0, 0], on(1, 36)];
    const A: P = [1, 0];
    const D = along(B, C, root((t) => len(along(B, C, t), A) - len(along(B, C, t), B), 0.1, 0.9));
    return { "\\alpha=36^\\circ": near(len(A, C), len(A, D)) && near(angle(A, C, B), 72) };
  },
  "geo.quads/rhombus": () => ({ "a=\\sqrt{5^2+12^2}=13": len([5, 0], [0, 12]), "=120": area([5, 0], [0, 12], [-5, 0], [0, -12]) }),
  "geo.quads/trapezoid-midline": () => ({ "x=8": root((x) => (x + x + 6) / 2 - 11, 0, 20), "$14$ ס״מ": (8 + 14) / 2 === 11 }),
  "geo.quads/prove-parallelogram": () => { const [A, B, C, D]: P[] = [[0, 0], [7, 0], [9, 4], [2, 4]]; const [E, F] = [along(A, B, 0.5), along(C, D, 0.5)]; return { "AE=CF": near(len(A, E), len(C, F)) && near(len(E, C), len(A, F)) }; },
  "geo.quads/isosceles-trapezoid": () => { const [A, B, C, D]: P[] = [[0, 0], [18, 0], [13, 12], [5, 12]]; return { "h=\\sqrt{13^2-5^2}=12": len(A, D) === 13 && len(C, D) === 8, "=156": area(A, B, C, D), "\\approx17.69": len(A, C), "=\\sqrt{313}": len(A, C) }; },
  "geo.quads/square-in": () => { const p: P[] = [[0.25, 0], [1, 0.25], [0.75, 1], [0, 0.75]]; return { "היחס הוא $\\frac58$": near(area(...p), 5 / 8), "=90^\\circ": near(angle(p[3], p[0], p[1]), 90) && near(len(p[0], p[1]), len(p[1], p[2])) }; },
  "geo.quads/diagonal-parts": () => {
    const [A, B, C, D]: P[] = [[0, 0], [10, 0], [13, 6], [3, 6]];
    const E = along(B, C, 0.5);
    const F = cross(A, E, B, D);
    return { "\\frac{BF}{FD}=\\frac{BE}{AD}=\\frac12": len(B, F) / len(F, D), "\\frac14\\cdot20=5": (area(B, F, E) * 60) / area(A, B, C, D) };
  },
  "geo.similarity/thales": () => { const [A, B, C]: P[] = [[0, 0], [10, 0], on(12.5, 48)]; const E = along(A, C, 5 / 12.5); return { "=7.5": len(E, C), "\\frac{AD}{DB}=\\frac{AE}{EC}": near(sub(E, [4, 0])[1] / sub(E, [4, 0])[0], sub(C, B)[1] / sub(C, B)[0]) }; },
  "geo.similarity/shadow": () => ({ "h=9": (1.5 / 2) * 12 }),
  "geo.similarity/area-ratio": () => { const [A, B, C]: P[] = [[0, 0], [5, 0], [2, 4]]; const s = area(A, along(A, B, 0.4), along(A, C, 0.4)); return { "75-12=63": (12 * (area(A, B, C) - s)) / s }; },
  "geo.similarity/altitude": () => { const y = root((t) => angle([0, 0], [4, t], [13, 0]) - 90, 0.1, 30); return { "CH=6": y }; },
  "geo.similarity/inscribed-square": () => { const [A, B, C]: P[] = [[4, 8], [0, 0], [12, 0]]; const w = (y: number) => cross(A, C, [0, y], [1, y])[0] - cross(A, B, [0, y], [1, y])[0]; return { "x=4.8": root((y) => w(y) - y, 0.1, 7.9) }; },
  "geo.similarity/trapezoid-diagonals": () => { const [A, B, C, D]: P[] = [[1, 5], [7, 5], [9, 0], [0, 0]]; const O = cross(A, C, B, D); const k = 8 / area(A, B, O); return { "8+18+12+12=50": k * area(A, B, C, D), "8\\cdot\\frac94=18": k * area(C, D, O) }; },
  "geo.circle/central": () => { const [A, B, C, O]: P[] = [on(1, 0), on(1, 110), on(1, 220), [0, 0]]; return { "\\sphericalangle ACB=55^\\circ": near(angle(A, C, B), 55), "=35^\\circ": near(angle(O, A, B), 35) }; },
  "geo.circle/chord-distance": () => ({ "=8": Math.sqrt(100 - 36), "$16$ ס״מ": near(len([-8, 6], [8, 6]), 16) && near(len([0, 0], [8, 6]), 10) }),
  "geo.circle/two-tangents": () => { const [A, B]: P[] = [on(5, 60), on(5, -60)]; const Pt: P = [10, 0]; return { "PO=2\\cdot5=10": near(angle(A, Pt, B), 60) && near(angle([0, 0], A, Pt), 90), "PA=\\sqrt{10^2-5^2}=5\\sqrt3": len(A, Pt) }; },
  "geo.circle/cyclic": () => { const [A, B, C, D]: P[] = [on(1, 180), on(1, 0), on(1, 50), on(1, 120)]; return { "=65^\\circ": near(angle(B, A, C), 25) && near(angle(A, B, C), 65), "=115^\\circ": near(angle(A, D, C), 115) }; },
  "geo.circle/diameter-altitude": () => { const [A, B]: P[] = [[0, 0], [5, 0]]; const C: P = [4, Math.sqrt(2.5 ** 2 - 1.5 ** 2)]; return { "CH=2": C[1], "=2.5": cross(A, C, B, [5, 1])[1] }; },
  "geo.circle/inscribed-circle": () => ({ "R=7.5": len([4.5, 6], [0, 0]), "r=3": (9 + 12 - 15) / 2, "\\approx3.35": len([4.5, 6], [3, 3]), "\\frac{3\\sqrt5}{2}": len([4.5, 6], [3, 3]) }),
} satisfies Checks as Checks;
