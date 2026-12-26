import { atan, near, root, type Checks } from "./num";

type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const size = (a: V) => Math.sqrt(dot(a, a));
const between = (a: V, b: V) => (Math.acos(Math.abs(dot(a, b)) / size(a) / size(b)) * 180) / Math.PI;
/** Between a direction and the plane z = 0. */
const rise = (a: V) => 90 - between(a, [0, 0, 1]);
const face = (a: V, b: V, c: V) => size(cross(sub(b, a), sub(c, a))) / 2;
const tetra = (a: V, b: V, c: V, e: V) => Math.abs(dot(cross(sub(b, a), sub(c, a)), sub(e, a))) / 6;

export default {
  "space.angles/box-diagonal": () => ({ "**תשובה:** $45^\\circ$": near(rise([3, 4, 5]), 45) }),
  "space.angles/cube-face": () => ({ "הזווית $45^\\circ$": near(rise([1, 0, 1]), 45), "\\beta\\approx35.26^\\circ": rise([1, 1, 1]) }),
  "space.angles/pyramid": () => ({ "\\alpha\\approx43.31^\\circ": rise([3, 3, 4]), "\\beta\\approx53.13^\\circ": between(cross(sub([3, 3, 0], [0, 0, 4]), sub([3, -3, 0], [0, 0, 4])), [0, 0, 1]) }),
  "space.angles/skew": () => ({ "\\alpha\\approx64.90^\\circ": between([4, 0, 3], [0, 3, 3]) }),
  "space.angles/three-perpendiculars": () => { const [S, B, C]: V[] = [[0, 0, 6], [6, 0, 0], [6, 8, 0]]; return { "24\\sqrt2\\approx33.94": face(S, B, C), "=24\\sqrt2": face(S, B, C), "והזווית $45^\\circ$": near(between(cross(sub(B, S), sub(C, S)), [0, 0, 1]), 45) && near(dot(sub(S, B), sub(C, B)), 0) }; },
  "space.solids/box": () => ({ "=144": 3 * 4 * 12, "=192": 2 * (12 + 48 + 36), "=13": size([3, 4, 12]) }),
  "space.solids/cube": () => ({ "V=6^3=216": ((6 * Math.sqrt(3)) / size([1, 1, 1])) ** 3 }),
  "space.solids/prism": () => ({ "h=10": 240 / (6 + 8 + Math.hypot(6, 8)), "V=24\\cdot10=240": 0.5 * 6 * 8 * 10 }),
  "space.solids/pyramid": () => { const S: V = [0, 0, 12]; return { "h=\\sqrt{194-50}=12": near(size(sub(S, [5, 5, 0])), Math.sqrt(194)), "=400": 2 * tetra([5, 5, 0], [5, -5, 0], [-5, -5, 0], S), "=260": 4 * face(S, [5, 5, 0], [5, -5, 0]) }; },
  "space.solids/cut-corner": () => { const [B, A, C, T]: V[] = [[0, 0, 0], [6, 0, 0], [0, 6, 0], [0, 0, 6]]; const v = tetra(B, A, C, T); return { "\\cdot6=36": v, "216-36=180": 216 - v, "=2\\sqrt3": (3 * v) / face(A, C, T), "\\approx3.46": (3 * v) / face(A, C, T) }; },
  "space.round/cylinder": () => ({ "\\approx282.74": Math.PI * 90, "\\approx188.50": Math.PI * 60 }),
  "space.round/sphere": () => { const R = Math.sqrt(36 / 4); return { "=36\\pi$ סמ״ק": near((4 * R ** 3) / 3, 36) }; },
  "space.round/cone": () => ({ "=100\\pi": (Math.PI * 25 * Math.sqrt(169 - 25)) / 3, "\\approx67.38^\\circ": atan(12 / 5) }),
  "space.round/water": () => ({ "x=1": ((4 / 3) * 27) / 36 }),
  "space.round/inscribed": () => { const R = root((t) => ((8 - t) * 6) / 10 - t, 0, 8); return { "$r=3$, והחלק": near(R, 3), "\\frac{36}{96}=\\frac38": ((4 / 3) * R ** 3) / ((36 * 8) / 3) }; },
} satisfies Checks as Checks;
