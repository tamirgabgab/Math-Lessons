import { pickExample, type Example } from "./examples";
import { axes, clipped, planeOf, rounded, type Box, type Plane } from "./plane";
import { circle, dot, INK, line, poly, rect, text, type P } from "./svg";
import type { Control, Sim } from "./types";

/** Motion with a constant acceleration, a throw, a pendulum and a collision. `t` is the part of the time that has passed, 0 to 1. */
export const short = (v: number) => String(Number(v.toFixed(2)));
export const signed = (v: number, unit: string) => `\u2066${rounded(v, 2)} ${unit}\u2069`;
export const run = <S extends { t: number }>(seconds: (s: S) => number) => ({
  start: (s: S) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step: (s: S, dt: number) => {
    const t = s.t + dt / seconds(s);
    return t >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t }, done: false };
  },
});
/** The time on a slider, so that the picture can be stopped anywhere. */
export const clock = <S extends { t: number }>(s: S, end: number): Control<S> => ({ kind: "slider", label: "הזמן", value: Math.round(s.t * 200) / 200, text: `${short(s.t * end)} ש׳`, min: 0, max: 1, step: 0.005, set: (t) => ({ ...s, t }) });
export const slider = <S,>(s: S, key: keyof S, label: string, min: number, max: number, step: number, unit = ""): Control<S> => ({
  kind: "slider", label, value: s[key] as number, text: `${short(s[key] as number)}${unit}`, min, max, step, set: (v) => ({ ...s, [key]: Number(v.toFixed(3)) }),
});
/** An arrow in the picture. */
export function arrowTo(a: P, b: P, color: string, width = 3): string {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (d < 3) return "";
  const [x, y] = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  const head = Math.min(11, d * 0.6);
  return line(a, [b[0] - x * head * 0.6, b[1] - y * head * 0.6], { color, width }) + poly([b, [b[0] - x * head - y * head * 0.5, b[1] - y * head + x * head * 0.5], [b[0] - x * head + y * head * 0.5, b[1] - y * head - x * head * 0.5]], { color, fill: color, width: 1 }, true);
}

/** A number line under the moving body. */
function ruler(p: Plane): string {
  const y = p.Y(0);
  const marks: string[] = [];
  for (let k = Math.ceil(p.left / p.step); k * p.step <= p.right; k++) marks.push(line([p.X(k * p.step), y - 5], [p.X(k * p.step), y + 5], { color: INK.soft, width: 1.5 }), text(p.X(k * p.step), y + 20, short(k * p.step), { size: 14, color: INK.soft }));
  return line([p.X(p.left), y], [p.X(p.right), y], { color: INK.soft, width: 2 }) + marks.join("");
}

