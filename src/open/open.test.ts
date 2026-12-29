import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { docxParts } from "../word/document";
import { latexFile } from "../word/latex";
import { zip } from "../word/zip";
import { Line, pagesOf, type Opened, type Piece } from "./pieces";
import { readFile } from "./read";
import { unzip } from "./unzip";

const r = String.raw;
const file = (name: string, data: BlobPart) => new File([data], name);
const tex = (source: string) => readFile(file("דף.tex", source));
const word = (body: string, more: { name: string; text: string }[] = []) =>
  readFile(file("דף.docx", zip([{ name: "word/document.xml", text: `<?xml version="1.0"?><w:document><w:body>${body}</w:body></w:document>` }, ...more])));
const brief = (p: Piece) => (p.t === "text" ? p.source : p.t === "math" ? `[${p.latex}]${p.number ? ` (${p.number})` : ""}${p.even ? " ~" : ""}` : `<${p.file}${p.width ? ` ${Math.round(p.width)}` : ""}${p.share ? ` ${p.share}` : ""}>`);
const pieces = (o: Opened) => o.pages.map((p) => p.pieces.map(brief));
const all = (o: Opened) => pieces(o).flat();
const left = (o: Opened) => Object.fromEntries(o.left);

describe("a ZIP file", () => {
  it("opens stored and compressed files", async () => {
    // made by Python: a.txt with "שלום" 50 times, compressed
    const packed = await new Response(new Blob(["שלום".repeat(50)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
    const plain = zip([{ name: "a.txt", text: "abc" }, { name: "תיקייה/ב.txt", text: new Uint8Array(packed) }]);
    const view = new DataView(plain.buffer);
    // the second one is marked as compressed, in the list at the end
    const list = view.getUint32(plain.length - 6, true);
    view.setUint16(list + 46 + 5 + 10, 8, true);
    view.setUint32(list + 46 + 5 + 24, 400, true);
    const files = unzip(plain);
    const text = async (f: string) => new TextDecoder().decode(await files.get(f)!());
    expect([...files.keys()]).toEqual(["a.txt", "תיקייה/ב.txt"]);
    expect(await text("a.txt")).toBe("abc");
    expect(await text("תיקייה/ב.txt")).toBe("שלום".repeat(50));
    // more than it promised
    view.setUint32(list + 46 + 5 + 24, 399, true);
    await expect(unzip(plain).get("תיקייה/ב.txt")!()).rejects.toThrow("פגום");
  });
  it("says that a file is broken, and which files it opens", async () => {
    await expect(readFile(file("a.zip", "PK but nothing else"))).rejects.toThrow("פגום");
    await expect(readFile(file("a.png", "abc"))).rejects.toThrow("אפשר לפתוח");
    await expect(readFile(file("a.doc", new Uint8Array([0xd0, 0xcf, 0x11])))).rejects.toThrow("Word ישן");
    await expect(readFile(file("a.zip", zip([{ name: "x.txt", text: "a" }])))).rejects.toThrow("לא מצאתי");
  });
});

describe("lines and pages", () => {
  it("writes a line as the source of a paragraph", () => {
    const line = new Line();
    line.text("המחיר 5$ ");
    line.text("חשוב ", true);
    line.math("x^2");
    line.math("y");
    expect(line.source()).toBe(r`המחיר 5\$ **חשוב** $x^2$ $y$`);
  });
  it("begins a page when there is no room, and not between a heading and what is under it", () => {
    const h = (height: number, heading = false) => ({ height, heading });
    expect(pagesOf([h(400), h(400), h(400), h(100)], 1000)).toEqual([0, 2]);
    expect(pagesOf([h(500), h(400), h(50, true), h(400)], 1000)).toEqual([0, 2]);
    expect(pagesOf([h(3000), h(10)], 1000)).toEqual([0, 1]);
    expect(pagesOf([h(50, true), h(3000)], 1000)).toEqual([0]);
    expect(pagesOf([], 1000)).toEqual([0]);
  });
});

describe("Word", () => {
  const p = (inside: string, pr = "") => `<w:p><w:pPr>${pr}</w:pPr>${inside}</w:p>`;
  const t = (text: string, pr = "") => `<w:r><w:rPr>${pr}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;
  const eq = (text: string) => `<m:oMath><m:r><m:t>${text}</m:t></m:r></m:oMath>`;

  it("reads back what the app itself writes", async () => {
    const source = "# נגזרות\n\nתהי $f(x)=x^2$ פונקציה **חשובה**.\n\n- ראשון\n- שני\n\n$$\\frac{a}{b}=2$$\n\nסוף";
    const got = await readFile(file("שיעור 3.docx", zip(docxParts([{ source }]))));
    expect(got.title).toBe("שיעור 3");
    expect(all(got)).toEqual(["# נגזרות", "תהי $f(x)=x^{2}$ פונקציה **חשובה**.", "- ראשון\n- שני", r`[\frac{a}{b}=2]`, "סוף"]);
    expect(got.left.size).toBe(0);
  });

  it("opens a page at every main heading, by the styles", async () => {
    const style = (id: string, name: string, more = "") => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/>${more}</w:style>`;
    const got = await word(
      p(t("דף עבודה"), '<w:pStyle w:val="T"/>') + p(t("פרק א"), '<w:pStyle w:val="1"/>') + p(t("טקסט")) + p(t("סעיף"), '<w:pStyle w:val="Mine"/>') + p(t("פרק ב"), '<w:outlineLvl w:val="0"/>') + p(eq("x=1")),
      [{ name: "word/styles.xml", text: `<w:styles>${style("T", "Title")}${style("1", "heading 1")}${style("2", "heading 2")}${style("Mine", "שלי", '<w:basedOn w:val="2"/>')}</w:styles>` }],
    );
    expect(got.title).toBe("דף עבודה");
    expect(pieces(got)).toEqual([["# דף עבודה", "# פרק א", "טקסט", "## סעיף"], ["# פרק ב", "[x=1]"]]);
    expect(got.pages.map((x) => x.name)).toEqual(["פרק א", "פרק ב"]);
  });

  it("counts the numbers of lists", async () => {
    const level = (i: number, format: string) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${format}"/></w:lvl>`;
    const num = (level: number, id = 1) => `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${id}"/></w:numPr>`;
    const got = await word(
      p(t("ראשון"), num(0)) + p(t("בפנים"), num(1)) + p(t("ועוד"), num(1)) + p(eq("x=2")) + p(t("שני"), num(0)) + p(t("נקודה"), num(0, 2)),
      [{ name: "word/numbering.xml", text: `<w:numbering><w:abstractNum w:abstractNumId="7">${level(0, "hebrew1")}${level(1, "decimal")}</w:abstractNum><w:abstractNum w:abstractNumId="8">${level(0, "bullet")}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="7"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="8"/></w:num></w:numbering>` }],
    );
    expect(all(got)).toEqual(["א. ראשון\n\t(1) בפנים\n\t(2) ועוד", "[x=2]", "ב. שני\n- נקודה"]);
  });

  it("keeps pictures in their place, reads tables, and counts what it can't read", async () => {
    const picture = '<w:r><w:drawing><wp:inline><wp:extent cx="1905000" cy="952500"/><a:blip r:embed="rId5"/></wp:inline></w:drawing></w:r>';
    const cell = (text: string) => `<w:tc>${p(t(text))}</w:tc>`;
    const got = await word(
      p(t("לפני") + picture + t("אחרי")) + `<w:tbl><w:tblPr><w:bidiVisual/></w:tblPr><w:tr>${cell("גיל")}<w:tc>${p(eq("x"))}</w:tc></w:tr><w:tr>${cell("5$")}${cell("3")}</w:tr></w:tbl>`
        + p("<w:r><w:object/></w:r><w:r><w:drawing><c:chart/></w:drawing></w:r>") + p(t("x") + t("2", '<w:vertAlign w:val="superscript"/>') + t("נמחק", "<w:vanish/>")) + `<w:p><w:del>${t("ישן")}</w:del><w:ins>${t("חדש")}</w:ins></w:p>`,
      [{ name: "word/_rels/document.xml.rels", text: '<Relationships><Relationship Id="rId5" Target="media/image1.png"/></Relationships>' }, { name: "word/media/image1.png", text: "x" }],
    );
    expect(all(got)).toEqual(["לפני", "<word/media/image1.png 200>", "אחרי", r`[\begin{array}{|c|c|}\hline x&\text{גיל}\\ \hline \text{3}&\text{5\$}\\ \hline\end{array}]`, "x²", "חדש"]);
    expect(left(got)).toEqual({ "משוואות MathType ועצמים מוטמעים": 1, "ציורים ותרשימים של Word": 1 });
  });
});

describe("what a numbered item of Word has in it", () => {
  const t = (text: string) => `<w:r><w:t>${text}</w:t></w:r>`;
  const eq = (text: string) => `<m:oMathPara><m:oMath><m:r><m:t>${text}</m:t></m:r></m:oMath></m:oMathPara>`;
  const blip = '<w:r><w:drawing><a:blip r:embed="r1"/></w:drawing></w:r>';
  const item = (inside: string) => `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>${inside}</w:p>`;
  const files = [
    { name: "word/numbering.xml", text: '<w:numbering><w:abstractNum w:abstractNumId="7"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="7"/></w:num></w:numbering>' },
    { name: "word/_rels/document.xml.rels", text: '<Relationships><Relationship Id="r1" Target="media/a.png"/></Relationships>' },
    { name: "word/media/a.png", text: "x" },
  ];
  it("writes the number once, also for an item that is only an equation or a picture", async () => {
    const got = await word(item(t("פתרו") + eq("x=1") + t("ועוד")) + item(eq("y=2")) + item(eq("z=3")) + item(blip) + item(t("סוף") + blip + t("ואחריו")), files);
    expect(all(got)).toEqual(["1. פתרו", "[x=1]", "ועוד\n2. $y=2$\n3. $z=3$\n4.".split("\n")[0], "2. $y=2$\n3. $z=3$\n4.", "<word/media/a.png>", "5. סוף", "<word/media/a.png>", "ואחריו"]);
  });
  it("reads a text box with a picture, and a note with a fraction, once and as they are", async () => {
    const box = `<w:r><mc:AlternateContent><mc:Choice><w:drawing><w:txbxContent><w:p>${blip}</w:p><w:p>${t("כיתוב")}</w:p></w:txbxContent></w:drawing></mc:Choice><mc:Fallback>${t("ישן")}</mc:Fallback></mc:AlternateContent></w:r>`;
    const got = await word(`<w:p>${box}</w:p><w:p>${t("טקסט")}<w:r><w:footnoteReference w:id="2"/></w:r></w:p>`, [
      ...files,
      { name: "word/footnotes.xml", text: `<w:footnotes><w:footnote w:id="2"><w:p>${t("ראו ")}<m:oMath><m:f><m:num><m:r><m:t>1</m:t></m:r></m:num><m:den><m:r><m:t>2</m:t></m:r></m:den></m:f></m:oMath></w:p></w:footnote></w:footnotes>` },
    ]);
    expect(all(got)).toEqual(["<word/media/a.png>", "כיתוב", r`טקסט (ראו $\frac{1}{2}$)`]);
  });
});

describe("LaTeX", () => {
  const doc = (body: string, preamble = "") => tex(`\\documentclass{article}\n${preamble}\n\\begin{document}\n${body}\n\\end{document}\nafter`);

  it("reads back what the app itself writes", async () => {
    const source = "# נגזרות\n\nתהי $f(x)=x^2$ פונקציה **חשובה** ב-50% מהמקרים.\n\nא. ראשון\n\t(1) בפנים\nב. שני\n\n$$\\frac{a}{b}=2\\text{ או }x=1$$";
    const got = await tex(latexFile("שיעור 3", "1.1.2026", [{ pieces: [{ source }] }]));
    expect(got.title).toBe("שיעור 3");
    expect(all(got)).toEqual(["# נגזרות", "תהי $f(x)=x^2$ פונקציה **חשובה** ב-50% מהמקרים.", "א. ראשון\n\t(1) בפנים\nב. שני", r`[\frac{a}{b}=2\ \text{או}\ x=1]`]);
    expect(got.left.size).toBe(0);
  });

  it("writes every row of an equation in a line of its own, with the numbers that are used", async () => {
    const got = await doc(r`לפי \eqref{b}, וגם~\ref{c}:
\begin{align}
  x &= 1 \\[2mm]
  y &= \begin{cases} 1 & a \\ 2 & b \end{cases} \label{b} \\
    &= 3 \nonumber
\end{align}
\begin{equation}\label{c} z=5 \end{equation}
\[ \begin{aligned} a&=b\\ &=c \end{aligned} \]
\begin{align*} a&=b & c&=d \end{align*}
$$u=1$$ ו-\ref{none}.`);
    expect(all(got)).toEqual([
      "לפי (2), וגם 3:", "[x = 1]", r`[y = \begin{cases} 1 & a \\ 2 & b \end{cases}] (2) ~`, "[= 3] ~", "[z=5] (3)", "[a=b]", "[=c] ~", r`[\begin{aligned} a&=b & c&=d \end{aligned}]`, "[u=1]", "ו-.",
    ]);
    expect(left(got)).toEqual({ "הפניות למקומות שאין להם מספר": 1 });
  });

  it("puts the writer's own commands in their place", async () => {
    const got = await doc(r`\R{} ו-$x\in\R$, $\norm{v}$, $\pd{f}{x}$, $\pd[2]{f}{y}$, $a^\half$ ו-$\rank A$. \mysum b`, r`
\newcommand{\R}{\ensuremath{\mathbb{R}}}
\newcommand*\norm[1]{\left\|#1\right\|}
\newcommand{\pd}[3][]{\frac{\partial^{#1} #2}{\partial #3^{#1}}}
\def\half{\frac12}
\DeclareMathOperator{\rank}{rank}
\def\mysum{סכום}`);
    expect(all(got)).toEqual([r`$\mathbb{R}$ ו-$x\in{\mathbb{R}}$, $\left\|v\right\|$, $\frac{\partial^{} f}{\partial x^{}}$, $\frac{\partial^{2} f}{\partial y^{2}}$, $a^{\frac12}$ ו-$\operatorname{rank} A$. סכום b`]);
    await expect(doc(r`\a`, r`\def\a{\b}\def\b{\a}`)).rejects.toThrow("בלי סוף");
  });

  it("reads lists, theorems, tables, comments and marks of text", async () => {
    const got = await doc(r`\section{פתיחה}% הערה
טקסט \emph{נטוי} ו-{\bf מודגש} 100\% \textcolor{red}{אדום}\footnote{ראו $x$}, caf\'e --- "a".
% שורה שלמה
\begin{enumerate}[label=(\alph*)]
  \item אחד
  \begin{itemize} \item פנים \end{itemize}
  \item שניים: \[x=1\]
  \item[*] שלוש
  \item ארבע
\end{enumerate}

\subsection*{המשך}
\begin{thm}[רול] אם $f$ גזירה. \end{thm}
\begin{center}\begin{tabular}{|c|c|}\hline שם & $x$ \\ \hline \multicolumn{2}{c}{יחד} \\ \end{tabular}\end{center}
\begin{tikzpicture}\draw (0,0);\end{tikzpicture}
\section{סוף} \cite[2]{a} \unknown{נשאר}`, r`\newtheorem{thm}{משפט}[section]`);
    expect(pieces(got)).toEqual([
      ["# פתיחה", 'טקסט נטוי ו-**מודגש** 100% אדום (ראו $x$), café — "a".', "א. אחד\n- פנים\nב. שניים:", "[x=1]", "- * שלוש\nג. ארבע", "## המשך", "**משפט (רול).** אם $f$ גזירה.", r`[\begin{array}{|c|c|}\hline x&\text{שם}\\ \hline &\text{יחד}\\ \hline\end{array}]`],
      ["# סוף", "נשאר"],
    ]);
    expect(left(got)).toEqual({ "ציורי TikZ": 1, "הפניות למקורות": 1 });
  });

  it("opens a whole project: files inside files, and pictures", async () => {
    const got = await readFile(file("project.zip", zip([
      { name: "book/main.tex", text: r`\documentclass{article}\graphicspath{{img/}}\title{הספר $x$}\begin{document}\maketitle\input{parts/one}\input{gone}\end{document}` },
      { name: "book/parts/one.tex", text: r`פרק \includegraphics[width=0.5\textwidth]{a} \includegraphics[width=5cm]{book/img/b.pdf}\includegraphics{no}` },
      { name: "book/img/a.png", text: "x" }, { name: "book/img/b.pdf", text: "x" }, { name: "book/other.tex", text: "לא זה" },
    ])));
    expect(got.title).toBe("הספר x");
    expect(all(got)).toEqual(["פרק", "<book/img/a.png 0.5>", "<book/img/b.pdf 189>"]);
    expect(left(got)).toEqual({ "קבצים שלא נמצאו": 1, "תמונות שלא נמצאו בקובץ": 1 });
  });

  it("reads what pandoc writes", async () => {
    const got = await doc(r`\hypertarget{a}{%
\section{כללי
גזירה}\label{a}}
\begin{enumerate}
\def\labelenumi{\arabic{enumi}.}
\tightlist
\item
  ראשון
\end{enumerate}
\begin{longtable}[]{@{}ll@{}}
\toprule\noalign{}
שם & נגזרת \\
\midrule\noalign{}
\endhead
\bottomrule\noalign{}
\endlastfoot
\(\sin x\) & \(\cos x\) \\
\end{longtable}`);
    expect(all(got)).toEqual(["# כללי גזירה", "1. ראשון", r`[\begin{array}{|c|c|}\hline \text{נגזרת}&\text{שם}\\ \hline \cos x&\sin x\\ \hline\end{array}]`]);
    expect(got.left.size).toBe(0);
  });

  it("doesn't take a % of an address or of a program for a comment", async () => {
    const got = await doc(r`א \href{https://x.org/%D7%A0}{קישור} \url{http://a/%20b} \verb|50% x| 5\% % הערה \url{
\begin{verbatim}
printf("%d", x);
\end{verbatim}

\textbf{לא נסגר

סוף`);
    expect(all(got)).toEqual(["א קישור http://a/%20b 50% x 5%", 'printf("%d", x);', "**לא נסגר**", "סוף"]);
  });

  it("keeps the marker of our own files", async () => {
    const source = "נתון ==משולש $x=3$ ישר== וגם !!זווית!!";
    expect(all(await tex(latexFile("ש", "", [{ pieces: [{ source }] }])))).toEqual([source]);
  });

  it("takes in files in every way that LaTeX has", async () => {
    const got = await readFile(file("p.zip", zip([
      { name: "main.tex", text: r`\documentclass{article}\begin{document}לפני \input one
\import{parts/}{two}\subimport*{parts/}{gone}\includegraphics{b}\end{document}` },
      { name: "one.tex", text: "ראשון" }, { name: "parts/two.tex", text: r`שני \input{three}` }, { name: "parts/three.tex", text: "שלישי" }, { name: "parts/b.png", text: "x" },
    ])));
    expect(all(got)).toEqual(["לפני ראשון שני שלישי", "<parts/b.png>"]);
    expect(left(got)).toEqual({ "קבצים שלא נמצאו": 1 });
  });

  it("keeps powers in the text, numbers of questions, and sections after an equation", async () => {
    const got = await doc(r`10\textsuperscript{5} m\textsuperscript{2} a\textsubscript{12} x\textsuperscript{$n$}
\begin{questions}\question[10] פתרו \begin{parts}\part[5] א1 \part ב1\end{parts}\question \begin{parts}\part ג1\end{parts}\question \[x=1\] \begin{parts}\part ד1\end{parts}\end{questions}
\begin{enumerate}\item נתון \[y=1\] \begin{enumerate}\item aa \item bb\end{enumerate}\end{enumerate}`);
    expect(all(got)).toEqual(["10⁵ m² a₁₂ x^($n$)", "1. (10 נק׳) פתרו\n\t(1) (5 נק׳) א1\n\t(2) ב1\n2. \n\t(1) ג1\n3. $x=1$\n\t(1) ד1\n1. נתון", "[y=1]", "\t(1) aa\n\t(2) bb"]);
  });

  it("numbers every row, and finds the number in every kind of reference", async () => {
    const got = await doc(r`\begin{eqnarray} a&=&b\\ c&=&d\label{c}\\ &=&e \end{eqnarray}
\begin{align} a&=b & c&=d \\ e&=f & g&=h \label{two_rows}\end{align}
\begin{equation}\label{k} z=1\end{equation}
\autoref{k} \cref{k,c} \pageref{k} \hyperref[k]{כאן} \eqref{two_rows}

\begin{tabular}{ll} לפי \eqref{two_rows} & b \end{tabular}`);
    expect(all(got)).toEqual([
      "[a=b]", "[c=d] (2) ~", "[=e] ~", expect.stringMatching(/^\[.*\] \(5\)$/), "[z=1] (6)", "(6) (6), (2) כאן (5)", expect.stringContaining(r`\text{לפי (5)}`),
    ]);
    expect(left(got)).toEqual({ "הפניות למקומות שאין להם מספר": 1 });
  });

  it("never stops at a file that isn't written well", async () => {
    for (const bad of ["{", "}", "$x", "\\", r`\begin{align} x`, r`\begin`, r`\item`, r`\end{a}`, r`\(x`, "$$", r`\frac`, r`\newcommand`, r`\begin{tabular}`, r`\verb`, "a & b", r`\section`, r`\left(`, ""])
      await expect(doc(bad), bad).resolves.toBeTruthy();
  });

  it("writes only equations that the board can draw", async () => {
    const got = await doc(r`\begin{gather}a\\b\end{gather}\begin{multline}a\\+b\end{multline}\begin{eqnarray}a&=&b\\c&=&d\end{eqnarray}\begin{align*}\left(a&=b\right.\\\left.c\right)&=d\end{align*}
      \begin{tabular}{ll}a\{b\^{}2 & 50\% \\ \textbf{ג} & x\_1 \textbackslash \# \end{tabular}`);
    const math = got.pages[0].pieces.flatMap((p) => (p.t === "math" ? [p.latex] : []));
    expect(math).toHaveLength(8);
    for (const latex of math) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
  });
});
