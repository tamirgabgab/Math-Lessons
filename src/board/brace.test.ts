import { describe, expect, it } from "vitest";
import { besideItems, bracePath, bracePicture, follow, GAP, sameBox } from "./brace";

const items = { x: 100, y: 200, width: 150, height: 140 };

describe("a brace beside items", () => {
  it("opens to the items and points at the text", () => {
    const numbers = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const right = bracePath(20, 100, "right");
    expect(right.startsWith("M0 0")).toBe(true);
    expect(right).toContain("20 50"); // the tip, in the middle
    expect(right.endsWith("0 100")).toBe(true);
    const left = bracePath(20, 100, "left");
    expect(left.startsWith("M20 0")).toBe(true);
    expect(left).toContain("0 50");
    for (const d of [right, left, bracePath(20, 12, "right")]) expect(numbers(d).every((n) => n >= 0 && n <= 100)).toBe(true);
  });
  it("the picture has room for the brace and the text, whichever is higher", () => {
    const text = { svg: '<svg width="1" height="1"></svg>', width: 200, height: 40 };
    const look = { side: "right" as const, fontSize: 22, color: "#1e1e1e", scale: 3 };
    const alone = bracePicture({ ...look, span: 140, text: null });
    const both = bracePicture({ ...look, span: 140, text });
    expect(alone.height).toBe(140);
    expect(alone.svg).not.toContain("<svg x=");
    expect(both.width).toBeGreaterThan(alone.width + 200);
    expect(both.height).toBe(140);
    expect(bracePicture({ ...look, span: 24, text }).height).toBe(40);
    // on the left the text comes first
    expect(bracePicture({ ...look, side: "left", span: 140, text }).svg).toContain('<svg x="0.00"');
  });
  it("goes in the middle of their height, on either side", () => {
    expect(besideItems(items, { width: 60, height: 160 }, "right")).toEqual({ x: 250 + GAP, y: 190 });
    expect(besideItems(items, { width: 60, height: 160 }, "left")).toEqual({ x: 100 - GAP - 60, y: 190 });
  });
  it("follows the items with the distance that it had", () => {
    const size = { width: 60, height: 140 };
    for (const side of ["right", "left"] as const) {
      const brace = { ...besideItems(items, size, side), ...size };
      const moved = { ...items, x: 130, y: 260 };
      expect(follow(brace, items, moved, size, side)).toEqual(besideItems(moved, size, side));
      // wider and higher: another picture
      const grown = { ...items, width: 220, height: 200 };
      const bigger = { width: 66, height: 200 };
      expect(follow(brace, items, grown, bigger, side)).toEqual(besideItems(grown, bigger, side));
    }
    // the teacher moved it 40 away and 10 down
    const far = { x: 250 + GAP + 40, y: 210, ...size };
    expect(follow(far, items, { ...items, x: 0 }, size, "right")).toEqual({ x: 150 + GAP + 40, y: 210 });
  });
  it("a tiny difference isn't a move", () => {
    expect(sameBox(items, { ...items, x: 100.2 })).toBe(true);
    expect(sameBox(items, { ...items, width: 151 })).toBe(false);
  });
});
