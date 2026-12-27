import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { onlyMath } from "./readHtml";
import { bareLatex, pageFromText, pastedLatex, pastedSource } from "./readText";

const r = String.raw;

describe("text with LaTeX", () => {
  it("reads every kind of signs", () => {
    expect(pageFromText(r`נתון \(x^2=4\), ולכן $x=\pm 2$.`)).toBe(r`נתון $x^2=4$, ולכן $x=\pm 2$.`);
    expect(pageFromText("לכן:\n\\[\n x = \\frac{1}{2}\n\\]\nוזהו")).toBe("לכן:\n$$x = \\frac{1}{2}$$\nוזהו");
    expect(pageFromText("לכן $$x=1$$ וזהו")).toBe("לכן\n$$x=1$$\nוזהו");
    expect(pageFromText("כתוב $ x^2 $ כאן")).toBe("כתוב $x^2$ כאן");
  });
  it("reads an answer of ChatGPT", () => {
    const answer = ["### פתרון", "", "**שלב 1:** מציבים:", "", "\\[", "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}", "\\]", "", "---", "", "* הפתרון הראשון \\( x_1 = 2 \\)", "* הפתרון השני \\( x_2 = 3 \\)", ""].join("\n");
    const source = pageFromText(answer)!;
    expect(source).toBe(["## פתרון", "", "**שלב 1:** מציבים:", "", "$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$", "", "", "* הפתרון הראשון $x_1 = 2$", "* הפתרון השני $x_2 = 3$"].join("\n"));
    expect(parseParagraph(source).map((b) => b.t)).toEqual(["heading", "para", "display", "list"]);
  });
  it("drops a comment and keeps a percent sign", () => {
    expect(pageFromText("\\[\nx=1 % note\n+2\n\\]")).toBe("$$x=1 +2$$");
    expect(pageFromText("\\(20% \\cdot x\\)")).toBe("$20\\% \\cdot x$");
  });
  it("leaves a source of ours as it is in an editor, and reads one equation for a place that has room for one", () => {
    const data = (text: string) => ({ getData: (type: string) => (type === "text/plain" ? text : "") }) as unknown as DataTransfer;
    for (const text of ["$v=מהירות$ וגם $x$ ", "> $$x$$\n---"]) expect(pastedSource(data(text))).toBeNull();
    expect(pastedSource(data("כי \\(y=1\\) "))).toBe("כי $y=1$ ");
    expect([" $x^2$\n", "\\[\nx=1\n\\]", "נתון $x$ ו-$y$", "x"].map((t) => pastedLatex(data(t)))).toEqual(["x^2", "x=1", null, null]);
  });
  it("makes an equation of a formula that is alone", () => {
    for (const text of ["$x^2$", " \\(x^2\\)\n", "$$\nx^2\n$$"]) expect(onlyMath(pageFromText(text)!)).toBe("x^2");
    // and in the middle of a line it stays there
    expect(pageFromText("$x^2$")).toBe("$x^2$");
  });
  it("leaves prices and ordinary text", () => {
    for (const text of ["שלום", "זה עולה $5", "בין $5 ל-$7", "between $5 and $7", "$100", "", '{"type":"excalidraw/clipboard","elements":[{"text":"$x$"}]}', "f(x)=x^2"]) expect(pageFromText(text)).toBeNull();
    expect(pageFromText("מחיר $5, ו-$x=2$")).toBe("מחיר \\$5, ו-$x=2$");
    expect(pageFromText("זה \\$5 ו-$x$")).toBe("זה \\$5 ו-$x$");
    expect(pageFromText("$x>\\text{הכול}$")).toBe("$x>\\text{הכול}$");
  });
  it("draws environments that number their lines", () => {
    const source = pageFromText("\\begin{align*}\nx &= 1 \\label{a}\\\\\ny &= 2 \\nonumber\n\\end{align*}")!;
    expect(source).toBe("$$\\begin{aligned} x &= 1 \\\\ y &= 2 \\end{aligned}$$");
    const all = [source, pageFromText("$$\\begin{equation}x=1 \\tag{3}\\end{equation}$$")!, pageFromText("\\[\\begin{gather}a\\\\b\\end{gather}\\]")!];
    for (const s of all) for (const latex of mathFragments(parseParagraph(s))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" })).not.toThrow();
    expect(all[1]).toBe("$$x=1$$");
  });
  it("doesn't change a source of ours", () => {
    const source = "# כותרת\n\nנתון $x=1$ ומחיר \\$5\n\t(1) סעיף\n\n$$y=2$$\n\nסוף";
    expect(pageFromText(source)).toBe(source);
  });
});

describe("a formula without signs", () => {
  it("is known by its commands", () => {
    expect(bareLatex(" \\frac{1}{2}x+3=\\sqrt{x} ")).toBe("\\frac{1}{2}x+3=\\sqrt{x}");
    expect(bareLatex("\\begin{cases}\nx+y=1\\\\\nx-y=2\n\\end{cases}")).toBe("\\begin{cases} x+y=1\\\\ x-y=2 \\end{cases}");
    expect(bareLatex("\\sin(x)+\\operatorname{sign}(x)")).toBe("\\sin(x)+\\operatorname{sign}(x)");
  });
  it("isn't a path, a sentence or half of a formula", () => {
    for (const text of ["C:\\text\\pi", "x^2+1", "use \\frac{a}{b} here please", "כתבו \\frac{1}{2}", "\\frac{1}{2", "}\\pi{", "\\pi\n\\pi", "\\foo"]) expect(bareLatex(text)).toBeNull();
  });
});
