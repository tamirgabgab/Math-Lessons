import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { checkAnswer, readAnswer, startsExercise } from "./solutions";

const r = String.raw;
const flat = (s: string) => s.replace(/\s|\\left|\\right/g, "").replace(/\^\{(\d)\}/g, "^$1");
const check = (answer: string, ...above: string[]) => checkAnswer(answer, above)?.map(flat);

describe("checking solutions", () => {
  it.each<[string, string, string[]]>([
    ["x=2, x=3", "x^2-5x+6=0", [r`x=2:\quad2^2-5\cdot2+6=0\\checkmark`, r`x=3:\quad3^2-5\cdot3+6=0\\checkmark`]],
    [r`x_1=2,\ x_2=-3`, "x^2=4", [r`x=2:\quad2^2=4\\checkmark`, r`x=-3:\quad(-3)^2=9\ne4\quad\text{✗נפסל}`]],
    [r`x=2\text{ או }x=-3`, r`x+1=\sqrt{x+7}`, [r`x=2:\quad2+1=3,\quad\sqrt{2+7}=3\quad\Rightarrow\quad3=3\\checkmark`, r`x=-3:\quad-3+1=-2,\quad\sqrt{-3+7}=2\quad\Rightarrow\quad-2\ne2\quad\text{✗נפסל}`]],
    ["x=1", r`\frac{x^2-1}{x-1}=2`, [r`x=1:\quad\text{הביטוילאמוגדרבערךהזה:המכנהמתאפס}\quad\text{✗נפסל}`]],
    [r`x=\pm\sqrt2`, "x^2=2", [r`x=\sqrt{2}:\quad(\sqrt{2})^2=2\\checkmark`, r`x=-\sqrt{2}:\quad(-\sqrt{2})^2=2\\checkmark`]],
    ["x=3, y=2", r`\begin{cases}x+y=5\\x-y=1\end{cases}`, [r`x=3,\y=2:\quad3+2=5\\checkmark,\quad3-2=1\\checkmark`]],
    ["(3,2)", r`\begin{cases}x+y=5\\x-y=2\end{cases}`, [r`x=3,\y=2:\quad3+2=5\\checkmark,\quad3-2=1\ne2\quad\text{✗נפסל}`]],
    ["x=2a", "x^2-4a^2=0", [r`x=2a:\quad(2a)^2-4a^2=0\\checkmark`]],
    ["x=a", "x^2-4a^2=0", [r`x=a:\quada^2-4a^2=0\quad\text{✗נפסל}`]],
    [r`x=\frac{\pi}{6}+2\pi k`, r`\sin x=\frac12`, [r`x=\frac{\pi}{6}+2\pik:\quad\sin(\frac{\pi}{6}+2\pik)=\frac{1}{2}\\checkmark`]],
    [r`x\approx1.41`, "x^2=2", [r`x\approx1.41:\quad1.41^2=1.9881\approx2\\checkmark`]],
    [r`x=1.41`, "x^2=2", [r`x=1.41:\quad1.41^2=1.9881\ne2\quad\text{✗נפסל}`]],
  ])("%s in %s", (answer, equation, lines) => {
    const out = check(answer, equation)!;
    expect(out).toEqual(lines);
    for (const line of checkAnswer(answer, [equation])!) latexToSvg(line, { fontSize: 20, color: "#000", pixelScale: 1 });
  });

  it("takes the first line of the same exercise", () => {
    // the root was squared, and the solution that came from it is false only in the first line
    expect(check("x=2, x=-3", "x^2+x-6=0", "x^2+2x+1=x+7", r`x+1=\sqrt{x+7}`)![1]).toContain("נפסל");
    // another exercise is above
    expect(check("x=1", "2x=2", "x=5", "3x=15")).toEqual([r`x=1:\quad2\cdot1=2\\checkmark`]);
    // a step that looks like an answer isn't the end of the exercise
    expect(check("x=2", r`x=\frac{4}{2}`, "2x=4")).toEqual([r`x=2:\quad2\cdot2=4\\checkmark`]);
    // a line about another letter
    expect(check("x=1, x=-1", "x^2=1", "t=1", "t^2-2t+1=0, t=x^2", "x^4-2x^2+1=0")![0]).toContain("1^4");
    // a system in two lines
    expect(check("x=3, y=2", "2x=6", "x-y=1", "x+y=5")).toEqual([r`x=3,\y=2:\quad3+2=5\\checkmark,\quad3-2=1\\checkmark`]);
  });

  it("isn't misled by what stands between", () => {
    // the letter alone on the left is still an equation
    expect(check("x=3,x=-2", "x^2-x-6=0", "x^2=x+6", r`x=\sqrt{x+6}`)![1]).toContain("נפסל");
    expect(check("x=3,y=2", "2x=6", "x-(5-x)=1", "y=5-x", "x-y=1", "x+y=5")).toEqual([r`x=3,\y=2:\quad3+2=5\\checkmark,\quad3-2=1\\checkmark`]);
    // one of the two is enough
    expect(check("x=2,x=3", r`x-2=0\text{ או }x-3=0`)).toEqual([r`x=2:\quad2-2=0\\checkmark`, r`x=3:\quad3-3=0\\checkmark`]);
    expect(check("x=5", r`x-2=0,\ x-3=0`)![0]).toMatch(/נפסל\}$/);
    // the second case goes up to the equation that it's a case of, and another exercise doesn't
    expect(check("x=-2", "x-1=-3", "x=4", "x-1=3", "|x-1|=3")![0]).toContain("|-2-1|");
    expect(check("x=-3", "x+3=0", "x=2", "x-2=0", "(x-2)(x+3)=0", r`x^2+x-6=0`)![0]).toContain("(-3)^2");
    expect(check("x=3", "x^2=9", r`\text{אין פתרון}`, "x^2+4=0")).toEqual([r`x=3:\quad3^2=9\\checkmark`]);
    expect(["אין פתרון", "ב. פתרו", "1. נתונה", "תרגיל 3", "נעלה בריבוע", "ולכן $x=2$"].map(startsExercise)).toEqual([true, true, true, true, false, false]);
  });

  it("an index can be a part of the name", () => {
    expect(check("R_1=3", r`\frac{1}{2}=\frac{1}{R_1}+\frac{1}{6}`)).toEqual([r`R_{1}=3:\quad\frac{1}{2},\quad\frac{1}{3}+\frac{1}{6}=\frac{1}{2}\quad\Rightarrow\quad\frac{1}{2}=\frac{1}{2}\\checkmark`]);
    expect(check("a_1=2,d=2", r`\begin{cases}a_1+4d=10\\a_1+d=4\end{cases}`)).toEqual([r`a_{1}=2,\d=2:\quad2+4\cdot2=10\\checkmark,\quad2+2=4\\checkmark`]);
    expect(check("x_1=1,x_2=2,y_1=3,y_2=2", "x+y=4")).toEqual([r`x=1,\y=3:\quad1+3=4\\checkmark`, r`x=2,\y=2:\quad2+2=4\\checkmark`]);
    expect(check(r`\mu_s=\frac12`, r`4\mu_s=2`)![0]).toContain("checkmark");
  });

  it("says nothing when it isn't known", () => {
    expect(check("z=2i", "z^2=-4")).toBeUndefined();
    expect(check("x=2", "x^2+bx-6=0")).toEqual([r`x=2:\quad2^2+b\cdot2-6=0`]);
    expect(check("x=2", "x+b=b+3")![0]).toContain("נפסל");
    expect(check("x=1000000", r`x^3=10^{18}`)).toBeUndefined();
    expect(check(r`x\approx1.4\cdot10^{3}`, "2x=2806")![0]).toContain("checkmark");
    expect(check(r`x=1\frac12`, "2x=3")![0]).toContain("checkmark");
  });

  it("knows what isn't an answer, and what it can't check", () => {
    for (const s of ["x^2=4", "2x=4", "x>3", "f(x)=3", r`x\in\{1,2\}`, "x^2-5x+6"]) expect([s, readAnswer(s)]).toEqual([s, null]);
    expect(check("x=2", "x^2+y^2=8")).toBeUndefined();
    expect(check("x=2", "f(x)=x^2-4")).toBeUndefined();
    expect(check("a=2", "x^2=4")).toBeUndefined();
    expect(readAnswer("x=2,-3")).toHaveLength(2);
  });
});
