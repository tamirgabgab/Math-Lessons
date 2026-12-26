import { arrow, mid, seg, type P } from "../draw/figures";
import { COLORS, dot, line, rect, text, type Skeleton } from "../probability/shapes";
import { LETTERS, type Problem } from "./model";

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
  const own = LETTERS[p.subject];
  if (p.drawing === "percent" || p.drawing === "trade") {
    // one line for each row: two boxes and what is done between them
    rows.forEach((r, i) => {
      const y = i * 92;
      const box = (x: number, wide: number, letter: string, value: string) => out.push(rect(x, y, wide, 48, { stroke: r.color, strokeWidth: 2 }), text(x + wide / 2, y + 24, value ? `${letter} = ${value}` : letter, { size: 17, color: r.color }));
      out.push(text(W / 2, y - 16, r.name, { size: 18, color: r.color }));
      if (p.drawing === "percent") {
        box(0, 200, own.rate, r.rate);
        out.push(arrow([208, y + 24], [432, y + 24], { color: r.color, width: 2 }), text(320, y + 8, `× ${r.time || own.time}`, { size: 17, color: r.color }));
        box(440, 200, own.amount, r.amount);
      } else {
        box(0, 180, own.rate, r.rate);
        out.push(text(205, y + 24, "×", { size: 22, color: r.color }), text(435, y + 24, "=", { size: 22, color: r.color }));
        box(230, 180, own.time, r.time);
        box(460, 180, own.amount, r.amount);
      }
    });
    return out;
  }
  if (p.drawing === "jars") {
    const step = 200;
    rows.forEach((r, i) => {
      const x = i * step;
      const last = i === rows.length - 1 && rows.length > 1;
      out.push({ ...rect(x, 90, 110, 70, { stroke: "transparent", strokeWidth: 1 }), backgroundColor: "#d0ebff", fillStyle: "solid", opacity: r.rate === "0" ? 25 : 70 } as Skeleton);
      out.push(line(x, 50, x, 160, { color: r.color }), line(x + 110, 50, x + 110, 160, { color: r.color }), line(x, 160, x + 110, 160, { color: r.color }), line(x, 90, x + 110, 90, { color: r.color, width: 1 }));
      out.push(text(x + 55, 26, r.name, { size: 18, color: r.color }));
      out.push(text(x + 55, 125, r.time ? `${own.time} = ${r.time}` : own.time, { size: 17, color: COLORS.ink }));
      out.push(text(x + 55, 182, r.rate ? `${own.rate} = ${r.rate}` : own.rate, { size: 17, color: r.color }));
      if (r.amount) out.push(text(x + 55, 206, `${own.amount} = ${r.amount}`, { size: 17, color: r.color }));
      if (i) out.push(last ? arrow([x - 70, 110], [x - 22, 110], { color: COLORS.muted, width: 2 }) : text(x - 45, 110, "+", { size: 28, color: COLORS.muted }));
    });
    return out;
  }
  if (p.drawing === "rects") {
    let x = 0;
    rows.forEach((r, i) => {
      const [w, h] = [190 + (i % 2) * 40, 110 + (i % 2) * 24];
      out.push(rect(x, 40, w, h, { stroke: r.color, strokeWidth: 2 }));
      out.push(text(x + w / 2, 18, r.name, { size: 18, color: r.color }));
      out.push(text(x + w / 2, 40 + h + 18, r.rate || own.rate, { size: 17, color: r.color }));
      out.push(text(x + w + 12, 40 + h / 2, r.time || own.time, { size: 17, color: r.color, anchor: "left" }));
      if (r.amount) out.push(text(x + w / 2, 40 + h / 2, `S = ${r.amount}`, { size: 17, color: r.color }));
      x += w + 100;
    });
    return out;
  }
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
