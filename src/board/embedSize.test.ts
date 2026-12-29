import { describe, expect, it } from "vitest";
import { clickOf, makeRoom, sideOf, sized, widthOf, type EmbedSize, type Resized } from "./embedSize";
import type { Box } from "./placement";

const VIEW: Box = { x: 0, y: 0, width: 1000, height: 700 };
const box = (x: number, y: number, width: number, height: number): Box => ({ x, y, width, height });

/** A page that is changed as the board changes it. */
function page(graph: Box, items: Record<string, Box>) {
  const state = { graph, items: new Map(Object.entries(items)), last: undefined as Resized | undefined };
  return {
    ...state,
    y: () => Object.fromEntries([...state.items].map(([k, b]) => [k, b.y])),
    box: () => state.graph,
    set: (key: string, b: Box) => void state.items.set(key, b),
    move: (b: Box) => void (state.graph = b),
    size(size: EmbedSize) {
      const width = widthOf(size, VIEW.width, 200);
      const last = clickOf(state.graph, state.last);
      const side = sideOf(state.graph, VIEW, last);
      const now = sized(state.graph, VIEW, side, width, width * 0.6);
      const { moves, by } = makeRoom(state.items, state.graph, now, 30, last);
      moves.forEach((dy, k) => state.items.set(k, { ...state.items.get(k)!, y: state.items.get(k)!.y + dy }));
      Object.assign(state, { graph: now, last: { by, box: now, side } });
    },
  };
}

describe("the size of a graph in one click", () => {
  it("keeps the top and the nearer side, inside the view", () => {
    const side = (b: Box) => sideOf(b, VIEW, null);
    expect(side(box(20, 0, 300, 200))).toEqual({ left: true, x: 20 });
    expect(side(box(600, 0, 300, 200))).toEqual({ left: false, x: 900 });
    expect(side(VIEW)).toEqual({ left: false, x: 1000 });
    expect(sized(box(20, 50, 300, 200), VIEW, { left: true, x: 20 }, 500, 300)).toEqual(box(20, 50, 500, 300));
    expect(sized(box(400, 50, 300, 200), VIEW, { left: false, x: 700 }, 900, 300)).toEqual(box(0, 50, 900, 300));
    expect(widthOf("small", 500, 360)).toBe(360);
    expect(widthOf("small", 500, 720)).toBe(500);
  });

  it("what it covers goes down with all that is under it, and comes back", () => {
    const items = { title: box(700, 0, 200, 30), beside: box(600, 60, 300, 40), next: box(600, 110, 300, 40), under: box(50, 320, 200, 40) };
    const p = page(box(10, 50, 320, 192), items);
    const before = p.y();
    p.size("wide");
    expect(p.box()).toEqual(box(0, 50, 1000, 600));
    // 680: the bottom of the graph and the space
    expect(p.y()).toEqual({ title: 0, beside: 680, next: 730, under: 940 });
    p.size("small");
    expect(p.y()).toEqual(before);
    expect(p.box()).toEqual(box(10, 50, 320, 192)); // back at its own side
    p.size("half");
    expect(p.y()).toEqual({ ...before, under: 380 });
    p.size("wide");
    p.size("half");
    expect(p.y()).toEqual({ ...before, under: 380 });
    p.size("half");
    expect(p.y()).toEqual({ ...before, under: 380 });
    p.size("small");
    expect(p.y()).toEqual(before);
  });

  it("nothing comes up over what was written in the meantime", () => {
    const p = page(box(10, 50, 320, 192), { a: box(600, 300, 100, 40) });
    p.size("wide");
    expect(p.y()).toEqual({ a: 680 });
    p.set("new", box(600, 660, 100, 10)); // under the bottom, over a
    p.size("small");
    expect(p.y().a).toBeGreaterThan(p.y().new + 10);
    expect(p.y().new).toBeGreaterThan(242);
  });

  it("a graph that was moved by hand leaves the page where it is", () => {
    const p = page(box(10, 50, 320, 192), { a: box(600, 300, 100, 40) });
    p.size("wide");
    p.move(box(0, 900, 1000, 600));
    p.size("small");
    expect(p.y()).toEqual({ a: 680 });
  });

  it("a graph that was dragged sideways stays at its new side, and so does the page", () => {
    const p = page(box(220, 100, 400, 240), { a: box(600, 400, 100, 40) });
    p.size("half");
    p.size("small");
    p.move({ ...p.box(), x: 620 });
    p.size("half");
    expect(p.box().x).toBe(440); // its right side was at 940
    p.size("wide");
    p.move({ ...p.box(), x: 300 });
    const low = p.y();
    p.size("small");
    expect(p.y()).toEqual(low);
  });

  it("what lies on the graph stays there", () => {
    const p = page(box(10, 50, 320, 192), { mark: box(100, 100, 50, 50), a: box(20, 260, 100, 20) });
    p.size("wide");
    expect(p.y()).toEqual({ mark: 100, a: 680 });
  });
});
