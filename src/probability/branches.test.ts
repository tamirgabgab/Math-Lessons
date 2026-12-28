import { describe, expect, it } from "vitest";
import { branchesTex, canPick, toggled, type Branch } from "./branches";
import { broken } from "../steps/broken";
import { buildTree } from "./tree";

const r = String.raw;
const tree = (labels: [string, string][], probs: string[]): Branch[] => {
  const [[a, b], [c, d]] = labels;
  return [["0", a], ["0.0", c], ["0.1", d], ["1", b], ["1.0", c], ["1.1", d]].map(([path, label], i) => ({ path, label, prob: probs[i] }));
};
const T = tree([["A", "A'"], ["B", "B'"]], ["0.3", "0.6", "0.4", "0.7", "0.2", "0.8"]);

describe("a probability from the branches", () => {
  it("an event with a line above it, or in Hebrew, is written as LaTeX also when it's the sum of all its branches", () => {
    const words = tree([["A", "A'"], ["חולה", "B\u0304"]], ["0.3", "0.6", "0.4", "0.7", "0.2", "0.8"]);
    expect(branchesTex(words, ["0.0", "1.0"], null)).toMatch(/^P\(\\text\{חולה\}\)=/);
    expect(branchesTex(words, ["0.1"], ["0.1", "1.1"])).toMatch(/^P\(A\\mid \\overline\{B\}\)=/);
  });
  it("one path is a product", () => {
    expect(branchesTex(T, ["0.0"], null)).toBe(r`P(A\cap B)=0.3\cdot 0.6=0.18`);
    expect(branchesTex(T, ["1"], null)).toBe("P(A')=0.7");
  });
  it("several paths are a sum, with the name of the event when they are all of it", () => {
    expect(branchesTex(T, ["0.0", "1.0"], null)).toBe(r`P(B)=0.3\cdot 0.6+0.7\cdot 0.2=0.32`);
    expect(branchesTex(T, ["0.0", "1.1"], null)).toBe(r`P(A\cap B)+P(A'\cap B')=0.3\cdot 0.6+0.7\cdot 0.8=0.74`);
  });
  it("a condition is a quotient", () => {
    expect(branchesTex(T, ["0.0"], ["0.0", "1.0"])).toBe(r`P(A\mid B)=\frac{0.3\cdot 0.6}{0.3\cdot 0.6+0.7\cdot 0.2}=\frac{0.18}{0.32}=0.5625`);
    expect(branchesTex(T, ["0.0"], ["0"])).toBe(r`P(B\mid A)=\frac{0.3\cdot 0.6}{0.3}=\frac{0.18}{0.3}=0.6`);
  });
  it("fractions, letters and Hebrew names", () => {
    const F = tree([["אדום", "כחול"], ["אדום", "כחול"]], ["2/5", "1/4", "3/4", "3/5", "p", "1-p"]);
    expect(branchesTex(F, ["0.0"], null)).toBe(r`P(\text{אדום},\ \text{אדום})=\frac{2}{5}\cdot \frac{1}{4}=\frac{1}{10}`);
    expect(branchesTex(F, ["1.1"], null)).toBe(r`P(\text{כחול},\ \text{כחול})=\frac{3}{5}\cdot \left(1-p\right)`);
  });
  it("an expression and a name keep their meaning in LaTeX", () => {
    const one = (label: string, prob: string) => branchesTex(tree([[label, "A'"], ["B", "B'"]], [prob, "0.5", "0.5", "0.5", "0.5", "0.5"]), ["0.0"], null);
    expect(one("A", "1-p/2")).toBe(r`P(A\cap B)=\left(1-p/2\right)\cdot 0.5`);
    expect(one("A", "(1 - p)/2")).toBe(r`P(A\cap B)=\frac{1-p}{2}\cdot 0.5`);
    expect(one("A", "2p/3")).toBe(r`P(A\cap B)=\frac{2p}{3}\cdot 0.5`);
    expect(one("50%", "0.5")).toBe(r`P(\text{50}\%\cap B)=0.5\cdot 0.5=0.25`);
    expect(broken({ steps: ["50%", "R&B", "A#", "$5", "{1,2}", "A_1", "a\\b"].map((label) => ({ latex: one(label, "0.5") })) })).toEqual([]);
  });
  it("a probability that is missing or zero", () => {
    expect(() => branchesTex(tree([["A", "A'"], ["B", "B'"]], ["0.3", "", "0.4", "0.7", "0.2", "0.8"]), ["0.0"], null)).toThrow("ערוך ציור");
    expect(() => branchesTex(tree([["A", "A'"], ["B", "B'"]], ["0", "0.6", "0.4", "1", "0.2", "0.8"]), ["0.0"], ["0"])).toThrow("0");
  });
  it("a branch has everything that is after it", () => {
    expect(toggled(T, ["0.0", "1.0"], "0")).toEqual(["0", "1.0"]);
    expect(toggled(T, ["0"], "0.1")).toEqual(["0.1"]);
    expect(toggled(T, ["0.1"], "0.1")).toEqual([]);
    expect([canPick("0.1", ["0"]), canPick("0", ["0.1"]), canPick("1", null)]).toEqual([true, false, true]);
  });
  it("the drawing keeps the branches", () => {
    const lines = buildTree({ stages: [["A", "A'"], ["B", "B'"]], probs: { "0": "0.3" }, direction: "rtl", showProducts: false }).flatMap((s) => (s.customData?.branch ? [s.customData.branch as Branch] : []));
    expect(lines).toHaveLength(6);
    expect(lines.find((b) => b.path === "0")).toEqual({ path: "0", label: "A", prob: "0.3" });
  });
});
