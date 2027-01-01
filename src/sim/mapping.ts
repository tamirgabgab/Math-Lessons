import { arrowTo } from "./mechanics";
import { pickExample, type Example } from "./examples";
import { circle, dot, INK, ltr, text, type P } from "./svg";
import type { Sim } from "./types";

/** A relation between two finite sets as arrows: is it a function, is it one to one, is it onto, and which arrow breaks it. */
type State = { A: string; B: string; arrows: string; /** How many elements were passed while it plays. */ t: number };

const MOST = 8;
const LEFT = 190;
const RIGHT = 450;
const TOP = 62;
const BOTTOM = 350;
/** How near a point an arrow begins or ends, and how near an arrow a click is. */
const NEAR = 34;
const CLICK = 10;

/** The names between the commas, each once. */
const namesOf = (typed: string) => [...new Set(typed.split(/[,;]/).map((x) => x.trim()).filter(Boolean))];
const setsOf = (s: State) => ({ A: namesOf(s.A).slice(0, MOST), B: namesOf(s.B).slice(0, MOST) });
/** The arrows by the places in the two sets. One whose end isn't there any more is left out. */
export function arrowsOf(s: State): [number, number][] {
  const { A, B } = setsOf(s);
  const all = namesOf(s.arrows).flatMap((pair): [number, number][] => {
    const [a, b] = pair.split(/:|→|->/).map((x) => x.trim());
    const [i, j] = [A.indexOf(a), B.indexOf(b ?? "")];
    return i < 0 || j < 0 ? [] : [[i, j]];
  });
  return all.filter(([i, j], n) => all.findIndex(([a, b]) => a === i && b === j) === n);
}
const written = (s: State, arrows: readonly (readonly [number, number])[]) => { const { A, B } = setsOf(s); return arrows.map(([i, j]) => `${A[i]}:${B[j]}`).join(", "); };
const y = (i: number, n: number) => TOP + ((BOTTOM - TOP) * (i + 0.5)) / n;
const startOf = (s: State, i: number): P => [LEFT, y(i, setsOf(s).A.length)];
const endOf = (s: State, j: number): P => [RIGHT, y(j, setsOf(s).B.length)];
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The place of the least distance, when it's small enough. */
const nearest = (distances: readonly number[], most: number) => { const d = Math.min(...distances); return d <= most ? distances.indexOf(d) : undefined; };
function toLine(p: P, [a, b]: readonly [P, P]): number {
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / far(a, b) ** 2));
  return far(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
}

/** What breaks each of the three: elements of A, elements of B. */
export function checksOf(s: State) {
  const { A, B } = setsOf(s);
  const arrows = arrowsOf(s);
  const out = A.map((_, i) => arrows.filter(([a]) => a === i).length);
  const into = B.map((_, j) => arrows.filter(([, b]) => b === j).length);
  const places = (list: readonly number[], test: (n: number) => boolean) => list.flatMap((n, i) => (test(n) ? [i] : []));
  return { A, B, arrows, out, into, none: places(out, (n) => n === 0), many: places(out, (n) => n > 1), shared: places(into, (n) => n > 1), missed: places(into, (n) => n === 0) };
}
const list = (names: readonly string[]) => names.map(ltr).join(", ");

const EXAMPLES: Example<State>[] = [
  { title: "x → x + 1", state: { A: "1, 2, 3", B: "2, 3, 4", arrows: "1:2, 2:3, 3:4" } },
  { title: "x → x²", state: { A: "-2, -1, 0, 1, 2", B: "0, 1, 2, 4", arrows: "-2:4, -1:1, 0:0, 1:1, 2:4" } },
  { title: "x → 2x", state: { A: "1, 2, 3", B: "2, 3, 4, 6", arrows: "1:2, 2:4, 3:6" } },
  { title: "x → |x|", state: { A: "-2, -1, 0, 1, 2", B: "0, 1, 2", arrows: "-2:2, -1:1, 0:0, 1:1, 2:2" } },
  { title: "x → y, כאשר y² = x", state: { A: "0, 1, 4", B: "-2, -1, 0, 1, 2", arrows: "0:0, 1:1, 1:-1, 4:2, 4:-2" } },
  { title: "x → 1/x", state: { A: "0, 1, 2", B: "1/2, 1, 2", arrows: "1:1, 2:1/2" } },
  { title: "בלי חיצים", state: { A: "1, 2, 3, 4", B: "a, b, c", arrows: "" } },
];

