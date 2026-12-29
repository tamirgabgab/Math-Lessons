import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { evaluate } from "../investigate/expr";
import { namesOf } from "../steps/formula";
import { canOperate, operate } from "./operate";
import { readRelation } from "./read";
import { envs } from "./tidy";

const r = String.raw;
const EQUATIONS = new Map([[1, "2x+3y=7"], [2, "x-y=1"], [3, "a_1q^{4}=48"], [4, "a_1q^{2}=12"], [5, "x+y>3"], [6, "x-y>1"]]);
const plain = (s: string) => s.replace(/\\left|\\right|\\ /g, "").replace(/ (?![a-zA-Z])|(?<!\\[a-zA-Z]+) /g, "");
const run = (latex: string, typed: string, own?: number) => { const o = operate(latex, typed, EQUATIONS, own); return { ...o, next: plain(o.next), all: o.notes.join(" ") }; };

/** The equation, what is typed, the line under it, and what each side becomes in numbers. */
const LINES: [string, string, string, ((side: number, x: Record<string, number>) => number)?][] = [
  ["2x-3=7", "+3", "2x=10", (s) => s + 3],
  ["2x=10", ":2", "x=5", (s) => s / 2],
  ["5x-3=2x+9", "-2x", "3x-3=9", (s, { x }) => s - 2 * x],
  ["7-2x=3", "-7", "-2x=-4", (s) => s - 7],
  ["(x+1)^2-4=0", "+4", "(x+1)^{2}=4", (s) => s + 4],
  ["2x+1=5", "-x+1", "x+2=6-x", (s, { x }) => s - x + 1],
  ["-2x<6", ":-2", "x>-3", (s) => s / -2],
  ["-2x<6", ":(-2)", "x>-3", (s) => s / -2],
  ["x+5\\ge 2x", "-x", "5\\ge x", (s, { x }) => s - x],
  ["1<2x+3<7", "-3", "-2<2x<4", (s) => s - 3],
  ["-4<-2x<6", ":-2", "-3<x<2"],
  [r`\frac{x}{3}+\frac{1}{2}=4`, "*6", "2x+3=24", (s) => s * 6],
  [r`\frac{2}{3}x=8`, "*3/2", "x=12", (s) => s * 1.5],
  ["3(x+1)(x-2)=0", ":3", "(x+1)(x-2)=0", (s) => s / 3],
  [r`x\sqrt{2}=4`, ":√2", r`x=2\sqrt{2}`, (s) => s / Math.SQRT2],
  ["ax>b", ":a, a>0", r`x>\frac{b}{a},a>0`],
  ["ax>b", ":a, a<0", r`x<\frac{b}{a},a<0`],
  ["x^2=3x", ":x", r`x=3,x\ne 0`, (s, { x }) => s / x],
  ["ax=b", ":a", r`x=\frac{b}{a},a\ne 0`, (s, { a }) => s / a],
  [r`\frac{x+1}{x-2}=3`, "·(x-2)", r`x+1=3x-6,x\ne 2`, (s, { x }) => s * (x - 2)],
  [r`\frac{3}{x}=\frac{6}{x+1}`, "*x(x+1)", r`3x+3=6x,x\ne -1,x\ne 0`, (s, { x }) => s * x * (x + 1)],
  [r`\frac{1}{x}+\frac{1}{y}=1`, "*xy", r`x+y=xy,x\ne 0,y\ne 0`, (s, { x, y }) => s * x * y],
  ["PV=nRT", ":V", r`P=\frac{nRT}{V},V\ne 0`, (s, { V }) => s / V],
  ["x^2=9", "√", r`x=\pm 3`],
  ["x^2<9", "sqrt", "|x|<3"],
  ["(x-1)^2=5", "√", r`x-1=\pm\sqrt{5}`],
  ["x^2-6x+9=16", "√", r`x-3=\pm 4`],
  ["x^3=8", "∛", "x=2", (s) => Math.cbrt(s)],
  [r`x-1=\pm\sqrt{5}`, "+1", r`x=1\pm\sqrt{5}`],
  [r`2x=1\pm 3`, ":2", r`x=\frac{1\pm 3}{2}`],
  [r`\sqrt{x+1}=x-1`, "^2", "x+1=x^{2}-2x+1", (s) => s * s],
  ["e^{2x}=5", "ln", r`2x=\ln 5`, (s) => Math.log(s)],
  ["2^x=8", "ln", r`x\ln 2=\ln 8`, (s) => Math.log(s)],
  ["2^{x}=8", "log2", "x=3", (s) => Math.log2(s)],
  ["10^{x}=5", "lg", r`x=\log 5`, (s) => Math.log10(s)],
  [r`\ln x=3`, "e^", "x=e^{3}", (s) => Math.exp(s)],
  [r`2\ln x+1=4`, "e^", "ex^{2}=e^{4},x>0", (s) => Math.exp(s)],
  [r`\ln x=\ln(2x-1)`, "e^", r`x=2x-1,x>0,x>\frac{1}{2}`, (s) => Math.exp(s)],
  [r`\log_{2}(x+1)=3`, "2^", "x+1=8", (s) => 2 ** s],
  ["y=x^2", "'", "y'=2x"],
  ["f(x)=x^3-2x", "d/dx", "f'(x)=3x^{2}-2"],
  ["x^2+y^2=25", "'", "2x+2yy'=0"],
  ["x^2+y^2=25", "d/dt", "2xx'+2yy'=0"],
  [r`y=x\sin(x)`, "'", r`y'=\sin x+x\cos x`],
  ["y'=2x+1", "∫", "y=x^{2}+x+C"],
  [r`\frac{dy}{dx}=\cos x`, "∫", r`y=\sin x+C`],
  [r`\frac{dy}{y}=2x\,dx`, "∫", r`\ln|y|=x^{2}+C`],
  ["v'=g", "∫dt", "v=gt+C"],
  // what moves with the variable isn't a constant
  ["v=3t^2", "∫dt", "x=t^{3}+C"],
  ["v(t)=3t^2+2", "'", "v'(t)=6t"],
  ["v(t)=3t^2+2", "∫_0^2", "x(2)-x(0)=12"],
  ["x'=v_0+at", "∫_0^t, x(0)=x_0", r`x-x_0=v_{0}t+\frac{at^{2}}{2}`],
  [r`y'=\cos x`, "∫ מ-0 עד pi/2", r`y(\frac{\pi}{2})-y(0)=1`],
  [r`y'=\frac{1}{x}`, "∫, y(1)=2", r`y-2=\ln x`],
  [r`\frac{dy}{y}=x\,dx`, "∫_0^x, y(0)=-3", r`\ln(-y)-\ln 3=\frac{1}{2}x^{2}`],
  [r`\frac{dv}{g-kv}=dt`, "∫", r`-\frac{1}{k}\ln|g-kv|=t+C`],
  [r`\frac{dN}{N}=k\,dt`, "∫_0^t, N(0)=N_0", r`\ln|N|-\ln|N_0|=kt`],
  ["v(t)-v(0)=gt", "+v(0)", "v(t)=gt+v(0)"],
  [r`\frac{dy}{dx}=xy`, "הפרדה", r`\frac{dy}{y}=x\,dx,y\ne 0`],
  ["y'=xy+2x+y+2", "dy|dx", r`\frac{dy}{y+2}=(x+1)\,dx,y\ne -2`],
  [r`\frac{dy}{dx}=\sin x\cos y+\sin x`, "הפרדה", r`\frac{dy}{\cos y+1}=\sin x\,dx,\cos y+1\ne 0`],
  ["y'=y(1-y)", "הפרדה", r`\frac{dy}{y(1-y)}=dx,y\ne 0,y\ne 1`],
  ["y'=e^{x+y}", "הפרדה", r`\frac{dy}{e^{y}}=e^{x}\,dx`],
  [r`y'=\frac{x^2}{1-y^2}`, "הפרדה", r`(1-y^{2})\,dy=x^{2}\,dx`],
  [r`y'\sin x=y\cos x`, "הפרדה", r`\frac{dy}{y}=\frac{\cos x\,dx}{\sin x},y\ne 0`],
  [r`m\frac{dv}{dt}=mg-kv`, "הפרדה", r`\frac{m\,dv}{mg-kv}=dt,mg-kv\ne 0`],
  [r`\frac{dT}{dt}=-k(T-20)`, "הפרדה", r`\frac{dT}{T-20}=-k\,dt,T\ne 20`],
  [r`\ln|y|=\frac{1}{2}x^2+C`, "בידוד", r`y=C_1e^{\frac{x^{2}}{2}},C_1=\pm e^{C}`],
  [r`\frac{1}{2}y^2=\frac{1}{2}x^2+C`, "y=", r`y=\pm\sqrt{x^{2}+C_1},C_1=2C`],
  [r`-\frac{1}{k}\ln|g-kv|=t+C`, "בידוד", r`v=\frac{g-C_1e^{-kt}}{k},C_1=\pm e^{-kC}`],
  [r`\ln|y|=2\ln|x|+C`, "בידוד", r`y=C_1x^{2},C_1=\pm e^{C}`],
  [r`\ln|y|-\ln 3=\frac{x^2}{2}`, "בידוד", r`y=\pm 3e^{\frac{x^{2}}{2}}`],
  [r`\ln|v|-\ln|v_0|=-kt`, "v=", r`v=v_{0}e^{-kt}`],
  // the variable is the one of the ends or of the derivative, never a constant such as g
  ["v'=g", "∫_0^t, v(0)=0", "v=gt"],
  ["y'=k", "∫_0^x", "y-y(0)=kx"],
  ["y'=k", "∫", "y=kx+C"],
  ["v'=xv", "הפרדה", r`\frac{dv}{v}=x\,dx,v\ne 0`],
  [r`dx=v_0\,dt`, "∫_0^t, x(0)=0", "x=v_{0}t"],
  [r`\frac{dx}{x}=-k\,dt`, "∫_0^t, x(0)=5", r`\ln x-\ln 5=-kt`],
  [r`dx=-kx\,dt`, "הפרדה", r`\frac{dx}{x}=-k\,dt,x\ne 0`],
  // kN(t) is a product with a function
  ["N'(t)=kN(t)", "הפרדה", r`\frac{dN}{N}=k\,dt,N\ne 0`],
  ["y'(x)=2y(x)", "הפרדה", r`\frac{dy}{y}=2\,dx,y\ne 0`],
  ["2v(0)=6", ":2", "v(0)=3"],
  ["2x(3)=y", ":2", r`3x=\frac{y}{2}`],
  ["y=2x", "+x(0)-v(0)", "y+x(0)-v(0)=2x+x(0)-v(0)"],
  ["y=2x", "+v(0)t", "y+v(0)t=2x+v(0)t"],
  // no solution is lost, and |x| isn't x
  [r`\ln|y|=2\ln|x|`, "בידוד", r`y=\pm x^{2}`],
  [r`\ln|y|=\ln|x|`, "בידוד", r`y=\pm x`],
  [r`\ln y=\ln|x|+C`, "בידוד", r`y=C_1|x|,C_1=e^{C}`],
  [r`-\frac{1}{y}=\ln|x|+C`, "בידוד", r`y=\frac{1}{C_1-\ln|x|},C_1=-C`],
  [r`y^2=|x|+C`, "בידוד", r`y=\pm\sqrt{C+|x|}`],
  [r`\ln|y|=x+C`, "x=", r`x=\ln|y|-C`],
  [r`y=C_1e^{x},\ \ C_1=\pm e^{C}`, "·2", "2y=2C_{1}e^{x}"],
  [r`\alpha+\beta=180`, "-β", r`\alpha=180-\beta`, (s, { β }) => s - β],
];

