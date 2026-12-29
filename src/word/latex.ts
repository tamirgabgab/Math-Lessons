import { numbered } from "../board/numbers";
import { atRelation, withoutColors } from "../math/parts";
import { isPlainList, type Inline } from "../para/parse";
import { labelOf } from "../para/sections";
import { loadSetting } from "../settings";
import { partsOf, rightToLeft, type WordText } from "./document";
import { DOWN, UP } from "./plain";
import { chars } from "./readOmml";

/**
 * A lesson as a LaTeX file for Overleaf. Pure. LuaLaTeX, because it is the only engine that keeps English and numbers
 * inside a Hebrew line in their order. Black only: the colours of the board stay on it.
 */

/** `width` in cm. */
export type LatexPiece = WordText | { file: string; width: number };
export interface LatexPage { name?: string; pieces: LatexPiece[] }

// ---------- text ----------

const ESCAPES: Record<string, string> = { "\\": "\\textbackslash{}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}", "•": "\\(\\bullet\\)", "…": "\\dots{}" };
/** ² back to 2, by the signs that WhatsApp gets. */
const back = (map: Record<string, string>) => new Map(Object.entries(map).filter(([c]) => /[\w+\-=()]/.test(c)).map(([c, small]) => [small, c]));
const [UPPER, LOWER] = [back(UP), back(DOWN)];
const [RAISED, LOWERED] = [[...UPPER.keys()].join(""), [...LOWER.keys()].join("")];
/** x⁻³ as x^{-3}: two powers one after the other are an error. */
const powers = (text: string) =>
  text.replace(new RegExp(`[${RAISED}]+|[${LOWERED}]+`, "g"), (run) => {
    const up = UPPER.has(run[0]);
    return `${up ? "^" : "_"}{${[...run].map((c) => (up ? UPPER : LOWER).get(c)).join("")}}`;
  });
/** What a font of text has: Latin letters with accents, Hebrew, and the marks of writing. */
const SIGNS = /[^\x00-\u024f\u0590-\u05ff\u2010-\u2027\u20aa\ufb1d-\ufb4f]|[×÷±·²³¹¬µ°‖‗]/gu;

/** Signs of math in the middle of words: ≤, √, α, x². */
const withSigns = (text: string) =>
  text.replace(new RegExp(`(?:${SIGNS.source})+`, "gu"), (run) => {
    const tex = powers(run).replace(SIGNS, chars).trim();
    return tex === run || !tex ? tex : `\\(${tex}\\)`;
  });
/** f(x), x² and 30° between Hebrew words are one piece from left to right. Without it the brackets turn around, and the power goes to the other side. */
const ONE_PIECE = new RegExp(`[(°${RAISED}${LOWERED}]`);
const AFTER = new RegExp(`[^\\w)°${RAISED}${LOWERED}]+$`);
const FORMULA = /[A-Za-z0-9](?:[^()א-ת\n]|\((?:[^()א-ת\n]|\([^()א-ת\n]*\))*\))*/g;
const inOrder = (text: string, write = (s: string) => s) => {
  let [out, at] = ["", 0];
  for (const { 0: found, index } of /[א-ת]/.test(text) ? text.matchAll(FORMULA) : []) {
    const piece = found.replace(AFTER, "");
    if (!ONE_PIECE.test(piece)) continue;
    out += `${write(text.slice(at, index))}\\babelsublr{${write(piece)}}`;
    at = index + piece.length;
  }
  return out + write(text.slice(at));
};

