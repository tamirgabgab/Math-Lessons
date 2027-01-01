import { describe, expect, it } from "vitest";
import { withoutColors } from "../math/parts";
import { lettersIn, withValues } from "./follow";

const sliders = [{ name: "a", value: 2 }, { name: "b", value: -3 }, { name: "c_{1}", value: 0.5 }, { name: "\\omega", value: 4 }];
const plain = (latex: string) => withoutColors(withValues(latex, sliders, "red"));

describe("an equation with the values of the sliders", () => {
  it.each([
    ["y=ax^{2}+b", "y=2x^{2}-3"],
    ["y=a\\left(x-b\\right)^{2}", "y=2\\left(x-\\left(-3\\right)\\right)^{2}"],
    ["y=b^{2}", "y=\\left(-3\\right)^{2}"],
    ["y=c_1x+a_1", "y=0.5x+a_{1}"],
    ["y=\\sin\\left(\\omega x\\right)", "y=\\sin\\left(4x\\right)"],
    ["y=\\frac{a}{x}-3a", "y=\\frac{2}{x}-3\\cdot2"],
    ["y=ab", "y=2\\left(-3\\right)"],
  ])("%s", (latex, now) => expect(plain(latex)).toBe(now));
  it("has the numbers in a colour, and nothing else", () => {
    expect(withValues("y=ax+1", sliders, "red")).toBe("y=\\textcolor{red}{2}x+1");
    expect(withValues("y=3a^{2}x", sliders, "red")).toBe("y=3\\cdot\\textcolor{red}{2}^{2}x");
  });
  it("knows which sliders are in it", () => {
    expect(lettersIn("y=\\tan x+c_{1}", sliders).map((s) => s.name)).toEqual(["c_{1}"]);
    expect(lettersIn("y=\\max x", sliders)).toEqual([]);
  });
});
