import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { dressed, numbered, mentions, nextNumber, numberedIn } from "./numbers";

const eq = (id: string, latex: string, number?: number, more = {}) => ({ id, type: "image", customData: { kind: "math", latex, ...(number ? { number } : {}) }, ...more });

describe("numbers of equations", () => {
  const pages = [{ elements: [eq("a", "x=1", 1), eq("b", "y=2")] }, { elements: [eq("c", "z=3", 3), eq("d", "w=4", 2, { isDeleted: true }), eq("e", "x=9", 1)] }];
  it("go on through the pages", () => {
    const all = numberedIn(pages);
    expect([...all.keys()]).toEqual([1, 3]);
    expect(all.get(3)).toEqual({ id: "c", page: 1, latex: "z=3" });
    expect(nextNumber(all.keys())).toBe(4);
    expect(nextNumber([])).toBe(1);
  });
  it("mean the equation on this page when a page was copied", () => {
    expect(numberedIn(pages, 0).get(1)?.id).toBe("a");
    expect(numberedIn(pages, 1).get(1)?.id).toBe("e");
  });
  it("are found in a text", () => {
    expect(mentions("מ-(1) ו-(12) נובע f(x), (100) ו-(a)").map((m) => m.n)).toEqual([1, 12]);
    expect(mentions("a (2)")).toEqual([{ n: 2, from: 2, to: 5 }]);
  });
  it("are written before the equation, and the operation after it", () => {
    const parts = { number: 2, from: String.raw`(1)-2\cdot (2)`, mark: String.raw`:\left(-2\right)` };
    const { full, tail } = dressed("x=1", parts);
    expect(full.endsWith(tail)).toBe(true);
    expect(dressed("x=1", {})).toEqual({ full: "x=1", tail: "x=1" });
    const width = (s: string) => latexToSvg(s, { fontSize: 20, color: "#000" }).width;
    expect(width(full)).toBeGreaterThan(width(tail));
    expect(width(tail)).toBeGreaterThan(width("x=1"));
    for (const mark of [String.raw`\sqrt{\ \ }`, String.raw`(\ \ )^{2}`, String.raw`\ln`, String.raw`e^{(\ \ )}`, String.raw`\frac{d}{dx}`, String.raw`\int`]) expect(() => width(dressed("x=1", { mark }).full)).not.toThrow();
  });
});

it("the number that was written is read back", () => {
  expect(numbered(dressed("x=1", { number: 2 }).full)).toEqual({ n: "2", body: "x=1" });
  expect(numbered(dressed("(1)+x", {}).full)).toEqual({ n: undefined, body: "(1)+x" });
});
