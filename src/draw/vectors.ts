import type { Answer } from "./answers";
import { nice } from "./nice";

export type V3 = readonly [number, number, number];

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const norm = (a: V3) => Math.sqrt(dot(a, a));
const isZero = (a: V3) => norm(a) < 1e-9;
const near0 = (v: number) => Math.abs(v) < 1e-9;
const degrees = (x: number) => (Math.acos(Math.min(1, Math.max(-1, x))) * 180) / Math.PI;

const N = (v: number) => nice(v).latex;
const sign = (v: number) => (nice(v).exact ? "=" : "\\approx");
export const vec = (a: V3) => `\\left(${a.map(N).join(", ")}\\right)`;
const angleLatex = (d: number) => `${Number(d.toFixed(2))}^{\\circ}`;
const angleSign = (d: number) => (Math.abs(d - Number(d.toFixed(2))) < 1e-9 ? "=" : "\\approx");

/** Divides an integer vector by its common divisor, first non-zero entry positive. */
export function simplest(a: V3): V3 {
  if (!a.every((x) => Math.abs(x - Math.round(x)) < 1e-9)) return a;
  const g = a.map(Math.round).reduce((x, y) => { let [p, q] = [Math.abs(x), Math.abs(y)]; while (q) [p, q] = [q, p % q]; return p; }, 0) || 1;
  const s = (a.find((x) => !near0(x)) ?? 1) < 0 ? -1 : 1;
  return a.map((x) => (s * Math.round(x)) / g + 0) as unknown as V3;
}

/** ax + by + cz + d = 0 */
export function planeLatex(n: V3, d: number): string {
  const parts = ([[n[0], "x"], [n[1], "y"], [n[2], "z"], [d, ""]] as const).filter(([k]) => !near0(k));
  return `${parts.map(([k, v], i) => {
    const size = N(Math.abs(k));
    const body = v && size === "1" ? v : `${size}${v}`;
    return `${k < 0 ? "-" : i ? "+" : ""}${body}`;
  }).join(" ")} = 0`;
}
const lineLatex = (p: V3, u: V3, t: string) => `\\underline{x} = ${vec(p)} + ${t}${vec(u)}`;

export interface Plane { n: V3; d: number }
export function planeThrough(a: V3, b: V3, c: V3): Plane {
  const n = cross(minus(b, a), minus(c, a));
  if (isZero(n)) throw new Error("שלוש הנקודות על ישר אחד, ולכן הן לא קובעות מישור");
  const s = simplest(n);
  return { n: s, d: -dot(s, a) + 0 };
}
export const pointPlane = (p: V3, { n, d }: Plane) => Math.abs(dot(n, p) + d) / norm(n);

export function twoVectors(u: V3, v: V3): Answer[] {
  const out: Answer[] = [
    { id: "len", title: "אורכים", question: "חשב את אורכי הווקטורים.", answer: `$|\\underline{u}| ${sign(norm(u))} ${N(norm(u))}$, $|\\underline{v}| ${sign(norm(v))} ${N(norm(v))}$` },
    { id: "sum", title: "סכום והפרש", question: "חשב את הסכום ואת ההפרש.", answer: `$\\underline{u}+\\underline{v} = ${vec([u[0] + v[0], u[1] + v[1], u[2] + v[2]])}$\n$\\underline{u}-\\underline{v} = ${vec(minus(u, v))}$` },
    { id: "dot", title: "מכפלה סקלרית", question: "חשב את המכפלה הסקלרית.", answer: `$\\underline{u}\\cdot\\underline{v} = ${N(dot(u, v))}$${near0(dot(u, v)) && !isZero(u) && !isZero(v) ? ", ולכן הווקטורים מאונכים" : ""}` },
  ];
  if (!isZero(u) && !isZero(v)) {
    const a = degrees(dot(u, v) / (norm(u) * norm(v)));
    out.push({ id: "angle", title: "הזווית בין הווקטורים", question: "מצא את הזווית בין הווקטורים.", answer: `$\\cos\\alpha = \\frac{\\underline{u}\\cdot\\underline{v}}{|\\underline{u}|\\,|\\underline{v}|} ${sign(Math.cos((a * Math.PI) / 180))} ${N(dot(u, v) / (norm(u) * norm(v)))}$, ולכן $\\alpha ${angleSign(a)} ${angleLatex(a)}$` });
  }
  const c = cross(u, v);
  out.push({ id: "cross", title: "מכפלה וקטורית", question: "מצא וקטור המאונך לשני הווקטורים.", answer: `$\\underline{u}\\times\\underline{v} = ${vec(c)}$${isZero(c) ? ", ולכן הווקטורים מקבילים" : `\nשטח המקבילית: $${N(norm(c))}$, שטח המשולש: $${N(norm(c) / 2)}$`}`, verified: near0(dot(c, u) / (1 + norm(c))) && near0(dot(c, v) / (1 + norm(c))) });
  return out;
}

