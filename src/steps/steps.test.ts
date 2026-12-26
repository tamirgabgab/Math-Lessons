import { describe, expect, it } from "vitest";
import { evaluate, parseExpr } from "../investigate/expr";
import { mathFragments, parseParagraph } from "../para/parse";
import { latexToSvg } from "../math/latexToSvg";
import { latexToGgb } from "../solve/latexToGgb";
import type { Solved } from "./common";
import { derivativeOf } from "./derivative";
import { readExercise, solveExercise, solverFor } from "./read";

const r = String.raw;
const solve = (latex: string, hopital = false) => solveExercise(readExercise(latex), hopital);
const parse = (latex: string) => parseExpr(latexToGgb(latex).ggb);
/** Every line is a formula that MathJax can draw, and nothing was left unread. */
const valid = (s: Solved) => {
  expect(s.verified).toBe(true);
  for (const { latex = "", text = "", why = "" } of s.steps) {
    expect(latex + text + why).not.toMatch(/NaN|undefined|Infinity|ℯ/);
    for (const m of [latex, ...mathFragments(parseParagraph(`${text} ${why}`))]) if (m) expect(() => latexToSvg(m, { fontSize: 20, color: "#000" }), m).not.toThrow();
  }
};

const WAVES: [string, string | null][] = [
  [r`2\sin x=1`, r`x=\frac{\pi}{6}+2\pi k\ \lor\ x=\frac{5\pi}{6}+2\pi k`],
  [r`\sin x=\frac{1}{2}, 0^{\circ}\le x\le 360^{\circ}`, r`x=\frac{\pi}{6},\ \frac{5\pi}{6}`],
  [r`\cos\left(2x-\frac{\pi}{3}\right)=\frac{1}{2}`, r`x=\pi k\ \lor\ x=\frac{\pi}{3}+\pi k`],
  [r`\cos\frac{x}{2}=-\frac{\sqrt2}{2}`, r`x=\pm \frac{3\pi}{2}+4\pi k`],
  [r`\tan x=-\sqrt{3}`, r`x=-\frac{\pi}{3}+\pi k`],
  [r`\cot x=1`, r`x=\frac{\pi}{4}+\pi k`],
  [r`\cos x=2`, "אין פתרון"],
  [r`\sin x=\frac{1}{3}, x\in[0,2\pi]`, r`x\approx 0.34,\ 2.802`],
  [r`2\sin^2x-3\sin x+1=0,\quad 0\le x<2\pi`, r`x=\frac{\pi}{6},\ \frac{\pi}{2},\ \frac{5\pi}{6}`],
  [r`2\cos^2x+3\sin x=0`, r`x=-\frac{5\pi}{6}+2\pi k\ \lor\ x=-\frac{\pi}{6}+2\pi k`],
  [r`4\sin^2x=3`, r`x=\pm \frac{\pi}{3}+\pi k`],
  [r`\sin 2x=\cos x`, r`x=\frac{\pi}{6}+\frac{2\pi k}{3}\ \lor\ x=\frac{\pi}{2}+2\pi k`],
  [r`\sin 5x=\sin 3x, 0<x<\pi`, r`x=\frac{\pi}{8},\ \frac{3\pi}{8},\ \frac{5\pi}{8},\ \frac{7\pi}{8}`],
  [r`\cos 4x+\cos 2x=0`, r`x=\frac{\pi}{6}+\frac{\pi k}{3}`],
  [r`\cos 2x+3\cos x+2=0`, r`x=\pm \frac{2\pi}{3}+2\pi k\ \lor\ x=\pi+2\pi k`],
  [r`\cos 2x=\cos x-\sin x`, r`x=2\pi k\ \lor\ x=\frac{\pi}{4}+\pi k\ \lor\ x=\frac{\pi}{2}+2\pi k`],
  [r`1+\sin 2x=\sin x+\cos x`, r`x=2\pi k\ \lor\ x=\frac{\pi}{2}+2\pi k\ \lor\ x=-\frac{\pi}{4}+\pi k`],
  [r`\sin x=\sqrt{3}\cos x`, r`x=\frac{\pi}{3}+\pi k`],
  [r`3\sin^2x+\sin x\cos x=2`, r`x=\frac{\pi}{4}+\pi k\ \lor\ x=-\arctan 2+\pi k`],
  [r`\sin x\cos x=\frac14`, r`x=\frac{\pi}{12}+\pi k\ \lor\ x=\frac{5\pi}{12}+\pi k`],
  [r`\sqrt{3}\sin x+\cos x=1`, r`x=2\pi k\ \lor\ x=\frac{2\pi}{3}+2\pi k`],
  [r`3\sin x+4\cos x=5`, r`x=\frac{\pi}{2}-\arctan\left(\frac{4}{3}\right)+2\pi k`],
  [r`3\sin x+4\cos x=6`, "אין פתרון"],
  [r`\sin x+\sin 3x+\sin 2x=0`, r`x=\frac{\pi k}{2}\ \lor\ x=\pm \frac{2\pi}{3}+2\pi k`],
  [r`2\sin x\cos x-\sin x+2\cos x-1=0`, r`x=\pm \frac{\pi}{3}+2\pi k\ \lor\ x=-\frac{\pi}{2}+2\pi k`],
  [r`\tan x=2\sin x`, r`x=\pi k\ \lor\ x=\pm \frac{\pi}{3}+2\pi k`],
  [r`\frac{1}{\cos^2x}=2\tan x`, r`x=\frac{\pi}{4}+\pi k`],
  [r`\tan 2x=3\tan x`, r`x=\pi k\ \lor\ x=\pm \frac{\pi}{6}+\pi k`],
  [r`\frac{\cos x}{1-\sin x}=0`, r`x=-\frac{\pi}{2}+2\pi k`],
  [r`\sin^2x+\cos^2x=1`, r`x\in\mathbb{R}`],
  [r`x\cos x=\cos x`, r`x=1\ \lor\ x=\frac{\pi}{2}+\pi k`],
  [r`e^x\sin x+e^x\cos x=0`, r`x=-\frac{\pi}{4}+\pi k`],
  // with an angle that isn't a known one, only the check with numbers
  [r`3\sin x+4\cos x=2`, null],
  [r`-2\sin x-\cos x=1`, null],
  [r`3\sin x-4\cos x=2`, null],
];
describe("trigonometric equations", () => {
  it.each(WAVES)("%s", (latex, answer) => {
    const s = solve(latex);
    valid(s);
    if (answer) expect(s.answer).toBe(answer);
  });
  it("throws away what isn't in the domain", () => {
    expect(solve(r`\frac{\cos x}{1-\sin x}=0`).steps.some((x) => x.why?.includes("לא בתחום ההגדרה"))).toBe(true);
  });
});