describe("an operation on both sides", () => {
  it.each(LINES)("%s   |%s", (latex, typed, next, becomes) => {
    const out = run(latex, typed);
    expect(out.next).toBe(plain(next));
    for (const x of [out.next, out.mark]) expect(() => latexToSvg(x, { fontSize: 20, color: "#000" })).not.toThrow();
    // the next line can go on
    expect(canOperate(out.next)).toBe(true);
    if (!becomes) return;
    const [before, after] = [readRelation(latex), readRelation(out.next)];
    before.sides.forEach((side, i) => {
      let seen = 0;
      for (const env of envs([...new Set([...namesOf(side.e), ...namesOf(after.sides[i].e), "x", "y", "a", "V", "β"])])) {
        const [want, got] = [becomes(evaluate(side.e, env), env), evaluate(after.sides[i].e, env)];
        if (!Number.isFinite(want) || !Number.isFinite(got)) continue;
        expect(Math.abs(want - got)).toBeLessThan(1e-7 * (1 + Math.abs(want)));
        seen++;
      }
      expect(seen).toBeGreaterThan(0);
    });
  });
  it("says what is lost in a division", () => {
    expect(run("x^2=3x", ":x").all).toContain("x=0");
    expect(run("x^2=3x", ":x").all).toContain("הולך לאיבוד");
    expect(run("x(x+1)=5x", ":(x+1)").all).not.toContain("הולך לאיבוד"); // x = −1 isn't a solution
    expect(run("2x=6", ":2").notes).toEqual([]);
  });
  it("writes the operation as it's written beside an equation", () => {
    expect(run("2x=1", "-x+1").mark).toBe("-x+1");
    expect(plain(run("2x=1", ":-2").mark)).toBe(":(-2)");
    expect(plain(run("2x=1", "*(x+1)").mark)).toBe(r`\cdot(x+1)`);
    expect(run("x^2=1", "sqrt").mark).toContain("\\sqrt");
  });
  it("tells about squaring, and about a derivative of an equation that is solved", () => {
    expect(run(r`\sqrt{x+1}=x-1`, "^2").all).toContain("בודקים");
    expect(run("x^2=3x", "'").all).toContain("לא גוזרים");
  });
  it("refuses a condition of another function, and a letter that can't be isolated", () => {
    expect(() => run("v'=2t", "∫_0^t, x(0)=5")).toThrow("$v$");
    expect(() => run("y'=2x", "∫, z(0)=5")).toThrow("$y$");
    expect(() => run(r`\ln|y|=x+C`, "z=")).toThrow("$z$");
  });
  it("puts numbered equations together", () => {
    expect(run("x=1", "(1)-2(2)")).toMatchObject({ next: "5y=5", from: r`(1)-2\cdot (2)`, mark: "" });
    expect(run("x=1", "(1)+3*(2)").next).toBe("5x=10");
    expect(run("x=1", "(3):(4)")).toMatchObject({ next: "q^{2}=4", from: "(3):(4)" });
    expect(run("x=1", "(5)+(6)").next).toBe("2x>4");
    expect(run("2x+3y=7", "-2(2)")).toMatchObject({ next: "5y=5", mark: r`-2\cdot (2)` });
    expect(run("2x+3y=7", "-2(2)", 1)).toMatchObject({ next: "5y=5", mark: "", from: r`(1)-2\cdot (2)` });
    expect(() => run("x=1", "(5)-(6)")).toThrow("באותו כיוון");
    expect(() => run("x=1", "(1)-(9)")).toThrow("(9)");
  });
  it.each([
    ["2x=6", ":0", "באפס"],
    ["2x=6", "*0", "באפס"],
    ["ax>b", ":a", "a>0"],
    ["x^2=-4", "√", "אין פתרון"],
    ["x<-3", "^2", "לא שליליים"],
    ["e^x=-2", "ln", "חיובי"],
    ["x<3", "'", "אי־שוויון"],
    ["2x=6", "שלום", "כותבים"],
    ["2x=6", "+x=3", "שוויון"],
    ["2x=6", "", "כותבים"],
    [r`y'=\frac{1}{x^2}`, "∫_{-1}^1", "לא רציפה"],
    [r`y'=\frac{1}{x}`, "∫_0^x", "לא מוגדרת"],
    ["y'=x", "∫_0^x, y(1)=2", "בגבול התחתון"],
    ["y'=x", "∫_0^∞", "אינסוף"],
    ["a=g-kv", "∫dt", "להפריד משתנים"],
    ["y'=x+y", "הפרדה", "לא מכפלה"],
    ["y''=y", "הפרדה", "סדר ראשון"],
    ["y=2x", "בידוד", "כבר מבודד"],
  ])("%s with %s is refused", (latex, typed, message) => expect(() => run(latex, typed)).toThrow(message));
  it("knows where it can be used", () => {
    for (const x of ["2x=6", "x<3", r`\frac{x}{2}\ge 1`, "a_n=3n", "f(x)=2x"]) expect(canOperate(x), x).toBe(true);
    for (const x of ["2x+6", r`\int x\,dx`, r`\begin{cases}x=1\\y=2\end{cases}`, "A=(1,2)", "x_1=2,\\ x_2=3", "", "="]) expect(canOperate(x), x).toBe(false);
  });
});
