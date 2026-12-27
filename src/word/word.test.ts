import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { docxParts, wordHtml } from "./document";
import { readMarkup } from "./markup";
import { onlyMath, pageFromHtml } from "./readHtml";
import { crc32, zip } from "./zip";
import { oMath, oMathPara, type Target } from "./omml";
import { ommlToLatex } from "./readOmml";

const width = (latex: string) => latexToSvg(latex, { fontSize: 22, color: "#000" }).width;
const there = (latex: string, target: Target) => ommlToLatex(oMath(latex, target), target === "html");

const FORMULAS = [
  String.raw`f'(x)=5(3x+1)^4\cdot 3+\frac{x^2-1}{x-1}`,
  String.raw`x_{1,2}=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`,
  String.raw`\int_0^1 2x\,dx=1`,
  String.raw`\sum_{k=1}^{n}k^2+\sqrt[3]{x}`,
  String.raw`\lim_{x\to 0}\frac{\sin x}{x}=1`,
  String.raw`\begin{pmatrix}1&2\\3&4\end{pmatrix}`,
  String.raw`\begin{cases}x+y=1\\x-y=3\end{cases}`,
  String.raw`\left|x-1\right|\le 5`,
  String.raw`\overline{x}+\vec{u}+\hat{p}`,
  String.raw`\binom{n}{k}+\mathbb{R}+\alpha\beta`,
  String.raw`\cos^2x+\ln\left(x+1\right)`,
  String.raw`P\left(A\mid B\right)=\text{הסתברות}`,
  String.raw`\cancel{x}+\underbrace{a+b}_{c}`,
];

