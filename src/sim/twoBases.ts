import { pickExample, type Example } from "./examples";
import { arrow, at, component, grid, O, read, span, tag, tex } from "./linear";
import { axes, clipped } from "./plane";
import { formula, INK, line, ltr, text, type P } from "./svg";
import type { Fact, Sim } from "./types";

/** One vector, and two bases of the plane that can both be dragged. The grid of each basis shows how the vector is counted in it. */
type State = { bx1: number; by1: number; bx2: number; by2: number; cx1: number; cy1: number; cx2: number; cy2: number; vx: number; vy: number; show: string; t: number };
type Basis = [P, P];

const first = (s: State): Basis => [[s.bx1, s.by1], [s.bx2, s.by2]];
const second = (s: State): Basis => [[s.cx1, s.cy1], [s.cx2, s.cy2]];
const area = ([p, q]: Basis) => p[0] * q[1] - p[1] * q[0];

/** The coordinates of v in a basis. null when the two vectors are on one line. */
export function inBasis(basis: Basis, v: P): P | null {
  const d = area(basis);
  const [p, q] = basis;
  return Math.abs(d) < 1e-9 ? null : [(v[0] * q[1] - v[1] * q[0]) / d, (p[0] * v[1] - p[1] * v[0]) / d];
}
const mix = ([p, q]: Basis, [x, y]: P): P => [x * p[0] + y * q[0], x * p[1] + y * q[1]];

function lattice(basis: Basis, color: string) {
  if (Math.abs(area(basis)) < 1e-9) return "";
  const corners = [[8, 5], [8, -5], [-8, 5], [-8, -5]].map((c) => inBasis(basis, c as unknown as P)!);
  const far = [0, 1].map((k) => Math.ceil(Math.max(...corners.map((c) => Math.abs(c[k])))));
  // every line crosses the whole picture, but vectors that are almost on one line would need too many of them
  const row = (i: 0 | 1, turn: (k: number, end: number) => P) => Array.from({ length: 121 }, (_, n) => n - 60).filter((k) => Math.abs(k) <= far[i]).map((k) => line(at(mix(basis, turn(k, -far[1 - i]))), at(mix(basis, turn(k, far[1 - i]))), { color, width: k ? 0.7 : 1.7 }));
  return [...row(0, (k, end) => [k, end]), ...row(1, (k, end) => [end, k])].join("");
}
/** x₁ steps along the first vector and then x₂ along the second, up to `t` of the way. */
function walk(basis: Basis, v: P, color: string, t: number) {
  const c = inBasis(basis, v);
  if (!c || t <= 0) return "";
  const [p, q] = [Math.min(1, 2 * t), Math.min(1, Math.max(0, 2 * t - 1))];
  const [turn, end] = [mix(basis, [c[0] * p, 0]), mix(basis, [c[0], c[1] * q])];
  return line(O, at(turn), { color, width: 3.5, dashed: true }) + (q > 0 ? line(at(turn), at(end), { color, width: 3.5, dashed: true }) : "");
}

const std = { bx1: 1, by1: 0, bx2: 0, by2: 1 };
const EXAMPLES: Example<State>[] = [
  { title: "סטנדרטי מול בסיס אחר", state: { ...std, cx1: 2, cy1: 1, cx2: -1, cy2: 1, vx: 3, vy: 3 } },
  { title: "סטנדרטי מול בסיס מאונך", state: { ...std, cx1: 1, cy1: 1, cx2: -1, cy2: 1, vx: 1, vy: 3 } },
  { title: "אותם וקטורים בסדר הפוך", state: { ...std, cx1: 0, cy1: 1, cx2: 1, cy2: 0, vx: 3, vy: 2 } },
  { title: "וקטור הבסיס ארוך פי 2, והקואורדינטה קטנה פי 2", state: { ...std, cx1: 2, cy1: 0, cx2: 0, cy2: 1, vx: 4, vy: 2 } },
  { title: "שני בסיסים כלליים", state: { bx1: 1, by1: 1, bx2: 1, by2: -1, cx1: 2, cy1: 1, cx2: 1, cy2: 2, vx: 4, vy: 2 } },
  { title: "שני וקטורים על ישר אחד הם לא בסיס", against: true, state: { ...std, cx1: 2, cy1: 1, cx2: -4, cy2: -2, vx: 3, vy: 3 } },
];
/** What each handle moves. */
const HANDLES = { b1: ["bx1", "by1"], b2: ["bx2", "by2"], c1: ["cx1", "cy1"], c2: ["cx2", "cy2"], v: ["vx", "vy"] } as const;
const NAMES = { b1: "b₁", b2: "b₂", c1: "b₁'", c2: "b₂'", v: "v" };
const COLORS = { b1: INK.blue, b2: INK.blue, c1: INK.red, c2: INK.red, v: INK.green };

