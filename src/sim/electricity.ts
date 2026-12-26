import { field, level } from "./contour";
import { pickExample, type Example } from "./examples";
import { arrowTo, clock, run, short, signed, slider } from "./mechanics";
import { axes, clipped, planeOf, type Box } from "./plane";
import { circle, dot, INK, line, poly, rect, text, type P } from "./svg";
import type { Control, Sim } from "./types";

/** Charges and their field, a circuit, a capacitor that is charged, a particle in crossed fields, and resonance. */
const VIEW: Box = { x: 6, y: 6, w: 628, h: 368 };
/** A number with its unit, with a prefix when it helps: 4.7 mA. */
export function sized(v: number, u: string): string {
  const a = Math.abs(v);
  if (!Number.isFinite(v)) return "∞";
  const [k, name] = a >= 1e6 ? [1e6, "M"] : a >= 1000 ? [1000, "k"] : a >= 0.1 || a < 1e-12 ? [1, ""] : a >= 1e-3 ? [1e-3, "m"] : a >= 1e-6 ? [1e-6, "μ"] : a >= 1e-9 ? [1e-9, "n"] : [1e-12, "p"];
  return `\u2066${Number((v / k).toPrecision(3))} ${name}${u}\u2069`;
}

export interface Charge { q: number; x: number; y: number }
type Charges = { charges: string; px: number; py: number; lines: boolean; levels: boolean };
const CHARGES: Example<Charges>[] = [
  { title: "דיפול", state: { charges: "3,-2,0;-3,2,0" } },
  { title: "שני מטענים שווים", state: { charges: "3,-2,0;3,2,0" } },
  { title: "מטען חיובי", state: { charges: "3,0,0" } },
  { title: "מטען שלילי", state: { charges: "-3,0,0" } },
  { title: "מטענים לא שווים", state: { charges: "4,-2,0;-1,2,0" } },
  { title: "ארבעה בפינות ריבוע", state: { charges: "3,-1.5,1.5;-3,1.5,1.5;3,1.5,-1.5;-3,-1.5,-1.5" } },
];
export const readCharges = (s: string): Charge[] => s.split(";").slice(0, 4).map((c) => { const [q, x, y] = c.split(",").map(Number); return { q, x, y }; }).filter((c) => Number.isFinite(c.q + c.x + c.y) && c.q);
const writeCharges = (list: Charge[]) => list.map((c) => `${c.q},${Number(c.x.toFixed(2))},${Number(c.y.toFixed(2))}`).join(";");
/** With q in nC and distances in metres, kq/r² is 9q/r². */
export const fieldOf = (list: Charge[], x: number, y: number): P => list.reduce<P>((s, c) => { const [dx, dy] = [x - c.x, y - c.y]; const r = Math.hypot(dx, dy) || 1e-9; const k = (9 * c.q) / r ** 3; return [s[0] + k * dx, s[1] + k * dy]; }, [0, 0]);
export const potentialOf = (list: Charge[], x: number, y: number) => list.reduce((s, c) => s + (9 * c.q) / (Math.hypot(x - c.x, y - c.y) || 1e-9), 0);
const world = planeOf(-5, 5, -2.93, 2.93, VIEW);
/** Lines of the field, from the kind of charge that has more of it, so that every line that ends on the other kind is drawn once. */
export function fieldLines(list: Charge[]): P[][] {
  const sum = list.reduce((s, c) => s + c.q, 0);
  const sign = sum >= 0 ? 1 : -1;
  const out: P[][] = [];
  for (const c of list.filter((x) => Math.sign(x.q) === sign)) {
    const n = Math.max(4, Math.min(20, Math.round(4 * Math.abs(c.q))));
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * (i + 0.5)) / n;
      let p: P = [c.x + 0.12 * Math.cos(a), c.y + 0.12 * Math.sin(a)];
      const path: P[] = [p];
      for (let k = 0; k < 900; k++) {
        const dir = (q: P): P => { const e = fieldOf(list, ...q); const m = Math.hypot(...e) || 1; return [(sign * e[0]) / m, (sign * e[1]) / m]; };
        const h = 0.05;
        const u = dir(p);
        const v = dir([p[0] + (h / 2) * u[0], p[1] + (h / 2) * u[1]]);
        p = [p[0] + h * v[0], p[1] + h * v[1]];
        path.push(p);
        if (Math.abs(p[0]) > 14 || Math.abs(p[1]) > 9 || list.some((o) => Math.sign(o.q) !== sign && Math.hypot(p[0] - o.x, p[1] - o.y) < 0.12)) break;
        // a place with no field: the line has nowhere to go
        if (Math.hypot(...fieldOf(list, ...p)) < 1e-3) break;
      }
      out.push(sign > 0 ? path : path.reverse());
    }
  }
  return out;
}
export const chargesSim: Sim<Charges> = {
  id: "charges",
  title: "שדה חשמלי של מטענים",
  about: "קווי השדה וקווים שווי פוטנציאל. גוררים את המטענים ואת הנקודה",
  play: "מזיז את הנקודה לאורך קו השדה",
  initial: { charges: "3,-2,0;-3,2,0", px: 0, py: 1.5, lines: true, levels: false },
  draw(s) {
    const list = readCharges(s.charges);
    const at = (p: P): P => [world.X(p[0]), world.Y(p[1])];
    const E = fieldOf(list, s.px, s.py);
    const m = Math.hypot(...E);
    const V = potentialOf(list, s.px, s.py);
    const o = at([s.px, s.py]);
    const lines = s.lines ? fieldLines(list).map((path) => {
      const seen = path.filter((p) => Math.abs(p[0]) < 5.4 && Math.abs(p[1]) < 3.3);
      const i = Math.min(seen.length - 2, Math.max(8, Math.floor(seen.length * 0.45)));
      const head = i > 0 && seen[i + 1] ? (() => { const [a, b] = [at(seen[i]), at(seen[i + 1])]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return arrowTo(a, [a[0] + ((b[0] - a[0]) / d) * 11, a[1] + ((b[1] - a[1]) / d) * 11], INK.soft, 1.5); })() : "";
      return poly(path.filter((_, k) => k % 2 === 0 || k === path.length - 1).map(at), { color: INK.soft, width: 1.4 }) + head;
    }).join("") : "";
    let levels = "";
    if (s.levels) {
      const f = field((x, y) => potentialOf(list, x, y), { left: -5, right: 5, bottom: -2.93, top: 2.93, nx: 90, ny: 54 });
      levels = [3, 6, 10, 16, 26].flatMap((c) => [c, -c]).flatMap((c) => level(f, c)).map((ps) => poly(ps.map(at), { color: INK.green, width: 1.4, dashed: true })).join("") + (list.some((c) => c.q > 0) && list.some((c) => c.q < 0) ? level(f, 0).map((ps) => poly(ps.map(at), { color: INK.green, width: 2 })).join("") : "");
    }
    const L = m ? Math.min(90, 26 + 10 * Math.sqrt(m)) : 0;
    return {
      svg: clipped(lines + levels, VIEW) + (m ? arrowTo(o, [o[0] + (E[0] / m) * L, o[1] - (E[1] / m) * L], INK.purple, 4) : "") + list.map((c) => { const p = at([c.x, c.y]); const color = c.q > 0 ? INK.red : INK.blue; return circle(p, 13, { color, fill: c.q > 0 ? "#ffe3e3" : "#d0ebff", width: 2.5 }) + text(p[0], p[1] - 26, `${short(c.q)} nC`, { size: 14, color }); }).join(""),
      handles: [...list.map((c, i) => ({ id: `c${i}`, label: `מטען ${i + 1}`, x: at([c.x, c.y])[0], y: at([c.x, c.y])[1], color: c.q > 0 ? INK.red : INK.blue })), { id: "p", label: "הנקודה", x: o[0], y: o[1], color: INK.purple }],
      facts: [
        { id: "E", label: "השדה בנקודה", value: sized(m, "N/C") },
        { id: "Exy", label: "הרכיבים", value: `\u2066(${Number(E[0].toPrecision(3))}, ${Number(E[1].toPrecision(3))}) N/C\u2069` },
        { id: "V", label: "הפוטנציאל בנקודה", value: sized(Math.abs(V) < 1e-9 ? 0 : V, "V") },
      ],
      ...(!s.lines && !s.levels ? { hint: "אפשר להציג קווי שדה וקווים שווי פוטנציאל. המרחקים במטרים, ורוחב התמונה עשרה מטרים." } : {}),
    };
  },
  controls: (s) => {
    const list = readCharges(s.charges);
    return [
      pickExample(s, CHARGES, ["charges"], "מטענים שלי"),
      { kind: "check", label: "קווי שדה", value: s.lines, set: (lines) => ({ ...s, lines }) },
      { kind: "check", label: "קווים שווי פוטנציאל", value: s.levels, set: (levels) => ({ ...s, levels }) },
      ...list.map((c, i): Control<Charges> => ({ kind: "slider", label: `מטען ${i + 1}`, value: c.q, text: `${short(c.q)} nC`, min: -5, max: 5, step: 0.5, set: (q) => ({ ...s, charges: writeCharges(list.map((x, k) => (k === i ? { ...x, q: q || 0.5 } : x))) }) })),
      ...(list.length < 4 ? [{ kind: "button" as const, label: "עוד מטען", apply: () => ({ ...s, charges: writeCharges([...list, { q: 2, x: list.length % 2 ? 0.5 : -0.5, y: -2 }]) }) }] : []),
      ...(list.length > 1 ? [{ kind: "button" as const, label: "הסר את האחרון", apply: () => ({ ...s, charges: writeCharges(list.slice(0, -1)) }) }] : []),
    ];
  },
  drag(s, handle, px, py) {
    const x = Math.min(4.8, Math.max(-4.8, world.toX(px)));
    const y = Math.min(2.7, Math.max(-2.7, world.top - ((py - VIEW.y) / VIEW.h) * (world.top - world.bottom)));
    if (handle === "p") return { ...s, px: Number(x.toFixed(2)), py: Number(y.toFixed(2)) };
    const i = Number(handle.slice(1));
    return { ...s, charges: writeCharges(readCharges(s.charges).map((c, k) => (k === i ? { ...c, x, y } : c))) };
  },
  step(s, dt) {
    const list = readCharges(s.charges);
    let [x, y] = [s.px, s.py];
    for (let k = 0; k < 8; k++) {
      const E = fieldOf(list, x, y);
      const m = Math.hypot(...E);
      if (m < 1e-3) return { state: { ...s, px: x, py: y }, done: true };
      x += (E[0] / m) * dt * 0.15;
      y += (E[1] / m) * dt * 0.15;
    }
    const done = Math.abs(x) > 4.8 || Math.abs(y) > 2.75 || list.some((c) => c.q < 0 && Math.hypot(x - c.x, y - c.y) < 0.15);
    return { state: { ...s, px: x, py: y }, done };
  },
};

