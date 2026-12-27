import { describe, expect, it } from "vitest";
import { changeIntegral, holdsIntegral } from "./integral";

const r = String.raw;
const flat = (s: string) => s.replace(/\\(?:left|right|,)|\s/g, "");
/** The new integral. */
const next = (latex: string, typed: string) => flat(changeIntegral(latex, typed).lines[1]);

describe("a substitution in an integral", () => {
  it("writes du, and the limits when there are any", () => {
    expect(changeIntegral(r`\int_0^1 2x(x^2+1)^3\,dx`, "u=x^2+1").lines).toEqual([r`u=x^{2}+1,\quad du=2 x\,dx,\quad x=0\Rightarrow u=1,\quad x=1\Rightarrow u=2`, r`\int_{1}^{2} u^{3}\,du`]);
    expect(changeIntegral(r`\int x\,dx`, "u=-x").lines[0]).toBe(r`u=-x,\quad du=-dx`);
  });
  it.each([
    [r`\int x^3\sqrt{x^2+1}\,dx`, "u=x^2+1", r`\int\frac{1}{2}\sqrt{u}(u-1)du`],
    [r`\int x\sqrt{x+1}\,dx`, "t=√(x+1)", r`\int2t^{2}(t^{2}-1)dt`],
    [r`\int\frac{1}{1+e^x}dx`, "z=e^x", r`\int\frac{1}{z(z+1)}dz`],
    [r`\int\cos^3 x\,dx`, "u=sin x", r`\int(1-u^{2})du`],
    [r`\int\tan x\,dx`, "u=cosx", r`\int-\frac{1}{u}du`],
    [r`\int\sin 2x\,e^{\sin x}dx`, "u=sin x", r`\int2ue^{u}du`],
    [r`\int x e^{ax^2}dx`, "u=ax^2", r`\int\frac{e^{u}}{2a}du`],
    [r`\int\frac{2x+1}{x^2+x+3}dx`, "x^2+x+3=v", r`\int\frac{1}{v}dv`],
    [r`\int\frac{1}{1+\sin x}dx`, "t=tan(x/2)", r`\int\frac{2}{t^{2}+2t+1}dt`],
    [r`\int\frac{dx}{x\ln x}`, "y=ln x", r`\int\frac{1}{y}dy`],
    [r`x\ln x-\int\frac{x}{x^2+1}dx`, "u=x^2+1", r`x\lnx-\int\frac{1}{2u}du`],
  ])("%s, %s", (latex, typed, out) => expect(next(latex, typed)).toBe(out));
  it.each([
    [r`I=\int_{0}^{2}\sqrt{4-x^2}\,dx`, "x=2sin t", r`I=\int_{0}^{\frac{\pi}{2}}4\cos^{2}tdt`],
    [r`\int\frac{1}{\sqrt{x^2+9}}dx`, "x=3tan t", r`\int\frac{1}{\cost}dt`],
    [r`\int\frac{1}{a^2+x^2}dx`, "x=a tan t", r`\int\frac{1}{a}dt`],
    [r`\int_0^{\infty}\frac{1}{1+x^2}dx`, "x=tan t", r`\int_{0}^{\frac{\pi}{2}}dt`],
    [r`\int\frac{1}{\sqrt{x}+\sqrt[3]{x}}dx`, "x=t^6", r`\int\frac{6t^{3}}{t+1}dt`],
    [r`\int_{-2}^{0}\sqrt{4-x^2}\,dx`, "x=2cos t", r`\int_{\pi}^{\frac{\pi}{2}}-4\sin^{2}tdt`],
  ])("in the other direction: %s, %s", (latex, typed, out) => expect(next(latex, typed)).toBe(out));
  it("limits with letters and at infinity", () => {
    expect(next(r`\int_0^a xe^{x^2}dx`, "u=x^2")).toBe(r`\int_{0}^{a^{2}}\frac{1}{2}e^{u}du`);
    expect(next(r`\int_0^{\infty}xe^{-x^2}dx`, "u=-x^2")).toBe(r`\int_{0}^{-\infty}-\frac{1}{2}e^{u}du`);
  });
  it("letters beside the variable, also in the limits", () => {
    const all = (latex: string, typed: string) => flat(changeIntegral(latex, typed).lines.join(";"));
    expect(all(r`\int_0^1 e^{ax}dx`, "u=ax")).toContain(r`x=1\Rightarrowu=a;\int_{0}^{a}`);
    expect(next(r`\int_0^{T}\sin(kt)dt`, "u=kt")).toMatch(/^\\int_\{0\}\^\{kT\}|^\\int_\{0\}\^\{Tk\}/);
    expect(next(r`\int_0^{a}\sqrt{a^2-x^2}dx`, "x=a sin t")).toBe(r`\int_{0}^{\frac{\pi}{2}}a^{2}\cos^{2}tdt`);
    expect(next(r`\int_0^{\infty}e^{-ax}dx`, "u=ax")).toBe(r`\int_{0}^{\infty}\frac{e^{-u}}{a}du`);
    expect(changeIntegral(r`\int_0^{\infty}e^{-ax}dx`, "u=ax").notes.join()).toContain("חיוביות");
    expect(next(r`\int e^{(a-b)x}dx`, "u=(a-b)x")).toContain("e^{u}");
    expect(next(r`\int_0^1\frac{x}{x^2+a}dx`, "u=x^2+a")).toMatch(/^\\int_\{a\}\^\{/);
  });
  it("a root is opened by its sign where the integral is", () => {
    expect(next(r`\int_0^4\frac{1}{1+\sqrt{x}}dx`, "u=1+√x")).toBe(r`\int_{1}^{3}2\cdot\frac{u-1}{u}du`);
    expect(next(r`\int_{-1}^{2}\left|x\right|dx`, "u=-x")).toBe(r`\int_{1}^{-2}-|u|du`);
    expect(next(r`\int_{-4}^{-1}\sqrt{-x}\,dx`, "u=-x")).toBe(r`\int_{4}^{1}-\sqrt{u}du`);
    expect(next(r`\int_{-4}^{-1}\sqrt{-x}\,dx`, "t=√(-x)")).toBe(r`\int_{2}^{1}-2t^{2}dt`);
  });
  it("a function that is defined only far from zero", () => {
    expect(next(r`\int x\sqrt{x^2-25}\,dx`, "u=x^2-25")).toBe(r`\int\frac{1}{2}\sqrt{u}du`);
    expect(next(r`\int\ln(x-10)dx`, "u=x-10")).toBe(r`\int\lnudu`);
    expect(next(r`\int\frac{x}{\sqrt{x-7}}dx`, "t=√(x-7)")).toContain("dt");
    expect(next(r`\int\sqrt{x-7}dx`, "x=t^2+7")).toBe(r`\int2t^{2}dt`);
  });
  it("sec, and other ways to type a power", () => {
    expect(next(r`\int\tan x\sec^2 x\,dx`, "u=tan x")).toBe(r`\intudu`);
    expect(next(r`\int xe^{x^2}dx`, "u=x^{2}")).toBe(r`\int\frac{1}{2}e^{u}du`);
    expect(changeIntegral(r`\int_0^{\frac{1}{4}}\sqrt{x}dx`, "x=sin^2 t").lines[0]).toContain(r`x=\sin^{2} t`);
  });
  it("says when a root has no absolute value because of the range", () => {
    expect(changeIntegral(r`\int\sqrt{4-x^2}dx`, "x=2sin t").notes.join()).toContain("ערך מוחלט");
    expect(changeIntegral(r`\int x\,dx`, "x=2t").notes).toEqual([]);
  });
  it.each([
    [r`\int\cos^2 x\,dx`, "u=sin x", r`נשאר $\cos x$`],
    [r`\int x^2dx`, "u=x^2", "נשאר"],
    [r`\int_{-1}^{1}\frac{1}{x}dx`, "u=x^2", "לא מוגדרת"],
    [r`\int ux\,dx`, "u=x^2", "כבר מופיעה"],
    [r`\int x\,dx`, "u=5", "ביטוי עם $x$"],
    [r`\int x\,dx`, "x=x+1", "אות חדשה"],
    [r`\int x\,dx`, "x+1=2u", "רק אות"],
    [r`\int x\,dx`, "banana", "סימן שווה"],
    [r`\int x\,dx`, "u=x+(", "לא הצלחתי"],
  ])("a message for %s, %s", (latex, typed, text) => expect(() => changeIntegral(latex, typed)).toThrow(text));
  it("where it's offered", () => {
    expect([r`\int x\,dx`, r`I=\int_0^1 x\,dx`, "x^2", r`\iint x\,dx`, r`\int x\,dx=\frac{x^2}{2}`, r`\int_0^1\int_0^1 x\,dx`, r`\int f(2x)\,dx`, r`\int x(x+1)\,dx`].map(holdsIntegral)).toEqual([true, true, false, false, false, false, false, true]);
  });
});
