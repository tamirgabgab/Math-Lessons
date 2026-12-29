import { TINTS } from "../para/parse";
import { readMark, written } from "../para/sections";
import { DOWN, UP } from "../word/plain";
import { clean } from "../word/readText";
import type { Files } from "./unzip";
import { markOf, Pieces, readText, small, type Opened } from "./pieces";

/** A LaTeX file, or a whole project of Overleaf → pages for the board. Pure. It reads what is written, not how it looks. */

// ---------- places in the source ----------

const skip = (s: string, i: number) => {
  while (/\s/.test(s[i] ?? "")) i++;
  return i;
};
/** Where the bracket that opens at `i` is closed, or -1. */
function closing(s: string, i: number): number {
  const [open, close] = s[i] === "[" ? ["[", "]"] : ["{", "}"];
  for (let depth = 0, k = i; k < s.length; k++) {
    if (s[k] === "\\") k++;
    // a ] inside braces doesn't close a [
    else if (open === "[" && s[k] === "{") {
      const end = closing(s, k);
      if (end < 0) return -1;
      k = end;
    } else if (s[k] === open) depth++;
    else if (s[k] === close && --depth === 0) return k;
  }
  return -1;
}
/** What a command gets at `i`: a group, a command or one sign. `to` is after it. */
function argAt(s: string, i: number): { v: string; to: number } {
  const from = skip(s, i);
  if (s[from] === "{") {
    const end = closing(s, from);
    if (end >= 0) return { v: s.slice(from + 1, end), to: end + 1 };
    // a bracket that is never closed takes only its paragraph
    const stop = /\n[ \t]*\n/.exec(s.slice(from));
    const to = stop ? from + stop.index : s.length;
    return { v: s.slice(from + 1, to), to };
  }
  const v = /^\\(?:[a-zA-Z]+|[\s\S])|^[\s\S]?/.exec(s.slice(from, from + 60))![0];
  return { v, to: from + v.length };
}
/** What is in [ ] at `i`, if it's there. */
function optionAt(s: string, i: number): { v?: string; to: number } {
  const from = skip(s, i);
  const end = s[from] === "[" ? closing(s, from) : -1;
  return end < 0 ? { to: i } : { v: s.slice(from + 1, end), to: end + 1 };
}
function argsAt(s: string, i: number, n: number): { all: string[]; to: number } {
  const all: string[] = [];
  let to = i;
  while (all.length < n) {
    const { v, to: next } = argAt(s, to);
    all.push(v);
    to = next;
  }
  return { all, to };
}
/** Divides at a sign that isn't inside a group or an environment. */
function split(s: string, sign: "&" | "\\\\"): string[] {
  const out: string[] = [];
  let [from, depth] = [0, 0];
  for (let i = 0; i < s.length; i++) {
    if (depth === 0 && s.startsWith(sign, i)) {
      out.push(s.slice(from, i));
      i += sign.length;
      // \\* and \\[2mm]
      if (sign === "\\\\") {
        if (s[i] === "*") i++;
        if (s[i] === "[") i = Math.max(i, closing(s, i) + 1);
      }
      from = i--;
    } else if (s[i] === "\\") {
      if (s.startsWith("\\begin{", i)) depth++;
      else if (s.startsWith("\\end{", i)) depth--;
      i++;
    } else if (s[i] === "{") depth++;
    else if (s[i] === "}") depth--;
  }
  return [...out, s.slice(from)];
}

// ---------- commands of the writer ----------

interface Macro { args: number; first?: string; body: string }
/** The board draws these by itself, and our own files define them only for LaTeX. */
const OWN = new Set(["lt", "gt", "Bbb", "oiint", "degree", "celsius", "ohm", "micro"]);

