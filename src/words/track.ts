import { arrow, mid, seg, type P } from "../draw/figures";
import { COLORS, dot, line, rect, text, type Skeleton } from "../probability/shapes";
import type { Problem } from "./model";

/**
 * The drawing of the problem. It shows what is given and isn't drawn to scale, so that it doesn't give the answer away.
 * Labels are the cells as they were typed.
 */
const COLOR = [COLORS.sets[0], COLORS.sets[1], COLORS.sets[2], "#9c36b5"];
const pretty = (s: string) => s.trim().replace(/\^2/g, "²").replace(/\^3/g, "³").replace(/\*/g, "·").replace(/-/g, "−");

export function drawProblem(p: Problem): Skeleton[] {
  const rows = p.rows.map((r, i) => ({ name: r.name.trim() || `שורה ${i + 1}`, rate: pretty(r.rate), time: pretty(r.time), amount: pretty(r.amount), color: COLOR[i] }));
  const facts = (r: (typeof rows)[number]) => [r.rate && `v = ${r.rate}`, r.time && `t = ${r.time}`, r.amount && `s = ${r.amount}`].filter(Boolean).join("   ");
  const out: Skeleton[] = [];
  const label = (at: P, r: (typeof rows)[number], above = true) => {
    out.push(text(at[0], at[1] + (above ? -38 : 20), r.name, { size: 18, color: r.color }));
    out.push(text(at[0], at[1] + (above ? -16 : 42), facts(r), { size: 16, color: r.color }));
  };
  const W = 640;
  if (p.drawing === "job") {
    // one bar for the whole job, a part for each row
    const part = W / rows.length;
    out.push(rect(0, 60, W, 56, { stroke: COLORS.ink, strokeWidth: 2 }));
    rows.forEach((r, i) => {
      const x = i * part;
      if (i) out.push(line(x, 60, x, 116, { dashed: true }));
      const drains = /^[−-]/.test(r.rate);
      out.push(text(x + part / 2, 88, drains ? "מרוקן" : "חלק מהעבודה", { size: 16, color: r.color }));
      out.push(text(x + part / 2, 20, r.name, { size: 18, color: r.color }));
      out.push(text(x + part / 2, 42, [r.rate && `N = ${r.rate}`, r.time && `t = ${r.time}`, r.amount && `A = ${r.amount}`].filter(Boolean).join("   "), { size: 16, color: r.color }));
    });
    return out;
  }
  if (p.drawing === "corner") {
    const O: P = [0, 260];
    const ends: P[] = [[0, 20], [320, 260], [0, 480], [-320, 260]];
    rows.forEach((r, i) => {
      const end = ends[i];
      out.push(arrow(O, end, { color: r.color, width: 3 }));
      const m = mid(O, end);
      if (i % 2) label([m[0], m[1]], r, false);
      else {
        out.push(text(m[0] - 14, m[1] - 12, r.name, { size: 18, color: r.color, anchor: "right" }));
        out.push(text(m[0] - 14, m[1] + 12, facts(r), { size: 16, color: r.color, anchor: "right" }));
      }
    });
    if (rows.length > 1) {
      out.push(seg(ends[0], ends[1], { dashed: true }));
      out.push(line(14, 260, 14, 246, { width: 1 }), line(0, 246, 14, 246, { width: 1 }));
    }
    out.push(dot(O[0], O[1], 5));
    return out;
  }
  if (p.drawing === "toward") {
    const y = 90;
    const meet = W * 0.55;
    out.push(line(0, y, W, y, { color: COLORS.grid }));
    out.push(arrow([0, y], [meet - 6, y], { color: rows[0].color, width: 3 }));
    label([meet / 2, y], rows[0]);
    if (rows[1]) {
      out.push(arrow([W, y], [meet + 6, y], { color: rows[1].color, width: 3 }));
      label([(meet + W) / 2, y], rows[1]);
    }
    out.push(dot(0, y, 5), dot(W, y, 5), dot(meet, y, 5));
    out.push(text(meet, y + 22, "פגישה", { size: 16, color: COLORS.muted }));
    rows.slice(2).forEach((r, i) => {
      const at = y + 100 + i * 70;
      out.push(arrow([0, at], [W, at], { color: r.color, width: 3 }));
      label([W / 2, at], r);
    });
    return out;
  }
  if (p.drawing === "chain") {
    const y = 90;
    const part = W / rows.length;
    rows.forEach((r, i) => {
      out.push(arrow([i * part, y], [(i + 1) * part - 6, y], { color: r.color, width: 3 }));
      label([(i + 0.5) * part, y], r);
      out.push(dot(i * part, y, 5));
    });
    out.push(dot(W, y, 5));
    return out;
  }
  // the same direction, or there and back: one line under another
  rows.forEach((r, i) => {
    const y = 60 + i * 76;
    const back = p.drawing === "back" && i % 2 === 1;
    out.push(arrow([back ? W : 0, y], [back ? 6 : W - 6, y], { color: r.color, width: 3 }));
    label([W / 2, y], r);
  });
  const bottom = 60 + (rows.length - 1) * 76;
  out.push(line(0, 40, 0, bottom + 20, { width: 1, dashed: true }), line(W, 40, W, bottom + 20, { width: 1, dashed: true }));
  return out;
}
