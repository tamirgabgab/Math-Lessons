import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import { solveSum } from "./sigma";
import { solveProgression } from "./solve";

const r = String.raw;

describe("from which n", () => {
  it.each([
    ["arith", "a_1=3; d=4", "S_n>100", r`n\ge 7`],
    ["arith", "a_1=50; d=-3", "S_n>=300", r`8\le n\le 26`],
    ["arith", "a_1=5; d=2", "S_n<0", r`n\in\varnothing`],
    ["arith", "a_1=1; d=1; S_n>1000000", "", r`n\ge 1414`],
    ["geo", "a_1=100; q=1/2", "a_n<0.01", r`n\ge 15`],
    ["geo", "a_1=-2; q=3", "a_n<-500", r`n\ge 7`],
    ["geo", "a_3=12; a_5=48; q>0", "S_n>5000", r`q=2,\ S_{n}>5000:\ n\ge 11`],
    ["inf", "S=12; a_2=3", "S_n>0.99S", r`n\ge 7`],
  ] as const)("%s: %s, %s", (kind, givens, asks, answer) => {
    const s = solveProgression(kind, givens, asks);
    expect(s.verified).toBe(true);
    expect(broken(s)).toEqual([]);
    expect(s.answer).toContain(answer);
  });
  it("a given that isn't an equality chooses the sequence", () => expect(solveProgression("geo", "a_3=12; a_5=48; q>0", "").found).toHaveLength(1));
  it("says what it can't read", () => expect(() => solveProgression("arith", "a_1=3; d=4", "a_n+S_n>5")).toThrow("אי־שוויון"));
});

describe("Σ that ends", () => {
  it.each([
    [r`\sum_{k=1}^{20}(3k-1)`, "610"],
    [r`\sum_{k=1}^{n}k^2`, r`\frac{n \left(n+1\right) \left(2 n+1\right)}{6}`],
    [r`\sum_{k=1}^{n}(2k-1)`, "n^{2}"],
    [r`\sum_{k=1}^{n}3\cdot 2^{k-1}`, r`3\left(2^{n}-1\right)`],
    [r`\sum_{i=1}^{n}(2^i+i)`, r`2\cdot 2^{n}+\frac{n^{2}+n-4}{2}`],
    [r`\sum_{k=5}^{30}(k^2-k)`, "8970"],
    [r`\sum_{k=1}^{n}\frac{1}{k(k+1)}`, r`\frac{n}{n+1}`],
    [r`\sum_{k=1}^{50}\frac{1}{(2k-1)(2k+1)}`, r`\frac{50}{101}`],
    [r`\sum_{k=1}^{2n}k`, r`n \left(2 n+1\right)`],
    [r`\sum_{k=1}^{5}k!`, "153"],
  ])("%s", (latex, answer) => {
    const s = solveSum(latex);
    expect(s.verified).toBe(true);
    expect(broken(s)).toEqual([]);
    expect(s.answer).toBe(answer);
  });
  it("sends an infinite one to its own tool", () => expect(() => solveSum(r`\sum_{k=1}^{\infty}\frac1k`)).toThrow("מעבדת סדרות"));
});