/** Takes the definitions out of a file. */
function readMacros(source: string): { text: string; macros: Map<string, Macro>; theorems: Map<string, string> } {
  const macros = new Map<string, Macro>();
  const theorems = new Map<string, string>();
  const at = /\\(newcommand|renewcommand|providecommand|DeclareRobustCommand|DeclareMathOperator|def|newtheorem|newenvironment|renewenvironment)(?![a-zA-Z])(\*?)/g;
  let [text, from] = ["", 0];
  for (let m = at.exec(source); m; m = at.exec(source)) {
    let to = at.lastIndex;
    if (m[1] === "newtheorem") {
      const name = argAt(source, to);
      const title = argAt(source, optionAt(source, name.to).to);
      theorems.set(name.v, title.v);
      to = optionAt(source, title.to).to;
    } else if (m[1] === "def") {
      const head = /^\s*\\([a-zA-Z]+|.)((?:#\d)*)\s*(?=\{)/.exec(source.slice(to, to + 200));
      if (!head) continue;
      const body = argAt(source, to + head[0].length);
      macros.set(head[1], { args: head[2].length / 2, body: body.v });
      to = body.to;
    } else {
      const name = argAt(source, to);
      const count = optionAt(source, name.to);
      const first = optionAt(source, count.to);
      const body = argAt(source, first.to);
      to = m[1].endsWith("environment") ? argAt(source, body.to).to : body.to;
      const key = name.v.trim().replace(/^\\/, "");
      if (m[1] === "DeclareMathOperator") macros.set(key, { args: 0, body: `\\operatorname${m[2]}{${body.v}}` });
      else if (!m[1].endsWith("environment") && !(m[1] === "providecommand" && OWN.has(key))) macros.set(key, { args: Number(count.v ?? 0), first: first.v, body: body.v });
    }
    text += source.slice(from, m.index);
    at.lastIndex = from = to;
  }
  // one that calls itself never ends
  for (const [name, { body }] of macros) if (new RegExp(`\\\\${name.replace(/[^a-zA-Z]/g, "\\$&")}(?![a-zA-Z])`).test(body)) macros.delete(name);
  return { text: text + source.slice(from), macros, theorems };
}

function expand(source: string, macros: ReadonlyMap<string, Macro>): string {
  let budget = 50_000;
  const run = (s: string, depth: number): string => {
    const out: string[] = [];
    let from = 0;
    /** Is it the power or the index of what is before it? Only the end is looked at, because a file may be long. */
    let raised = false;
    const push = (text: string) => { if (text.trim()) raised = /[\^_]$/.test(text.trimEnd()); out.push(text); };
    const at = /\\([a-zA-Z]+|[\s\S])/g;
    for (let m = at.exec(s); m; m = at.exec(s)) {
      const macro = macros.get(m[1]);
      if (!macro) continue;
      if (depth > 30 || --budget < 0) throw new Error("הפקודות שהוגדרו בקובץ קוראות זו לזו בלי סוף");
      const first = macro.first === undefined ? undefined : optionAt(s, at.lastIndex);
      const rest = argsAt(s, first?.to ?? at.lastIndex, macro.args - (first ? 1 : 0));
      const args = first ? [first.v ?? macro.first!, ...rest.all] : rest.all;
      const body = run(macro.body.replace(/#(\d)/g, (_, n: string) => args[Number(n) - 1] ?? ""), depth + 1);
      push(s.slice(from, m.index));
      at.lastIndex = from = macro.args ? rest.to : at.lastIndex;
      push((raised ? `{${body}}` : body) + (/\\[a-zA-Z]+$/.test(body) && /[a-zA-Z]/.test(s[from] ?? "") ? " " : ""));
    }
    return out.join("") + s.slice(from);
  };
  return run(source, 0);
}

// ---------- the text ----------

const HEADINGS = ["part", "chapter", "section", "subsection", "subsubsection", "paragraph", "subparagraph"];
/** How many { } a command has that aren't text. The ones after them are. */
const DROPPED: Record<string, number> = Object.fromEntries(
  ("vspace 1 hspace 1 setlength 2 addtolength 2 pagestyle 1 thispagestyle 1 pagenumbering 1 bibliographystyle 1 setcounter 2 addtocounter 2 color 1 pagecolor 1 selectlanguage 1 usepackage 1 documentclass 1 hypersetup 1 "
    + "fontsize 2 addcontentsline 3 phantom 1 vphantom 1 hphantom 1 index 1 rule 2 textcolor 1 foreignlanguage 1 href 1 colorbox 1 fcolorbox 2 resizebox 2 scalebox 1 parbox 1 raisebox 1 rotatebox 1 setstretch 1 linespread 1 "
    + "captionsetup 1 graphicspath 1 thanks 1 title 1 author 1 date 1 markright 1 markboth 2 theoremstyle 1 geometry 1 definecolor 3 babelfont 2 setmainfont 1 newcounter 1 usetikzlibrary 1 pgfplotsset 1 tikzset 1 label 1 hypertarget 1 noalign 1")
    .match(/\w+ \d/g)!.map((x) => [x.slice(0, -2), Number(x.slice(-1))]),
);
const SYMBOLS: Record<string, string> = {
  ldots: "…", dots: "…", textellipsis: "…", textbackslash: "\\", textasciitilde: "~", textasciicircum: "^", textbullet: "•", textdegree: "°", textendash: "–", textemdash: "—", S: "§", copyright: "©", euro: "€", sheqel: "₪", newsheqel: "₪",
  LaTeX: "LaTeX", TeX: "TeX", quad: " ", qquad: " ", enspace: " ", space: " ", textquotedblleft: "\"", textquotedblright: "\"", textquoteleft: "'", textquoteright: "'", " ": " ", "\n": " ", ",": " ", ";": " ", ":": " ", "!": "", "-": "", "/": "", "@": "",
};
const ACCENTS: Record<string, string> = { "'": "\u0301", "`": "\u0300", "^": "\u0302", '"': "\u0308", "~": "\u0303", "=": "\u0304", ".": "\u0307", c: "\u0327", v: "\u030c", u: "\u0306", H: "\u030b" };

const MATH = /^(?:equation|displaymath|math|dmath|align|alignat|flalign|gather|multline|eqnarray)\*?$/;
const LISTS: Record<string, boolean> = { itemize: false, description: false, enumerate: true, questions: true, parts: true, subparts: true, choices: true, oneparchoices: true };
const DRAWN: Record<string, string> = { tikzpicture: "ציורי TikZ", circuitikz: "ציורי TikZ", forest: "ציורי TikZ", tikzcd: "ציורי TikZ", pspicture: "ציורי PSTricks", picture: "ציורי LaTeX", asy: "ציורי Asymptote", thebibliography: "רשימת מקורות" };
/** The { } after \begin{…} that aren't text. */
const ENVIRONMENTS: Record<string, number> = { minipage: 1, otherlanguage: 1, "otherlanguage*": 1, multicols: 1, "multicols*": 1, adjustwidth: 2, spacing: 1, wrapfigure: 2, subfigure: 1, subtable: 1, column: 1, tcolorbox: 0, adjustbox: 1 };
const THEOREMS: Record<string, string> = { theorem: "משפט", lemma: "למה", proposition: "טענה", corollary: "מסקנה", definition: "הגדרה", example: "דוגמה", exercise: "תרגיל", problem: "שאלה", question: "שאלה", solution: "פתרון", proof: "הוכחה", remark: "הערה", note: "הערה", claim: "טענה" };
/** A comment, and what may have a % that doesn't start one. A comment takes the end of its line too, but not an empty line after it. */
const LITERAL = /\\begin\{(comment|verbatim|lstlisting|minted|Verbatim|alltt)(\*?)\}[\s\S]*?\\end\{\1\2\}|\\(?:verb|lstinline)\*?([^a-zA-Z\s*[{]).*?\3|\\(?:url|href)\s*\{[^{}\n]*\}|\\[\s\S]|%.*(?:\n[ \t]*(?=\S)|$)/gm;
/** A place that the number of an equation goes to, when it's known. */
const REF = "\u0003";
const LABEL = /\\label\{([^{}]*)\}/g;
const refs = new RegExp(`(\\(?)${REF}([^${REF}]*)${REF}(\\)?)`, "g");

const NO_NUMBER = "הפניות למקומות שאין להם מספר";

class Reader {
  readonly out = new Pieces();
  private bold = false;
  /** The lists around this place. `n` is null for bullets. */
  private lists: { n: number | null; kind: "letter" | "number" }[] = [];
  private equations = 0;
  private numbers = new Map<string, number>();
  private folders = [""];
  private theorems = new Map(Object.entries(THEOREMS));
  private files: Files;
  private main: string;

  constructor(files: Files, main: string) {
    this.files = files;
    this.main = main;
    this.folders.push(main.replace(/[^/]*$/, ""));
  }

  async read(name: string): Promise<Opened> {
    const { text, macros, theorems } = readMacros(await this.source(this.main));
    for (const [key, title] of theorems) this.theorems.set(key, title);
    const title = /\\title\s*(?=[[{])/.exec(text);
    for (const m of text.matchAll(/\\graphicspath\s*\{((?:\s*\{[^{}]*\})+)/g)) for (const f of m[1].matchAll(/\{\.?\/?([^{}]*)\}/g)) this.folders.push(this.folders[1] + f[1]);
    const from = text.indexOf("\\begin{document}");
    const to = text.lastIndexOf("\\end{document}");
    const written = title ? this.textOf(expand(argAt(text, optionAt(text, title.index + title[0].length).to).v, macros)).replace(/\n/g, " ") : "";
    this.walk(expand(from < 0 ? text : text.slice(from + 16, to > from ? to : undefined), macros));
    this.out.end();
    return this.out.finish(written.replace(/[$\\{}*]/g, "") || name, (source) => source.replace(refs, (_, open: string, label: string, close: string) => {
      const n = this.numbers.get(label.replace(/\\/g, "")); // in a table the _ of a label has a \ before it
      if (n !== undefined) return open + n + close;
      this.out.leave(NO_NUMBER);
      return "";
    }));
  }

  private find(path: string, ends: readonly string[]): string | undefined {
    const clean = path.trim().replace(/^"|"$/g, "").replace(/^\.\//, "");
    for (const folder of this.folders) for (const end of ends) if (this.files.has(folder + clean + end)) return folder + clean + end;
  }

  /** The text of a file without its comments, with the files that it takes in. */
  private async source(path: string, depth = 0): Promise<string> {
    const text = readText(await this.files.get(path)!())
      .replace(/\r\n?/g, "\n")
      .replace(LITERAL, (all) => (/^%|^\\begin\{comment/.test(all) ? "" : all));
    const taken = /\\(?:(?:sub)?import\*?\s*\{([^{}]*)\}|(?:input|include|subfile)(?![a-zA-Z]))\s*(?:\{([^{}]*)\}|([^\s{}\\]+))/g;
    let [out, from] = ["", 0];
    for (const m of text.matchAll(taken)) {
      const file = this.find((m[1] ?? "") + (m[2] ?? m[3]), ["", ".tex"]);
      // pictures and files beside it are named from there
      if (file && m[1]) this.folders.push(file.replace(/[^/]*$/, ""));
      out += text.slice(from, m.index);
      from = m.index + m[0].length;
      if (!file || depth > 8) this.out.leave("קבצים שלא נמצאו");
      else out += ` ${(await this.source(file, depth + 1)).replace(/^[\s\S]*\\begin\{document\}|\\end\{document\}[\s\S]*$/g, "")} `;
    }
    return out + text.slice(from);
  }

  // ---------- paragraphs ----------

  /** What a part of the source says, as one piece of text. */
  private textOf(s: string): string {
    const { bold } = this;
    this.bold = false;
    const source = this.out.capture(() => this.walk(s));
    this.bold = bold;
    return source;
  }

  private walk(s: string) {
    const groups: boolean[] = [];
    const text = (v: string) => this.out.line.text(v, this.bold);
    for (let i = 0; i < s.length; ) {
      const c = s[i];
      if (c === "\\") i = this.command(s, i);
      else if (c === "$") i = this.dollar(s, i);
      else if (c === "{") {
        groups.push(this.bold);
        i++;
      } else if (c === "}") {
        this.bold = groups.pop() ?? this.bold;
        i++;
      } else if (c === "\n" && /^\n[ \t]*\n/.test(s.slice(i, i + 200))) {
        this.out.end();
        i = skip(s, i);
      } else {
        const run = /^[^\\${}\n]+|^\n/.exec(s.slice(i))![0];
        text(run.replace(/~/g, " ").replace(/---/g, "—").replace(/--/g, "–").replace(/``|''/g, '"').replace(/&/g, " "));
        i += run.length;
      }
    }
  }

  private dollar(s: string, i: number): number {
    const two = s[i + 1] === "$";
    const from = i + (two ? 2 : 1);
    let depth = 0;
    for (let k = from; k < s.length; k++) {
      if (s[k] === "\\") k++;
      else if (s[k] === "{") depth++;
      else if (s[k] === "}") depth--;
      else if (depth <= 0 && s[k] === "$") {
        if (two) this.display(s.slice(from, k), "");
        else this.out.line.math(this.mathOf(s.slice(from, k)));
        return k + (two ? 2 : 1);
      }
    }
    this.out.line.text("$");
    return i + 1;
  }

  private command(s: string, i: number): number {
    const name = /^\\([a-zA-Z]+\*?|[\s\S]?)/.exec(s.slice(i, i + 60))![1];
    const plain = name.replace(/\*$/, "");
    const at = i + 1 + name.length;
    if (name === "[" || name === "(") {
      const end = s.indexOf(name === "[" ? "\\]" : "\\)", at);
      const inside = s.slice(at, end < 0 ? undefined : end);
      if (name === "[") this.display(inside, "");
      else this.out.line.math(this.mathOf(inside));
      return end < 0 ? s.length : end + 2;
    }
    if (name === "begin") return this.environment(s, at);
    if (HEADINGS.includes(plain) && !(plain === "part" && this.lists.length) || plain === "frametitle") {
      const title = argAt(s, optionAt(s, at).to);
      this.out.end();
      this.out.heading(this.textOf(title.v), plain === "frametitle" ? 3 : HEADINGS.indexOf(plain));
      return title.to;
    }
    if (/^(item|question|part|subpart|choice|CorrectChoice)$/.test(plain) && this.lists.length) return this.item(s, at, plain);
    if (plain === "\\" || plain === "newline" || plain === "linebreak") {
      this.out.line.break();
      return optionAt(s, s[at] === "*" ? at + 1 : at).to;
    }
    if (plain === "par" || plain === "newpage" || plain === "clearpage" || plain === "maketitle") {
      this.out.end();
      return at;
    }
    if (plain === "textbf") {
      const inside = argAt(s, at);
      const { bold } = this;
      this.bold = true;
      this.walk(inside.v);
      this.bold = bold;
      return inside.to;
    }
    if (plain === "highLight") {
      // the marker of our own export (word/latex.ts), where text and formulas are one after the other
      const which = optionAt(s, at);
      const again = s.slice(i, which.to);
      const mark = TINTS["ABC".indexOf(/^marker([ABC])$/.exec(which.v ?? "")?.[1] ?? "A")];
      let to = i;
      this.out.line.written(mark);
      while (s.startsWith(again, to)) {
        const inside = argAt(s, to + again.length);
        this.walk(inside.v);
        to = inside.to;
      }
      this.out.line.written(mark);
      return to;
    }
    if (plain === "bfseries" || plain === "bf") this.bold = true;
    else if (plain === "mdseries" || plain === "normalfont") this.bold = false;
    else if (plain === "includegraphics" || plain === "includesvg") return this.picture(s, at);
    else if (plain === "caption") {
      const inside = argAt(s, optionAt(s, at).to);
      this.out.end();
      this.out.text(this.textOf(inside.v));
      return inside.to;
    } else if (plain === "footnote") {
      const inside = argAt(s, optionAt(s, at).to);
      const words = this.textOf(inside.v);
      if (words) this.out.line.written(` (${words})`);
      return inside.to;
    } else if (/^(ref|eqref|autoref|[cCv]ref|labelcref)$/.test(plain)) {
      const label = argAt(s, at);
      const place = (l: string) => REF + l.trim() + REF;
      this.out.line.text(plain === "ref" ? place(label.v) : label.v.split(",").map((l) => `(${place(l)})`).join(", "));
      return label.to;
    } else if (plain === "pageref" || plain === "nameref") {
      this.out.leave(NO_NUMBER);
      return argAt(s, at).to;
    } else if (plain === "textsuperscript" || plain === "textsubscript") {
      const inside = argAt(s, at);
      this.out.line.written(plain === "textsuperscript" ? small(this.textOf(inside.v), UP, "^") : small(this.textOf(inside.v), DOWN, "_"), this.bold);
      return inside.to;
    } else if (/^cite/.test(plain) || plain === "bibliography" || plain === "printbibliography") {
      this.out.leave("הפניות למקורות");
      return plain === "printbibliography" ? at : argAt(s, optionAt(s, optionAt(s, at).to).to).to;
    } else if (plain === "ensuremath") {
      const inside = argAt(s, at);
      this.out.line.math(this.mathOf(inside.v));
      return inside.to;
    } else if (plain === "verb" || plain === "lstinline") {
      const end = s.indexOf(s[at], at + 1);
      if (end > 0) this.out.line.text(s.slice(at + 1, end));
      return end > 0 ? end + 1 : at;
    } else if (plain === "url") {
      const link = argAt(s, at);
      this.out.line.text(link.v);
      return link.to;
    } else if (/^[%&#_{}$]$/.test(plain)) this.out.line.text(plain, this.bold);
    else if (plain in ACCENTS && (plain.length > 1 || !/[a-zA-Z]/.test(plain) || s[at] === "{")) {
      const letter = argAt(s, at);
      this.out.line.text((letter.v.replace(/^\\([ij])$/, "$1") + ACCENTS[plain]).normalize("NFC"), this.bold);
      return letter.to;
    } else if (plain in SYMBOLS) this.out.line.text(SYMBOLS[plain], this.bold);
    else if (plain in DROPPED) return argsAt(s, optionAt(s, at).to, DROPPED[plain]).to;
    else if (plain in { hrule: 1, tableofcontents: 1, hfill: 1, noindent: 1, centering: 1 }) return at;
    // anything else only changes how it looks: what is in its { } is read as usual
    else if (s[skip(s, at)] === "[" && /^[a-zA-Z]/.test(plain)) return optionAt(s, at).to;
    // the spaces after the name of a command aren't text
    return /^[a-zA-Z]/.test(name) ? at + /^[ \t]*/.exec(s.slice(at, at + 200))![0].length : at;
  }
  private item(s: string, at: number, kind: string): number {
    this.out.end();
    const list = this.lists[this.lists.length - 1];
    const option = optionAt(s, at);
    const words = option.v === undefined ? "" : this.textOf(option.v);
    // in the class of exams it's how many points the question has
    const points = kind !== "item";
    const deep = this.lists.length > 1;
    const own = !points && readMark(`${deep ? "\t" : ""}${words} `)?.mark;
    if (own) this.out.begin(written(own));
    else {
      const counted = points || option.v === undefined;
      if (list.n !== null && counted) list.n++;
      this.out.begin(markOf(counted ? list.n : null, list.kind, deep));
      if (words) this.out.line.written(points ? `(${words} נק׳) ` : `${words.replace(/\*\*/g, "")} `);
    }
    return option.to;
  }

  // ---------- environments ----------

  private environment(s: string, at: number): number {
    const { v: name, to: start } = argAt(s, at);
    const edge = new RegExp(`\\\\(begin|end)\\s*\\{${name.replace(/[^a-zA-Z]/g, "\\$&")}\\}`, "g");
    edge.lastIndex = start;
    let [depth, end, after] = [1, s.length, s.length];
    for (let m = edge.exec(s); m; m = edge.exec(s)) {
      depth += m[1] === "begin" ? 1 : -1;
      if (depth) continue;
      [end, after] = [m.index, edge.lastIndex];
      break;
    }
    const body = s.slice(start, end);
    const plain = name.replace(/\*$/, "");
    if (MATH.test(name)) {
      if (name === "math") this.out.line.math(this.mathOf(body));
      else this.display(plain === "alignat" ? body.slice(argAt(body, 0).to) : body, name);
      return after;
    }
    this.out.end();
    if (DRAWN[plain]) this.out.leave(DRAWN[plain]);
    else if (plain in LISTS) this.list(body, LISTS[plain]);
    else if (/^(tabular|tabularx|tabulary|longtable|array|tblr)$/.test(plain)) this.table(plain === "tabularx" || plain === "tabulary" || name === "tabular*" ? body.slice(argAt(body, 0).to) : body);
    else if (/^(verbatim|lstlisting|minted|Verbatim|alltt)$/.test(plain)) {
      const inside = body.slice(plain === "minted" ? argAt(body, optionAt(body, 0).to).to : optionAt(body, 0).to);
      for (const line of inside.replace(/^\n|\s+$/g, "").split("\n")) {
        this.out.line.text(line);
        this.out.line.break();
      }
    } else if (this.theorems.has(plain)) {
      const more = optionAt(body, 0);
      const title = this.textOf(this.theorems.get(plain)!);
      const extra = more.v ? this.textOf(more.v) : "";
      this.out.line.written(`${title}${extra ? ` (${extra})` : ""}. `, true);
      this.walk(body.slice(more.to));
    } else {
      let from = argsAt(body, optionAt(body, 0).to, ENVIRONMENTS[name] ?? 0).to;
      if (plain === "frame" && body[skip(body, from)] === "{") {
        const title = argAt(body, from);
        this.out.heading(this.textOf(title.v), 3);
        from = title.to;
      }
      const { bold } = this;
      this.walk(body.slice(from));
      this.bold = bold;
    }
    this.out.end();
    return after;
  }

  private list(body: string, ordered: boolean) {
    const options = optionAt(body, 0);
    const kind = /hebrew|alph/i.test(options.v ?? "") ? "letter" : "number";
    this.lists.push({ n: ordered ? Number(/start\s*=\s*(\d+)/.exec(options.v ?? "")?.[1] ?? 1) - 1 : null, kind });
    this.walk(body.slice(options.to));
    this.out.end();
    this.lists.pop();
    this.out.begin("");
  }

  private table(body: string) {
    const columns = argAt(body, optionAt(body, 0).to);
    const rows = split(body.slice(columns.to).replace(/\\(?:hline|toprule|midrule|bottomrule|endhead|endfirsthead|endfoot|endlastfoot)(?![a-zA-Z])|\\c(?:line|midrule)(?:\([^)]*\))?\s*\{[^{}]*\}/g, ""), "\\\\");
    const cells = rows.map((row) => split(row, "&").flatMap((cell) => {
      const many = /^\s*\\multicolumn\s*(?=\{)/.exec(cell);
      if (!many) return [this.textOf(cell)];
      const { all } = argsAt(cell, many[0].length, 3);
      return [this.textOf(all[2]), ...Array<string>(Math.max(0, (Number(all[0]) || 1) - 1)).fill("")];
    }));
    // in a Hebrew file the first column is the one on the right
    const hebrew = cells.some((r) => r.some((x) => /[א-ת]/.test(x)));
    const most = Math.max(...cells.map((r) => r.length));
    this.out.table(hebrew ? cells.map((r) => [...r, ...Array<string>(most - r.length).fill("")].reverse()) : cells);
  }

  private picture(s: string, at: number): number {
    const options = optionAt(s, s[at] === "*" ? at + 1 : at);
    const path = argAt(s, options.to);
    const file = this.find(path.v, ["", ".pdf", ".png", ".jpg", ".jpeg", ".svg", ".gif", ".PNG", ".JPG"]);
    if (!file) this.out.leave("תמונות שלא נמצאו בקובץ");
    else {
      this.out.end();
      const [, n, unit] = /width\s*=\s*([\d.]*)\s*(\\(?:text|line|column|paper)width|cm|mm|in|pt)/.exec(options.v ?? "") ?? [];
      const pixels = ({ cm: 37.8, mm: 3.78, in: 96, pt: 1.33 } as Record<string, number>)[unit];
      this.out.picture(file, !unit ? {} : pixels ? { width: Number(n) * pixels } : { share: Math.min(1, Number(n || 1)) });
    }
    return path.to;
  }

  // ---------- equations ----------

  private mathOf = (s: string): string =>
    clean(s.replace(/\\(?:ensuremath|babelsublr)\s*(?=\{)/g, "").replace(/\\bm(?![a-zA-Z])/g, "\\boldsymbol").replace(/\\mathbbm(?![a-zA-Z])/g, "\\mathbb").replace(/\\(?:hspace|vspace)\*?\s*\{[^{}]*\}/g, "\\ "));

  /** A line of its own for every row, as they are written on the board. */
  private display(source: string, name: string) {
    this.out.end();
    const numbered = name !== "" && !name.endsWith("*") && name !== "displaymath";
    const inner = /^\s*\\begin\{(aligned|split|gathered|align\*?|gather\*?)\}([\s\S]*)\\end\{\1\}\s*(?:[.,]\s*)?((?:\\label\{[^{}]*\}|\\tag\*?\{[^{}]*\})?)\s*$/.exec(source.replace(/^(\s*)(\\label\{[^{}]*\})([\s\S]*)$/, "$1$3$2"));
    const one = !inner && /^(?:|equation\*?|displaymath|dmath\*?|multline\*?)$/.test(name);
    const written = inner && !/\\(?:begin|end)\{(?:aligned|split|gathered)\}/.test(inner[2]) ? inner[2] : source;
    const each = numbered && !one && !inner;
    const rows = one ? [source] : split(written, "\\\\").filter((r) => r.trim());
    // a &=& b has three cells and one relation sign
    if (name.startsWith("eqnarray")) rows.forEach((r, i) => { const [a, ...more] = split(r, "&"); if (more.length > 1) rows[i] = `${a}&${more.join("")}`; });
    const whole = !one && rows.some((r) => split(r, "&").length > 2 || r.split(/\\left(?![a-zA-Z])/).length !== r.split(/\\right(?![a-zA-Z])/).length);
    if (numbered && !each) this.equations++;
    const numberOf = (text: string, count: boolean): number | undefined => {
      if (count && !/\\(?:nonumber|notag)(?![a-zA-Z])/.test(text)) this.equations++;
      const tag = Number(/\\tag\*?\{\(?(\d+)\)?\}/.exec(text)?.[1]);
      const label = [...text.matchAll(LABEL)][0]?.[1];
      const n = tag || (label && numbered ? this.equations : undefined);
      if (label && n) this.numbers.set(label, n);
      return n;
    };
    const rowAt = (i: number) => (i === rows.length - 1 && inner ? rows[i] + inner[3] : rows[i]);
    const more = (n: number | undefined) => (n ? { number: n } : {});
    if (one || whole) {
      const latex = one ? (name.startsWith("multline") ? `\\begin{multline}${source}\\end{multline}` : source) : `\\begin{align}${rows.join("\\\\")}\\end{align}`;
      // it's one equation on the board, so all that mentions one of its rows goes to the same number
      const [n] = rows.map((_, i) => numberOf(rowAt(i), each)).filter(Boolean);
      if (n) for (const [, label] of source.matchAll(LABEL)) this.numbers.set(label, n);
      return this.out.math(this.mathOf(latex), more(n));
    }
    rows.forEach((row, i) => {
      const words = /^\s*\\(?:short)?intertext\s*(?=\{)/.exec(row);
      if (words) {
        const inside = argAt(row, words[0].length);
        this.out.text(this.textOf(inside.v));
        row = row.slice(inside.to);
        if (!row.trim()) return;
      }
      const n = numberOf(rowAt(i), each);
      this.out.math(this.mathOf(split(row, "&").reduce((a, x) => a + (/[a-zA-Z]$/.test(a) && /^[a-zA-Z]/.test(x) ? " " : "") + x)), { ...more(n), ...(i && !words ? { even: true as const } : {}) });
    });
  }
}

/** The file that the others hang on: it opens the document. */
export async function mainTex(files: Files): Promise<string | null> {
  const all = [...files.keys()].filter((f) => /\.tex$/i.test(f) && !f.startsWith("__MACOSX/"));
  const depth = (f: string) => f.split("/").length;
  all.sort((a, b) => Number(/(^|\/)main\.tex$/.test(b)) - Number(/(^|\/)main\.tex$/.test(a)) || depth(a) - depth(b));
  for (const f of all) if (/\\begin\s*\{document\}/.test(readText(await files.get(f)!()))) return f;
  return all[0] ?? null;
}

export const readTex = (files: Files, main: string, name: string): Promise<Opened> => new Reader(files, main).read(name);