export const mapping: Sim<State> = {
  id: "mapping",
  title: "פונקציה כחיצים בין שתי קבוצות",
  about: "גוררים חיצים מאיברים של A לאיברים של B. בודקים אם זו פונקציה, אם היא חד-חד-ערכית ואם היא על, ורואים איזה חץ או איבר מקלקל",
  play: "עוברים על האיברים אחד אחד וסופרים חיצים",
  initial: { A: "-2, -1, 0, 1, 2", B: "0, 1, 2, 4", arrows: "-2:4, -1:1, 0:0, 1:1, 2:4", t: 0 },
  draw(s, shown) {
    const c = checksOf(s);
    const isFunction = !c.none.length && !c.many.length;
    // the one that is counted now: first the elements of A, then those of B
    const now = s.t > 0 && s.t < c.A.length + c.B.length ? Math.floor(s.t) : -1;
    const [fromNow, toNow] = [now < c.A.length ? now : -1, now >= c.A.length ? now - c.A.length : -1];
    const arrowColor = ([i, j]: readonly [number, number]) =>
      i === fromNow || j === toNow ? INK.green : shown("function") && c.many.includes(i) ? INK.red : shown("one") && isFunction && c.shared.includes(j) ? INK.orange : INK.blue;
    const ring = (p: P, color: string) => circle(p, 13, { color, width: 3 });
    const oval = (x: number, color: string) => `<ellipse cx="${x}" cy="${(TOP + BOTTOM) / 2}" rx="92" ry="${(BOTTOM - TOP) / 2 + 12}" fill="${color}" fill-opacity="0.07" stroke="${color}" stroke-width="1.5"/>`;
    const counted = (n: number, out: boolean) => (n === 0 ? (out ? "לא יוצא חץ" : "לא מגיע חץ") : n === 1 ? (out ? "יוצא חץ אחד" : "מגיע חץ אחד") : `${out ? "יוצאים" : "מגיעים"} ${n} חיצים`);
    const not = "קודם צריך פונקציה";
    return {
      svg: [
        oval(LEFT - 30, INK.blue), oval(RIGHT + 30, INK.purple),
        text(LEFT - 30, 24, "A", { size: 22, bold: true, color: INK.blue }), text(RIGHT + 30, 24, "B", { size: 22, bold: true, color: INK.purple }),
        ...c.arrows.map((a) => {
          const [from, to] = [startOf(s, a[0]), endOf(s, a[1])];
          const d = far(from, to);
          const on = (k: number): P => [from[0] + ((to[0] - from[0]) * k) / d, from[1] + ((to[1] - from[1]) * k) / d];
          return arrowTo(on(8), on(d - 8), arrowColor(a), arrowColor(a) === INK.blue ? 2.2 : 3.4);
        }),
        ...c.A.flatMap((name, i) => [dot(startOf(s, i)), text(LEFT - 20, startOf(s, i)[1], ltr(name), { size: 19, anchor: "end" })]),
        ...c.B.flatMap((name, j) => [dot(endOf(s, j)), text(RIGHT + 20, endOf(s, j)[1], ltr(name), { size: 19, anchor: "start" })]),
        ...(shown("function") ? c.none.map((i) => ring(startOf(s, i), INK.red)) : []),
        ...(shown("onto") && isFunction ? c.missed.map((j) => ring(endOf(s, j), INK.orange)) : []),
        ...(now < 0 ? [] : fromNow >= 0
          ? [ring(startOf(s, now), INK.green), text(320, 24, counted(c.out[now], true), { size: 18, color: INK.green, bold: true })]
          : [ring(endOf(s, toNow), INK.green), text(320, 24, counted(c.into[toNow], false), { size: 18, color: INK.green, bold: true })]),
      ].join(""),
      handles: [],
      facts: [
        { id: "function", label: "פונקציה?", value: isFunction ? "כן, מכל איבר של A יוצא בדיוק חץ אחד" : `לא. ${[c.none.length ? `לא יוצא חץ מ-${list(c.none.map((i) => c.A[i]))}` : "", c.many.length ? `יוצא יותר מחץ אחד מ-${list(c.many.map((i) => c.A[i]))}` : ""].filter(Boolean).join(", ו")}` },
        { id: "one", label: "חד-חד-ערכית?", value: !isFunction ? not : c.shared.length ? `לא. יותר מחץ אחד מגיע אל ${list(c.shared.map((j) => c.B[j]))}` : "כן, לכל איבר של B מגיע לכל היותר חץ אחד" },
        { id: "onto", label: "על?", value: !isFunction ? not : c.missed.length ? `לא. לא מגיע חץ אל ${list(c.missed.map((j) => c.B[j]))}` : "כן, לכל איבר של B מגיע חץ" },
      ],
      ...(c.A.length && c.B.length ? {} : { note: "כותבים לפחות איבר אחד בכל קבוצה, עם פסיק ביניהם" }),
      ...(Math.max(namesOf(s.A).length, namesOf(s.B).length) > MOST ? { note: `יש מקום ל-${MOST} איברים בכל קבוצה, ורק הראשונים מצוירים` } : {}),
      hint: "גוררים מאיבר של A לאיבר של B, ולחיצה על חץ מוחקת אותו",
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["A", "B", "arrows"], "שלי"),
    { kind: "text", label: "A", value: s.A, set: (A) => ({ ...s, A, t: 0 }) },
    { kind: "text", label: "B", value: s.B, set: (B) => ({ ...s, B, t: 0 }) },
    { kind: "text", label: "חיצים", value: s.arrows, wide: true, set: (arrows) => ({ ...s, arrows, t: 0 }) },
    { kind: "button", label: "נקה חיצים", apply: () => ({ ...s, arrows: "", t: 0 }) },
  ],
  drag: (s) => s,
  pen: {
    on: () => true,
    add(s, drawn) {
      const { A, B } = setsOf(s);
      const arrows = arrowsOf(s);
      const [from, to] = [drawn[0], drawn[drawn.length - 1]];
      if (far(from, to) < CLICK) {
        const hit = nearest(arrows.map(([i, j]) => toLine(from, [startOf(s, i), endOf(s, j)])), CLICK);
        return hit !== undefined ? { ...s, t: 0, arrows: written(s, arrows.filter((_, i) => i !== hit)) } : s;
      }
      const [i, j] = [nearest(A.map((_, k) => far(from, startOf(s, k))), NEAR), nearest(B.map((_, k) => far(to, endOf(s, k))), NEAR)];
      return i === undefined || j === undefined || arrows.some(([a, b]) => a === i && b === j) ? s : { ...s, t: 0, arrows: written(s, [...arrows, [i, j]]) };
    },
  },
  start: (s) => ({ ...s, t: 0 }),
  step(s, dt) {
    const { A, B } = setsOf(s);
    const t = Math.min(A.length + B.length, s.t + dt / 1.1);
    return { state: { ...s, t }, done: t >= A.length + B.length };
  },
};