type Circuit = { E: number; r: number; R1: number; R2: number; R3: number; on: boolean; t: number };
const CIRCUITS: Example<Circuit>[] = [
  { title: "סוללה אידאלית", state: { E: 12, r: 0, R1: 4, R2: 6, R3: 3 } },
  { title: "עם התנגדות פנימית", state: { E: 12, r: 2, R1: 4, R2: 6, R3: 3 } },
  { title: "שלוש נורות זהות", state: { E: 12, r: 0, R1: 6, R2: 6, R3: 6 } },
];
/** R₁ in series with R₂ and R₃ side by side; the switch is in the branch of R₃. */
export function lampCircuit({ E, r, R1, R2, R3, on }: Omit<Circuit, "t">) {
  const side = on ? (R2 * R3) / (R2 + R3) : R2;
  const I = E / (r + R1 + side);
  const V = I * side;
  const [I2, I3] = [V / R2, on ? V / R3 : 0];
  return { I, I2, I3, R: R1 + side, V: E - I * r, P: [I * I * R1, I2 * I2 * R2, I3 * I3 * R3] as const };
}
export const circuitSim: Sim<Circuit> = {
  id: "circuit",
  title: "נורות במעגל",
  about: "נורה בטור עם שתי נורות במקביל. מה קורה לבהירות ולזרם כשפותחים את המפסק?",
  play: "מזרים את המטענים",
  initial: { E: 12, r: 0, R1: 6, R2: 6, R3: 6, on: true, t: 0 },
  draw(s) {
    const c = lampCircuit(s);
    const [L, R, top, low] = [70, 590, 60, 300];
    const [a, b] = [330, 540];
    const [y2, y3] = [60, 170];
    // each path of charges, with its current
    const paths: { ps: P[]; I: number }[] = [
      { ps: [[b, y2], [R, y2], [R, low], [L, low], [L, top], [a, top]], I: c.I },
      { ps: [[a, y2], [b, y2]], I: c.I2 },
      { ps: [[a, y2], [a, y3], [b, y3], [b, y2]], I: c.I3 },
    ];
    // conventional current: up on the left and to the right on top
    const most = lampCircuit({ ...s, on: true }).I;
    const dots = paths.flatMap(({ ps, I }) => {
      if (I < 1e-9) return [];
      const lens = ps.slice(1).map((p, i) => Math.hypot(p[0] - ps[i][0], p[1] - ps[i][1]));
      const all = lens.reduce((x, y) => x + y, 0);
      // as many charges as fit, so that they keep their distance, and the speed shows the current
      const n = Math.round(all / 34);
      const shift = ((s.t * 1500 * I) / Math.max(most, 1e-9)) % (all / n);
      return Array.from({ length: n }, (_, k) => {
        let d = shift + (k * all) / n;
        let i = 0;
        while (i < lens.length - 1 && d > lens[i]) d -= lens[i++];
        const u = d / lens[i];
        return dot([ps[i][0] + (ps[i + 1][0] - ps[i][0]) * u, ps[i][1] + (ps[i + 1][1] - ps[i][1]) * u], INK.orange, 3.5);
      });
    }).join("");
    const bright = Math.max(...c.P, s.E ** 2 / (4 * Math.max(1, s.R1)), 1);
    const lamp = (p: P, name: string, power: number) => circle(p, 30, { color: "#ffffff", fill: "#ffffff", width: 0 }) + circle(p, 22 + 18 * Math.min(1, Math.sqrt(power / bright)), { color: "none", fill: "#ffd43b", width: 0, opacity: 0.75 * Math.min(1, Math.sqrt(power / bright)) }) + circle(p, 20, { width: 2.5 }) + line([p[0] - 14, p[1] - 14], [p[0] + 14, p[1] + 14], { width: 2 }) + line([p[0] - 14, p[1] + 14], [p[0] + 14, p[1] - 14], { width: 2 }) + text(p[0], p[1] - 40, name, { size: 16, color: INK.blue });
    const w = { width: 2.5 };
    const sw = 392;
    return {
      svg: [
        line([L, top], [b, top], w), line([b, top], [R, top], w), line([R, top], [R, low], w), line([L, low], [R, low], w), line([L, low], [L, top], w),
        line([a, y2], [a, y3], w), line([a, y3], [sw - 22, y3], w), line([sw + 22, y3], [b, y3], w), line([b, y3], [b, y2], w),
        s.on ? line([sw - 22, y3], [sw + 22, y3], w) : line([sw - 22, y3], [sw + 18, y3 - 24], w), dot([a, y2], INK.line, 4), dot([b, y2], INK.line, 4),
        dots,
        dot([sw - 22, y3], INK.line, 4), dot([sw + 22, y3], INK.line, 4), text(sw, y3 + 20, "S", { size: 16 }),
        // the battery on the left: the long plate, the plus, is above
        rect(L - 24, 172, 48, 14, { color: "#ffffff", fill: "#ffffff", width: 0 }), line([L - 22, 172], [L + 22, 172], { color: INK.red, width: 3 }), line([L - 12, 186], [L + 12, 186], { color: INK.red, width: 6 }), text(L + 40, 168, "+", { size: 18, color: INK.red }),
        text(L + 34, 200, sized(s.E, "V"), { size: 16, color: INK.red, anchor: "start" }),
        s.r ? rect(L - 9, 215, 18, 40, { width: 2.5, fill: "#ffffff" }) + text(L + 34, 236, `r = ${sized(s.r, "Ω")}`, { size: 15, color: INK.blue, anchor: "start" }) : "",
        lamp([200, top], sized(s.R1, "Ω"), c.P[0]), lamp([435 + 30, y2], sized(s.R2, "Ω"), c.P[1]), lamp([435 + 50, y3], sized(s.R3, "Ω"), c.P[2]),
        text(330, low + 24, "הזרם המוסכם: מהפלוס, דרך הנורות, אל המינוס", { size: 14, color: INK.soft }),
      ].join(""),
      handles: [],
      facts: [
        { id: "R", label: "ההתנגדות השקולה החיצונית", value: sized(c.R, "Ω") },
        { id: "I", label: "הזרם דרך הסוללה", value: sized(c.I, "A") },
        { id: "I2", label: "הזרמים בשני הענפים", value: `\u2066${sized(c.I2, "A")}, ${sized(c.I3, "A")}\u2069` },
        { id: "V", label: "מתח ההדקים", value: sized(c.V, "V") },
        { id: "P", label: "ההספקים, מהראשונה לשלישית", value: `\u2066${c.P.map((p) => sized(p, "W")).join(", ")}\u2069` },
      ],
    };
  },
  controls: (s) => [
    pickExample(s, CIRCUITS, ["E", "r", "R1", "R2", "R3"], "ערכים שלי"),
    { kind: "check", label: "המפסק סגור", value: s.on, set: (on) => ({ ...s, on }) },
    slider(s, "E", "כא״מ", 1, 24, 1, " V"),
    slider(s, "r", "התנגדות פנימית", 0, 10, 0.5, " Ω"),
    slider(s, "R1", "נורה 1", 1, 30, 1, " Ω"),
    slider(s, "R2", "נורה 2", 1, 30, 1, " Ω"),
    slider(s, "R3", "נורה 3", 1, 30, 1, " Ω"),
  ],
  drag: (s) => s,
  ...run<Circuit>(() => 14),
};

