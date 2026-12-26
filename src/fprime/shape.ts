import type { Root } from "../steps/sets";
import { sortRoots } from "../steps/sets";
import { NoWay } from "../steps/common";
import { number } from "../study/base";

/** A graph that is known only by its special points: where it cuts the axis, and where it turns. */
export interface Turn { x: Root; y: Root; kind: "max" | "min" }
export interface Shape { zeros: Root[]; turns: Turn[]; value: (x: number) => number; left: number; right: number }

/** "0, 2, 5" */
export const listOf = (text: string, name: string): Root[] => sortRoots(split(text).map((s) => number(s, name)));
/** The parts between commas that aren't inside brackets. */
export function split(text: string): string[] {
  const out: string[] = [""];
  let depth = 0;
  for (const c of text) {
    if ("([".includes(c)) depth++;
    if (")]".includes(c)) depth--;
    if ((c === "," || c === ";") && depth === 0) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim()).filter(Boolean);
}
/** "(1, 4), (3, -2)" or "1:4, 3:-2" */
export function pointsOf(text: string, name: string): { x: Root; y: Root }[] {
  const list = split(text).map((s) => {
    const parts = s.includes(":") ? s.split(":") : split(s.replace(/^\(([\s\S]*)\)$/, "$1"));
    if (parts.length !== 2) throw new NoWay(`${name}: כל נקודה כותבים בצורה (1, 4), עם פסיק בין הנקודות`);
    return { x: number(parts[0], name), y: number(parts[1], name) };
  });
  list.sort((a, b) => a.x.value - b.x.value);
  if (list.some((p, i) => i > 0 && p.x.value - list[i - 1].x.value < 1e-9)) throw new NoWay(`${name}: אותו x מופיע פעמיים`);
  return list;
}

/** A smooth curve through points: between two of them it only rises or only falls. */
export function smooth(nodes: { x: number; y: number; flat?: boolean }[]): (x: number) => number {
  const n = nodes.length;
  const h = nodes.slice(1).map((p, i) => p.x - nodes[i].x);
  const d = nodes.slice(1).map((p, i) => (p.y - nodes[i].y) / h[i]);
  const m = nodes.map((p, i) => {
    if (p.flat) return 0;
    if (i === 0) return d[0] ?? 0;
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    const [w, z] = [2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]];
    return (w + z) / (w / d[i - 1] + z / d[i]);
  });
  return (x) => {
    if (x <= nodes[0].x) return nodes[0].y + m[0] * (x - nodes[0].x);
    if (x >= nodes[n - 1].x) return nodes[n - 1].y + m[n - 1] * (x - nodes[n - 1].x);
    const i = nodes.findIndex((p, k) => k < n - 1 && x <= nodes[k + 1].x && x >= p.x);
    const t = (x - nodes[i].x) / h[i];
    const [a, b] = [nodes[i], nodes[i + 1]];
    return a.y * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h[i] * t * (1 - t) ** 2 + b.y * t * t * (3 - 2 * t) + m[i + 1] * h[i] * t * t * (t - 1);
  };
}

