import { need } from "../../draw/nice";
import { cross, degrees, dot, norm, parallel, plus, times, type V3 } from "../../spatial/common";
import { readPoint } from "../../spatial/space";
import { pickExample, type Example } from "../examples";
import { amount, tidy } from "../../physics/core";
import { exactly, plain } from "../plane";
import { dot as point, formula, INK, line, ltr, poly, raised, text } from "../svg";
import type { Fact, Sim } from "../types";
import { arrow, axes, drawMesh, fill, head, looks, moveTip, nameAt, rightMark, roomFor, tipHandles, turned, unit, viewOf, type Cam, type Mesh, type View } from "./view";

/** The vector product: two vectors that are dragged, the normal by the right hand, the parallelogram, and the same picture as a force or a moment. */
type State = { mode: string; a: string; b: string; c: string; k: string; back: boolean; box: boolean; hand: boolean; t: number; size: number; az: number; el: number };

interface Mode {
  title: string;
  /** The letters of the two vectors, of what comes out, and of the number that multiplies it. */
  a: string; b: string; out: string; k?: string;
  latex: string;
  unit?: string;
  /** What is said when the product is zero. */
  zero: string;
}
const MODES: Record<string, Mode> = {
  math: { title: "מכפלה וקטורית", a: "a", b: "b", out: "a×b", latex: "\\underline{a}\\times\\underline{b}", zero: "הווקטורים על ישר אחד, ולכן המכפלה היא וקטור האפס: אין מקבילית ואין נורמל" },
  charge: { title: "כוח על מטען נע", a: "v", b: "B", out: "F", k: "q", latex: "\\vec{F}=q\\,\\vec{v}\\times\\vec{B}", unit: "N", zero: "המטען נע לאורך השדה (או עומד), ולכן לא פועל עליו כוח" },
  wire: { title: "כוח על תיל", a: "L", b: "B", out: "F", k: "I", latex: "\\vec{F}=I\\,\\vec{L}\\times\\vec{B}", unit: "N", zero: "התיל לאורך השדה, ולכן לא פועל עליו כוח" },
  torque: { title: "מומנט של כוח", a: "r", b: "F", out: "τ", latex: "\\vec{\\tau}=\\vec{r}\\times\\vec{F}", unit: "N·m", zero: "הכוח פועל לאורך הזרוע, ולכן אין לו מומנט" },
  momentum: { title: "תנע זוויתי", a: "r", b: "p", out: "L", latex: "\\vec{L}=\\vec{r}\\times\\vec{p}", unit: "kg·m²/s", zero: "התנע לאורך הקו אל הציר, ולכן התנע הזוויתי הוא אפס" },
};
const modeOf = (s: State) => MODES[s.mode] ?? MODES.math;

const O: V3 = [0, 0, 0];
const START: Cam = { az: 28, el: 24 };
const ROOM = { size: 3, t: 1 };
const EXAMPLES: Example<State>[] = [
  { title: "על הרצפה", state: { mode: "math", a: "3, 0, 0", b: "1, 2, 0", box: false, ...ROOM } },
  { title: "מאונכים", state: { mode: "math", a: "2, 0, 0", b: "0, 1.5, 0", box: false, ...ROOM } },
  { title: "כללי", state: { mode: "math", a: "2, 0, 1", b: "0, 2, 1", box: false, ...ROOM } },
  { title: "על ישר אחד", against: true, state: { mode: "math", a: "1, 1, 0", b: "2, 2, 0", box: false, ...ROOM } },
  { title: "מקבילון", state: { mode: "math", a: "2, 0, 0", b: "0.5, 2, 0", c: "0.5, 0.5, 2", box: true, ...ROOM } },
  { title: "c במישור של a ו-b", against: true, state: { mode: "math", a: "2, 0, 0", b: "0, 2, 0", c: "1, 1, 0", box: true, ...ROOM } },
  { title: "מטען חיובי בשדה", state: { mode: "charge", a: "2, 0, 0", b: "0, 2, 0", k: "1", ...ROOM } },
  { title: "מטען שלילי בשדה", state: { mode: "charge", a: "2, 0, 0", b: "0, 2, 0", k: "-1", ...ROOM } },
  { title: "תיל אלכסוני בשדה", state: { mode: "wire", a: "1.5, 1.5, 0", b: "0, 2, 0", k: "1", ...ROOM } },
  { title: "מפתח ברגים", state: { mode: "torque", a: "0, 2, 0", b: "-1.5, 0.5, 0", ...ROOM } },
  { title: "תנע זוויתי של גוף נע", state: { mode: "momentum", a: "2, 0, 0", b: "0, 2, 0", ...ROOM } },
];

