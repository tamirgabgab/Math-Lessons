import { describe, expect, it } from "vitest";
import { fixPart } from "./fixPart";

describe("another value in a part of a line", () => {
  it.each([
    ["a number", "2x+3=7", [[], 3, 4], "5", "2x+5=7"],
    ["a coefficient that goes", "2x+3=7", [[], 0, 1], "", "x+3=7"],
    ["a sign", "2x+3=7", [[], 2, 3], "-", "2x-3=7"],
    ["a power", "x^{2}+1", [[0, 1], 0, 1], "3", "x^{3}+1"],
    ["in a fraction", "\\frac{1}{2}x", [[0, 1], 0, 1], "3", "\\frac{1}{3}x"],
    ["a negative number after a plus", "2x+3=7", [[], 3, 4], "-5", "2x-5=7"],
    ["a negative number after a minus", "2x-3=7", [[], 3, 4], "-5", "2x-\\left(-5\\right)=7"],
    ["a negative number in a product", "2x+3", [[], 1, 2], "-4", "2\\left(-4\\right)+3"],
    ["a number in the place of a letter", "2x+3", [[], 1, 2], "4", "2\\cdot4+3"],
    ["a number before a number", "x\\cdot 3", [[], 0, 1], "4", "4\\cdot3"],
    ["a sum after a minus", "5-x", [[], 2, 3], "a+b", "5-\\left(a+b\\right)"],
    ["a sum under a power", "x^{2}", [[0, 0], 0, 1], "x+1", "\\left(x+1\\right)^{2}"],
    ["a term with its sign", "x+3=7", [[], 1, 3], "4", "x+4=7"],
    ["a side", "x+3=7", [[], 4, 5], "a-b", "x+3=a-b"],
    ["a base after a number", "y=2a^{2}", [[3, 0], 0, 1], "3", "y=2\\cdot3^{2}"],
    ["a base alone", "x^{2}", [[0, 0], 0, 1], "3", "3^{2}"],
    ["no term, with its sign", "2x+3=7", [[], 3, 4], "", "2x=7"],
    ["no first term, with the plus after it", "2x+3=7", [[], 0, 2], "", "3=7"],
    ["no first term before a minus", "2x-3=7", [[], 0, 2], "", "-3=7"],
    ["no minus at the start", "-x=7", [[], 0, 1], "", "x=7"],
    ["in its colour", "\\textcolor{red}{3}x", [[], 0, 1], "5", "\\textcolor{red}{5}x"],
  ] as [string, string, [number[], number, number], string, string][])("%s", (_, latex, [path, from, to], typed, next) => expect(fixPart(latex, { path, from, to }, typed)).toBe(next));
  it("nothing in the place of everything, or what can't be read", () => {
    expect(fixPart("\\frac{1}{2}", { path: [0, 1], from: 0, to: 1 }, "")).toBeNull();
    expect(fixPart("x+1", { path: [], from: 0, to: 1 }, "\\frac{1}{")).toBeNull();
    expect(fixPart("2x+3", { path: [], from: 2, to: 3 }, "")).toBeNull();
  });
});
