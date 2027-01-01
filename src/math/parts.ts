/**
 * LaTeX as a tree of parts: what stands next to what, and what is inside what. Colouring a part, aligning lines by
 * their relation sign and clicking on a part of an equation all work on it. Pure, without MathJax.
 */

export type PartKind =
  | "letter" | "number"
  /** sin, log, lim */
  | "name"
  /** Σ, ∫: a sign that takes its limits with it */
  | "big"
  /** + − · × */
  | "sign" | "relation" | "comma" | "space"
  /** Brackets around something */
  | "bracket"
  /** A base with an index or a power */
  | "script"
  | "other";

/** Written as pieces[0] kids[0] pieces[1] kids[1] … */
export interface Part {
  kind: PartKind;
  pieces: string[];
  kids: Row[];
  color?: string;
}
export type Row = Part[];

/** Parts that stand next to each other. `path` goes down from the whole equation: part, kid, part, kid… */
export interface Range { path: number[]; from: number; to: number }

const RELATIONS = new Set(["=", "<", ">", ...["le", "leq", "ge", "geq", "ne", "neq", "approx", "equiv", "sim", "simeq", "cong", "propto", "lt", "gt", "leqslant", "geqslant", "in", "notin", "subset", "subseteq", "supset", "to", "mapsto", "coloneqq", "ll", "gg", "parallel", "perp"].map((x) => `\\${x}`)]);
const ARROWS = new Set(["Rightarrow", "Longrightarrow", "implies", "iff", "Leftrightarrow", "Longleftrightarrow", "Leftarrow", "therefore", "because", "rightarrow", "longrightarrow", "leftrightarrow"].map((x) => `\\${x}`));
const SIGNS = new Set(["+", "-", "−", "\\pm", "\\mp"]);
const NAMES = new Set("sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth ln log lg exp lim max min sup inf limsup liminf det dim ker deg gcd arg Pr".split(" ").map((x) => `\\${x}`));
const BIG = new Set("sum prod int iint iiint oint oiint bigcup bigcap coprod bigoplus".split(" ").map((x) => `\\${x}`));
const SPACES = new Set(["\\,", "\\;", "\\:", "\\!", "\\ ", "~", "\\quad", "\\qquad", "\\displaystyle", "\\textstyle", "\\limits", "\\nolimits", "\\hline", "\\nonumber"]);
/** How many arguments a command takes, and is one of them only text. */
const ONE = new Set("sqrt overline underline bar hat widehat tilde widetilde vec overrightarrow dot ddot underbrace overbrace cancel bcancel xcancel boxed mathring xrightarrow xleftarrow".split(" "));
const TWO = new Set("frac dfrac tfrac cfrac binom dbinom tbinom overset underset stackrel".split(" "));
const RAW = new Set("text mathrm mathbb mathbf mathcal mathfrak mathit mathsf boldsymbol operatorname textbf textit hspace phantom tag substack pmod mathop".split(" "));
const ACCENT = new Set("bar hat vec tilde dot ddot overline mathring widehat overrightarrow".split(" "));

class Reader {
  at = 0;
  constructor(private s: string) {}

  /** Until one of the stops, at this level. The stop itself isn't read. */
  row(stops: readonly string[] = []): Row {
    const out: Row = [];
    const open: { mark: string; at: number }[] = [];
    for (;;) {
      this.blank();
      if (this.at >= this.s.length) {
        if (stops.length) throw new Error("missing end");
        return out;
      }
      if (stops.some((x) => this.sees(x))) return out;
      const c = this.s[this.at];
      if (c === "}") throw new Error("extra }");
      if (c === "^" || c === "_" || c === "'") {
        this.script(out);
        continue;
      }
      const parts = this.next();
      const mark = parts.length === 1 && !parts[0].kids.length ? parts[0].pieces[0] : "";
      const closes: string | undefined = { ")": "([", "]": "([", "\\}": "\\{", "\\rbrace": "\\lbrace" }[mark];
      let from = closes ? open.length - 1 : -1;
      while (from >= 0 && !closes!.includes(open[from].mark)) from--;
      if (from >= 0) {
        const { mark: first, at } = open[from];
        open.length = from;
        const inside = out.splice(at).slice(1);
        out.push({ kind: "bracket", pieces: [first, mark], kids: [inside] });
        continue;
      }
      if (["(", "[", "\\{", "\\lbrace"].includes(mark)) open.push({ mark, at: out.length });
      out.push(...parts);
    }
  }