/** The graph through the zeros and the turning points. Without turning points one is put between every two zeros. */
export function shapeOf(zerosText: string, turnsText: string, startsPositive: boolean): Shape {
  const zeros = listOf(zerosText, "נקודות האפס");
  const given = pointsOf(turnsText, "נקודות הקיצון של הנגזרת");
  if (!zeros.length && !given.length) throw new NoWay("צריך לכתוב לפחות נקודת אפס אחת או נקודת קיצון אחת של הנגזרת");
  const nodes: { x: number; y: number; flat?: boolean }[] = zeros.map((z) => ({ x: z.value, y: 0 }));
  let turns: Turn[] = [];
  if (given.length) {
    for (const p of given) {
      const same = nodes.find((n) => Math.abs(n.x - p.x.value) < 1e-9);
      if (same && Math.abs(p.y.value) > 1e-9) throw new NoWay("אותה נקודה לא יכולה להיות גם נקודת אפס וגם נקודת קיצון עם y שונה מ-0");
      if (same) same.flat = true;
      else nodes.push({ x: p.x.value, y: p.y.value, flat: true });
      if (!same && Math.abs(p.y.value) < 1e-9) zeros.push(p.x);
    }
    nodes.sort((a, b) => a.x - b.x);
    // between two turning points the graph goes one way, so a change of sign has exactly one zero
    for (let i = 1; i < given.length; i++) {
      const [a, b] = [given[i - 1], given[i]];
      const between = zeros.filter((z) => z.value > a.x.value + 1e-9 && z.value < b.x.value - 1e-9).length;
      if (between !== (a.y.value * b.y.value < -1e-12 ? 1 : 0)) throw new NoWay(between ? "בין שתי נקודות קיצון סמוכות הגרף רק עולה או רק יורד, ולכן יש ביניהן נקודת אפס רק כשהסימנים שלהן שונים, ואחת בלבד" : "בין שתי נקודות קיצון שהסימנים שלהן שונים חייבת להיות נקודת אפס. היא חסרה");
      if (Math.abs(a.y.value - b.y.value) < 1e-9) throw new NoWay("לשתי נקודות קיצון סמוכות לא יכול להיות אותו y");
    }
    const [first, last] = [given[0], given[given.length - 1]];
    if (zeros.filter((z) => z.value < first.x.value - 1e-9).length > 1 || zeros.filter((z) => z.value > last.x.value + 1e-9).length > 1) throw new NoWay("בין שתי נקודות אפס סמוכות חייבת להיות נקודת קיצון. היא חסרה");
    turns = given.map((p, i): Turn => {
      const [l, r] = [nodes.filter((n) => n.x < p.x.value - 1e-9).pop(), nodes.find((n) => n.x > p.x.value + 1e-9)];
      const near = [l, r].filter((n): n is { x: number; y: number } => !!n).map((n) => Math.sign(p.y.value - n.y));
      if (near.length === 2 && near[0] !== near[1]) throw new NoWay(`הנקודה שבה x = ${Number(p.x.value.toFixed(3))} לא יכולה להיות נקודת קיצון: מצד אחד הגרף גבוה ממנה ומהצד השני נמוך`);
      // alone, it's above the axis as a maximum and below it as a minimum
      const up = near.length ? near[0] > 0 : i === 0 && p.y.value > 0;
      return { ...p, kind: up ? "max" : "min" };
    });
  } else {
    const wide = zeros.length > 1 ? zeros[zeros.length - 1].value - zeros[0].value : 4;
    let sign = startsPositive ? 1 : -1;
    zeros.forEach((z, i) => {
      sign = -sign;
      const next = zeros[i + 1];
      if (next) nodes.push({ x: (z.value + next.value) / 2, y: sign * (1 + (next.value - z.value) / wide), flat: true });
    });
    nodes.sort((a, b) => a.x - b.x);
    if (zeros.length === 1) nodes.push({ x: zeros[0].value + 1, y: startsPositive ? -1 : 1 });
  }
  // after the last point the graph goes on the same way; when that would bring it to the axis, it only comes near
  const span = Math.max(nodes[nodes.length - 1].x - nodes[0].x, 2);
  const [left, right] = [nodes[0].x - span * 0.3, nodes[nodes.length - 1].x + span * 0.3];
  const tall = Math.max(...nodes.map((n) => Math.abs(n.y)), 0.5);
  const outside = (end: { x: number; y: number; flat?: boolean }, x: number) => {
    if (!end.flat) return;
    const kind = turns.find((t) => Math.abs(t.x.value - end.x) < 1e-9)?.kind ?? "max";
    const away = kind === "max" ? -1 : 1;
    const toAxis = end.y * away < 0;
    const y = toAxis ? end.y * 0.35 : end.y + away * tall * 0.8;
    const node = { x, y, flat: toAxis };
    if (x < end.x) nodes.unshift(node); else nodes.push(node);
  };
  outside(nodes[0], left);
  outside(nodes[nodes.length - 1], right);
  return { zeros: sortRoots(zeros), turns, value: smooth(nodes), left, right };
}
