import type { Point } from "../board/placement";
import { against, readSpec, short, shown, type VectorSpec } from "./components";

/** The sum of several arrows, and how it's calculated when all of them are known. Pure. */

export interface Arrow { tail: Point; tip: Point; spec?: VectorSpec }
export interface Sum {
  /** The arrow of the sum, from the tail of the first one. */
  tail: Point;
  tip: Point;
  /** New ends for the arrows, in one scale. Only when they all start from one point, and all the sizes are known. */
  tips?: Point[];
  spec: VectorSpec;
  /** The way, as lines for the board. Empty when a size or an angle is missing. */
  lines: string[];
}

const r = String.raw;
const NEAR = 20;

export function resultant(arrows: readonly Arrow[]): Sum {
  const tail = arrows[0].tail;
  const known = arrows.map(({ spec, tail, tip }) => {
    const read = spec && readSpec(spec, tail, tip);
    return read?.size && read.angle !== null ? { ...read, size: read.size, angle: read.angle, from: spec!.from } : null;
  });
  const bare: VectorSpec = { name: "R", size: "", angle: "θ", from: "x", tilt: "" };
  if (known.some((k) => !k)) {
    const [dx, dy] = [arrows.reduce((s, a) => s + a.tip.x - a.tail.x, 0), arrows.reduce((s, a) => s + a.tip.y - a.tail.y, 0)];
    if (Math.hypot(dx, dy) < 8) throw new Error("החצים מתאזנים, והשקול הוא אפס.");
    return { tail, tip: { x: tail.x + dx, y: tail.y + dy }, spec: bare, lines: [] };
  }
  const all = known.map((k) => k!);
  const [{ size: { unit } }] = all;
  /** Sizes that were rounded leave a little of what should be zero. */
  const most = all.reduce((s, k) => s + k.size.value, 0);
  const tidy = (x: number) => (Math.abs(x) < most * 1e-4 ? 0 : x);
  if (all.some((k) => k.size.unit !== unit)) throw new Error("לחצים יש יחידות שונות. צריך לכתוב את כולם באותה יחידה.");
  // the axes that all of them were resolved on, and otherwise the normal ones
  const tilt = all.every((k) => k.tilt === all[0].tilt) ? all[0].tilt : 0;
  const terms = all.map((k, i) => {
    const own = k.tilt === tilt;
    const { x, y, angle } = against(arrows[i].tail, arrows[i].tip, tilt, own ? k.from : "x");
    const a = own ? k.angle : angle;
    const [cos, sin] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
    const write = (fn: "cos" | "sin", value: number) => (Math.abs(value) < 1e-9 ? "" : Math.abs(value - 1) < 1e-9 ? short(k.size.value) : `${short(k.size.value)}\\${fn} ${short(a)}^{\\circ}`);
    const [c, s] = [{ tex: write("cos", cos), value: k.size.value * cos }, { tex: write("sin", sin), value: k.size.value * sin }];
    const [onX, onY] = !own || k.from === "x" ? [c, s] : [s, c];
    return { x: { sign: x, ...onX }, y: { sign: y, ...onY } };
  });
  const total = (axis: "x" | "y") => {
    const list = terms.map((t) => t[axis]).filter((t) => t.tex);
    const value = tidy(list.reduce((s, t) => s + t.sign * t.value, 0));
    const way = list.map((t, i) => `${t.sign < 0 ? "-" : i ? "+" : ""}${t.tex}`).join("");
    return { value, line: `R_${axis}=${way && way !== short(value) ? `${way}=` : ""}${short(value)}` };
  };
  const [x, y] = [total("x"), total("y")];
  const units = unit && r`\,\text{${unit}}`;
  const length = Math.hypot(x.value, y.value);
  if (!length) throw new Error("החצים מתאזנים, והשקול הוא אפס.");
  const at = (Math.atan2(Math.abs(y.value), Math.abs(x.value)) * 180) / Math.PI;
  const inBrackets = (v: number) => (v < 0 ? r`\left(${short(v)}\right)` : short(v));
  const lines = [
    x.line + units,
    y.line + units,
    r`R=\sqrt{R_x^2+R_y^2}=\sqrt{${inBrackets(x.value)}^2+${inBrackets(y.value)}^2}=${short(length)}${units}`,
    ...(x.value && y.value ? [r`\tan\theta=\left|\frac{R_y}{R_x}\right|=${short(Math.abs(y.value / x.value))}\ \Rightarrow\ \theta=${short(at)}^{\circ}`] : []),
  ];
  const scale = arrows.reduce((s, a) => s + Math.hypot(a.tip.x - a.tail.x, a.tip.y - a.tail.y), 0) / most;
  const turn = (tilt * Math.PI) / 180;
  const end = (dx: number, dy: number): Point => ({ x: tail.x + scale * (dx * Math.cos(turn) - dy * Math.sin(turn)), y: tail.y - scale * (dx * Math.sin(turn) + dy * Math.cos(turn)) });
  const together = arrows.every((a) => Math.hypot(a.tail.x - tail.x, a.tail.y - tail.y) < NEAR);
  return {
    tail, tip: end(x.value, y.value), lines,
    spec: { ...bare, size: `${short(length)} ${unit}`.trim(), angle: short(at), tilt: tilt ? String(tilt) : "" },
    ...(together ? { tips: terms.map((t) => end(t.x.sign * t.x.value, t.y.sign * t.y.value)) } : {}),
  };
}
/** The next free name: F, or F_2 when there is an F already. */
export function nextName(used: readonly string[]): string {
  if (!used.length) return "F";
  for (let i = 1; ; i++) if (!used.some((n) => shown(n) === shown(`F_${i}`))) return `F_${i}`;
}
