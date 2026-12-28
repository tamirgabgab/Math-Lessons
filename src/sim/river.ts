import { pickExample, type Example } from "./examples";
import { clipped, rounded, type Box } from "./plane";
import { circle, dot, INK, line, ltr, poly, rect, text, type P } from "./svg";
import { W, type Fact, type Sim } from "./types";

/** `deg`: the heading, from straight across, positive against the current. `x`: the target, downstream from the point opposite. `t`: the part of the crossing that is done. */
type State = { d: number; boat: number; stream: number; deg: number; goal: boolean; x: number; t: number };

const START: P = [205, 318];
const FAR = 62;
const WIDE = START[1] - FAR;
const LIMITS = { d: [20, 200], boat: [0.5, 8], stream: [0, 8], deg: [-89, 89] } as const;
const held = (v: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, v));
/** A question or a button may bring a value from outside the usual limits, and it stays there. */
const limitsOf = (s: State, key: keyof typeof LIMITS): [number, number] => [Math.min(LIMITS[key][0], s[key]), Math.max(LIMITS[key][1], s[key])];
const rad = (deg: number) => (deg * Math.PI) / 180;
const degrees = (r: number) => (r * 180) / Math.PI;

export interface Crossing { across: number; along: number; speed: number; time: number; drift: number }
export function crossing({ d, boat, stream, deg }: Pick<State, "d" | "boat" | "stream" | "deg">): Crossing {
  const [across, along] = [boat * Math.cos(rad(deg)), stream - boat * Math.sin(rad(deg))];
  return { across, along, speed: Math.hypot(across, along), time: d / across, drift: (along * d) / across };
}
/** The headings that end at the target, the quicker first. The part of the current across the path has to be cancelled. */
export function aims({ d, boat, stream, x }: Pick<State, "d" | "boat" | "stream" | "x">): { deg: number; time: number }[] {
  const path = Math.atan2(x, d);
  const sine = (stream * Math.cos(path)) / boat;
  if (sine > 1 + 1e-9) return [];
  const turn = Math.asin(Math.min(1, sine));
  const speeds = [turn, Math.PI - turn].map((w) => ({ deg: degrees(w - path), speed: boat * Math.cos(w) + stream * Math.sin(path) }));
  return speeds.filter((w, i) => w.speed > 1e-9 && (!i || Math.abs(w.deg - speeds[0].deg) > 1e-6)).map((w) => ({ deg: w.deg, time: Math.hypot(x, d) / w.speed }));
}
/** When the current isn't slower than the boat, it reaches only what is further downstream than this. */
export const nearest = ({ d, boat, stream }: Pick<State, "d" | "boat" | "stream">) => (stream < boat ? -Infinity : d * Math.sqrt((stream / boat) ** 2 - 1));

const scale = (s: State) => Math.min(18, 144 / Math.max(s.boat, s.stream)); // pixels in 1 m/s
const heading = (s: State): P => [START[0] - scale(s) * s.boat * Math.sin(rad(s.deg)), START[1] - scale(s) * s.boat * Math.cos(rad(s.deg))];
const place = (s: State, x: number) => START[0] + (x * WIDE) / s.d;
/** The target, kept inside the picture when the river is d wide. */
const inside = (d: number, x: number) => Math.trunc(held(x, [((12 - START[0]) * d) / WIDE, ((W - 12 - START[0]) * d) / WIDE]));

function arrow(a: P, b: P, color: string, width = 3.5): string {
  const n = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (n < 4) return "";
  const [x, y] = [(b[0] - a[0]) / n, (b[1] - a[1]) / n];
  const size = Math.min(12, n / 2);
  const base: P = [b[0] - size * x, b[1] - size * y];
  return line(a, base, { color, width }) + poly([[base[0] - 0.45 * size * y, base[1] + 0.45 * size * x], b, [base[0] + 0.45 * size * y, base[1] - 0.45 * size * x]], { color, fill: color, width: 1 }, true);
}
/** A small boat that points where it heads and not where it goes. */
function boat([x, y]: P, deg: number): string {
  const [s, c] = [Math.sin(rad(deg)), Math.cos(rad(deg))];
  const at = (along: number, side: number): P => [x - along * s + side * c, y - along * c - side * s];
  return poly([at(17, 0), at(7, 8), at(-13, 7), at(-13, -7), at(7, -8)], { color: INK.line, fill: "#ffd8a8", width: 2 }, true);
}

