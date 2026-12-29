import { tidy } from "../../linalg/answers";
import { div, Q, sub, type Rat } from "../../linalg/field";
import { readVectors } from "../../linalg/input";
import { dot } from "../../linalg/matrix";
import { minus, norm, plus, times, type V3 } from "../../spatial/common";
import { pickExample, type Example } from "../examples";
import { cached } from "../surfaces";
import { circle, dot as point, formula, INK, line, ltr, text } from "../svg";
import type { Fact, Sim } from "../types";
import { fill, head, looks, nameAt, rightMark, turned, viewOf } from "./view";

/** Gram–Schmidt in space: from every vector we take away its projection on the ones before it, and what is left is at a right angle to them. */
type State = { vs: string; t: number; az: number; el: number };

const LOW = ["₁", "₂", "₃"];
const COLORS = [INK.blue, INK.green, INK.purple];
const O: V3 = [0, 0, 0];

const EXAMPLES: Example<State>[] = [
  { title: "(1,1,0), (1,0,1), (0,1,1)", state: { vs: "1,1,0; 1,0,1; 0,1,1" } },
  { title: "(2,0,0), (1,2,0), (1,1,2)", state: { vs: "2,0,0; 1,2,0; 1,1,2" } },
  { title: "(1,1,1), (1,1,0), (1,0,0)", state: { vs: "1,1,1; 1,1,0; 1,0,0" } },
  { title: "כבר מאונכים", state: { vs: "1,1,0; 1,-1,0; 0,0,2" } },
  { title: "תלויים: השלישי במישור של הקודמים", against: true, state: { vs: "1,1,0; 0,1,1; 1,2,1" } },
  { title: "תלויים: השני על הישר של הראשון", against: true, state: { vs: "1,2,1; 2,4,2; 0,1,2" } },
];

export interface Stage {
  v: V3;
  /** What is taken away: how much of each vector before it. */
  parts: { k: Rat; w: number }[];
  foot: V3;
  left: V3;
  /** The number of the vector that came out, or null when nothing was left. */
  n: number | null;
}
interface Work { stages: Stage[]; ws: Rat[][]; plane: boolean }
const real = (v: readonly Rat[]) => [0, 1, 2].map((i) => (v[i] ? Number(v[i].n) / Number(v[i].d) : 0)) as unknown as V3;

const works = cached<Work>();
/** The process itself, with exact fractions. Vectors of the plane lie on the floor. */
export const process = (typed: string): Work => works(typed, () => {
  const { s, sets, dim } = readVectors("R", "tuple", [typed.replace(/;/g, "\n")], ["כותבים שלושה וקטורים, עם ; ביניהם"]);
  const vs = sets[0] as Rat[][];
  if (s.letter) throw new Error("כאן אפשר להכניס רק מספרים, בלי פרמטר");
  if (dim < 2 || dim > 3) throw new Error("בציור יש מקום לוקטורים עם 2 או 3 רכיבים");
  if (vs.length > 3) throw new Error("בציור יש מקום לשלושה וקטורים");
  if (vs.flat().every(Q.isZero)) throw new Error("כל הווקטורים הם וקטור האפס");
  const ws: Rat[][] = [];
  const stages = vs.map((v): Stage => {
    const parts = ws.map((w, i) => ({ k: div(Q, dot(Q, v, w), dot(Q, w, w)), w: i }));
    const left = v.map((x, r) => parts.reduce((sum, p) => sub(Q, sum, Q.mul(p.k, ws[p.w][r])), x));
    const n = left.every(Q.isZero) ? null : ws.push(left) - 1;
    return { v: real(v), parts, foot: minus(real(v), real(left)), left: real(left), n };
  });
  return { stages, ws, plane: dim === 2 };
});

