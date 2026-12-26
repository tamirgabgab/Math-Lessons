import { describe, expect, it } from "vitest";
import { evaluate } from "../investigate/expr";
import { broken } from "../steps/broken";
import { derivativeOf, domain, termwise, type Answer } from "./domain";
import { EXAMPLES, FUNCTIONS, NUMBERS, RANGES, SUMS } from "./examples";
import { expand } from "./expand";
import { numberSum, sumOf } from "./sum";
import { readSeries, termTex } from "./term";
import { readRange, uniform } from "./uniform";

const r = String.raw;
const good = (a: Answer) => { expect(broken(a)).toEqual([]); expect(a.verified, a.question).toBe(true); expect(JSON.stringify([a.steps, a.answer])).not.toMatch(/NaN|undefined|Infinity/); return a; };
const all = (a: Answer) => a.steps.map((s) => `${s.why ?? ""} ${s.text ?? ""} ${s.latex ?? ""}`).join("\n");

describe("radius and interval", () => {
  it.each(EXAMPLES)("%s", (_, l, n) => { good(domain(readSeries(l, Number(n)))); });
  it.each([
    [r`\frac{(x-2)^n}{n3^n}`, 1, 3, r`\left[-1,5\right)`],
    [r`\frac{(-1)^nx^{2n+1}}{2n+1}`, 0, 1, r`\left[-1,1\right]`],
    [r`\frac{n!x^n}{n^n}`, 1, Math.E, r`\left(-e,e\right)`],
    [r`\left(\frac{n}{2n+1}\right)^nx^n`, 1, 2, r`\left(-2,2\right)`],
    [r`\frac{(2x-1)^n}{n^2}`, 1, 0.5, r`\left[0,1\right]`],
    [r`\frac{(2n)!}{(n!)^2}x^n`, 0, 0.25, r`\left[-\frac{1}{4},\frac{1}{4}\right)`],
    [r`\frac{x^n}{\ln n}`, 2, 1, r`\left[-1,1\right)`],
    [r`\frac{x^{2n}}{4^n}`, 0, 2, r`\left(-2,2\right)`],
    [r`\sum_{n=1}^{\infty}\frac{(-1)^{n+1}(x+1)^n}{\sqrt{n}2^n}`, 0, 2, r`\left(-3,1\right]`],
    [r`\frac{3^nx^{2n}}{n}`, 1, 1 / Math.sqrt(3), r`\left(-\frac{\sqrt{3}}{3},\frac{\sqrt{3}}{3}\right)`],
  ])("%s", (l, n, R, answer) => { const d = domain(readSeries(l, n)); good(d); expect(d.R).toBeCloseTo(R, 10); expect(d.answer).toBe(answer); });
  it("everywhere and only at the centre", () => {
    expect(domain(readSeries(r`\frac{(x-1)^n}{n!}`, 0)).answer).toBe(r`R=\infty`);
    expect(domain(readSeries("n!x^n", 0)).answer).toBe("R=0");
  });
  it("cancels while reading", () => {
    expect(termTex(derivativeOf(readSeries(r`\frac{x^n}{n!}`, 0)))).toBe(r`\frac{x^{n-1}}{\left(n-1\right)!}`);
    expect(termTex(readSeries(r`\frac{2n+2}{n+1}x^n`, 0))).toBe(r`2 x^{n}`);
  });
  it("says what isn't a power series", () => {
    for (const l of [r`\sin(nx)`, r`x^{n^2}`, r`x^n(1-x)^n`, r`\frac{1}{x^n}`, r`\frac{1}{n}`, r`x^2`]) expect(() => readSeries(l, 1), l).toThrow();
    expect(() => readSeries(r`\frac{x^n}{n}`, 0)).toThrow(/n=0/);
  });
});

it.each(EXAMPLES.filter(([, l]) => !l.startsWith("n!")))("term by term: %s", (_, l, n) => { good(termwise(readSeries(l, Number(n)))); });