const column = (v: P) => `\\begin{pmatrix}${tex(v[0])}\\\\ ${tex(v[1])}\\end{pmatrix}`;
const columns = ([p, q]: Basis) => `\\begin{pmatrix}${tex(p[0])} & ${tex(q[0])}\\\\ ${tex(p[1])} & ${tex(q[1])}\\end{pmatrix}`;

export const twoBases: Sim<State> = {
  id: "two-bases",
  title: "אותו וקטור בשני בסיסים",
  about: "הווקטור לא זז, רק המספרים שמתארים אותו משתנים. מטריצת המעבר מתרגמת מבסיס לבסיס",
  play: "הולך אל v לאורך וקטורי הבסיס, קודם לפי B ואחר כך לפי B'",
  initial: { ...EXAMPLES[0].state, show: "both", t: 2 } as State,
  draw(s, shown) {
    const [B, C, v] = [first(s), second(s), [s.vx, s.vy] as P];
    const [inB, inC] = [inBasis(B, v), inBasis(C, v)];
    const [seeB, seeC] = [s.show !== "c", s.show !== "b"];
    const P1 = inB && inC && (B.map((b) => inBasis(C, b)!) as Basis);
    const P2 = inB && inC && (C.map((c) => inBasis(B, c)!) as Basis);
    const ids = (Object.keys(HANDLES) as (keyof typeof HANDLES)[]).filter((id) => id === "v" || (id[0] === "b" ? seeB : seeC));
    const point = (id: keyof typeof HANDLES): P => [s[HANDLES[id][0]], s[HANDLES[id][1]]];
    // vectors on the same place share one name
    const names = ids.flatMap((id, i) => {
      const twin = (k: typeof id) => String(point(k)) === String(point(id));
      return ids.slice(0, i).some(twin) ? [] : [[id, ids.filter(twin).map((k) => NAMES[k]).join(" = ")] as const];
    });
    const wrong = [[B, "b₁ ו-b₂", "B"], [C, "b₁' ו-b₂'", "B'"]].filter(([basis]) => Math.abs(area(basis as Basis)) < 1e-9).map(([, names, name]) => `${names} על ישר אחד, ולכן ${name} לא בסיס ואין לפיו קואורדינטות`);
    const facts: Fact[] = [
      ...(inB ? [{ id: "inB", label: "v לפי B", value: component(inB) }] : []),
      ...(inC ? [{ id: "inC", label: "v לפי B'", value: component(inC) }] : []),
      ...(P1 ? [{ id: "P", label: "b₁ ו-b₂ לפי B', העמודות של P", value: ltr(P1.map(component).join(",  ")) }] : []),
      ...(P2 ? [{ id: "back", label: "b₁' ו-b₂' לפי B, העמודות של P⁻¹", value: ltr(P2.map(component).join(",  ")) }] : []),
    ];
    return {
      svg: [
        axes(grid),
        clipped([seeB ? lattice(B, INK.blue) + (inB ? "" : span(B[0], INK.blue)) : "", seeC ? lattice(C, INK.red) + (inC ? "" : span(C[0], INK.red)) : "", seeB ? walk(B, v, INK.blue, s.t) : "", seeC ? walk(C, v, INK.red, s.t - 1) : ""].join("")),
        ...ids.map((id) => arrow(O, at(point(id)), COLORS[id], 4)),
        ...names.map(([id, name]) => (name.includes("=") ? text(at(point(id))[0] + 40, at(point(id))[1] - 17, name, { size: 19, bold: true }) : tag(point(id), name, COLORS[id]))),
        P1 && inB && inC && shown("P") ? formula(30, 318, `[v]_{B'}=P\\,[v]_B:\\quad ${columns(P1)}${column(inB)}${[...P1, inB, inC].map(component).join("").includes("≈") ? "\\approx " : "="}${column(inC)}`, INK.line, 16) : "",
      ].join(""),
      handles: ids.map((id) => ({ id, label: `הקצה של ${NAMES[id]}`, x: at(point(id))[0], y: at(point(id))[1], color: COLORS[id] })),
      facts,
      note: wrong.join(". ") || undefined,
    };
  },
  controls: (s) => [
    pickExample({ ...s, t: 2 }, EXAMPLES, Object.values(HANDLES).flat(), "בסיסים שלי"),
    { kind: "choice", label: "מה רואים", value: s.show, options: [["both", "שני הבסיסים"], ["b", "רק B"], ["c", "רק B'"]], set: (show) => ({ ...s, show, t: 2 }) },
  ],
  drag(s, handle, x, y) {
    const [p, q] = read(x, y);
    // the zero vector has no direction
    if (p === 0 && q === 0) return s;
    const [kx, ky] = HANDLES[handle as keyof typeof HANDLES];
    return { ...s, t: 2, [kx]: p, [ky]: q };
  },
  start: (s) => (s.t >= 2 ? { ...s, t: s.show === "c" ? 1 : 0 } : s),
  step: (s, dt) => (s.t + dt / 2.5 >= (s.show === "b" ? 1 : 2) ? { state: { ...s, t: 2 }, done: true } : { state: { ...s, t: s.t + dt / 2.5 }, done: false }),
};
