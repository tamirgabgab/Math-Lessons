import { circle, text, type Skeleton } from "../probability/shapes";
import { add, along, angleMark, centroid, foot, len, letters, mid, onCircle, point, polygon, rightAngle, seg, sub, ticks, vertexLabel, type P } from "./figures";

export interface GeometryTemplate {
  id: string;
  title: string;
  letters: string;
  build: (names: string[], marks: boolean) => Skeleton[];
}

const shape = (ps: P[], names: string[], from = centroid(ps)): Skeleton[] => [polygon(ps), ...ps.map((p, i) => vertexLabel(p, names[i], from))];
const round = (c: P, r: number) => circle(c[0], c[1], r);
const when = (on: boolean, xs: Skeleton[]) => (on ? xs : []);

const A: P = [110, 0];
const B: P = [0, 200];
const C: P = [280, 200];
const O: P = [0, 0];
const R = 130;

const triangle = (n: string[]) => shape([A, B, C], n);
const label = (p: P, s: string, dx: number, dy: number) => text(p[0] + dx, p[1] + dy, s, { size: 22 });

/** Centre and radius of the inscribed circle. */
function incircle(a: P, b: P, c: P): { o: P; r: number } {
  const [x, y, z] = [len(sub(b, c)), len(sub(a, c)), len(sub(a, b))];
  const sum = x + y + z;
  const o: P = [(x * a[0] + y * b[0] + z * c[0]) / sum, (x * a[1] + y * b[1] + z * c[1]) / sum];
  return { o, r: len(sub(o, foot(o, a, b))) };
}

