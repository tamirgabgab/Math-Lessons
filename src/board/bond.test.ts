import { describe, expect, it } from "vitest";
import { ladder, readParts } from "../math/parts";
import { apart, isSame, lineAt, placesAt, texOf, toggled, type Shape } from "./bond";

const at = (x: number, y: number) => ({ x, y });
const triangle: Shape = { id: "t", line: [at(0, 0), at(300, 0), at(0, 200), at(0, 0)], labels: [], whole: false };
const key = (x: number, y: number, shapes = [triangle]) => placesAt(at(x, y), shapes, 10)[0]?.key ?? null;

describe("places of a drawing", () => {
  it("a corner, a side and an angle of a triangle", () => {
    expect([key(3, 4), key(150, 5), key(150, 103), key(-4, 120), key(16, 18), key(262, 12)]).toEqual(["v0", "s0", "s1", "s2", "a0", "a1"]);
    expect([key(90, 60), key(500, 500), key(-30, -30)]).toEqual([null, null, null]);
  });
  it("a height that was added to it", () => {
    const shape = { ...triangle, labels: ["h0.1"] };
    const [a, b] = lineAt(shape, "h0.1s")!;
    expect(a).toEqual(at(0, 0));
    expect(key((a.x + b.x) / 2, (a.y + b.y) / 2, [shape])).toBe("h0.1s");
  });
  it("a side that is divided, and an angle, come before their parts", () => {
    const shape = { ...triangle, labels: ["h0.1"] };
    const keys = (x: number, y: number) => placesAt(at(x, y), [shape], 10).map((p) => p.key);
    expect(keys(240, 41)).toEqual(["s1", "1~h0.1"]);
    expect(keys(30, 173)).toEqual(["s1", "h0.1~2"]);
    expect(keys(20, 8)).toEqual(["s0"]);
    expect(keys(22, 14)).toEqual(["a0", "h0.1b"]);
  });
  it("a circle is one place", () => {
    const circle: Shape = { id: "c", line: [at(100, 0), at(0, 100), at(-100, 0), at(0, -100), at(100, 0)], labels: [], whole: true };
    expect([placesAt(at(52, 50), [circle], 10), placesAt(at(0, 0), [circle], 10)]).toEqual([[{ shape: "c", key: "" }], []]);
    expect(lineAt(circle, "")).toBe(circle.line);
  });
  it("what marks a place, and a place that is gone", () => {
    expect(lineAt(triangle, "s1")).toEqual([at(300, 0), at(0, 200)]);
    expect(lineAt(triangle, "a0")![0]).toEqual(at(0, 0));
    expect(lineAt(triangle, "h0.1s")).toBeNull();
  });
});

describe("connecting", () => {
  const latex = String.raw`a^2+b^2=c^2`;
  const [a, b] = [[0], [2]].map((path) => ladder(readParts(latex), path)[0]);
  const part = (range: typeof a) => ({ formula: 0, range, tex: texOf(latex, range) });
  const places = (...keys: string[]) => keys.map((key) => ({ shape: "t", key }));
  it("knows when the part was changed, also when it has a colour", () => {
    const [bond] = toggled([], part(a), places("s0"));
    expect(isSame(bond, [latex])).toBe(true);
    expect(isSame(bond, [String.raw`x^2+b^2=c^2`])).toBe(false);
    expect(isSame(bond, [])).toBe(false);
  });
  it("again separates, and the two ends of a bond share its colour", () => {
    const one = toggled([], part(a), places("s0"));
    const two = toggled(one, part(b), places("s2"));
    const three = toggled(two, part(a), places("s1"));
    expect(two[1].color).not.toBe(two[0].color);
    expect(three[2].color).toBe(three[0].color);
    expect(toggled(three, part(a), places("s0")).map((x) => x.key)).toEqual(["s2", "s1"]);
    expect(apart(three, part(a)).map((x) => x.key)).toEqual(["s2"]);
    // the whole side, then the part of it that was clicked, and then nothing
    const click = (bonds: typeof one) => toggled(bonds, part(a), places("s1", "1~h0.1"));
    expect([one, click(one), click(click(one)), click(click(click(one)))].map((x) => x.map((y) => y.key).slice(1))).toEqual([[], ["s1"], ["1~h0.1"], []]);
  });
});
