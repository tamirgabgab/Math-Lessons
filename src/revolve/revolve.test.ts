import { describe, expect, it } from "vitest";
import { evaluate, parseExpr } from "../investigate/expr";
import { revolve, square, type RevolveAsk } from "./revolve";

const r = String.raw;
const one = (f: string, from = "", to = "") => revolve({ kind: "axis", f, g: "", from, to });
const two = (f: string, g: string, from = "", to = "") => revolve({ kind: "graphs", f, g, from, to } satisfies RevolveAsk);

describe("bodies of revolution", () => {
  it.each([
    [r`f(x)=\sqrt{x}`, "", "4", r`8\pi`, 8],
    ["f(x)=4-x^2", "", "", r`\frac{512\pi}{15}`, 512 / 15],
    [r`f(x)=\frac{2}{x}`, "1", "4", r`3\pi`, 3],
    ["f(x)=e^x", "0", "1", r`\pi\left(\frac{e^{2}}{2}-\frac{1}{2}\right)`, (Math.E ** 2 - 1) / 2],
    [r`f(x)=\sin x`, "0", "π", r`\frac{\pi^{2}}{2}`, Math.PI / 2],
    [r`f(x)=\sqrt{9-x^2}`, "", "", r`36\pi`, 36],
    [r`f(x)=\frac{1}{\sqrt{x}}`, "1", "e", r`\pi`, 1],
    ["f(x)=x^3-x", "", "", r`\frac{16\pi}{105}`, 16 / 105],
  ] as [string, string, string, string, number][])("%s from %s to %s", (f, from, to, answer, over) => {
    const s = one(f, from, to);
    expect(s.answer).toBe(answer);
    expect(s.value).toBeCloseTo(over * Math.PI, 8);
    expect(s.verified).toBe(true);
    expect(JSON.stringify([s.region, s.body, s.seed])).not.toMatch(/null|NaN/);
    expect(s.steps.map((x) => x.latex ?? "").join()).not.toMatch(/\\pi[a-z]|\\cdot[a-z]/);
  });
  it.each([
    ["f(x)=x^2", "g(x)=2x", "", "", 64 / 15],
    [r`f(x)=\sqrt{x}`, r`g(x)=\frac{x}{2}`, "", "", 8 / 3],
    ["f(x)=x^2+1", "g(x)=x+3", "", "", 117 / 5],
    ["f(x)=e^x", "g(x)=1", "0", "2", (Math.E ** 4 - 5) / 2],
    // below the axis the farther graph is the lower one
    ["f(x)=-x^2-1", "g(x)=-x-3", "", "", 117 / 5],
  ] as [string, string, string, string, number][])("between %s and %s", (f, g, from, to, over) => {
    const s = two(f, g, from, to);
    expect(s.value).toBeCloseTo(over * Math.PI, 7);
    expect(s.verified).toBe(true);
  });
  it("an area on both sides of the axis has no hole there", () => {
    const s = two("f(x)=x", "g(x)=x^2-2");
    expect(s.verified).toBe(true);
    expect(s.value).toBeCloseTo((Math.PI * (60 + 32 * Math.SQRT2)) / 15, 7);
    expect(s.steps.some((x) => x.text?.includes("אין חור באמצע"))).toBe(true);
  });
  it("says why there is no volume", () => {
    expect(() => one(r`f(x)=\frac{1}{x}`, "0", "3")).toThrow("אינסופי");
    expect(() => one("f(x)=x^2+1")).toThrow("לא סגור");
    expect(() => one(r`f(x)=\frac{1}{x}`, "-1", "3")).toThrow("לא מוגדרת");
    expect(() => one(r`f(x)=\sin x`)).toThrow("שני הגבולות");
  });
  it("opens a square", () => {
    for (const s of ["x+1/x", "3*sqrt(x)", "2-x", "x*ℯ^x", "sin(x)", "-x^3"]) {
      const e = parseExpr(s);
      for (const x of [0.4, 1.7]) expect(evaluate(square(e), { x })).toBeCloseTo(evaluate(e, { x }) ** 2, 9);
    }
  });
});
