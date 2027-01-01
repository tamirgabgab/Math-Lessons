import { describe, expect, it } from "vitest";
import { endFor, isTyped, kindOf, NOTHING, sizesOf, typing, type Kind, type Typed } from "./measure";

const O = { x: 100, y: 100 };
const press = (kind: Kind, ...keys: string[]) => keys.reduce<Typed>((t, key) => typing(t, { key, code: "" }, kind) ?? t, NOTHING);
const round = ({ x, y }: { x: number; y: number }) => [Math.round(x), Math.round(y)];

describe("sizes while something is drawn", () => {
  it("only what has sizes", () => expect(["line", "arrow", "rectangle", "ellipse", "diamond", "freedraw"].map(kindOf)).toEqual(["line", "line", "box", "circle", null, null]));
  it("a length with an angle from the horizontal, two sides, or a radius", () => {
    expect(sizesOf("line", O, { x: 400, y: -300 }, 100)).toEqual(["5", "53.1°"]);
    expect(sizesOf("line", O, { x: 0, y: 200 }, 100)).toEqual(["1.41", "225°"]);
    expect(sizesOf("line", O, { x: 300, y: 100 }, 100)).toEqual(["2", "0°"]);
    expect(sizesOf("line", O, { x: 300, y: 100.01 }, 100)).toEqual(["2", "0°"]);
    expect(sizesOf("box", O, { x: 50, y: 400 }, 100)).toEqual(["0.5", "3"]);
    expect(sizesOf("circle", O, { x: 400, y: 400 }, 100)).toEqual(["1.5"]);
    expect(sizesOf("circle", O, { x: 400, y: 200 }, 100)).toEqual(["1.5 × 0.5"]);
  });
});

describe("typing", () => {
  it("numbers go to one field, and Tab to the next", () => {
    expect(press("line", "5", "Tab", "-", "3", "0")).toEqual({ values: ["5", "-30"], at: 1 });
    expect(press("line", "2", ".", "5", ".", "Backspace", "7").values[0]).toBe("2.7");
    expect(press("circle", "3", "Tab", "4").values).toEqual(["34", ""]);
    expect(typing(NOTHING, { key: "ץ", code: "Period" }, "line")!.values[0]).toBe(".");
  });
  it("other keys aren't ours", () => {
    for (const key of ["a", "Enter", "Backspace", "-"]) expect(typing(NOTHING, { key, code: "" }, "line")).toBeNull();
    expect(isTyped(press("line", "Tab"))).toBe(false);
  });
});

describe("where the drawing ends", () => {
  it("a line of 5 at 30°, or only one of the two", () => {
    expect(round(endFor("line", O, { x: 0, y: 0 }, press("line", "5", "Tab", "3", "0"), 100))).toEqual([533, -150]);
    expect(round(endFor("line", O, { x: 103, y: 104 }, press("line", "5"), 100))).toEqual([400, 500]);
    expect(round(endFor("line", O, { x: 130, y: 140 }, press("line", "Tab", "9", "0"), 100))).toEqual([100, 50]);
  });
  it("a rectangle and a circle go to the side of the mouse", () => {
    expect(round(endFor("box", O, { x: 50, y: 170 }, press("box", "3"), 100))).toEqual([-200, 170]);
    expect(round(endFor("box", O, { x: 50, y: 170 }, press("box", "3", "Tab", "2"), 100))).toEqual([-200, 300]);
    expect(round(endFor("circle", O, { x: 120, y: 90 }, press("circle", "2"), 100))).toEqual([500, -300]);
  });
  it("what isn't a size yet changes nothing", () => {
    const mouse = { x: 250, y: 320 };
    for (const keys of [["."], ["0"], ["Tab", "-"]]) expect(round(endFor("line", O, mouse, press("line", ...keys), 100))).toEqual([250, 320]);
    expect(endFor("circle", O, mouse, NOTHING, 100)).toEqual(mouse);
  });
});
