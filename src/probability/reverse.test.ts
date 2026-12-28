import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import type { Branch } from "./branches";
import { coveredTree, reversed, stagesOf } from "./reverse";
import { treeBranches } from "./tree";

const r = String.raw;
const tree = (stages: string[][], probs: Record<string, string>): Branch[] => treeBranches(stages, probs).map(({ path, label }) => ({ path, label, prob: probs[path] ?? "" }));
const two = tree([["A", "Ā"], ["B", "B̄"]], { 0: "0.3", 1: "0.7", "0.0": "0.6", "0.1": "0.4", "1.0": "0.2", "1.1": "0.8" });

describe("a tree in another order", () => {
  it("first B and then A, with the way of every probability", () => {
    const { stages, probs, lines } = reversed(two, 1);
    expect(stages).toEqual([["B", "B̄"], ["A", "Ā"]]);
    expect(probs).toEqual({ 0: "0.32", 1: "0.68", "0.0": "0.5625", "0.1": "0.4375", "1.0": "3/17", "1.1": "14/17" });
    expect(lines[0]).toEqual([r`P(B)=0.3\cdot 0.6+0.7\cdot 0.2=0.32`, r`P(\overline{B})=0.3\cdot 0.4+0.7\cdot 0.8=0.68`]);
    expect(lines[1][0]).toBe(r`P(A\mid B)=\frac{P(A\cap B)}{P(B)}=\frac{0.18}{0.32}=0.5625`);
    // not a short decimal: the fraction, and what it's about
    expect(lines[1][2]).toBe(r`P(A\mid \overline{B})=\frac{P(A\cap \overline{B})}{P(\overline{B})}=\frac{0.12}{0.68}=\frac{3}{17}\approx 0.1765`);
  });
  it("turning it twice gives the first tree", () => {
    const once = reversed(two, 1);
    expect(reversed(tree(once.stages, once.probs), 1).probs).toEqual(Object.fromEntries(two.map((b) => [b.path, b.prob])));
  });
  it("fractions stay fractions, and one of three stages comes to the start", () => {
    const stages = [["A", "A'"], ["B", "B'"], ["C", "C'"]];
    const probs: Record<string, string> = {};
    for (const b of treeBranches(stages, {})) { const last = b.indices[b.indices.length - 1]; const d = b.indices.reduce((s, i) => s + i, 2 + b.indices.length) - last; probs[b.path] = last ? `${d - 1}/${d}` : `1/${d}`; }
    const once = reversed(tree(stages, probs), 2);
    expect(once.stages).toEqual([["C", "C'"], ["A", "A'"], ["B", "B'"]]);
    expect(Object.values(once.probs).every((p) => /^\d+\/\d+$/.test(p))).toBe(true);
    expect(once.lines.map((l) => l.length)).toEqual([2, 4, 8]);
    expect(once.lines[2][0]).toContain(r`P(B\mid A\cap C)=\frac{P(A\cap B\cap C)}{P(A\cap C)}`);
    // every path has the same probability in both trees
    const value = (list: Record<string, string>, path: string) => path.split(".").reduce((v, _, i, all) => { const [n, d] = list[all.slice(0, i + 1).join(".")].split("/").map(Number); return (v * n) / d; }, 1);
    for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) expect(value(once.probs, `${c}.${a}.${b}`)).toBeCloseTo(value(probs, `${a}.${b}.${c}`), 12);
  });
  it("the same name in two stages gets the number of its draw", () => {
    const balls = tree([["אדום", "כחול"], ["אדום", "כחול"]], { 0: "3/5", 1: "2/5", "0.0": "1/2", "0.1": "1/2", "1.0": "3/4", "1.1": "1/4" });
    const { stages, probs, lines } = reversed(balls, 1);
    expect(stages).toEqual([["אדום₂", "כחול₂"], ["אדום₁", "כחול₁"]]);
    expect(probs[0]).toBe("3/5");
    expect(lines[1][0]).toBe(r`P(\text{אדום}_{1}\mid \text{אדום}_{2})=\frac{P(\text{אדום}_{1},\ \text{אדום}_{2})}{P(\text{אדום}_{2})}=\frac{3/10}{3/5}=\frac{1}{2}`);
  });
  it("a name that doesn't end in a letter gets a small number too", () => {
    const named = (a: string, b: string) => reversed(tree([[a, b], [a, b]], { 0: "1/2", 1: "1/2", "0.0": "1/2", "0.1": "1/2", "1.0": "1/2", "1.1": "1/2" }), 1);
    expect(named("A", "A'").stages[0]).toEqual(["A₂", "A'₂"]);
    expect(named("6", "לא 6").stages[0]).toEqual(["6₂", "לא 6₂"]);
    expect(named("B", "B̄").lines[0][1]).toContain(r`\overline{B}_{2}`);
  });
  it("a rare event keeps its digits, and nothing false is written after rounding", () => {
    const test = reversed(tree([["חולה", "בריא"], ["+", "-"]], { 0: "0.0015", 1: "0.9985", "0.0": "0.985", "0.1": "0.015", "1.0": "0.025", "1.1": "0.975" }), 1);
    expect(test.lines[1][0]).toMatch(/=\\frac\{0\.0014775\}\{0\.02644\}(=\\frac\{\d+\}\{\d+\})?\\approx 0\.0559$/);
    expect(test.lines[1][2]).toMatch(/\\approx 0\.0000231$/);
  });
  it("long decimals stay exact, and the drawing shows them short", () => {
    const stages = [["A", "A'"], ["B", "B'"], ["C", "C'"]];
    const probs: Record<string, string> = {};
    treeBranches(stages, {}).forEach((b, i, all) => { probs[b.path] = b.indices[b.indices.length - 1] ? String(Number((1 - Number(probs[all[i - 1].path])).toFixed(4))) : `0.${1237 + 531 * i}`; });
    const once = reversed(tree(stages, probs), 2);
    expect(() => reversed(tree(once.stages, once.probs), 1)).not.toThrow();
    const sum = (path: string) => [0, 1].reduce((v, i) => { const [n, d = 1] = once.probs[`${path}${i}`].split("/").map(Number); return v + n / d; }, 0);
    for (const path of ["", "0.", "1.1."]) expect(sum(path)).toBeCloseTo(1, 12);
    const covers = coveredTree(once, { direction: "rtl", showProducts: true }).flatMap((s) => (s.customData?.cover as string) ?? []);
    expect(covers.every((c) => c.length <= 11)).toBe(true);
    expect(covers[0]).toMatch(/^≈ 0\.\d{4}$/);
  });
  it("a tree that lost a branch isn't turned", () => {
    expect(() => reversed(two.filter((b) => b.path !== "1.1"), 1)).toThrow("חסרים ענפים");
  });
  it("says why a tree can't be turned", () => {
    const change = (path: string, prob: string) => two.map((b) => (b.path === path ? { ...b, prob } : b));
    expect(() => reversed(change("0.0", ""), 1)).toThrow("אין הסתברות");
    expect(() => reversed(change("0.0", "p"), 1)).toThrow("מספרים");
    expect(() => reversed(change("0.0", "0.5"), 1)).toThrow("ולא 1");
    expect(() => reversed(tree([["A", "Ā"], ["B", "B̄"]], { 0: "0.3", 1: "0.7", "0.0": "0", "0.1": "1", "1.0": "0", "1.1": "1" }), 1)).toThrow("היא 0");
  });
  it("the drawing covers every probability and keeps the lines of each stage once", () => {
    const covered = coveredTree(reversed(two, 1), { direction: "ltr", showProducts: true }).filter((s) => s.customData?.cover);
    expect(covered.map((s) => [s.customData!.stage, s.customData!.cover])).toEqual([[0, "0.32"], [0, "0.68"], [1, "0.5625"], [1, "0.4375"], [1, "3/17"], [1, "14/17"], [1, "= 0.18"], [1, "= 0.14"], [1, "= 0.12"], [1, "= 0.56"]]);
    expect(covered.every((s) => s.type === "text" && s.text === "?")).toBe(true);
    expect(covered.filter((s) => s.customData!.lines).map((s) => s.customData!.lines.length)).toEqual([2, 4]);
    expect(stagesOf(two)).toEqual([["A", "Ā"], ["B", "B̄"]]);
  });
  it("every line can be drawn", () => {
    expect(broken({ steps: reversed(two, 1).lines.flat().map((latex) => ({ latex, text: "" })) })).toEqual([]);
  });
});
