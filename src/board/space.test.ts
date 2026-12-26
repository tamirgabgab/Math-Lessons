import { describe, expect, it } from "vitest";
import { drawBackground, ticks } from "./background";
import { pushDown, reach, under } from "./space";

const box = (x: number, y: number, width = 100, height = 40) => ({ x, y, width, height });

describe("space in the middle of a page", () => {
  const items = new Map([["a", box(0, 0)], ["b", box(0, 100)], ["far", box(500, 60)], ["c", box(0, 200)]]);
  it("everything under the line moves, across the whole width", () => {
    expect([...under(items, 90).moving]).toEqual(["b", "c"]);
    expect([...under(items, 55).moving]).toEqual(["b", "far", "c"]);
    expect(under(items, 400).moving.size).toBe(0);
  });
  it("an item stays when the line crosses it, and moves when the line is at its top", () => {
    expect(under(items, 120).moving.has("b")).toBe(false);
    expect(under(items, 105).moving.has("b")).toBe(true);
  });
  it("closing stops before the item above", () => {
    const { up } = under(items, 90);
    expect(up).toBe(100 - 40 - 6);
    expect(reach(-500, up, null)).toBe(-54);
    expect(reach(33, up, 20)).toBe(40);
    expect(reach(33, up, null)).toBe(33);
    // nothing above it in its column
    expect(under(new Map([["x", box(0, 0)], ["y", box(300, 50)]]), 45).up).toBe(Infinity);
  });
  it("what grew pushes only what is under it", () => {
    const down = pushDown([{ id: "a", box: box(0, 0), grow: 20 }, { id: "b", box: box(0, 60), grow: 10 }, { id: "c", box: box(0, 120), grow: 0 }, { id: "side", box: box(300, 120), grow: 0 }]);
    expect([...down]).toEqual([["a", 0], ["b", 20], ["c", 30], ["side", 0]]);
  });
});

describe("background", () => {
  const draw = (id: "squares" | "lines" | "dots" | "plain", zoom = 1) => {
    const calls: number[][] = [];
    drawBackground({ fillStyle: "", fillRect: (...a: number[]) => void calls.push(a) }, id, { x: 10, y: 10, zoom, width: 200, height: 100 }, 1, { grid: 20, ruled: 40 });
    return calls;
  };
  it("lines follow the board", () => {
    expect([...ticks(10, 60, 1, 20)]).toEqual([{ at: 10, n: 1 }, { at: 30, n: 2 }, { at: 50, n: 3 }]);
    expect(draw("lines").map((c) => c[1])).toEqual([30, 70]);
  });
  it("nothing on a plain page, and never too much from far away", () => {
    expect(draw("plain")).toEqual([]);
    expect(draw("squares").length).toBe(10 + 5);
    expect(draw("dots").length).toBe(50);
    expect(draw("dots", 0.1).length).toBeLessThan(400);
  });
});