type Rc = { R: number; C: number; V: number; up: boolean; t: number };
export const rcAt = ({ R, C, V, up }: Omit<Rc, "t">, time: number) => { const e = Math.exp(-time / (R * C)); return { v: V * (up ? 1 - e : e), i: ((up ? 1 : -1) * V * e) / R }; };
export const rcSim: Sim<Rc> = {
  id: "rc",
  title: "טעינה ופריקה של קבל",
  about: "המתח על הקבל והזרם במעגל, לאורך חמישה קבועי זמן",
  play: "טוען או פורק את הקבל",
  initial: { R: 10000, C: 1e-4, V: 12, up: true, t: 0.3 },
  draw(s) {
    const tau = s.R * s.C;
    const T = 5 * tau;
    const now = rcAt(s, s.t * T);
    const box = (y: number): Box => ({ x: 318, y, w: 300, h: 138 });
    // the time is measured in units of τ on the axis
    const graph = (y: number, name: string, f: (u: number) => number, top: number, low: number, color: string) => {
      const p = planeOf(0, 5.15, low, top, box(y));
      const pts = (to: number) => Array.from({ length: 81 }, (_, k): P => [p.X((to * k) / 80), p.Y(f((to * k) / 80))]);
      return axes(p) + clipped(poly(pts(5), { color: INK.grid, width: 3 }) + poly(pts(5 * s.t), { color, width: 3 }) + line([p.X(1), p.Y(low)], [p.X(1), p.Y(top)], { color: INK.orange, width: 1.5, dashed: true }), box(y)) + dot([p.X(5 * s.t), p.Y(f(5 * s.t))], color) + text(box(y).x + 8, y - 8, name, { size: 15, color, anchor: "start", bold: true });
    };
    const part = now.v / s.V;
    const n = Math.round(part * 8);
    const [L, R, top, low] = [50, 250, 70, 290];
    const w = { width: 2.5 };
    const cy = 180;
    return {
      svg: [
        line([L, top], [R, top], w), line([R, top], [R, cy - 14], w), line([R, cy + 14], [R, low], w), line([L, low], [R, low], w), line([L, low], [L, top], w),
        rect(120, top - 11, 60, 22, { width: 2.5, fill: "#ffffff" }), text(150, top - 26, sized(s.R, "Ω"), { size: 15, color: INK.blue }),
        s.up ? rect(L - 24, 174, 48, 13, { color: "#ffffff", fill: "#ffffff", width: 0 }) + line([L - 22, 173], [L + 22, 173], { color: INK.red, width: 3 }) + line([L - 12, 187], [L + 12, 187], { color: INK.red, width: 6 }) + text(L + 30, 182, sized(s.V, "V"), { size: 15, color: INK.red, anchor: "start" }) : "",
        line([R - 40, cy - 14], [R + 40, cy - 14], { width: 5, color: INK.red }), line([R - 40, cy + 14], [R + 40, cy + 14], { width: 5, color: INK.blue }), text(R - 48, cy, sized(s.C, "F"), { size: 15, color: INK.blue, anchor: "end" }),
        ...Array.from({ length: n }, (_, k) => text(R + (k - (n - 1) / 2) * 10, cy - 24, "+", { size: 15, color: INK.red }) + text(R + (k - (n - 1) / 2) * 10, cy + 25, "−", { size: 15, color: INK.blue })),
        Math.abs(now.i) > (0.02 * s.V) / s.R ? (s.up ? arrowTo([70, top - 14], [84 + 30 * Math.exp(-5 * s.t), top - 14], INK.green, 3) : arrowTo([110, top - 14], [96 - 30 * Math.exp(-5 * s.t), top - 14], INK.green, 3)) : "",
        graph(34, "Vc (V)", (u) => rcAt(s, u * tau).v, s.V * 1.12, 0, INK.blue),
        graph(214, "I (mA)", (u) => rcAt(s, u * tau).i * 1000, s.up ? (1120 * s.V) / s.R : 0, s.up ? 0 : (-1120 * s.V) / s.R, INK.green),
        text(618, 206, "הזמן ביחידות של τ", { size: 13, color: INK.soft, anchor: "end" }),
      ].join(""),
      handles: [],
      facts: [
        { id: "tau", label: "קבוע הזמן", value: sized(tau, "s") },
        { id: "v", label: `המתח על הקבל אחרי ${sized(s.t * T, "s")}`, value: sized(now.v, "V") },
        { id: "part", label: "החלק מהמתח המלא", value: `\u2066${short(100 * part)}%\u2069` },
        { id: "i", label: "גודל הזרם", value: sized(Math.abs(now.i), "A") },
        { id: "U", label: "האנרגיה בקבל", value: sized((s.C * now.v ** 2) / 2, "J") },
      ],
    };
  },
  controls: (s) => [
    { kind: "choice", label: "המעגל", value: s.up ? "up" : "down", options: [["up", "טעינה"], ["down", "פריקה"]], set: (v) => ({ ...s, up: v === "up" }) },
    { ...clock(s, 5), text: `${short(5 * s.t)}τ` } as Control<Rc>,
    { kind: "slider", label: "התנגדות", value: s.R / 1000, text: sized(s.R, "Ω"), min: 0.5, max: 100, step: 0.5, set: (v) => ({ ...s, R: v * 1000 }) },
    { kind: "slider", label: "קיבול", value: s.C * 1e6, text: sized(s.C, "F"), min: 1, max: 1000, step: 1, set: (v) => ({ ...s, C: Number((v * 1e-6).toPrecision(6)) }) },
    slider(s, "V", "מתח", 1, 24, 1, " V"),
  ],
  drag: (s) => s,
  ...run<Rc>(() => 7),
};

