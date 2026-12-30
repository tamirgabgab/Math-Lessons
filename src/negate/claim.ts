import { readParts, write, type Part, type Row } from "../math/parts";

/** A claim with quantifiers: how it is read from LaTeX, how it's negated a step at a time, and how it sounds in Hebrew. Pure. */
export type Claim =
  /** `head`: what comes after the quantifier, "x\in A". `many`: several variables. */
  | { k: "all" | "any"; head: string; many: boolean; of: Claim }
  /** 0 < |x| < δ has three sides and two signs. Without a sign it is only a name, such as P(x). */
  | { k: "atom"; sides: string[]; signs: string[] }
  | { k: "not"; of: Claim }
  | { k: "and" | "or"; of: Claim[] }
  | { k: "then" | "iff"; a: Claim; b: Claim };

const QUANTIFIERS: Record<string, "all" | "any" | "none"> = { "\\forall": "all", "∀": "all", "\\exists": "any", "∃": "any", "\\nexists": "none", "∄": "none" };
const THEN = new Set(["\\Rightarrow", "\\Longrightarrow", "\\implies", "⇒"]);
const IFF = new Set(["\\Leftrightarrow", "\\Longleftrightarrow", "\\iff", "⇔"]);
/** An arrow between two claims means "then". In a_n \to L it is a relation. */
const ARROWS: Record<string, string> = { "\\to": "\\Rightarrow", "\\rightarrow": "\\Rightarrow", "\\longrightarrow": "\\Rightarrow", "→": "\\Rightarrow", "\\leftrightarrow": "\\Leftrightarrow", "\\longleftrightarrow": "\\Leftrightarrow", "↔": "\\Leftrightarrow" };
const BACK = new Set(["\\Leftarrow", "\\Longleftarrow", "\\impliedby", "⇐"]);
/** Signs that were pasted as they are. */
const TYPED: Record<string, string> = { "≤": "\\le ", "≥": "\\ge ", "≠": "\\ne ", "∈": "\\in ", "∉": "\\notin ", "⊆": "\\subseteq ", "⊂": "\\subset " };
const NOT = new Set(["\\neg", "\\lnot", "¬"]);
const signOf = (p?: Part) => (p && !p.kids.length ? p.pieces[0].trim() : "");
const words = (p: Part) => /^\\(?:text|mathrm)\{([^{}]*)\}$/.exec(signOf(p))?.[1].trim() ?? null;
const isAnd = (p: Part) => /^(?:\\wedge|\\land|∧|,|;)$/.test(signOf(p)) || /^(?:וגם|and)$/.test(words(p) ?? "");
const isOr = (p: Part) => /^(?:\\vee|\\lor|∨)$/.test(signOf(p)) || /^(?:או|or)$/.test(words(p) ?? "");
const isSuch = (p: Part) => signOf(p) === ":" || /^(?:כך ש-?|מתקיים|עבורו|s\.t\.?|such that)$/.test(words(p) ?? "");
const isSpace = (p?: Part) => p?.kind === "space";
const isRelation = (p?: Part) => p?.kind === "relation" && !THEN.has(signOf(p)) && !IFF.has(signOf(p));
const isLogic = (p: Part) => signOf(p) in QUANTIFIERS || THEN.has(signOf(p)) || IFF.has(signOf(p)) || NOT.has(signOf(p)) || (isAnd(p) && p.kind !== "comma") || isOr(p);
/** x, x_n and x' */
const isVariable = (p?: Part) => p !== undefined && ((p.kind === "letter" && !(signOf(p) in QUANTIFIERS) && words(p) === null) || (p.kind === "script" && p.kids[0]?.[0]?.kind === "letter"));

export const hasQuantifier = (latex: string) => /\\(?:forall|n?exists)(?![a-zA-Z])|[∀∃∄]/.test(latex);

/** The same row, where "if … then" and an arrow between two claims are the sign ⇒. */
function withArrows(row: Row): Row {
  const sign = (tex: string): Part => ({ ...readParts(tex)[0] });
  const then = row.some((p) => words(p) === "אז");
  const claim = (p: Part) => (isRelation(p) && !(signOf(p) in ARROWS)) || (p.kind === "bracket" && p.kids.some((kid) => kid.some((x) => isRelation(x) || isLogic(x))));
  const ends = (p: Part) => isLogic(p) || isSuch(p) || p.kind === "comma" || signOf(p) in ARROWS;
  const near = (from: number, by: 1 | -1) => { for (let i = from + by; row[i] && !ends(row[i]); i += by) if (claim(row[i])) return true; return false; };
  return row.filter((p) => !then || words(p) !== "אם").map((p) => {
    if (BACK.has(signOf(p))) throw new Error("כתבו את הגרירה משמאל לימין, עם ⇒");
    if (words(p) === "אז") return sign("\\Rightarrow");
    const at = signOf(p) in ARROWS ? row.indexOf(p) : -1;
    return at >= 0 && near(at, 1) && near(at, -1) ? sign(ARROWS[signOf(p)]) : p;
  });
}

