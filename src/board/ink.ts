import type { Box, Point } from "./placement";

/** Which item a drawing belongs to. Pure geometry (unit-tested; no Excalidraw imports). */

export type InkType = "freedraw" | "line" | "arrow" | "rectangle" | "ellipse" | "diamond";
export const INK_TYPES: ReadonlySet<string> = new Set<InkType>(["freedraw", "line", "arrow", "rectangle", "ellipse", "diamond"]);
export interface Drawn { type: InkType; points: readonly Point[] }
export interface Host { id: string; box: Box }

/** Handwriting has to be really on the item: the next line of a solution is often close under it. */
const NEAR = 6;
/** An underline, or a line over the item, is further from it. */
const NEAR_LINE = 18;
/** A circle or a frame around the item. */
const NEAR_RING = 40;
const MOSTLY = 0.6;

export const wider = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, width: b.width + 2 * by, height: b.height + 2 * by });
export const inside = (p: Point, b: Box) => p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;
export const middle = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const area = (b: Box) => b.width * b.height;
export const around = (points: readonly Point[]): Box => {
  let [x, y, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]; // a loop, because a list of all the cells of an area is too long for Math.min
  for (const p of points) [x, y, right, bottom] = [Math.min(x, p.x), Math.min(y, p.y), Math.max(right, p.x), Math.max(bottom, p.y)];
  return { x, y, width: right - x, height: bottom - y };
};

/** Points at equal distances along a line, so that a slow hand doesn't count more than a fast one. */
export function along(points: readonly Point[], step = 4): Point[] {
  const out = points.slice(0, 1);
  let left = step;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    let at = left;
    for (; at <= length; at += step) out.push({ x: a.x + ((b.x - a.x) * at) / length, y: a.y + ((b.y - a.y) * at) / length });
    left = at - length;
  }
  return out;
}

/** The line of a closed shape. */
export function outline(type: "rectangle" | "ellipse" | "diamond", { x, y, width: w, height: h }: Box): Point[] {
  if (type === "ellipse") return Array.from({ length: 49 }, (_, i) => ({ x: x + (w / 2) * (1 + Math.cos((i * Math.PI) / 24)), y: y + (h / 2) * (1 + Math.sin((i * Math.PI) / 24)) }));
  const corners = type === "rectangle" ? [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]] : [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5], [0.5, 0]];
  return corners.map(([a, b]) => ({ x: x + a * w, y: y + b * h }));
}

/** A circle that was drawn by hand ends close to where it started. */
export function closed({ type, points }: Drawn, box: Box): boolean {
  if (type === "rectangle" || type === "ellipse" || type === "diamond") return true;
  if (type === "arrow" || points.length < 4) return false;
  const [a, b] = [points[0], points[points.length - 1]];
  return Math.min(box.width, box.height) > 12 && Math.hypot(a.x - b.x, a.y - b.y) < 0.35 * Math.max(box.width, box.height);
}

/** The item that a drawing is on, or null for one that stands alone, goes over several items or only passes by. */
export function hostOf(ink: Drawn, hosts: readonly Host[]): string | null {
  if (!ink.points.length) return null;
  const box = around(ink.points);
  if (closed(ink, box)) {
    const within = hosts.filter((h) => inside(middle(h.box), box) && h.box.width < box.width * 1.25 && h.box.height < box.height * 1.25);
    if (within.length > 1) return null;
    const [one] = within;
    if (one) {
      const room = wider(one.box, Math.max(NEAR_RING, one.box.height * 0.6));
      if (inside(box, room) && inside({ x: box.x + box.width, y: box.y + box.height }, room)) return one.id;
    }
  }
  const points = along(ink.points);
  const near = (h: Host) => (box.height < box.width * 0.35 && box.width > h.box.width * 0.25 ? NEAR_LINE : NEAR);
  const on = hosts
    .map((h) => ({ h, share: points.filter((p) => inside(p, wider(h.box, near(h)))).length / points.length }))
    .filter(({ share }) => share >= MOSTLY)
    .sort((a, b) => (Math.abs(b.share - a.share) > 0.05 ? b.share - a.share : area(a.h.box) - area(b.h.box)));
  if (on.length) return on[0].h.id;
  // an arrow from an empty place to an item
  if (ink.type === "arrow") {
    const [from, to] = [ink.points[0], ink.points[ink.points.length - 1]];
    const at = (p: Point, by: number) => hosts.filter((h) => inside(p, wider(h.box, by))).sort((a, b) => area(a.box) - area(b.box));
    if (!at(from, NEAR).length) return at(to, NEAR_LINE)[0]?.id ?? null;
  }
  return null;
}

/** Does a circle of this size touch the line? */
export const touches = (points: readonly Point[], at: Point, near: number) => along(points, Math.max(2, near / 2)).some((p) => Math.hypot(p.x - at.x, p.y - at.y) <= near);

/** What is left of a line after a circle was taken out of it, in pieces; the line itself when the circle doesn't touch it. The pressure of the pen (`p`) goes along. */
export interface InkPoint extends Point { p?: number }
export function cutOut(points: readonly InkPoint[], at: Point, r: number): (readonly InkPoint[])[] {
  const out = (q: Point) => Math.hypot(q.x - at.x, q.y - at.y) > r;
  if (points.length === 1) return out(points[0]) ? [points] : [];
  const pieces: (readonly InkPoint[])[] = [];
  let piece: InkPoint[] = [];
  let whole = true;
  const close = () => {
    // a crumb that is left between two circles goes too
    if (whole || piece.some((q) => Math.hypot(q.x - piece[0].x, q.y - piece[0].y) > r / 2)) pieces.push(piece);
    piece = [];
  };
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const [dx, dy, fx, fy] = [b.x - a.x, b.y - a.y, a.x - at.x, a.y - at.y];
    const on = (t: number): InkPoint => ({ x: a.x + dx * t, y: a.y + dy * t, ...(a.p !== undefined && b.p !== undefined ? { p: a.p + (b.p - a.p) * t } : {}) });
    // |a + t(b − a) − at| = r
    const [A, B] = [dx * dx + dy * dy, fx * dx + fy * dy];
    const D = B * B - A * (fx * fx + fy * fy - r * r);
    const [enter, leave] = A && D > 0 ? [(-B - Math.sqrt(D)) / A, (-B + Math.sqrt(D)) / A] : [2, 2];
    if (enter >= 1 || leave <= 0) {
      if (!A && !out(a)) { whole = false; continue; }
      piece.push(...(piece.length ? [b] : [a, b]));
      continue;
    }
    whole = false;
    if (enter > 0) piece.push(...(piece.length ? [] : [a]), on(enter));
    close();
    if (leave < 1) piece.push(on(leave), b);
  }
  close();
  return whole ? [points] : pieces;
}

/** A place on an item, after its letters changed size and one point of it stayed where it was. */
export const scaled = (p: Point, anchor: Point, k: number): Point => ({ x: anchor.x + (p.x - anchor.x) * k, y: anchor.y + (p.y - anchor.y) * k });