type Motion = { x0: number; v0: number; a: number; end: number; t: number };
const MOTIONS: Example<Motion>[] = [
  { title: "מאיץ ממנוחה", state: { x0: 0, v0: 0, a: 2, end: 5 } },
  { title: "מהירות קבועה", state: { x0: 0, v0: 4, a: 0, end: 5 } },
  { title: "בלימה", state: { x0: 0, v0: 10, a: -2, end: 5 } },
  { title: "חוזר אחורה", state: { x0: 0, v0: 8, a: -4, end: 5 } },
  { title: "זריקה כלפי מעלה", state: { x0: 0, v0: 20, a: -10, end: 4 } },
];
export const motion: Sim<Motion> = {
  id: "motion",
  title: "תנועה בתאוצה קבועה",
  about: "הגוף על ציר, ומתחתיו שלושת הגרפים: מקום, מהירות ותאוצה",
  play: "מריץ את הזמן",
  initial: { x0: 0, v0: 10, a: -2, end: 5, t: 1 },
  draw(s) {
    const T = s.t * s.end;
    const x = (t: number) => s.x0 + s.v0 * t + (s.a * t * t) / 2;
    const v = (t: number) => s.v0 + s.a * t;
    const turn = s.a ? -s.v0 / s.a : -1;
    const xs = [x(0), x(s.end), ...(turn > 0 && turn < s.end ? [x(turn)] : [])];
    const [low, high] = [Math.min(...xs), Math.max(...xs)];
    const room = Math.max(1, high - low) * 0.08;
    const track = planeOf(low - room, high + room, -1, 1, { x: 30, y: 24, w: 580, h: 56 });
    const names: [string, (t: number) => number, string][] = [["x (m)", x, INK.blue], ["v (m/s)", v, INK.red], ["a (m/s²)", () => s.a, INK.green]];
    const graphs = names.map(([name, f, color], i) => {
      const box: Box = { x: 44 + i * 205, y: 134, w: 166, h: 196 };
      const ys = [0, f(0), f(s.end), ...(i === 0 ? xs : [])];
      const [a, b] = [Math.min(...ys), Math.max(...ys)];
      const pad = (b - a || 2) * 0.12;
      const p = planeOf(0, s.end * 1.04, a - pad, b + pad, box);
      const pts = Array.from({ length: 61 }, (_, k): P => [p.X((s.end * k) / 60), p.Y(f((s.end * k) / 60))]);
      const seen = Array.from({ length: 61 }, (_, k): P => [p.X((T * k) / 60), p.Y(f((T * k) / 60))]);
      return axes(p) + clipped(poly(pts, { color: INK.grid, width: 3 }) + poly(seen, { color, width: 3 }), box) + dot([p.X(T), p.Y(f(T))], color) + text(box.x + box.w / 2, box.y - 16, name, { size: 15, color, bold: true });
    });
    const at: P = [track.X(x(T)), track.Y(0)];
    const pull = Math.max(Math.abs(s.v0), Math.abs(v(s.end)), 1);
    return {
      svg: [
        ruler(track), dot(at, INK.orange, 9),
        arrowTo([at[0], at[1] - 18], [at[0] + (60 * v(T)) / pull, at[1] - 18], INK.red),
        ...graphs,
      ].join(""),
      handles: [],
      facts: [
        { id: "x", label: `המקום אחרי ${short(T)} שניות`, value: signed(x(T), "m") },
        { id: "v", label: "המהירות", value: signed(v(T), "m/s") },
        { id: "dx", label: "ההעתק", value: signed(x(T) - s.x0, "m") },
        { id: "way", label: "הדרך", value: signed(turn > 0 && turn < T ? Math.abs(x(turn) - s.x0) + Math.abs(x(T) - x(turn)) : Math.abs(x(T) - s.x0), "m") },
      ],
    };
  },
  controls: (s) => [
    pickExample(s, MOTIONS, ["x0", "v0", "a", "end"], "ערכים שלי"),
    clock(s, s.end),
    slider(s, "v0", "מהירות התחלתית", -20, 20, 0.5, " מ׳/ש"),
    slider(s, "a", "תאוצה", -10, 10, 0.5, " מ׳/ש²"),
    slider(s, "x0", "מקום התחלתי", -20, 40, 1, " מ׳"),
    slider(s, "end", "משך", 1, 12, 0.5, " ש׳"),
  ],
  drag: (s) => s,
  ...run<Motion>((s) => Math.min(8, Math.max(3, s.end))),
};