  private blank() {
    while (/\s/.test(this.s[this.at] ?? "")) this.at++;
  }

  private sees(x: string) {
    return this.s.startsWith(x, this.at) && !(/[a-zA-Z]$/.test(x) && /[a-zA-Z]/.test(this.s[this.at + x.length] ?? ""));
  }

  private take(re: RegExp): string {
    re.lastIndex = this.at;
    const m = re.exec(this.s);
    if (!m) return "";
    this.at += m[0].length;
    return m[0];
  }

  /** {…}, or the one thing that comes next. */
  private argument(): Row {
    this.blank();
    if (this.s[this.at] !== "{") {
      if (this.at >= this.s.length) throw new Error("missing argument");
      // in \frac12 the first argument is only the 1
      const digit = this.take(/\d/y);
      return digit ? [leaf("number", digit)] : this.next();
    }
    this.at++;
    const inside = this.row(["}"]);
    this.at++;
    return inside;
  }

  /** The text of {…} as it is, always in brackets. */
  private raw(): string {
    this.blank();
    if (this.s[this.at] !== "{") return `{${this.take(/\\[a-zA-Z]+|\\.|./y)}}`;
    const from = this.at;
    for (let depth = 0; this.at < this.s.length; this.at++) {
      const c = this.s[this.at];
      if (c === "\\") this.at++;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) return this.s.slice(from, ++this.at);
    }
    throw new Error("missing }");
  }

  private script(out: Row) {
    const primes = this.take(/'+/y);
    const last = out[out.length - 1];
    if (primes) {
      if (last && !last.kids.length && last.kind !== "space") last.pieces[0] += primes;
      else if (last) out.push({ kind: "script", pieces: ["", primes], kids: [[out.pop()!]] });
      else out.push(leaf("other", `{}${primes}`));
      return;
    }
    const mark = this.s[this.at++];
    const arg = this.argument();
    if (last?.kind === "script" && !last.pieces.some((p) => p.endsWith(`${mark}{`))) {
      // the second of the two: the index is written before the power
      const other = last.kids[1];
      if (other) last.kids = mark === "^" ? [last.kids[0], other, arg] : [last.kids[0], arg, other];
      else last.kids.push(arg);
      last.pieces = other ? ["", "_{", "}^{", "}"] : [last.pieces[0], `${last.pieces[1]}${mark}{`, "}"];
      return;
    }
    const base = last && last.kind !== "space" ? [out.pop()!] : [];
    out.push({ kind: "script", pieces: [base.length ? "" : "{}", `${mark}{`, "}"], kids: [base, arg] });
  }

  /** What comes next. A colour isn't a part: it gives its colour to the parts in it. */
  private next(): Row {
    const number = this.take(/\d+(?:\.\d+)?|\.\d+/y);
    if (number) return [leaf("number", number)];
    const c = this.s[this.at];
    if (c === "{") {
      this.at++;
      const inside = this.row(["}"]);
      this.at++;
      return [{ kind: "other", pieces: ["{", "}"], kids: [inside] }];
    }
    if (c !== "\\") {
      this.at += String.fromCodePoint(this.s.codePointAt(this.at)!).length;
      const char = this.s.slice(this.at - (c.codePointAt(0)! >= 0xd800 && c.codePointAt(0)! < 0xdc00 ? 2 : 1), this.at);
      return [leaf(RELATIONS.has(char) ? "relation" : SIGNS.has(char) ? "sign" : /[,;]/.test(char) ? "comma" : char === "~" ? "space" : /\p{L}/u.test(char) ? "letter" : "other", char)];
    }
    const command = this.take(/\\(?:[a-zA-Z]+\*?|.)/y);
    if (!command) throw new Error("a lone \\");
    const name = command.slice(1);
    if (name === "textcolor") {
      const color = this.raw().slice(1, -1);
      return this.argument().map((p) => ({ ...p, color: p.color ?? color }));
    }
    if (name === "left") return [this.fence()];
    if (name === "right" || name === "end" || name === "\\" || name === "&") throw new Error(`a lone \\${name}`);
    if (name === "begin") return [this.environment()];
    if (name === "not") return [leaf("relation", `\\not${this.take(/\s*(?:\\[a-zA-Z]+|.)/y)}`)];
    if (/^[bB]igg?[lrm]?$/.test(name)) return [leaf("other", command + this.take(/\s*(?:\\[a-zA-Z]+|\\.|.)/y))];
    if (RAW.has(name.replace("*", ""))) {
      const body = this.raw();
      const spaced = name === "hspace" || name === "phantom";
      return [leaf(spaced ? "space" : name.startsWith("operatorname") ? "name" : "letter", command + body)];
    }
    if (TWO.has(name)) return [{ kind: "other", pieces: [`${command}{`, "}{", "}"], kids: [this.argument(), this.argument()] }];
    if (ONE.has(name)) {
      this.blank();
      if ((name === "sqrt" || name.startsWith("x")) && this.s[this.at] === "[") {
        this.at++;
        const index = this.row(["]"]);
        this.at++;
        return [{ kind: "other", pieces: [`${command}[`, "]{", "}"], kids: [index, this.argument()] }];
      }
      const inside = this.argument();
      const part: Part = { kind: "other", pieces: [`${command}{`, "}"], kids: [inside] };
      // the arrow over a letter is a part of the letter
      return [ACCENT.has(name) && inside.length === 1 && !inside[0].kids.length && !inside[0].color ? leaf("letter", write([part])) : part];
    }
    const kind: PartKind = NAMES.has(command) ? "name" : BIG.has(command) ? "big" : SIGNS.has(command) ? "sign" : RELATIONS.has(command) || ARROWS.has(command) ? "relation" : SPACES.has(command) ? "space" : /^\\[a-zA-Z]/.test(command) ? "letter" : "other";
    const limits = kind === "big" || kind === "name" ? this.take(/\s*\\(?:no)?limits(?![a-zA-Z])/y).trim() : "";
    return [leaf(kind, command + limits)];
  }

  private fence(): Part {
    const mark = () => this.take(/\s*(?:\\[a-zA-Z]+|\\.|.)/y).trim();
    const open = mark();
    const pieces = [`\\left${open}`];
    const kids: Row[] = [];
    for (;;) {
      kids.push(this.row(["\\right", "\\middle"]));
      const middle = this.sees("\\middle");
      this.at += middle ? 7 : 6;
      pieces.push(`${middle ? "\\middle" : "\\right"}${mark()}`);
      if (!middle) return { kind: "bracket", pieces, kids };
    }
  }

  private environment(): Part {
    const name = this.raw();
    const columns = /array|alignedat/.test(name) ? this.raw() : "";
    const pieces = [`\\begin${name}${columns}`];
    const kids: Row[] = [];
    for (;;) {
      kids.push(this.row(["&", "\\\\", "\\end"]));
      if (this.sees("\\end")) {
        this.at += 4;
        this.raw();
        pieces.push(`\\end${name}`);
        return { kind: "bracket", pieces, kids };
      }
      pieces.push(this.take(/&|\\\\(?:\s*\[[^\]]*\])?/y));
    }
  }
}