export function planeAnswers(a: V3, b: V3, c: V3, p: V3 | null): Answer[] {
  const plane = planeThrough(a, b, c);
  const area = norm(cross(minus(b, a), minus(c, a))) / 2;
  const onPlane = [a, b, c].every((q) => near0((dot(plane.n, q) + plane.d) / norm(plane.n)));
  const out: Answer[] = [
    { id: "param", title: "הצגה פרמטרית", question: "מצא הצגה פרמטרית של המישור.", answer: `$\\underline{x} = ${vec(a)} + t${vec(minus(b, a))} + s${vec(minus(c, a))}$` },
    { id: "plane", title: "משוואת המישור", question: "מצא את משוואת המישור דרך שלוש הנקודות.", answer: `$${planeLatex(plane.n, plane.d)}$\nהנורמל: $${vec(plane.n)}$`, verified: onPlane },
    { id: "area", title: "שטח המשולש", question: "חשב את שטח המשולש ABC.", answer: `$S_{\\triangle ABC} ${sign(area)} ${N(area)}$` },
  ];
  if (p) {
    const dist = pointPlane(p, plane);
    const k = (dot(plane.n, p) + plane.d) / dot(plane.n, plane.n);
    const foot: V3 = [p[0] - k * plane.n[0], p[1] - k * plane.n[1], p[2] - k * plane.n[2]];
    out.push(
      { id: "dist", title: "מרחק הנקודה P מהמישור", question: "מצא את המרחק של P מהמישור.", answer: near0(dist) ? "הנקודה P נמצאת במישור, ולכן המרחק הוא $0$" : `$d ${sign(dist)} ${N(dist)}$` },
      { id: "foot", title: "היטל הנקודה P על המישור", question: "מצא את היטל הנקודה P על המישור.", answer: `$${vec(foot)}$`, verified: near0((dot(plane.n, foot) + plane.d) / (1 + norm(foot))) },
      { id: "volume", title: "נפח הפירמידה PABC", question: "חשב את נפח הפירמידה PABC.", answer: `$V = \\frac{1}{3} S h ${sign((area * dist) / 3)} ${N((area * dist) / 3)}$` },
    );
  }
  return out;
}

export function lineAndPlane(p: V3, u: V3, plane: Plane): Answer[] {
  if (isZero(u)) throw new Error("וקטור הכיוון של הישר לא יכול להיות אפס");
  if (isZero(plane.n)) throw new Error("הנורמל של המישור לא יכול להיות אפס");
  const s = dot(u, plane.n);
  const angle = 90 - degrees(Math.abs(s) / (norm(u) * norm(plane.n)));
  const inside = near0((dot(plane.n, p) + plane.d) / norm(plane.n));
  const out: Answer[] = [];
  if (near0(s)) out.push({ id: "position", title: "מצב הדדי", question: "קבע את המצב ההדדי בין הישר למישור.", answer: inside ? "הישר מוכל במישור" : `הישר מקביל למישור, והמרחק ביניהם $${N(pointPlane(p, plane))}$` });
  else {
    const t = -(dot(plane.n, p) + plane.d) / s;
    const x: V3 = [p[0] + t * u[0], p[1] + t * u[1], p[2] + t * u[2]];
    out.push({ id: "position", title: "נקודת החיתוך", question: "מצא את נקודת החיתוך של הישר עם המישור.", answer: `$t = ${N(t)}$, והנקודה היא $${vec(x)}$`, verified: near0((dot(plane.n, x) + plane.d) / (1 + norm(x))) });
  }
  out.push({ id: "angle", title: "הזווית בין הישר למישור", question: "מצא את הזווית בין הישר למישור.", answer: `$\\sin\\alpha = \\frac{|\\underline{u}\\cdot\\underline{n}|}{|\\underline{u}|\\,|\\underline{n}|}$, ולכן $\\alpha ${angleSign(angle)} ${angleLatex(angle)}$` });
  return out;
}

export function twoLines(p: V3, u: V3, q: V3, v: V3): Answer[] {
  if (isZero(u) || isZero(v)) throw new Error("וקטור הכיוון של ישר לא יכול להיות אפס");
  const n = cross(u, v);
  const w = minus(q, p);
  const angle = degrees(Math.abs(dot(u, v)) / (norm(u) * norm(v)));
  const out: Answer[] = [{ id: "lines", title: "הישרים", answer: `$\\ell_1:\\ ${lineLatex(p, u, "t")}$\n$\\ell_2:\\ ${lineLatex(q, v, "s")}$` }];
  let position: string;
  let distance: number;
  if (isZero(n)) {
    distance = norm(cross(w, u)) / norm(u);
    position = near0(distance) ? "הישרים מתלכדים" : "הישרים מקבילים";
  } else {
    distance = Math.abs(dot(w, n)) / norm(n);
    if (near0(distance)) {
      const t = dot(cross(w, v), n) / dot(n, n);
      position = `הישרים נחתכים בנקודה $${vec([p[0] + t * u[0], p[1] + t * u[1], p[2] + t * u[2]])}$`;
    } else position = "הישרים מצטלבים";
  }
  out.push(
    { id: "position", title: "מצב הדדי", question: "קבע את המצב ההדדי בין הישרים.", answer: position },
    { id: "angle", title: "הזווית בין הישרים", question: "מצא את הזווית בין הישרים.", answer: `$\\alpha ${angleSign(angle)} ${angleLatex(angle)}$` },
    { id: "distance", title: "המרחק בין הישרים", question: "מצא את המרחק בין הישרים.", answer: `$d ${sign(distance)} ${N(distance)}$` },
  );
  return out;
}
