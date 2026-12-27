import { describe, expect, it } from "vitest";
import { joined } from "./join";

const r = String.raw;
const flat = (list: string[] | null) => list?.map((s) => s.replace(/\\left|\\right|[\s{}]/g, ""));

describe("an equation that is dropped on another", () => {
  it("puts an expression in the place of its letter", () => {
    expect(flat(joined("y=2x+1", "x^2+y^2=10"))).toEqual(["x^2+(2x+1)^2=10"]);
    expect(flat(joined("2x+1=y", "x^2+y^2=10"))).toEqual(["x^2+(2x+1)^2=10"]);
    expect(flat(joined("y=2x+1", "y=x^2"))).toEqual(["2x+1=x^2"]);
    expect(flat(joined("y=2x+1", "3x-y=4"))).toEqual(["3x-(2x+1)=4"]);
  });
  it("puts numbers, and several letters together", () => {
    expect(flat(joined("x=3", "x+y=5"))).toEqual(["3+y=5"]);
    expect(flat(joined(r`x=2,\ y=3`, "ax+by=6"))).toEqual([r`a\cdot2+b\cdot3=6`]);
    expect(flat(joined("x=3", "y=2x+1"))).toEqual([r`y=2\cdot3+1`]);
    expect(joined("x=3", "f(x)=x^2+1")![0]).toContain("=10");
  });
  it("goes the other way when only that one works", () => {
    expect(flat(joined("x^2+y^2=10", "y=2x+1"))).toEqual(["x^2+(2x+1)^2=10"]);
  });
  it("an index is a part of the name", () => {
    expect(flat(joined("m_1=2", "m_1v=m_2u"))).toEqual(["2v=m_2u"]);
  });
  it("doesn't join what has nothing to do with each other", () => {
    for (const [a, b] of [["a=3", "x+y=5"], ["x^2=4", "x+y=5"], ["x=2,\\ x=3", "x+y=5"], ["y=2x+1", "y=2x+1"], ["x=x^2-2", "x+y=5"], ["y>2x", "x+y=5"], ["\\int x dx", "x=3"]]) expect(joined(a, b), `${a} on ${b}`).toBeNull();
  });
  it("multiplies out in a second line when asked", () => {
    expect(flat(joined("y=2x+1", "x^2+y^2=10", true))).toEqual(["x^2+(2x+1)^2=10", "5x^2+4x-9=0"]);
    expect(flat(joined("y=x-3", "4-x^2=y^2", true))![1]).toBe("2x^2-6x+5=0");
    expect(flat(joined("y=2x+1", "x+y=4", true))).toEqual(["x+(2x+1)=4", "3x+1=4"]);
    expect(flat(joined("y=2x+1", r`x+y\le 4`, true))![1]).toBe(r`3x+1\le4`);
    expect(joined("x=3", "x^2-4=5", true)).toHaveLength(1);
  });
});
