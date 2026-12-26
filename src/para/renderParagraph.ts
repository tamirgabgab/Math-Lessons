import { latexToSvg, type RenderedMath } from "../math/latexToSvg";
import type { Block, Inline } from "./parse";

export interface ParaRenderOptions {
  /** The paragraph wraps at this width; shorter text gives a narrower picture. */
  width: number;
  fontSize: number;
  color: string;
  pixelScale?: number;
}

/** Fonts of the computer only: a picture can't load a web font such as Rubik, so measuring with one gives the wrong width and cuts the text. */
const FONT = `"Segoe UI", Arial, sans-serif`;

const CSS = `
.p{direction:rtl;text-align:right;line-height:1.6;box-sizing:border-box;padding:2px}
.p>*{margin:0 0 .45em}.p>*:last-child{margin-bottom:0}
.p h1{font-size:1.4em;font-weight:600}.p h2{font-size:1.18em;font-weight:600}
.p ul,.p ol{padding:0 1.5em 0 0}.p li{margin:0 0 .2em}
.p b{font-weight:600}.p .d{direction:ltr;text-align:center;margin:.35em 0 .6em}
.p svg{display:inline-block}`;

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Renders the blocks to HTML. Works without a DOM, so it is unit-tested in Node. */
export function paragraphHtml(blocks: readonly Block[], { fontSize, color }: Pick<ParaRenderOptions, "fontSize" | "color">): string {
  const math = (latex: string, inline: boolean): string => {
    let r: RenderedMath;
    try {
      r = latexToSvg(latex, { fontSize, color, inline });
    } catch (e) {
      throw new Error(`הנוסחה "${latex}" לא תקינה: ${(e as Error).message}`);
    }
    return inline ? r.svg.replace("<svg ", `<svg style="vertical-align:${r.verticalAlign.toFixed(2)}px" `) : r.svg;
  };
  const inline = (x: Inline) => {
    if (x.t === "math") return math(x.latex, true);
    const text = escape(x.v).replace(/\n/g, "<br/>");
    return x.bold ? `<b>${text}</b>` : text;
  };
  /** A bracket or a prefix such as ו- stays on the line of the formula after it, and a comma or a full stop on the line of the one before. */
  const line = (inlines: Inline[]) => {
    const parts = inlines.map((x) => ({ ...x }));
    return parts
      .map((x, i) => {
        if (x.t !== "math") return inline(x);
        const [before, after] = [parts[i - 1], parts[i + 1]];
        const tail = after?.t === "text" && !after.bold ? (/^[.,:;)?!%]+/.exec(after.v)?.[0] ?? "") : "";
        if (after?.t === "text" && tail) after.v = after.v.slice(tail.length);
        const head = before?.t === "text" && !before.bold ? (/[^\s]*[(\-־]$/.exec(before.v)?.[0] ?? "") : "";
        return head || tail ? { head, html: `<span style="white-space:nowrap">${escape(head)}${math(x.latex, true)}${escape(tail)}</span>` } : math(x.latex, true);
      })
      .reduce<string>((out, x) => (typeof x === "string" ? out + x : out.slice(0, out.length - escape(x.head).length) + x.html), "");
  };
  return blocks
    .map((b) => {
      if (b.t === "display") return `<div class="d">${math(b.latex, false)}</div>`;
      if (b.t === "heading") return `<h${b.level}>${line(b.inlines)}</h${b.level}>`;
      if (b.t === "para") return `<div>${line(b.inlines)}</div>`;
      const tag = b.ordered ? "ol" : "ul";
      return `<${tag}>${b.items.map((i) => `<li>${line(i)}</li>`).join("")}</${tag}>`;
    })
    .join("");
}

/** Hebrew text with formulas → a standalone SVG picture (the browser lays the text out). */
export function renderParagraph(blocks: readonly Block[], opts: ParaRenderOptions): { svg: string; width: number; height: number } {
  const html = paragraphHtml(blocks, opts);
  const box = document.createElement("div");
  box.className = "p";
  box.setAttribute("style", `width:max-content;max-width:${opts.width}px;font-family:${FONT.replace(/"/g, "'")};font-size:${opts.fontSize}px;color:${opts.color}`);
  box.innerHTML = html;

  // measured in a shadow root, so the app's own styles can't change the layout
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;visibility:hidden;contain:layout";
  const root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = CSS;
  root.append(style, box);
  document.body.append(host);
  const rect = box.getBoundingClientRect();
  host.remove();

  const width = Math.ceil(rect.width) + 1;
  const height = Math.ceil(rect.height);
  const scale = opts.pixelScale ?? 1;
  const body = new XMLSerializer().serializeToString(box);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}">` +
    `<foreignObject width="${width}" height="${height}"><style xmlns="http://www.w3.org/1999/xhtml">${CSS.replace(/>/g, "&gt;")}</style>${body}</foreignObject></svg>`;
  return { svg, width, height };
}
