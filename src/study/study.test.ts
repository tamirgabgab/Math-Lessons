import { describe, expect, it } from "vitest";
import { windowOf } from "./sketch";
import { study, type Section } from "./study";

const r = String.raw;
const full = { from: "0", to: r`2\pi`, closed: true };
const text = (s: ReturnType<typeof study>, id: Section["id"]) => s.sections.find((x) => x.id === id)!.steps.map((p) => p.latex ?? p.text).join("\n");

describe("the investigation of a function", () => {
  it.each([
    [r`f(x)=x^3-3x^2`, null], [r`f(x)=\frac{x^2}{x-1}`, null], [r`f(x)=\frac{x^2-1}{x^2-4}`, null], [r`f(x)=x e^{-x}`, null], [r`f(x)=\frac{\ln x}{x}`, null],
    [r`f(x)=x\sqrt{4-x^2}`, null], [r`y=x^4-8x^2+7`, null], [r`f(x)=\sqrt{x}-x`, null], [r`f(x)=x\ln x`, null], [r`f(x)=e^{2x}-4e^x+3`, null], [r`f(x)=\ln^2 x-2\ln x`, null],
    [r`f(x)=\sin x+\cos x`, full], [r`f(x)=2\sin x-x`, full], [r`f(x)=\tan x-2x`, { from: "0", to: "π", closed: true }], [r`f(x)=\frac{1}{x}`, null], [r`f(x)=\frac{x}{x^2+1}`, null],
  ])("checks every section of %s with numbers", (latex, range) => {
    const s = study(latex, range);
    expect(s.sections.filter((x) => !x.verified).map((x) => x.title)).toEqual([]);
    expect(s.sketch.length).toBeGreaterThan(8);
    expect(JSON.stringify(s.sketch)).not.toContain("null");
  });

  it.each([r`f(x)=\frac{\sqrt{x-1}}{x}`, r`f(x)=\frac{\sqrt{x}}{x+1}`, r`f(x)=\frac{\sqrt{x^2-1}}{x}`, r`f(x)=\sqrt{\ln x}`, r`f(x)=\frac{\ln x}{x+2}`, r`f(x)=\frac{\sqrt{4-x}}{x-5}`, r`f(x)=\frac{\sqrt{x-1}}{\sqrt{x+3}}`])("%s: a zero of the denominator that is outside the domain is not a hole", (latex) => {
    const s = study(latex);
    expect(s.sections.filter((x) => !x.verified).map((x) => x.title)).toEqual([]);
    expect(text(s, "asymptotes")).not.toContain("חור");
    expect(s.fun.cuts.every((c) => [-1e-6, 0, 1e-6].some((h) => s.fun.defined(c.value + h * (1 + Math.abs(c.value)))))).toBe(true);
  });

  it("finds the asymptotes, a slanted one too, and a hole", () => {
    const a = text(study(r`f(x)=\frac{x^2}{x-1}`), "asymptotes");
    expect(a).toContain("x=1");
    expect(a).toContain("y=x+1");
    expect(text(study(r`f(x)=\frac{x^2-1}{x-1}`), "asymptotes")).toContain(r`חור בנקודה $\left(1,\ 2\right)$`);
    expect(text(study(r`f(x)=\frac{x^2-1}{x^2-4}`), "asymptotes")).toContain("y=1");
  });

  it("names the extrema, also at the ends and at a corner", () => {
    expect(text(study(r`f(x)=x^3-3x^2`), "extrema")).toContain(r`$\left(0,\ 0\right)$ מקסימום, $\left(2,\ -4\right)$ מינימום`);
    expect(text(study(r`f(x)=x\sqrt{4-x^2}`), "extrema")).toContain("מינימום בקצה");
    expect(text(study(r`f(x)=\left|x^2-4\right|`), "extrema")).toContain(r`$\left(2,\ 0\right)$ מינימום`);
    expect(text(study(r`f(x)=x^3`), "extrema")).toContain("לא נקודת קיצון");
  });

  it("joins a rise over a point where the derivative is zero, and not over a hole in the domain", () => {
    expect(text(study(r`f(x)=x^3`), "monotonic")).toContain(r`x\in\mathbb{R}`);
    expect(text(study(r`f(x)=\frac{1}{x}`), "monotonic")).toContain(r`x<0\ \lor\ x>0`);
  });

  it("doesn't call a corner an inflection", () => {
    expect(text(study(r`f(x)=\left|x^2-4\right|`), "second")).toContain("אין נקודות פיתול");
    expect(text(study(r`f(x)=x^3-3x^2`), "second")).toContain(r`\left(1,\ -2\right)`);
  });

  it("counts the solutions of f(x) = k", () => {
    const c = text(study(r`f(x)=\frac{x^2}{x-1}`), "count");
    expect(c).toContain("0<k<4");
    expect(c).toContain(r`k<0\ \lor\ k>4`);
    expect(text(study(r`f(x)=\frac{x^2-1}{x^2-4}`), "count")).toContain(r`\frac{1}{4}<k\le 1`);
  });

  it("says what is missing", () => {
    expect(() => study(r`f(x)=\sin x`)).toThrow("תחום");
    expect(() => study(r`f(x)=ax^2`)).toThrow("אות נוספת");
    expect(() => study("f(x)=5")).toThrow("קבועה");
  });
});

describe("the window of the drawing", () => {
  it("isn't squeezed by a zero that is almost zero", () => {
    const box = windowOf({ curves: [{ f: Math.sin }], points: [{ x: Math.PI, y: Math.sin(Math.PI) }] }, [0, 2 * Math.PI]);
    expect(box.top).toBeGreaterThan(0.8);
    expect(box.bottom).toBeLessThan(-0.8);
  });
});
