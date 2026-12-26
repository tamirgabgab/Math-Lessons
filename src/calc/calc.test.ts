import { describe, expect, it } from "vitest";
import { evaluate } from "../investigate/expr";
import { calculate, lineOf, shorter } from "./calc";

const r = String.raw;
const f = (raw: string, degrees = true) => { const x = calculate(raw, degrees); return [x.exact, x.decimal]; };

describe("calculator", () => {
  it.each<[string, string | null, string | null]>([
    ["1/2+1/3", r`\frac{5}{6}`, "0.8333333333"],
    ["0.1+0.2", r`\frac{3}{10}`, "0.3"],
    ["2^10", "1024", null],
    ["2^-2", r`\frac{1}{4}`, "0.25"],
    ["5!", "120", null],
    ["20!", "2432902008176640000", null],
    ["10C3", "120", null],
    ["√12", r`2 \sqrt{3}`, "3.464101615"],
    ["2sqrt(3)+sin(30)", null, "3.964101615"],
    ["sqrt(16)", "4", null],
    ["sin 60", r`\frac{\sqrt{3}}{2}`, "0.8660254038"],
    ["cos(20)", null, "0.9396926208"],
    ["asin(0.5)", "30", null],
    ["tan^-1(1)", "45", null],
    ["log(1000)", "3", null],
    ["log2(8)", "3", null],
    ["log(2,8)", "3", null],
    ["ln(e^2)", "2", null],
    ["|3-8|", "5", null],
    ["-3^2", "-9", null],
    ["(-3)^2", "9", null],
    ["20%*350", "70", null],
    ["1,250*2", "2500", null],
    ["6÷4×2", "3", null],
    ["3(2+4", "18", null],
    ["2^100", null, r`1.2676506\cdot 10^{30}`],
    ["1/3-1/3", "0", null],
    ["8^(1/3)", "2", null],
  ])("%s", (raw, exact, decimal) => {
    const got = calculate(raw, true);
    expect(got.decimal).toBe(decimal);
    if (exact === null && raw.startsWith("2sqrt")) expect(got.exact).toMatch(/sqrt\{3\}/);
    else expect(got.exact && got.exact.replace(/\s/g, "")).toBe(exact && exact.replace(/\s/g, ""));
  });

  it("radians", () => {
    expect(f("sin(π/6)", false)).toEqual([r`\frac{1}{2}`, "0.5"]);
    expect(f("acos(0)", false)[0]!.replace(/\s/g, "")).toBe(r`\frac{\pi}{2}`);
    expect(f("2pi", false)[1]).toBe("6.283185307");
  });

  it.each<[string, RegExp]>([
    ["1/0", /אפס/], ["sqrt(-4)", /שלילי/], ["ln(0)", /חיובי/], ["tan(90)", /הטנגנס/], ["asin(2)", /בין/], ["(-2)!", /עצרת/], ["2x", /לא מכיר את x/], ["3+*2", /חסר/], ["ans+1", /קודמת/], ["1/(2-2)", /אפס/],
  ])("%s says why not", (raw, message) => expect(() => calculate(raw, true)).toThrow(message));

  it("Ans keeps the exact answer", () => {
    const first = calculate("√2/2", true);
    const next = calculate("ans^2", true, first.value);
    expect(next.exact).toBe(r`\frac{1}{2}`);
    const third = calculate("1/3", true);
    expect(calculate("Ans*3", true, third.value).exact).toBe("1");
    expect(calculate("ans-1", true, calculate("-1/3", true).value).exact).toBe(r`-\frac{4}{3}`);
  });

  it("the line for the board", () => {
    expect(lineOf(calculate("3/4", true), true)).toBe(r`\frac{3}{4}=0.75`);
    expect(lineOf(calculate("1/2+1/3", true), true)).toBe(r`\frac{1}{2}+\frac{1}{3}=\frac{5}{6}\approx 0.8333333333`);
    expect(lineOf(calculate("sin 30", true), true)).toContain(r`\sin 30^{\circ}=\frac{1}{2}=0.5`);
    expect(lineOf(calculate("2+3", true), true)).toBe("2+3=5");
    expect(lineOf(calculate("2+3", true), false)).toBe("5");
    expect(lineOf(calculate("cos 20", true), true)).toContain(r`\approx 0.9396926208`);
  });

  it("fewer digits on the board", () => {
    expect(lineOf(shorter(calculate("1/3", true)), true)).toBe(r`\frac{1}{3}\approx 0.3333`);
    expect(lineOf(shorter(calculate("1/16", true)), true)).toBe(r`\frac{1}{16}=0.0625`);
    expect(shorter(calculate("sin(0.02)", true)).decimal).toBe("0.0003491");
    expect(shorter(calculate("2^100", true)).decimal).toContain("10^{30}");
  });

  it("the exact value is the same number as the decimal", () => {
    for (const raw of ["√50-√8", "sin(75)", "cos(15)", "7/9-2/3", "ln(8)/ln(2)", "e^2", "3π/4", "√(2+√3)", "tan(60)^3", "(1+√5)/2", "2^0.5", "1.05^10", "√2*√3"]) {
      const x = calculate(raw, true);
      if (x.decimal) expect(evaluate(x.value, {}), raw).toBeCloseTo(Number(x.decimal), 7);
    }
  });
});
