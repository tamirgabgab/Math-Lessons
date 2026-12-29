import { pickExample, type Example } from "./examples";
import { rounded } from "./plane";
import { arrow } from "./linear";
import { arc, at, formula, INK, line, ltr, poly, rect, text, type P } from "./svg";
import type { Control, Fact, Handle, Sim } from "./types";

/** A beam in equilibrium: on two supports, as a seesaw, or on a hinge in the wall with a cable. Forces in N, lengths in m. */
type State = { mode: string; loads: string; own: number; a: number; b: number; pivot: number; hook: number; angle: number };

/** The length of the beam, and of a metre on the picture. */
export const LONG = 10;
const M = 52;
const X0 = 60;
const X = (m: number) => X0 + m * M;
/** The height of the beam on the picture: a cable needs room above it. */
const heightOf = (s: { mode: string }) => (s.mode === "cable" ? 262 : 210);
const MOST = 3;

interface Load { x: number; w: number }
const read = (s: string): Load[] => s.split(";").filter(Boolean).map((p) => { const [x, w] = p.split(",").map(Number); return { x: Math.min(LONG, Math.max(0, x || 0)), w: Math.max(0, w || 0) }; }).slice(0, MOST);
const write = (l: readonly Load[]) => l.map(({ x, w }) => `${x},${w}`).join(";");
const tidy = (v: number) => Number(v.toFixed(2));

export interface Forces {
  /** The sum of the weights, and their moment about the left end. */
  W: number;
  moment: number;
  /** The two supports, the pivot, or the hinge (H to the right, V up) and the cable. */
  A: number;
  B: number;
  T: number;
  H: number;
  V: number;
  /** The way that it tips: −1 to the left, 1 to the right, 0 when it's in equilibrium. */
  tips: -1 | 0 | 1;
}
export function forcesOf(s: State): Forces {
  const all = [...read(s.loads), ...(s.own ? [{ x: LONG / 2, w: s.own }] : [])];
  const W = all.reduce((k, l) => k + l.w, 0);
  const moment = all.reduce((k, l) => k + l.x * l.w, 0);
  const none = { W, moment, A: 0, B: 0, T: 0, H: 0, V: 0 };
  if (s.mode === "seesaw") {
    const off = moment - W * s.pivot;
    return { ...none, A: W, tips: Math.abs(off) < 1e-9 ? 0 : off > 0 ? 1 : -1 };
  }
  if (s.mode === "cable") {
    const T = moment / (s.hook * Math.sin((s.angle * Math.PI) / 180));
    return { ...none, T, H: T * Math.cos((s.angle * Math.PI) / 180), V: W - T * Math.sin((s.angle * Math.PI) / 180), tips: 0 };
  }
  const B = (moment - W * s.a) / (s.b - s.a);
  const A = W - B;
  // a support only pushes: a force down would be needed to hold the beam
  return { ...none, A, B, tips: A < -1e-9 ? 1 : B < -1e-9 ? -1 : 0 };
}

const ex = (title: string, mode: string, loads: string, more: Partial<State> = {}): Example<State> => ({ title, state: { mode, loads, own: 100, ...more } });
const EXAMPLES: Example<State>[] = [
  ex("קורה על שתי תמיכות", "supports", "3,200", { a: 1, b: 9 }),
  ex("משקולת מעבר לתמיכה", "supports", "8.5,60", { a: 1, b: 7 }),
  ex("שתי משקולות", "supports", "2,150;6,250", { a: 0, b: 10 }),
  ex("נדנדה מאוזנת", "seesaw", "2,200;9,150", { pivot: 5, own: 0 }),
  ex("נדנדה עם ציר לא באמצע", "seesaw", "1,300", { pivot: 4, own: 100 }),
  ex("קורה עם כבל", "cable", "8,200", { hook: 7, angle: 30 }),
  ex("שלט תלוי ליד הקיר", "cable", "4,300", { hook: 4, angle: 45, own: 80 }),
];

const triangle = (x: number, y: number, color: string) => poly([[x, y], [x - 15, y + 26], [x + 15, y + 26]], { color, fill: color, opacity: 0.25 }, true);
/** The size of an arrow, that grows with its force and stays on the picture. */
const long = (F: number, most: number) => (Math.abs(F) < 1e-9 ? 0 : 22 + 58 * Math.min(1, Math.abs(F) / most));

