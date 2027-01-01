import { describe, expect, it } from "vitest";
import { align, type Align } from "./align";
import { DEFAULTS } from "../settings";
import { divided, grouped, ITEM_BUTTONS } from "./itemBar";
import { overlaps, type Box } from "./placement";
import type { TidyItem } from "./tidy";

const item = (id: string, x: number, y: number, width: number, height = 40, sign?: number | null): TidyItem => ({ id, box: { x, y, width, height }, ...(sign !== undefined ? { sign } : {}) });
function after(items: TidyItem[], how: Align): Record<string, Box> {
  const moves = align(items, how, { line: 20, part: 30 });
  return Object.fromEntries(items.map(({ id, box }) => { const m = moves.get(id) ?? { dx: 0, dy: 0 }; return [id, { ...box, x: box.x + m.dx, y: box.y + m.dy }]; }));
}

describe("lining up the selected items", () => {
  const three = [item("a", 100, 0, 200, 40, 50), item("b", 40, 60, 100, 40, 20), item("c", 150, 200, 300)];
  it("to the right, to the middle and to the left, without a move up or down", () => {
    for (const [how, at] of [["right", (b: Box) => b.x + b.width - 450], ["center", (b: Box) => b.x + b.width / 2 - 245], ["left", (b: Box) => b.x - 40]] as const) {
      const out = after(three, how);
      expect(Object.values(out).map(at), how).toEqual([0, 0, 0]);
      expect(Object.values(out).map((b) => b.y), how).toEqual([0, 60, 200]);
    }
  });
  it("by the relation sign of the first line, and what has no sign stays", () => {
    const out = after([...three, item("d", 0, 300, 90, 40, null)], "sign");
    expect([out.a.x + 50, out.b.x + 20]).toEqual([150, 150]);
    expect([out.c, out.d]).toEqual([three[2].box, { x: 0, y: 300, width: 90, height: 40 }]);
  });
  it("the same space between lines, and two that are side by side stay in one line", () => {
    const out = after([...three, item("beside", 320, 205, 60, 30)].filter((i) => i.id !== "c").concat(item("c2", 390, 200, 100)), "gaps");
    expect(out.b.y - 40).toBe(out.c2.y - out.b.y - 40);
    expect(out.beside.y - out.c2.y).toBe(5);
  });
  it("lines on top of each other are taken apart, and items in one row get the same space across", () => {
    const out = after([item("a", 0, 0, 50), item("b", 0, 10, 50), item("c", 0, 15, 50)], "gaps");
    expect([out.a.y, out.b.y, out.c.y]).toEqual([0, 60, 120]);
    const row = after([item("a", 0, 0, 50), item("b", 60, 0, 50), item("c", 190, 0, 50)], "gaps");
    expect([row.a.x, row.b.x, row.c.x]).toEqual([0, 95, 190]);
    // also when they are far from each other, or tall
    for (const size of [40, 200]) {
      const far = after([item("a", 0, 0, size, size), item("b", 220, 10, size, size), item("c", 700, 0, size, size)], "gaps");
      expect([far.a.x, far.b.x, far.c.x, far.b.y]).toEqual([0, 350, 700, 10]);
    }
  });
  it("in one row: the same height, and nothing on top of anything", () => {
    const out = after([item("a", 100, 0, 200), item("b", 90, 60, 210, 80), item("c", 0, 200, 50)], "row");
    const boxes = Object.values(out);
    expect(boxes.map((b) => b.y + b.height / 2)).toEqual([20, 20, 20]);
    expect(boxes.some((a, i) => boxes.some((b, j) => i < j && overlaps(a, b)))).toBe(false);
    expect(out.a.x).toBe(100);
  });
  it("what is in place doesn't move", () => {
    expect(align([item("a", 0, 0, 50), item("b", 0, 60, 50)], "left").size).toBe(0);
    expect(align([], "row").size).toBe(0);
  });
});

describe("the buttons of an equation", () => {
  it("the ones that were chosen are in the bar, the rest are in the menu, and an unknown name hides nothing", () => {
    const actions = [{ id: "edit" }, { id: "number" }, { id: "next" }, { id: "new" }];
    expect(divided(actions, ["next", "edit", "gone"])).toEqual({ bar: [{ id: "edit" }, { id: "next" }], more: [{ id: "number" }, { id: "new" }] });
  });
  it("the menu has headings only for what is in it, and something without a group is still there", () => {
    const groups = grouped([{ id: "new" }, { id: "number" }, { id: "edit" }]);
    expect(groups.map((g) => g.items.map((i) => i.id))).toEqual([["new", "edit"], ["number"]]);
    expect(grouped(ITEM_BUTTONS).flatMap((g) => g.items)).toHaveLength(ITEM_BUTTONS.length);
  });
  it("the first choice is in the order of the list, so that going back to it is the same thing", () => {
    expect(ITEM_BUTTONS.map((b) => b.id).filter((id) => DEFAULTS.itemBar.includes(id))).toEqual(DEFAULTS.itemBar);
  });
});