const meters = (v: number) => `${rounded(v, 1)} מ׳`;
const seconds = (v: number) => `${rounded(v, 1)} שניות`;
const side = (deg: number) => (Math.abs(deg) < 1e-6 ? "בניצב לגדה" : `${ltr(`${rounded(Math.abs(deg), 1)}°`)} ${deg > 0 ? "נגד הזרם" : "עם הזרם"}`);
function facts(s: State): Fact[] {
  const c = crossing(s);
  const out: Fact[] = [
    { id: "speed", label: "המהירות ביחס לקרקע", value: `${rounded(c.speed, 2)} מ׳/ש` },
    { id: "time", label: "זמן החצייה", value: seconds(c.time) },
    { id: "drift", label: "הסחיפה", value: Math.abs(c.drift) < 1e-6 ? "אין, הסירה חוצה ישר" : `${meters(Math.abs(c.drift))} ${c.drift > 0 ? "במורד הנהר" : "במעלה הנהר"}` },
  ];
  if (!s.goal) return out;
  const [first, second] = aims(s);
  const reach = nearest(s);
  out.push({ id: "aim", label: "לאן לכוון כדי להגיע ליעד", value: first ? `${side(first.deg)}, ${seconds(first.time)}` : reach > 0 ? `אי אפשר. מגיעים רק ממרחק ${meters(reach)} במורד` : "אי אפשר. מגיעים רק לנקודה שבמורד הנהר" });
  if (second) out.push({ id: "aim2", label: "עוד כיוון שמגיע", value: `${side(second.deg)}, ${seconds(second.time)}` });
  return out;
}

const BASE = { d: 100, t: 0, goal: false, x: 0 };
const EXAMPLES: Example<State>[] = [
  { title: "חרטום בניצב לגדה", state: { ...BASE, boat: 4, stream: 3, deg: 0 } },
  { title: "חוצה ישר", state: { ...BASE, boat: 5, stream: 3, deg: degrees(Math.asin(0.6)) } },
  { title: "אל יעד במורד הנהר", state: { ...BASE, boat: 5, stream: 3, deg: 0, goal: true, x: 100 } },
  { title: "זרם מהיר מהסירה: הסחיפה הקטנה ביותר", state: { ...BASE, boat: 3, stream: 5, deg: degrees(Math.asin(0.6)) } },
  { title: "זרם מהיר: יעד שאי אפשר להגיע אליו", state: { ...BASE, boat: 3, stream: 5, deg: 30, goal: true, x: 50 } },
];
const FRAME: Box = { x: 4, y: 4, w: W - 8, h: 372 };

