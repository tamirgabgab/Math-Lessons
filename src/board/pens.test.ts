import { describe, expect, it } from "vitest";
import { dotSize, penAt } from "./pens";

describe("pens", () => {
  it("finds the pen by its colour, and by its width when two have the same one", () => {
    const list = [{ color: "#000", width: 2 }, { color: "#f00", width: 2 }, { color: "#f00", width: 6 }] as Parameters<typeof penAt>[0];
    expect(penAt(list, "#f00", 6)).toBe(2);
    expect(penAt(list, "#f00", 2)).toBe(1);
    expect(penAt(list, "#0f0", 2)).toBe(-1);
  });
  it("a thicker pen has a bigger dot", () => expect(dotSize(8)).toBeGreaterThan(dotSize(1)));
});