describe("sections", () => {
  const source = "א. מצא $x$\n\t(1) חשב\nב. שרטט";
  it("are written with their marks, and a plain list keeps Word's numbers", () => {
    const xml = (s: string) => docxParts([{ source: s }]).find((f) => f.name === "word/document.xml")!.text;
    for (const mark of ["א.", "(1)", "ב."]) expect(xml(source)).toContain(`${mark}</w:t></w:r><w:r><w:tab/>`);
    expect(xml(source)).not.toContain("w:numPr");
    expect(xml("1. מצא\n2. חשב")).toContain("w:numPr");
    expect(wordHtml([{ source }])).toMatch(/margin-right:54pt;text-indent:-30pt'>\(1\)&nbsp;/);
  });
});

describe("Word's equations", () => {
  it.each(FORMULAS)("%s comes back as it was", (latex) => {
    for (const target of ["docx", "html"] as const) {
      const back = there(latex, target);
      expect(Math.abs(width(back) - width(latex)), `${target}: ${back}`).toBeLessThan(5);
    }
  });
  it("lines stand under each other, and come back as lines", () => {
    const rows = ["2x+1=5", "2x=4", "x=2"];
    expect(ommlToLatex(oMathPara(rows, "html")).split("\n")).toEqual(rows);
    expect(oMathPara(rows, "docx")).toContain("&amp;=");
  });
});

/** The way Word itself writes to the clipboard: attributes without quotes, letters inside <i>, a picture for other programs. */
const FROM_WORD = `<html><head><style><!-- p {margin:0} --></style></head><body><!--StartFragment-->
<h1>כותרת</h1>
<p class=MsoNormal dir=RTL><span lang=HE>נתונה
הפונקציה </span><!--[if gte msEquation 12]><m:oMath><i><span style='font-family:"Cambria Math",serif'><m:r>f</m:r></span></i><m:d><m:dPr><m:ctrlPr></m:ctrlPr></m:dPr><m:e><i><m:r>x</m:r></i></m:e></m:d><i><m:r>=</m:r></i><m:sSup><m:e><i><m:r>x</m:r></i></m:e><m:sup><i><m:r>2</m:r></i></m:sup></m:sSup></m:oMath><![endif]--><![if !msEquation]><img src="file:///C:/image001.png"><![endif]><span>, ולכן:<o:p></o:p></span></p>
<p class=MsoNormal><!--[if gte msEquation 12]><m:oMathPara><m:oMath><m:nary><m:naryPr><m:limLoc m:val=subSup /></m:naryPr><m:sub><i><m:r>0</m:r></i></m:sub><m:sup><i><m:r>1</m:r></i></m:sup><m:e><i><m:r>2πxdx</m:r></i></m:e></m:nary></m:oMath></m:oMathPara><![endif]--></p>
<!--EndFragment--></body></html>`;

describe("the clipboard", () => {
  it("reads what Word copies as a page", () => {
    expect(pageFromHtml(FROM_WORD)).toBe(["# כותרת", "נתונה הפונקציה $f(x)=x^{2}$, ולכן:", String.raw`$$\int_{0}^{1} 2\pi x\,dx$$`].join("\n"));
  });
  it("leaves alone what has no equation, and what was copied from here", () => {
    expect(pageFromHtml("<p>שלום</p>")).toBeNull();
    expect(pageFromHtml(wordHtml([{ source: "$$x$$" }]))).toBeNull();
  });
  it("reads the MathML of web pages", () => {
    expect(pageFromHtml("<p>a <math><mfrac><mn>1</mn><mi>x</mi></mfrac></math></p>")).toBe(String.raw`a $\frac{1}{x}$`);
    expect(pageFromHtml('<math><semantics><mrow><mi>x</mi></mrow><annotation encoding="application/x-tex">x_1</annotation></semantics></math>')).toBe("$$x_1$$");
  });
  it("reads a formula of KaTeX once", () => {
    const katex = '<span class="katex"><span class="katex-mathml"><math><semantics><mrow><mi>x</mi></mrow><annotation encoding="application/x-tex">x^2</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base">x2</span></span></span>';
    expect(pageFromHtml(`<h3>שלב 1</h3><p>נתון ${katex} כאן</p><p>${katex}</p>`)).toBe("## שלב 1\nנתון $x^2$ כאן\n$$x^2$$");
  });
  it("what goes to Word comes back the same", () => {
    const source = ["פותרים את $2x+1=5$:", "$$2x=4$$", "$$x=2$$", "- סעיף", String.raw`$$A=\begin{pmatrix}1&2\\3&4\end{pmatrix}$$`].join("\n");
    expect(pageFromHtml(wordHtml([{ source, page: { align: "center" } }]).replace("math-lessons-copy", ""))).toBe(source);
  });
  it("knows a source that is only an equation", () => {
    expect(onlyMath("$$x=1$$")).toBe("x=1");
    expect(onlyMath("א $x$")).toBeNull();
  });
});

describe("the file", () => {
  it("has Hebrew from the right, one array for lines that meet, and colours", () => {
    const xml = docxParts([{ source: ["תשובה: $x=1$", String.raw`$$2x=\textcolor{#e03131}{4}$$`, "$$x=2$$"].join("\n"), page: { align: "center" } }]).find((f) => f.name === "word/document.xml")!.text;
    expect(xml).toContain("<w:bidi/>");
    expect(xml.match(/<m:eqArr>/g)).toHaveLength(1);
    expect(xml).toContain('<w:color w:val="E03131"/>');
    // every tag that was opened is closed
    const open = [...xml.matchAll(/<([\w:]+)(?:\s[^>]*)?(?<!\/)>/g)].map((m) => m[1]).sort();
    expect([...xml.matchAll(/<\/([\w:]+)>/g)].map((m) => m[1]).sort()).toEqual(open);
  });
  it("is a zip that holds its parts", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    const file = zip([{ name: "a.txt", text: "אב" }]);
    const view = new DataView(file.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(file.length - 22, true)).toBe(0x06054b50);
    expect(view.getUint16(file.length - 12, true)).toBe(1);
  });
  it("reads a tag that isn't closed", () => {
    expect(readMarkup("<p>a<b>c</p>d").kids).toHaveLength(2);
  });
});
