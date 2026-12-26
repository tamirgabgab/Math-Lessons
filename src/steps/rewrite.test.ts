import { describe, expect, it } from "vitest";
import { barsAnswers, barsBetween } from "../analysis/absolute";
import { parseExpr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { solveTrig } from "../trig/solve";
import { broken } from "./broken";
import { solveFormula } from "./formula";
import { readExercise, solveExercise, solverFor } from "./read";
import { simplifySteps } from "./reduce";

const r = String.raw;
const parse = (latex: string) => parseExpr(latexToGgb(latex).ggb);
const solve = (latex: string) => solveExercise(readExercise(latex));
const plain = (latex: string) => latex.replace(/\\left|\\right|\\,|\\quad|\s/g, "");

describe("simplifying", () => {
  it.each([
    // roots and numbers
    [r`\sqrt{50}-\sqrt{8}+\frac{6}{\sqrt{2}}`, r`6\sqrt{2}`],
    [r`\frac{1}{\sqrt{3}-1}`, r`\frac{\sqrt{3}+1}{2}`],
    [r`\frac{\sqrt{5}+\sqrt{2}}{\sqrt{5}-\sqrt{2}}`, r`\frac{2\sqrt{10}+7}{3}`],
    [r`\sqrt{7+4\sqrt{3}}`, r`\sqrt{3}+2`],
    [r`\sqrt[3]{54}-\sqrt[3]{16}`, r`\sqrt[3]{2}`],
    [r`\sqrt{12}\cdot\sqrt{3}`, "6"],
    // algebra
    [r`(x+1)(x-2)-3(x-1)^2`, "-2x^{2}+5x-5"],
    [r`(a+b)^2-(a-b)^2`, "4ab"],
    [r`x^2-5x+6`, "(x-2)(x-3)"],
    [r`\frac{x^2-9}{x^2+3x}`, r`\frac{x-3}{x}`],
    [r`\frac{1}{x-1}-\frac{2}{x^2-1}`, r`\frac{1}{x+1}`],
    [r`\frac{x+1}{2}-\frac{x-3}{3}`, r`\frac{x+9}{6}`],
    [r`\frac{\frac{1}{x}-\frac{1}{y}}{\frac{1}{x}+\frac{1}{y}}`, r`\frac{y-x}{x+y}`],
    [r`\frac{x-1}{\sqrt{x}-1}`, r`\sqrt{x}+1`],
    // powers and logarithms
    [r`\frac{(a^2b)^3}{a^4b}`, "a^{2}b^{2}"],
    [r`(3a^{-2}b)^{-2}`, r`\frac{a^{4}}{9b^{2}}`],
    [r`\left(\frac{16}{81}\right)^{\frac{3}{4}}`, r`\frac{8}{27}`],
    [r`\sqrt{x}\cdot\sqrt[3]{x}`, r`\sqrt[6]{x^{5}}`],
    [r`\frac{2^{n+3}\cdot 4^n}{8^n}`, "8"],
    [r`\frac{2^{n+2}-2^n}{2^{n+1}}`, r`\frac{3}{2}`],
    [r`\log 8+\log 5-\log 4`, "1"],
    [r`\log_2 12-\log_2 3`, "2"],
    [r`\log_2 3\cdot\log_3 4`, "2"],
    [r`2\ln a+\ln b-\ln c`, r`\ln(\frac{a^{2}b}{c})`],
    [r`e^{2\ln 3}`, "9"],
    // factorials
    [r`\frac{(n+1)!}{(n-1)!}`, "(n+1)n"],
    [r`\binom{n}{2}`, r`\frac{n(n-1)}{2}`],
    [r`\binom{10}{3}`, "120"],
    [r`(n+1)!-n!`, r`n\cdotn!`],
  ])("%s", (latex, answer) => {
    const s = simplifySteps(parse(latex));
    expect(plain(s.answer)).toBe(answer);
    expect(s.verified).toBe(true);
    expect(broken(s)).toEqual([]);
  });
  it("keeps the absolute value until the letters are positive", () => {
    expect(simplifySteps(parse(r`\sqrt{x^2}`))).toMatchObject({ answer: r`\left|x\right|`, signs: true, verified: true });
    expect(simplifySteps(parse(r`\sqrt{x^2}`), true)).toMatchObject({ answer: "x", verified: true });
    expect(simplifySteps(parse(r`\ln x^2`)).answer).toBe(r`2 \ln\left|x\right|`);
    expect(simplifySteps(parse(r`\ln x^2`), true).answer).toBe(r`2 \ln x`);
  });
  it("is chosen alone only when there is nothing to differentiate", () => {
    expect(readExercise(r`\sqrt{50}-\sqrt{8}`).kind).toBe("simplify");
    expect(readExercise(r`\frac{(a^2b)^3}{a^4b}`).kind).toBe("simplify");
    expect(readExercise(r`\frac{(n+1)!}{n!}`).kind).toBe("simplify");
    expect(readExercise(r`(x+1)(x-2)`).kind).toBe("function");
    expect(solverFor(r`\sqrt{50}`)).toBe("steps");
    expect(solverFor("5")).toBeNull();
  });
});

describe("isolating a letter", () => {
  it.each([
    [r`V=\frac{1}{3}\pi r^2h`, r`r=\sqrt{\frac{3V}{\pih}}`],
    [r`2x+3y=12`, r`y=\frac{12-2x}{3}`],
    [r`v^2=v_0^2+2ax`, r`x=\frac{v^{2}-v_{0}^{2}}{2a}`],
    [r`F=\frac{GMm}{r^2}`, r`r=\sqrt{\frac{GMm}{F}}`],
    [r`\frac{1}{f}=\frac{1}{u}+\frac{1}{v}`, r`f=\frac{uv}{u+v}`],
    [r`ax+b=cx+d`, r`x=\frac{d-b}{a-c}`],
    [r`A=Pe^{rt}`, r`r=\frac{\ln(\frac{A}{P})}{t}`],
    [r`x^2+bx+c=0`, r`x=\frac{-b+\sqrt{b^{2}-4c}}{2},x=\frac{-b-\sqrt{b^{2}-4c}}{2}`],
    [r`S=2\pi r^2+2\pi rh`, r`r=\frac{-\pih+\sqrt{\pi^{2}h^{2}+2\piS}}{2\pi}`],
    [r`\frac{x^2}{a^2}+\frac{y^2}{b^2}=1`, r`y=\frac{b\sqrt{a^{2}-x^{2}}}{a}`],
  ])("%s", (latex, answer) => {
    const s = solve(latex);
    expect(plain(s.answer)).toBe(answer);
    expect(s.verified).toBe(true);
    expect(broken(s)).toEqual([]);
  });
  it("isolates every letter of a formula", () => {
    const e = readExercise(r`T=2\pi\sqrt{\frac{l}{g}}`);
    if (e.kind !== "formula") throw new Error(e.kind);
    expect(e.all).toHaveLength(3);
    for (const v of e.all) expect(solveFormula(e.L, e.R, v).verified, v).toBe(true);
    expect(plain(solveFormula(e.L, e.R, "g").answer)).toBe(r`g=\frac{4\pi^{2}l}{T^{2}}`);
  });
  it("writes both roots when asked", () => {
    const e = readExercise(r`E=\frac{1}{2}mv^2`);
    if (e.kind !== "formula") throw new Error(e.kind);
    expect(plain(solveFormula(e.L, e.R, "v").answer)).toBe(r`v=\sqrt{\frac{2E}{m}}`);
    const s = solveFormula(e.L, e.R, "v", true);
    expect(s).toMatchObject({ verified: true, squared: true });
    expect(plain(s.answer)).toBe(r`v=\pm\sqrt{\frac{2E}{m}}`);
  });
  it("says when it's impossible", () => {
    expect(() => solveFormula(parse("y"), parse("x+e^x"), "x")).toThrow("אי אפשר לבודד");
  });
});

describe("the derivative of an integral", () => {
  it.each([
    [r`F(x)=\int_0^{x^2} e^{t^2}dt`, r`F'(x)=2xe^{x^{4}}`],
    [r`\frac{d}{dx}\int_{x}^{x^2}\frac{\sin t}{t}\,dt`, r`F'(x)=\frac{2\sin(x^{2})-\sinx}{x}`],
    [r`\left(\int_{\cos x}^{3}t^2\,dt\right)'`, r`F'(x)=\cos^{2}x\sinx`],
    [r`\int_1^x \ln t\,dt`, r`F'(x)=\lnx`],
  ])("%s", (latex, answer) => {
    const s = solve(latex);
    expect(plain(s.answer)).toBe(answer);
    expect(s.verified).toBe(true);
    expect(broken(s)).toEqual([]);
    expect(solverFor(latex)).toBe("steps");
  });
  it("leaves the other integrals to their own tool", () => {
    expect(() => readExercise(r`\int_0^1 x^2\,dx`)).toThrow("אינטגרלים");
    expect(solverFor(r`\int_0^1 x^2\,dx`)).toBe("integral");
    expect(() => readExercise(r`F(x)=\int_0^{x}(t+x)\,dt`)).toThrow("פיינמן");
  });
});

describe("systems with powers and logarithms", () => {
  const system = (a: string, b: string) => solve(r`\begin{cases} ${a} \\ ${b} \end{cases}`);
  it.each([
    [r`2^x\cdot 4^y=32`, "x-y=2", ["x=3", "y=1"]],
    [r`\ln x+\ln y=\ln 6`, "x+y=5", ["x=2", "y=3"]],
    [r`2^x+3^y=17`, r`2^{x}-3^y=-1`, ["x=3", "y=2"]],
    [r`\log_2 x+\log_2 y=3`, r`x-y=2`, ["x=4", "y=2"]],
  ])("%s, %s", (a, b, found) => {
    const s = system(a, b);
    expect(s.verified).toBe(true);
    for (const f of found) expect(s.solutions?.some((x) => Object.entries(x).some(([k, v]) => f === `${k}=${Number(v.value.toFixed(6))}`)) || plain(s.answer).includes(f), f).toBe(true);
    expect(broken(s)).toEqual([]);
  });
});

describe("absolute values", () => {
  it("solves |sin x| = ½", () => {
    const s = solveTrig(r`\left|\sin x\right|=\frac{1}{2}`);
    expect(s.verified).toBe(true);
    expect(broken(s)).toEqual([]);
  });
  it.each([["abs(x-1)", -3, 3, "10"], ["abs(x-1)+abs(x+2)", -3, 3, "23"], ["abs(abs(x)-1)", -2, 2, "2"], ["abs(x^2-4)", 0, 3, r`\frac{23}{3}`]])("the integral of %s", (f, a, b, value) => {
    const e = parseExpr(f);
    const between = barsBetween(e, "x", a, b)!;
    expect(between.map((s) => s.answer).join(" ")).toContain(`=${value}`);
    expect(broken({ steps: between.map((s) => ({ text: s.answer })) })).toEqual([]);
    const all = barsAnswers(e, "x")!;
    expect(broken({ steps: all.map((s) => ({ text: s.answer })) })).toEqual([]);
  });
});
