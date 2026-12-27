import { isTag, readMarkup, type Tag } from "./markup";
import { mathmlToLatex } from "./readMathml";
import { latexLines } from "./readOmml";
import { OURS } from "./document";

/** What was copied in Word → the lines of a writing page, or null when there is no equation in it. */
export function pageFromHtml(html: string): string | null {
  if (html.includes(OURS) || !/<m:omath|<math[\s>]/i.test(html)) return null;
  const from = html.search(/<!--StartFragment-->/i);
  const to = html.search(/<!--EndFragment-->/i);
  const root = readMarkup(from >= 0 ? html.slice(from, to > from ? to : undefined) : html);
  const lines: string[] = [];
  let line = "";
  const end = (keep = false) => {
    const text = line.replace(/\s+/g, " ").replace(/\$\$/g, "$ $").trim();
    const only = /^\$((?:[^$\\]|\\[\s\S])+)\$$/.exec(text);
    if (text || keep) lines.push(only ? `$$${only[1]}$$` : text);
    line = "";
  };
  const math = (all: string[]) => {
    all.forEach((latex, i) => {
      if (i) end();
      line += `$${latex}$`;
    });
  };
  const walk = (t: Tag, prefix = "") => {
    for (const k of t.kids) {
      if (isTag(k) && k.attrs["aria-hidden"] === "true") continue; // KaTeX writes the formula again, for the eyes only
      if (!isTag(k)) line += k.replace(/[\u200e\u200f]/g, "").replace(/\$/g, "\\$");
      else if (k.tag === "m:omath" || k.tag === "m:omathpara") math(latexLines(k));
      else if (k.tag === "math") math([mathmlToLatex(k)]);
      else if (k.tag === "br") end();
      else if (/^(p|div|h[1-6]|li|tr|table|ul|ol)$/.test(k.tag)) {
        if (line.trim()) end();
        const mark = /^h[1-6]$/.test(k.tag) ? (k.tag === "h1" ? "# " : "## ") : k.tag === "li" ? prefix : "";
        const at = lines.length;
        walk(k, k.tag === "ol" ? "1. " : k.tag === "ul" ? "- " : prefix);
        const empty = k.tag === "p" && lines.length === at && !line.trim();
        end(empty);
        if (mark && lines[at]?.trim()) lines[at] = mark + lines[at];
      } else if (!/^(title|head|o:p)$/.test(k.tag)) walk(k, prefix);
    }
  };
  walk(root);
  if (line.trim()) end();
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  while (lines.length && !lines[0]) lines.shift();
  return lines.length ? lines.join("\n") : null;
}

/** The LaTeX of a source that is one equation and nothing else. */
export const onlyMath = (source: string) => /^\$\$(.+)\$\$$/.exec(source.trim())?.[1] ?? /^\$([^$]+)\$$/.exec(source.trim())?.[1] ?? null;