// the answers were checked by hand; each one is also checked with numbers by the solver
const EQUATIONS: [string, string][] = [
  [r`3x+2=x-4`, r`x=-3`],
  [r`x^2-5x+6=0`, r`x_{1}=2,\quad x_{2}=3`],
  [r`2x^2-4x-3=0`, r`x_{1}=\frac{2-\sqrt{10}}{2},\quad x_{2}=\frac{2+\sqrt{10}}{2}`],
  [r`x^2=9`, r`x_{1}=-3,\quad x_{2}=3`],
  [r`x^2+x+1=0`, r`אין פתרון`],
  [r`3x^2=12x`, r`x_{1}=0,\quad x_{2}=4`],
  [r`(x-1)^2=9`, r`x_{1}=-2,\quad x_{2}=4`],
  [r`x^4-5x^2+4=0`, r`x_{1}=-2,\quad x_{2}=-1,\quad x_{3}=1,\quad x_{4}=2`],
  [r`x^3-6x^2+11x-6=0`, r`x_{1}=1,\quad x_{2}=2,\quad x_{3}=3`],
  [r`x^3=8`, r`x=2`],
  [r`x(x-2)=0`, r`x_{1}=0,\quad x_{2}=2`],
  [r`x(x-2)=3`, r`x_{1}=-1,\quad x_{2}=3`],
  [r`2(x+1)=2x+2`, r`x\in\mathbb{R}`],
  [r`x+1=x`, r`אין פתרון`],
  [r`\frac{1}{x-1}+\frac{2}{x+1}=1`, r`x_{1}=0,\quad x_{2}=3`],
  [r`\frac{x}{x-2}=\frac{2}{x-2}`, r`אין פתרון`],
  [r`\frac{x^2-4}{x-2}=0`, r`x=-2`],
  [r`\frac{x}{2}+\frac{x}{3}=5`, r`x=6`],
  [r`\frac{3}{x}=x-2`, r`x_{1}=-1,\quad x_{2}=3`],
  [r`2^x=8`, r`x=3`],
  [r`2^{x+1}=4^{x-1}`, r`x=3`],
  [r`4^x-5\cdot 2^x+4=0`, r`x_{1}=0,\quad x_{2}=2`],
  [r`e^{2x}-3e^x+2=0`, r`x_{1}=0,\quad x_{2}=\ln 2`],
  [r`3^x=5`, r`x=\frac{\ln 5}{\ln 3}`],
  [r`2^x=3^{x+1}`, r`x=\frac{\ln 3}{\ln 2-\ln 3}`],
  [r`9^x=27`, r`x=\frac{3}{2}`],
  [r`2^{x}+2^{x+1}=12`, r`x=2`],
  [r`5e^{2x}=20`, r`x=\frac{\ln 4}{2}`],
  [r`2^x=-1`, r`אין פתרון`],
  [r`2^{x^2-3x}=16`, r`x_{1}=-1,\quad x_{2}=4`],
  [r`4^x+2^x-6=0`, r`x=1`],
  [r`e^x+e^{-x}=2`, r`x=0`],
  [r`\log_2 x=3`, r`x=8`],
  [r`\log_2(x)+\log_2(x-2)=3`, r`x=4`],
  [r`\ln x+\ln(x+1)=\ln 6`, r`x=2`],
  [r`2\ln x=\ln(x+2)`, r`x=2`],
  [r`\ln^2x-3\ln x+2=0`, r`x_{1}=e,\quad x_{2}=e^{2}`],
  [r`\log_2x+\log_4x=3`, r`x=4`],
  [r`\ln(x-1)=2`, r`x=e^{2}+1`],
  [r`\log_x 8=3`, r`x=2`],
  [r`\log(x^2)=2`, r`x_{1}=-10,\quad x_{2}=10`],
  [r`x\ln x=0`, r`x=1`],
  [r`\sqrt{x+3}=x-3`, r`x=6`],
  [r`\sqrt{x}=-2`, r`אין פתרון`],
  [r`x-5\sqrt{x}+6=0`, r`x_{1}=4,\quad x_{2}=9`],
  [r`\sqrt{x+5}+\sqrt{x}=5`, r`x=4`],
  [r`\sqrt[3]{x-1}=2`, r`x=9`],
  [r`\sqrt{2x-1}=3`, r`x=5`],
  [r`x^{\frac{2}{3}}=4`, r`x=8`],
  [r`|x-2|=3`, r`x_{1}=-1,\quad x_{2}=5`],
  [r`|x-1|=2x`, r`x=\frac{1}{3}`],
  [r`|x+1|=|2x-3|`, r`x_{1}=\frac{2}{3},\quad x_{2}=4`],
  [r`x^2e^x-e^x=0`, r`x_{1}=-1,\quad x_{2}=1`],
  [r`e^x=x+2`, r`x_{1}\approx -1.8414,\quad x_{2}\approx 1.1462`],
  [r`x^3-x-1=0`, r`x\approx 1.3247`],
  [r`x^2+\sqrt2 x=0`, r`x_{1}=-\sqrt{2},\quad x_{2}=0`],
  [r`\frac{x^2-1}{x-1}=x+1`, r`x\ne 1`],
  [r`x^6-9x^3+8=0`, r`x_{1}=1,\quad x_{2}=2`],
  [r`\frac{2}{x^2-1}=\frac{1}{x-1}`, r`אין פתרון`],
  [r`(x^2-1)^2=9`, r`x_{1}=-2,\quad x_{2}=2`],
  [r`0.5x+1.2=3`, r`x=\frac{18}{5}`],
];
const INEQUALITIES: [string, string][] = [
  [r`3x+2<5x-4`, r`x>3`],
  [r`2(x-1)\le 3x`, r`x\ge -2`],
  [r`\frac{x}{2}-1>\frac{x}{3}`, r`x>6`],
  [r`x^2-5x+6<0`, r`2<x<3`],
  [r`x^2-4\ge 0`, r`x\le -2\ \lor\ x\ge 2`],
  [r`-x^2+2x+3>0`, r`-1<x<3`],
  [r`x^2+1>0`, r`x\in\mathbb{R}`],
  [r`x^2+x+1<0`, r`אין פתרון`],
  [r`(x-2)^2\le 0`, r`x=2`],
  [r`x^3-4x>0`, r`-2<x<0\ \lor\ x>2`],
  [r`\frac{x-1}{x+2}\ge 0`, r`x<-2\ \lor\ x\ge 1`],
  [r`\frac{2}{x-1}<1`, r`x<1\ \lor\ x>3`],
  [r`\frac{x^2-4}{x-3}\le 0`, r`x\le -2\ \lor\ 2\le x<3`],
  [r`\frac{1}{x}>x`, r`x<-1\ \lor\ 0<x<1`],
  [r`2^x>8`, r`x>3`],
  [r`4^x-5\cdot2^x+4<0`, r`0<x<2`],
  [r`\ln x<1`, r`0<x<e`],
  [r`\log_2(x-1)\le 3`, r`1<x\le 9`],
  [r`\sqrt{x+3}>x-3`, r`-3\le x<6`],
  [r`|x-2|<3`, r`-1<x<5`],
  [r`|2x+1|\ge 5`, r`x\le -3\ \lor\ x\ge 2`],
  [r`x+1<x`, r`אין פתרון`],
  [r`e^x(x-2)>0`, r`x>2`],
  [r`\frac{x^2-1}{x^2+1}<0`, r`-1<x<1`],
  [r`x\ln x>0`, r`x>1`],
  [r`(1/2)^x<4`, r`x>-2`],
  [r`x^4-5x^2+4\ge0`, r`x\le -2\ \lor\ -1\le x\le 1\ \lor\ x\ge 2`],
];
const SYSTEMS: [string, string][] = [
  [r`\begin{cases}x+y=5 \\ x-y=1\end{cases}`, r`(x,y)=\left(3,\ 2\right)`],
  [r`\begin{cases}2x+3y=12 \\ 3x-2y=5\end{cases}`, r`(x,y)=\left(3,\ 2\right)`],
  [r`\begin{cases}y=2x-1 \\ 3x+2y=12\end{cases}`, r`(x,y)=\left(2,\ 3\right)`],
  [r`\begin{cases}x+y=2 \\ 2x+2y=4\end{cases}`, r`y=2-x,\quad x\in\mathbb{R}`],
  [r`\begin{cases}x+y=2 \\ 2x+2y=5\end{cases}`, r`אין פתרון`],
  [r`\begin{cases}x+y=5 \\ xy=6\end{cases}`, r`(x,y)=\left(2,\ 3\right),\quad \left(3,\ 2\right)`],
  [r`\begin{cases}x^2+y^2=25 \\ x-y=1\end{cases}`, r`(x,y)=\left(-3,\ -4\right),\quad \left(4,\ 3\right)`],
  [r`\begin{cases}x^2+y^2=5 \\ x^2-y^2=3\end{cases}`, r`(x,y)=\left(-2,\ -1\right),\quad \left(-2,\ 1\right),\quad \left(2,\ -1\right),\quad \left(2,\ 1\right)`],
  [r`\begin{cases}xy=12 \\ x^2+y^2=25\end{cases}`, r`(x,y)=\left(-4,\ -3\right),\quad \left(-3,\ -4\right),\quad \left(3,\ 4\right),\quad \left(4,\ 3\right)`],
  [r`\begin{cases}y=x^2 \\ y=x+2\end{cases}`, r`(x,y)=\left(-1,\ 1\right),\quad \left(2,\ 4\right)`],
  [r`\begin{cases}\frac{x}{2}+y=4 \\ x-y=2\end{cases}`, r`(x,y)=\left(4,\ 2\right)`],
  [r`\begin{cases}3x=6 \\ x+2y=8\end{cases}`, r`(x,y)=\left(2,\ 3\right)`],
  [r`\begin{cases}2^x=y \\ y=8\end{cases}`, r`(x,y)=\left(3,\ 8\right)`],
  [r`\begin{cases}x^2+y^2=1 \\ x+y=5\end{cases}`, r`אין פתרון`],
  // dividing by x or by 2x + 1 would lose solutions
  [r`\begin{cases}x^2+y^2=4 \\ xy=x\end{cases}`, r`(x,y)=\left(-\sqrt{3},\ 1\right),\quad \left(0,\ -2\right),\quad \left(0,\ 2\right),\quad \left(\sqrt{3},\ 1\right)`],
  [r`\begin{cases}x^2-y^2=x \\ 2xy+y=0\end{cases}`, r`(x,y)=\left(-\frac{1}{2},\ -\frac{\sqrt{3}}{2}\right),\quad \left(-\frac{1}{2},\ \frac{\sqrt{3}}{2}\right),\quad \left(0,\ 0\right),\quad \left(1,\ 0\right)`],
  [r`\begin{cases}x^2+xy=10 \\ y=x+1\end{cases}`, r`(x,y)=\left(-\frac{5}{2},\ -\frac{3}{2}\right),\quad \left(2,\ 3\right)`],
  [r`\begin{cases}x^2+y=7 \\ x+y^2=11\end{cases}`, r`(x,y)=\left(-3.2832,\ -3.7793\right),\quad \left(-1.8481,\ 3.5844\right),\quad \left(2,\ 3\right),\quad \left(3.1313,\ -2.8051\right)`],
];
const LIMITS: [string, string][] = [
  [r`\lim_{x\to 2}\left(x^2+1\right)`, r`5`],
  [r`\lim_{x\to 2}\frac{x^2-4}{x-2}`, r`4`],
  [r`\lim_{x\to 3}\frac{x^2-5x+6}{x^2-9}`, r`\frac{1}{6}`],
  [r`\lim_{x\to 3}\frac{\sqrt{x+1}-2}{x-3}`, r`\frac{1}{4}`],
  [r`\lim_{x\to 0}\frac{\sin 3x}{x}`, r`3`],
  [r`\lim_{x\to 0}\frac{\sin 3x}{\sin 5x}`, r`\frac{3}{5}`],
  [r`\lim_{x\to 0}\frac{1-\cos x}{x^2}`, r`\frac{1}{2}`],
  [r`\lim_{x\to 0}\frac{e^{2x}-1}{x}`, r`2`],
  [r`\lim_{x\to 0}\frac{\ln(1+x)}{x}`, r`1`],
  [r`\lim_{x\to 1}\frac{\ln x}{x-1}`, r`1`],
  [r`\lim_{x\to 0}\frac{\tan x}{2x}`, r`\frac{1}{2}`],
  [r`\lim_{x\to 0}\frac{x-\sin x}{x^3}`, r`\frac{1}{6}`],
  [r`\lim_{x\to 1}\frac{1}{x-1}`, r`הגבול לא קיים`],
  [r`\lim_{x\to 0}\frac{1}{x^2}`, r`\infty`],
  [r`\lim_{x\to 0}\frac{|x|}{x}`, r`הגבול לא קיים`],
  [r`\lim_{x\to 2^+}\frac{x+1}{x-2}`, r`\infty`],
  [r`\lim_{x\to 1}\frac{1}{x-1}-\frac{2}{x^2-1}`, r`\frac{1}{2}`],
  [r`\lim_{x\to 0}\frac{1}{x}-\frac{1}{\sin x}`, r`0`],
  [r`\lim_{x\to 0^+}\left(x\ln x\right)`, r`0`],
  [r`\lim_{x\to 0^+}\left(x^x\right)`, r`1`],
  [r`\lim_{x\to 0}\left(x\sin\frac{1}{x}\right)`, r`0`],
  [r`\lim_{x\to 0}\left((1+3x)^{\frac{1}{x}}\right)`, r`e^{3}`],
  [r`\lim_{x\to 0}\left((\cos x)^{\frac{1}{x^2}}\right)`, r`\frac{1}{\sqrt{e}}`],
  [r`\lim_{x\to 0}\frac{x}{\sqrt{x+4}-2}`, r`4`],
  [r`\lim_{x\to 0}\frac{\sqrt{x+3}-\sqrt{3}}{x}`, r`\frac{\sqrt{3}}{6}`],
  [r`\lim_{x\to 0}\frac{2^x-1}{x}`, r`\ln 2`],
  [r`\lim_{x\to 0^+}\left(\ln x\right)`, r`-\infty`],
  [r`\lim_{x\to 0}\left(e^{\frac{1}{x}}\right)`, r`הגבול לא קיים`],
  [r`\lim_{x\to 1}\frac{\sin(x-1)}{x^2-1}`, r`\frac{1}{2}`],
  [r`\lim_{x\to \infty}\frac{3x^2+x-1}{2x^2+5}`, r`\frac{3}{2}`],
  [r`\lim_{x\to \infty}\frac{x+1}{x^2+3}`, r`0`],
  [r`\lim_{x\to \infty}\frac{x^3}{x^2+1}`, r`\infty`],
  [r`\lim_{x\to \infty}\left(x^3-5x^2\right)`, r`\infty`],
  [r`\lim_{x\to -\infty}\left(x^3-5x^2\right)`, r`-\infty`],
  [r`\lim_{x\to \infty}\left(\sqrt{x^2+x}-x\right)`, r`\frac{1}{2}`],
  [r`\lim_{x\to \infty}\left(\sqrt{x+1}-\sqrt{x}\right)`, r`0`],
  [r`\lim_{x\to \infty}\frac{\sqrt{x^2+1}}{x}`, r`1`],
  [r`\lim_{x\to -\infty}\frac{\sqrt{4x^2+1}}{x-1}`, r`-2`],
  [r`\lim_{x\to \infty}\frac{\ln x}{x}`, r`0`],
  [r`\lim_{x\to \infty}\frac{x^2}{e^x}`, r`0`],
  [r`\lim_{x\to \infty}\left(xe^{-x}\right)`, r`0`],
  [r`\lim_{x\to \infty}\left((1+\frac{2}{x})^x\right)`, r`e^{2}`],
  [r`\lim_{x\to \infty}\left((\frac{x+1}{x-1})^x\right)`, r`e^{2}`],
  [r`\lim_{x\to \infty}\frac{\sin x}{x}`, r`0`],
  [r`\lim_{x\to \infty}\left(\sin x\right)`, r`הגבול לא קיים`],
  [r`\lim_{x\to \infty}\frac{3^x+2^x}{3^x-1}`, r`1`],
  [r`\lim_{x\to \infty}\left(e^{-x}+3\right)`, r`3`],
  [r`\lim_{x\to \infty}\left(x-\ln x\right)`, r`\infty`],
  [r`\lim_{x\to \infty}\left(\arctan x\right)`, r`\frac{\pi}{2}`],
  [r`\lim_{x\to \infty}\left(\ln\frac{x+1}{x}\right)`, r`0`],
  [r`\lim_{x\to \infty}\frac{x+\sin x}{x}`, r`1`],
  [r`\lim_{x\to \infty}\left(x\sin\frac{1}{x}\right)`, r`1`],
  [r`\lim_{x\to \infty}\left(x^{\frac{1}{x}}\right)`, r`1`],
  [r`\lim_{x\to \infty}\frac{x^5}{e^x}`, r`0`],
  [r`\lim_{x\to \infty}\frac{e^x-e^{-x}}{e^x+e^{-x}}`, r`1`],
  [r`\lim_{x\to \infty}\left(\sqrt{\frac{4x+1}{x}}\right)`, r`2`],
  [r`\lim_{x\to \infty}\frac{1}{x}`, r`0`],
  [r`\lim_{x\to \infty}\left(x^2+3x\right)`, r`\infty`],
  [r`\lim_{x\to 0}\frac{e^x-1-x}{x^2}`, r`\frac{1}{2}`],
  [r`\lim_{x\to 2}\frac{x^3-8}{x-2}`, r`12`],
  [r`\lim_{x\to 0}\frac{\sin x}{x^2}`, r`הגבול לא קיים`],
];
const MORE: [string, string][] = [
  [r`\frac{2x-1}{3}-\frac{x+2}{4}=1`, r`x=\frac{22}{5}`],
  [r`\frac{x+1}{x-2}-\frac{3}{x}=\frac{6}{x^2-2x}`, r`אין פתרון`],
  [r`x^2-2\sqrt{3}x+3=0`, r`x=\sqrt{3}`],
  [r`2x^3-x^2-8x+4=0`, r`x_{1}=-2,\quad x_{2}=\frac{1}{2},\quad x_{3}=2`],
  [r`(x^2-3x)^2-2(x^2-3x)-8=0`, r`x_{1}=-1,\quad x_{2}=1,\quad x_{3}=2,\quad x_{4}=4`],
  [r`\frac{2}{x}=\frac{2}{x}`, r`x\ne 0`],
  [r`x^2+4x+1=0`, r`x_{1}=-2-\sqrt{3},\quad x_{2}=-2+\sqrt{3}`],
  [r`0.2x^2-x+0.8=0`, r`x_{1}=1,\quad x_{2}=4`],
  [r`e^{x}(x^2-3)=0`, r`x_{1}=-\sqrt{3},\quad x_{2}=\sqrt{3}`],
  [r`3\cdot 2^x=2\cdot 3^x`, r`x=1`],
  [r`25^x-6\cdot 5^x+5=0`, r`x_{1}=0,\quad x_{2}=1`],
  [r`2^{2x+1}-5\cdot 2^x+2=0`, r`x_{1}=-1,\quad x_{2}=1`],
  [r`5^{x}\cdot 25=\sqrt5`, r`x=-\frac{3}{2}`],
  [r`\left(\frac{1}{2}\right)^{x-1}=8`, r`x=-2`],
  [r`\ln(x^2-3)=\ln(2x)`, r`x=3`],
  [r`\log_3(x+1)-\log_3(x-1)=1`, r`x=2`],
  [r`\log_2^2x=9`, r`x_{1}=\frac{1}{8},\quad x_{2}=8`],
  [r`e^{x^2-1}=1`, r`x_{1}=-1,\quad x_{2}=1`],
  [r`\ln x=-1`, r`x=e^{-1}`],
  [r`\ln\left(\frac{x}{x-1}\right)=0`, r`אין פתרון`],
  [r`\sqrt{2x+3}-\sqrt{x+1}=1`, r`x_{1}=-1,\quad x_{2}=3`],
  [r`\sqrt{x^2-9}=4`, r`x_{1}=-5,\quad x_{2}=5`],
  [r`\sqrt{x+1}=\sqrt{2x-3}`, r`x=4`],
  [r`\sqrt{x}\left(x-4\right)=0`, r`x_{1}=0,\quad x_{2}=4`],
  [r`x+\sqrt{x}=6`, r`x=4`],
  [r`t^2-4=0`, r`t_{1}=-2,\quad t_{2}=2`],
  [r`|x|=5`, r`x_{1}=-5,\quad x_{2}=5`],
  [r`|x^2-4|=3`, r`x_{1}=-\sqrt{7},\quad x_{2}=-1,\quad x_{3}=1,\quad x_{4}=\sqrt{7}`],
  [r`x=\frac{1}{x}`, r`x_{1}=-1,\quad x_{2}=1`],
  [r`\frac{1}{x^2}=4`, r`x_{1}=-\frac{1}{2},\quad x_{2}=\frac{1}{2}`],
  [r`x^2=-4`, r`אין פתרון`],
  [r`x^5=x`, r`x_{1}=-1,\quad x_{2}=0,\quad x_{3}=1`],
  [r`x^2-2x+1=0`, r`x=1`],
  [r`x^2>9`, r`x<-3\ \lor\ x>3`],
  [r`\frac{x+3}{x-1}\ge 2`, r`1<x\le 5`],
  [r`x(x-1)(x+2)<0`, r`x<-2\ \lor\ 0<x<1`],
  [r`(x-1)^2(x-3)>0`, r`x>3`],
  [r`\frac{1}{x}+\frac{1}{x-1}>0`, r`0<x<\frac{1}{2}\ \lor\ x>1`],
  [r`e^{2x}-e^x\ge 0`, r`x\ge 0`],
  [r`\ln(x^2-3)<0`, r`-2<x<-\sqrt{3}\ \lor\ \sqrt{3}<x<2`],
  [r`\sqrt{x-1}<3`, r`1\le x<10`],
  [r`3-x>0`, r`x<3`],
  [r`-2x\le 6`, r`x\ge -3`],
  [r`\frac{x^2}{x-1}>0`, r`x>1`],
  [r`x^2-2x-1\le0`, r`1-\sqrt{2}\le x\le 1+\sqrt{2}`],
  [r`|x|>-1`, r`x\in\mathbb{R}`],
  [r`\ln x+\ln(x-1)>\ln 2`, r`x>2`],
  [r`2^{-x}\ge\frac{1}{8}`, r`x\le 3`],
  [r`\begin{cases}x^2-y=1\\x+y=5\end{cases}`, r`(x,y)=\left(-3,\ 8\right),\quad \left(2,\ 3\right)`],
  [r`\begin{cases}\frac{1}{x}+\frac{1}{y}=1\\x+y=4\end{cases}`, r`(x,y)=\left(2,\ 2\right)`],
  [r`\begin{cases}2^x\cdot 2^y=8\\x-y=1\end{cases}`, r`(x,y)=\left(2,\ 1\right)`],
  [r`\begin{cases}a+b=3\\a-b=1\end{cases}`, r`(a,b)=\left(2,\ 1\right)`],
  [r`\begin{cases}x^2+y^2=13\\x^2-xy=-2\end{cases}`, r`(x,y)=\left(-2,\ -3\right),\quad \left(-\frac{\sqrt{2}}{2},\ -\frac{5 \sqrt{2}}{2}\right),\quad \left(\frac{\sqrt{2}}{2},\ \frac{5 \sqrt{2}}{2}\right),\quad \left(2,\ 3\right)`],
  [r`\begin{cases}\ln x+\ln y=0\\x+y=\frac{5}{2}\end{cases}`, r`(x,y)=\left(\frac{1}{2},\ 2\right),\quad \left(2,\ \frac{1}{2}\right)`],
  [r`\lim_{x\to 0}\frac{\sqrt{1+x}-\sqrt{1-x}}{x}`, r`1`],
  [r`\lim_{x\to 1}\frac{x^3-1}{x^2-1}`, r`\frac{3}{2}`],
  [r`\lim_{x\to 4}\frac{\sqrt{x}-2}{x-4}`, r`\frac{1}{4}`],
  [r`\lim_{x\to 0}\frac{\tan 3x}{\sin 2x}`, r`\frac{3}{2}`],
  [r`\lim_{x\to 0}\frac{1-\cos 2x}{x\sin x}`, r`2`],
  [r`\lim_{x\to 0}\frac{e^x-e^{-x}}{x}`, r`2`],
  [r`\lim_{x\to\infty}\left(1-\frac{1}{x}\right)^{2x}`, r`\frac{1}{e^{2}}`],
  [r`\lim_{x\to\infty}\left(\frac{x}{x+1}\right)^x`, r`\frac{1}{e}`],
  [r`\lim_{x\to 0^+}\frac{\ln x}{x}`, r`-\infty`],
  [r`\lim_{x\to\infty}\frac{\ln(x^2+1)}{\ln x}`, r`2`],
  [r`\lim_{x\to\infty}x\left(\sqrt{x^2+1}-x\right)`, r`\frac{1}{2}`],
  [r`\lim_{x\to -\infty}\left(\sqrt{x^2+x}+x\right)`, r`-\frac{1}{2}`],
  [r`\lim_{x\to\infty}\frac{2x^2-x^3}{x^2+4}`, r`-\infty`],
  [r`\lim_{x\to 0}\frac{\arctan x}{x}`, r`1`],
  [r`\lim_{x\to 0}\frac{x^2\sin\frac{1}{x}}{x}`, r`0`],
  [r`\lim_{x\to 0}\left(1+\sin x\right)^{\frac{1}{x}}`, r`e`],
  [r`\lim_{x\to \frac{\pi}{2}}\frac{\cos x}{x-\frac{\pi}{2}}`, r`-1`],
  [r`\lim_{x\to 2}\frac{|x-2|}{x-2}`, r`הגבול לא קיים`],
  [r`\lim_{x\to 0}\frac{\ln(1+3x)}{\sin 2x}`, r`\frac{3}{2}`],
  [r`\lim_{x\to 1}\frac{\sqrt[3]{x}-1}{x-1}`, r`\frac{1}{3}`],
  [r`\lim_{x\to\infty}\frac{e^{2x}+x}{e^{2x}-1}`, r`1`],
  [r`\lim_{x\to\infty}\left(\ln(x+1)-\ln x\right)`, r`0`],
  [r`\lim_{x\to 0}\frac{\sin x-x\cos x}{x^3}`, r`\frac{1}{3}`],
  [r`\lim_{n\to\infty}\frac{n^2+1}{3n^2-n}`, r`\frac{1}{3}`],
  [r`\lim_{x\to 0^+}\left(\sin x\right)^x`, r`1`],
  [r`\lim_{x\to 3^-}\frac{x}{x-3}`, r`-\infty`],
  [r`\lim_{x\to\infty}\frac{\cos x}{x}`, r`0`],
  [r`\lim_{x\to\infty}\frac{2^x}{x^3}`, r`\infty`],
  [r`\lim_{x\to-\infty}xe^x`, r`0`],
  [r`f(x)=\frac{(x-1)^2}{x+3}`, r`f'(x)=\frac{x^{2}+6 x-7}{\left(x+3\right)^{2}}`],
  [r`f(x)=\ln\frac{x+1}{x-1}`, r`f'(x)=-\frac{2}{\left(x+1\right) \left(x-1\right)}`],
  [r`f(x)=e^{\sin x}`, r`f'(x)=e^{\sin x} \cos x`],
  [r`y=\frac{1}{\sqrt{x}}`, r`y'=-\frac{1}{2 x \sqrt{x}}`],
  [r`f(x)=x^2\ln^3x`, r`f'(x)=x \ln^{2} x \cdot \left(2 \ln x+3\right)`],
  [r`f(x)=\sqrt{\frac{x}{x+1}}`, r`f'(x)=\frac{1}{2 \sqrt{\frac{x}{x+1}}} \cdot \frac{1}{\left(x+1\right)^{2}}`],
  [r`f(x)=\left(\sin x\right)^{x}`, r`f'(x)=\left(\sin x\right)^{x} \left(\ln\left(\sin x\right)+\frac{x \cos x}{\sin x}\right)`],
  [r`f(x)=|x|`, r`f'(x)=\frac{\left|x\right|}{x}`],
  [r`f(x)=xe^x\sin x`, r`f'(x)=e^{x} \left(\sin x+x \sin x+x \cos x\right)`],
  [r`f(x)=\arcsin(x^2)`, r`f'(x)=\frac{2 x}{\sqrt{1-x^{4}}}`],
  [r`f(x)=\frac{e^{2x}}{1+e^{2x}}`, r`f'(x)=\frac{2 e^{2 x}}{\left(1+e^{2 x}\right)^{2}}`],
  [r`f(x)=\cot x`, r`f'(x)=-\frac{1}{\sin^{2} x}`],
];
const DERIVATIVES = [
  "x^3-4x+1", "5", r`x^2e^x`, r`\frac{x^2+1}{x-1}`, r`\sin(3x)`, "(x^2+1)^5", r`\sqrt{x^2+1}`, r`\ln(x^2+1)`, "e^{-x^2}", r`x\ln x`, r`\frac{\ln x}{x}`, r`\sin^2x`, r`e^{2x}\cos(3x)`, "x^x",
  r`\frac{e^x}{x^2}`, r`3x^2-\frac{2}{x}+\sqrt x`, r`\arctan(2x)`, "2^{3x}", r`\sqrt{x}(x-3)`, r`\tan(x)`, r`\frac{\sin x}{1+\cos x}`, r`\sin(\cos(x^2))`, r`\log_2(x)`, r`\frac{\sqrt{x}}{x+1}`,
];