export const river: Sim<State> = {
  id: "river",
  title: "סירה בנהר",
  about: "המהירות ביחס לקרקע היא סכום של מהירות הסירה ומהירות הזרם. מכוונים את הסירה ורואים לאן היא באמת מגיעה",
  play: "משיט את הסירה עד הגדה השנייה",
  initial: EXAMPLES[0].state as State,
  draw(s, shown) {
    const c = crossing(s);
    const k = scale(s);
    const tip = heading(s);
    const end: P = [tip[0] + k * s.stream, tip[1]];
    const land: P = [place(s, c.drift), FAR];
    const now: P = [START[0] + (land[0] - START[0]) * s.t, START[1] + (land[1] - START[1]) * s.t];
    const goal: P = [place(s, s.x), FAR];
    const reach = place(s, nearest(s));
    return {
      svg: clipped([
        rect(0, FAR, W, WIDE, { color: "none", fill: "#a5d8ff", opacity: 0.35 }),
        ...[0, 1, 2, 3].map((i) => { const y = FAR + 34 + i * 62; const x = 480 - (i % 2) * 24; return s.stream > 0 ? arrow([x, y], [x + 26 + 6 * s.stream, y], "#74c0fc", 2) : ""; }),
        line([0, START[1]], [W, START[1]], { width: 2.5 }), line([0, FAR], [W, FAR], { width: 2.5 }),
        s.goal && shown("aim") && Number.isFinite(reach) ? line([Math.max(0, reach), FAR], [W, FAR], { color: INK.green, width: 6 }) : "",
        line(START, [START[0], FAR], { color: INK.soft, width: 1.3, dashed: true }), dot([START[0], FAR], INK.soft, 3.5),
        line(START, land, { color: INK.purple, width: 2, dashed: true }), dot(land, INK.purple, 5),
        text(20, (FAR + START[1]) / 2, ltr(`${rounded(s.d, 1)} m`), { color: INK.soft, anchor: "start" }),
        shown("drift") && Math.abs(land[0] - START[0]) > 30 ? line([START[0], 30], [land[0], 30], { color: INK.purple, width: 1.5 }) + text((START[0] + land[0]) / 2, 18, ltr(`${rounded(Math.abs(c.drift), 1)} m`), { color: INK.purple, size: 15 }) : "",
        s.goal ? circle(goal, 9, { color: INK.green, width: 3 }) + text(goal[0], FAR - 22, "יעד", { color: INK.green, bold: true }) : "",
        s.t > 0 ? "" : boat(START, s.deg),
        arrow(START, tip, INK.blue), arrow(tip, end, INK.red), arrow(START, end, INK.purple, 4),
        s.t > 0 ? boat(now, s.deg) : "",
        text((START[0] + tip[0]) / 2 - 16, (START[1] + tip[1]) / 2, "v₁", { color: INK.blue, bold: true }),
        s.stream * k > 16 ? text((tip[0] + end[0]) / 2, tip[1] - 14, "v₂", { color: INK.red, bold: true }) : "",
        text((START[0] + end[0]) / 2 + 16, (START[1] + end[1]) / 2 + 10, "v", { color: INK.purple, bold: true }),
        text(START[0], START[1] + 26, `הסירה: ${ltr(`v₁ = ${rounded(s.boat, 1)} m/s`)}`, { color: INK.blue, size: 16 }),
        text(470, START[1] + 26, `הזרם: ${ltr(`v₂ = ${rounded(s.stream, 1)} m/s`)}`, { color: INK.red, size: 16 }),
      ].join(""), FRAME),
      handles: [
        { id: "boat", label: "החרטום, משנה את הכיוון של הסירה", x: tip[0], y: tip[1], color: INK.blue },
        { id: "stream", label: "הקצה של מהירות הזרם", x: end[0], y: end[1], color: INK.red },
        ...(s.goal ? [{ id: "goal", label: "היעד על הגדה השנייה", x: goal[0], y: goal[1], color: INK.green }] : []),
      ],
      facts: facts(s),
      ...(land[0] < 0 || land[0] > W ? { note: "הסירה מגיעה לגדה מחוץ לתמונה" } : {}),
    };
  },
  controls(s) {
    const slider = (key: "d" | "boat" | "stream", label: string, unit: string, step: number) => ({
      kind: "slider" as const, label, value: s[key], text: `${rounded(s[key], 1)} ${unit}`, min: limitsOf(s, key)[0], max: limitsOf(s, key)[1], step, set: (v: number) => ({ ...s, [key]: v, x: inside(key === "d" ? v : s.d, s.x), t: 0 }),
    });
    const [aim] = s.goal ? aims(s) : [];
    return [
      pickExample(s, EXAMPLES, ["d", "boat", "stream", "deg", "goal", "x"], "נתונים שלי"),
      { kind: "slider", label: "כיוון הסירה", value: s.deg, text: side(s.deg), min: limitsOf(s, "deg")[0], max: limitsOf(s, "deg")[1], step: 1, set: (deg) => ({ ...s, deg, t: 0 }) },
      slider("boat", "מהירות הסירה", "מ׳/ש", 0.5), slider("stream", "מהירות הזרם", "מ׳/ש", 0.5), slider("d", "רוחב הנהר", "מ׳", 10),
      { kind: "check", label: "נקודת יעד", value: s.goal, set: (goal) => ({ ...s, goal }) },
      ...(aim ? [{ kind: "button" as const, label: "כוון אל היעד", apply: () => ({ ...s, deg: aim.deg, t: 0 }) }] : []),
    ];
  },
  drag(s, id, x, y) {
    if (id === "goal") return { ...s, x: inside(s.d, Math.round(((x - START[0]) * s.d) / WIDE)) };
    if (id === "stream") return { ...s, stream: held(Math.round(((x - heading(s)[0]) / scale(s)) * 2) / 2, limitsOf(s, "stream")), t: 0 };
    return { ...s, deg: held(Math.round(degrees(Math.atan2(START[0] - x, START[1] - y))), limitsOf(s, "deg")), t: 0 };
  },
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step: (s, dt) => { const t = Math.min(1, s.t + dt / 5); return { state: { ...s, t }, done: t >= 1 }; },
};