const textTex = (text: string) =>
  inOrder(text, (s) => withSigns(s.replace(/[\\~^•…]|[&%$#_{}]/g, (c) => ESCAPES[c] ?? `\\${c}`)))
    // after a new line LaTeX would take a bracket as its options
    .replace(/^(\s*)([[*])/gm, "$1{$2}")
    .replace(/\s*\n\s*/g, "\\\\\n");

const inlineTex = (inlines: readonly Inline[]) =>
  inlines.map((x) => {
    const own = x.t === "math" ? `$${mathTex(x.latex)}$` : textTex(x.v);
    const dressed = (s: string) => {
      const bold = x.t === "text" && x.bold ? `\\textbf{${s}}` : s;
      return x.tint === undefined ? bold : `\\highLight[marker${"ABC"[x.tint]}]{${bold}}`;
    };
    // a marker can't go over the end of a line
    return x.tint === undefined ? dressed(own) : own.split("\\\\\n").map((s) => s && dressed(s)).join("\\\\\n");
  }).join("").replace(/^(?:\s|\\\\)+|(?:\s|\\\\)+$/g, "");

// ---------- equations ----------

const HEBREW = /[א-ת]/;
/** \text{ או }: the spaces are written outside, because inside they go with the Hebrew to its other side. */
const wordsTex = (command: string, source: string) => {
  // MathJax takes these as they are, and LaTeX doesn't
  const words = source.replace(/\$[^$]*\$|\\.|[_#&^]/gs, (x) => (x.length > 1 ? x : (ESCAPES[x] ?? `\\${x}`)));
  if (!HEBREW.test(words)) return `${command}{${withSigns(words)}}`;
  const [, before, inside, after] = /^(\s*)(.*?)(\s*)$/s.exec(words)!;
  return `${before && "\\ "}${command}{${withSigns(inOrder(inside))}}${after && "\\ "}`;
};

function closing(latex: string, open: number): number {
  let depth = 0;
  for (let i = open; i < latex.length; i++) {
    if (latex[i] === "\\") i++;
    else if (latex[i] === "{") depth++;
    else if (latex[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

const signsTex = (latex: string) =>
  powers(latex)
    .replace(SIGNS, (c) => `${chars(c)} `)
    .replace(/\s*[א-ת](?:[א-ת"'׳״\s-]*[א-ת])?\s*/g, (words) => wordsTex("\\text", words))
    .replace(/(?<!\\)#/g, "\\#");

/** The LaTeX of the board, which MathJax reads, as LaTeX itself reads it. */
export function mathTex(source: string): string {
  const latex = withoutColors(source)
    .replace(/\\color\s*\{[^{}]*\}/g, "")
    .replace(/(?<!\\)%.*$/gm, "")
    .replace(/\n\s*\n/g, "\n")
    // an environment of a whole line can't be inside one
    .replace(/\\(begin|end)\{(align|gather|multline|equation|eqnarray)\*?\}/g, (_, way: string, name: string) => (name === "equation" ? "" : `\\${way}{${{ align: "aligned", gather: "gathered", multline: "multlined", eqnarray: "aligned" }[name]}}`))
    // mathtools looks for options there, and then \\dots breaks after an &
    .replace(/(\\begin\{aligned\})\s*(?=&)/g, "$1{}");
  let [out, at] = ["", 0];
  for (const found of latex.matchAll(/(\\(?:text(?:rm|bf|it|sf|tt|normal|up|md)?|mbox))\s*(?=\{)/g)) {
    const open = found.index + found[0].length;
    const end = closing(latex, open);
    if (found.index < at || end < 0) continue;
    out += signsTex(latex.slice(at, found.index)) + wordsTex(found[1], latex.slice(open + 1, end));
    at = end + 1;
  }
  return (out + signsTex(latex.slice(at))).trim();
}

/** The number of an equation on the board is a tag of it. */
const tagOf = (n?: string) => (n ? ` \\tag{${n}}` : "");
function displayTex(latex: string): string {
  const { n, body } = numbered(latex);
  const tex = mathTex(body);
  // MathJax breaks a line at \\ also outside an environment
  return `\\[\n${tex.includes("\\\\") && !tex.includes("\\begin") ? `\\begin{gathered}\n${tex}\n\\end{gathered}` : tex}${tagOf(n)}\n\\]`;
}
/** A line with others under it, which meet at their relation signs. */
function rowTex(latex: string): string {
  const { n, body } = numbered(latex);
  // the first line can be an expression, and = opens the one under it
  const { left, right } = atRelation(withoutColors(body)) ?? { left: body, right: "" };
  return `${mathTex(left)} &${mathTex(right)}${tagOf(n)}`;
}

// ---------- the file ----------

function textBlocks(t: WordText, shift: number): string[] {
  return partsOf(t).map((b) => {
    if (b.t === "even") return `\\begin{align*}\n${b.rows.map(rowTex).join(" \\\\\n")}\n\\end{align*}`;
    if (b.t === "display") return displayTex(b.latex);
    const inlines = b.t === "list" ? b.items.flat() : b.inlines;
    if (!inlines.length) return "";
    const tex = b.t === "heading" ? `\\${"sub".repeat(b.level - 1 + shift)}section*{${inlineTex(b.inlines)}}` : b.t === "list" ? listTex(b) : inlineTex(b.inlines);
    return rightToLeft(b, inlines) ? tex : `\\begin{otherlanguage}{english}\n${tex}\n\\end{otherlanguage}`;
  }).filter(Boolean);
}

function listTex(list: Extract<ReturnType<typeof partsOf>[number], { t: "list" }>): string {
  const plain = isPlainList(list);
  const kind = list.ordered ? "enumerate" : "itemize";
  const out = [`\\begin{${kind}}`];
  let deep = false;
  list.items.forEach((item, i) => {
    const mark = plain ? undefined : list.marks![i];
    // a list can't begin with one that is inside it
    const inner = Boolean(mark?.deep && i > 0 && (deep || !list.marks![i - 1].deep));
    if (inner !== deep) out.push(`\\${inner ? "begin" : "end"}{${kind}}`);
    deep = inner;
    out.push(`\\item${mark ? `[${labelOf(mark)}]` : ""} ${inlineTex(item)}`);
  });
  if (deep) out.push(`\\end{${kind}}`);
  return [...out, `\\end{${kind}}`].join("\n");
}

const PREAMBLE = String.raw`% !TEX program = lualatex
% Overleaf: New Project > Upload Project. The file latexmkrc chooses LuaLaTeX; if it asks: Menu > Compiler > LuaLaTeX.
\documentclass[12pt,a4paper]{article}
\usepackage{iftex}
\RequireLuaTeX
\usepackage[margin=2.5cm]{geometry}
\usepackage{amsmath,amssymb,mathtools,cancel,graphicx,fontspec}
\usepackage[bidi=basic,layout=lists.sectioning]{babel}
\babelprovide[import,main]{hebrew}
\babelprovide[import]{english}
\IfFontExistsTF{David CLM}{\babelfont{rm}{David CLM}}{\IfFontExistsTF{David}{\babelfont{rm}{David}}{\IfFontExistsTF{David Libre}{\babelfont{rm}{David Libre}}{\babelfont{rm}{FreeSerif}}}}
\renewcommand{\labelitemi}{$\bullet$}
\providecommand{\lt}{<}
\providecommand{\gt}{>}
\providecommand{\Bbb}{\mathbb}
\providecommand{\oiint}{\mathop{\mathrlap{\mkern6mu\bigcirc}\iint}\nolimits}
\providecommand{\degree}{{^{\circ}}}
\providecommand{\celsius}{{^{\circ}\mathrm{C}}}
\providecommand{\ohm}{\Omega}
\providecommand{\micro}{\mu}
\setlength{\parindent}{0pt}
\setlength{\parskip}{6pt}
`;

export function latexFile(title: string, date: string, pages: readonly LatexPage[]): string {
  const shift = pages.some((p) => p.name) ? 1 : 0;
  const body = pages.flatMap(({ name, pieces }) => [
    ...(name ? [`\\section*{${textTex(name)}}`] : []),
    ...pieces.flatMap((p) => ("file" in p ? [`\\begin{center}\n\\includegraphics[width=${p.width}cm,height=20cm,keepaspectratio]{${p.file}}\n\\end{center}`] : textBlocks(p, shift))),
  ]);
  const text = body.join("\n\n");
  const markers = text.includes("\\highLight") ? `\\usepackage{xcolor,luacolor,lua-ul}\n${loadSetting("tintColors").map((c, i) => `\\definecolor{marker${"ABC"[i]}}{HTML}{${c.slice(1).toUpperCase()}}\n`).join("")}` : "";
  return `${PREAMBLE}${markers}\n\\title{${textTex(title)}}\n\\author{}\n\\date{${date}}\n\n\\begin{document}\n\\maketitle\n\n${text}\n\n\\end{document}\n`;
}

/** Overleaf starts with pdfLaTeX, and this makes it run the engine that the file needs. */
export const LATEXMKRC = "$pdflatex = 'lualatex %O %S';\n$xelatex = 'lualatex %O %S';\n";