export const GEOMETRY: GeometryTemplate[] = [
  { id: "triangle", title: "משולש", letters: "A B C", build: (n) => triangle(n) },
  {
    id: "isosceles", title: "שווה שוקיים", letters: "A B C",
    build: (n, m) => {
      const [a, b, c]: P[] = [[120, 0], [0, 200], [240, 200]];
      return [...shape([a, b, c], n), ...when(m, [...ticks(a, b), ...ticks(a, c), ...angleMark(b, a, c), ...angleMark(c, a, b)])];
    },
  },
  {
    id: "right", title: "ישר זווית וגובה ליתר", letters: "A B C D",
    build: (n, m) => {
      const [b, c]: P[] = [[0, 180], [320, 180]];
      const a = onCircle(mid(b, c), 160, 120);
      const d = foot(a, b, c);
      return [...shape([a, b, c], n), seg(a, d), label(d, n[3], 0, 20), ...when(m, [rightAngle(a, b, c), rightAngle(d, a, c)])];
    },
  },
  {
    id: "median", title: "תיכון", letters: "A B C D",
    build: (n, m) => [...triangle(n), seg(A, mid(B, C)), label(mid(B, C), n[3], 0, 20), ...when(m, [...ticks(B, mid(B, C)), ...ticks(mid(B, C), C)])],
  },
  {
    id: "bisector", title: "חוצה זווית", letters: "A B C D",
    build: (n, m) => {
      const d = along(B, C, len(sub(A, B)) / (len(sub(A, B)) + len(sub(A, C))));
      return [...triangle(n), seg(A, d), label(d, n[3], 0, 20), ...when(m, [...angleMark(A, B, d, { r: 30 }), ...angleMark(A, d, C, { r: 36 })])];
    },
  },
  {
    id: "midline", title: "קטע אמצעים", letters: "A B C D E",
    build: (n, m) => {
      const [d, e] = [mid(A, B), mid(A, C)];
      return [...triangle(n), seg(d, e), label(d, n[3], -18, 0), label(e, n[4], 18, 0), ...when(m, [...ticks(A, d), ...ticks(d, B), ...ticks(A, e, 2), ...ticks(e, C, 2)])];
    },
  },
  {
    id: "thales", title: "ישרים מקבילים בזווית", letters: "A B C D E",
    build: (n) => {
      const [d, e] = [along(A, B, 0.45), along(A, C, 0.45)];
      return [...triangle(n), seg(add(d, [-40, 0]), add(e, [40, 0])), label(d, n[3], -14, -16), label(e, n[4], 14, -16)];
    },
  },
  {
    id: "parallelogram", title: "מקבילית ואלכסונים", letters: "A B C D O",
    build: (n, m) => {
      const ps: P[] = [[80, 0], [0, 160], [260, 160], [340, 0]];
      const o = mid(ps[0], ps[2]);
      return [...shape(ps, n), seg(ps[0], ps[2]), seg(ps[1], ps[3]), label(o, n[4], 0, -20), ...when(m, [...ticks(ps[0], o), ...ticks(o, ps[2]), ...ticks(ps[1], o, 2), ...ticks(o, ps[3], 2)])];
    },
  },
  {
    id: "rhombus", title: "מעוין", letters: "A B C D O",
    build: (n, m) => {
      const ps: P[] = [[150, 0], [0, 100], [150, 200], [300, 100]];
      const o: P = [150, 100];
      return [...shape(ps, n), seg(ps[0], ps[2]), seg(ps[1], ps[3]), label(o, n[4], 14, 18), ...when(m, [rightAngle(o, ps[0], ps[3]), ...ps.flatMap((p, i) => ticks(p, ps[(i + 1) % 4]))])];
    },
  },
  {
    id: "kite", title: "דלתון", letters: "A B C D",
    build: (n, m) => {
      const ps: P[] = [[120, 0], [0, 90], [120, 280], [240, 90]];
      return [...shape(ps, n), seg(ps[0], ps[2]), seg(ps[1], ps[3]), ...when(m, [rightAngle([120, 90], ps[0], ps[3]), ...ticks(ps[0], ps[1]), ...ticks(ps[0], ps[3]), ...ticks(ps[2], ps[1], 2), ...ticks(ps[2], ps[3], 2)])];
    },
  },
  {
    id: "trapezoid", title: "טרפז ואלכסונים", letters: "A B C D O",
    build: (n) => {
      const ps: P[] = [[90, 0], [0, 170], [340, 170], [230, 0]];
      const t = 140 / (140 + 340);
      return [...shape(ps, n), seg(ps[0], ps[2]), seg(ps[1], ps[3]), label(along(ps[0], ps[2], t), n[4], 0, -20)];
    },
  },
  {
    id: "inscribed", title: "משולש חסום במעגל", letters: "A B C O",
    build: (n) => {
      const ps = [105, 205, 335].map((t) => onCircle(O, R, t));
      return [round(O, R), ...shape(ps, n, O), point(O), label(O, n[3], 14, 12)];
    },
  },
  {
    id: "diameter", title: "זווית היקפית על קוטר", letters: "A B C O",
    build: (n, m) => {
      const [a, b, c] = [onCircle(O, R, 65), onCircle(O, R, 180), onCircle(O, R, 0)];
      return [round(O, R), ...shape([a, b, c], n, O), point(O), label(O, n[3], 0, 18), ...when(m, [rightAngle(a, b, c)])];
    },
  },
  {
    id: "central", title: "זווית מרכזית והיקפית", letters: "A B C O",
    build: (n, m) => {
      const [a, b, c] = [100, 215, 325].map((t) => onCircle(O, R, t));
      return [
        round(O, R), seg(a, b), seg(a, c), seg(O, b), seg(O, c), point(O), label(O, n[3], 0, -18),
        ...[a, b, c].map((p, i) => vertexLabel(p, n[i], O)),
        ...when(m, [...angleMark(a, b, c, { label: "α" }), ...angleMark(O, b, c, { label: "2α" })]),
      ];
    },
  },
  {
    id: "incircle", title: "מעגל חסום במשולש", letters: "A B C O",
    build: (n) => {
      const { o, r } = incircle(A, B, C);
      return [...triangle(n), round(o, r), point(o), label(o, n[3], 14, 10)];
    },
  },
  {
    id: "quadrilateral", title: "מרובע חסום במעגל", letters: "A B C D",
    build: (n, m) => {
      const ps = [120, 195, 320, 40].map((t) => onCircle(O, R, t));
      return [round(O, R), ...shape(ps, n, O), ...when(m, [...angleMark(ps[0], ps[1], ps[3], { label: "α" }), ...angleMark(ps[2], ps[1], ps[3], { label: "180°−α", r: 24 })])];
    },
  },
  {
    id: "tangents", title: "שני משיקים מנקודה", letters: "A B P O",
    build: (n, m) => {
      const p: P = [310, 0];
      const t = (Math.acos(R / 310) * 180) / Math.PI;
      const [a, b] = [onCircle(O, R, t), onCircle(O, R, -t)];
      return [
        round(O, R), seg(p, a), seg(p, b), seg(O, a), seg(O, b), seg(O, p, { dashed: true, width: 1 }), point(O),
        vertexLabel(a, n[0], O), vertexLabel(b, n[1], O), label(p, n[2], 18, 0), label(O, n[3], -16, 0),
        ...when(m, [rightAngle(a, O, p), rightAngle(b, O, p), ...ticks(p, a), ...ticks(p, b)]),
      ];
    },
  },
  {
    id: "tangent-chord", title: "זווית בין משיק למיתר", letters: "A B C D O",
    build: (n, m) => {
      const [a, b, c] = [onCircle(O, R, 270), onCircle(O, R, 30), onCircle(O, R, 140)];
      const d: P = [190, R];
      return [
        round(O, R), seg([-190, R], d), polygon([a, b, c]), point(O), label(O, n[4], -16, 0), label(a, n[0], 0, 20),
        vertexLabel(b, n[1], O), vertexLabel(c, n[2], O), label(d, n[3], 0, 20),
        ...when(m, [...angleMark(a, d, b, { label: "α" }), ...angleMark(c, a, b, { label: "α" })]),
      ];
    },
  },
  {
    id: "chords", title: "מיתרים נחתכים", letters: "A B C D E",
    build: (n) => {
      const [a, b, c, d] = [150, 345, 60, 235].map((t) => onCircle(O, R, t));
      const k = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / ((b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]));
      const e = along(a, b, k);
      return [round(O, R), seg(a, b), seg(c, d), ...[a, b, c, d].map((p, i) => vertexLabel(p, n[i], O)), label(e, n[4], 8, 22)];
    },
  },
  {
    id: "secants", title: "שני חותכים מנקודה", letters: "P A B C D",
    build: (n) => {
      const p: P = [330, 40];
      // second intersection of the line from p through a point of the circle
      const chord = (deg: number): [P, P] => {
        const far = onCircle(O, R, deg);
        const h = foot(O, p, far);
        return [sub(add(h, h), far), far];
      };
      const [[a, b], [c, d]] = [chord(150), chord(215)];
      return [round(O, R), seg(p, b), seg(p, d), label(p, n[0], 18, 0), label(a, n[1], 12, -17), vertexLabel(b, n[2], O, 18), label(c, n[3], 12, 18), vertexLabel(d, n[4], O, 18)];
    },
  },
];

export function buildGeometry(id: string, names: string, marks: boolean): Skeleton[] {
  const t = GEOMETRY.find((x) => x.id === id) ?? GEOMETRY[0];
  return t.build(letters(names, t.letters), marks);
}