type Beam = { sign: boolean; B: number; E: number; v: number; t: number };
const BEAMS: Example<Beam>[] = [
  { title: "מעגל בשדה מגנטי", state: { sign: true, B: 1, E: 0, v: 2 } },
  { title: "מטען שלילי", state: { sign: false, B: 1, E: 0, v: 2 } },
  { title: "מהירות כפולה, אותו זמן מחזור", state: { sign: true, B: 1, E: 0, v: 4 } },
  { title: "בורר מהירויות: עובר ישר", state: { sign: true, B: 1, E: 2, v: 2 } },
  { title: "בורר מהירויות: מהיר מדי", state: { sign: true, B: 1, E: 2, v: 3 } },
  { title: "רק שדה חשמלי", state: { sign: true, B: 0, E: 1, v: 3 } },
];
/** B goes into the page and E points down. With q/m = 1 in the units of the picture, everything here is exact. */
export function beamAt({ sign, B, E, v }: Omit<Beam, "t">, t: number): { p: P; u: P } {
  const s = sign ? 1 : -1;
  if (!B) return { p: [v * t, (-s * E * t * t) / 2], u: [v, -s * E * t] };
  const [w, d] = [s * B, E / B];
  const r = v - d;
  return { p: [d * t + (r * Math.sin(w * t)) / w, (r * (1 - Math.cos(w * t))) / w], u: [d + r * Math.cos(w * t), r * Math.sin(w * t)] };
}
const lastsBeam = (s: Beam) => (s.B ? (2 * Math.PI) / s.B : 3);
export const beamSim: Sim<Beam> = {
  id: "cyclotron",
  title: "חלקיק בשדה מגנטי וחשמלי",
  about: "השדה המגנטי נכנס לדף והשדה החשמלי מכוון למטה. מעגל, בורר מהירויות והסטה",
  play: "משחרר את החלקיק",
  initial: { sign: true, B: 1, E: 0, v: 2, t: 0.4 },
  draw(s) {
    const T = lastsBeam(s);
    const path = Array.from({ length: 161 }, (_, k) => beamAt(s, (T * k) / 160).p);
    const [xs, ys] = [path.map((p) => p[0]), path.map((p) => p[1])];
    const [x0, x1, y0, y1] = [Math.min(...xs, -1), Math.max(...xs, 3), Math.min(...ys, -1.5), Math.max(...ys, 1.5)];
    const k = Math.min(560 / (x1 - x0), 300 / (y1 - y0), 62);
    const c: P = [(x0 + x1) / 2, (y0 + y1) / 2];
    const at = (p: P): P => [320 + (p[0] - c[0]) * k, 190 - (p[1] - c[1]) * k];
    const { p, u } = beamAt(s, s.t * T);
    const o = at(p);
    const n = Math.max(1, Math.hypot(...u));
    const q = s.sign ? 1 : -1;
    // the magnetic force and the electric force
    const [FB, FE]: [P, P] = [[-q * s.B * u[1], q * s.B * u[0]], [0, -q * s.E]];
    const big = Math.max(Math.hypot(...FB), Math.hypot(...FE), 0.1);
    const force = (f: P, color: string) => arrowTo(o, [o[0] + (f[0] / big) * 58, o[1] - (f[1] / big) * 58], color);
    const color = s.sign ? INK.red : INK.blue;
    const cross = s.B ? Array.from({ length: 10 }, (_, i) => Array.from({ length: 6 }, (_, j) => { const [x, y] = [50 + i * 60, 40 + j * 60]; return line([x - 4, y - 4], [x + 4, y + 4], { color: "#ced4da", width: 1.5 }) + line([x - 4, y + 4], [x + 4, y - 4], { color: "#ced4da", width: 1.5 }); })).flat().join("") : "";
    const down = s.E ? Array.from({ length: 5 }, (_, i) => arrowTo([80 + i * 120, 66], [80 + i * 120, 108], "#ffc9c9", 2) + arrowTo([80 + i * 120, 246], [80 + i * 120, 288], "#ffc9c9", 2)).join("") : "";
    const seen = path.slice(0, Math.max(2, Math.round(160 * s.t) + 1)).map(at);
    const alone = s.B > 0 && s.E === 0;
    return {
      svg: cross + down + clipped(poly(path.map(at), { color: INK.grid, width: 3 }) + poly(seen, { color: INK.purple, width: 3 }), VIEW) + arrowTo(o, [o[0] + (u[0] / n) * 70, o[1] - (u[1] / n) * 70], INK.green) + (s.B ? force(FB, INK.orange) : "") + (s.E ? force(FE, INK.red) : "") + circle(o, 11, { color, fill: s.sign ? "#ffe3e3" : "#d0ebff", width: 2.5 }) + text(o[0], o[1], s.sign ? "+" : "−", { size: 17, color, bold: true })
        + text(626, 362, "ירוק: מהירות · כתום: כוח מגנטי · אדום: כוח חשמלי", { size: 13, color: INK.soft, anchor: "end" }),
      handles: [],
      facts: [
        ...(alone ? [{ id: "R", label: "רדיוס המעגל", value: signed((10 * s.v) / s.B, "cm") }] : []),
        ...(s.B ? [{ id: "T", label: "זמן המחזור", value: signed((2 * Math.PI) / s.B, "μs") }] : []),
        ...(s.B && s.E ? [{ id: "v", label: "המהירות שעוברת ישר, E/B", value: `\u2066${short(s.E / s.B)}·10⁵ m/s\u2069` }] : []),
        { id: "speed", label: "גודל המהירות עכשיו", value: `\u2066${short(Math.hypot(...u))}·10⁵ m/s\u2069` },
        { id: "work", label: "האנרגיה הקינטית", value: s.E && !(s.B && Math.abs(s.v - s.E / s.B) < 1e-9) ? "משתנה, כי השדה החשמלי עושה עבודה" : "קבועה, כי אין כוח בכיוון המהירות" },
      ],
    };
  },
  controls: (s) => [
    pickExample(s, BEAMS, ["sign", "B", "E", "v"], "ערכים שלי"),
    { ...clock(s, lastsBeam(s)), text: `${short(s.t * lastsBeam(s))} μs` } as Control<Beam>,
    { kind: "check", label: "מטען חיובי", value: s.sign, set: (sign) => ({ ...s, sign }) },
    { ...slider(s, "v", "מהירות", 0.5, 5, 0.5), text: `${short(s.v)}·10⁵ m/s` } as Control<Beam>,
    { ...slider(s, "B", "שדה מגנטי", 0, 3, 0.25), text: `${short(10 * s.B)} mT` } as Control<Beam>,
    { ...slider(s, "E", "שדה חשמלי", 0, 5, 0.5), text: `${short(s.E)} kV/m` } as Control<Beam>,
  ],
  drag: (s) => s,
  ...run<Beam>(() => 6),
};

