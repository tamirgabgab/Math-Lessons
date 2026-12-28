import { describe, expect, it } from "vitest";
import { digits, firstXs, limitTable } from "./limitTable";
import { pointsIn } from "./values";

const r = String.raw;
describe("the table of a limit", () => {
  it("comes closer from both sides, with the limit in the middle", () => {
    const latex = r`\lim_{x\to 2}x^2`;
    expect(firstXs(latex)).toBe("1.9, 1.99, 1.999, 2.001, 2.01, 2.1");
    const t = limitTable(latex, "2.1, 1.99, 1.9, 2.01")!;
    expect(t.xs).toEqual(["x", "1.9", "1.99", "→ 2 ←", "2.01", "2.1"]);
    expect(t.ys).toEqual(["f(x)", "3.61", "3.9601", "4", "4.0401", "4.41"]);
    expect(t.look(true)).not.toContain("3.61");
    expect(t.look(false)).toContain("3.61");
  });
  it("one side, infinity and a sequence", () => {
    expect(firstXs(r`\lim_{x\to 0^{+}}\sqrt{x}`)).toBe("0.001, 0.01, 0.1");
    // the function has only one side there
    expect(limitTable(r`\lim_{x\to 0}\sqrt{x}`, "0.01, 0.0001")!.xs).toEqual(["x", "0 ←", "0.0001", "0.01"]);
    expect(limitTable(r`\lim_{x\to-\infty}\frac{1}{x}`, "-100, -10")!.xs.slice(0, 3)).toEqual(["x", "-10", "-100"]);
    const t = limitTable(r`\lim_{n\to\infty}\frac{2n+1}{n+3}=2`, firstXs(r`\lim_{n\to\infty}\frac{2n+1}{n+3}=2`))!;
    expect(t.ys.slice(1)).toEqual(["1.615385", "1.951456", "1.995015", "1.9995", "2"]);
  });
  it("a limit that doesn't exist, and an infinite one", () => {
    expect(limitTable(r`\lim_{x\to 0}\frac{|x|}{x}`, "-0.1, 0.1")!.ys).toEqual(["f(x)", "-1", "אין", "1"]);
    expect(limitTable(r`\lim_{x\to 0}\frac{1}{x^2}`, "-0.0001, 0.0001")!.ys).toEqual(["f(x)", "10⁸", "∞", "10⁸"]);
  });
  it("refuses what isn't on the way", () => {
    const latex = r`\lim_{x\to 2}x^2`;
    expect(limitTable(latex, " ")).toBeNull();
    expect(() => limitTable(latex, "1.9, 2")).toThrow("הנקודה עצמה");
    expect(() => limitTable(latex, "1.99999999")).toThrow("קרוב מדי");
    expect(() => limitTable(r`\lim_{x\to\infty}\frac{1}{x}`, "-3")).toThrow("לא בדרך");
    expect(() => limitTable(r`\lim_{n\to\infty}\frac{1}{n}`, "1.5")).toThrow("טבעי");
    expect(() => limitTable(r`\lim_{x\to 0^{+}}\sqrt{x}`, "-1")).toThrow("לא בצד");
    expect(() => firstXs("x+1")).toThrow("גבול");
  });
  it("gives a graph only the points that were uncovered", () => {
    const { latex } = limitTable(r`\lim_{x\to 2}\frac{x^2-4}{x-2}`, "1.9, 1.99")!;
    expect(pointsIn(latex, [{ x: "1.9", y: "?" }, { x: "1.99", y: "3.99" }, { x: "→ 2 ←", y: "4" }])).toEqual([{ x: 1.99, y: 3.99 }]);
  });
  it("writes numbers shortly", () => {
    expect([0.5000000417, 2.5e8, -1e-7, 0, NaN].map(digits)).toEqual(["0.5", "2.5·10⁸", "-10⁻⁷", "0", "—"]);
  });
});
