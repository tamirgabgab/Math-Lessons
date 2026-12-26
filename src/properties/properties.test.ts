import { describe, expect, it } from "vitest";
import { evaluate, parseExpr } from "../investigate/expr";
import { drawSim } from "../sim";
import { latexToGgb } from "../solve/latexToGgb";
import { broken } from "../steps/broken";
import { readGiven, type Answer } from "./base";
import { compose, injective, inverse, parity, period, range } from "./tasks";

const r = String.raw;
const words = (s: Answer) => s.steps.map((x) => `${x.why ?? ""} ${x.latex ?? x.text ?? ""}`).join("\n");
const fine = (s: Answer) => {
  expect(s.verified).toBe(true);
  expect(broken(s)).toEqual([]);
  expect(s.sketch.length).toBeGreaterThan(3);
  return s;
};
const f = (latex: string, domain = "") => readGiven(latex, domain);
const run = (latex: string, x: number) => evaluate(parseExpr(latexToGgb(latex).ggb), { x });

describe("the image", () => {
  it.each<[string, string, string]>([
    ["x^2-4x+1", "", r`y\ge -3`],
    ["x^2-4x+1", "-1<x≤5", r`-3\le y\le 6`],
    [r`\frac{x}{x^2+1}`, "", r`-\frac{1}{2}\le y\le \frac{1}{2}`],
    [r`\frac{2x+1}{x-3}`, "", r`y\ne 2`],
    ["e^x+1", "", "y>1"],
    ["x^3-x", "", r`y\in\mathbb{R}`],
    [r`2\sin x+1`, "", r`-1\le y\le 3`],
  ])("%s on (%s)", (latex, domain, answer) => {
    expect(fine(range(f(latex, domain))).answer).toContain(answer);
  });
});

describe("one to one, and the inverse", () => {
  it("decides, and gives a counterexample that is really one", () => {
    expect(words(fine(injective(f("x^3+x"))))).toContain("חד־חד־ערכית");
    const s = fine(injective(f("x^2")));
    expect(words(s)).toContain("דוגמה נגדית");
    expect(s.smaller).toEqual(expect.arrayContaining(["x≥0"]));
  });
  it.each<[string, string, number[]]>([
    [r`\frac{2x+1}{x-3}`, "", [-2, 0, 5]],
    ["x^2-4x+1", "x≤2", [-1, 0, 2]],
    ["x^2-4x+1", "x≥2", [2, 3, 7]],
    [r`\frac{e^x-e^{-x}}{2}`, "", [-1, 0, 2]],
    [r`\frac{2^x-1}{2^x+1}`, "", [-1, 0, 2]],
    [r`\sin x`, "π/2≤x≤3π/2", [1.7, 3, 4.6]],
    [r`\frac{x}{\sqrt{x^2+1}}`, "", [-2, 0, 1]],
    [r`\sqrt{9-x^2}`, "0≤x≤3", [0, 1, 3]],
    ["(x-1)^3", "", [2, 3]],
  ])("the inverse of %s on (%s) brings every number back", (latex, domain, xs) => {
    const s = fine(inverse(f(latex, domain)));
    const back = s.answer!.split("=")[1].split(r`,\quad`)[0];
    for (const x of xs) expect(run(back, run(latex, x)), `${back} at ${x}`).toBeCloseTo(x, 6);
  });
  it("says when there is an inverse without a formula, and when there is none", () => {
    expect(inverse(f("x^3+x")).answer).toContain("בלי נוסחה");
    const s = inverse(f(r`\sin x`));
    expect(s.answer).toContain("אין פונקציה הפוכה");
    expect(s.smaller).toContain("-π/2≤x≤π/2");
    // the offered domain works
    for (const d of s.smaller!) expect(inverse(f(r`\sin x`, d)).answer).toContain("arcsin");
  });
});

describe("composition", () => {
  it("writes both orders with their domains", () => {
    expect(fine(compose(f(r`f(x)=\sqrt x`), f("g(x)=1-x^2"))).answer).toBe(r`f\left(g(x)\right)=\sqrt{1-x^{2}}\ \ (-1\le x\le 1),\qquad g\left(f(x)\right)=1-x\ \ (x\ge 0)`);
    expect(fine(compose(f(r`f(x)=\frac{1}{x-1}`), f(r`g(x)=\frac1x`))).answer).toContain(r`\frac{x}{1-x}\ \ (x\ne 0,\ x\ne 1)`);
  });
  it("knows that the root of a square is an absolute value", () => {
    expect(fine(compose(f(r`f(x)=\sqrt x`), f("g(x)=x^2"))).answer).toContain(r`f\left(g(x)\right)=\left|x\right|`);
  });
  it("says when nothing can be composed", () => {
    expect(fine(compose(f(r`f(x)=\sqrt x`), f("g(x)=-1-x^2"))).answer).toContain(r`\varnothing`);
  });
});

describe("even, odd and periodic", () => {
  it.each<[string, string]>([
    ["x^4-3x^2", "זוגית"], ["x^3-x", "אי־זוגית"], [r`x\sin x`, "זוגית"], [r`\ln\frac{1-x}{1+x}`, "אי־זוגית"],
    [r`\frac{2^x-1}{2^x+1}`, "אי־זוגית"], ["x^2+x", "לא זוגית ולא אי־זוגית"], [r`\sqrt x`, "לא זוגית ולא אי־זוגית"], [r`\frac{1}{x-1}`, "לא זוגית ולא אי־זוגית"],
  ])("%s is %s", (latex, answer) => { expect(fine(parity(f(latex))).answer).toBe(answer); });
  it.each<[string, string]>([
    [r`\sin(2x)`, r`T=\pi`], [r`\sin^2 x`, r`T=\pi`], [r`|\sin x|`, r`T=\pi`], [r`\sin(2x)+\sin(3x)`, r`T=2 \pi`], [r`\sin(\pi x)`, "T=2"], [r`\tan(3x)`, r`T=\frac{\pi}{3}`],
    [r`x\sin x`, "לא מחזורית"], [r`\sin(x^2)`, "לא מחזורית"], [r`\sin x+\sin(\sqrt2 x)`, "לא מחזורית"], [r`\ln x`, "לא מחזורית"],
  ])("%s: %s", (latex, answer) => { expect(fine(period(f(latex))).answer).toBe(answer); });
});

describe("the simulation of a composition", () => {
  const facts = (state: object) => { const { view } = drawSim("compose", state as never, ["*"]); return { ...Object.fromEntries(view.facts.map((x) => [x.id, x.value])), note: view.note }; };
  it("follows x through both functions", () => {
    expect(facts({ x: 0 })).toMatchObject({ x: "0", inner: "4", outer: "2", note: undefined });
  });
  it("says where the way stops", () => {
    expect(facts({ x: 3 })).toMatchObject({ inner: "-5", outer: "לא מוגדר", note: expect.stringContaining("לא בתחום של f") });
    expect(facts({ g: r`g(x)=\ln x`, x: -1 }).note).toContain("לא בתחום של g");
  });
});
