import { describe, expect, it } from "vitest";
import { latexFile, mathTex, type LatexPiece } from "./latex";

const R = String.raw;
const body = (...pieces: LatexPiece[]) => latexFile("א", "", [{ pieces }]).split("\\maketitle\n\n")[1].replace("\n\n\\end{document}\n", "");
const page = (...lines: string[]) => body({ source: lines.join("\n"), page: { align: "center" } });
const text = (source: string) => body({ source });

describe("text", () => {
  it("escapes what LaTeX reads as commands", () => {
    expect(text("50% & יותר_מזה #3 {א} ~ ^ א\\ב")).toBe(R`50\% \& יותר\_מזה \#3 \{א\} \textasciitilde{} \textasciicircum{} א\textbackslash{}ב`);
  });
  it("signs of math are written as math, one after the other in one piece", () => {
    expect(text("הזווית 30° ו-α≤β, x² 😀")).toBe(R`הזווית \babelsublr{30\(^{\circ}\)} ו-\(\alpha\le\beta\), \babelsublr{x\(^{2}\)} 😀`);
  });
  it("f(x) inside Hebrew keeps its direction, without the bracket that is around it", () => {
    expect(text("נתונה (ראו g(f(x))), וגם f(x)=x+1. משוואה (1)")).toBe(R`נתונה (ראו \babelsublr{g(f(x))}), וגם \babelsublr{f(x)=x+1}. משוואה (1)`);
  });
  it("a bracket at the start of a line isn't an option of the command before it", () => {
    expect(text("- [1,2] קטע")).toContain(R`\item {[}1,2] קטע`);
    expect(text("שורה\n[שנייה]")).toBe("שורה\\\\\n{[}שנייה]");
  });
  it("sections with their own marks, one list inside the other", () => {
    expect(text("א. חשב $x$\n\t(1) ראשון\n\t(2) שני\nב. **שרטט**")).toBe(R`\begin{enumerate}
\item[א.] חשב $x$
\begin{enumerate}
\item[(1)] ראשון
\item[(2)] שני
\end{enumerate}
\item[ב.] \textbf{שרטט}
\end{enumerate}`);
    // 1. 2. 3. are counted by LaTeX
    expect(text("1. אחד\n2. שתיים")).toBe("\\begin{enumerate}\n\\item אחד\n\\item שתיים\n\\end{enumerate}");
  });
  it("English is written from left to right", () => {
    expect(page("Let $x$ be")).toBe("\\begin{otherlanguage}{english}\nLet $x$ be\n\\end{otherlanguage}");
  });
});

it("a bracket after a formula keeps the space before it", () => {
  expect(text("הקטע $x$ [1,2] כאן")).toBe("הקטע $x$ {[}1,2] כאן");
});

describe("equations", () => {
  it("lines that stand together meet at their sign, and the number is a tag", () => {
    expect(page("$$x+1=5$$", R`$$(2)\quad x=4$$`)).toBe("\\begin{align*}\nx+1 &=5 \\\\\nx &=4 \\tag{2}\n\\end{align*}");
    expect(page(R`$$(1)\quad \boxed{x=\textcolor{#e03131}{4}}$$`)).toBe("\\[\n\\boxed{x=4} \\tag{1}\n\\]");
  });
  it("an expression stands above a line that opens with =", () => {
    expect(page("$$(x+1)^2$$", "$$=x^2+2x+1$$")).toBe("\\begin{align*}\n(x+1)^2 & \\\\\n &=x^{2}+2x+1\n\\end{align*}");
  });
  it("powers in a row are one power, in words and in an equation", () => {
    expect(text("הגודל 10⁻³ ו-a₁₂")).toBe(R`הגודל \babelsublr{10\(^{-3}\)} ו-\babelsublr{a\(_{12}\)}`);
    expect(mathTex("x¹²+1")).toBe("x^{12}+1");
    expect(text("הפונקציה eˣ")).toBe(R`הפונקציה \babelsublr{e\(^{x}\)}`);
  });
  it("signs that LaTeX doesn't take inside words", () => {
    expect(mathTex(R`v=\text{a_b #1 $x_1$ \%}`)).toBe(R`v=\text{a\_b \#1 $x_1$ \%}`);
  });
  it("the spaces around Hebrew are outside it", () => {
    expect(mathTex(R`x=1\text{ או }x>0 וגם \text{אם f(x) חיובית}`)).toBe(R`x=1\ \text{או}\ x>0\ \text{וגם}\ \text{אם \babelsublr{f(x)} חיובית}`);
  });
  it("what only MathJax reads is written the way LaTeX does", () => {
    expect(mathTex(R`\begin{align*}&a≤b\end{align*} % note`)).toBe(R`\begin{aligned}{}&a\le b\end{aligned}`);
    expect(page(R`$$a\\b$$`)).toBe("\\[\n\\begin{gathered}\na\\\\b\n\\end{gathered}\n\\]");
  });
});

describe("the file", () => {
  const file = latexFile("שיעור 1", "1.2.2027", [{ name: "חקירה", pieces: [{ source: "# שאלה" }, { file: "figures/figure-1.png", width: 9 }] }, { pieces: [{ source: "סוף" }] }]);
  it("has the title, the names of the pages above the headings, and the pictures", () => {
    for (const x of [R`\title{שיעור 1}`, R`\date{1.2.2027}`, R`\section*{חקירה}`, R`\subsection*{שאלה}`, R`\includegraphics[width=9cm,height=20cm,keepaspectratio]{figures/figure-1.png}`]) expect(file).toContain(x);
  });
  it("a marker on words is a colour, which is defined only when it's used", () => {
    const marked = latexFile("ש", "", [{ pieces: [{ source: "נתון ==משולש $x=3$== וגם !!זווית!!" }] }]);
    for (const x of [R`\highLight[markerA]{משולש`, R`\highLight[markerC]{זווית}`, R`\definecolor{markerB}{HTML}`]) expect(marked).toContain(x);
    expect(file).not.toContain("lua-ul");
    // bold words over two lines: every line opens and closes its own commands
    const lines = latexFile("ש", "", [{ pieces: [{ source: "==**אחד\nשתיים**== סוף" }] }]);
    for (const x of ["אחד", "שתיים"]) expect(lines).toContain(R`\highLight[markerA]{\textbf{${x}}}`);
  });
  it("closes everything that it opens", () => {
    const names = (way: string) => [...file.matchAll(new RegExp(`\\\\${way}\\{(\\w+)\\}`, "g"))].map((m) => m[1]).sort();
    expect(names("begin")).toEqual(names("end"));
    let depth = 0;
    for (const c of file.replace(/\\[{}]/g, "")) depth += c === "{" ? 1 : c === "}" ? -1 : 0;
    expect(depth).toBe(0);
  });
});
