import { onlyMath, pageFromHtml } from "./readHtml";

/** Plain text with LaTeX in it, as it's copied from ChatGPT or from a web page → the source of a paragraph. Pure. */

const RAW = String.raw;
/** Environments that number their lines can't be inside a formula, and those that can. */
const INNER: Record<string, string> = { align: "aligned", alignat: "aligned", eqnarray: "aligned", flalign: "aligned", gather: "gathered", multline: "gathered" };
const NUMBERED = RAW`equation|align|flalign|gather|multline|eqnarray`;
/** In this order: \$, $$…$$, \[…\], an environment, \(…\), $…$, and any other dollar sign. */
const PIECE = new RegExp(
  [RAW`(\\\$)`, RAW`\$\$([\s\S]+?)\$\$`, RAW`\\\[([\s\S]+?)\\\]`, RAW`(\\begin\{(${NUMBERED})(\*?)\}[\s\S]+?\\end\{\5\6\})`, RAW`\\\(([\s\S]+?)\\\)`, RAW`\$((?:[^$\\\n]|\\[^\n])+)\$(?!\d)`, RAW`(\$)`].join("|"),
  "g",
);

export const clean = (latex: string) =>
  latex
    .replace(/(?<!\\)%.*\n/g, "\n") // a comment
    .replace(/(?<!\\)%/g, "\\%")
    .replace(/\\(?:label|tag\*?)\{[^{}]*\}|\\(?:nonumber|notag)(?![a-zA-Z])/g, "")
    .replace(/\\(?:begin|end)\{equation\*?\}/g, "")
    .replace(/\\(begin|end)\{(\w+)\*?\}/g, (all, side: string, name: string) => (INNER[name] ? `\\${side}{${INNER[name]}}` : all))
    .replace(/\s+/g, " ")
    .trim();

/** $5 and $7 are prices, and Hebrew is never between the signs of a formula. */
const isFormula = (inside: string) => !/[\u0590-\u05ff]/.test(inside.replace(/\\(?:text|mbox|textbf)\{[^{}]*\}/g, "")) && (/[\\^_=]/.test(inside) || inside === inside.trim());

/** Signs that our editors don't write. A text without them may be from here, and is already a source. */
const FOREIGN = new RegExp(RAW`\\[([]|\\begin\{(?:${NUMBERED})|^\s*\$\$\s*$`, "m");
/** The source of what is pasted, for an editor: from the HTML of Word and of web pages, or from a text with LaTeX. null: it's pasted as it is. */
export function pastedSource(data: DataTransfer | null): string | null {
  const text = data?.getData("text/plain") ?? "";
  return pageFromHtml(data?.getData("text/html") ?? "") ?? (FOREIGN.test(text) ? pageFromText(text) : null);
}
/** The same for a place that holds one equation: a line of Word that is an equation, or a text that is nothing else. */
export const pastedLatex = (data: DataTransfer | null): string | null =>
  (pageFromHtml(data?.getData("text/html") ?? "")?.split("\n") ?? [pageFromText(data?.getData("text/plain") ?? "") ?? ""]).map(onlyMath).find(Boolean) ?? null;

/** null: there is no formula in the text, and it can be pasted as it is. */
export function pageFromText(text: string): string | null {
  if (/^\s*\{"type":"excalidraw/.test(text)) return null; // what was copied on a board
  let found = false;
  const math = (latex: string, sign: string) => {
    found = true;
    return sign + latex + sign;
  };
  const lines = text.replace(/\r\n?/g, "\n").replace(/[\u200e\u200f]/g, "");
  let source = "";
  let from = 0;
  PIECE.lastIndex = 0;
  for (let m = PIECE.exec(lines); m; m = PIECE.exec(lines)) {
    source += lines.slice(from, m.index);
    from = PIECE.lastIndex;
    const [all, escaped, dollars, brackets, environment, , , round, single] = m;
    const alone = dollars ?? brackets ?? environment;
    if (escaped) source += escaped;
    else if (alone !== undefined && clean(alone)) {
      // a formula in a line of its own
      const rest = lines.slice(from);
      source = `${source.replace(/[ \t]+$/, "").replace(/([^\n])$/, "$1\n")}${math(clean(alone), "$$")}${/^[ \t]*(\n|$)/.test(rest) ? "" : "\n"}`;
      from += /^[ \t]*/.exec(rest)![0].length;
    } else if (round !== undefined && clean(round)) source += math(clean(round), "$");
    else if (single !== undefined && isFormula(single)) source += math(clean(single), "$");
    else {
      source += all[0] === "$" ? "\\$" : all[0];
      from = m.index + 1;
    }
    PIECE.lastIndex = from;
  }
  if (!found) return null;
  return (source + lines.slice(from))
    .replace(/^[ \t]*#{1,6}[ \t]+(?=\S)/gm, (mark) => (mark.trim().length > 1 ? "## " : "# "))
    .replace(/^[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*$\n?/gm, "")
    .replace(/^[ \t]*>[ \t]?/gm, "")
    .replace(/^\n+|\s*\n$/g, "");
}

const COMMAND = /\\(?:[dt]?frac|sqrt|sum|prod|int|lim|begin|left|cdot|times|pm|mp|le|ge|leq|geq|ne|neq|infty|sin|cos|tan|ln|log|vec|overline|alpha|beta|gamma|theta|pi|to|in|cup|cap|mathbb|mathrm|text)(?![a-zA-Z])/;
/** A formula that was copied alone, without any sign around it. null: it's ordinary text. */
export function bareLatex(text: string): string | null {
  const s = text.trim();
  if (!COMMAND.test(s) || s.length > 1500 || /^[a-z]:\\|\$/i.test(s) || !isFormula(s) || (/\n/.test(s) && !/\\begin\{/.test(s))) return null;
  const depth = [...s.replace(/\\[{}]/g, "")].reduce((d, c) => (d < 0 ? d : d + (c === "{" ? 1 : c === "}" ? -1 : 0)), 0);
  // words between the commands: a sentence about LaTeX
  return depth === 0 && !/(?<![\\a-zA-Z{])[a-zA-Z]{4,}(?![a-zA-Z}])/.test(s) ? clean(s) : null;
}
