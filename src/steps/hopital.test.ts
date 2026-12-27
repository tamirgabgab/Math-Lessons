import { describe, expect, it } from "vitest";
import { holdsLimit, hopitalOf } from "./hopital";

const r = String.raw;
describe("L'Hôpital's rule as one step", () => {
  it.each([
    [r`\lim_{x\to 0}\frac{\sin x}{x}`, r`=\left[\frac{0}{0}\right]=\lim_{x\to 0} \frac{\cos x}{1}`],
    [r`L=\lim_{x\to\infty}\frac{\ln x}{x}`, r`=\left[\frac{\infty}{\infty}\right]=\lim_{x\to \infty} \frac{\frac{1}{x}}{1}`],
    [r`\lim_{x\to0}\frac{\sin ax}{bx}`, r`=\left[\frac{0}{0}\right]=\lim_{x\to 0} \frac{a \cos\left(a x\right)}{b}`],
    [r`\lim_{x\to a}\frac{x^n-a^n}{x-a}`, r`=\left[\frac{0}{0}\right]=\lim_{x\to a} \frac{n x^{n-1}}{1}`],
    [r`2\lim_{x\to 0}\frac{e^x-1}{x}`, r`=2\left[\frac{0}{0}\right]=2\lim_{x\to 0} \frac{e^{x}}{1}`],
    [r`\lim_{x\to 0^+}\frac{\ln x}{\frac{1}{x}}`, r`=\left[\frac{\infty}{\infty}\right]=\lim_{x\to 0^{+}} \frac{\frac{1}{x}}{-\frac{1}{x^{2}}}`],
    // the other letters are numbers
    [r`\lim_{x\to a}\frac{x^2-a^2}{x-a}`, r`=\left[\frac{0}{0}\right]=\lim_{x\to a} \frac{2 x}{1}`],
    [r`\lim_{h\to 0}\frac{(x+h)^2-x^2}{h}`, r`=\left[\frac{0}{0}\right]=\lim_{h\to 0} \frac{2 h+2 x}{1}`],
    [r`\lim_{x\to a}\frac{x^3-a^3}{x^2-a^2}`, r`=\left[\frac{0}{0}\right]=\lim_{x\to a} \frac{3 x^{2}}{2 x}`],
    [r`\lim_{x\to a}\frac{\sqrt{x}-\sqrt{a}}{x-a}`, r`=\left[\frac{0}{0}\right]=\lim_{x\to a} \frac{\frac{1}{2 \sqrt{x}}}{1}`],
    // the sides aren't the same
    [r`\lim_{x\to 0}\frac{\sin x}{x^2}`, r`=\left[\frac{0}{0}\right]=\lim_{x\to 0} \frac{\cos x}{2 x}`],
    [r`\lim_{x\to 0}\frac{\ln|x|}{\frac1x}`, r`=\left[\frac{\infty}{\infty}\right]=\lim_{x\to 0} \frac{\frac{1}{x}}{-\frac{1}{x^{2}}}`],
    [r`\lim\limits_{x\to 0}\frac{\sin x}{x}`, r`=\left[\frac{0}{0}\right]=\lim_{x\to 0} \frac{\cos x}{1}`],
    [r`\sum_{k=1}^{3}\lim_{x\to 0}\frac{\sin x}{x}`, r`=\sum_{k=1}^{3}\left[\frac{0}{0}\right]=\sum_{k=1}^{3}\lim_{x\to 0} \frac{\cos x}{1}`],
  ])("%s", (latex, next) => expect(hopitalOf(latex)).toBe(next));
  it("keeps the side, and finds the form on each side", () => {
    expect(hopitalOf(r`\lim_{x\to a^+}\frac{\ln(x-a)}{\frac{1}{x-a}}`)).toContain(r`\lim_{x\to a^{+}}`);
    expect(hopitalOf(r`\lim_{x\to\frac{\pi}{2}}\frac{\tan x}{\tan 3x}`)).toContain(r`\frac{\infty}{\infty}`);
  });

  it("goes on from its own line", () => {
    const first = hopitalOf(r`\lim_{x\to0}\frac{1-\cos x}{x^2}`);
    expect(first).toContain(r`\frac{\sin x}{2 x}`);
    expect(hopitalOf(first)).toBe(r`=\left[\frac{0}{0}\right]=\lim_{x\to 0} \frac{\cos x}{2}`);
    expect(() => hopitalOf(hopitalOf(first))).toThrow("פשוט מציבים");
  });
  it.each([
    [r`\lim_{x\to 1}\frac{x+1}{x+2}`, "שואף ל-2 והמכנה שואף ל-3"],
    [r`\lim_{x\to 0}\frac{\cos x}{x}`, "הסימן של המכנה"],
    [r`\lim_{x\to 0^+}x\ln x`, "0·∞"],
    [r`\lim_{x\to 0}\left(\frac{1}{x}-\frac{1}{\sin x}\right)`, "∞−∞"],
    [r`\lim_{x\to 0}(1+x)^{\frac{1}{x}}`, "במעריך"],
    [r`\lim_{x\to 0}x^2`, "לא מנה"],
    // the quotient of the derivatives has no limit, and this one has
    [r`\lim_{x\to\infty}\frac{x+\sin x}{x}`, "אין גבול"],
    [r`\lim_{x\to 0}\frac{\sin x}{x}=1`, "בסוף השורה"],
    [r`\lim_{x\to 0}\frac{\ln x}{\frac1x}`, "חד-צדדי"],
    [r`\lim_{x\to 0}\frac{f(x)}{x}`, "כללית"],
  ])("%s gets a reason", (latex, why) => expect(() => hopitalOf(latex)).toThrow(why));
  it("is offered only where the limit is alone", () => {
    expect(holdsLimit(r`L=\lim_{x\to 0}x`)).toBe(true);
    expect(holdsLimit(r`\frac{\lim_{x\to 0}x}{2}`)).toBe(false);
    expect(holdsLimit(r`\sum\limits_{n=1}^{\infty}\frac{1}{n}`)).toBe(false);
    expect(holdsLimit(r`\lim_{x\to 0}\frac{f(x)}{x}`)).toBe(false);
  });
});