const vectors = (s: State) => {
  const m = modeOf(s);
  return { a: readPoint(s.a, `הווקטור ${m.a}`), b: readPoint(s.b, `הווקטור ${m.b}`), c: s.box && m === MODES.math ? readPoint(s.c, "הווקטור c") : null, k: m.k ? need(s.k, m.k) : 1 };
};
/** How far the axes go. It changes only when something is typed, so that nothing jumps while a point is dragged. */
const fitted = (s: State): State => { try { const { a, b, c } = vectors(s); return { ...s, t: 1, size: roomFor([...a, ...b, ...(c ?? [])]) }; } catch { return s; } };
const camera = (s: State) => viewOf(s, [[1, 1, 1], [-1, -1, -1]].map((p) => times(s.size, p as unknown as V3)), 255, [290, 206]);

/** A charge may be 1.6·10⁻¹⁹, so a small number keeps its digits. */
function num(v: number): string {
  const size = Math.abs(v);
  if (size && (size < 1e-3 || size >= 1e6)) {
    const [digits, power] = v.toExponential(2).split("e");
    return `${Number(digits)}·10${raised(Number(power))}`.replace("-", "−");
  }
  const out = exactly(v, 2);
  const short = Number(v.toPrecision(3));
  return (size < 0.1 && out.startsWith("≈") ? `${Math.abs(short - v) < 1e-12 ? "" : "≈ "}${short}` : out).replace("-", "−");
}
const tuple = (p: V3) => `(${p.map(num).join(", ")})`;
const inBrackets = (v: number) => (v < 0 ? `(${num(v)})` : num(v));

/** A hand that closes around the normal: the fingers go from a by the angle `turn` to b, and the thumb shows the product. It's built in space, so it's always a right hand. */
function handOf(cam: Cam, a: V3, b: V3, turn: number, names: readonly [string, string, string]): string {
  const at = [548, 268] as const;
  const v = viewOf(cam, [[1, 0, 0], [-1, 0, 0]], 62, at);
  const [x, n] = [unit(a), unit(cross(a, b))];
  const y = cross(n, x);
  /** Around the normal by an angle from a, at a height, and how far from it. */
  const spot = (angle: number, height: number, r = 0.44) => plus(plus(times(r * Math.cos(angle), x), y, r * Math.sin(angle)), n, height);
  const along = (from: number, to: number, at: (w: number) => V3, k = 14) => Array.from({ length: k + 1 }, (_, i) => at(from + ((to - from) * i) / k));
  const [EDGE, SKIN] = ["#a0522d", "#ffe0c2"];
  const limb = (ps: readonly V3[], width: number) => poly(ps.map(v.to), { color: EDGE, width: width + 3 }) + poly(ps.map(v.to), { color: SKIN, width });
  const depth = (ps: readonly V3[]) => ps.reduce((sum, p) => sum + dot(p, v.eye), 0) / ps.length;
  // the back of the hand is behind a, and the fingers start from it
  const [wrist, knuckle] = [-1.75, -0.35];
  const palm = [...along(wrist, knuckle, (w) => spot(w, -0.3, 0.5)), ...along(knuckle, wrist, (w) => spot(w, 0.36, 0.5))];
  const arm = [0, 0.9].map((far) => plus(spot(wrist, 0.03, 0.5), plus(times(Math.sin(wrist), x), y, -Math.cos(wrist)), far));
  const thumb = [spot(-1.1, 0.36, 0.48), spot(-0.9, 0.62, 0.34), spot(-0.6, 0.9, 0.12), times(1.28, n)];
  const pieces = [
    { ps: arm, svg: limb(arm, 26) },
    { ps: palm, svg: poly(palm.map(v.to), { color: EDGE, width: 9 }, true) + poly(palm.map(v.to), { color: SKIN, width: 6, fill: SKIN }, true) },
    ...[-0.27, -0.07, 0.13, 0.33].map((h) => { const ps = along(knuckle, turn, (w) => spot(w, h)); return { ps, svg: limb(ps, 10) }; }),
    { ps: thumb, svg: limb(thumb, 11) },
  ].sort((p, q) => depth(p.ps) - depth(q.ps));
  const ray = ({ to, name, color }: { to: V3; name: string; color: string }) => line(v.to(O), v.to(to), { color, width: 2 }) + head(v, O, to, color, 8) + nameAt(v, to, name, O, color, 11);
  // what is on the far side of the hand is drawn before it
  const rays = [{ to: times(1.05, x), name: names[0], color: INK.blue }, { to: times(1.05, unit(b)), name: names[1], color: INK.green }, { to: times(1.62, n), name: names[2], color: INK.red }];
  const side = (far: boolean) => rays.filter((r) => dot(r.to, v.eye) < 0 === far).map(ray);
  return [...side(true), ...pieces.map((p) => p.svg), ...side(false)].join("");
}

