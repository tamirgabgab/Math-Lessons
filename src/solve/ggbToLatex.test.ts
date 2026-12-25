import { describe, expect, it } from "vitest";
import { ggbToLatex } from "./ggbToLatex";

const s = String.raw;

describe("CAS output that used to be shown wrong", () => {
  it("a power written on the function name", () => {
    expect(ggbToLatex("2cos²(x) - 2sin²(x)").latex).toBe(s`2 \cos^{2}\left(x\right) - 2 \sin^{2}\left(x\right)`);
    expect(ggbToLatex("tan²(x) + 1").latex).toBe(s`\tan^{2}\left(x\right) + 1`);
    expect(ggbToLatex("sin⁻¹(1 / 3)").latex).toBe(s`\arcsin\left(\frac{1}{3}\right)`);
  });
  it("a letter before parentheses is a product, also in an exponent", () => {
    expect(ggbToLatex("ℯ^x (ℯ^x - 1)").latex).toBe(s`e^{x} \left(e^{x} - 1\right)`);
    expect(ggbToLatex("x (x - 1)").latex).toBe(s`x \left(x - 1\right)`);
  });
});
