import { describe, expect, it } from "vitest";
import { solveBinomial, type BinomialAsk } from "./binomial";
import { readEvent, solveTable } from "./table";
import { solveDraws, solveStages, type DrawAsk } from "./tree";

const r = String.raw;
const groups = [{ name: "בנים", p: "0.4", q: "0.3" }, { name: "בנות", p: "", q: "0.5" }];
const stages = (goal: Parameters<typeof solveStages>[0]["goal"]) => solveStages({ groups, event: "משחקים", goal, which: 0 });
const BAG: DrawAsk = { colours: [{ name: "אדומים", count: "5" }, { name: "כחולים", count: "3" }, { name: "ירוקים", count: "2" }], draws: 3, back: false, goal: "exactly", k: 2 };
const binomial = (ask: Partial<BinomialAsk>) => solveBinomial({ goal: "exactly", n: "5", p: "0.3", k: "2", j: "1", q: "0.9", ...ask });

describe("a tree of two stages", () => {
  it.each([["total", "0.42"], ["bayes", "0.2857"], ["bayesNot", "0.4828"], ["both", "0.12"]] as const)("%s", (goal, answer) => {
    expect(stages(goal)).toMatchObject({ answer, verified: true });
  });
  it("keeps fractions exact, with three groups", () => {
    const s = solveStages({ groups: [{ name: "A", p: "1/2", q: "1/3" }, { name: "B", p: "1/3", q: "1/4" }, { name: "C", p: "", q: "1/5" }], event: "D", goal: "bayes", which: 2 });
    expect(s).toMatchObject({ answer: r`\frac{2}{17}`, verified: true });
  });
  it("checks the sum", () => {
    expect(() => solveStages({ groups: [{ ...groups[0] }, { ...groups[1], p: "0.7" }], event: "B", goal: "total", which: 0 })).toThrow("1");
  });
});

describe("drawing from a bag", () => {
  it.each<[Partial<DrawAsk>, string]>([
    [{}, r`\frac{5}{12}`],
    [{ goal: "least" }, r`\frac{1}{2}`],
    [{ goal: "allFirst" }, r`\frac{1}{12}`],
    [{ goal: "same" }, r`\frac{11}{120}`],
    [{ goal: "different" }, r`\frac{1}{4}`],
    [{ goal: "sameFirst" }, r`\frac{10}{11}`],
    [{ goal: "firstGiven" }, r`\frac{1}{6}`],
    [{ goal: "least", k: 1, back: true }, r`\frac{7}{8}`],
  ])("%o", (ask, answer) => {
    expect(solveDraws({ ...BAG, ...ask })).toMatchObject({ answer, verified: true });
  });
  it("refuses what can't be drawn", () => {
    expect(() => solveDraws({ ...BAG, draws: 4, goal: "different" })).toThrow("צבעים");
    expect(() => solveDraws({ ...BAG, k: 5 })).toThrow("בין 0");
  });
});

describe("a table from the data", () => {
  it.each([
    ["P(A)=0.6, P(B|A)=0.5, P(B|A')=0.25", "P(A|B)", r`P(A\mid B)=0.75`, false],
    ["P(A)=0.6,P(B)=0.5,P(A∪B)=0.8", "P(A|B')", r`P(A\mid \overline{B})=0.6`, true],
    ["P(A|B)=0.4, P(B|A)=0.5, P(A∪B)=0.7", "P(A∩B)", r`P(A\cap B)=0.2`, true],
    ["P(A|B)=0.8, P(A|B')=0.3, P(A)=0.5", "P(B|A)", r`P(B\mid A)=0.64`, false],
    ["P(B|A)=0.4,P(A&B')=0.3,P(B)=0.6", "P(AUB)", r`P(A\cup B)=0.9`, false],
  ])("%s", (data, ask, answer, free) => {
    const s = solveTable({ data, ask, independent: true });
    expect(s.verified).toBe(true);
    expect(s.answer).toContain(answer);
    expect(s.answer.includes("בלתי")).toBe(free);
  });
  it("reads events the way they are typed", () => {
    expect(readEvent(r`P\left(A\mid\overline{B}\right)`).latex).toBe(r`P(A\mid \overline{B})`);
    expect(() => readEvent("P(C)")).toThrow("לא הצלחתי");
  });
  it("says when the data isn't enough, or impossible", () => {
    expect(() => solveTable({ data: "P(A)=0.6", ask: "", independent: false })).toThrow("לא מספיקים");
    expect(() => solveTable({ data: "P(A)=0.3,P(A∩B)=0.5,P(B)=0.6", ask: "", independent: false })).toThrow("לא אפשריים");
    expect(() => solveTable({ data: "P(A)=0.3,P(A')=0.5,P(B)=0.6", ask: "", independent: false })).toThrow("סותרים");
  });
});

describe("binomial", () => {
  it.each<[Partial<BinomialAsk>, string]>([
    [{}, "0.3087"],
    [{ p: "1/3" }, r`\frac{80}{243}`],
    [{ goal: "least", k: "1" }, r`\approx 0.8319`],
    [{ goal: "most" }, r`\approx 0.8369`],
    [{ goal: "between", j: "4" }, r`\approx 0.4693`],
    [{ goal: "given", k: "3" }, r`\approx 0.196`],
    [{ goal: "findP", n: "2", q: "0.84" }, "p=0.6"],
    [{ goal: "ratio", k: "3", j: "2", q: "2" }, r`p=\frac{2}{3}`],
    [{ goal: "ratio", n: "4", k: "1", j: "3", q: "1/4" }, r`p=\frac{2}{3}`],
    [{ goal: "findN", p: "0.2", q: "0.95" }, "n=14"],
  ])("%o", (ask, answer) => {
    expect(binomial(ask)).toMatchObject({ answer, verified: true });
  });
  it("explains a wrong number", () => {
    expect(() => binomial({ k: "7" })).toThrow("בין 0 ל-5");
    expect(() => binomial({ p: "1.2" })).toThrow("בין 0 ל-1");
  });
});
