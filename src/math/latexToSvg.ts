import { textFont, withFonts } from "../fonts/fonts";
import { mathjax } from "mathjax-full/js/mathjax.js";
import { TeX } from "mathjax-full/js/input/tex.js";
import { SVG } from "mathjax-full/js/output/svg.js";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js";
import { SerializedMmlVisitor } from "mathjax-full/js/core/MmlTree/SerializedMmlVisitor.js";
import { STATE } from "mathjax-full/js/core/MathItem.js";
import type { MmlNode } from "mathjax-full/js/core/MmlTree/MmlNode.js";
import { AllPackages } from "mathjax-full/js/input/tex/AllPackages.js";

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);

// "autoload"/"require" try to fetch extensions at runtime, which a bundled app can't do.
const packages = AllPackages.filter((p) => !["autoload", "require", "bussproofs"].includes(p));

// the integral over a closed surface isn't in the TeX fonts: a wide ring over a double integral
const macros = { oiint: String.raw`\mathop{\mathrlap{\mathchoice{\kern0.42em\bigcirc}{\kern0.38em\circ}{\circ}{\circ}}\iint}\nolimits` };

const doc = mathjax.document("", {
  InputJax: new TeX({ packages, macros, formatError: (_jax: unknown, err: Error) => { throw err; } }),
  // fontCache "none" makes every SVG self-contained (no references to a shared <defs>).
  OutputJax: new SVG({ fontCache: "none" }),
});

/** Size of 1ex in px relative to the font size (MathJax TeX fonts). */
const EX_RATIO = 0.43;

/** Letters missing from the TeX fonts are placed one by one from left to right, 0.6em each. */
const LETTER = 600;
/** What is written in one \text{…}. */
const TEXT = /(<g data-mml-node="mtext"[^>]*>)((?:<text [^>]*>[^<]*<\/text>|<path [^>]*><\/path>)+)(?=<\/g>)/g;

/** A \text{…} with Hebrew in it becomes one piece of text, with its numbers and brackets, so the browser orders all of it correctly. */
function joinHebrew(svg: string): string {
  return svg.replace(TEXT, (all, open: string, run: string) => {
    // bold digits and hard spaces are signs of their own there
    const signs = [...run.matchAll(/<(?:text ([^>]*)>([^<]*)<\/text|path data-c="([0-9A-F]+)"([^>]*))/g)].map((p) => ({ place: p[1] ?? p[4], letter: (p[2] ?? String.fromCodePoint(parseInt(p[3], 16))).normalize("NFKC") }));
    const letters = signs.map((s) => s.letter).join("").trim();
    if (!/[\u0590-\u05FF]/.test(letters)) return all;
    const seen = signs.filter((s) => s.letter.trim());
    const x = ({ place }: { place: string }) => Number(/translate\((-?[\d.]+)/.exec(place)?.[1] ?? 0);
    const middle = (x(seen[0]) + x(seen[seen.length - 1]) + LETTER) / 2;
    return `${open}<text transform="translate(${middle},0) scale(1,-1)" text-anchor="middle" direction="rtl" font-size="950px" font-family="${textFont()}">${letters.replace(/[<>"&]/g, (c) => `&#${c.charCodeAt(0)};`)}</text>`;
  });
}

export interface RenderedMath {
  svg: string;
  /** Size in px at the requested font size. */
  width: number;
  height: number;
  /** For inline formulas: how far below the text baseline the picture goes (px, negative = down). */
  verticalAlign: number;
}

/**
 * Renders LaTeX into a standalone SVG string.
 * `pixelScale` enlarges the intrinsic SVG size so it stays sharp when zooming the board.
 */
export function latexToSvg(
  latex: string,
  { fontSize, color, pixelScale = 1, inline = false }: { fontSize: number; color: string; pixelScale?: number; inline?: boolean },
): RenderedMath {
  const node = doc.convert(latex, { display: !inline, em: fontSize, ex: fontSize * EX_RATIO });
  let svg = adaptor.innerHTML(node);

  const exPx = fontSize * EX_RATIO;
  const widthEx = parseFloat(/width="([\d.]+)ex"/.exec(svg)?.[1] ?? "0");
  const heightEx = parseFloat(/height="([\d.]+)ex"/.exec(svg)?.[1] ?? "0");
  const verticalAlign = parseFloat(/vertical-align:\s*(-?[\d.]+)ex/.exec(svg)?.[1] ?? "0") * exPx;
  const width = Math.max(1, widthEx * exPx);
  const height = Math.max(1, heightEx * exPx);

  svg = joinHebrew(svg)
    .replace(/width="[\d.]+ex"/, `width="${(width * pixelScale).toFixed(2)}"`)
    .replace(/height="[\d.]+ex"/, `height="${(height * pixelScale).toFixed(2)}"`)
    .replace(/style="vertical-align:[^"]*"/, "")
    // MathJax styles the lines of a table with a page stylesheet, which a standalone SVG doesn't have
    .replace(/<(line|rect) data-(line|frame)=/g, '<$1 fill="none" stroke-width="50" data-$2=')
    .replace(/currentColor/g, color);

  return { svg, width, height, verticalAlign };
}

const mathml = new SerializedMmlVisitor();
/** The equation as MathML, for Word. */
export const latexToMathML = (latex: string): string => mathml.visitTree(doc.convert(latex, { display: true, end: STATE.CONVERT }) as unknown as MmlNode);

export function svgToDataURL(svg: string): string {
  const bytes = new TextEncoder().encode(withFonts(svg));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}