const meshOf = (a: V3, b: V3, c: V3): Mesh => ({
  v: { O, a, b, c, ab: plus(a, b), ac: plus(a, c), bc: plus(b, c), abc: plus(plus(a, b), c) },
  faces: [["O", "a", "ab", "b"], ["c", "ac", "abc", "bc"], ["O", "a", "ac", "c"], ["b", "ab", "abc", "bc"], ["O", "b", "bc", "c"], ["a", "ab", "abc", "ac"]],
});
const floorOf = (v: View, size: number) => {
  const marks = Array.from({ length: 9 }, (_, i) => -size + (i * size) / 4);
  return marks.flatMap((w) => [[[w, -size, 0], [w, size, 0]], [[-size, w, 0], [size, w, 0]]] as V3[][]).map(([p, q]) => line(v.to(p), v.to(q), { color: INK.grid, width: 1 })).join("")
    + axes(v, [[1.2 * size, 0, 0], [0, 1.15 * size, 0], [0, 0, 1.1 * size]]);
};

export const crossSim: Sim<State> = {
  id: "cross",
  title: "מכפלה וקטורית, כוח ומומנט",
  about: "גוררים שני וקטורים ורואים את הנורמל, את המקבילית ואת כלל יד ימין. אותו ציור מראה כוח על מטען או על תיל, מומנט ותנע זוויתי",
  play: "מסובב את הווקטור הראשון אל השני, והמכפלה גדלה",
  initial: { mode: "math", a: "3, 0, 0", b: "1, 2, 0", c: "0.5, 0.5, 2", k: "1", back: false, box: false, hand: true, ...ROOM, ...START },
  draw(s) {
    const m = modeOf(s);
    const math = m === MODES.math;
    const both = `${m.a}×${m.b}`;
    const { a, b, c, k } = vectors(s);
    const n = cross(a, b).map((x) => tidy(x)) as unknown as V3;
    const flat = parallel(a, b);
    const out = times(k, n);
    /** The angle from a to b, when both have a direction. */
    const between = norm(a) * norm(b) ? degrees(dot(a, b) / (norm(a) * norm(b))) : null;
    // a real charge is so small that only the direction can be drawn
    const tiny = Math.abs(k) < 0.2;
    const drawn = tiny ? times(Math.sign(k), n) : out;
    const v = camera(s);
    const [sweep, grown] = [Math.min(1, s.t / 0.6), Math.max(0, (s.t - 0.4) / 0.6)];
    /** How far a has turned towards b, in radians. */
    const angle = ((between ?? 0) * Math.PI * sweep) / 180;
    // the product has other units, so it has a scale of its own, and an arrow that is still too long is cut
    const [scale, most] = [(2 * s.size) / 3, 1.15 * s.size];
    const fit = (p: V3) => times(Math.min(1 / scale, most / (norm(p) || 1)), p);
    const tagged = (p: V3, name: string, color: string) => { const [x, y] = v.to(p); return text(x + 12, y - 4, name, { size: 19, bold: true, color, anchor: "start" }); };
    /** Down from the end of a vector to the floor, so that its height can be seen. */
    const drop = (p: V3) => (Math.abs(p[2]) < 1e-9 ? "" : line(v.to(p), v.to([p[0], p[1], 0]), { color: INK.soft, width: 1.2, dashed: true }) + point(v.to([p[0], p[1], 0]), INK.soft, 2.5));
    const body = c && !flat && Math.abs(dot(c, n)) > 1e-9 ? drawMesh(v, meshOf(a, b, c), { width: 1.6 }, INK.orange).svg : "";
    const svg: string[] = [floorOf(v, s.size), drop(a), drop(b), body];
    if (!flat) {
      svg.push(fill(v, [O, a, plus(a, b), b], INK.purple, 0.22), line(v.to(b), v.to(plus(a, b)), { color: INK.purple, width: 1.6 }));
      // a force or a momentum acts at the end of r
      const acts = m === MODES.torque || m === MODES.momentum;
      svg.push(acts ? arrow(v, plus(a, b), INK.green, 2.6, false, a) + nameAt(v, plus(a, times(0.5, b)), m.b, O, INK.green, 14) : line(v.to(a), v.to(plus(a, b)), { color: INK.purple, width: 1.6 }));
      // the way from a to b
      const [x, y] = [unit(a), unit(cross(n, a))];
      const on = (r: number, w: number) => plus(times(r * Math.cos(w), x), y, r * Math.sin(w));
      const r = Math.min(0.3 * s.size, 0.62 * norm(a), 0.62 * norm(b));
      const way = Array.from({ length: 25 }, (_, i) => on(r, (angle * i) / 24));
      if (sweep > 0) svg.push(poly(way.map(v.to), { color: INK.orange, width: 3 }), angle > 0.15 ? head(v, way[21], way[24], INK.orange, 11) : "");
      if (sweep < 1) svg.push(arrow(v, on(norm(a), angle), INK.orange, 2, true));
    }
    svg.push(arrow(v, a, INK.blue, 4.5), arrow(v, b, INK.green, 4.5));
    if (c) svg.push(drop(c), arrow(v, c, INK.orange, 4));
    const product = times(grown, fit(drawn));
    if (!flat) {
      if (math && s.back) svg.push(arrow(v, times(-1, product), INK.soft, 3, true), grown === 1 ? tagged(times(-1, product), "b×a", INK.soft) : "");
      // with a negative charge the thumb still shows v×B, and the force is the other way
      if (k < 0) svg.push(arrow(v, times(grown, fit(n)), INK.soft, 2.4, true), tagged(times(grown, fit(n)), both, INK.soft));
      svg.push(arrow(v, product, INK.red, 5), grown === 1 && k ? tagged(product, m.out, INK.red) + rightMark(v, O, product, a, INK.red) + rightMark(v, O, product, b, INK.red) : "");
      if (s.hand) svg.push(handOf(s, a, b, angle, [m.a, m.b, k < 0 ? both : m.out]));
    }
    const aside = flat ? O : times(0.5, plus(a, b));
    svg.push(nameAt(v, a, m.a, aside, INK.blue, 20), nameAt(v, b, m.b, aside, INK.green, 20), c ? nameAt(v, c, "c", O, INK.orange, 20) : "", point(v.to(O), INK.line, 4));
    const row = (p: V3) => p.map(amount).join("&");
    svg.push(formula(10, 8, `${m.latex}=${m.k ? `${amount(k)}\\cdot` : ""}\\begin{vmatrix}\\hat{i}&\\hat{j}&\\hat{k}\\\\${row(a)}\\\\${row(b)}\\end{vmatrix}`, INK.line, 15));
    if (k && !flat) svg.push(text(10, 366, tiny ? `החץ של ${ltr(m.out)} מראה רק את הכיוון` : norm(out) / scale > most ? `החץ של ${ltr(m.out)} קוצר כדי להיכנס לציור` : `החץ של ${ltr(m.out)} מצויר ${scale === 2 ? "בחצי מאורכו" : `קטן פי ${ltr(plain(scale, 1))}`}`, { size: 13, color: INK.soft, anchor: "start" }));

    const minor = (i: number, j: number) => `${num(a[i])}·${inBrackets(b[j])} − ${inBrackets(a[j])}·${inBrackets(b[i])}`;
    const mixed = c ? tidy(dot(c, n)) : 0;
    const facts: Fact[] = [
      { id: "i", label: "הרכיב של i", value: `${minor(1, 2)} = ${num(n[0])}` },
      { id: "j", label: "הרכיב של j, עם מינוס", value: `−(${minor(0, 2)}) = ${num(n[1])}` },
      { id: "k", label: "הרכיב של k", value: `${minor(0, 1)} = ${num(n[2])}` },
      { id: "cross", label: both, value: tuple(n) },
      ...(m.k ? [{ id: "out", label: m.out, value: `${num(k)}·${tuple(n)} = ${tuple(out)} ${m.unit}` }] : []),
      ...(between === null ? [] : [{ id: "angle", label: `הזווית בין ${m.a} ל-${m.b}`, value: `${num(between)}°` }]),
      ...(math
        ? [{ id: "area", label: "שטח המקבילית", value: `|a×b| = ${num(norm(n))}` }, { id: "triangle", label: "שטח המשולש", value: `½·|a×b| = ${num(norm(n) / 2)}` }]
        : [{ id: "size", label: `הגודל של ${m.out}`, value: `${m.k ? `|${m.k}|·` : ""}|${m.a}|·|${m.b}|·sin α = ${num(norm(out))} ${m.unit}` }]),
      ...(c ? [{ id: "mixed", label: "המכפלה המעורבת", value: `c·(a×b) = ${num(mixed)}` }, { id: "volume", label: "נפח המקבילון", value: `|c·(a×b)| = ${num(Math.abs(mixed))}` }] : []),
    ];
    return {
      svg: svg.join(""),
      handles: [...tipHandles(v, "a", m.a, a, INK.blue), ...tipHandles(v, "b", m.b, b, INK.green), ...(c ? tipHandles(v, "c", "c", c, INK.orange) : [])],
      facts,
      note: flat ? `${m.zero}.` : c && !body ? "c נמצא במישור של a ו-b, ולכן המקבילון שטוח." : undefined,
      hint: !flat && k < 0 ? `${m.k} שלילי, ולכן ${m.out} הפוך לכיוון שהאגודל מראה.` : undefined,
    };
  },
  controls(s) {
    const m = modeOf(s);
    const math = m === MODES.math;
    const typed = (key: "a" | "b" | "c", name: string) => ({ kind: "text" as const, label: name, value: s[key], set: (w: string) => fitted({ ...s, [key]: w }) });
    return [
      pickExample(s, EXAMPLES, ["mode", "a", "b", "c", "k", "box"], "וקטורים שלי"),
      { kind: "choice", label: "מה רואים", value: s.mode, options: Object.entries(MODES).map(([id, x]) => [id, x.title] as const), set: (mode) => fitted({ ...s, mode }) },
      typed("a", m.a), typed("b", m.b),
      ...(m.k ? [{ kind: "text" as const, label: m.k, value: s.k, set: (k: string) => ({ ...s, k }) }] : []),
      ...(math && s.box ? [typed("c", "c")] : []),
      ...(math ? [
        { kind: "check" as const, label: "גם b × a", value: s.back, set: (back: boolean) => ({ ...s, back }) },
        { kind: "check" as const, label: "וקטור שלישי c ומקבילון", value: s.box, set: (box: boolean) => fitted({ ...s, box }) },
      ] : []),
      { kind: "check", label: "יד ימין", value: s.hand, set: (hand) => ({ ...s, hand }) },
      looks(s, START),
    ];
  },
  drag(s, handle, x, y) {
    const key = handle[0] as "a" | "b" | "c";
    const tip = vectors(s)[key];
    return tip ? { ...s, t: 1, [key]: moveTip(camera(s), tip, handle.endsWith("-up"), x, y, s.size).join(", ") } : s;
  },
  turn: turned,
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step: (s, dt) => (s.t + dt / 3 >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t: s.t + dt / 3 }, done: false }),
};
