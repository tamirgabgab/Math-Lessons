import { installFonts, textFont } from "../fonts/fonts";
import { latexToSvg, type RenderedMath } from "../math/latexToSvg";
import { evenLines, startOf } from "../writer/even";
import { pageMentions } from "../board/links";
import { mentions } from "../board/numbers";
import type { Box } from "../board/placement";
import { isPlainList, type Block, type Inline } from "./parse";
import { loadSetting } from "../settings";
import { labelOf } from "./sections";

/** The number of an equation or of a page that the text mentions, and where it is in the picture. */
export interface Mention extends Box { n: number; page?: true }

export interface ParaRenderOptions {
  /** The paragraph wraps at this width; shorter text gives a narrower picture. */
  width: number;
  fontSize: number;
  color: string;
  pixelScale?: number;
  /** Where the formulas that stand alone in a line go. */
  align?: "center" | "left" | "right";
  /** Formulas in lines one after the other meet at their relation sign. */
  even?: boolean;
  /** Changes a formula just before it's drawn. The formulas come in the order of the source. */
  mark?: (latex: string, index: number) => string;
}

const CSS = `
.p{direction:rtl;text-align:right;line-height:1.6;box-sizing:border-box;padding:2px}
.p>*{margin:0 0 .45em}.p>*:last-child{margin-bottom:0}
.p h1{font-size:1.4em;font-weight:600}.p h2{font-size:1.18em;font-weight:600}
.p ul,.p ol{padding:0 1.5em 0 0}.p li{margin:0 0 .2em}
.p .i{display:flex;margin:0 0 .2em}.p .k{flex:none;min-width:1.6em}.p .k+div{min-width:0}.p .s{padding-right:1.6em}.p .s .k{min-width:2em}
.p [dir=ltr] .s{padding:0 0 0 1.6em}
.p b{font-weight:600}.p .d{direction:ltr;text-align:center;margin:.35em 0 .6em}
.p .e{display:inline-block;text-align:left}.p .e>div{margin:0 0 .4em}.p .e>:last-child{margin:0}
.p [dir=ltr]{direction:ltr;text-align:left}.p ul[dir=ltr],.p ol[dir=ltr]{padding:0 0 0 1.5em}
.p svg{display:inline-block}.p .m svg{background:inherit}`;

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Renders the blocks to HTML. Works without a DOM, so it is unit-tested in Node. */
export function paragraphHtml(blocks: readonly (Block & { dir?: "ltr" })[], { fontSize, color, align, even, mark }: Pick<ParaRenderOptions, "fontSize" | "color" | "align" | "even" | "mark">): string {
  let index = 0;
  const math = (latex: string, inline: boolean): string => {
    let r: RenderedMath;
    try {
      r = latexToSvg(mark ? mark(latex, index++) : latex, { fontSize, color, inline });
    } catch (e) {
      throw new Error(`הנוסחה "${latex}" לא תקינה: ${(e as Error).message}`);
    }
    return inline ? r.svg.replace("<svg ", `<svg style="vertical-align:${r.verticalAlign.toFixed(2)}px" `) : r.svg;
  };
  const tints = loadSetting("tintColors");
  /** With the marker behind it. */
  const tinted = ({ tint }: Inline, html: string) => (html && tint !== undefined ? `<span class="m" style="background:${tints[tint]}">${html}</span>` : html);
  const inline = (x: Inline) => {
    if (x.t === "math") return tinted(x, math(x.latex, true));
    const text = escape(x.v).replace(/\n/g, "<br/>");
    return tinted(x, x.bold ? `<b>${text}</b>` : text);
  };
  /** A bracket or a prefix such as ו- stays on the line of the formula after it, and a comma or a full stop on the line of the one before. */
  const line = (inlines: Inline[]) => {
    const parts = inlines.map((x) => ({ ...x }));
    /** What goes with a formula is taken from the text beside it. */
    const take = (y: Inline | undefined, re: RegExp, side: 1 | -1) => {
      const found = y?.t === "text" && !y.bold ? re.exec(y.v)?.[0] : "";
      if (y?.t !== "text" || !found) return "";
      y.v = side > 0 ? y.v.slice(found.length) : y.v.slice(0, -found.length);
      return tinted(y, escape(found));
    };
    const beside = parts.map((x, i) => (x.t === "math" ? [take(parts[i - 1], /[^\s]*[(\-־]$/, -1), take(parts[i + 1], /^[.,:;)?!%]+/, 1)] : ["", ""]));
    return parts.map((x, i) => (beside[i].join("") ? `<span style="white-space:nowrap">${beside[i].join(inline(x))}</span>` : inline(x))).join("");
  };
  const level = even ? evenLines(blocks.map((b) => (b.t === "display" ? b.latex : null))) : [];
  // how far the relation sign of each line is from its start, and in every group the farthest one
  const start = level.map((x) => (x ? startOf(x, fontSize) : 0));
  const meet = (group: number) => Math.max(...start.filter((_, i) => level[i]?.group === group));
  return blocks
    .map((b, i) => {
      const dir = b.dir ? ` dir="${b.dir}"` : "";
      if (b.t === "display") {
        const open = `<div class="d"${align && align !== "center" ? ` style="text-align:${align}"` : ""}>`;
        const own = level[i];
        if (!own) return `${open}${math(b.latex, false)}</div>`;
        const [first, last] = [level[i - 1]?.group !== own.group, level[i + 1]?.group !== own.group];
        return `${first ? `${open}<div class="e">` : ""}<div style="padding-left:${(meet(own.group) - start[i]).toFixed(2)}px">${math(b.latex, false)}</div>${last ? "</div></div>" : ""}`;
      }
      if (b.t === "heading") return `<h${b.level}${dir}>${line(b.inlines)}</h${b.level}>`;
      if (b.t === "para") return `<div${dir}>${line(b.inlines)}</div>`;
      if (!isPlainList(b)) return `<div${dir}>${b.items.map((x, i) => `<div class="i${b.marks![i].deep ? " s" : ""}"><span class="k">${labelOf(b.marks![i])}</span><div>${line(x)}</div></div>`).join("")}</div>`;
      const tag = b.ordered ? "ol" : "ul";
      return `<${tag}${dir}>${b.items.map((i) => `<li>${line(i)}</li>`).join("")}</${tag}>`;
    })
    .join("");
}

