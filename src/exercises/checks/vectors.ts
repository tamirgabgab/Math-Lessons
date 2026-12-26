import { asin, near, type Checks } from "./num";

type V = number[];
const add = (a: V, b: V, k = 1) => a.map((x, i) => x + k * b[i]);
const dot = (a: V, b: V) => a.reduce((s, x, i) => s + x * b[i], 0);
const size = (a: V) => Math.sqrt(dot(a, a));
const deg = (a: V, b: V) => (Math.acos(dot(a, b) / size(a) / size(b)) * 180) / Math.PI;
const cross = ([a, b, c]: V, [x, y, z]: V) => [b * z - c * y, c * x - a * z, a * y - b * x];
const same = (a: V, b: V) => a.every((x, i) => near(x, b[i]));
/** Volume of the box on three vectors: 0 when they're in one plane. */
const mixed = (a: V, b: V, c: V) => dot(cross(a, b), c);

export default {
  "vec.basics/length-angle": () => ({ "\\alpha\\approx48.19^\\circ": deg([1, 2, 2], [4, 0, 3]), "=10": dot([1, 2, 2], [4, 0, 3]) }),
  "vec.basics/perpendicular": () => ({ "**תשובה:** $k=2$": dot([2, 2, -1], [3, 2, 10]) === 0 }),
  "vec.basics/right-triangle": () => { const [A, B, C] = [[1, 0, 2], [3, 2, 1], [2, 2, 8]]; const s = size(cross(add(B, A, -1), add(C, A, -1))) / 2; return { "S=\\frac{3\\sqrt{41}}{2}": s, "\\approx9.60": s, "2+4-6=0": dot(add(B, A, -1), add(C, A, -1)) }; },
  "vec.basics/parallelogram": () => { const [A, B, C, D] = [[1, 2, 0], [3, -1, 4], [6, 1, 5], [4, 4, 1]]; return { "D(4,4,1)": same(add(A, C), add(B, D)), "\\left(3.5,\\ 1.5,\\ 2.5\\right)": same(add(A, C).map((x) => x / 2), [3.5, 1.5, 2.5]) }; },
  "vec.basics/in-solid": () => { const [u, v, w] = [[7, 0, 0], [0, 6, 0], [0, 0, 6]]; const M = add(add(u, v), w, 0.5); const N = add(u, v, 1 / 3); return { "\\overrightarrow{NM}=\\frac23\\underline v+\\frac12\\underline w": same(add(M, N, -1), add(v.map((x) => (2 / 3) * x), w, 0.5)), "=25": size(add(M, N, -1)) ** 2 }; },
  "vec.basics/point-on-segment": () => { const p = add([0, 0, 6], [6, 3, -6], 4 / 9); return { "t=\\frac49": near(dot(p, [6, 3, -6]), 0), "2\\sqrt5": size(p), "\\approx4.47": size(p) }; },
  "vec.lines/two-points": () => ({ "t(2,-1,4)": same(add([1, 2, 3], [2, -1, 4], 3), [7, -1, 15]) && same(add([1, 2, 3], [2, -1, 4]), [3, 1, 7]) }),
  "vec.lines/mutual": () => ({ "הישרים מקבילים ולא מתלכדים": size(cross([1, 2, -1], [2, 4, -2])) === 0 && size(cross([2, 4, -1], [1, 2, -1])) > 0 }),
  "vec.lines/skew": () => ({ "הישרים מצטלבים": Math.abs(mixed([1, 2, 1], [1, -2, 2], add([4, 1, 5], [1, 1, 0], -1))) > 0.1 }),
  "vec.lines/meet": () => ({ "(4,2,5)": same(add([2, 0, 1], [1, 1, 2], 2), [4, 2, 5]) && same(add([0, 4, 3], [2, -1, 1], 2), [4, 2, 5]) }),
  "vec.lines/distance-point": () => { const s = size(cross(add([4, 1, 4], [1, 0, 0], -1), [1, 2, 2])) / 3; return { "\\frac{\\sqrt{65}}{3}": s, "\\approx2.69": s, "Q\\left(\\frac{22}9,\\frac{26}9,\\frac{26}9\\right)": near(size(add([22 / 9, 26 / 9, 26 / 9], [4, 1, 4], -1)), s) }; },
  "vec.planes/normal": () => ({ "3x-y+2z+1=0": dot([3, -1, 2], [1, 2, -1]) + 1 === 0 }),
  "vec.planes/distance": () => ({ "=\\frac63": Math.abs(dot([2, -1, 2], [3, 1, 2]) - 3) / size([2, -1, 2]) }),
  "vec.planes/three-points": () => ({ "6x+3y+2z-6=0": [[1, 0, 0], [0, 2, 0], [0, 0, 3]].every((p) => dot(p, [6, 3, 2]) === 6), "\\cdot3=1": mixed([1, 0, 0], [0, 2, 0], [0, 0, 3]) / 6 }),
  "vec.planes/line-plane": () => { const p = add([1, -1, 2], [2, 1, 1], -2 / 3); return { "**תשובה:** $\\left(-\\frac13,-\\frac53,\\frac43\\right)$": near(dot(p, [1, 2, -1]) + 5, 0) && same(p, [-1 / 3, -5 / 3, 4 / 3]), "והזווית $30^\\circ$": near(asin(dot([2, 1, 1], [1, 2, -1]) / 6), 30) }; },
  "vec.planes/two-planes": () => ({ "\\alpha\\approx61.87^\\circ": deg([1, 1, 1], [1, -1, 2]), "(1,1,1)+t(-3,1,2)": [0, 1].every((t) => { const p = add([1, 1, 1], [-3, 1, 2], t); return dot(p, [1, 1, 1]) === 3 && dot(p, [1, -1, 2]) === 2; }) }),
  "vec.planes/contains-line": () => ({ "x-y+z-3=0": [[1, 0, 2], [2, 1, 2], [2, 3, 4]].every((p) => dot(p, [1, -1, 1]) === 3), "=\\sqrt3": 3 / size([1, -1, 1]) }),
} satisfies Checks as Checks;