export const beam: Sim<State> = {
  id: "beam",
  title: "קורה בשיווי משקל",
  about: "גוררים משקולות ותמיכות לאורך קורה, ורואים את הכוחות, את משוואת המומנטים ומתי הקורה מתהפכת",
  play: "מזיז את המשקולת הראשונה ימינה, עד הקצה או עד שהקורה מתהפכת",
  initial: { mode: "supports", loads: "3,200", own: 100, a: 1, b: 9, pivot: 5, hook: 7, angle: 30 },
  draw(s, shown) {
    const loads = read(s.loads);
    const F = forcesOf(s);
    const Y0 = heightOf(s);
    const all = [...loads.map((l) => ({ ...l, color: INK.red as string })), ...(s.own ? [{ x: LONG / 2, w: s.own, color: INK.orange }] : [])];
    const most = Math.max(1, F.W);
    // a beam that tips is drawn turned about the point that still holds it
    const about = s.mode === "seesaw" ? s.pivot : F.tips > 0 ? s.b : s.a;
    const turn = (p: P): P => {
      if (!F.tips) return p;
      const t = (F.tips * 5 * Math.PI) / 180;
      const [dx, dy] = [p[0] - X(about), p[1] - Y0];
      return [X(about) + dx * Math.cos(t) - dy * Math.sin(t), Y0 + dx * Math.sin(t) + dy * Math.cos(t)];
    };
    const on = (m: number): P => turn([X(m), Y0]);
    const N = (v: number) => String(tidy(v));
    const out: string[] = [];
    const up = (p: P, f: number, name: string, id: string, color: string = INK.green) => {
      const seen = shown(id);
      const size = seen ? long(f, most) : 46;
      const down = seen && f < 0;
      if (seen && !size) return;
      out.push(arrow(down ? [p[0], p[1] + 30] : [p[0], p[1] + 30 + size], down ? [p[0], p[1] + 30 + size] : [p[0], p[1] + 30], color, 3.5), formula(p[0] + 14, p[1] + 34 + size / 2, name, color, 17));
    };
    const handles: Handle[] = loads.map((l, i) => { const [x, y] = on(l.x); return { id: `w${i}`, label: `המשקולת ${i + 1}`, x, y: y - 14 - long(l.w, most), color: INK.red }; });
    const facts: Fact[] = [];
    const sum = (about: number) => all.map((l) => ({ d: tidy(l.x - about), w: l.w })).filter((l) => l.d && l.w);
    /** The weights on the left of a point, and on its right. */
    const sides = (about: number) => [-1, 1].map((way) => sum(about).filter((l) => l.d * way > 0));
    const terms = (l: { d: number; w: number }[]) => l.map(({ d, w }) => `${w}\\cdot ${N(Math.abs(d))}`).join("+") || "0";
    let equation = "";

    if (s.mode === "cable") {
      const wall = Math.tan((s.angle * Math.PI) / 180) * s.hook * M;
      const hook = on(s.hook);
      // a steep cable goes out of the picture, and is cut there
      const high = Math.min(1, (Y0 - 44) / wall);
      const tip: P = [hook[0] - s.hook * M * high, Y0 - wall * high];
      out.push(rect(X0 - 24, 40, 24, 296, { color: INK.soft, fill: INK.soft, opacity: 0.35 }), line(hook, tip, { color: INK.purple, width: 3, dashed: high < 1 }), arc(hook, 40, 180 - s.angle, s.angle, { color: INK.purple, width: 1.5 }), text(...at(hook, 60, 180 - s.angle / 2), `${s.angle}°`, { size: 14, color: INK.purple }));
      const pull = shown("T") ? long(F.T, most * 1.5) : 60;
      if (pull) out.push(arrow(hook, at(hook, pull + 20, 180 - s.angle), INK.purple, 4), text(...at([hook[0], hook[1] - 18], pull + 26, 180 - s.angle), "T", { size: 17, bold: true, color: INK.purple }));
      if (shown("V") && Math.abs(F.V) > 1e-9) {
        const end = Y0 - Math.sign(F.V) * (12 + long(F.V, most));
        out.push(arrow([X0, Y0 - Math.sign(F.V) * 10], [X0, end], INK.green, 3.5), text(X0 + 16, end, "V", { size: 16, bold: true, color: INK.green }));
      }
      if (shown("H") && F.H > 1e-9) out.push(arrow([X0 + 4, Y0 + 22], [X0 + 4 + long(F.H, most * 1.5), Y0 + 22], INK.green, 3.5), text(X0 + 14 + long(F.H, most * 1.5), Y0 + 22, "H", { size: 16, bold: true, color: INK.green, anchor: "start" }));
      handles.push({ id: "hook", label: "נקודת החיבור של הכבל", x: hook[0], y: hook[1] + 12, color: INK.purple });
      equation = `T\\sin ${s.angle}^\\circ\\cdot ${N(s.hook)}=${terms(sum(0))}`;
      facts.push({ id: "T", label: "המתיחות בכבל T", value: `${rounded(F.T, 1)} N` }, { id: "H", label: "הציר דוחף ימינה H", value: `${rounded(F.H, 1)} N` }, { id: "V", label: F.V < -1e-9 ? "הציר מושך למטה V" : "הציר דוחף למעלה V", value: `${rounded(Math.abs(F.V), 1)} N` });
    } else if (s.mode === "seesaw") {
      out.push(triangle(X(s.pivot), Y0 + 7, INK.green));
      handles.push({ id: "pivot", label: "ציר הנדנדה", x: X(s.pivot), y: Y0 + 24, color: INK.green });
      const [left, right] = sides(s.pivot);
      const [ml, mr] = [left, right].map((l) => l.reduce((k, { d, w }) => k + Math.abs(d) * w, 0));
      equation = `${terms(left)}${F.tips === 0 ? "=" : F.tips > 0 ? "<" : ">"}${terms(right)}`;
      if (!F.tips) up([X(s.pivot), Y0 + 4], F.A, "N", "A");
      facts.push({ id: "left", label: "המומנט משמאל לציר", value: `${rounded(ml, 1)} N·m` }, { id: "right", label: "המומנט מימין לציר", value: `${rounded(mr, 1)} N·m` }, ...(F.tips ? [] : [{ id: "A", label: "הכוח של הציר N", value: `${rounded(F.A, 1)} N` }]));
    } else {
      out.push(triangle(X(s.a), Y0 + 7, INK.green), triangle(X(s.b), Y0 + 7, INK.blue), text(X(s.a) - 24, Y0 + 26, "A", { size: 17, bold: true, color: INK.green }), text(X(s.b) + 24, Y0 + 26, "B", { size: 17, bold: true, color: INK.blue }));
      handles.push({ id: "a", label: "התמיכה A", x: X(s.a), y: Y0 + 24, color: INK.green }, { id: "b", label: "התמיכה B", x: X(s.b), y: Y0 + 24, color: INK.blue });
      if (!F.tips) {
        up([X(s.a), Y0 + 6], F.A, "R_A", "A");
        up([X(s.b), Y0 + 6], F.B, "R_B", "B", INK.blue);
        const [left, right] = sides(s.a);
        equation = `R_B\\cdot ${N(s.b - s.a)}${left.length ? `+${terms(left)}` : ""}=${terms(right)}`;
        facts.push({ id: "A", label: "הכוח בתמיכה A", value: `${rounded(F.A, 1)} N` }, { id: "B", label: "הכוח בתמיכה B", value: `${rounded(F.B, 1)} N` });
      } else {
        // the moments about the support that still holds
        const [left, right] = sides(about);
        equation = F.tips > 0 ? `${terms(right)}>${terms(left)}` : `${terms(left)}>${terms(right)}`;
        facts.push({ id: "why", label: "למה היא מתהפכת", value: `התמיכה ${F.tips > 0 ? "A" : "B"} הייתה צריכה למשוך למטה ${ltr(`${rounded(-Math.min(F.A, F.B), 1)} N`)}` });
      }
    }
    facts.push({ id: "eq", label: "משוואת המומנטים", value: `סביב ${s.mode === "cable" || s.mode === "seesaw" ? "הציר" : `התמיכה ${F.tips > 0 ? "B" : "A"}`}, כתובה למעלה` });

    const [l, r] = [on(0), on(LONG)];
    return {
      svg: [
        // a ruler under the beam
        ...Array.from({ length: LONG + 1 }, (_, i) => line([X(i), 352], [X(i), i % 5 ? 346 : 342], { color: INK.soft, width: 1.5 }) + text(X(i), 364, String(i), { size: 13, color: INK.soft })),
        line([X(0), 352], [X(LONG), 352], { color: INK.soft, width: 1.5 }), text(X(LONG) + 24, 364, "m", { size: 13, color: INK.soft }),
        line(l, r, { color: "#a07040", width: 14 }), line(l, r, { color: "#d9a66b", width: 10 }),
        ...all.flatMap(({ x, w, color }) => {
          const [px, py] = on(x);
          const top = py - 14 - long(w, most);
          return w ? [arrow([px, top], [px, py - 8], color, 4), text(px, top - 20, `${w} N`, { size: 15, bold: true, color })] : [];
        }),
        ...out,
        shown("eq") ? formula(100, 8, equation, INK.line, 18) : "",
        F.tips ? text(320, 326, s.mode === "seesaw" ? `הנדנדה נוטה ${F.tips > 0 ? "ימינה" : "שמאלה"}` : `הקורה מתהפכת סביב ${F.tips > 0 ? "B" : "A"}`, { size: 18, bold: true, color: INK.red }) : "",
      ].join(""),
      handles,
      facts,
    };
  },
  controls: (s): Control<State>[] => {
    const loads = read(s.loads);
    return [
      pickExample(s, EXAMPLES, ["mode", "own", "a", "b", "pivot", "hook", "angle"], "קורה שלי"),
      { kind: "choice", label: "מה מחזיק", value: s.mode, options: [["supports", "שתי תמיכות"], ["seesaw", "ציר אחד, נדנדה"], ["cable", "ציר בקיר וכבל"]], set: (mode) => ({ ...s, mode }) },
      ...loads.map((l, i): Control<State> => ({ kind: "slider", label: `משקולת ${i + 1}`, value: l.w, text: `${l.w} N`, min: 10, max: 500, step: 10, set: (w) => ({ ...s, loads: write(loads.map((o, j) => (j === i ? { ...o, w } : o))) }) })),
      { kind: "slider", label: "משקל הקורה", value: s.own, text: `${s.own} N`, min: 0, max: 500, step: 10, set: (own) => ({ ...s, own }) },
      ...(s.mode === "cable" ? [{ kind: "slider" as const, label: "זווית הכבל", value: s.angle, text: `${s.angle}°`, min: 15, max: 75, step: 1, set: (angle: number) => ({ ...s, angle }) }] : []),
      ...(loads.length < MOST ? [{ kind: "button" as const, label: "הוסף משקולת", apply: () => ({ ...s, loads: write([...loads, { x: [5, 7, 2].find((x) => loads.every((l) => Math.abs(l.x - x) > 0.4)) ?? 5, w: 100 }]) }) }] : []),
      ...(loads.length > 1 ? [{ kind: "button" as const, label: "הסר משקולת", apply: () => ({ ...s, loads: write(loads.slice(0, -1)) }) }] : []),
    ];
  },
  drag(s, id, px) {
    const x = (low: number, high: number) => tidy(Math.min(high, Math.max(low, Math.round(((px - X0) / M) * 10) / 10)));
    if (id === "a") return { ...s, a: x(0, s.b - 1) };
    if (id === "b") return { ...s, b: x(s.a + 1, LONG) };
    if (id === "pivot") return { ...s, pivot: x(0.5, LONG - 0.5) };
    if (id === "hook") return { ...s, hook: x(1, LONG) };
    const i = Number(id.slice(1));
    return { ...s, loads: write(read(s.loads).map((l, j) => (j === i ? { ...l, x: x(0, LONG) } : l))) };
  },
  start(s) {
    const loads = read(s.loads);
    return loads[0].x >= LONG - 1e-9 || (s.mode !== "seesaw" && forcesOf(s).tips) ? { ...s, loads: write(loads.map((l, i) => (i ? l : { ...l, x: s.mode === "supports" ? s.a : 0 }))) } : s;
  },
  step(s, dt) {
    const loads = read(s.loads);
    const x = Math.min(LONG, loads[0].x + dt * 1.2);
    const next = { ...s, loads: write(loads.map((l, i) => (i ? l : { ...l, x: Number(x.toFixed(4)) }))) };
    const [was, is] = [forcesOf(s).tips, forcesOf(next).tips];
    // it stops where the seesaw is balanced on the way
    return { state: next, done: x >= LONG || (s.mode === "supports" && is !== 0 && was === 0) };
  },
};