/** Lays the text out in the page for a moment, and reads what the browser did. */
function laidOut<T>(html: string, opts: ParaRenderOptions, read: (box: HTMLElement) => T): T {
  installFonts();
  const box = document.createElement("div");
  box.className = "p";
  box.setAttribute("style", `width:max-content;max-width:${opts.width}px;font-family:${textFont()};font-size:${opts.fontSize}px;color:${opts.color}`);
  box.innerHTML = html;

  // measured in a shadow root, so the app's own styles can't change the layout
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;visibility:hidden;contain:layout";
  const root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = CSS;
  root.append(style, box);
  document.body.append(host);
  try {
    return read(box);
  } finally {
    host.remove();
  }
}
/** Where a part of the text is in the picture. */
function placeOf(box: HTMLElement, range: Range): Box {
  const [r, all] = [range.getBoundingClientRect(), box.getBoundingClientRect()];
  return { x: r.left - all.left, y: r.top - all.top, width: r.width, height: r.height };
}

/** Two characters that no one types: they stand around a word in the source, and tell where it is in the picture. */
export const [WORD, END] = ["\ue000", "\ue001"];
/** The place of every word, in the order of the source. */
export const wordBoxes = (blocks: readonly (Block & { dir?: "ltr" })[], opts: ParaRenderOptions): Box[] =>
  laidOut(paragraphHtml(blocks, opts).replaceAll(WORD, "<i></i>").replaceAll(END, "<u></u>"), opts, (box) => {
    const ends = box.querySelectorAll("u");
    return [...box.querySelectorAll("i")].map((start, i) => {
      const range = document.createRange();
      range.setStartAfter(start);
      range.setEndBefore(ends[i]);
      return placeOf(box, range);
    });
  });

/** Hebrew text with formulas → a standalone SVG picture (the browser lays the text out). */
export function renderParagraph(blocks: readonly (Block & { dir?: "ltr" })[], opts: ParaRenderOptions): { svg: string; width: number; height: number; refs: Mention[] } {
  return laidOut(paragraphHtml(blocks, opts), opts, (box) => {
    const rect = box.getBoundingClientRect();
    const refs: Mention[] = [];
    const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      if (node.parentElement?.closest("svg, .k")) continue; // (1) before a section isn't an equation
      const text = node.nodeValue ?? "";
      for (const { from, to, ...found } of [...mentions(text), ...pageMentions(text).map((m) => ({ ...m, page: true as const }))]) {
        const range = document.createRange();
        range.setStart(node, from);
        range.setEnd(node, to);
        refs.push({ ...found, ...placeOf(box, range) });
      }
    }

    const width = Math.ceil(rect.width) + 1;
    const height = Math.ceil(rect.height);
    const scale = opts.pixelScale ?? 1;
    const body = new XMLSerializer().serializeToString(box);
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}">` +
      `<foreignObject width="${width}" height="${height}"><style xmlns="http://www.w3.org/1999/xhtml">${CSS.replace(/>/g, "&gt;")}</style>${body}</foreignObject></svg>`;
    return { svg, width, height, refs };
  });
}