type Throw = { h: number; v0: number; angle: number; g: number; twin: boolean; t: number };
const THROWS: Example<Throw>[] = [
  { title: "45 מעלות", state: { h: 0, v0: 20, angle: 45, g: 10, twin: false } },
  { title: "שתי זוויות, אותו טווח", state: { h: 0, v0: 20, angle: 30, g: 10, twin: true } },
  { title: "זריקה אופקית", state: { h: 20, v0: 15, angle: 0, g: 10, twin: false } },
  { title: "ממגדל, מעל האופק", state: { h: 15, v0: 20, angle: 40, g: 10, twin: false } },
  { title: "על הירח", state: { h: 0, v0: 20, angle: 45, g: 1.6, twin: false } },
];
/** The time in the air, the range and the highest point. */
export function flight({ h, v0, angle, g }: Pick<Throw, "h" | "v0" | "angle" | "g">) {
  const [vx, vy] = [v0 * Math.cos((angle * Math.PI) / 180), v0 * Math.sin((angle * Math.PI) / 180)];
  const T = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g;
  return { vx, vy, T, range: vx * T, top: h + (vy > 0 ? (vy * vy) / (2 * g) : 0), at: (t: number): P => [vx * t, h + vy * t - (g * t * t) / 2] };
}
const FIELD: Box = { x: 44, y: 14, w: 580, h: 336 };
/** The same scale on both axes, so that the angle on the picture is the real one. */
function field(s: Throw) {
  const all = [flight(s), ...(s.twin ? [flight({ ...s, angle: 90 - s.angle })] : [])];
  const [w, high] = [Math.max(1, ...all.map((f) => f.range)) * 1.08, Math.max(1, ...all.map((f) => f.top)) * 1.16];
  const k = Math.min(FIELD.w / w, FIELD.h / high);
  return planeOf(0, FIELD.w / k, 0, FIELD.h / k, FIELD);
}
export const projectileSim: Sim<Throw> = {
  id: "projectile",
  title: "זריקה משופעת",
  about: "התנועה בשני הצירים, ווקטור המהירות עם הרכיבים שלו. את החץ אפשר לגרור",
  play: "זורק את הגוף",
  initial: { h: 0, v0: 20, angle: 45, g: 10, twin: false, t: 0.35 },
  draw(s) {
    const f = flight(s);
    const p = field(s);
    const at = ([x, y]: P): P => [p.X(x), p.Y(y)];
    const now = f.at(s.t * f.T);
    const o = at(now);
    const vy = f.vy - s.g * s.t * f.T;
    const k = 70 / s.v0;
    const path = (q: ReturnType<typeof flight>, to: number) => Array.from({ length: 81 }, (_, i) => at(q.at((q.T * to * i) / 80)));
    const twin = s.twin && s.angle > 0 && s.angle < 90 && flight({ ...s, angle: 90 - s.angle });
    const tip: P = [at([0, s.h])[0] + f.vx * k, at([0, s.h])[1] - f.vy * k];
    return {
      svg: [
        axes(p),
        twin ? clipped(poly(path(twin, 1), { color: INK.purple, width: 2, dashed: true }), FIELD) + text(at(twin.at(twin.T / 2))[0], at(twin.at(twin.T / 2))[1] - 14, `${short(90 - s.angle)}°`, { size: 15, color: INK.purple }) : "",
        clipped(poly(path(f, 1), { color: INK.grid, width: 3 }) + poly(path(f, s.t), { color: INK.blue, width: 3 }), FIELD),
        s.h ? line(at([0, 0]), at([0, s.h]), { color: INK.soft, width: 4 }) : "",
        arrowTo(o, [o[0] + f.vx * k, o[1]], INK.green, 2), arrowTo(o, [o[0], o[1] - vy * k], INK.green, 2), arrowTo(o, [o[0] + f.vx * k, o[1] - vy * k], INK.red),
        dot(o, INK.orange, 7),
      ].join(""),
      handles: s.t < 0.02 ? [{ id: "v", label: "המהירות ההתחלתית", x: tip[0], y: tip[1], color: INK.red }] : [],
      facts: [
        { id: "T", label: "זמן המעוף", value: signed(f.T, "s") },
        { id: "range", label: "המרחק האופקי", value: signed(f.range, "m") },
        { id: "top", label: "הגובה המרבי", value: signed(f.top, "m") },
        { id: "v", label: `המהירות אחרי ${short(s.t * f.T)} שניות`, value: `\u2066(${short(f.vx)}, ${short(vy)}) m/s\u2069` },
      ],
      ...(s.t < 0.02 ? { hint: "גוררים את קצה החץ כדי לשנות את המהירות ואת הזווית." } : {}),
      ...(s.twin && s.h ? { note: "מגובה, זוויות שמשלימות ל-90 כבר לא נותנות אותו טווח." } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, THROWS, ["h", "v0", "angle", "g", "twin"], "ערכים שלי"),
    clock(s, flight(s).T),
    slider(s, "angle", "זווית", -60, 85, 1, "°"),
    slider(s, "v0", "מהירות", 2, 40, 1, " מ׳/ש"),
    { ...slider(s, "h", "גובה התחלתי", 0, 50, 1, " מ׳"), set: (h: number) => ({ ...s, h, angle: h ? s.angle : Math.max(1, s.angle) }) } as Control<Throw>,
    slider(s, "g", "תאוצת הכובד", 1, 25, 0.1, " מ׳/ש²"),
    { kind: "check", label: "גם הזווית המשלימה ל-90", value: s.twin, set: (twin) => ({ ...s, twin }) },
  ],
  drag(s, handle, px, py) {
    if (handle !== "v") return s;
    const p = field(s);
    const [x, y] = [px - p.X(0), p.Y(s.h) - py];
    const angle = Math.round((Math.atan2(y, Math.max(1, x)) * 180) / Math.PI);
    // the arrow is always as long as the speed on the slider, so only its direction is dragged
    return { ...s, angle: Math.min(85, Math.max(s.h ? -60 : 1, angle)) };
  },
  ...run<Throw>((s) => Math.min(7, Math.max(2, flight(s).T))),
};

type Swing = { L: number; deg: number; g: number; b: number; t: number };
const SWINGS: Example<Swing>[] = [
  { title: "זווית קטנה", state: { L: 1, deg: 8, g: 10, b: 0 } },
  { title: "זווית גדולה: הקירוב נכשל", state: { L: 1, deg: 80, g: 10, b: 0 } },
  { title: "חוט ארוך פי ארבעה", state: { L: 4, deg: 8, g: 10, b: 0 } },
  { title: "על הירח", state: { L: 1, deg: 8, g: 1.6, b: 0 } },
  { title: "עם ריסון", state: { L: 1, deg: 30, g: 10, b: 0.4 } },
];
const PARTS = 1600;
const swings = new Map<string, P[]>();
export const smallPeriod = (L: number, g: number) => 2 * Math.PI * Math.sqrt(L / g);
/** The exact period of a swing without damping. */
export function truePeriod(L: number, g: number, deg: number): number {
  let [a, b] = [1, Math.cos((deg * Math.PI) / 360)];
  for (let i = 0; i < 20; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  return smallPeriod(L, g) / a;
}
const lasts = (s: Swing) => 3 * smallPeriod(s.L, s.g);
/** The angle and its speed, by Runge–Kutta on θ'' = −(g/L) sin θ − bθ'. */
export function swing(s: Swing): P[] {
  const key = [s.L, s.deg, s.g, s.b].join("|");
  let out = swings.get(key);
  if (out) return out;
  const h = lasts(s) / PARTS;
  const acc = (q: number, w: number) => -(s.g / s.L) * Math.sin(q) - s.b * w;
  let [q, w] = [(s.deg * Math.PI) / 180, 0];
  out = [[q, w]];
  for (let i = 0; i < PARTS; i++) {
    const [k1, l1] = [w, acc(q, w)];
    const [k2, l2] = [w + (h / 2) * l1, acc(q + (h / 2) * k1, w + (h / 2) * l1)];
    const [k3, l3] = [w + (h / 2) * l2, acc(q + (h / 2) * k2, w + (h / 2) * l2)];
    const [k4, l4] = [w + h * l3, acc(q + h * k3, w + h * l3)];
    q += (h * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
    w += (h * (l1 + 2 * l2 + 2 * l3 + l4)) / 6;
    out.push([q, w]);
  }
  if (swings.size > 40) swings.clear();
  swings.set(key, out);
  return out;
}
const PIVOT: P = [150, 36];
export const pendulum: Sim<Swing> = {
  id: "pendulum",
  title: "מטוטלת",
  about: "הזווית כפונקציה של הזמן מול הקירוב לזוויות קטנות, והחלפה בין אנרגיה קינטית לפוטנציאלית",
  play: "משחרר את המטוטלת",
  initial: { L: 1, deg: 30, g: 10, b: 0, t: 1 },
  draw(s) {
    const list = swing(s);
    const i = Math.min(PARTS, Math.round(s.t * PARTS));
    const [q, w] = list[i];
    const T = lasts(s);
    const long = 90 + 130 * Math.min(1, s.L / 4);
    const end: P = [PIVOT[0] + long * Math.sin(q), PIVOT[1] + long * Math.cos(q)];
    const box: Box = { x: 330, y: 20, w: 294, h: 212 };
    const p = planeOf(0, T, -s.deg * 1.2, s.deg * 1.2, box);
    const curve = list.slice(0, i + 1).filter((_, k) => k % 4 === 0 || k === i).map(([a], k): P => [p.X((Math.min(i, k * 4) * T) / PARTS), p.Y((a * 180) / Math.PI)]);
    const w0 = Math.sqrt(s.g / s.L);
    const wave = Array.from({ length: 161 }, (_, k): P => [p.X((T * k) / 160), p.Y(s.deg * Math.cos((w0 * T * k) / 160))]);
    // per kilogram
    const total = s.g * s.L * (1 - Math.cos((s.deg * Math.PI) / 180));
    const [K, U] = [(s.L * s.L * w * w) / 2 / total, (s.g * s.L * (1 - Math.cos(q))) / total];
    const bar = (y: number, part: number, name: string, color: string) => rect(400, y, 220, 18, { color: INK.grid, width: 1.5 }) + rect(400, y, 220 * Math.min(1, part), 18, { color, fill: color, width: 1, opacity: 0.6 }) + text(388, y + 9, name, { size: 15, anchor: "end", color });
    const exact = truePeriod(s.L, s.g, s.deg);
    return {
      svg: [
        line([90, PIVOT[1]], [210, PIVOT[1]], { color: INK.soft, width: 5 }),
        line(PIVOT, [PIVOT[0], PIVOT[1] + long + 24], { color: INK.soft, width: 1.5, dashed: true }),
        line(PIVOT, end, { width: 2.5 }), circle(end, 14, { color: INK.blue, fill: "#d0ebff", width: 2.5 }),
        arrowTo(end, [end[0] + (50 * w * Math.cos(q)) / Math.max(0.1, w0), end[1] - (50 * w * Math.sin(q)) / Math.max(0.1, w0)], INK.red),
        axes(p),
        s.b ? "" : clipped(poly(wave, { color: INK.orange, width: 2, dashed: true }), box),
        clipped(poly(curve, { color: INK.blue, width: 3 }), box), dot([p.X((i * T) / PARTS), p.Y((q * 180) / Math.PI)], INK.blue),
        text(box.x + 8, box.y - 6, "θ°", { size: 15, color: INK.blue, anchor: "start" }),
        s.b ? "" : text(478, 252, "קו מקווקו: הקירוב לזוויות קטנות", { size: 14, color: INK.orange }),
        bar(276, K, "קינטית", INK.red), bar(306, U, "פוטנציאלית", INK.green), bar(336, K + U, "סך הכול", INK.blue),
      ].join(""),
      handles: [{ id: "bob", label: "זווית השחרור", x: PIVOT[0] + long * Math.sin((s.deg * Math.PI) / 180), y: PIVOT[1] + long * Math.cos((s.deg * Math.PI) / 180), color: INK.orange }],
      facts: [
        { id: "T0", label: "זמן המחזור בקירוב", value: signed(smallPeriod(s.L, s.g), "s") },
        ...(s.b ? [] : [{ id: "T", label: "זמן המחזור המדויק", value: signed(exact, "s") }]),
        { id: "v", label: "המהירות עכשיו", value: signed(Math.abs(w) * s.L, "m/s") },
        ...(s.b ? [] : [{ id: "vmax", label: "המהירות המרבית", value: signed(Math.sqrt(2 * total), "m/s") }]),
      ],
    };
  },
  controls: (s) => [
    pickExample(s, SWINGS, ["L", "deg", "g", "b"], "ערכים שלי"),
    clock(s, lasts(s)),
    slider(s, "L", "אורך החוט", 0.2, 4, 0.1, " מ׳"),
    slider(s, "deg", "זווית השחרור", 2, 90, 1, "°"),
    slider(s, "g", "תאוצת הכובד", 1, 25, 0.1, " מ׳/ש²"),
    slider(s, "b", "ריסון", 0, 2, 0.1),
  ],
  drag: (s, handle, x, y) => (handle === "bob" ? { ...s, t: 0, deg: Math.min(90, Math.max(2, Math.round((Math.atan2(x - PIVOT[0], Math.max(0, y - PIVOT[1])) * 180) / Math.PI))) } : s),
  ...run<Swing>((s) => Math.min(14, Math.max(5, lasts(s)))),
};

type Crash = { m1: number; m2: number; v1: number; v2: number; e: number; t: number };
const CRASHES: Example<Crash>[] = [
  { title: "אלסטית, מסות שוות", state: { m1: 2, m2: 2, v1: 4, v2: 0, e: 1 } },
  { title: "אלסטית, כבד בקל", state: { m1: 6, m2: 1, v1: 3, v2: 0, e: 1 } },
  { title: "אלסטית, קל בכבד", state: { m1: 1, m2: 6, v1: 4, v2: 0, e: 1 } },
  { title: "פלסטית", state: { m1: 2, m2: 2, v1: 4, v2: 0, e: 0 } },
  { title: "פלסטית חזיתית", state: { m1: 2, m2: 2, v1: 3, v2: -3, e: 0 } },
];
export const afterCrash = ({ m1, m2, v1, v2, e }: Omit<Crash, "t">) => {
  const v = (m1 * v1 + m2 * v2) / (m1 + m2);
  return { v, u1: v - (m2 * e * (v1 - v2)) / (m1 + m2), u2: v + (m1 * e * (v1 - v2)) / (m1 + m2) };
};
export const collisionSim: Sim<Crash> = {
  id: "collision",
  title: "התנגשות בקו ישר",
  about: "שתי עגלות לפני ההתנגשות ואחריה: התנע הכולל נשמר תמיד, והאנרגיה הקינטית לא תמיד",
  play: "מריץ את ההתנגשות",
  initial: { m1: 2, m2: 2, v1: 4, v2: 0, e: 1, t: 1 },
  draw(s) {
    const hits = s.v1 > s.v2;
    const { v, u1, u2 } = hits ? afterCrash(s) : { ...afterCrash(s), u1: s.v1, u2: s.v2 };
    // the carts meet in the middle at half time
    const fast = Math.max(Math.abs(s.v1), Math.abs(s.v2), Math.abs(u1), Math.abs(u2), 0.5);
    const k = 210 / fast;
    const time = (s.t - 0.5) * 2;
    const after = hits && time > 0;
    const [w1, w2] = [40 + 5 * s.m1, 40 + 5 * s.m2];
    const meet = 320;
    const x1 = meet - w1 / 2 + (after ? u1 : s.v1) * k * time;
    const x2 = meet + w2 / 2 + (after ? u2 : s.v2) * k * time;
    const [c1, c2] = [after ? u1 : s.v1, after ? u2 : s.v2];
    const cart = (x: number, w: number, m: number, vel: number, color: string, fill: string) => [
      rect(x - w / 2, 92, w, 40, { color, fill, width: 2.5 }), circle([x - w / 4, 138], 7, { width: 2, fill: "#ffffff" }), circle([x + w / 4, 138], 7, { width: 2, fill: "#ffffff" }),
      text(x, 112, `${short(m)} kg`, { size: 15 }), arrowTo([x, 74], [x + (60 * vel) / fast, 74], color), text(x, 54, `${short(vel)} m/s`, { size: 15, color }),
    ].join("");
    // bars from the middle: the momentum of each cart and their sum
    const p = (after ? s.m1 * u1 : s.m1 * s.v1);
    const q = (after ? s.m2 * u2 : s.m2 * s.v2);
    const big = Math.max(s.m1 * Math.abs(s.v1), s.m2 * Math.abs(s.v2), s.m1 * Math.abs(u1), s.m2 * Math.abs(u2), 0.5);
    const zero = 250;
    const bar = (y: number, value: number, name: string, color: string) => {
      const len = Math.max(-150, Math.min(150, (150 * value) / big / 1.05));
      return rect(Math.min(zero, zero + len), y, Math.abs(len), 18, { color, fill: color, width: 1, opacity: 0.55 }) + text(86, y + 9, name, { size: 15, color, anchor: "end" }) + text(zero + (len >= 0 ? len + 8 : 8), y + 9, short(value), { size: 14, anchor: "start" });
    };
    const [E1, E2] = [(s.m1 * s.v1 ** 2 + s.m2 * s.v2 ** 2) / 2, (s.m1 * u1 ** 2 + s.m2 * u2 ** 2) / 2];
    const E = after ? E2 : E1;
    const high = 112 * (E1 ? E / E1 : 0);
    return {
      svg: [
        line([10, 146], [630, 146], { color: INK.soft, width: 3 }),
        clipped(cart(x1, w1, s.m1, c1, INK.blue, "#d0ebff") + cart(x2, w2, s.m2, c2, INK.red, "#ffe3e3"), { x: 0, y: 30, w: 640, h: 118 }),
        text(zero, 178, "התנע (ק״ג·מ׳/ש)", { size: 15, bold: true }),
        line([zero, 194], [zero, 300], { color: INK.soft, width: 1.5 }),
        bar(200, p, "p₁", INK.blue), bar(230, q, "p₂", INK.red), bar(266, p + q, "סך הכול", INK.purple),
        text(530, 178, "אנרגיה קינטית", { size: 15, bold: true }),
        rect(500, 196, 60, 112, { color: INK.grid, width: 1.5 }), rect(500, 308 - high, 60, high, { color: INK.green, fill: INK.green, width: 1, opacity: 0.55 }),
        text(530, 324, `${short(E)} J`, { size: 15 }),
        text(320, 356, !hits ? "הגוף הראשון לא משיג את השני" : after ? "אחרי ההתנגשות" : "לפני ההתנגשות", { size: 16, color: INK.soft }),
      ].join(""),
      handles: [],
      facts: hits ? [
        { id: "u", label: "המהירויות אחרי", value: `\u2066${short(u1)} , ${short(u2)} m/s\u2069` },
        { id: "p", label: "התנע הכולל", value: signed(s.m1 * s.v1 + s.m2 * s.v2, "kg·m/s") },
        { id: "E", label: "האנרגיה שאבדה", value: signed(E1 - E2, "J") },
        { id: "cm", label: "מהירות מרכז המסה", value: signed(v, "m/s") },
      ] : [],
      ...(hits ? {} : { note: "כדי שתהיה התנגשות, הגוף הראשון צריך להיות מהיר מהשני." }),
    };
  },
  controls: (s) => [
    pickExample(s, CRASHES, ["m1", "m2", "v1", "v2", "e"], "ערכים שלי"),
    slider(s, "e", "מקדם התקומה: 0 פלסטית, 1 אלסטית", 0, 1, 0.1),
    slider(s, "m1", "מסה ראשונה", 0.5, 10, 0.5, " ק״ג"),
    slider(s, "v1", "מהירות ראשונה", -6, 6, 0.5, " מ׳/ש"),
    slider(s, "m2", "מסה שנייה", 0.5, 10, 0.5, " ק״ג"),
    slider(s, "v2", "מהירות שנייה", -6, 6, 0.5, " מ׳/ש"),
  ],
  drag: (s) => s,
  ...run<Crash>(() => 4),
};
