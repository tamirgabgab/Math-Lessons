import { describe, expect, it } from "vitest";
import { evenLines, startOf } from "./even";

describe("evenLines", () => {
  it("puts lines one after the other in one group, and text begins another", () => {
    const lines = evenLines(["2x+1=5", "2x=4", null, "x=2", "y=1"]);
    expect(lines.map((l) => l?.group ?? null)).toEqual([1, 1, null, 2, 2]);
    expect(lines[0]?.left).toBe("2x+1");
  });
  it("leaves a line that stands alone", () => {
    expect(evenLines(["x=1", null, "x+1"])).toEqual([null, null, null]);
  });
  it("a line without a sign is the left side of the one under it", () => {
    const [first, second] = evenLines(["(x+1)^2", "=x^2+2x+1"]);
    expect([first?.left, second?.left]).toEqual(["(x+1)^2", ""]);
    expect(startOf(first!, 20)).toBeGreaterThan(startOf(second!, 20));
  });
});
