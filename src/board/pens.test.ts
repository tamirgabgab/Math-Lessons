import { describe, expect, it } from "vitest";
import { dotSize, penAt, smooth, type Pen } from "./pens";

describe("pens", () => {
  it("finds the pen by its colour, and by its width when two have the same one", () => {
    const list = [{ color: "#000", width: 2 }, { color: "#f00", width: 2 }, { color: "#f00", width: 6 }].map((p): Pen => ({ ...p, line: "solid" }));
    expect(penAt(list, "#f00", 6)).toBe(2);
    expect(penAt(list, "#f00", 2)).toBe(1);
    expect(penAt(list, "#0f0", 2)).toBe(-1);
  });
  it("two pens that differ only in their line", () => {
    const list: Pen[] = [{ color: "#000", width: 2, line: "solid" }, { color: "#000", width: 2, line: "arrow" }];
    expect([penAt(list, "#000", 2, "solid"), penAt(list, "#000", 2, "arrow"), penAt(list, "#000", 2, "dashed")]).toEqual([0, 1, 0]);
  });
  it("a line of the hand has fewer points, and the head of an arrow a long last part", () => {
    const drawn = Array.from({ length: 201 }, (_, x) => ({ x, y: 0 }));
    const [dashed, arrow] = [smooth(drawn, "dashed")!, smooth(drawn, "arrow")!];
    expect(dashed.length).toBeLessThan(45);
    for (const line of [dashed, arrow]) expect([line[0], line[line.length - 1]]).toEqual([drawn[0], drawn[200]]);
    expect(200 - arrow[arrow.length - 2].x).toBeGreaterThan(40);
    expect(smooth([{ x: 0, y: 0 }, { x: 3, y: 0 }], "arrow")).toBeNull();
  });
  it("a thicker pen has a bigger dot", () => expect(dotSize(8)).toBeGreaterThan(dotSize(1)));
});
