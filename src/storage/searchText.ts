import { piecesOf } from "../para/parse";

/** The words of a lesson, for the search on the home screen. Pure, and free of Excalidraw and MathJax. */

interface ElementLike {
  type: string;
  isDeleted?: boolean;
  y?: number;
  text?: string;
  customData?: Record<string, unknown>;
}

const SYMBOLS: Record<string, string> = {
  infty: "∞", pi: "π", int: "∫", sum: "Σ", le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", pm: "±", cdot: "·", times: "×",
  to: "→", rightarrow: "→", Rightarrow: "⇒", in: "∈", cup: "∪", cap: "∩", alpha: "α", beta: "β", gamma: "γ", delta: "δ", varepsilon: "ε",
  epsilon: "ε", lambda: "λ", theta: "θ", mu: "μ", sigma: "σ", partial: "∂", sqrt: "√",
};
const DROPPED = new Set(["left", "right", "quad", "qquad", "displaystyle", "text", "mathbb", "mathrm", "operatorname", "begin", "end", "bigl", "bigr", "vec", "hat", "bar", "overline", "limits"]);

/** Turns LaTeX into one line that can be read and searched without rendering it: \frac{x^2-4}{x-1} → (x^2-4)/(x-1). */
export function readable(latex: string): string {
  let s = latex.replace(/\\textcolor\s*\{[^{}]*\}/g, "");
  const fraction = /\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/;
  const inner = /\\(?:text|mathrm|mathbb|operatorname)\s*\{([^{}]*)\}|([_^])\{([^{}])\}/;
  const part = (x: string) => (x.trim().length > 1 ? `(${x.trim()})` : x.trim());
  for (let i = 0; i < 50; i++) {
    const next = s.replace(inner, (_, text, mark, one) => (mark ? mark + one : text)).replace(fraction, (_, a, b) => `${part(a)}/${part(b)}`);
    if (next === s) break;
    s = next;
  }
  return s
    .replace(/\\(?:begin|end)\s*\{[^{}]*\}(\{[^{}]*\})?/g, " ")
    .replace(/\\([a-zA-Z]+)/g, (_, name: string) => SYMBOLS[name] ?? (DROPPED.has(name) ? "" : name))
    .replace(/\\[,;:! ]/g, " ")
    .replace(/\\\\/g, " ")
    .replace(/[{}\\&]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const plainParagraph = (source: string) =>
  // the signs of bold text and of the markers have no text of their own
  piecesOf(source.replace(/\$\$?([^$]*)\$?\$/g, (_, latex: string) => readable(latex)))
    .map((x) => x.v)
    .join("")
    .split("\n")
    .map((line) => line.replace(/^\s*(#+|[-*])\s+/, "").trim())
    .filter(Boolean)
    .join("\n");

function elementText(el: ElementLike): string {
  const data = el.customData;
  if (data?.kind === "math" && typeof data.latex === "string") return readable(data.latex);
  if ((data?.kind === "para" || data?.kind === "brace") && typeof data.source === "string") return plainParagraph(data.source);
  return el.type === "text" && el.text ? el.text : "";
}

/** The name of a page and its text, from top to bottom, a line for every line on the page. */
export const pageText = (elements: readonly ElementLike[], name = ""): string =>
  [name, ...elements
    .filter((el) => !el.isDeleted)
    .sort((a, b) => (a.y ?? 0) - (b.y ?? 0))
    .map(elementText)]
    .filter(Boolean)
    .join("\n");

/** Spaces, brackets and case don't matter: "x^2 - 4" also finds x^{2}-4. */
const normal = (s: string) => s.toLowerCase().replace(/[\s(){}[\]$*#\\]/g, "");

const SNIPPET = 70;

export interface TextMatch {
  /** Index of the first page with the words. */
  page: number;
  /** The line they are in. Empty when they are spread over several lines. */
  line: string;
}

/** Looks for the words in the pages of a lesson. One letter alone finds nothing, it would be everywhere. */
export function findInPages(pages: readonly string[] | undefined, query: string): TextMatch | null {
  const q = normal(readable(query));
  if (!pages || q.length < 2) return null;
  const page = pages.findIndex((text) => normal(text).includes(q));
  if (page < 0) return null;
  const line = pages[page].split("\n").find((l) => normal(l).includes(q)) ?? "";
  if (line.length <= SNIPPET) return { page, line };
  const at = Math.max(0, line.toLowerCase().indexOf(query.trim().toLowerCase()));
  const start = Math.max(0, Math.min(at - 20, line.length - SNIPPET));
  return { page, line: `${start > 0 ? "…" : ""}${line.slice(start, start + SNIPPET).trim()}${start + SNIPPET < line.length ? "…" : ""}` };
}
