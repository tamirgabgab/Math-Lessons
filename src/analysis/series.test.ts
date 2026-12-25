import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { analyseRecursion, analyseSequence, analyseSeries, readTerm, type Verdict } from "./series";

const r = String.raw;
const valid = (answers: { answer: string }[]) => {
  for (const { answer } of answers) {
    expect(answer).not.toMatch(/NaN|undefined|Infinity/);
    for (const latex of mathFragments(parseParagraph(answer))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
  }
};

describe("series", () => {
  const CASES: [string, number, Verdict, string?][] = [
    [r`\frac{n!}{n^n}`, 1, "converges", "ratio"],
    [r`\frac{(-1)^n}{n}`, 1, "conditional", "leibniz"],
    [r`\frac{1}{n \ln n}`, 2, "diverges", "integral"],
    [r`\frac{1}{n \ln^2 n}`, 2, "converges", "integral"],
    [r`\frac{1}{n^2}`, 1, "converges", "p"],
    [r`\frac{1}{n}`, 1, "diverges", "p"],
    [r`\frac{1}{\sqrt{n}}`, 1, "diverges", "p"],
    [r`\frac{n+1}{n^3-2}`, 2, "converges", "limit-compare"],
    [r`\frac{n^2+1}{n^3+n}`, 1, "diverges", "limit-compare"],
    [r`\frac{n}{n+1}`, 1, "diverges", "need"],
    [r`\left(1+\frac{1}{n}\right)^n`, 1, "diverges", "need"],
    [r`\left(\frac{1}{2}\right)^n`, 0, "converges", "geo"],
    [r`3\left(-\frac{1}{2}\right)^n`, 0, "absolute", "geo"],
    [r`2^n`, 0, "diverges", "geo"],
    [r`\left(\frac{n}{2n+1}\right)^n`, 1, "converges", "root"],
    [r`\left(\frac{n}{n+1}\right)^{n^2}`, 1, "converges", "root"],
    [r`\frac{2^n}{n!}`, 0, "converges", "ratio"],
    [r`\frac{(2n)!}{(n!)^2}`, 1, "diverges", "need"],
    [r`\frac{(n!)^2}{(2n)!}`, 1, "converges", "ratio"],
    [r`\frac{n^3}{3^n}`, 1, "converges", "ratio"],
    [r`\frac{\ln n}{n^2}`, 1, "converges", "compare"],
    [r`\frac{\ln n}{n}`, 1, "diverges", "compare"],
    [r`\frac{1}{\ln n}`, 2, "diverges", "compare"],
    [r`\frac{\sin n}{n^2}`, 1, "absolute", "compare"],
    [r`\frac{\sin n}{n}`, 1, "conditional", "dirichlet"],
    [r`\frac{\cos(\pi n)}{\sqrt{n}}`, 1, "conditional", "leibniz"],
    [r`\sin n`, 1, "diverges", "need"],
    [r`1-\cos\frac{1}{n}`, 1, "converges", "limit-compare"],
    [r`\sin\frac{1}{n}`, 1, "diverges", "limit-compare"],
    [r`\frac{(-1)^n}{n^2}`, 1, "absolute", "p"],
    [r`(-1)^n \frac{n}{n+1}`, 1, "diverges", "need"],
    [r`e^{-\sqrt{n}}`, 1, "converges", "compare"],
    [r`\sqrt{n+1}-\sqrt{n}`, 1, "diverges", "limit-compare"],
    [r`(-1)^n(\sqrt{n+1}-\sqrt{n})`, 1, "conditional", "leibniz"],
    // the sign alternates but the size doesn't decrease: this one really diverges
    [r`\frac{(-1)^n}{\sqrt{n}+(-1)^n}`, 2, "unknown"],
    [r`\frac{1}{n^2\sin^2 n}`, 1, "unknown"],
    [r`\frac{\sin(n^2)}{n}`, 1, "unknown"],
    [r`\frac{\ln n}{n}(-1)^n`, 1, "conditional", "leibniz"],
  ];
  it.each(CASES)("%s from %i: %s", (latex, from, verdict, test) => {
    const result = analyseSeries(readTerm(latex), from);
    expect(result.verdict, JSON.stringify(result.answers.map((a) => a.answer), null, 1)).toBe(verdict);
    if (test) expect(result.answers.map((a) => a.id)).toContain(test);
    valid(result.answers);
  });

  it("shows the computation", () => {
    const text = (latex: string, from: number, id: string) => analyseSeries(readTerm(latex), from).answers.find((a) => a.id === id)!.answer;
    expect(text(r`\frac{n!}{n^n}`, 1, "ratio")).toContain(r`=\frac{1}{e}<1`);
    expect(text(r`3\left(-\frac{1}{2}\right)^n`, 0, "geo")).toContain("=2$");
    expect(text(r`\frac{1}{n \ln n}`, 2, "ratio")).toContain("אין מסקנה");
    expect(text(r`\frac{(-1)^n}{n}`, 1, "p")).toContain(r`|a_n|=\frac{1}{n}`);
  });

  it("explains a bad start and a wrong letter", () => {
    expect(() => analyseSeries(readTerm(r`\frac{1}{\ln n}`), 1)).toThrow(/n=1/);
    expect(() => readTerm("x^2")).toThrow(/במשתנה n/);
  });
});

describe("sequences", () => {
  it("limit and monotonicity", () => {
    const s = analyseSequence(readTerm(r`\frac{2n+1}{n+3}`), 1);
    expect(s.limit).toBeCloseTo(2, 10);
    expect(s.answers[1].answer).toContain("עולה");
    expect(analyseSequence(readTerm(r`(-1)^n`), 1).answers[2].answer).toContain("לא קיים");
    valid(s.answers);
  });
  it("recursion", () => {
    const s = analyseRecursion(readFunctionOfA(r`\sqrt{2+a}`), 1);
    expect(s.limit).toBeCloseTo(2, 9);
    expect(s.answers.find((a) => a.id === "candidates")!.answer).toContain(r`L=\sqrt{2+L}`);
    valid(s.answers);
  });
});

import { parseExpr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
const readFunctionOfA = (latex: string) => parseExpr(latexToGgb(latex).ggb);
