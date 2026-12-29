import { latexToMathML } from "../math/latexToSvg";
import { isPlainList, parseParagraph, type Inline } from "../para/parse";
import { labelOf, type Mark } from "../para/sections";
import { loadSetting } from "../settings";
import { evenLines } from "../writer/even";
import { directionOf, parsePage, type Align, type PageBlock } from "../writer/source";
import { encode } from "./markup";
import { oMath, oMathPara, shade } from "./omml";

/** What goes to Word: the text of a paragraph or of a page, or one equation as $$…$$. */
export interface WordText {
  source: string;
  /** Colour of the text. The black of the board is Word's own. */
  color?: string;
  /** It was written on the writing page. */
  page?: { align: Align; even?: boolean };
  /** Where it begins on the board. */
  top?: number;
}

type Lines = { t: "even"; rows: string[] };
type Part = PageBlock | Lines;

export function partsOf({ source, page }: WordText): Part[] {
  const blocks = page ? parsePage(source) : parseParagraph(source);
  if (!page || page.even === false) return blocks;
  const even = evenLines(blocks.map((b) => (b.t === "display" ? b.latex : null)));
  const out: Part[] = [];
  blocks.forEach((b, i) => {
    const last = out[out.length - 1];
    if (b.t !== "display" || !even[i]) out.push(b);
    else if (last?.t === "even" && even[i - 1]?.group === even[i]!.group) last.rows.push(b.latex);
    else out.push({ t: "even", rows: [b.latex] });
  });
  return out;
}

const colorOf = (t: WordText) => (t.color && t.color !== "#1e1e1e" ? t.color : undefined);
const hasHebrew = (inlines: readonly Inline[]) => inlines.some((x) => x.t === "text" && /[א-ת]/.test(x.v));
export const rightToLeft = (b: PageBlock, inlines: readonly Inline[]) => (b as { dir?: string }).dir !== "ltr" && (hasHebrew(inlines) || directionOf(inlines.map((x) => (x.t === "text" ? { t: "text", v: x.v } : x))) === "rtl");

// ---------- the file ----------

const FONT = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="David"/>';

const fillOf = (x: Inline) => (x.tint === undefined ? undefined : loadSetting("tintColors")[x.tint]);

function runXml(x: Inline, color?: string): string {
  if (x.t === "math") return oMath(x.latex, "docx", color, fillOf(x));
  // Hebrew and English in one line are separate runs, each with its own direction
  return (x.v.match(/[^A-Za-z]*[א-ת][^A-Za-z]*|[^א-ת]+/g) ?? [])
    .map((part) => {
      const rtl = /[א-ת]/.test(part) || !/[A-Za-z]/.test(part);
      const pr = `${FONT}${x.bold ? "<w:b/><w:bCs/>" : ""}${color ? `<w:color w:val="${color.slice(1).toUpperCase()}"/>` : ""}${shade(fillOf(x))}${rtl ? "<w:rtl/>" : ""}`;
      return `<w:r><w:rPr>${pr}</w:rPr>${part.split("\n").map((s) => `<w:t xml:space="preserve">${encode(s)}</w:t>`).join("<w:br/>")}</w:r>`;
    })
    .join("");
}

function blockXml(b: Part, t: WordText): string {
  const color = colorOf(t);
  const align = t.page?.align ?? "center";
  if (b.t === "even") return `<w:p>${oMathPara(b.rows, "docx", align, color)}</w:p>`;
  if (b.t === "display") return `<w:p>${oMathPara([b.latex], "docx", align, color)}</w:p>`;
  const p = (inlines: readonly Inline[], extra = "", mark?: Mark) => {
    const label = mark ? `<w:ind w:left="${mark.deep ? 1080 : 480}" w:hanging="${mark.deep ? 600 : 480}"/>` : "";
    return `<w:p><w:pPr>${extra}${rightToLeft(b, inlines) ? "<w:bidi/>" : ""}${label}</w:pPr>${mark ? `${runXml({ t: "text", v: labelOf(mark) }, color)}<w:r><w:tab/></w:r>` : ""}${inlines.map((x) => runXml(x, color)).join("")}</w:p>`;
  };
  if (b.t === "heading") return p(b.inlines, `<w:pStyle w:val="Heading${b.level}"/>`);
  if (b.t === "list" && !isPlainList(b)) return b.items.map((x, i) => p(x, "", b.marks![i])).join("");
  if (b.t === "list") return b.items.map((x) => p(x, `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${b.ordered ? 2 : 1}"/></w:numPr>`)).join("");
  return p(b.inlines);
}

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006";
const MAIN = "application/vnd.openxmlformats-officedocument.wordprocessingml";