type Resonance = { R: number; L: number; C: number; V: number; f: number };
const TUNES: Example<Resonance>[] = [
  { title: "תהודה חדה", state: { R: 10, L: 0.1, C: 5e-5 } },
  { title: "תהודה רחבה", state: { R: 60, L: 0.1, C: 5e-5 } },
  { title: "בלי קבל", state: { R: 30, L: 0.1, C: 0 } },
  { title: "בלי סליל", state: { R: 30, L: 0, C: 5e-5 } },
];
export function reactances({ L, C }: Pick<Resonance, "L" | "C">, f: number) {
  const w = 2 * Math.PI * f;
  return { XL: w * L, XC: C ? 1 / (w * C) : 0 };
}
/** The frequencies that are shown: around the resonance, or around the present one. */
const band = (s: Resonance): [number, number] => { const f0 = s.L && s.C ? 1 / (2 * Math.PI * Math.sqrt(s.L * s.C)) : s.L ? (2 * s.R) / (2 * Math.PI * s.L) : 1 / (2 * Math.PI * s.R * (s.C || 1e-4)); return [f0 / 20, Math.max(3 * f0, s.f * 1.05)]; };
export const resonanceSim: Sim<Resonance> = {
  id: "resonance",
  title: "תהודה במעגל RLC",
  about: "הפאזורים של המתחים, והזרם כפונקציה של התדירות",
  play: "סורק את התדירות",
  initial: { R: 20, L: 0.1, C: 5e-5, V: 10, f: 50 },
  draw(s) {
    const { XL, XC } = reactances(s, s.f);
    const Z = Math.hypot(s.R, XL - XC);
    const I = s.V / Z;
    const phi = (Math.atan2(XL - XC, s.R) * 180) / Math.PI;
    const [VR, VL, VC] = [I * s.R, I * XL, I * XC];
    // the phasors, one after the other
    const k = 125 / Math.max(VR, VL, VC, s.V);
    const o: P = [70, 175];
    const a: P = [o[0] + VR * k, o[1]];
    const b: P = [a[0], a[1] - VL * k];
    const c: P = [a[0], b[1] + VC * k];
    const [low, high] = band(s);
    const box: Box = { x: 318, y: 34, w: 300, h: 170 };
    const p = planeOf(0, high, 0, (1.12 * s.V) / s.R, box);
    const amps = (f: number) => { const x = reactances(s, f); return s.V / Math.hypot(s.R, x.XL - x.XC); };
    const curve = Array.from({ length: 241 }, (_, i): P => { const f = low / 4 + ((high - low / 4) * i) / 240; return [p.X(f), p.Y(amps(f))]; });
    const f0 = s.L && s.C ? 1 / (2 * Math.PI * Math.sqrt(s.L * s.C)) : 0;
    // two periods of the voltage and the current
    const small: Box = { x: 318, y: 256, w: 300, h: 92 };
    const wave = (shift: number, size: number, color: string) => poly(Array.from({ length: 101 }, (_, i): P => [small.x + (small.w * i) / 100, small.y + small.h / 2 - size * Math.cos((4 * Math.PI * i) / 100 - shift)]), { color, width: 2.5 });
    return {
      svg: [
        line([20, o[1]], [290, o[1]], { color: INK.grid, width: 2 }), text(282, o[1] + 16, "I", { size: 15, color: INK.soft }),
        arrowTo(o, a, INK.green, 4), text((o[0] + a[0]) / 2, o[1] + (c[1] > o[1] ? -18 : 20), "VR", { size: 15, color: INK.green }),
        s.L ? arrowTo(a, b, INK.red, 4) + text(a[0] + 14, (a[1] + b[1]) / 2 - 8, "VL", { size: 15, color: INK.red, anchor: "start" }) : "",
        s.C ? arrowTo([b[0] + (s.L ? 8 : 0), b[1]], [c[0] + (s.L ? 8 : 0), c[1]], INK.purple, 4) + text(c[0] + 18, Math.max(c[1], b[1]) - 14, "VC", { size: 15, color: INK.purple, anchor: "start" }) : "",
        arrowTo(o, c, INK.blue, 4), text((o[0] + c[0]) / 2 - 12, (o[1] + c[1]) / 2 + (c[1] < o[1] ? -14 : 16), "V", { size: 16, color: INK.blue, bold: true }),
        axes(p), clipped(poly(curve, { color: INK.blue, width: 3 }) + (f0 ? line([p.X(f0), p.Y(0)], [p.X(f0), box.y], { color: INK.orange, width: 1.5, dashed: true }) : ""), box), dot([p.X(s.f), p.Y(I)], INK.red, 6),
        text(box.x + 8, box.y - 10, "I (A)", { size: 15, color: INK.blue, anchor: "start", bold: true }), text(box.x + box.w, box.y - 10, "f (Hz)", { size: 15, color: INK.soft, anchor: "end" }),
        line([small.x, small.y + small.h / 2], [small.x + small.w, small.y + small.h / 2], { color: INK.grid, width: 1.5 }),
        wave(0, 38, INK.blue), wave((phi * Math.PI) / 180, 26, INK.orange), text(small.x + 8, small.y - 6, "v(t)", { size: 14, color: INK.blue, anchor: "start" }), text(small.x + 50, small.y - 6, "i(t)", { size: 14, color: INK.orange, anchor: "start" }),
      ].join(""),
      handles: [],
      facts: [
        { id: "Z", label: "העכבה", value: sized(Z, "Ω") },
        { id: "I", label: "הזרם", value: sized(I, "A") },
        { id: "phi", label: "המופע", value: `\u2066${short(phi)}°\u2069 ${Math.abs(phi) < 0.05 ? "(תהודה)" : phi > 0 ? "(המתח מקדים)" : "(הזרם מקדים)"}` },
        ...(f0 ? [{ id: "f0", label: "תדירות התהודה", value: sized(f0, "Hz") }, { id: "Q", label: "גורם הטיב", value: short((2 * Math.PI * f0 * s.L) / s.R) }] : []),
      ],
    };
  },
  controls: (s) => {
    const [low, high] = band({ ...s, f: 1 });
    return [
      pickExample(s, TUNES, ["R", "L", "C"], "ערכים שלי"),
      { kind: "slider", label: "תדירות", value: s.f, text: sized(s.f, "Hz"), min: Number(low.toPrecision(2)), max: Number(high.toPrecision(3)), step: Number((high / 300).toPrecision(1)), set: (f) => ({ ...s, f }) },
      slider(s, "R", "התנגדות", 1, 200, 1, " Ω"),
      { kind: "slider", label: "השראות", value: s.L * 1000, text: sized(s.L, "H"), min: s.C ? 0 : 5, max: 500, step: 5, set: (v) => ({ ...s, L: Number((v / 1000).toPrecision(6)) }) },
      { kind: "slider", label: "קיבול", value: s.C * 1e6, text: sized(s.C, "F"), min: s.L ? 0 : 1, max: 200, step: 1, set: (v) => ({ ...s, C: Number((v * 1e-6).toPrecision(6)) }) },
      slider(s, "V", "מתח אפקטיבי", 1, 230, 1, " V"),
    ];
  },
  drag: (s) => s,
  start: (s) => { const [low, high] = band({ ...s, f: 1 }); return s.f >= high * 0.98 ? { ...s, f: low } : s; },
  step(s, dt) {
    const [low, high] = band({ ...s, f: 1 });
    const f = s.f + ((high - low) * dt) / 9;
    return f >= high ? { state: { ...s, f: high }, done: true } : { state: { ...s, f }, done: false };
  },
};
