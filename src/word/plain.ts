import { latexToMathML } from "../math/latexToSvg";
import { isPlainList, parseParagraph, type Inline } from "../para/parse";
import { labelOf } from "../para/sections";
import { ltr } from "../sim/svg";
import { parsePage } from "../writer/source";
import type { WordText } from "./document";
import { isTag, readMarkup, textOf, type Tag } from "./markup";

/** Equations as text that can be read anywhere, for WhatsApp: x² - 5x + 6 = 0. Pure, without the board. */

export const UP: Record<string, string> = {
  ...Object.fromEntries([..."0123456789+-=()abcdefghijklmnoprstuvwxyzT"].map((c, i) => [c, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᵀ"][i]])),
  "∘": "°", "′": "'", "″": "''", "‴": "'''",
};
export const DOWN: Record<string, string> = Object.fromEntries([..."0123456789+-=()aehijklmnoprstuvx,"].map((c, i) => [c, [..."₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ,"][i]]));
const DOUBLE: Record<string, string> = { R: "ℝ", N: "ℕ", Z: "ℤ", Q: "ℚ", C: "ℂ" };
/** What stands over a letter is a sign that combines with it. */
const OVER: Record<string, string> = { "―": "\u0305", "¯": "\u0305", "‾": "\u0305", _: "\u0305", "^": "\u0302", ˆ: "\u0302", "~": "\u0303", "˜": "\u0303", "→": "\u20d7", "⃗": "\u20d7", "˙": "\u0307", "¨": "\u0308" };
const BIG = /^[∑∏∫∬∭∮∯⋃⋂]$/;
const TIGHT = /^[·⋅!/:%…⋯'°]$/;

/** `name`: sin, that takes what comes after it. `word`: anything else with a space around it. */
type Kind = "value" | "sign" | "tight" | "open" | "close" | "name" | "word" | "fraction" | "comma" | "space" | "lines" | "bar";
interface Item { text: string; kind: Kind }

const kids = (t: Tag) => t.kids.filter(isTag);
const isAtom = (s: string) => /^(?:[\d.]+|\p{L}[\p{M}'₀-₉]*|[d∂]\p{L}|[∞∂∇])$/u.test(s);
const isClosed = (s: string) => {
  if (!/^[([{|].*[)\]}|]$/s.test(s)) return false;
  let depth = 0;
  return ![...s].some((c, i) => ((depth += "([{".includes(c) ? 1 : ")]}".includes(c) ? -1 : 0), depth === 0 && i < s.length - 1 && s[0] !== "|"));
};
const inBrackets = (s: string) => (isAtom(s) || isClosed(s) ? s : `(${s})`);
/** 2x and sin x stay as they are above the line, and x+1 gets brackets. */
const below = (s: string) => (isAtom(s.replace(/[⁰¹²³⁴-⁹ⁿˣ]+$/, "")) ? s : inBrackets(s));
const above = (s: string) => (/[ /]/.test(s) && !isClosed(s) ? `(${s})` : s);

function small(s: string, map: Record<string, string>): string | null {
  const flat = [...s.replace(/ /g, "")];
  return flat.length && flat.every((c) => map[c]) ? flat.map((c) => map[c]).join("") : null;
}
const up = (s: string) => small(s, UP) ?? `^${inBrackets(s)}`;
const down = (s: string) => small(s, DOWN) ?? `_${/^[\p{L}\d]+$/u.test(s) ? s : inBrackets(s)}`;
const bounds = (from: string, to = "") => {
  const [a, b] = [small(from, DOWN), to ? small(to, UP) : ""];
  return a !== null && b !== null && !/[=→]/.test(from) ? a + b : `[${from}${to ? ` → ${to}` : ""}]`;
};

/** The things that stand in one row, after the wrappers were opened. */
function itemsOf(node: Tag): Item[] {
  const all = kids(node);
  const [base = "", first = "", second = ""] = all.map((k) => ["mfrac", "msup", "msub", "msubsup", "munder", "mover", "munderover", "mroot"].includes(node.tag) ? row([k]) : "");
  const value = (text: string): Item[] => [{ text, kind: "value" }];
  switch (node.tag) {
    case "mi": case "mn": case "mo": return leaf(textOf(node).trim(), node);
    case "mtext": {
      const text = textOf(node).replace(/\u00a0/g, " ");
      if (!text.trim()) return [{ text: "", kind: "space" }];
      // Hebrew in the middle of an equation doesn't move what is around it
      return [...(/^\s/.test(text) ? [{ text: "", kind: "space" as const }] : []), { text: /[א-ת]/.test(text) ? `\u2067${text.trim()}\u2069` : text.trim(), kind: "word" }, ...(/\s$/.test(text) ? [{ text: "", kind: "space" as const }] : [])];
    }
    case "mspace": return /^-|^0(?!\.)/.test(node.attrs.width ?? "0") ? [] : [{ text: "", kind: "space" }];
    case "mphantom": return [];
    case "mfrac":
      return node.attrs.linethickness === "0" ? value(`${base}, ${first}`) : [{ text: `${above(base)}/${below(first)}`, kind: "fraction" }];
    case "msqrt": { const inside = row(all); return value(`√${inBrackets(inside)}`); }
    case "mroot": return value(`${{ 3: "∛", 4: "∜" }[first] ?? `${small(first, UP) ?? `(${first})`}√`}${inBrackets(base)}`);
    case "msup": case "msub": case "msubsup": case "munder": case "munderover": {
      const [under, over] = node.tag === "msup" ? ["", first] : [first, second];
      if (BIG.test(base)) return [{ text: base + (under ? bounds(under, over) : up(over)), kind: "word" }];
      if (node.tag.startsWith("munder")) return first === "⏟" ? value(base) : [{ text: `${base}[${first}${over && `, ${over}`}]`, kind: "word" }];
      const kind = /[)\]|]$/.test(base) && !isClosed(base) ? "close" : /^[a-z]{2,}$/.test(base) ? "name" : "value";
      return [{ text: (kind === "value" ? inBrackets(base) : base) + (under && down(under)) + (over && up(over)), kind }];
    }
    case "mover": return OVER[first] ? value([...base.replace(/ /g, "")].map((c) => c + OVER[first]).join("")) : first === "⏞" ? value(base) : [{ text: `${base}[${first}]`, kind: "sign" }];
    case "mtable": {
      const joined = parseFloat(node.attrs.columnspacing ?? "1") === 0;
      return [{ text: all.map((r) => (joined ? row(kids(r)) : kids(r).map((c) => row([c])).join("  "))).join("\n"), kind: "lines" }];
    }
    default: return all.flatMap(itemsOf);
  }
}

function leaf(raw: string, node: Tag): Item[] {
  const text = raw.replace(/−/g, "-").replace(/⋅/g, "·").replace(/∣/g, "|");
  if (text === "\u2061") return [{ text: "", kind: "space" }];
  if (!text) return node.attrs["data-mjx-texclass"] === "CLOSE" ? [{ text: "", kind: "close" }] : [];
  if (node.tag === "mn") return [{ text, kind: "value" }];
  if (node.tag === "mi") return [{ text: (node.attrs.mathvariant === "double-struck" && DOUBLE[text]) || text, kind: text.length > 1 && /^[a-z]/i.test(text) ? "name" : "value" }];
  const kind: Kind = /^[([{⟨⌊⌈]$/.test(text) ? "open" : /^[)\]}⟩⌋⌉]$/.test(text) ? "close" : text === "," || text === ";" ? "comma" : TIGHT.test(text) ? "tight" : BIG.test(text) || /^[a-z]/i.test(text) ? "word" : text === "|" ? "bar" : "sign";
  return [{ text, kind }];
}

/** Joins what stands in a row, with spaces around the signs and brackets around a fraction that has a neighbour. */
function row(nodes: readonly Tag[]): string {
  const items = nodes.flatMap(itemsOf);
  let bar = false;
  for (const x of items) if (x.kind === "bar") x.kind = (bar = !bar) ? "open" : "close";
  // one | is not a pair: P(A|B)
  if (bar) items.filter((x) => x.text === "|").at(-1)!.kind = "tight";

  const operand = (x: Item | undefined) => x !== undefined && ["value", "fraction", "name"].includes(x.kind);
  const spaced = (x: Item) => x.kind === "name" || x.kind === "word";
  let out = "";
  let last: Item | undefined; // without spaces
  let gap = false;
  items.forEach((x, i) => {
    if (x.kind === "space") return void (gap = true);
    if (x.kind === "lines") {
      const [open, close] = [last?.kind === "open" ? last.text : "", items[i + 1]?.kind === "close" ? items[i + 1].text : null];
      const before = open ? out.slice(0, -open.length) : out;
      const lines = x.text.split("\n").map((l) => (close === null ? l : `${open}${l}${close}`));
      if (close !== null) items[i + 1].text = "";
      out = `${before.trimEnd()}${before.trim() ? "\n" : ""}${lines.join("\n")}`;
      last = x;
      return;
    }
    if (!x.text) return;
    if (last?.kind === "lines") { out += "\n"; gap = false; }
    let { text } = x;
    const next = items.slice(i + 1).find((y) => y.kind !== "space");
    if (x.kind === "fraction" && (operand(last) || last?.kind === "close" || (next && (operand(next) || next.kind === "open" || next.text === "/")))) text = `(${text})`;
    if (x.kind === "sign") {
      if (last?.kind === "lines") out += `${text} `;
      const one = /^[-+±∓¬]$/.test(text) && (!last || /^[·:/]$/.test(last.text) || ["sign", "open", "comma", "name", "word"].includes(last.kind));
      if (last?.kind !== "lines") out = one ? out + (gap && last?.kind !== "open" ? " " : "") + text : `${out.trimEnd()} ${text} `;
      last = one ? { text, kind: "open" } : x;
      gap = false;
      return;
    }
    const space =
      x.kind !== "comma" && x.kind !== "close" && last && last.kind !== "open" && last.kind !== "tight" &&
      (gap ? !(last.kind === "name" && x.kind === "open") : spaced(last) ? x.kind !== "tight" && !(last.kind === "name" && x.kind === "open") : spaced(x) && !/^\d+$/.test(last.text) && last.kind !== "sign");
    out += `${space && !/\s$/.test(out) ? " " : ""}${text}${x.kind === "comma" ? " " : ""}`;
    last = x;
    gap = false;
  });
  return out.trim();
}

export function toPlain(latex: string): string {
  return row([readMarkup(latexToMathML(latex).replace(/\n\s*/g, ""))]);
}

/** An equation keeps its direction inside a Hebrew message, and in a line of its own. */
const equation = (latex: string) => toPlain(latex).split("\n").map((line) => `\u200e${ltr(line)}`).join("\n");

/** WhatsApp wants the stars in every line. */
const bold = (text: string) => text.replace(/^([^\S\n]*)(.*?)([^\S\n]*)$/gm, (_, a, b, c) => (/[\p{L}\d]/u.test(b) ? `${a}*${b}*${c}` : a + b + c));
const words = (inlines: readonly Inline[]) =>
  inlines.map((x) => {
    if (x.t === "text") return x.bold || x.tint !== undefined ? bold(x.v) : x.v;
    const text = toPlain(x.latex);
    return text.includes("\n") ? `\n${equation(x.latex)}\n` : ltr(text);
  }).join("");

/** The whole message. Bold text, titles and marked words are written between stars, which WhatsApp shows as bold. */
export function plainText(texts: readonly WordText[]): string {
  return texts
    .map((t) =>
      (t.page ? parsePage(t.source) : parseParagraph(t.source))
        .map((b) => {
          if (b.t === "display") return equation(b.latex);
          if (b.t === "heading") return bold(words(b.inlines.map((x) => (x.t === "text" ? { ...x, bold: false, tint: undefined } : x))));
          if (b.t === "list") return b.items.map((x, i) => `${!b.ordered ? "•" : isPlainList(b) ? `${i + 1}.` : labelOf(b.marks![i])} ${words(x)}`).join("\n");
          return words(b.inlines);
        })
        .join("\n"))
    .join("\n")
    .trim();
}