describe("sums", () => {
  it.each(SUMS)("%s", (_, l, n) => { good(sumOf(readSeries(l, Number(n)))); });
  it.each([
    [r`nx^n`, 1, r`\frac{x}{\left(1-x\right)^{2}}`],
    [r`n^2x^n`, 1, r`\frac{x \left(1+x\right)}{\left(1-x\right)^{3}}`],
    [r`\frac{x^n}{n}`, 1, r`-\ln\left(1-x\right)`],
    [r`\frac{(x-2)^n}{3^n}`, 0, r`\frac{3}{5-x}`],
    [r`(n+1)\frac{x^n}{2^n}`, 0, r`\frac{4}{\left(2-x\right)^{2}}`],
    [r`\frac{n^2x^n}{n!}`, 0, r`\left(x^{2}+x\right) e^{x}`],
    [r`\frac{x^{2n}}{n}`, 1, r`-\ln\left(1-x^{2}\right)`],
    [r`x^{3n+1}`, 0, r`\frac{x}{1-x^{3}}`],
  ])("%s", (l, n, F) => { expect(good(sumOf(readSeries(l, n))).answer).toBe(F); });
  it.each([[r`\frac{nx^n}{n+1}`, 0], [r`\frac{x^{2n+1}}{2n+1}`, 0], [r`\frac{x^n}{(n+1)!}`, 0], [r`\frac{x^n}{(n+2)(n+1)}`, 0], [r`\frac{x^{2n}}{2n+1}`, 0], [r`\frac{(-1)^nx^{2n}}{(2n+1)!}`, 0], [r`\frac{x^{2n}}{(2n)!}`, 1], [r`(n^2+1)x^n`, 2], [r`\frac{(n+1)(-1)^nx^n}{n!}`, 0], [r`\frac{(x-1)^n}{n2^n}`, 1], [r`nx^{n-1}`, 1]] as [string, number][])("%s", (l, n) => { good(sumOf(readSeries(l, n))); });
  it("gives up where there is no formula", () => {
    for (const l of [r`\frac{x^n}{n^2}`, r`\frac{x^n}{\sqrt{n}}`, r`\frac{x^n}{n^2+1}`, r`\frac{x^n}{(3n)!}`, r`n!x^n`]) expect(() => sumOf(readSeries(l, 1)), l).toThrow(/אין|לא/);
  });
});

describe("sums of numbers", () => {
  it.each(NUMBERS)("%s", (_, l, n) => { good(numberSum(l, Number(n))); });
  it.each([
    [r`\frac{n}{2^n}`, 1, "=2"], [r`\frac{n^2}{3^n}`, 1, r`=\frac{3}{2}`], [r`\frac{(-1)^{n+1}}{n}`, 1, r`=\ln 2`],
    [r`\frac{(-1)^n}{2n+1}`, 0, r`=\frac{\pi}{4}`], [r`\frac{1}{n(n+1)2^n}`, 1, r`=1-\ln 2`], [r`\frac{n}{n!}`, 1, "=e"], [r`\frac{(-1)^n\pi^{2n}}{(2n)!}`, 0, "=-1"],
  ])("%s", (l, n, value) => { expect(good(numberSum(l, n)).answer.endsWith(value)).toBe(true); });
  it("says when there is nothing to do", () => {
    expect(() => numberSum(r`\frac{1}{n(n+1)}`, 1)).toThrow(/טלסקופי/);
    expect(() => numberSum(r`\frac{1}{n}`, 1)).toThrow(/מתבדר/);
    expect(() => numberSum(r`\frac{3^n}{n}`, 1)).toThrow(/מתבדר/);
  });
});

