import { describe, expect, it } from "vitest";
import { overlaps, type Box } from "./placement";
import { tidy, type TidyItem } from "./tidy";

const item = (id: string, x: number, y: number, width: number, height = 40, more: Partial<TidyItem> = {}): TidyItem => ({ id, box: { x, y, width, height }, ...more });
const eq = (id: string, x: number, y: number, width: number, sign: number | null, more: Partial<TidyItem> = {}) => item(id, x, y, width, 30, { sign, ...more });
function after(items: TidyItem[]): Record<string, Box> {
  const moves = tidy(items);
  return Object.fromEntries(items.map(({ id, box }) => { const m = moves.get(id) ?? { dx: 0, dy: 0 }; return [id, { ...box, x: box.x + m.dx, y: box.y + m.dy }]; }));
}
const end = (b: Box) => b.x + b.width;
const apart = (boxes: Record<string, Box>) => { const list = Object.values(boxes); return list.every((a, i) => list.every((b, j) => i >= j || !overlaps(a, b))); };

describe("putting a page in order", () => {
  it("lines the text up on the right with even gaps, and takes overlaps apart", () => {
    const out = after([item("a", 100, 0, 300), item("b", 130, 30, 250), item("c", 80, 100, 400), item("d", 60, 190, 100)]);
    expect(new Set(Object.values(out).map(end)).size).toBe(1);
    expect(apart(out)).toBe(true);
    expect(out.b.y - out.a.y).toBe(out.c.y - out.b.y);
    expect(out.a.y).toBe(0);
  });
  it("makes equations meet at the relation sign", () => {
    const out = after([item("t", 200, 0, 300), eq("a", 210, 50, 200, 120), eq("b", 190, 90, 90, 40), eq("c", 230, 140, 150, 130)]);
    const at = (id: string, sign: number) => out[id].x + sign;
    expect(at("a", 120)).toBeCloseTo(at("b", 40));
    expect(at("b", 40)).toBeCloseTo(at("c", 130));
    expect(Math.max(end(out.a), end(out.b), end(out.c))).toBeCloseTo(end(out.t));
  });
  it("puts = … under the end of the expression above it", () => {
    const out = after([eq("a", 0, 0, 100, null), eq("b", 0, 40, 80, 8, { opens: true })]);
    expect(out.b.x + 8).toBeCloseTo(end(out.a) + 8);
  });
  it("keeps two columns, also under a wide title", () => {
    const right = [item("r1", 600, 100, 200), item("r2", 620, 150, 210), item("r3", 610, 210, 180)];
    const left = [item("l1", 100, 110, 200), item("l2", 120, 170, 190)];
    for (const items of [[...right, ...left], [item("title", 100, 0, 720), ...right, ...left]]) {
      const out = after(items);
      expect(new Set([out.r1, out.r2, out.r3].map(end)).size).toBe(1);
      expect(end(out.l1)).toBe(end(out.l2));
      expect(end(out.l1)).toBeLessThan(out.r2.x);
      expect(out.l1.y).toBe(out.r1.y);
      expect(apart(out)).toBe(true);
    }
  });
  it("a graph beside the text stays beside it", () => {
    const out = after([item("a", 600, 0, 300), item("b", 620, 60, 200), item("g", 50, 0, 420, 300)]);
    expect(end(out.g)).toBeLessThan(out.a.x);
    expect(out.g.y).toBe(0);
  });
  it("a word beside an equation stays in its line", () => {
    const out = after([item("a", 100, 0, 400), item("w", 440, 60, 70, 30), eq("e", 260, 62, 160, 80), item("b", 90, 130, 380)]);
    expect(out.w.x - out.e.x).toBe(180);
    expect(out.e.y - out.w.y).toBe(2);
    expect(apart(out)).toBe(true);
  });
  it("doesn't move drawings, or what was drawn on, and goes around them", () => {
    const ink = item("ink", 300, 95, 120, 60, { fixed: true, pieces: [{ x: 300, y: 95, width: 120, height: 6 }, { x: 300, y: 140, width: 120, height: 8 }] });
    const items = [item("a", 200, 0, 300), item("b", 180, 50, 330), ink, item("c", 210, 160, 290)];
    expect(tidy(items).has("ink")).toBe(false);
    expect(apart(after(items))).toBe(true);
    const marked = [eq("a", 200, 0, 200, 90), eq("b", 230, 100, 200, 90, { fixed: true }), eq("c", 220, 105, 150, 90)];
    const out = after(marked);
    expect(out.b).toEqual(marked[1].box);
    expect(out.c.y).toBeGreaterThanOrEqual(130);
    expect(apart(out)).toBe(true);
  });
  it("some of a big space stays, and a page in order stays as it is", () => {
    const once = [item("a", 100, 0, 300), item("b", 100, 60, 300), item("c", 130, 500, 200)];
    const out = after(once);
    expect(out.c.y - out.b.y - 40).toBeGreaterThan(50);
    const again = once.map((x) => ({ ...x, box: out[x.id] }));
    expect(tidy(again).size).toBe(0);
  });
  it("has nothing to do on an empty page", () => expect(tidy([]).size).toBe(0));
});
