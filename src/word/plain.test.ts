import { describe, expect, it } from "vitest";
import { plainText, toPlain } from "./plain";

const r = String.raw;
describe("equations as text", () => {
  const cases: [string, string][] = [
    ["x^2-5x+6=0", "x² - 5x + 6 = 0"],
    [r`x_{1,2}=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`, "x₁,₂ = (-b ± √(b² - 4ac))/(2a)"],
    [r`\frac{1}{2}x+\frac{3}{4}`, "(1/2)x + 3/4"],
    [r`\frac{x+1}{x-2}`, "(x + 1)/(x - 2)"],
    [r`\left(\frac12\right)^2`, "(1/2)²"],
    [r`\left(x+1\right)^{2}=(x+1)^3`, "(x + 1)² = (x + 1)³"],
    [r`e^{x+1}+2^{\frac{x}{2}}+e^{-x}`, "eˣ⁺¹ + 2^(x/2) + e⁻ˣ"],
    [r`x\sin 2x+\sin^2x+\sin(x)`, "x sin 2x + sin² x + sin(x)"],
    [r`\ln x-3\ln|x-1|`, "ln x - 3ln|x - 1|"],
    [r`-3<x\le 5`, "-3 < x ≤ 5"],
    [r`a\cdot(-2)=-2a`, "a·(-2) = -2a"],
    [r`P(A|B)=0.3`, "P(A|B) = 0.3"],
    [r`|x|-3=0`, "|x| - 3 = 0"],
    [r`x_1=2,\ x_2=-3`, "x₁ = 2, x₂ = -3"],
    [r`f'(x)=3x^2`, "f'(x) = 3x²"],
    [r`f(x)=x^4,\quad f''(1)=12`, "f(x) = x⁴, f''(1) = 12"],
    [r`\int_0^1 x^2dx`, "∫₀¹ x²dx"],
    [r`\sum_{n=1}^{\infty}\frac{1}{n^2}`, "∑[n = 1 → ∞] 1/n²"],
    [r`\lim_{x\to 0}\frac{\sin x}{x}=1`, "lim[x → 0] (sin x)/x = 1"],
    [r`\alpha=30^\circ`, "α = 30°"],
    [r`\sqrt{x}+\sqrt[3]{x+1}`, "√x + ∛(x + 1)"],
    [r`\binom{5}{2}`, "(5, 2)"],
    [r`A=\begin{pmatrix}1&2\\3&-4\end{pmatrix}`, "A =\n(1  2)\n(3  -4)"],
    [r`\begin{cases}2x+y=1\\x-y=2\end{cases}`, "{2x + y = 1\n{x - y = 2"],
    [r`\begin{aligned}2x&=4\\x&=2\end{aligned}`, "2x = 4\nx = 2"],
    [r`\begin{vmatrix}1&2\\3&4\end{vmatrix}=-2`, "|1  2|\n|3  4|\n= -2"],
    [r`x=2\text{ או }x=3`, "x = 2 \u2067או\u2069 x = 3"],
    [r`\textcolor{#ff0000}{x}+\boxed{y=2}`, "x + y = 2"],
    [r`\overline{x}+\vec{u}`, "x\u0305 + u\u20d7"],
    [r`A^{T}\cup B\subseteq C`, "Aᵀ ∪ B ⊆ C"],
    [r`a_{n+1}=2a_n`, "aₙ₊₁ = 2aₙ"],
    [r`S_{ABC}`, "S_ABC"],
    [r`x\in\mathbb{R}`, "x ∈ ℝ"],
    [r`\sin\frac{x}{2}\cdot\cos\left(x\right)`, "sin (x/2)·cos(x)"],
    [r`\int_0^{\pi}\sin x\,dx`, "∫[0 → π] sin x dx"],
    [r`(x^2)^3+(2x)^2`, "(x²)³ + (2x)²"],
    [r`\left.x^2\right|_0^1=x^3\Big|_0^2`, "x²|₀¹ = x³|₀²"],
    [r`\frac{dy}{dx}+\frac{d^2y}{dx^2}+\partial_x f`, "dy/dx + d²y/dx² + ∂ₓf"],
    [r`x\cdot-3+n!-1`, "x·-3 + n! - 1"],
    [r`2x(x+1)(x-1)`, "2x(x + 1)(x - 1)"],
    [r`\log_2 8=3`, "log₂ 8 = 3"],
  ];
  it.each(cases)("%s", (latex, text) => expect(toPlain(latex)).toBe(text));
});

describe("a message", () => {
  const bare = (s: string) => s.replace(/[\u200e\u2066-\u2069]/g, "");
  it("Hebrew with formulas, titles and sections", () => {
    const text = plainText([{ source: "# משוואה\nפתרו את $x^2=4$ **היום** ב-\\$5" }, { source: "$$x^2=4$$\n$$x=\\pm 2$$", page: { align: "center" } }, { source: "א. ראשון\nב. $x=1$\n- נקודה" }]);
    expect(bare(text)).toBe("*משוואה*\nפתרו את x² = 4 *היום* ב-$5\nx² = 4\nx = ±2\nא. ראשון\nב. x = 1\n• נקודה");
  });
  it("a marker on words stays only as an emphasis", () => {
    expect(bare(plainText([{ source: "נתון ==משולש $x=3$== וגם ??זווית??" }]))).toBe("נתון *משולש* x = 3 וגם *זווית*");
  });
  it("an equation keeps its direction", () => {
    expect(plainText([{ source: "אם $x<3$ אז" }])).toBe("אם \u2066x < 3\u2069 אז");
    expect(plainText([{ source: "$$x<3$$" }])).toBe("\u200e\u2066x < 3\u2069");
  });
});