const leaf = (kind: PartKind, tex: string): Part => ({ kind, pieces: [tex], kids: [] });

/** Throws when the LaTeX isn't balanced. */
export const readParts = (latex: string): Row => new Reader(latex).row();

/** \pi and x need a space between them. */
const glue = (a: string, b: string) => (/\\[a-zA-Z]+$/.test(a) && /^[a-zA-Z]/.test(b) ? `${a} ${b}` : a + b);

/** What stands between the equations of one line: a comma, a wide space, an arrow, "or", or a word in Hebrew. */
export const isBreak = (p: Part): boolean => p.kind === "comma" || (!p.kids.length && (ARROWS.has(p.pieces[0]) || /^\\(?:qquad|quad|lor|vee|land)$|[א-ת]/.test(p.pieces[0])));

/** The same line with each of its equations changed. In an aligned block the cells are taken one by one. */
export function mapPieces(row: Row, change: (piece: Row) => Row): Row {
  if (row.length === 1 && /^\\begin\{(?:aligned|align|gathered|split|cases)\*?\}/.test(row[0].pieces[0])) return [{ ...row[0], kids: row[0].kids.map((k) => mapPieces(k, change)) }];
  const out: Row = [];
  let now: Row = [];
  const close = () => {
    out.push(...(now.some((p) => p.kind !== "space") ? change(now) : now));
    now = [];
  };
  for (const p of row) {
    if (!isBreak(p)) { now.push(p); continue; }
    close();
    out.push(p);
  }
  close();
  return out;
}