class Reader {
  at = 0;
  private row: Row;
  constructor(row: Row) { this.row = withArrows(row); }

  private blank() { while (isSpace(this.row[this.at])) this.at++; }
  private get now(): Part | undefined { this.blank(); return this.row[this.at]; }
  private tex = (from: number, to: number) => write(this.row, undefined, [], from, to).replace(/^(?:\\[,;:! ]|\\q?quad(?![a-zA-Z])|\s)+|(?:\\[,;:! ]|\\q?quad|\s)+$/g, "");

  whole(): Claim {
    // an arrow that came from the line above
    if (this.now && IFF.has(signOf(this.now))) this.at++;
    const claim = this.iff();
    if (this.now) throw new Error(signOf(this.now) in QUANTIFIERS ? "הכמתים צריכים להיות לפני הטענה, לא אחריה" : `לא ברור מה עושה כאן ${this.tex(this.at, this.at + 1)}`);
    return claim;
  }
  private iff(): Claim {
    const a = this.then();
    if (!this.now || !IFF.has(signOf(this.now))) return a;
    this.at++;
    return { k: "iff", a, b: this.then() };
  }
  private then(): Claim {
    const a = this.list("or");
    if (!this.now || !THEN.has(signOf(this.now))) return a;
    this.at++;
    return { k: "then", a, b: this.then() };
  }
  private list(k: "and" | "or"): Claim {
    const next = () => (k === "or" ? this.list("and") : this.one());
    const of = [next()];
    const commas: number[] = [];
    while (this.now && (k === "or" ? isOr : isAnd)(this.now)) { if (this.now.kind === "comma") commas.push(of.length - 1); this.at++; of.push(next()); }
    // n, m > N says it about both of them
    for (const i of commas.reverse()) {
      const [one, two] = [of[i], of[i + 1]];
      if (one.k === "atom" && !one.signs.length && /^(?:[a-z]|\\[a-z]+)['\d_{}a-z]*$/.test(one.sides[0]) && two.k === "atom" && two.signs.length) of[i] = { ...two, sides: [one.sides[0], ...two.sides.slice(1)] };
    }
    return of.length > 1 ? { k, of } : of[0];
  }
  private one(): Claim {
    const p = this.now;
    if (!p) throw new Error("חסרה הטענה שאחרי הכמתים. בין הכמת לטענה כותבים נקודתיים או פסיק");
    if (NOT.has(signOf(p))) { this.at++; return { k: "not", of: this.one() }; }
    const quantifier = QUANTIFIERS[signOf(p)];
    if (quantifier) { this.at++; return this.quantified(quantifier); }
    if (p.kind === "bracket" && /^(?:\\left\s*)?(?:\(|\[|\\\{)$/.test(p.pieces[0]) && p.kids.length === 1 && p.kids[0].some((x) => isLogic(x) || isRelation(x))) {
      const after = this.row.slice(this.at + 1).find((x) => !isSpace(x));
      if (!after || isLogic(after) || after.kind === "comma") { this.at++; return new Reader(p.kids[0]).whole(); }
    }
    return this.atom();
  }
  /** The variables with their condition, and then all that the quantifier rules over. */
  private quantified(kind: "all" | "any" | "none"): Claim {
    if (signOf(this.now) === "!") throw new Error("בשלילה של 'קיים ויחיד' יש שני מקרים: אין אף אחד, או שיש לפחות שניים. כאן שוללים רק ∀ ו-∃");
    this.blank();
    const from = this.at;
    const stop = this.row.findIndex((p, i) => i >= from && (isSuch(p) || isLogic(p)));
    if (stop > 0 && isSuch(this.row[stop])) this.at = stop;
    else this.range();
    const head = this.tex(from, this.at);
    if (!head) throw new Error("חסר משתנה אחרי הכמת");
    let end = this.row.slice(from, this.at).findIndex((p) => isRelation(p));
    if (end < 0) end = this.at - from;
    const many = this.row.slice(from, from + end).some((p) => p.kind === "comma");
    // one sign, or none before another quantifier
    if (this.now && (isSuch(this.now) || this.now.kind === "comma")) this.at++;
    if (this.now && isSuch(this.now)) this.at++;
    const of = this.iff();
    return kind === "none" ? { k: "not", of: { k: "any", head, many, of } } : { k: kind, head, many, of };
  }
  /** Without a colon: "x", "x, y", "n > N" or "x, y\in A", until a comma, a space or the next quantifier. */
  private range() {
    const next = (i: number) => { while (isSpace(this.row[i])) i++; return i; };
    if (!isVariable(this.row[this.at])) throw new Error("אחרי כמת כותבים משתנה, למשל ∀x");
    const known: string[] = [];
    /** In "∀x, y > x" and "∀n, a_n < 1" the claim is already here. */
    const claims = (letter: number, after: number) => {
      const tex = this.tex(letter, letter + 1);
      if ([tex, ...(tex.match(/\\[a-zA-Z]+|[a-zA-Z]/g) ?? [])].some((x) => known.includes(x))) return true;
      if (!isRelation(this.row[after]) || signOf(this.row[after]) === "\\in") return false;
      const end = this.row.slice(after).find((p) => isLogic(p) || p.kind === "comma");
      return !end || !(end.kind === "comma" || signOf(end) in QUANTIFIERS);
    };
    for (;;) {
      known.push(this.tex(this.at, this.at + 1));
      this.at++;
      const comma = next(this.at);
      const [letter, after] = [next(comma + 1), next(next(comma + 1) + 1)];
      if (this.row[comma]?.kind !== "comma" || !isVariable(this.row[letter]) || !(this.row[after]?.kind === "comma" || isRelation(this.row[after]) || signOf(this.row[after]) in QUANTIFIERS) || claims(letter, after)) break;
      this.at = letter;
    }
    if (!isRelation(this.row[next(this.at)])) return;
    let full = false;
    for (this.at = next(this.at); this.at < this.row.length; this.at++) {
      const p = this.row[this.at];
      if (isLogic(p) || p.kind === "comma") return;
      if (isRelation(p)) full = false;
      else if (!isSpace(p)) full = p.kind !== "sign";
      else if (full && !isRelation(this.row[next(this.at)]) && this.row[next(this.at)]?.kind !== "sign") return;
    }
  }
  private atom(): Claim {
    const [sides, signs]: string[][] = [[], []];
    let from = this.at;
    while (this.at < this.row.length && !isLogic(this.row[this.at]) && this.row[this.at].kind !== "comma" && !isSuch(this.row[this.at])) {
      if (isRelation(this.row[this.at])) {
        sides.push(this.tex(from, this.at));
        signs.push(signOf(this.row[this.at]).replace(/^\\not\s+/, "\\not"));
        from = this.at + 1;
      }
      this.at++;
    }
    sides.push(this.tex(from, this.at));
    if (sides.some((s) => !s)) throw new Error(signs.length ? "חסר אגף באחד היחסים" : "חסרה טענה ליד אחד הסימנים");
    return { k: "atom", sides, signs };
  }
}
/** Throws a message in Hebrew when the claim can't be read. */
export function readClaim(latex: string): Claim {
  let row: Row;
  try { row = readParts(latex.replace(/[≤≥≠∈∉⊆⊂]/g, (c) => TYPED[c])); } catch { throw new Error("לא הצלחתי לקרוא את הנוסחה"); }
  return new Reader(row).whole();
}

// ---------- the negation ----------

const PAIRS = [["<", "\\ge"], ["\\lt", "\\ge"], [">", "\\le"], ["\\gt", "\\le"], ["<", "\\geq"], [">", "\\leq"], ["<", "\\geqslant"], [">", "\\leqslant"], ["=", "\\ne"], ["=", "\\neq"], ["\\in", "\\notin"]];
/** The first pair that holds the sign, from either side. */
export const flipped = (sign: string): string => {
  const pair = PAIRS.find((p) => p.includes(sign));
  if (pair) return pair[0] === sign ? pair[1] : pair[0];
  return sign.startsWith("\\not") ? sign.slice(4).trim() : `\\not${sign}`;
};
const MIRROR: Record<string, string> = { "<": ">", ">": "<", "\\le": "\\ge", "\\ge": "\\le" };
/** One sign for each part of a chain, so 0 < x < 1 fails when x ≤ 0 or x ≥ 1. */
const against = ({ sides, signs }: Extract<Claim, { k: "atom" }>): Claim => {
  const of = signs.map((s, i): Claim => {
    const [sign, pair] = [flipped(s), [sides[i], sides[i + 1]]];
    return i < signs.length - 1 && MIRROR[sign] ? { k: "atom", sides: pair.reverse(), signs: [MIRROR[sign]] } : { k: "atom", sides: pair, signs: [sign] };
  });
  return of.length > 1 ? { k: "or", of } : of[0];
};
const not = (of: Claim): Claim => ({ k: "not", of });
/** The negation goes one level in. */
function push(c: Claim): Claim {
  switch (c.k) {
    case "all": return { ...c, k: "any", of: not(c.of) };
    case "any": return { ...c, k: "all", of: not(c.of) };
    case "not": return c.of;
    case "and": return { k: "or", of: c.of.map(not) };
    case "or": return { k: "and", of: c.of.map(not) };
    case "then": return { k: "and", of: [...(c.a.k === "and" ? c.a.of : [c.a]), not(c.b)] };
    case "iff": return { k: "or", of: [{ k: "and", of: [c.a, not(c.b)] }, { k: "and", of: [not(c.a), c.b] }] };
    case "atom": return c.signs.length ? against(c) : not(c);
  }
}
const isDone = (c: Claim) => c.k === "atom" && !c.signs.length;
/** Every ¬ that is still outside goes one level in. At the end nothing changes any more. */
function step(c: Claim): Claim {
  switch (c.k) {
    case "not": return push(c.of);
    case "all": case "any": return { ...c, of: step(c.of) };
    case "and": case "or": return { ...c, of: c.of.map(step) };
    case "then": case "iff": return { ...c, a: step(c.a), b: step(c.b) };
    case "atom": return c;
  }
}

// ---------- back to LaTeX and to words ----------

const wrap = (tex: string) => `\\left(${tex}\\right)`;
const JOIN = { and: "\\ \\wedge\\ ", or: "\\ \\vee\\ ", then: "\\ \\Rightarrow\\ ", iff: "\\ \\Leftrightarrow\\ " };
/** What needs no brackets inside a connective. */
const alone = (c: Claim) => (c.k === "atom" || c.k === "not" ? claimTex(c) : wrap(claimTex(c)));
/** Back to LaTeX. */
export function claimTex(c: Claim): string {
  switch (c.k) {
    case "all": case "any": return `\\${c.k === "all" ? "forall" : "exists"} ${c.head}${c.of.k === "all" || c.of.k === "any" ? "" : ":"}\\ ${claimTex(c.of)}`;
    case "atom": return c.sides.map((s, i) => s + (c.signs[i] ?? "") + (/^\\/.test(c.signs[i] ?? "") ? " " : "")).join("");
    case "not": return `\\neg ${isDone(c.of) && c.of.k === "atom" && !/\s|\\text/.test(c.of.sides[0]) ? c.of.sides[0] : wrap(claimTex(c.of))}`;
    case "and": case "or": return c.of.map(alone).join(JOIN[c.k]);
    case "then": case "iff": return [c.a, c.b].map((x) => (c.k === "then" && (x.k === "and" || x.k === "or") ? claimTex(x) : alone(x))).join(JOIN[c.k]);
  }
}

const that = (s: string) => (/^[א-ת]/.test(s) ? `ש${s}` : `ש-${s}`);
/** The claim as a sentence of a paragraph. */
export function inWords(c: Claim): string {
  switch (c.k) {
    case "atom": return `$${claimTex(c)}$`;
    case "not": return `לא נכון ${that(inWords(c.of))}`;
    case "and": case "or": return c.of.map((x) => (x.k === "atom" ? inWords(x) : `(${inWords(x)})`)).join(c.k === "and" ? " וגם " : " או ");
    case "then": return `אם ${inWords(c.a)} אז ${inWords(c.b)}`;
    case "iff": return `${inWords(c.a)} אם ורק אם ${inWords(c.b)}`;
    case "all": case "any": {
      const { k } = c;
      const name = (x: typeof c) => `${k === "all" ? "לכל" : x.many ? "קיימים" : "קיים"} $${x.head}$`;
      let last: typeof c = c;
      let out = name(c);
      while (last.of.k === k) { last = last.of as typeof c; out += ` ו${name(last)}`; }
      const { of } = last;
      const rest = inWords(of);
      if (k === "all") return of.k === "then" ? `${out}, ${rest}` : of.k === "any" || of.k === "not" ? `${out} ${rest}` : `${out} מתקיים ${rest}`;
      // "there is an x with A and B"
      return of.k === "and" && of.of.every((x) => x.k === "atom") ? `${out} עם ${rest}` : `${out} כך ${that(rest)}`;
    }
  }
}

export interface Negation { claim: string; /** From ¬(…) to the last line. */ lines: string[]; result: string; words: string; claimWords: string }
/** The whole way: a line for every quantifier that flips, and then the end. */
export function negation(latex: string): Negation {
  const claim = readClaim(latex);
  let now = not(claim);
  const lines = [claimTex(now)];
  for (let next = step(now); claimTex(next) !== lines[lines.length - 1]; next = step(now)) lines.push(claimTex((now = next)));
  return { claim: claimTex(claim), lines: lines.map((l, i) => (i ? `\\Leftrightarrow\\ ${l}` : l)), result: claimTex(now), words: inWords(now), claimWords: inWords(claim) };
}