const plain = (x: Rat) => (x.d === 1n ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
const row = (v: readonly Rat[]) => ltr(`(${v.map(plain).join(", ")})`);
/** (1, −1, 2)/√6 */
function unit(w: readonly Rat[]): string {
  const v = tidy(Q, [...w]) as Rat[];
  const square = Number(dot(Q, v, v).n);
  const whole = Math.sqrt(square) % 1 === 0;
  return square === 1 ? row(v) : ltr(`${row(v)} / ${whole ? Math.sqrt(square) : `√${square}`}`);
}
/** How far the stage that is shown went. It rests for a moment at its end. */
const progress = (t: number): [stage: number, part: number] => { const stage = Math.ceil(t - 1e-9); return [stage, stage ? Math.min(1, 1.35 * (t - stage + 1)) : 0]; };

/** Lines of vectors as the state of the simulation. */
export const asState = (lines: string) => lines.split("\n").map((l) => l.trim()).filter(Boolean).join("; ");
export const canDraw = (lines: string) => { try { return Boolean(process(asState(lines))); } catch { return false; } };

export const gram: Sim<State> = {
  id: "gram",
  title: "גרם–שמידט במרחב",
  about: "מכל וקטור מורידים את ההיטל שלו על הקודמים, ומה שנשאר מאונך להם. בסוף מנרמלים",
  play: "עובר על כל השלבים, מהווקטורים הנתונים ועד הבסיס האורתונורמלי",
  initial: { vs: EXAMPLES[0].state.vs!, t: 2, az: -15, el: 22 },
  draw(s) {
    const { stages, ws, plane } = process(s.vs);
    const [now, part] = progress(Math.min(s.t, stages.length + 1));
    const last = now > stages.length;
    const all = [...stages.flatMap((x) => [x.v, x.left, x.foot]), O];
    const size = Math.max(...all.flat().map(Math.abs), 1);
    const v = viewOf(s, [...all, [size / 2, 0, 0], [0, size / 2, 0], [0, 0, size / 2]], 160, [330, 204]);
    const arrow = (to: V3, color: string, width = 4, dashed = false, from = O) => (norm(minus(to, from)) < 1e-9 ? "" : line(v.to(from), v.to(to), { color, width, dashed }) + head(v, from, to, color, width > 3 ? 13 : 10));
    const axis = ([[size, 0, 0], [0, size, 0], [0, 0, size]] as V3[]).slice(0, plane ? 2 : 3).map((p, i) => line(v.to(O), v.to(p), { color: "#ced4da", width: 1.5 }) + nameAt(v, p, "xyz"[i], O, INK.soft, 12)).join("");
    const on = !last && now ? stages[now - 1] : null;
    /** The vectors that already came out. */
    const before = ws.slice(0, last ? 3 : now ? stages.slice(0, now - 1).filter((x) => x.n !== null).length : 0).map(real);
    const out: string[] = [];

    // the line or the plane of the vectors before this one, with room for the projection
    const ends = before.map((w, i) => { const k = on?.parts[i] ? Number(on.parts[i].k.n) / Number(on.parts[i].k.d) : 0; return [times(Math.min(0, k) - 0.3, w), times(Math.max(1, k) + 0.3, w)]; });
    if (on && before.length === 2) out.push(fill(v, [plus(ends[0][0], ends[1][0]), plus(ends[0][1], ends[1][0]), plus(ends[0][1], ends[1][1]), plus(ends[0][0], ends[1][1])], INK.soft, 0.15));
    if (on && before.length === 1) out.push(line(v.to(ends[0][0]), v.to(ends[0][1]), { color: INK.soft, width: 1.2, dashed: true }));
    // the vectors that wait, and the ones that were changed
    stages.forEach((x, i) => {
      if (last || norm(x.v) < 1e-9 || (x.n !== null && i < now - 1 && norm(x.foot) < 1e-9) || (i === now - 1 && (!x.parts.length || norm(x.foot) < 1e-9) && x.n !== null)) return;
      const waits = i >= now;
      out.push(arrow(x.v, waits ? COLORS[i] : i === now - 1 ? INK.line : "#adb5bd", waits ? 4 : 2.5, !waits && i < now - 1), nameAt(v, x.v, `v${LOW[i]}`, O, waits ? COLORS[i] : INK.soft));
    });
    if (last) out.push(circle(v.to(O), v.k, { color: INK.soft, width: 1.3, dashed: true }));
    before.forEach((w, k) => {
      const to = last ? times(1 + part * (1 / norm(w) - 1), w) : w;
      out.push(arrow(to, INK.red, 4), nameAt(v, to, `${last && part === 1 ? "e" : "w"}${LOW[k]}`, O, INK.red));
    });
    if (on) {
      const { foot, left, parts, n } = on;
      if (norm(foot) > 1e-9) {
        // the projection is the sum of its parts, one along each vector before it
        const live = parts.filter((p) => p.k.n);
        if (live.length > 1) live.forEach((p) => { const q = times(Number(p.k.n) / Number(p.k.d), before[p.w]); out.push(line(v.to(q), v.to(foot), { color: INK.orange, width: 1.4, dashed: true }), arrow(q, INK.orange, 2.4)); });
        out.push(arrow(foot, INK.orange, 3.6), text(v.to(foot)[0], v.to(foot)[1] + 20, "ההיטל", { color: INK.orange, size: 16 }));
        if (n !== null) out.push(line(v.to(on.v), v.to(foot), { color: INK.line, width: 1.6, dashed: true }), rightMark(v, foot, O, on.v, INK.line));
      }
      const tip = minus(on.v, times(part, foot));
      if (n !== null) out.push(arrow(tip, INK.red, 4.5), part < 1 && norm(foot) > 1e-9 ? "" : nameAt(v, left, norm(foot) < 1e-9 ? `w${LOW[n]} = v${LOW[now - 1]}` : `w${LOW[n]}`, O, INK.red, norm(foot) < 1e-9 ? 26 : 16));
      else if (norm(tip) > 1e-9) out.push(arrow(tip, INK.red, 4.5));
      if (n !== null && part === 1) out.push(...before.map((w) => rightMark(v, O, left, w, INK.red)));
    }
    if (last && part === 1) out.push(...ws.flatMap((_, i) => ws.slice(i + 1).map((b) => { const [p, q] = [real(ws[i]), real(b)]; return rightMark(v, O, times(1 / norm(p), p), times(1 / norm(q), q), INK.red); })));
    out.push(point(v.to(O), INK.line, 4));

    const name = (n: number | null) => (n === null ? "" : `w_${n + 1}`);
    const latex = last ? "e_k=\\frac{w_k}{\\left\\|w_k\\right\\|}" : !on ? stages.map((_, i) => `v_${i + 1}`).join(",\\ ")
      : `${on.n === null ? "" : `${name(on.n)}=`}v_${now}${on.parts.map((p) => `-\\frac{\\langle v_${now},w_${p.w + 1}\\rangle}{\\langle w_${p.w + 1},w_${p.w + 1}\\rangle}w_${p.w + 1}`).join("")}${on.n === null ? "=0" : ""}`;
    const sum = (x: Stage, i: number) => `v${LOW[i]}${x.parts.filter((p) => p.k.n).map((p) => ` ${p.k.n < 0n ? "+" : "−"} ${`${plain({ n: p.k.n < 0n ? -p.k.n : p.k.n, d: p.k.d })}·`.replace(/^1·/, "")}w${LOW[p.w]}`).join("")}`;
    const facts: Fact[] = [
      ...stages.slice(0, now).map((x, i) => {
        const nice = x.n === null ? [] : (tidy(Q, ws[x.n]) as Rat[]);
        return { id: `w${i}`, label: x.n === null ? `מה שנשאר מ-v${LOW[i]}` : `w${LOW[x.n]}`, value: x.n === null ? ltr(`${sum(x, i)} = 0`) : ltr(`${sum(x, i)} = ${row(ws[x.n])}`) + (ws[x.n].some((c, r) => c.n !== nice[r].n || c.d !== nice[r].d) ? `, באותו כיוון כמו ${row(nice)}` : "") };
      }),
      ...(last ? [{ id: "e", label: "הבסיס האורתונורמלי", value: ltr(ws.map((w, i) => `e${LOW[i]} = ${unit(w)}`).join(",  ")) }] : []),
    ];
    const stuck = stages.findIndex((x, i) => x.n === null && i < now);
    const where = (x: Stage) => (norm(x.v) < 1e-9 ? "הוא וקטור האפס" : x.parts.length === 1 ? "הוא על הישר של הקודם, ולכן הוא שווה להיטל שלו" : x.parts.length === 2 ? "הוא במישור של הקודמים, ולכן הוא שווה להיטל שלו" : "הוא צירוף של הקודמים, ולכן הוא שווה להיטל שלו");
    return {
      svg: [axis, ...out, formula(12, 10, latex, INK.line, 17)].join(""),
      handles: [],
      facts,
      note: stuck >= 0 ? `אחרי החיסור נשאר מ-v${LOW[stuck]} וקטור האפס: ${where(stages[stuck])}. הווקטורים תלויים, מדלגים עליו, והממד של הפרישה הוא ${ws.length}.` : undefined,
      ...(now === 0 ? { hint: "אלה הווקטורים הנתונים. בוחרים שלב, או לוחצים על הפעל. את הציור מסובבים בעכבר." } : {}),
    };
  },
  controls(s) {
    const many = (() => { try { return process(s.vs).stages.length; } catch { return 3; } })();
    return [
      pickExample({ ...s }, EXAMPLES, ["vs"], "וקטורים שלי"),
      { kind: "text", label: "הווקטורים, עם ; ביניהם", value: s.vs, wide: true, set: (vs) => ({ ...s, vs }) },
      { kind: "tools", label: "שלב", value: String(Math.min(progress(s.t)[0], many + 1)), options: [["0", "הנתונים"], ...Array.from({ length: many }, (_, i) => [String(i + 1), `v${LOW[i]}`] as const), [String(many + 1), "נרמול"]], set: (t) => ({ ...s, t: Number(t) }) },
      looks(s, { az: -15, el: 22 }),
    ];
  },
  drag: (s) => s,
  turn: turned,
  start: (s) => (s.t >= process(s.vs).stages.length + 1 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const end = process(s.vs).stages.length + 1;
    const t = s.t + dt / 2.4;
    return t >= end ? { state: { ...s, t: end }, done: true } : { state: { ...s, t }, done: false };
  },
};