/** Back to LaTeX. `wrap` may add something around each part; without it, neighbours of one colour are written together. */
export function write(row: Row, wrap?: (tex: string, part: Part, path: number[]) => string, path: number[] = [], from = 0, to = row.length): string {
  let out = "";
  for (let i = from; i < to; i++) {
    const { color } = row[i];
    let tex = "";
    do {
      const part = row[i];
      const here = [...path, i];
      let one = part.pieces[0];
      part.kids.forEach((kid, k) => (one = glue(glue(one, write(kid, wrap, [...here, k])), part.pieces[k + 1])));
      tex = glue(tex, wrap ? wrap(one, part, here) : one);
    } while (color && i + 1 < to && row[i + 1].color === color && ++i);
    out = glue(out, color ? `\\textcolor{${color}}{${tex}}` : tex);
  }
  return out;
}

/** The row that a path leads to. */
export function rowAt(root: Row, path: readonly number[]): Row {
  let row = root;
  for (let i = 0; i < path.length; i += 2) row = row[path[i]].kids[path[i + 1]];
  return row;
}

const bare = (part: Part): Part => {
  const { color: _, ...rest } = part;
  return { ...rest, kids: part.kids.map((k) => k.map(bare)) };
};

/** The same equation with a range in this colour (null: without a colour). */
export function paint(root: Row, { path, from, to }: Range, color: string | null): Row {
  const go = (row: Row, depth: number, inherited?: string): Row =>
    row.map((part, i) => {
      if (depth === path.length) {
        if (i >= from && i < to) return color ? { ...bare(part), color } : bare(part);
        return inherited && !part.color ? { ...part, color: inherited } : part;
      }
      const own = part.color ?? inherited;
      if (i !== path[depth]) return own ? { ...part, color: own } : part;
      // a colour that is taken away inside a coloured part stays on everything around it
      const down = color ? undefined : own;
      const { color: _, ...rest } = part;
      const kids = part.kids.map((kid, k) => (k === path[depth + 1] ? go(kid, depth + 2, down) : down ? kid.map((p) => ({ ...p, color: p.color ?? down })) : kid));
      return { ...rest, ...(color && own ? { color: own } : {}), kids };
    });
  return go(root, 0);
}

/** The tree with other parts in the place of a range. */
export function spliced(root: Row, { path, from, to }: Range, inside: Row): Row {
  const go = (row: Row, depth: number): Row =>
    depth === path.length
      ? [...row.slice(0, from), ...inside, ...row.slice(to)]
      : row.map((p, i) => (i === path[depth] ? { ...p, kids: p.kids.map((kid, k) => (k === path[depth + 1] ? go(kid, depth + 2) : kid)) } : p));
  return go(root, 0);
}

const solid = (p: Part) => p.kind !== "space";
const isPrimed = (p: Part) => !p.kids.length && p.pieces[0].endsWith("'");
/** Does the part carry an index or a power? */
const isBase = (root: Row, path: readonly number[]) => path.length > 1 && path[path.length - 2] === 0 && rowAt(root, path.slice(0, -3))[path[path.length - 3]].kind === "script";

