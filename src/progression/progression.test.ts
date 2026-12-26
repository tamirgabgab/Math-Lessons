import { describe, expect, it } from "vitest";
import { fromRule, fromSum, fromTerm, threeTerms } from "./kinds";
import { solveProgression } from "./solve";

const r = String.raw;
const all = (steps: { latex?: string; text?: string; why?: string }[]) => steps.map((s) => `${s.why ?? ""} ${s.latex ?? s.text}`).join("\n");

describe("from data to a₁ and d or q", () => {
  it.each([
    ["arith", "a_3=7; S_10=120", "a_20; S_15", [[3, 2]], r`a_{20}=41,\ S_{15}=255`],
    ["arith", "a3=7, S10=120", "", [[3, 2]], ""],
    ["arith", "a_2+a_5=20; a_3*a_4=96", "a_n", [[0, 4], [20, -4]], r`a_{n}=4 n-4`],
    ["arith", "a_1=3; d=4; a_n=83", "S_n", [[3, 4, 21]], r`S_{n}=903`],
    ["arith", "a_1=2; a_n=50; S_n=338", "", [[2, 4, 13]], ""],
    ["arith", "d=3; a_n=32; S_n=187", "", [[2, 3, 11]], ""],
    ["arith", "a_4=3a_1; S_6=54", "S_20-S_9", [[3.375, 2.25]], r`\frac{3069}{8}`],
    ["geo", "a_2=6; a_5=48", "a_10; S_8", [[3, 2]], r`a_{10}=1536,\ S_{8}=765`],
    ["geo", "S_3=21; S_6=189", "a_n", [[3, 2]], r`a_{n}=3\cdot 2^{n-1}`],
    ["geo", "a_1=3; S_3=21", "", [[3, -3], [3, 2]], ""],
    ["geo", "a_1+a_3=10; a_2+a_4=20", "", [[2, 2]], ""],
    ["geo", "S_6=9S_3; a_1=2", "", [[2, 2]], ""],
    ["geo", "a_2 a_4=36; a_3+a_5=60", "", [[2 / 3, -3], [2 / 3, 3]], ""],
    ["geo", "a_1=3; q=2; a_n=384", "S_n", [[3, 2, 8]], r`S_{n}=765`],
    ["geo", "a_1=5; a_n=1280; S_n=2555", "", [[5, 2, 9]], ""],
    ["geo", "q=2; a_n=96; S_n=189", "", [[3, 2, 6]], ""],
    ["inf", "S=12; a_2=3", "a_5", [[6, 0.5]], r`\frac{3}{8}`],
    ["inf", "S=6; R=12", "", [[3, 0.5]], ""],
    ["inf", "E=4; O=12", "S", [[32 / 3, 1 / 3]], "S=16"],
    ["inf", "S=4; a_1+a_2=3", "", [[6, -0.5], [2, 0.5]], ""],
  ] as const)("%s: %s", (kind, givens, asks, found, answer) => {
    const s = solveProgression(kind, givens, asks);
    expect(s.verified).toBe(true);
    expect(s.found).toHaveLength(found.length);
    s.found.forEach((c, i) => {
      expect(c.a1).toBeCloseTo(found[i][0], 8);
      expect(c.step).toBeCloseTo(found[i][1], 8);
      if (found[i].length > 2) expect(c.n).toBe(found[i][2]);
    });
    expect(s.answer).toContain(answer);
  });
  it("uses one datum when it is enough", () => {
    expect(solveProgression("arith", "a_5=10", "S_9").answer).toBe("S_{9}=90");
    expect(() => solveProgression("arith", "a_5=10", "S_8")).toThrow("חסר נתון");
  });
  it("rejects a ratio that doesn't converge, and a number of terms that isn't whole", () => {
    const s = solveProgression("inf", "S=-3; a_1=3", "");
    expect(s.answer).toBe("אין סדרה כזאת");
    expect(all(s.steps)).toContain("נפסל");
    expect(solveProgression("arith", "a_1=3; d=2; S_n=300", "").answer).toBe("אין סדרה כזאת");
  });
  it("says what it can't read", () => {
    expect(() => solveProgression("arith", "", "")).toThrow("חסרים נתונים");
    expect(() => solveProgression("arith", "S=10; a_1=3", "")).toThrow("אינסופית");
    expect(() => solveProgression("geo", "d=2; a_1=3", "")).toThrow("מנה q");
    expect(() => solveProgression("arith", "a_3; S_4=3", "")).toThrow("שוויון");
  });
});

describe("three terms", () => {
  it("finds the unknown and rejects a zero term", () => {
    expect(threeTerms("arith", ["x+1", "3x-1", "4x"]).answer).toBe("x=3");
    const s = threeTerms("geo", ["x", "2x", "x^2+3x"]);
    expect(s.answer).toBe("x=1");
    expect(all(s.steps)).toContain("נפסל");
    expect(threeTerms("geo", ["2", "6", "18"]).answer).toBe("q=3");
    expect(threeTerms("arith", ["2", "6", "18"]).answer).toBe("לא");
  });
});

describe("from a formula", () => {
  it("decides if a_n is arithmetic or geometric", () => {
    expect(fromTerm("3n+2").answer).toBe("d=3");
    expect(fromTerm(r`\frac{3^{n+1}}{2^n}`).answer).toBe(r`q=\frac{3}{2}`);
    expect(fromTerm("n^2+1").answer).toContain("לא חשבונית");
    expect(all(fromTerm(r`2^{n+1}`).steps)).toContain("2^{n+2}");
  });
  it("finds a_n from S_n, and notices a first term that doesn't fit", () => {
    expect(fromSum("n^2+3n").answer).toBe("a_{n}=2 n+2");
    expect(fromSum("3^n-1").answer).toBe(r`a_{n}=2 \cdot 3^{n-1}`);
    expect(fromSum("2n^2-n+1").answer).toContain("cases");
    for (const s of ["n^2+3n", "3^n-1", "2n^2-n+1", r`5\cdot 2^n`]) expect(fromSum(s).verified).toBe(true);
  });
  it("solves a rule with an auxiliary sequence", () => {
    const s = fromRule("2a_n+3", "1");
    expect(s.verified).toBe(true);
    expect(s.answer).toContain(r`a_{n}=4 \cdot 2^{n-1}-3`);
    expect(s.answer).toContain("S_{n}=4");
    expect(fromRule(r`\frac{1}{2}a_n+3`, "10").verified).toBe(true);
    expect(fromRule(r`\frac{a_n}{1+2a_n}`, "1").answer).toBe(r`a_{n}=\frac{1}{2 n-1}`);
    expect(fromRule("a_n+4", "3").answer).toBe("a_{n}=4 n-1");
    expect(() => fromRule(r`\frac{2a_n}{1+a_n}`, "3")).toThrow("b_{n+1}=(1/2)b_n+(1/2)");
    expect(() => fromRule("a_n^2", "3")).toThrow(/[א-ת]/);
  });
});
