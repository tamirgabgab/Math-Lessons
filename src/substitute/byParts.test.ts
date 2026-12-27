import { describe, expect, it } from "vitest";
import { choicesOf, partsOf } from "./byParts";
import { changeIntegral } from "./integral";

const r = String.raw;
const lines = (latex: string, u: string) => partsOf(latex, u).lines;

describe("integration by parts on the board", () => {
  it("completes v' from u, and writes one line and the new integral", () => {
    expect(lines(r`\int x e^x\,dx`, "u=x")).toEqual([r`u=x,\quad v'=e^{x},\quad u'=1,\quad v=e^{x}`, r`\int x e^x\,dx=x e^{x}-\int e^{x}\,dx`]);
    expect(lines(r`\int \ln x\,dx`, "ln x")[0]).toBe(r`u=\ln x,\quad v'=1,\quad u'=\frac{1}{x},\quad v=x`);
  });
  it("does a choice that doesn't help too", () => expect(lines(r`\int xe^x\,dx`, "u=e^x")[1]).toContain(r`\frac{1}{2} x^{2} e^{x}-\frac{1}{2}\int x^{2} e^{x}\,dx`));
  it("keeps the limits", () => expect(lines(r`\int_0^1 xe^{2x}\,dx`, "x")[1]).toBe(r`\int_0^1 xe^{2x}\,dx=\left[\frac{1}{2} x e^{2 x}\right]_{0}^{1}-\frac{1}{2}\int_{0}^{1} e^{2 x}\,dx`));
  it("says where the brackets are a limit", () => {
    expect(partsOf(r`\int_0^1 x\ln x\,dx`, "ln x").notes[0]).toContain("$x=0$");
    expect(partsOf(r`\int_0^\infty xe^{-x}\,dx`, "x").notes[0]).toContain(r`\infty`);
  });
  it("goes on from the line that it wrote, with what is before the integral", () => {
    expect(lines(r`\int x^2\cos x\,dx=x^2\sin x-2\int x\sin x\,dx`, "x")[1]).toBe(r`=x^2\sin x+2 x \cos x-2\int \cos x\,dx`);
    expect(lines(r`I=\int e^x\cos x\,dx`, "e^x")[1]).toBe(r`I=e^{x} \sin x-\int e^{x} \sin x\,dx`);
    expect(lines(r`3\int xe^x\,dx`, "x")[1]).toBe(r`=3 x e^{x}-3\int e^{x}\,dx`);
    expect(changeIntegral(r`\int xe^x\,dx=xe^x-\int e^{2x}\,dx`, "u=2x").lines.at(-1)).toMatch(/^=xe\^x-/);
  });
  it("works with letters", () => {
    expect(lines(r`\int xe^{ax}\,dx`, "x")[1]).toContain(r`\frac{x e^{a x}}{a}-\frac{1}{a}\int e^{a x}\,dx`);
    expect(lines(r`\int x^n\ln x\,dx`, "ln x")[1]).toContain(r`-\frac{1}{n+1}\int x^{n}\,dx`);
  });
  it("uses f and g when the variable is u", () => expect(lines(r`\int u\sin u\,du`, "u")[0]).toMatch(/^f=u/));
  it("offers what can be u", () => {
    expect(choicesOf(r`\int xe^x\,dx`).map((c) => c.typed)).toEqual(["u=x", "u=e^x"]);
    // x³ has no v beside it, and x² has
    expect(choicesOf(r`\int x^3e^{x^2}\,dx`)[0].typed).toBe("u=x^2");
    for (const latex of [r`\int x\sqrt{x+1}\,dx`, r`\int_0^1 x\cos(\pi x)\,dx`, r`\int \frac{\ln x}{x^2}\,dx`]) for (const c of choicesOf(latex)) expect(() => partsOf(latex, c.typed)).not.toThrow();
  });
  it("explains what it can't do", () => {
    expect(() => partsOf(r`\int xe^x\,dx`, "v=x")).toThrow("כותבים רק את");
    expect(() => partsOf(r`\int xe^x\,dx`, "5")).toThrow("המשתנה של האינטגרל");
    expect(() => partsOf(r`\int xe^x\,dx`, "t")).toThrow("צריך להופיע");
    expect(() => partsOf(r`\int xe^x\,dx`, "tx")).toThrow("לא מופיעה");
    expect(() => partsOf(r`\int xe^{x^2}\,dx`, "x")).toThrow("לא מצאתי את");
    expect(() => partsOf(r`\int_{-1}^{1}\frac{x}{x^2}\,dx`, "x")).toThrow("לא מוגדר");
    expect(() => partsOf(r`\int_0^1\int_0^1 xy\,dy\,dx`, "x")).toThrow("לא מצאתי כאן אינטגרל");
  });
  it("an = inside braces isn't the end of the line before the integral", () => {
    const line = partsOf(r`\int_0^1 x^2e^x\,dx=\left.x^2e^x\right|_{x=0}^{x=1}-2\int_0^1 xe^x\,dx`, "x").lines[1];
    expect(line.startsWith(r`=\left.x^2e^x\right|_{x=0}^{x=1}-\left[2 x e^{x}\right]_{0}^{1}+2`)).toBe(true);
  });
});