/** What a click on a part may mean, from the part itself to the whole equation: x, 3x, −3x, the side, all of it. */
export function ladder(root: Row, target: readonly number[]): Range[] {
  const out: Range[] = [];
  for (let end = target.length; end >= 1; end -= 2) {
    const path = target.slice(0, end - 1);
    const row = rowAt(root, path);
    const at = target[end - 1];
    const add = (from: number, to: number) => {
      while (from < to && !solid(row[from])) from++;
      while (to > from && !solid(row[to - 1])) to--;
      const last = out[out.length - 1];
      const same = last && last.path.length === path.length && last.from === from && last.to === to;
      if (to > from && !same) out.push({ path: [...path], from, to });
    };
    // Σ and lim go with what is written under them
    const whole = row[at].kind === "big" || row[at].kind === "name" || isPrimed(row[at]);
    if (isBase(root, target.slice(0, end))) {
      if (!whole) add(at, at + 1);
      continue;
    }
    add(at, at + 1);
    const { kind } = row[at];
    if (kind === "relation" || kind === "comma") {
      add(0, row.length);
      continue;
    }
    const edge = (p: Part) => p.kind === "relation" || p.kind === "comma";
    const reach = (stop: (p: Part) => boolean): [number, number] => {
      let [a, b] = [at, at + 1];
      while (a > 0 && !stop(row[a - 1])) a--;
      while (b < row.length && !stop(row[b])) b++;
      return [a, b];
    };
    if (kind === "sign") {
      let b = at + 1;
      while (b < row.length && !edge(row[b]) && row[b].kind !== "sign") b++;
      add(at, b);
    } else {
      // f(x) and sin 2x, before the product that they are in
      let head = at - 1;
      while (head >= 0 && !solid(row[head])) head--;
      const called = (p: Part): boolean => p.kind === "name" || (p.kind === "script" && p.kids[0][0]?.kind === "name");
      if (head >= 0 && (called(row[head]) || (row[at].kind === "bracket" && row[head].kind === "letter"))) add(head, at + 1);
      if (called(row[at]) && at + 1 < row.length) {
        let arg = at + 1;
        while (arg < row.length && !solid(row[arg])) arg++;
        if (arg < row.length && !edge(row[arg]) && row[arg].kind !== "sign") add(at, arg + 1);
      }
      const [a, b] = reach((p) => edge(p) || p.kind === "sign");
      add(a, b);
      if (a > 0 && row[a - 1].kind === "sign") add(a - 1, b);
    }
    add(...reach(edge));
    add(0, row.length);
  }
  return out;
}

/** The equation with an id on every part, so that a click on the picture can tell which part it is. The place of everything stays. `at`: it's drawn in two rows. */
export function withIds(latex: string, prefix: string, at?: number): string {
  try {
    const root = readParts(latex);
    const wrap = (tex: string, part: Part, path: number[]) => {
      // around these an id would change the space before them, or the place of an index
      const loose = part.kind === "bracket" && !part.pieces[0].startsWith("\\");
      // the two signs of a bracket get an id each, so that a mark on it covers them. Before a power it's the whole power that has one
      if (loose && !isBase(root, path)) {
        const [open, end] = [part.pieces[0], part.pieces[part.pieces.length - 1]];
        const sign = (s: string, kind: string) => (/^[()[\]]$/.test(s) ? `\\${kind}{\\cssId{${prefix}${path.join("-")}b}{${s}}}` : s);
        return `${sign(open, "mathopen")}${tex.slice(open.length, tex.length - end.length)}${sign(end, "mathclose")}`;
      }
      return solid(part) && tex && !loose && !(isPrimed(part) && isBase(root, path)) ? `\\cssId{${prefix}${path.join("-")}}{${tex}}` : tex;
    };
    return at ? inRows(root, at, wrap) : write(root, wrap);
  } catch {
    return `\\cssId{${prefix}}{${latex}}`;
  }
}

/** The equation without its colours, for the tools that read it. */
export function withoutColors(latex: string): string {
  if (!latex.includes("\\textcolor")) return latex;
  try {
    return write(readParts(latex).map(bare));
  } catch {
    return latex;
  }
}

/** The place of the first relation sign, after an arrow at the start. -1: there is none. */
function relationIn(row: Row): number {
  const arrow = (p: Part) => ARROWS.has(p.pieces[0]);
  let at = row.findIndex((p) => p.kind === "relation");
  if (at >= 0 && arrow(row[at]) && !row.slice(0, at).some(solid)) {
    const next = row.findIndex((p, i) => i > at && p.kind === "relation" && !arrow(p));
    if (next > 0) at = next;
  }
  return at;
}