describe("expansions", () => {
  it.each(FUNCTIONS)("%s", (_, l, at) => { good(expand(l, Number(at))); });
  it.each([
    [r`\frac{1}{2+x}`, 0, r`\sum_{n=0}^{\infty}\frac{\left(-1\right)^{n} x^{n}}{2^{n+1}},\quad x\in\left(-2,2\right)`],
    [r`\arctan x`, 0, r`\sum_{n=0}^{\infty}\frac{\left(-1\right)^{n} x^{2 n+1}}{2 n+1},\quad x\in\left[-1,1\right]`],
    [r`xe^{-x^2}`, 0, r`\sum_{n=0}^{\infty}\frac{\left(-1\right)^{n} x^{2 n+1}}{n!},\quad x\in\mathbb{R}`],
    [r`\ln\frac{1+x}{1-x}`, 0, r`\sum_{n=0}^{\infty}\frac{2 x^{2 n+1}}{2 n+1},\quad x\in\left(-1,1\right)`],
    [r`\frac{1-\cos x}{x^2}`, 0, r`\sum_{n=1}^{\infty}\frac{\left(-1\right)^{n+1} x^{2 n-2}}{\left(2 n\right)!},\quad x\in\mathbb{R}`],
    [r`\ln x`, 2, r`\ln 2+\sum_{n=1}^{\infty}\frac{\left(-1\right)^{n+1} \left(x-2\right)^{n}}{2^{n} n},\quad x\in\left(0,4\right]`],
  ])("%s", (l, at, answer) => { expect(good(expand(l, at)).answer).toBe(answer); });
  it.each([[r`\frac{x}{(1-x)^2}`, 0], [r`\frac{1}{x}`, 1], [r`\frac{x^3}{1+x^2}`, 0], [r`\sqrt{4+x}`, 0], [r`2^x`, 0], [r`e^x`, 1], [r`\sin x`, Math.PI / 4], [r`\cos x`, Math.PI / 2], [r`\ln(x^2-5x+6)`, 0], [r`\sinh x`, 0], [r`\frac{1+x}{1+x^2}`, 0], [r`\frac{1}{1-x}+e^x`, 0], [r`\sin x\cos x`, 0], [r`\frac{e^x-1}{x}`, 0], [r`\frac{1}{(1+x)^3}`, 0], [r`\frac{2x+3}{(x-1)(x+2)}`, 0], [r`\frac{\ln(1+x)}{x}`, 0], [r`\frac{1}{x^2}`, -1], [r`\sqrt[3]{1+x}`, 0], [r`\frac{x-\arctan x}{x^3}`, 0]] as [string, number][])("%s around %f", (l, at) => { good(expand(l, at)); });
  it("gives up where there is no general term", () => {
    for (const l of [r`\tan x`, r`e^x\sin x`, r`\frac{1}{x}`, r`\ln x`, r`\sqrt{x}`, r`x^2+1`, r`3`, r`\frac{\cos x}{x}`]) expect(() => expand(l, 0), l).toThrow();
  });
});

describe("uniform convergence", () => {
  it.each(RANGES)("%s", (_, l, n, I) => { good(uniform(l, Number(n), readRange(I))); });
  it.each([
    [r`\frac{\sin(nx)}{n^2}`, 1, "R", "uniform"], [r`\frac{x^n}{n^2}`, 1, "[-1,1]", "uniform"], [r`x^n`, 0, "[0,1)", "not"], [r`x^n`, 0, "[-1/2,1/2]", "uniform"],
    [r`x^n(1-x)`, 0, "[0,1]", "not"], [r`x^n(1-x)^2`, 1, "[0,1]", "uniform"], [r`\frac{x}{1+n^2x^2}`, 1, "R", "not"], [r`\frac{(-1)^n}{n+x^2}`, 1, "R", "uniform"], [r`\frac{x^n}{n}`, 1, "[0,1)", "not"],
    [r`\frac{x^n}{n}`, 1, "[0,1]", "pointless"], [r`xe^{-nx}`, 1, r`[0,\infty)`, "not"], [r`x^2e^{-nx}`, 1, "[0,∞)", "uniform"], [r`\frac{x^n}{n!}`, 0, "R", "not"], [r`\frac{x^n}{n!}`, 0, "[-3,3]", "uniform"],
    [r`\frac{\cos(nx)}{n}`, 1, "[1,2]", "uniform"], [r`\frac{1}{x^2+n^2}`, 1, r`\mathbb{R}`, "uniform"], [r`e^{-nx}`, 1, "[1,∞)", "uniform"], [r`e^{-nx}`, 1, "(0,∞)", "not"], [r`\frac{\arctan(nx)}{n^2}`, 1, "R", "uniform"],
  ])("%s on %s%s", (l, n, I, verdict) => { const a = uniform(l, n, readRange(I)); expect(a.verdict, all(a)).toBe(verdict); expect(broken(a)).toEqual([]); });
  it("doesn't guess", () => {
    const a = uniform(r`\frac{\sin(nx)}{n}`, 1, readRange("(0,1)"));
    expect(a.verdict).not.toBe("uniform");
  });
  it("reads intervals", () => {
    expect(readRange("[0, 1)")).toEqual({ a: 0, b: 1, left: true, right: false });
    expect(readRange("(-∞,2]").a).toBe(-Infinity);
    expect(readRange("[0,π]").b).toBeCloseTo(Math.PI, 12);
    for (const t of ["", "0,1", "[1,0]", "[a,1]"]) expect(() => readRange(t), t).toThrow();
  });
  it("the graph has the partial sum, the sum and the strip", () => {
    const { seed } = uniform(r`\frac{x^n}{n^2}`, 1, readRange("[-1,1]"));
    expect(seed.expressions.map((e) => e.id)).toEqual(["terms", "eps", "sum", "strip", "part"]);
    expect(evaluate(expand(r`\frac{1}{1-x}`, 0).f, { x: 0.5 })).toBe(2);
  });
});