describe("solving in steps", () => {
  it.each([...EQUATIONS, ...INEQUALITIES, ...SYSTEMS, ...LIMITS, ...MORE])("%s", (latex, answer) => {
    const s = solve(latex);
    expect(s.answer).toBe(answer);
    valid(s);
  });

  it.each(LIMITS)("L'Hôpital: %s", (latex, answer) => {
    const s = solve(latex, true);
    expect(s.answer).toBe(answer);
    valid(s);
    expect(s.steps.length).toBeLessThan(22);
  });

  it.each(DERIVATIVES)("the derivative of %s", (latex) => {
    valid(solve(latex));
    const f = parse(latex);
    const d = derivativeOf(f, "x");
    for (const x of [0.7, 1.9, 3.3]) {
      const slope = (evaluate(f, { x: x + 1e-5 }) - evaluate(f, { x: x - 1e-5 })) / 2e-5;
      const value = evaluate(d, { x });
      expect(Math.abs(value - slope) / (1 + Math.abs(slope))).toBeLessThan(1e-5);
    }
  });
});

describe("the steps are those of the board", () => {
  const text = (latex: string, hopital = false) => solve(latex, hopital).steps.map((s) => `${s.why ?? ""} ${s.latex ?? s.text}`).join("\n");

  it("throws out a root that isn't in the domain", () => {
    expect(text(r`\sqrt{x+3}=x-3`)).toContain("x=1");
    expect(solve(r`\sqrt{x+3}=x-3`).answer).toBe("x=6");
    expect(text(r`\log_2(x)+\log_2(x-2)=3`)).toContain("x>2");
  });

  it("uses algebra before L'Hôpital", () => {
    const limit = r`\lim_{x\to 3}\frac{\sqrt{x+1}-2}{x-3}`;
    expect(text(limit)).toContain("צמוד");
    expect(text(limit)).not.toContain("לופיטל");
    expect(text(limit, true)).toContain("לופיטל");
    expect(solve(limit).usedRule).toBe(false);
    expect(solve(limit, true).usedRule).toBe(true);
  });

  it("says that L'Hôpital goes round in circles", () => {
    expect(text(r`\lim_{x\to\infty}\frac{\sqrt{x^2+1}}{x}`, true)).toContain("לא מתקדם");
  });
});