/** The parts of a .docx file. */
export function docxParts(texts: readonly WordText[]): { name: string; text: string }[] {
  const body = texts.flatMap((t) => partsOf(t).map((b) => blockXml(b, t))).join("");
  const heading = (n: number, size: number) => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr></w:style>`;
  const level = (id: number, format: string, text: string) => `<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>`;
  return [
    { name: "[Content_Types].xml", text: `${HEAD}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${MAIN}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${MAIN}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${MAIN}.numbering+xml"/></Types>` },
    { name: "_rels/.rels", text: `${HEAD}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>` },
    { name: "word/_rels/document.xml.rels", text: `${HEAD}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/numbering" Target="numbering.xml"/></Relationships>` },
    { name: "word/styles.xml", text: `${HEAD}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr>${FONT}<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-US" w:bidi="he-IL"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${heading(1, 32)}${heading(2, 28)}</w:styles>` },
    { name: "word/numbering.xml", text: `${HEAD}<w:numbering ${W}>${level(0, "bullet", "•")}${level(1, "decimal", "%1.")}<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>` },
    { name: "word/document.xml", text: `${HEAD}<w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>` },
  ];
}

// ---------- the clipboard ----------

/** Word reads its own equation, which is in a comment for everyone else, and other programs get MathML. */
const both = (word: string, latex: readonly string[], display: boolean) =>
  `<!--[if gte msEquation 12]>${word}<![endif]--><![if !msEquation]>${latex.map((x) => latexToMathML(x).replace(/\n\s*/g, "").replace(' display="block"', display ? ' display="block"' : "")).join("<br>")}<![endif]>`;

function blockHtml(b: Part, t: WordText): string {
  const color = colorOf(t);
  const align = t.page?.align ?? "center";
  const css = `margin:0 0 6pt 0;font-family:Calibri,David,sans-serif;font-size:12.0pt${color ? `;color:${color}` : ""}`;
  if (b.t === "even" || b.t === "display") {
    const rows = b.t === "even" ? b.rows : [b.latex];
    return `<p class=MsoNormal align=${align} dir=ltr style='${css};text-align:${align}'>${both(oMathPara(rows, "html", align, color), rows, true)}</p>`;
  }
  const inside = (inlines: readonly Inline[]) =>
    inlines.map((x) => {
      const own = x.t === "math" ? both(oMath(x.latex, "html", color, fillOf(x)), [x.latex], false) : `${x.bold ? "<b>" : ""}${encode(x.v).replace(/\n/g, "<br>")}${x.bold ? "</b>" : ""}`;
      return x.tint === undefined ? own : `<span style='background:${fillOf(x)}'>${own}</span>`;
    }).join("");
  const el = (tag: string, inlines: readonly Inline[], mark?: Mark) => {
    const rtl = rightToLeft(b, inlines);
    const indent = mark ? `;margin-${rtl ? "right" : "left"}:${mark.deep ? 54 : 24}pt;text-indent:-${mark.deep ? 30 : 24}pt` : "";
    return `<${tag} dir=${rtl ? "RTL" : "LTR"} style='${css}${rtl ? ";text-align:right;direction:rtl;unicode-bidi:embed" : ""}${indent}'>${mark ? `${labelOf(mark)}&nbsp;&nbsp;` : ""}${inside(inlines)}</${tag}>`;
  };
  if (b.t === "heading") return el(`h${b.level}`, b.inlines);
  if (b.t === "list" && !isPlainList(b)) return b.items.map((x, i) => el("p", x, b.marks![i])).join("\n");
  if (b.t === "list") return `<${b.ordered ? "ol" : "ul"} dir=${(b as { dir?: string }).dir === "ltr" ? "LTR" : "RTL"}>${b.items.map((x) => el("li", x)).join("")}</${b.ordered ? "ol" : "ul"}>`;
  return el("p", b.inlines);
}

/** Marks what was copied from here, so that pasting it back uses the plain text and loses nothing. */
export const OURS = "math-lessons-copy";

export function wordHtml(texts: readonly WordText[]): string {
  // one line of text goes into the paragraph that is there, and doesn't open its own
  const parts = texts.flatMap((t) => partsOf(t).map((b) => ({ b, t })));
  const [only] = parts;
  const single = parts.length === 1 && only.b.t === "para" ? blockHtml(only.b, only.t).replace(/^<p([^>]*)>/, "<span$1>").replace(/<\/p>$/, "</span>") : null;
  return `<html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns:m="http://schemas.microsoft.com/office/2004/12/omml" xmlns="http://www.w3.org/TR/REC-html40"><head><meta http-equiv=Content-Type content="text/html; charset=utf-8"><meta name=ProgId content=Word.Document><meta name=Generator content="Microsoft Word 15"><meta name=Originator content="Microsoft Word 15"><meta name=${OURS} content=1></head><body>${single ?? parts.map(({ b, t }) => blockHtml(b, t)).join("\n")}</body></html>`;
}

/** The words of a source, for programs that take only text. */
export const plainOf = (texts: readonly WordText[]) => texts.map((t) => t.source).join("\n");