/** The two sides of the first relation sign that isn't inside something: "x+1" and "=5". An arrow at the start goes with the left side. */
export function atRelation(latex: string): { left: string; right: string; gap: boolean } | null {
  let row: Row;
  try {
    row = readParts(latex);
  } catch {
    return null;
  }
  const at = relationIn(row);
  if (at < 0) return null;
  const left = row.slice(0, at);
  const last = left.filter(solid).at(-1);
  return { left: write(left), right: write(row.slice(at)), gap: last !== undefined && last.kind !== "relation" };
}

// ---------- a long equation in two rows ----------

/** Where the second row may begin: before a relation sign, or before a + or − between two terms. `sign` says that the first relation sign stays in the first row. */
export function breaksOf(latex: string): { at: number; relation: boolean; sign: boolean }[] {
  let row: Row;
  try {
    row = readParts(latex);
  } catch {
    return [];
  }
  const first = relationIn(row);
  // an absolute value with plain bars isn't one part
  const isBar = (p: Part): boolean => (p.kind === "script" ? p.kids[0].some(isBar) : /^(\||\\[lr]?vert)$/i.test(p.pieces.join("").trim()));
  const inBars = (at: number) => row.slice(0, at).filter(isBar).length % 2 > 0;
  const term = (p?: Part): boolean => !!p && (p.kind === "script" ? term(p.kids[0].at(-1)) : ["letter", "number", "bracket", "other"].includes(p.kind));
  return row.flatMap((p, at) => ((p.kind === "relation" || p.kind === "sign") && !inBars(at) && term(row.slice(0, at).filter(solid).at(-1)) && row.slice(at + 1).some(solid) ? [{ at, relation: p.kind === "relation", sign: first >= 0 && at > first }] : []));
}

/** The second row begins under the first relation sign, or after it when a + begins the row. */
function inRows(root: Row, at: number, wrap?: Parameters<typeof write>[1]): string {
  const rel = relationIn(root);
  const part = (from: number, to: number) => write(root, wrap, [], from, to);
  const [first, second] = rel < 0 || at <= rel
    ? [`&${part(0, at)}`, String.raw`&\qquad{}${part(at, root.length)}`]
    : [`${part(0, rel)}&${part(rel, at)}`, root[at].kind === "relation" ? `&${part(at, root.length)}` : String.raw`&\phantom{{}={}}${part(at, root.length)}`];
  return String.raw`\begin{aligned}${first}\\${second}\end{aligned}`;
}
export const inTwoRows = (latex: string, at: number) => inRows(readParts(latex), at);

// ---------- a system of equations ----------

const ROWS = /^\\begin\{(?:cases|dcases|aligned|align\*?|alignedat|gathered|gather\*?|split|array)\}/;

/** The rows of a system with a brace, or of lines that are written as one block. null: it's something else, such as a function by cases or a matrix. */
export function rowsOf(latex: string): string[] | null {
  let all: Row;
  try {
    all = readParts(latex).filter(solid);
  } catch {
    return null;
  }
  const paintIn = (row: Row, color?: string): Row => (color ? row.map((p) => ({ ...p, color: p.color ?? color })) : row);
  let braced = false;
  if (all.length === 1 && all[0].pieces.join() === "\\left\\{,\\right.") {
    all = paintIn(all[0].kids[0].filter(solid), all[0].color);
    braced = true;
  }
  const [block] = all;
  if (all.length !== 1 || !ROWS.test(block.pieces[0]) || (block.pieces[0].startsWith("\\begin{array") && !braced)) return null;
  const between = block.pieces[0].includes("cases") ? "\\quad " : "";
  const rows = [""];
  block.kids.forEach((kid, i) => {
    const cell = write(paintIn(kid, block.color));
    const mark = i ? block.pieces[i] : "";
    if (mark.startsWith("\\\\")) rows.push(cell);
    else rows[rows.length - 1] += rows[rows.length - 1] && cell ? between + cell : cell;
  });
  const full = rows.filter((r) => r.trim()).map((r) => r.replace(/^\s*\{\}(?=\[)/, ""));
  return full.length > 1 ? full : null;
}
/** Several equations under each other after one brace. A system among them gives its rows. After a new row a "[" would be read as its height. */
export const systemOf = (lines: readonly string[]) => String.raw`\begin{cases}${lines.flatMap((x) => rowsOf(x) ?? [x]).map((x) => x.replace(/^\s*(?=\[)/, "{}")).join(String.raw`\\`)}\end{cases}`;
