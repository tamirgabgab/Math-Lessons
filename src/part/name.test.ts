import { describe, expect, it } from "vitest";
import { find, plain } from "./parts.fixture";
import { bringBack, givenIn, hasLetter, isName, nameIt, unknownOf } from "./name";

const r = String.raw;
/** The equation, the part, the letter, the next line, and the unknown that is still there. */
const NAMED: [string, string, string, string, string | null][] = [
  ["x^4-5x^2+6=0", "x^{2}", "t", "t^{2}-5t+6=0,t=x^{2}", null],
  ["x^4-5x^2+3x=0", "x^{2}", "t", "t^{2}-5t+3x=0,t=x^{2}", "x"],
  [r`2^{2x}-5\cdot 2^x+4^{x}+2^{x+1}=0`, "2^{x}", "t", "t^{2}-5t+t^{2}+2t=0,t=2^{x}", null],
  [r`2\sin^2 x-3\sin x+1=0`, r`\sin x`, "t", r`2t^{2}-3t+1=0,t=\sin x`, null],
  ["(x^2+1)^2-3(x^2+1)=4", "(x^{2}+1)", "t", "t^{2}-3t=4,t=x^{2}+1", null],
  [r`x-3\sqrt{x}+2=0`, r`\sqrt{x}`, "t", r`t^{2}-3t+2=0,t=\sqrt{x}`, null],
  [r`\frac{x+1}{x}+\frac{x}{x+1}=2`, r`\frac{x+1}{x}`, "t", r`t+\frac{1}{t}=2,t=\frac{x+1}{x}`, null],
  [r`\int 2x e^{x^2}dx`, "x^{2}", "u", r`\int2xe^{u}dx,u=x^{2}`, "x"],
];

describe("a letter for an expression", () => {
  it.each(NAMED)("%s: %s is %s", (latex, part, letter, next, left) => {
    const named = nameIt(latex, find(latex, part), letter);
    expect([plain(named.latex), named.left]).toEqual([next, left]);
    expect(named.ranges.length).toBeGreaterThan(0);
  });
  it("says why it can't", () => {
    expect(() => nameIt("x^2+t=0", find("x^2+t=0", "x^{2}"), "t")).toThrow("כבר נמצאת");
    expect(() => nameIt("3x+3=0", find("3x+3=0", "3"), "t")).toThrow("משתנה");
  });
  it("knows what a letter is", () => {
    expect(["t", " u ", "A", "e", "d", "2", "tt", ""].map(isName)).toEqual([true, true, true, false, false, false, false, false]);
    expect([hasLetter("2t+1=0", "t"), hasLetter(r`\tan x`, "t")]).toEqual([true, false]);
  });
});

describe("back to the old letter", () => {
  const given = givenIn(r`t^2-5t+6=0,\ t=x^{2}`)!;
  it("finds what the letter is", () => {
    expect([given, unknownOf(given.as)]).toEqual([{ name: "t", as: "x^{2}" }, "x"]);
    expect(["t=x^2", "x=1,y=2", "x+1=0", r`x=2,\ x\ne 3`].map(givenIn)).toEqual([null, null, null, null]);
  });
  it.each([["t=2", "x^{2}=2"], [r`t_1=2,\ t_{2}=3`, "x^{2}=2,x^{2}=3"], ["t<2", "x^{2}<2"], ["x=2", null], [r`t^2=4,\ t=x^{2}`, null], [r`\int t\,dt`, null], [r`\int t\,\mathrm{d}t`, null], ["dt=2", null]])("%s is %s", (line, back) => {
    const out = bringBack(line, given);
    expect(out && plain(out)).toBe(back);
  });
  it("puts brackets where they are needed", () => expect(plain(bringBack("2t=1", { name: "t", as: "x+1" })!)).toBe("2(x+1)=1"));
});