describe("reading the exercise", () => {
  it("knows what is asked", () => {
    const kind = (latex: string) => readExercise(latex).kind;
    expect(kind("x^2=4")).toBe("equation");
    expect(kind(r`x^2\leq 4`)).toBe("inequality");
    expect(kind(r`x^2\geq 4`)).toBe("inequality");
    expect(kind(r`\begin{cases}x+y=5\\x-y=1\end{cases}`)).toBe("system");
    expect(kind(r`\lim_{x\to 0}\frac{\sin x}{x}`)).toBe("limit");
    expect(kind("f(x)=x^2")).toBe("function");
    expect(readExercise(r`\frac{d}{dx}\left(x^2\right)`)).toMatchObject({ kind: "function", asked: true });
    expect(readExercise("(x^2+1)'")).toMatchObject({ kind: "function", asked: true });
    expect(readExercise("g(t)=t^2")).toMatchObject({ v: "t", name: "g" });
    expect(readExercise(r`\lim_{x\to -\infty}e^x`)).toMatchObject({ to: -1 });
    expect(readExercise(r`\lim_{x\to 2^-}\frac{1}{x-2}`)).toMatchObject({ side: -1 });
  });

  it.each([
    ["ax^2+bx=0", "כמה אותיות"], [r`\int x\,dx`, "אינטגרלים"], [r`\sum_{n=1}^{\infty}\frac{1}{n}`, "סדרות וטורים"], [r`\begin{pmatrix}1&2\\3&4\end{pmatrix}`, "דירוג מטריצות"], ["1<x<3", "כפול"], ["2+3=5", "אין כאן נעלם"],
    [r`\sin x=x`, "לא נפתרת כאן בצעדים"], [r`x^2=4, 0\le x\le 3`, "רק במשוואה טריגונומטרית"], [r`\sin x=1, x<2`, "תחום"],
  ])("explains why it doesn't solve %s", (latex, message) => {
    expect(() => solve(latex)).toThrow(message);
  });

  it("sends each equation to the tool that solves it", () => {
    expect(solverFor("x^2=4")).toBe("steps");
    expect(solverFor(r`\int x^2\,dx`)).toBe("integral");
    expect(solverFor(r`\sum_{n=1}^{\infty}\frac{1}{n^2}`)).toBe("series");
    expect(solverFor(r`\begin{pmatrix}1&2\\3&4\end{pmatrix}`)).toBe("rowreduce");
    expect(solverFor(r`\begin{vmatrix}1&2\\3&4\end{vmatrix}`)).toBe("matrix");
    expect(solverFor(r`\begin{cases}x+y+z=5\\x-y=1\\x+z=2\end{cases}`)).toBe("rowreduce");
    expect(solverFor("a^2+b^2=c^2")).toBeNull();
    expect(solverFor("5")).toBeNull();
    expect(solverFor(r`\vec{a}\cdot\vec{b}`)).toBeNull();
  });
});
