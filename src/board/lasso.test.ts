import { describe, expect, it } from "vitest";
import { gridOf, mostlyWithin, within } from "./lasso";

const ring = Array.from({ length: 40 }, (_, i) => ({ x: 100 + 100 * Math.cos(i / 6.4), y: 100 + 100 * Math.sin(i / 6.4) }));
const box = (x: number, y: number, width = 40, height = 20) => gridOf({ x, y, width, height });

describe("a line around items", () => {
  it("holds what is inside it, also when it's open or crosses itself", () => {
    expect(within({ x: 100, y: 100 }, ring)).toBe(true);
    expect(within({ x: 5, y: 5 }, ring)).toBe(false);
    expect(within({ x: 100, y: 100 }, ring.slice(0, 34))).toBe(true);
    // twice around the same place
    expect(within({ x: 100, y: 100 }, [...ring, ...ring])).toBe(true);
  });

  it("chooses an item when more than half of it is inside", () => {
    expect(mostlyWithin(box(80, 90), ring)).toBe(true);
    expect(mostlyWithin(box(175, 90), ring)).toBe(true);
    expect(mostlyWithin(box(185, 90), ring)).toBe(false);
    expect(mostlyWithin(box(300, 90), ring)).toBe(false);
  });

  it("leaves out what the line goes around", () => {
    // a C around the place of an item
    const c = [[0, 0], [200, 0], [200, 60], [60, 60], [60, 140], [200, 140], [200, 200], [0, 200]].map(([x, y]) => ({ x, y }));
    expect(mostlyWithin(box(100, 90), c)).toBe(false);
    expect(mostlyWithin(box(10, 90), c)).toBe(true);
  });
});
